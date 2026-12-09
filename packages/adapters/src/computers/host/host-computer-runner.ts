import type { HostComputerFrame } from "./host-computer-protocol.js";

/** Where one request's frames go. A write may wait for the transport to drain. */
export interface HostComputerSink {
  /** Called once the request is accepted, before the first frame. */
  open(): void;
  write(frame: HostComputerFrame<unknown>): void | Promise<void>;
}

export type HostComputerOutcome = "invalid" | "disabled" | "busy" | "finished";
