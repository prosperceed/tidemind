# Admin console

The admin console at `/admin` lets maintainers operate Tidemind without a deploy: take a venue out of routing, pause model calls, tune AI rate limits, clear the explanation cache, manage admin accounts and review an audit trail of every change.

## Set up

The console needs a database. The public app does not.

```bash
pnpm db:migrate
```

```bash
pnpm admin:create --email you@example.com --name "Your Name"
```

The second command creates an **owner** and prints a temporary password once. Sign in at `/admin/login`; you are asked to choose a new password before anything else. There are no default accounts.

### Local development without a database

Set `ADMIN_STORE=memory` in `.env` and restart `pnpm dev`. The server prints a temporary password for `dev@tidemind.local` (change it with `ADMIN_DEV_EMAIL`). Everything lives in memory and disappears on restart. The server refuses to start with this setting when `NODE_ENV=production`.

## Roles

| Role | Can |
| --- | --- |
| Viewer | Read every admin page |
| Operator | Viewer, plus set venue overrides, change AI settings, clear the AI cache |
| Owner | Operator, plus create admins, change roles, disable accounts, reset passwords |

Every role can change its own password. Nobody can change their own role or status, so an owner cannot lock themselves out by accident.

## Tools

| Page | What it does |
| --- | --- |
| Overview | Database reachability and latency, venue status counts, model calls on or off, AI requests in the last 24 hours by origin, admin counts, recent activity |
| Venues | Override a venue's adapter-reported status. **Offline** removes the venue from routing and from the public pool lists for every user within 10 seconds. Every override needs a reason. Admin pages read mainnet, which is live when `TIDEMIND_DATA_SOURCE=live` |
| AI controls | Pause model calls (route explanations and insight text both fall back to their deterministic templates), set the per-client rate limit on `/api/ai/*`, see provider configuration (never keys), cache hit rate, clear the cache, recent requests |
| Users | Add admins (a one-time temporary password is shown once), change roles, disable or re-enable, reset passwords |
| Audit log | Every admin action and failed sign-in, newest first, filterable by action. Append-only |
| Account | Profile, session expiry, change password |

Runtime settings and overrides are cached for 10 seconds per server instance, so a change reaches every instance within that window.

## Security model

- **Passwords**: scrypt (N=16384, r=8, p=1) with a random salt per password. A database check rejects anything that is not an scrypt hash. Policy: at least 12 characters with a letter and a digit.
- **Sessions**: a 256-bit random token in an `HttpOnly`, `SameSite=Strict` cookie (`Secure` in production). The database stores only its SHA-256, so a database leak cannot be replayed as a login. Sessions end after 12 hours, or after 2 hours idle.
- **Brute force**: 10 sign-in attempts per minute per client, and an account locks for 15 minutes after 5 wrong passwords. Unknown emails and wrong passwords get the same message and take the same time.
- **Cross-site requests**: every admin write checks that `Origin` matches the host, on top of `SameSite=Strict`.
- **Authorization** is enforced on the server for every API call. `proxy.ts` only redirects visitors without a session cookie to sign-in; it is a convenience, not the security boundary.
- **Temporary passwords**: accounts created by an owner or reset start with a temporary password. Until it is changed, only the account endpoints work.
- **Revocation**: disabling an admin or resetting their password signs them out everywhere. Changing your own password signs out your other sessions.
- **Audit**: sign-ins, failed sign-ins, sign-outs and every change are recorded with the actor and target. Passwords and tokens are never written to the log.
- **AI logging** stores the agent, origin, provider, model, fallback reason, latency and a hash of the inputs. Never the inputs themselves.

## API

Endpoints live under `/api/admin`; see [api.md](api.md#admin). They use the same envelope and error codes as the public API, plus `UNAUTHORIZED`, `FORBIDDEN`, `CONFLICT` and `NOT_CONFIGURED`.
