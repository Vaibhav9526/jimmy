// Bundles the standalone web server (static files, SPA fallback and API proxy) into
// server-dist/standalone.js, so `pnpm start` serves the built app with plain `node`.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { serverBuildOptions } from "./build-server.mjs";

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../apps/web");
await build(
  serverBuildOptions(
    path.join(web, "server/standalone-server.ts"),
    path.join(web, "server-dist/standalone.js"),
  ),
);
