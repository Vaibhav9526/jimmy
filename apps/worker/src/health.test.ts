import { afterEach, describe, expect, it, vi } from "vitest";
import { JOBS_DOWN_LIMIT_MS, startWorkerHealth } from "./health.js";

const files = vi.hoisted(() => ({
  writeFile: vi.fn(async (_path: string, _data: string, _options: unknown) => {}),
  unlink: vi.fn(async () => {}),
}));
vi.mock("node:fs/promises", () => files);
afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("worker health", () => {
  it("publishes reconciliation freshness and removes its heartbeat on shutdown", async () => {
    vi.useFakeTimers();
    const stop = startWorkerHealth(
      { reconciled: () => 123, jobsDownSince: () => undefined },
      () => undefined,
    );
    await vi.advanceTimersByTimeAsync(30_000);
    const heartbeat = JSON.parse(files.writeFile.mock.calls.at(-1)![1] as string);
    expect(heartbeat.reconciled).toBe(123);
    await stop();
    expect(files.unlink).toHaveBeenCalled();
    const calls = files.writeFile.mock.calls.length;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(files.writeFile).toHaveBeenCalledTimes(calls);
  });

  it("reports a job runner down past the limit, not one relaunching within it", async () => {
    vi.useFakeTimers();
    const downSince = Date.now();
    const onJobsDown = vi.fn();
    const stop = startWorkerHealth(
      { reconciled: () => Date.now(), jobsDownSince: () => downSince },
      onJobsDown,
    );
    await vi.advanceTimersByTimeAsync(JOBS_DOWN_LIMIT_MS);
    expect(onJobsDown).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(onJobsDown).toHaveBeenCalledWith(JOBS_DOWN_LIMIT_MS + 30_000);
    await stop();
  });
});
