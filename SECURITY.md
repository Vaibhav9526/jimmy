# Security policy

Jimmy runs agents that can use tools and reach the network, so security is part of the product. This
page says what is protected, how it is checked and how to report a problem.

## Report a vulnerability

Use GitHub's private vulnerability reporting on this repository (Security tab, then "Report a
vulnerability"). Please do not open a public issue for a suspected vulnerability. Include the
version, the configuration, the steps to reproduce and the impact you observed, and leave out real
customer data, keys and private URLs. Reports are acknowledged within a few working days, and you
are credited if you want to be named.

## Supported versions

The `main` branch receives security fixes.

## What is in place

- **Sign-in.** Supabase tokens are verified against the project's published ES256 keys and checked
  for issuer, audience, age and a confirmed, non-anonymous email. `alg=none` and HS256 tokens are
  rejected. Each token can be exchanged once, and the exchange starts an `HttpOnly` cookie session.
  Only addresses on `JIMMY_ALLOWED_EMAILS` get in. Password and social routes are off in Supabase
  mode. Single-owner mode starts only on a loopback address unless the operator opts in.
- **Authorization.** The API checks access on every route. With separate owner and runtime database
  logins, Postgres row-level security separates accounts.
- **Origins and input.** Requests pass trusted-origin checks, per-client rate limits and body-size
  limits before a handler runs. A refusal the caller caused is a typed error, so internal detail
  does not leak.
- **Browser policy.** Web responses carry a content security policy, same-origin framing rules and
  `X-Content-Type-Options: nosniff`. Proxied and uploaded files keep the policy that belongs to
  them.
- **Secrets.** Secrets come from the environment or a generated file, are encrypted at rest and are
  never committed. The server refuses development placeholders outside development, and the example
  environment file ships with the secrets unset.
- **Outbound data.** Fetching a new site, or reading from a connector after outside content has
  entered a run, goes through the approval rules before data leaves.
- **Dependencies.** The lockfile is pinned, and `scripts/checks/dependency-audit.mjs` fails on a
  known-bad dependency that has no recorded review. `pnpm audit --prod` reports no high or critical
  advisories.

## How it is checked

The token verifier, the one-time exchange, repeat sign-in, the single-owner rules and the response
headers each have tests, and the database-backed ones run against a real Postgres. See the security
section of `docs/EVALUATION.md` for the files. CI runs the suite on every push, and a repository rule
fails the build if a secret-holding column is not covered by the secret backup.

## Reporting scope

In scope: authentication and session handling, authorization and row-level security, secret storage,
the content security policy, injection, SSRF and any path that lets one account read another's data.

Out of scope: denial of service from a deliberately broken deployment, findings that need an
already-compromised host, and reports that only name a scanner rule without a reachable path.

## For operators

Run the server behind TLS, keep `DATABASE_URL` and model keys out of source control, set the allowed
email list, and use a separate runtime database login so row-level security applies. The exact
settings are in `README.md` under Sign-in and security and Database.
