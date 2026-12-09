import type { UserDeviceRevokeReason } from "../../computers/host/user-device-protocol.js";
import type { HostScreen } from "../../computers/screens/host-screen.js";

export interface UserDeviceClientOptions {
  serverUrl: string;
  /** Configured access-proxy authentication for this destination, refreshed on reconnect. */
  serverHeaders?: (url: string) => Record<string, string>;
  token: string;
  root: string;
  /** Drives this computer's apps. Owned by the caller, which closes it. */
  screen?: HostScreen;
  /** The server revoked the device or rejected its token. The client has already stopped. */
  onRevoked: (reason?: UserDeviceRevokeReason) => void;
  /** Whether this computer lets the server's bots run anything. Asked before every request. */
  authorize: () => Promise<boolean>;
  retryMs?: { min: number; max: number };
}
