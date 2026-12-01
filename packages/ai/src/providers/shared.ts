import { z } from "zod";
import { LlmError } from "../errors";

export const DEFAULT_TIMEOUT_MS = 15_000;

export type TimedSignal = {
  signal: AbortSignal;
  didTimeout: () => boolean;
};

/** Combines the caller's abort signal with a timeout, and reports which one fired. */
export function timedSignal(timeoutMs: number, external?: AbortSignal): TimedSignal {
  const timeout = AbortSignal.timeout(timeoutMs);
  const signal = external ? AbortSignal.any([external, timeout]) : timeout;
  return { signal, didTimeout: () => timeout.aborted };
}

export function abortError(provider: string, timed: TimedSignal, cause: unknown): LlmError {
  if (timed.didTimeout()) {
    return new LlmError({ kind: "timeout", provider, message: `${provider} request timed out`, cause });
  }
  return new LlmError({ kind: "aborted", provider, message: `${provider} request was cancelled`, cause });
}

/** Parses raw model text as JSON and validates it against the output schema. */
export function parseStructuredOutput<T>(provider: string, raw: string, schema: z.ZodType<T>): T {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch (cause) {
    throw new LlmError({ kind: "invalid-output", provider, message: "Model output was not valid JSON", cause });
  }
  const result = schema.safeParse(json);
  if (!result.success) {
    throw new LlmError({
      kind: "invalid-output",
      provider,
      message: `Model output failed schema validation: ${z.prettifyError(result.error)}`,
    });
  }
  return result.data;
}

type JsonSchemaNode = { [key: string]: unknown };

function isNode(value: unknown): value is JsonSchemaNode {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Converts a Zod schema to JSON Schema in the strict form that constrained
 * decoding requires: closed objects and every property required. Length
 * limits stay in the Zod schema, which is the real validator.
 */
export function toStrictJsonSchema(schema: z.ZodType): JsonSchemaNode {
  const json = z.toJSONSchema(schema, { target: "draft-7", io: "output" }) as JsonSchemaNode;
  delete json.$schema;
  return tighten(json);
}

const UNSUPPORTED_KEYWORDS = ["minLength", "maxLength", "minItems", "maxItems", "pattern", "format"];

function tighten(node: JsonSchemaNode): JsonSchemaNode {
  const out: JsonSchemaNode = {};
  for (const [key, value] of Object.entries(node)) {
    if (UNSUPPORTED_KEYWORDS.includes(key)) continue;
    if (key === "properties" && isNode(value)) {
      out.properties = Object.fromEntries(
        Object.entries(value).map(([name, child]) => [name, isNode(child) ? tighten(child) : child]),
      );
    } else if (key === "items" && isNode(value)) {
      out.items = tighten(value);
    } else if ((key === "anyOf" || key === "oneOf") && Array.isArray(value)) {
      out[key] = value.map((child: unknown) => (isNode(child) ? tighten(child) : child));
    } else {
      out[key] = value;
    }
  }
  if (out.type === "object" && isNode(out.properties)) {
    out.required = Object.keys(out.properties);
    out.additionalProperties = false;
  }
  return out;
}
