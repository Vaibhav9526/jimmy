# Jimmy

**An AI agent workspace that gets things done, powered by Google Gemini.** Give Jimmy a goal and a team of AI agents plans it,
splits it up, uses real tools, asks you before anything risky, and keeps working on a schedule
while you do something else.

## In plain words

- **Agents** are AI helpers, each with a name, memory, instructions and tools.
- **Chats** are where you talk to one agent or a group of them. They can message each other.
- **Routines** run an agent on a schedule or when a webhook fires, such as "every morning, summarise
  the news".
- **Approvals** stop an agent before it sends, pays or deletes anything, until you say yes.
- **Tools** are what agents can use: files, memory, schedules, skills, any MCP server and
  connected apps.

You run it on your own machine, in English or Hindi, with your own model keys.

## Built on Google AI

Google Gemini is the default brain of Jimmy, and Google's agent tooling plugs straight in. Other providers work too.

| Google capability                | How Jimmy uses it                                                                                                                                     |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Gemini API**                   | A first-class model provider. Paste an API key in **Settings → Models** and agents think with Gemini.                                                 |
| **Gemini on Vertex AI**          | The same Gemini models through your Google Cloud project, with its own project and region settings.                                                   |
| **Gemini tool use and thinking** | Tool calls and thought signatures are replayed in the form Gemini expects, so multi-step runs stay coherent.                                          |
| **Google Antigravity**           | Optional: if the Antigravity CLI (`agy`) is installed on your machine, Jimmy can run an agent through it, with Jimmy's tools and instructions loaded. |

Other providers work the same way: any OpenAI-compatible endpoint (for example Sarvam Token Factory)
and more. Start with Gemini: its tool calls and thought signatures get dedicated handling.

## Quick start

You need Node 24 or newer, pnpm, and Docker (for the local Postgres) or your own Postgres 16+.

```bash
pnpm install
pnpm dev
```

Open `http://127.0.0.1:5173`, create your account, then add a Gemini key in
**Settings → Models**. `pnpm dev` starts its own database. For a production-like run use
`pnpm start` (see below).

## How Jimmy meets Challenge 1

_Challenge 1 · Autonomous Systems: build an AI agent that gets things done. It should independently
execute multi-step tasks, make decisions, interact with tools, and adapt to changing circumstances._

| The brief asks for           | What Jimmy does                                                                                                                                                                                                         | Where it lives                                                                                                                                |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Multi-step tasks, unattended | An agent works through a task over many model and tool turns, hands parts of it to background helpers, and reports back in the chat. Routines start the same runs on a schedule or from a webhook.                      | `packages/adapters/src/runs/`, `packages/adapters/src/tasks/background-helpers.ts`, `apps/worker`                                             |
| Multi-agent workflows        | Bots sit in group chats, message each other, and can create and configure bots, groups and routines through fleet tools. Peer exchanges are recorded in the conversation.                                               | `packages/core/src/peers/`, `packages/adapters/src/tools/fleet-tools.ts`                                                                      |
| Decisions                    | The agent decides when to act, when to ask you a question and when to ask permission. Risky actions (sending, paying, deleting, calling an outside tool) stop for approval, optionally pre-checked by a reviewer model. | `packages/adapters/src/approvals/`, `packages/core/src/runs/action-approval.ts`, `packages/core/src/asks/`                                    |
| Tools                        | Built-in tools for files, memory, schedules and skills; any MCP server and connected apps.                                                                                                                              | `packages/adapters/src/tools/`, `packages/adapters/src/mcp/`, `packages/adapters/src/computers/`, `infra/sandboxes/`                          |
| Adapting                     | Routines back off after failures and pause themselves when they keep failing. Agents keep notes between conversations and can save what they learn as reusable skills.                                                  | `packages/adapters/src/routines/routine-backoff.ts`, `routine-failure-pause.ts`, `packages/adapters/src/memory/`, `packages/core/src/skills/` |
| Workflow automation          | Routines with a schedule or webhook trigger, a run history, and delivery of results to the chat.                                                                                                                        | `packages/core/src/routines/`, `packages/adapters/src/routines/`, `apps/worker`                                                               |

### A task to try

You need one model key (see **Models** below). Create two bots, put them in a group, and ask the
first: _"Research this week's three biggest stories about a topic you care about, have the second
bot check the claims, and send me a summary every morning."_ You should see the first bot plan the
work and hand part of it over, the second reply in the same conversation, an approval card before
anything leaves the workspace, and a routine appear under **Routines** that you can run now or pause.
The exact wording of each step depends on the model you connect.

## Run it on your machine in more detail

You need Node 24 or newer, pnpm, and either Docker or your own Postgres 16 or newer.

```bash
pnpm install
pnpm dev      # development: web on http://127.0.0.1:5173, API on :3100
```

`pnpm dev` starts a Postgres container and applies migrations for you when `DATABASE_URL` is not
set. Open the app, create your account, then connect a model in **Settings → Models**.

For a production-like run from the build, point `.env` at a database and start it:

```bash
cp .env.example .env     # set DATABASE_URL (and DATABASE_MIGRATION_URL, see Database)
pnpm start               # builds if needed, migrates, runs API, worker and web on loopback
```

`pnpm start` generates the secrets it needs on first run and keeps them in `data/local-secrets.json`,
which is never committed.

### Models

- **Google Gemini:** add an API key (Gemini API) or use Vertex AI with your project and region.
- **OpenAI-compatible:** add a base URL, key and model id, for example Sarvam Token Factory at
  `https://api.sarvam.ai/v2`.
- Both live in **Settings → Models** and are stored encrypted.

### Voice and accessibility

Jimmy can be used by voice, which helps people who find typing or reading on a screen hard.
[ElevenLabs](https://elevenlabs.io) is the voice provider:

- **Speak instead of typing.** Dictation turns speech into text in the message box, using
  ElevenLabs speech-to-text (Scribe).
- **Hear replies.** Read aloud speaks an agent's answer, using ElevenLabs text-to-speech.
- **Talk to an agent.** Voice chat combines the two, so you can speak a request and listen to the
  answer.

Add your ElevenLabs key in **Settings → Voice**. Voice stays off until you do, and other voice
providers can be used instead. Voice works alongside the keyboard, the skip link, labelled controls
and screen-reader support described under Checks.

## Sign-in and security

`AUTH_MODE` picks how people get in:

| Mode           | Who can sign in                                                                           | When to use it                   |
| -------------- | ----------------------------------------------------------------------------------------- | -------------------------------- |
| `builtin`      | Email and password accounts held in Jimmy's own database.                                 | Default.                         |
| `supabase`     | Only people on `JIMMY_ALLOWED_EMAILS`, after a one-time email code from Supabase Auth.    | Real accounts, several users.    |
| `single-owner` | Everyone who can reach the server is the one owner. Starts only on a loopback `API_HOST`. | A private machine you alone use. |

**Supabase Auth.** The browser asks Supabase for an emailed code, then sends the resulting token to
`POST /api/auth/supabase/session`. The API accepts it only if all of this holds, and answers any
failure with the same generic refusal:

- The signature verifies against the project's published ES256 keys, which are fetched from
  `/auth/v1/.well-known/jwks.json`, cached, and refreshed when a key rotates. `alg=none` and
  HS256 tokens are rejected.
- Issuer, audience, expiry and not-before are correct, and the token is under five minutes old.
- The user is not anonymous, has a confirmed email, and Supabase confirms the user and email again
  server-side.
- The email is on `JIMMY_ALLOWED_EMAILS` (exact addresses or `@domain` entries). The server will not
  start in `supabase` mode with an empty list unless `JIMMY_ALLOW_ANY_SUPABASE_USER=true`, because
  Supabase projects often leave sign-up open.
- Each token can be exchanged once. The Supabase session is ended right after, and Jimmy starts its
  own cookie session (`HttpOnly`, `Secure` in production).
- The route is rate limited per client, and failed exchanges and rate-limit hits are written to the
  security event log.
- While `supabase` mode is on, the password, sign-up and social sign-in routes are switched off.

```dotenv
AUTH_MODE=supabase
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
JIMMY_ALLOWED_EMAILS=you@example.com,@yourteam.example
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

The `VITE_` values are public and are baked into the web build. Run
`pnpm --filter @jimmy/web build` after changing them if you already built the app.

In **Authentication → URL Configuration**, set **Site URL** to Jimmy's public `WEB_ORIGIN`.
The email-code flow needs no redirect URL. Keep email confirmation on and anonymous sign-ins off.
If you close sign-ups, create or invite allowed users before they sign in. Edit both the
**Confirm signup** and **Magic link** templates to show `{{ .Token }}` and set email codes to six
digits. Use an ES256 signing key and confirm that
`${SUPABASE_URL}/auth/v1/.well-known/jwks.json` publishes its public key. Supabase's built-in
sender is rate limited and only reaches members of your Supabase organization. Configure SMTP
before inviting other users. Start with only the intended owner's email on `JIMMY_ALLOWED_EMAILS`,
then expand the list after that owner signs in.

**The rest.**

- Row-level security: with a separate owner and runtime database login the app cannot bypass it, and
  it warns when they are the same.
- Secrets come from the environment or a generated file. Nothing is committed, and the server
  refuses development placeholders outside development.
- Content is encrypted at rest on server installs, and model keys are stored encrypted.
- `single-owner` mode refuses to start on a non-loopback address unless you also set
  `JIMMY_I_UNDERSTAND_ANYONE_CAN_OWN_THIS=true`.
- Report a suspected vulnerability as described in [SECURITY.md](SECURITY.md). The
  [security section of the evaluation guide](docs/EVALUATION.md#security) lists the controls and
  the tests that exercise them.

## Database

Jimmy needs Postgres 16 or newer and uses `LISTEN/NOTIFY`, so a pooler must be in session mode.

- **Local:** leave `DATABASE_URL` empty and `pnpm dev` runs a container.
- **Supabase:**
  1. In a dedicated project, disable the Data API and turn on SSL enforcement.
  2. Copy the **Session pooler** host from **Connect**. The example uses the Mumbai host. Use the
     host listed for your project. The direct host is IPv6-only on the free plan.
  3. Pooler usernames carry the project reference, as in `ROLE.PROJECT_REF`. Use session mode on
     port **5432**; 6543 is transaction mode.

  ```dotenv
  DATABASE_URL=postgresql://jimmy_runtime.PROJECT_REF:RUNTIME_PASSWORD@aws-0-ap-south-1.pooler.supabase.com:5432/postgres?sslmode=require
  DATABASE_MIGRATION_URL=postgresql://jimmy_owner.PROJECT_REF:OWNER_PASSWORD@aws-0-ap-south-1.pooler.supabase.com:5432/postgres?sslmode=require
  DATABASE_RUNTIME_ROLE=jimmy_runtime
  ```

  The migration login needs `CREATEROLE`, `CREATE` on the database and public schema, and grant
  options for database `CONNECT` and schema `USAGE`. Jimmy's migration command creates the
  `jimmy_app` group and provisions the runtime login. Use
  `sslmode=verify-full&sslrootcert=/path/to/ca.crt` with the Supabase CA to verify the server.
  Percent-encode passwords. The API and worker main pools default to 4 and 8 connections, plus
  up to 6 combined for encryption keys and notifications. `DB_POOL_MAX` sets both main pools.
  Allow at least 18 runtime connections for one instance. On a 60-connection database, these
  defaults leave headroom for migrations and overlapping starts.

  If you provision a dedicated migration login, run these grants as the database and schema owner
  after creating `jimmy_owner` with `LOGIN CREATEROLE`.

  ```sql
  GRANT CONNECT ON DATABASE postgres TO jimmy_owner WITH GRANT OPTION;
  GRANT CREATE ON DATABASE postgres TO jimmy_owner;
  GRANT USAGE ON SCHEMA public TO jimmy_owner WITH GRANT OPTION;
  GRANT CREATE ON SCHEMA public TO jimmy_owner;
  ```

## Performance

Measured on a 2026 laptop, Node 26, Postgres in Docker, the production build:

| What                                              | Result                                       |
| ------------------------------------------------- | -------------------------------------------- |
| JavaScript and CSS on first page load             | 1.8 MB, 566 KB gzipped, 50 files             |
| All JavaScript                                    | 7.9 MB in 256 lazily loaded chunks           |
| Idle memory: API, worker and web server, combined | about 270 MB resident, Postgres not included |

The plugin catalog loads in the background when the API starts, so **Integrations** opens in
milliseconds instead of waiting about 13 seconds. `JIMMY_LOW_MEMORY=true` skips work done ahead of
use.

## Checks

```bash
pnpm verify          # lint, typecheck, repository rules and unit tests, in that order
pnpm lint            # biome; CI and the pre-commit hook fail on any warning
pnpm check           # typecheck every package
pnpm checks          # repository rules (node --test scripts/checks)
pnpm test            # unit tests (vitest)
pnpm test:coverage   # the same tests with a v8 coverage report
```

**Automation.** `.github/workflows/ci.yml` runs lint with zero warnings, the typecheck, the
repository rules and the unit tests on every push to `main` and every pull request. Husky hooks run
the same lint on the files you commit (`.husky/pre-commit`) and the lint plus repository rules before
a push (`.husky/pre-push`). `pnpm install` sets the hooks up.

**What is covered.** About 970 test files hold more than 11,000 test cases, and the last full run passed more than 17,900
tests, mostly around the agent
core: runs and approvals, MCP and tools, routines, memory, secrets, and sign-in. Tests that need a
database run when `VERIFY_DATABASE=1` and `DATABASE_URL` point at a migrated Postgres, for example
`apps/api/src/auth/supabase-session.postgres.test.ts`.

**Accessibility.** axe checks run in `apps/web/src/lib/accessibility.test.tsx`,
`apps/web/src/lib/ui-accessibility.test.tsx` and
`apps/web/src/components/status-messages.a11y.test.tsx`: the skip link, the 404 and loading screens,
labelled fields, labelled switches and checkboxes, notice tones, a whole-page status, and a negative
test that an unnamed icon button is caught. `packages/ui-tokens/src/contrast.test.ts` checks body,
muted, faint, link and status text against WCAG AA in both palettes. Rendered contrast and zoom
still need a real browser, so those stay a manual check.

**Review map.** Every criterion has an evidence index: [Code Quality, Security, Efficiency,
Testing, Accessibility and Problem Statement Alignment](docs/EVALUATION.md). The test layers are in
[docs/TESTING.md](docs/TESTING.md), the accessibility approach in
[docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md), the clause-by-clause mapping to Challenge 1 in
[docs/PROBLEM_STATEMENT.md](docs/PROBLEM_STATEMENT.md), the measured numbers in
[docs/PERFORMANCE.md](docs/PERFORMANCE.md), and the security policy in [SECURITY.md](SECURITY.md). A repository check keeps those paths honest.

## For reviewers

Every claim above can be checked. This table links the Challenge 1 behaviours to the tests that
exercise them. Test counts are the number of cases in each file.

| Behaviour                                                                                                                                       | Test evidence                                                                                                                              |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| An agent hands work to background helpers                                                                                                       | `packages/adapters/src/tasks/background-helpers.test.ts` (15)                                                                              |
| Agents create and configure bots, groups and routines                                                                                           | `packages/adapters/src/tools/fleet-tools.test.ts` (91)                                                                                     |
| Risky actions stop for approval                                                                                                                 | `packages/adapters/src/runs/executor/executor-readonly-approval.test.ts` (261), `packages/adapters/src/approvals/auto-review.test.ts` (45) |
| Agents use MCP tools                                                                                                                            | `packages/adapters/src/mcp/mcp-connector.test.ts` (108)                                                                                    |
| Memory carries across conversations                                                                                                             | `packages/adapters/src/memory/memory-context.test.ts` (24)                                                                                 |
| Agents save and reuse skills                                                                                                                    | `packages/adapters/src/tools/skill-tools.test.ts`, `packages/core/src/skills/agent-skill.test.ts`                                          |
| Supabase token verification (expired, wrong issuer or audience, bad signature, `alg=none`, HS256, key rotation, unconfirmed or anonymous users) | `packages/adapters/src/providers/auth/supabase/session.test.ts`                                                                            |
| Supabase exchange end to end, including repeat sign-in                                                                                          | `apps/api/src/auth/supabase-session.postgres.test.ts`                                                                                      |
| Accessibility structure                                                                                                                         | `apps/web/src/lib/accessibility.test.tsx`                                                                                                  |

Run it yourself:

```bash
pnpm install
pnpm verify        # lint, typecheck, repository rules, unit tests (about 4 minutes)
VERIFY_DATABASE=1 DATABASE_URL=postgres://... pnpm exec vitest run apps/api/src/auth
```

Tests marked `.postgres.` need a migrated database and run only with `VERIFY_DATABASE=1`.
For how the pieces fit together, read [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## What was built here

Highlights of this project:

- **Bring your own model.** First-run model selection became **Settings → Models**, with Gemini and
  OpenAI-compatible endpoints.
- **Supabase Auth and the hardening above,** including the allow-list, one-time exchange, security
  events and the loopback rule for single-owner mode.
- **Supabase Postgres support:** pooler usernames, session-mode connections, verified TLS, small
  connection pools, and row-level security through a separate runtime role.
- **English and Hindi** only, with their catalogs and tests kept in step.
- **Faster, smaller start:** a standalone web server, direct `node` processes, background catalog
  loading, and a reproducible `pnpm start`.
- **Quality bar:** lint with zero warnings, repository-rule tests, unit tests in every area, and an
  accessibility check.

## Layout

| Path          | What it is                                                                               |
| ------------- | ---------------------------------------------------------------------------------------- |
| `apps/web`    | The browser app and its small standalone server                                          |
| `apps/api`    | The HTTP and RPC API                                                                     |
| `apps/worker` | Background jobs: agent runs, routines, delivery                                          |
| `packages/*`  | Shared code: contracts, core logic, adapters (models, tools, integrations), database, UI |
| `scripts`     | `dev.mjs`, `start.mjs` and the repository checks                                         |

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) for the setup, the checks to run before a push, and the
pull request format. Security reports follow [SECURITY.md](SECURITY.md). The [changelog](CHANGELOG.md)
records what changed in each release.

## License

Apache License 2.0. See `LICENSE`, and `NOTICE` for attribution and third-party notices.
