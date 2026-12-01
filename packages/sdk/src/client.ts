import {
  endpoints,
  ErrorEnvelopeSchema,
  successEnvelope,
  type EndpointBody,
  type EndpointName,
  type EndpointQuery,
  type EndpointResponse,
  type Network,
  type ResponseMeta,
} from "@tidemind/schemas";
import { TidemindApiError } from "./errors";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export type ClientOptions = {
  /** Origin of the Tidemind API. Empty string means same origin. */
  baseUrl?: string;
  network?: Network;
  fetch?: FetchLike;
};

export type CallOptions<N extends EndpointName> = {
  signal?: AbortSignal;
  query?: EndpointQuery<N>;
  body?: EndpointBody<N>;
};

export type CallResult<N extends EndpointName> = {
  data: EndpointResponse<N>;
  meta: ResponseMeta;
};

function toSearchParams(query: Record<string, unknown> | undefined, network: Network | undefined) {
  const params = new URLSearchParams();
  if (network) params.set("network", network);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === "") continue;
    params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : "";
}

export function createTidemindClient(options: ClientOptions = {}) {
  const baseUrl = options.baseUrl ?? "";
  const doFetch: FetchLike = options.fetch ?? ((input, init) => globalThis.fetch(input, init));

  async function call<N extends EndpointName>(
    name: N,
    callOptions: CallOptions<N> = {},
  ): Promise<CallResult<N>> {
    const endpoint = endpoints[name];
    const query: Record<string, unknown> | undefined = callOptions.query ?? undefined;
    const url = `${baseUrl}${endpoint.path}${toSearchParams(query, options.network)}`;

    let response: Response;
    try {
      response = await doFetch(url, {
        method: endpoint.method,
        headers: endpoint.method === "POST" ? { "content-type": "application/json" } : undefined,
        body: endpoint.method === "POST" ? JSON.stringify(callOptions.body) : undefined,
        signal: callOptions.signal,
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        throw new TidemindApiError({ code: "ABORTED", message: "Request was cancelled" });
      }
      throw new TidemindApiError({
        code: "NETWORK_ERROR",
        message: "Could not reach the Tidemind API. Check your connection.",
      });
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new TidemindApiError({
        code: "INVALID_RESPONSE",
        message: "The API returned a response that is not JSON",
        status: response.status,
      });
    }

    const failure = ErrorEnvelopeSchema.safeParse(payload);
    if (failure.success) {
      const { error } = failure.data;
      throw new TidemindApiError({
        code: error.code,
        message: error.message,
        status: response.status,
        requestId: error.requestId,
        details: error.details,
        retryAfterSeconds: error.retryAfterSeconds ?? null,
      });
    }

    const parsed = successEnvelope(endpoint.response).safeParse(payload);
    if (!parsed.success) {
      throw new TidemindApiError({
        code: "INVALID_RESPONSE",
        message: `Response for ${name} did not match the API contract`,
        status: response.status,
      });
    }

    return {
      data: parsed.data.data as EndpointResponse<N>,
      meta: parsed.data.meta,
    };
  }

  return { call };
}

export type TidemindClient = ReturnType<typeof createTidemindClient>;
