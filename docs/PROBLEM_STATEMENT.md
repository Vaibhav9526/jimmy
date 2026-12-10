# Problem statement alignment

**Challenge 1, Autonomous Systems: build an AI agent that gets things done.** The agent should
independently execute multi-step tasks, make decisions, interact with tools and adapt to changing
circumstances. Suggested directions include multi-agent workflows, autonomous research assistants,
intelligent workflow automation and personal AI operators.

Jimmy is built for exactly this. You give an agent a goal in a chat. It plans the work, calls tools
over many steps, hands parts to other agents, stops for your approval before anything that matters,
and keeps working on a schedule. This page maps each part of the challenge to the code that does it
and the tests that prove it.

## Clause by clause

| The challenge asks for          | What Jimmy does                                                                                                                 | Code                                                                                                                                           | Tests                                                                                                                                                         |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Multi-step tasks on its own     | A run loops between the model and its tools until the task is done, with durable backup so a crash cannot lose a run.           | `packages/adapters/src/runs/executor/executor.ts`                                                                                              | `packages/adapters/src/runs/executor/executor.test.ts`                                                                                                        |
| Multi-agent workflows           | Agents work in group chats, message each other, and create and configure agents, groups and routines.                           | `packages/core/src/peers/peer-messages.ts`, `packages/adapters/src/tools/fleet-tools.ts`                                                       | `packages/core/src/peers/peer-messages.test.ts`, `packages/adapters/src/tools/fleet-tools.test.ts`                                                            |
| Delegation                      | An agent hands part of a job to background helpers and collects their results.                                                  | `packages/adapters/src/tasks/background-helpers.ts`                                                                                            | `packages/adapters/src/tasks/background-helpers.test.ts`                                                                                                      |
| Decisions                       | The agent decides when to act, when to ask a question and when to ask permission. A reviewer model can pre-check risky actions. | `packages/adapters/src/approvals/auto-review.ts`, `packages/core/src/runs/action-approval.ts`                                                  | `packages/adapters/src/approvals/auto-review.test.ts`, `packages/core/src/runs/action-approval.test.ts`                                                       |
| Interacting with tools          | Built-in tools for files, memory, schedules and skills, plus any MCP server and connected apps.                                 | `packages/adapters/src/mcp/mcp-connector.ts`, `packages/adapters/src/tools/schedule-tools.ts`                                                  | `packages/adapters/src/mcp/mcp-connector.test.ts`, `packages/adapters/src/tools/schedule-tools.test.ts`                                                       |
| Adapting to circumstances       | Routines resume after a failure, and agents keep memory and reusable skills that improve later runs.                            | `packages/adapters/src/routines/routine-watch.ts`, `packages/adapters/src/memory/memory-context.ts`, `packages/core/src/skills/agent-skill.ts` | `packages/adapters/src/routines/routine-watch.test.ts`, `packages/adapters/src/memory/memory-context.test.ts`, `packages/core/src/skills/agent-skill.test.ts` |
| Intelligent workflow automation | Routines run an agent on a schedule or from a webhook, with a run history and results delivered to the chat.                    | `packages/core/src/routines/schedule.ts`                                                                                                       | `packages/core/src/routines/schedule.test.ts`, `apps/api/src/routines/routine-dispatch.test.ts`                                                               |
| Personal AI operator            | One workspace holds your agents, their memory, their tools and the approvals waiting for you, and it can be used by voice.      | `apps/web/src/pages/shell/chat/use-read-aloud.ts`, `apps/web/src/lib/calls/dictation.ts`                                                       | `apps/web/src/lib/accessibility.test.tsx`                                                                                                                     |

## A task to try

Connect a Gemini key in **Settings → Models**, create two agents and put them in a group, then ask
the first one:

> Research this week's three biggest stories about open-source AI, have the second agent check the
> claims, and send me a summary every morning.

You will see the first agent plan the work and hand part of it over, the second reply in the same
conversation, an approval card before anything leaves the workspace, and a routine appear under
**Routines** that you can run now, pause or resume.

## Why it fits the challenge

- **Autonomy with a safety net.** Agents act on their own, and the approval layer decides what needs
  a person. That is what makes autonomy usable in practice.
- **Teamwork, not a single chatbot.** Delegation, group chats and peer messages are core parts of
  the run loop, not add-ons.
- **Any tool.** MCP means a new tool is a connection, not a code change.
- **Works on your terms.** Your model key, your database, your machine, in English or Hindi.
