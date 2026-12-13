import {
  endpointAccess,
  endpoints,
  HTTP_STATUS_BY_CODE,
  NetworkSchema,
  type DataSource,
  type EndpointName,
  type EndpointResponse,
  type ErrorEnvelope,
  type Network,
  type SuccessEnvelope,
} from "@tidemind/schemas";
import { unstable_rethrow } from "next/navigation";
import type { z } from "zod";
import { ApiFailure, zodDetails } from "./errors";
import type { RateLimitDecision } from "./rate-limit";
import { requireWallet, type WalletContext } from "../wallet/session";
import { ServerEnvError } from "../env";

type Endpoint<N extends EndpointName> = (typeof endpoints)[N];
type ParsedQuery<N extends EndpointName> = Endpoint<N> extends { query: z.ZodType } ? z.output<Endpoint<N>["query"]> : undefined;
type ParsedBody<N extends EndpointName> = Endpoint<N> extends { body: z.ZodType } ? z.output<Endpoint<N>["body"]> : undefined;

export type HandlerContext<N extends EndpointName> = {
  request: Request;
  requestId: string;
  network: Network;
  query: ParsedQuery<N>;
  body: ParsedBody<N>;
  signal: AbortSignal;
  /** The signed-in wallet. Always set for wallet-only endpoints, null for public ones. */
  wallet: WalletContext | null;
};

export type HandlerResult<N extends EndpointName> = {
  data: EndpointResponse<N>;
  source: DataSource;
  /** Extra response headers, for example Set-Cookie from the admin login. */
  headers?: Record<string, string>;
};

export type HandlerOptions = {
  rateLimit?: (request: Request) => RateLimitDecision;
};

function json(body: unknown, status: number, headers: Record<string, string> = {}): Response {
  return Response.json(body, {
    status,
    headers: { "cache-control": "no-store", ...headers },
  });
}

export function errorResponse(failure: ApiFailure, requestId: string): Response {
  const body: ErrorEnvelope = {
    ok: false,
    error: {
      code: failure.code,
      message: failure.message,
      requestId,
      ...(failure.details ? { details: failure.details } : {}),
      ...(failure.retryAfterSeconds !== undefined ? { retryAfterSeconds: failure.retryAfterSeconds } : {}),
    },
  };
  const headers: Record<string, string> = { "x-request-id": requestId };
  if (failure.retryAfterSeconds !== undefined) headers["retry-after"] = String(failure.retryAfterSeconds);
  return json(body, HTTP_STATUS_BY_CODE[failure.code], headers);
}

function parseWith<S extends z.ZodType>(schema: S, input: unknown, label: string): z.output<S> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new ApiFailure("VALIDATION_FAILED", `Invalid ${label}`, { details: zodDetails(result.error) });
  }
  return result.data;
}

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiFailure("BAD_REQUEST", "Request body must be valid JSON");
  }
}

/**
 * Wraps a route handler with the shared contract: request validation from the
 * endpoint registry, a request id, the response envelope, output validation,
 * stable error codes and the access rule from endpointAccess: every endpoint
 * that is not public or admin needs a signed-in wallet. Handlers only return data.
 */
export function defineHandler<N extends EndpointName>(
  name: N,
  handler: (ctx: HandlerContext<N>) => Promise<HandlerResult<N>>,
  options: HandlerOptions = {},
): (request: Request) => Promise<Response> {
  const endpoint: Endpoint<N> = endpoints[name];
  const needsWallet = endpointAccess(name) === "wallet";

  return async (request: Request) => {
    const requestId = crypto.randomUUID();
    try {
      if (request.method !== endpoint.method) {
        throw new ApiFailure("METHOD_NOT_ALLOWED", `Use ${endpoint.method} for ${endpoint.path}`);
      }

      if (options.rateLimit) {
        const decision = options.rateLimit(request);
        if (!decision.allowed) {
          throw new ApiFailure("RATE_LIMITED", "Too many requests. Try again shortly.", {
            retryAfterSeconds: decision.retryAfterSeconds,
          });
        }
      }

      const wallet = needsWallet ? await requireWallet(request) : null;

      const params = Object.fromEntries(new URL(request.url).searchParams);
      const network = parseWith(NetworkSchema.default("mainnet"), params.network, "network");
      const query = ("query" in endpoint ? parseWith(endpoint.query, params, "query parameters") : undefined) as ParsedQuery<N>;
      const body = ("body" in endpoint ? parseWith(endpoint.body, await readJson(request), "request body") : undefined) as ParsedBody<N>;

      const result = await handler({ request, requestId, network, query, body, signal: request.signal, wallet });

      const output = endpoint.response.safeParse(result.data);
      if (!output.success) {
        console.error(`[api] ${name} produced output that breaks the contract`, zodDetails(output.error));
        throw new ApiFailure("INTERNAL_ERROR", "The server produced an invalid response");
      }

      const envelope: SuccessEnvelope<unknown> = {
        ok: true,
        data: output.data,
        meta: { requestId, generatedAt: new Date().toISOString(), source: result.source, network },
      };
      return json(envelope, 200, { ...result.headers, "x-request-id": requestId });
    } catch (error) {
      unstable_rethrow(error);
      if (error instanceof ApiFailure) return errorResponse(error, requestId);
      if (error instanceof ServerEnvError) {
        console.error(`[api] ${name} cannot run: ${error.message}`);
        return errorResponse(
          new ApiFailure("NOT_CONFIGURED", `The server is misconfigured. Check these environment settings: ${error.keys.join(", ")}`),
          requestId,
        );
      }
      console.error(`[api] ${name} failed`, error instanceof Error ? error.message : "unknown error");
      return errorResponse(new ApiFailure("INTERNAL_ERROR", "Something went wrong on our side"), requestId);
    }
  };
}
