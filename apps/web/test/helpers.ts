import { endpoints, envelope, type EndpointName, type EndpointResponse } from "@tidemind/schemas";

const BASE = "http://localhost:3000";

export function getRequest(path: string, init: RequestInit = {}): Request {
  return new Request(`${BASE}${path}`, { method: "GET", ...init });
}

export function postRequest(path: string, body: unknown, headers: Record<string, string> = {}): Request {
  return new Request(`${BASE}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

/** Parses a handler response against the endpoint's envelope schema. */
export async function readEnvelope<N extends EndpointName>(name: N, response: Response) {
  const json: unknown = await response.json();
  const parsed = envelope(endpoints[name].response).parse(json);
  return parsed as
    | { ok: true; data: EndpointResponse<N>; meta: { source: string; requestId: string; network: string } }
    | { ok: false; error: { code: string; message: string; details?: { path: string }[]; retryAfterSeconds?: number } };
}

export async function expectOk<N extends EndpointName>(name: N, response: Response): Promise<EndpointResponse<N>> {
  const body = await readEnvelope(name, response);
  if (!body.ok) throw new Error(`Expected ok response, got ${body.error.code}: ${body.error.message}`);
  return body.data;
}
