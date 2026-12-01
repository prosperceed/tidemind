# @tidemind/sdk

Typed client for the Tidemind API. Every response is validated against the schemas in `@tidemind/schemas`.

```ts
import { createTidemindClient, isTidemindApiError } from "@tidemind/sdk";

const client = createTidemindClient({ baseUrl: "http://localhost:3000", network: "testnet" });

try {
  const { data, meta } = await client.call("routeQuote", { body: { from: "usdc", to: "ngnc", amount: "2500" } });
  console.log(meta.source, data.routes[0]?.amountOut);
} catch (error) {
  if (isTidemindApiError(error) && error.code === "RATE_LIMITED") {
    // wait error.retryAfterSeconds
  }
}
```

Errors are `TidemindApiError` with a stable `code`: the server codes from `docs/api.md` plus `NETWORK_ERROR`, `INVALID_RESPONSE` and `ABORTED`.
