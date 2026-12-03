"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { endpointAccess, type EndpointBody, type EndpointName, type EndpointQuery, type EndpointResponse, type ResponseMeta } from "@tidemind/schemas";
import { createTidemindClient, TidemindApiError, type CallOptions } from "@tidemind/sdk";
import { usePreferences } from "@/lib/preferences";
import { walletSessionEnded } from "@/lib/wallet/store";

export type ApiState<T> =
  | { status: "loading"; data: T | null; meta: ResponseMeta | null; error: null }
  | { status: "success"; data: T; meta: ResponseMeta; error: null }
  | { status: "error"; data: T | null; meta: ResponseMeta | null; error: TidemindApiError };

type Settled<T> = {
  key: string;
  data: T | null;
  meta: ResponseMeta | null;
  error: TidemindApiError | null;
};

function toApiError(error: unknown): TidemindApiError {
  return error instanceof TidemindApiError
    ? error
    : new TidemindApiError({ code: "INTERNAL_ERROR", message: error instanceof Error ? error.message : "Unknown error" });
}

/** A wallet-gated call that comes back UNAUTHORIZED means the session ended: show sign-in again. */
function noticeSessionEnd(name: EndpointName, error: TidemindApiError) {
  if (error.code === "UNAUTHORIZED" && endpointAccess(name) === "wallet") walletSessionEnded();
}

export function useClient() {
  const { network } = usePreferences();
  return useMemo(() => ({ network, client: createTidemindClient({ network }) }), [network]);
}

/**
 * Loads a GET endpoint through the SDK. Keeps the last good data while a new
 * request is in flight or after an error, so screens can show stale data
 * with an error or offline notice instead of going blank.
 */
export function useApiQuery<N extends EndpointName>(name: N, query?: EndpointQuery<N>) {
  const { network, client } = useClient();
  const queryJson = JSON.stringify(query ?? {});
  const key = `${network}:${name}:${queryJson}`;
  const [settled, setSettled] = useState<Settled<EndpointResponse<N>>>({ key: "", data: null, meta: null, error: null });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const options: CallOptions<N> = { query: JSON.parse(queryJson) as EndpointQuery<N>, signal: controller.signal };
    client
      .call(name, options)
      .then((result) => setSettled({ key, data: result.data, meta: result.meta, error: null }))
      .catch((error: unknown) => {
        const apiError = toApiError(error);
        if (apiError.code === "ABORTED") return;
        noticeSessionEnd(name, apiError);
        setSettled((previous) => ({ key, data: previous.data, meta: previous.meta, error: apiError }));
      });
    return () => controller.abort();
  }, [client, name, key, queryJson, nonce]);

  const refetch = useCallback(() => setNonce((value) => value + 1), []);
  const isCurrent = settled.key === key && settled.key !== "";

  const state: ApiState<EndpointResponse<N>> =
    isCurrent && settled.error
      ? { status: "error", data: settled.data, meta: settled.meta, error: settled.error }
      : isCurrent && settled.data !== null && settled.meta !== null
        ? { status: "success", data: settled.data, meta: settled.meta, error: null }
        : { status: "loading", data: settled.data, meta: settled.meta, error: null };

  return { ...state, refetch };
}

/** Runs a POST endpoint on demand and tracks its state. Cancels the previous call when run again. */
export function useApiAction<N extends EndpointName>(name: N) {
  const { client } = useClient();
  const controllerRef = useRef<AbortController | null>(null);
  const [state, setState] = useState<
    | { status: "idle"; data: null; meta: null; error: null }
    | { status: "loading"; data: EndpointResponse<N> | null; meta: ResponseMeta | null; error: null }
    | { status: "success"; data: EndpointResponse<N>; meta: ResponseMeta; error: null }
    | { status: "error"; data: EndpointResponse<N> | null; meta: ResponseMeta | null; error: TidemindApiError }
  >({ status: "idle", data: null, meta: null, error: null });

  useEffect(() => () => controllerRef.current?.abort(), []);

  const run = useCallback(
    async (body: EndpointBody<N>) => {
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;
      setState((previous) => ({ status: "loading", data: previous.data, meta: previous.meta, error: null }));
      try {
        const options: CallOptions<N> = { body, signal: controller.signal };
        const result = await client.call(name, options);
        if (!controller.signal.aborted) setState({ status: "success", data: result.data, meta: result.meta, error: null });
        return result.data;
      } catch (error) {
        const apiError = toApiError(error);
        noticeSessionEnd(name, apiError);
        if (apiError.code !== "ABORTED" && !controller.signal.aborted) {
          setState((previous) => ({ status: "error", data: previous.data, meta: previous.meta, error: apiError }));
        }
        return null;
      }
    },
    [client, name],
  );

  const reset = useCallback(() => {
    controllerRef.current?.abort();
    setState({ status: "idle", data: null, meta: null, error: null });
  }, []);

  return { ...state, run, reset };
}
