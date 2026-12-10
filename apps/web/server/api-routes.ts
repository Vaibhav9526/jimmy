import {
  BOT_MCP_ISSUER_METADATA_PATH,
  BOT_MCP_RESOURCE_METADATA_PATH,
} from "@jimmy/contracts/mcp-paths";
import { USER_DEVICE_CONNECT_PATH } from "@jimmy/contracts/user-devices";

/** Vite treats a proxy key starting with `^` as a pattern for the request's path and query. */
const DEVICE_SOCKET = `^${USER_DEVICE_CONNECT_PATH}(?:\\?|$)`;

/**
 * What the web server forwards to the API, keyed the way Vite's proxy matches: a prefix, or a
 * pattern when the key starts with `^`. True marks the only route that forwards upgrades: a
 * user's own computer keeps its device socket open there, so it is anchored to the exact path.
 */
export const API_ROUTES: Readonly<Record<string, boolean>> = {
  "/api": false,
  [DEVICE_SOCKET]: true,
  "/rpc": false,
  // Native app domain association, served by the API from deployment settings.
  "/.well-known/apple-app-site-association": false,
  "/.well-known/assetlinks.json": false,
  [BOT_MCP_ISSUER_METADATA_PATH]: false,
  [BOT_MCP_RESOURCE_METADATA_PATH]: false,
};
