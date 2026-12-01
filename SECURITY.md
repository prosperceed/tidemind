# Security policy

## Reporting a vulnerability

Please do not open a public issue for a security problem. Use GitHub's private vulnerability reporting instead: open the repository's **Security** tab and choose **Report a vulnerability**.

Include what you found, how to reproduce it, and what an attacker could do with it. We acknowledge reports within 48 hours and aim to ship a fix or mitigation within 14 days for anything serious. We will credit you in the release notes unless you ask us not to.

## Scope

In scope: this repository's code, including the web app, API routes, AI layer, database schema and Soroban contracts.

Out of scope: third-party services (Stellar networks, Horizon, RPC providers, venue contracts, Groq, Neon) and issues that need a compromised machine or browser.

## What Tidemind promises today

- The app never asks a wallet to sign anything and never handles private keys or seed phrases.
- Provider keys such as `GROQ_API_KEY` live only in server environment variables. They are validated at startup, never logged, and never sent to the browser.
- Model prompts carry only public market data. Wallet addresses and user identifiers are never sent to a model provider.
- Model output is advisory. It cannot sign, move funds or change risk limits.
- The database stores public keys only. The schema rejects anything that is not a well-formed `G...` key in `wallet_profiles`.

The full analysis is in [docs/threat-model.md](docs/threat-model.md).

## Supported versions

Tidemind is pre-1.0. Only the latest `main` is supported.
