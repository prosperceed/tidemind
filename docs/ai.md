# AI layer

All runtime AI lives in `packages/ai`. Nothing else in the repo calls a model provider.

## Principles

- **Models explain and recommend. Code decides.** Routing, gap detection, forecasting and risk checks are deterministic code. Agents only turn their results into text or propose parameters that code then validates.
- **Never sign, never move funds, never change limits.** No agent has access to keys, wallets or write paths.
- **Public market data only.** Prompts are built from explicit allow-listed fields (`toExplainerInput`). There is no wallet or user field to leak.
- **Every output is validated.** Model output is parsed with a Zod schema. Invalid output is retried once, then replaced by a deterministic template.
- **Label it.** The UI marks AI text, names the provider, model and prompt version, and shows the inputs it was based on. Template fallbacks are labelled as templates.

## Providers

`LlmProvider.complete({ schemaName, schema, messages, tier, temperature, maxTokens, timeoutMs, signal })` returns `{ data, provider, model, usage, latencyMs }` or throws an `LlmError` with a `kind`: `rate-limited`, `timeout`, `invalid-output`, `unavailable`, `auth`, `bad-request` or `aborted`.

| Provider | Use | Notes |
| --- | --- | --- |
| `GroqProvider` | Primary hosted provider | OpenAI-compatible endpoint, strict JSON Schema output. Model IDs come from `GROQ_MODEL_FAST` and `GROQ_MODEL_REASONING`, never from code |
| `OllamaProvider` | Local models, no hosted key | Native `/api/chat` with the JSON schema in `format` |
| `MockProvider` | Default with no config, and all tests | Deterministic, offline, still goes through JSON parsing and schema validation. Supports scripted failures |

`ProviderChain` tries providers in `AI_PROVIDER_ORDER`. Any failure except a caller abort moves to the next provider after full-jitter exponential backoff. With no provider configured, the runtime uses the mock provider, so the app runs keyless.

Adding a provider (Gemini, Cerebras, OpenRouter): see [extending.md](extending.md#llm-providers).

## Free-tier discipline

Groq limits are per organization and per model and change over time; the console limits page is the source of truth. Tidemind keeps calls low:

- Results are cached by `agent:promptVersion:sha256(canonical input)`. Phase 1 uses an in-memory LRU with a 15 minute TTL; Phase 2 moves it to the `ai_cache` table with the same interface.
- `/api/ai/*` routes have a per-client token bucket (`AI_RATE_LIMIT_PER_MINUTE`, default 12).
- The insight-writer only writes the six most severe insights per request, and its results are cached for 30 minutes by finding, so repeat page views cost no model calls. Moving it to a schedule is Phase 2.
- No client component ever calls a model.

## Agents

| Agent | Status | Input | Output |
| --- | --- | --- | --- |
| `route-explainer` | Built | Chosen route, alternatives, mid price, warnings | Summary, 2 to 4 reasons, up to 3 risks, confidence |
| `insight-writer` | Built | One detector finding: pair, kind, severity, venues, measured signals | Title and two or three sentence body. Falls back to the detector's template text |
| `quote-advisor` | Phase 5 | Pair stats and user limits | Spread and inventory proposals, clamped by limits in code |

### Route explainer flow

1. Reduce the quote to `RouteExplainerInput` (public fields only).
2. No provider configured: return the template with `fallbackReason: "no-provider"`.
3. Cache hit: return it with `origin: "cache"`.
4. Call the chain on the `fast` tier. On `invalid-output`, retry once.
5. On any other failure, or a second invalid output, return the template with the reason.

## Prompts

Prompts are versioned files in `packages/ai/prompts/<agent>/vN.ts`, exporting `version`, `system`, `buildUser` and `parseUser`. To change a prompt, add `v2.ts`, point `prompts/index.ts` at it and run the evals. The version is part of the cache key, so old outputs are never served for a new prompt.

### Insight writer flow

1. The insights service runs the classical detectors on the snapshot (live or fixture) and writes template text for every finding.
2. The six most severe findings go to the agent with public facts only: pair codes, venue names and the measured signals.
3. Paused by an admin, no provider, rate limited, timeout, or two invalid outputs: the template text stays, and the card says so.
4. Each card carries `text.origin`, `text.provider` and `text.promptVersion`. Provider calls and fallbacks (not cache hits) are logged in the admin AI request log.

## Evals

`packages/ai/evals` holds fixtures and content checks for both agents.

- **route-explainer**: quote fixtures; checks schema validity, mentions of the destination asset and a chosen venue, no account ids, no trading advice, warnings surfaced as risks, and no high confidence when warnings exist.
- **insight-writer**: findings taken from live mainnet detector output (`evals/insight-fixtures`); checks schema validity, that the pair is named and a measured value is used, no trading advice or price predictions, no account ids, and no claim that manipulation happened. The template text for every case must pass the same checks, so fallbacks are safe too.

```bash
pnpm eval:ai
```

```bash
pnpm eval:ai --provider groq
```

The first runs offline against the mock provider and is part of CI. The second needs `GROQ_API_KEY` and fails if the model falls back to the template. Add a route case by dropping a quote JSON into `evals/fixtures/`, or an insight case into `evals/insight-fixtures/`.
