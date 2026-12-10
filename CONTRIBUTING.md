# Contributing

Thanks for helping Jimmy. This page is the short path from a fresh checkout to a change that
passes review. The long rules live in `AGENTS.md`; the commands here are the ones to run.

## Set up

You need Node 24 or newer, pnpm 12 and either Docker or your own Postgres 16 or newer.

```bash
pnpm install
pnpm dev
```

`pnpm dev` starts the web app on `http://127.0.0.1:5173`, the API on port 3100, and a local
database when `DATABASE_URL` is empty. `pnpm install` also installs the Husky hooks.

## Before you push

```bash
pnpm verify
```

That runs, in order:

- `pnpm lint`: Biome over the repository; a warning fails the build.
- `pnpm check`: the TypeScript typecheck for every package.
- `pnpm checks`: the repository rules under `scripts/checks`.
- `pnpm test`: the unit suite.

Run the narrowest test that covers your change while you work. Leave the full verify and any
database jobs to the pre-push hook and CI when you can.

## What a change should look like

- One feature or fix per pull request. Keep the title and description readable by someone outside
  the project.
- Shared behavior belongs in `packages/`; an app only wires it to its surface. Do not add a
  provider-specific environment variable; configure providers through the shared connection
  settings.
- Reach for an existing primitive before writing a new one. Comment only where the code cannot say
  why.
- A new refusal the caller caused extends `ClientError` from `@jimmy/core`.
- Model-facing copy lives in a `*.prompt.ts` or `*.tool-definition.ts` file.
- A new convention that a check can enforce belongs in `scripts/checks`, with a test, rather than
  in prose.

## Tests

Add a test for a behavior no existing test would catch if it broke. Call functions directly instead
of mocking a module. Keep tests deterministic and offline; a test that starts a process goes in
`vitest.processes.json`. See `docs/TESTING.md` for the layers and the database gate.

## Accessibility and security

UI work follows `docs/ACCESSIBILITY.md`: semantic landmarks, labelled controls, a visible focus
ring, an accessible name for an icon-only button, and a live region for a change that happens
without navigation. `pnpm lint` enforces the mechanical rules, and the axe tests catch the rest.

Security-sensitive changes include auth, secrets, sandbox boundaries, host commands and
integrations. Describe the threat and the boundary in the pull request, and follow
`SECURITY.md` for a vulnerability rather than opening a public issue.

## Pull request description

Use the template in `.github/pull_request_template.md`:

- `## What`: the change in plain words.
- `## Why`: the product reason.
- `## Changes`: the decisions a reviewer needs, at most about eight bullets.
- `## Risk`: optional.
- `## Tested`: the kinds of tests you ran, and what you did not test.

For a schema, UI or prompt change, say why a smaller change would not do and quote new user-facing
copy. Embed the CI screenshot for a UI change. Then follow `.agents/skills/pr-watch/SKILL.md` until
CI and the review bots finish.
