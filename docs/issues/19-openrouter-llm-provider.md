# OpenRouter LLM provider

**Complexity:** Medium  
**Good first issue:** No  
**Suggested labels:** `ai provider`, `complexity: medium`

## Context

`docs/ai.md` lists OpenRouter as a planned provider. It gives contributors access to many models through one key.

## Acceptance criteria

- [ ] `OpenRouterProvider` implements `LlmProvider` using OpenRouter's documented chat completions endpoint and structured output support, cited in `docs/research.md`
- [ ] Model IDs and key from env, added to `AiConfigSchema`, `buildProviders` and `.env.example`
- [ ] Selectable in `AI_PROVIDER_ORDER`

## Files or modules to touch

- `packages/ai/src/providers/openrouter.ts`
- `packages/ai/src/config.ts`
- `packages/ai/src/runtime.ts`
- `.env.example`
- `docs/research.md`

## Test expectations

Provider tests with mocked fetch: success, 429 with retry-after, timeout, invalid JSON, schema failure.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
