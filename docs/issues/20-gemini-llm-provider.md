# Gemini LLM provider

**Complexity:** Medium  
**Good first issue:** No  
**Suggested labels:** `ai provider`, `complexity: medium`

## Context

A second hosted provider gives the chain a real fallback when Groq is rate limited.

## Acceptance criteria

- [ ] `GeminiProvider` implements `LlmProvider` against Google's documented API with JSON schema output, sources cited in `docs/research.md`
- [ ] Model IDs from env, never hardcoded
- [ ] Maps Gemini error responses to `LlmErrorKind`

## Files or modules to touch

- `packages/ai/src/providers/gemini.ts`
- `packages/ai/src/config.ts`
- `packages/ai/src/runtime.ts`
- `.env.example`
- `docs/research.md`

## Test expectations

Same provider test matrix as the Groq provider.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
