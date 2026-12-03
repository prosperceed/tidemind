# Issue drafts

32 scoped issues, ready to open on GitHub. They are drafts so the maintainer can open them in batches, set complexity in the Drips dashboard and add the `Stellar Wave` label only once the repository is approved.

Complexity mix: 10 Trivial, 19 Medium, 3 High. 11 are marked good first issue.

None of them involve transaction signing, key handling or moving funds. Draft 28 touches only the SEP-53 sign-in message.

The live SDEX and Classic pool adapters that drafts 1 and 2 originally described are now built, so those slots hold the next live-data tasks. Soroswap's API needs a key, so a Soroswap adapter is best proposed as an optional follow-up once Aquarius (draft 3) lands.

| # | Title | Area | Complexity | Good first issue |
| --- | --- | --- | --- | --- |
| 1 | [Persist live depth samples and serve 24-hour trends](01-persist-live-depth-samples-and-serve-24h-trends.md) | database | Medium |  |
| 2 | [Live Phoenix and Comet adapters over Stellar RPC](02-live-phoenix-and-comet-adapters-over-stellar-rpc.md) | venue adapter | High |  |
| 3 | [Aquarius pool adapter from the Aquarius backend API](03-aquarius-pool-adapter-from-the-aquarius-backend-api.md) | venue adapter | High |  |
| 4 | [Concentrated liquidity pool model](04-concentrated-liquidity-pool-model.md) | pricing | High |  |
| 5 | [Candlestick chart component](05-candlestick-chart-component.md) | charts | Medium |  |
| 6 | [Spread heatmap by pair and venue on Venues and Pools](06-spread-heatmap-by-pair-and-venue-on-venues-and-pools.md) | charts | Medium |  |
| 7 | [Export the pools table as CSV](07-export-the-pools-table-as-csv.md) | ui | Trivial | Yes |
| 8 | [Warn when a route only partially fills an orderbook](08-warn-when-a-route-only-partially-fills-an-orderbook.md) | router | Medium |  |
| 9 | [Accessibility audit with axe and fixes](09-accessibility-audit-with-axe-and-fixes.md) | accessibility | Medium |  |
| 10 | [Move focus to results after a route search](10-move-focus-to-results-after-a-route-search.md) | accessibility | Trivial | Yes |
| 11 | [Spanish locale](11-spanish-locale.md) | i18n | Medium | Yes |
| 12 | [Render page headers in the selected locale](12-render-page-headers-in-the-selected-locale.md) | i18n | Medium |  |
| 13 | [Localize validation messages on the Quoting Agent form](13-localize-validation-messages-on-the-quoting-agent-form.md) | i18n | Trivial | Yes |
| 14 | [API tests for method and network handling on every route](14-api-tests-for-method-and-network-handling-on-every-route.md) | api tests | Trivial | Yes |
| 15 | [Retry helper in the SDK that honors retry-after](15-retry-helper-in-the-sdk-that-honors-retry-after.md) | sdk | Medium |  |
| 16 | [Sequence diagram for the explain-route flow](16-sequence-diagram-for-the-explain-route-flow.md) | docs | Trivial | Yes |
| 17 | [Simulator fixtures for calm and stressed markets](17-simulator-fixtures-for-calm-and-stressed-markets.md) | simulator | Medium |  |
| 18 | [Compute pool metrics once per request](18-compute-pool-metrics-once-per-request.md) | performance | Medium |  |
| 19 | [OpenRouter LLM provider](19-openrouter-llm-provider.md) | ai provider | Medium |  |
| 20 | [Gemini LLM provider](20-gemini-llm-provider.md) | ai provider | Medium |  |
| 21 | [Route explainer prompt v2 with an eval comparison](21-route-explainer-prompt-v2-with-an-eval-comparison.md) | prompts | Medium |  |
| 22 | [Eval cases for stale and high-impact routes](22-eval-cases-for-stale-and-high-impact-routes.md) | evals | Trivial | Yes |
| 23 | [Single-flight for identical in-flight AI requests](23-single-flight-for-identical-in-flight-ai-requests.md) | ai cache | Medium |  |
| 24 | [Rate limit headers on AI routes](24-rate-limit-headers-on-ai-routes.md) | api | Trivial | Yes |
| 25 | [Insight writer template with length limits and tests](25-insight-writer-template-with-length-limits-and-tests.md) | ai templates | Trivial | Yes |
| 26 | [Countdown and single auto-retry for a rate-limited explanation](26-countdown-and-single-auto-retry-for-a-rate-limited-explanati.md) | ui states | Medium |  |
| 27 | [Show cache age on cached explanations](27-show-cache-age-on-cached-explanations.md) | ui states | Trivial | Yes |
| 28 | [Stellar Wallets Kit connector for sign-in](28-stellar-wallets-kit-connector-read-only.md) | wallet | Medium |  |
| 29 | [Re-run the last route query when back online](29-re-run-the-last-route-query-when-back-online.md) | ui states | Medium |  |
| 30 | [Show impact and fees on route cards on small screens](30-show-impact-and-fees-on-route-cards-on-small-screens.md) | ui | Trivial | Yes |
| 31 | [Wallet sign-in stats on the admin overview](31-wallet-sign-in-stats-on-the-admin-overview.md) | admin | Medium |  |
| 32 | [Sign out of every session from Settings](32-sign-out-of-every-session-from-settings.md) | wallet | Medium |  |
