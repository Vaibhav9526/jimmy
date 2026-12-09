import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import {
  getDefaultEnvironment,
  StdioClientTransport,
} from "@modelcontextprotocol/sdk/client/stdio.js";

/** What the driver returns for one tool call: MCP content blocks and structured output. */
interface CuaToolResult {
  isError?: boolean;
  content?: Array<{ type: string; text?: string; data?: string; mimeType?: string }>;
  structuredContent?: Record<string, unknown>;
}

interface CuaToolClient {
  call(name: string, args: Record<string, unknown>, signal: AbortSignal): Promise<CuaToolResult>;
  close(): Promise<void>;
}

export interface CuaHostScreenOptions {
  /** Starts a driver process. Called again after the previous one exits or idles out. */
  connect: () => Promise<CuaToolClient>;
  /** Resolves once the OS lets this app read and drive other apps; throws a HostScreenError otherwise. */
  permissions: () => Promise<void>;
  /** This app's own process. Driving it could answer its own approval cards. */
  selfPid: number;
  idleMs?: number;
}

/** Starts the driver as this app's child, so the OS credits its permissions to this app. */
export function cuaDriverConnector(options: {
  command: string;
  /** The driver's own state and config, kept apart from any standalone install. */
  home: string;
}): () => Promise<CuaToolClient> {
  return async () => {
    const transport = new StdioClientTransport({
      command: options.command,
      args: ["mcp", "--direct"],
      env: {
        ...getDefaultEnvironment(),
        CUA_DRIVER_RS_HOME: options.home,
        CUA_DRIVER_RS_TELEMETRY_ENABLED: "0",
        CUA_TELEMETRY_ENABLED: "0",
        CUA_DRIVER_RS_UPDATE_CHECK: "0",
        CUA_DRIVER_DISABLE_RUN_SCRIPT: "1",
        CUA_DRIVER_DISABLE_UNRESTRICTED: "1",
      },
      stderr: "ignore",
    });
    const client = new Client({ name: "jimmy", version: "1" });
    await client.connect(transport);
    return {
      async call(name, args, signal) {
        return (await client.callTool({ name, arguments: args }, undefined, {
          signal,
          timeout: 60_000,
        })) as CuaToolResult;
      },
      close: () => client.close(),
    };
  };
}
