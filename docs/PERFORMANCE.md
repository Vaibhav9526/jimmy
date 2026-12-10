# Performance and efficiency

Jimmy is built to start fast, stay small and do work only when it is needed. This page records what
was measured and where the choices that produce those numbers live.

## Measured

Measured on a laptop with Node 26, Postgres in Docker and the production build.

| What                                             | Result                                  |
| ------------------------------------------------ | --------------------------------------- |
| JavaScript and CSS on the first page load        | 566 KB gzipped, in 50 files             |
| All application JavaScript                       | 7.9 MB, split into 256 chunks           |
| Idle memory: API, worker and web server together | about 270 MB (the database is separate) |
| Repository size                                  | 8.5 MiB as a git pack                   |

Heavy views such as charts, diagrams and the settings screens are their own chunks, so the first
screen never pays for them.

## What produces these numbers

- **Code splitting.** Routes and heavy views load on demand, so only the first screen's code is on
  the critical path (`apps/web/vite.config.ts` builds the chunks).
- **A small web server.** `pnpm start` serves the built app from a standalone Node server instead of
  a bundler's preview server (`apps/web/server/standalone-server.ts`).
- **Direct processes.** The API, worker and web server run as plain `node` processes without a
  package-manager wrapper around each one (`scripts/start.mjs`).
- **Work that can wait, waits.** The plugin catalog loads in the background when the API starts, so
  the Integrations screen opens in milliseconds instead of waiting for it
  (`apps/api/src/routes/capabilities.ts`). `JIMMY_LOW_MEMORY=true` skips work that is done ahead of
  use.
- **Work starts at once.** A run begins in the process that has it. The job queue is only the
  durable backup, and clients re-read after a server signal instead of polling
  (`docs/ARCHITECTURE.md`).
- **Small connection pools.** Pool sizes are modest and configurable, so a hosted database with few
  connections is enough.
- **Lean dependencies.** Unused vendor SDKs were removed, and a repository rule keeps unused exports
  out (`scripts/checks`).

## Reproduce it

```bash
pnpm install
pnpm build        # production build; chunk sizes are printed per file
pnpm start        # runs the API, worker and web server from the build
```

Idle memory can be read from the operating system's process list for the three `node` processes
that `pnpm start` launches.
