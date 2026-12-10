# Evaluation guide

This page is the reviewer's index to how Jimmy meets each quality criterion. Every repository path
named here is checked by `scripts/checks/evaluation-evidence.test.mjs`, so the guide stays in step
with the code.

Run everything with:

```bash
pnpm install
pnpm verify
```

That runs the zero-warning lint, the typecheck, the repository rules and the unit suite, in that
order. CI runs the same steps on every push and pull request (`.github/workflows/ci.yml`), and the
Husky hooks run the lint before a commit and the repository rules before a push.

## Code Quality

**What it ensures.** One TypeScript workspace with shared packages, a strict compiler, one formatter
and one linter. Behavior lives in `packages/`; the apps only connect it to a surface. Model-facing
text lives in prompt files, vendor SDKs stay behind adapter interfaces, and a refusal the caller
caused is a typed error, not a string.

**Where it lives.**

- `tsconfig.base.json`: strict mode, `noUncheckedIndexedAccess` and `verbatimModuleSyntax` for every
  package.
- `biome.jsonc`: one lint and format configuration. A warning fails the build.
- `packages/core/src`, `packages/contracts/src` and `packages/adapters/src`: the shared logic.
- `scripts/checks`: repository rules, including ratchets that stop a fixed violation returning,
  import-boundary rules and a check that an export is used.
- `scripts/feature-map/feature-map.mjs`: keeps the list of user-facing places in step with the app.

**How it is checked.** `pnpm lint`, `pnpm check` and `pnpm checks` run on every change, in CI and in
the hooks (`.husky/pre-commit`, `.husky/pre-push`). Each repository rule names its fix in its
failure message. Architecture is described in `docs/ARCHITECTURE.md`.

## Security

**What it ensures.** Sign-in is owned by the server. Supabase tokens are verified against the
published ES256 keys and checked for issuer, audience, age and a confirmed email. Each token is
exchanged once for an `HttpOnly` cookie session, and password and social routes are off while
Supabase mode is on. Only addresses on the allow-list get in. Row-level security separates accounts
when the runtime login differs from the owner login. Secrets are encrypted at rest and never
committed, and the server refuses development placeholders outside development. Web responses carry
a content security policy, same-origin framing rules and `nosniff`. Requests pass trusted-origin
checks, body limits and per-client rate limits, and failures are recorded as security events.

**Where it lives.**

- `packages/adapters/src/providers/auth/supabase/session.ts`: strict token verification.
- `apps/api/src/auth/supabase-session.ts`: the one-time exchange and account linking.
- `apps/api/src/auth/trusted-origins.ts`, `apps/api/src/http/request-body-limit.ts` and
  `apps/api/src/auth/security-audit.ts`: origin checks, size limits and the security event log.
- `packages/contracts/src/clients/content-security-policy.ts` and
  `apps/web/server/preview-middleware.ts`: the browser policy and its headers.
- `packages/db/src/database/row-security.ts` and `packages/db/prisma`: isolation between accounts.
- `packages/core/src/node/secrets-guard.ts`: secret handling and placeholder refusal.
- `scripts/checks/dependency-audit.mjs`: fails on a known-bad dependency without a recorded review.

**How it is checked.** The verifier has tests for expired tokens, wrong issuer or audience, bad
signatures, `alg=none`, HS256, key rotation, unconfirmed and anonymous users
(`packages/adapters/src/providers/auth/supabase/session.test.ts`). The exchange, repeat sign-in and
the single-owner rules run against a real database
(`apps/api/src/auth/supabase-session.postgres.test.ts`). The headers have their own test
(`apps/web/server/preview-middleware.test.ts`). `pnpm audit --prod` reports no high or critical
advisories. The policy and reporting process are in `SECURITY.md`.

## Efficiency

**What it ensures.** The browser loads only what the first screen needs: heavy views are separate
chunks that load on demand. The server runs as plain Node processes with a small standalone web
server, and work that can wait runs in the background.

**Where it lives.**

- `apps/web/vite.config.ts`: code splitting and the production build.
- `apps/web/server/standalone-server.ts`: the lightweight web server used by `pnpm start`.
- `scripts/start.mjs`: runs the API, worker and web server directly with `node`.
- `apps/api/src/routes/capabilities.ts`: the plugin catalog loads in the background at start-up.

**How it is checked.** Measured numbers, and how to reproduce them, are in `docs/PERFORMANCE.md`.
Repository rules under `scripts/checks` guard the bundle and keep dead exports out.

## Testing

**What it ensures.** Tests sit beside the code they cover and run offline and deterministically.
About 970 test files hold more than 11,000 test cases, and the last full run passed more than 17,900
tests. The agent core has the deepest coverage: approvals, the run executor, routines, tools, MCP
and the core run logic are each above 90% line coverage. `packages/core`, `packages/contracts`,
`packages/page-kit`, `packages/chat-ui` and `packages/logging` are each above 93%.

**Where it lives.**

- Unit tests beside each source file in `packages/` and `apps/`.
- `scripts/checks`: repository rules, run with `pnpm checks`.
- `vitest.config.ts`: the runner, with a coverage configuration (`pnpm test:coverage`).
- `.github/workflows/ci.yml`: runs the suite on every push and pull request.

**How it is checked.** `docs/TESTING.md` explains the layers, the commands and the conventions.

## Accessibility

**What it ensures.** The app works with a keyboard, a screen reader and voice. There is a skip link,
one `h1` per page, real buttons and links, labelled fields and named icon buttons. Replies are
announced, motion follows the reduced-motion setting, and the colour palette meets WCAG AA for text
in both themes. Dictation and read-aloud use ElevenLabs speech-to-text and text-to-speech.

**Where it lives.**

- `apps/web/src/pages/shell/skip-to-main.tsx`: the skip link.
- `packages/ui-tokens/src/index.ts`: the colour palettes.
- `apps/web/src/lib/calls/dictation.ts` and `apps/web/src/pages/shell/chat/use-read-aloud.ts`: voice
  in and out.
- `biome.jsonc`: accessibility lint rules that fail the build.

**How it is checked.** axe runs against real components in
`apps/web/src/lib/accessibility.test.tsx`, `apps/web/src/lib/ui-accessibility.test.tsx` and
`apps/web/src/components/status-messages.a11y.test.tsx`, and the skip link has its own test
(`apps/web/src/pages/shell/skip-to-main.test.tsx`). `packages/ui-tokens/src/contrast.test.ts`
verifies the WCAG AA contrast of the text palette. `docs/ACCESSIBILITY.md` has the full picture.

## Problem Statement Alignment

**What it ensures.** Challenge 1 asks for an AI agent that gets things done: it executes multi-step
tasks on its own, makes decisions, uses tools and adapts. Jimmy does each of these, and
`docs/PROBLEM_STATEMENT.md` maps every clause to the code that does it and the test that proves it.

**Where it lives.**

- `packages/adapters/src/runs/executor/executor.ts`: the multi-step run loop.
- `packages/adapters/src/tasks/background-helpers.ts` and `packages/adapters/src/tools/fleet-tools.ts`:
  delegating work and managing a team of agents.
- `packages/adapters/src/approvals/auto-review.ts`: decisions that stop for approval.
- `packages/adapters/src/mcp/mcp-connector.ts`: tools through MCP.
- `packages/adapters/src/routines/routine-backoff.ts` and
  `packages/adapters/src/routines/routine-failure-pause.ts`: adapting to failures.
- `packages/adapters/src/memory/memory-context.ts` and `packages/core/src/skills/agent-skill.ts`:
  memory and reusable skills.

**How it is checked.** Each of those has tests listed in `docs/PROBLEM_STATEMENT.md`.

## Keeping this page true

`scripts/checks/evaluation-evidence.test.mjs` fails if a criterion loses its section, if a path named
in a backtick here no longer exists, or if the README stops linking the companion pages. A moved
file breaks that check instead of leaving a dead link.
