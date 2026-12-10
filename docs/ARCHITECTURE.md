# Architecture

Jimmy is three processes and a database.

```mermaid
flowchart LR
  Browser["Browser (React app)"] -->|HTTP and RPC| API["API (Hono)"]
  Browser -->|"email code"| Supabase["Supabase Auth (optional)"]
  API -->|"verified token, cookie session"| Browser
  API --> DB[("Postgres")]
  Worker["Worker (graphile-worker)"] --> DB
  API -. "job notifications" .-> Worker
  Worker --> Models["Model APIs: Gemini, OpenAI-compatible"]
  Worker --> Tools["Tools: files, memory, skills, MCP servers"]
```

| Part     | Job                                                                                     | Code                                        |
| -------- | --------------------------------------------------------------------------------------- | ------------------------------------------- |
| Web      | Chat, agents, routines, approvals, settings. It expresses intent and renders state.     | `apps/web`                                  |
| API      | Authentication, authorization, validation, RPC and the live-update signals.             | `apps/api`                                  |
| Worker   | Runs agents, routines and background jobs.                                              | `apps/worker`, `packages/adapters/src/runs` |
| Database | All state. Row-level security separates users when the app connects as a runtime login. | `packages/db`                               |

## How an agent run works

1. A message, a routine trigger or a webhook creates a run in Postgres, and the work starts in the
   process that has it. Graphile Worker is only the durable backup, so a crash cannot lose a run.
2. The run loop asks the model for the next step, executes the tool calls it returns, and feeds the
   results back, many times over (`packages/adapters/src/runs/executor`).
3. Anything risky, such as sending, paying, deleting or calling an outside tool, becomes an approval
   card. A reviewer model may pre-check it, and the person decides (`packages/adapters/src/approvals`).
4. An agent can hand part of the work to a background helper or message another agent in the same
   group (`packages/adapters/src/tasks/background-helpers.ts`, `packages/core/src/peers`).
5. Results land in the chat. Clients never poll: the API publishes a content-free signal after a
   write commits, and clients re-read.

## Design rules that shape the code

- Providers sit behind interfaces in `packages/adapters/src/providers/<family>/<id>` and stay off
  until configured. Model providers include Google Gemini, Gemini on Vertex AI and any
  OpenAI-compatible endpoint.
- A refusal the caller caused is a typed `ClientError`; everything else is an unexpected error.
- Delivery is at-least-once, so side effects are idempotent.
- Repository rules that a linter cannot hold live in `scripts/checks` and run in CI.

## More

- [Evaluation guide](EVALUATION.md): each quality criterion and its evidence.
- [Testing](TESTING.md): the test layers and how to run them.
- [Accessibility](ACCESSIBILITY.md): the interaction and assistive-technology contract.
- [Security policy](../SECURITY.md): supported versions and how to report a vulnerability.
