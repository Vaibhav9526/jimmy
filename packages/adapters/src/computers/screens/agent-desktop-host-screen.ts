/** The JSON envelope every agent-desktop command prints. */
interface AgentDesktopEnvelope {
  ok: boolean;
  data?: unknown;
  error?: { code: string; message?: string; disposition?: { retry?: string } };
}

/** Runs one agent-desktop command to completion and returns its envelope. */
export type AgentDesktopRun = (
  args: readonly string[],
  signal: AbortSignal,
) => Promise<AgentDesktopEnvelope>;

export interface AgentDesktopHostScreenOptions {
  run: AgentDesktopRun;
  /** This app's own process. Driving it could answer its own approval cards. */
  selfPid: number;
  /** Shrinks a PNG so its long edge is at most `maxDimension`. */
  fitImage?: (
    png: Buffer,
    maxDimension: number,
  ) => { png: Buffer; width: number; height: number } | undefined;
}
