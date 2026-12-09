import type { ProcessEvent } from "@jimmy/adapter-kit";

/** How a command its caller cancelled ends: the shell's status for an interrupt. */
export function* abortedCommandEvents(): Generator<ProcessEvent> {
  yield { type: "stderr", data: "command aborted\n" };
  yield { type: "exit", code: 130 };
}
