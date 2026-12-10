import type { BackgroundJob } from "@jimmy/adapter-kit";
import { vi } from "vitest";
import type { PlaceCallInput } from "./phone-call-service.js";

export const PHONE_CALL_INPUT: PlaceCallInput = {
  to: "+14155550100",
  name: "Corner Bistro",
  goal: "Book a table for two at 7pm",
  facts: [{ label: "Name", value: "Sam" }],
};

export function fakeJobs() {
  return {
    enqueue: vi.fn(async (_job: BackgroundJob) => undefined),
    enqueueIn: vi.fn(async () => undefined),
    enqueueManyIn: vi.fn(async () => undefined),
    cancelIn: vi.fn(async () => undefined),
    cancel: vi.fn(async () => undefined),
    close: vi.fn(async () => undefined),
  };
}
