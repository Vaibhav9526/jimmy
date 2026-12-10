# Testing

Jimmy keeps its tests beside the code and runs them offline and deterministically. This page covers
the layers, the commands, and what the suite protects.

## At a glance

- About 970 test files with more than 11,000 test cases.
- The last full run passed more than 17,900 tests with no failures.
- Lint runs with zero warnings, the typecheck covers all 19 packages, and 255 repository rules pass.
- CI runs lint, typecheck, repository rules and the unit suite on every push and pull request
  (`.github/workflows/ci.yml`).

## Layers

| Layer            | What it proves                                                               | Where                                              |
| ---------------- | ---------------------------------------------------------------------------- | -------------------------------------------------- |
| Unit             | A function or component keeps its contract, including edge cases             | beside each source file in `packages/` and `apps/` |
| Repository rules | A convention holds across the repo: import boundaries, no dead exports, more | `scripts/checks`                                   |
| Accessibility    | Real components render without structural axe violations                     | `apps/web/src/lib/accessibility.test.tsx`          |
| Contrast         | Every text colour pair in both palettes meets WCAG AA                        | `packages/ui-tokens/src/contrast.test.ts`          |
| Security         | Sign-in, row-level security and secrets behave against a real database       | files named `*.postgres.test.ts`                   |
| Process          | A server or proxy starts and answers over a real socket                      | `vitest.processes.json`                            |

## What the suite protects

Coverage is measured with v8 across `apps/` and `packages/`. The agent core is the most thoroughly
tested part:

| Area                            | Line coverage |
| ------------------------------- | ------------- |
| Run executor                    | 100%          |
| Approvals                       | 97%           |
| MCP connector and OAuth         | 94%           |
| Routines (adapters and core)    | 92% to 94%    |
| Background tasks and delegation | 93%           |
| Built-in tools                  | 92%           |
| Core run logic                  | 91%           |
| `packages/logging`              | 97%           |
| `packages/page-kit`             | 96%           |
| `packages/core`                 | 94%           |
| `packages/chat-ui`              | 94%           |
| `packages/contracts`            | 94%           |
| `packages/auth`                 | 89%           |

## Running

```bash
pnpm test                 # the unit suite, plus the pnpm script test
pnpm test:coverage        # the same suite with a v8 coverage report
pnpm checks               # the repository rules
pnpm verify               # lint, typecheck, repository rules and tests, in order
```

Database-backed tests run when `VERIFY_DATABASE=1` and `DATABASE_URL` point at a migrated Postgres:

```bash
VERIFY_DATABASE=1 DATABASE_URL=postgres://... pnpm exec vitest run apps/api/src/auth
```

## Conventions

- A test exists for behaviour that no other test would catch breaking.
- Call functions directly. Mock a module only at a boundary that cannot run offline.
- Tests do not depend on the network, the clock or the developer's shell. The proxy test, for
  example, clears both the upper- and lower-case `NO_PROXY` variables.
- A test that starts a process is listed in `vitest.processes.json` and runs in its own worker.
- A skipped test names its reason.
