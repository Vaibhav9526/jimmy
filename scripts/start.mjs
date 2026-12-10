#!/usr/bin/env node
// Runs the built app on this machine: migrate, then the API, the worker and the web server, all
// listening on loopback. `pnpm start` builds first when there is no build yet.
//
// DATABASE_URL (and DATABASE_MIGRATION_URL when the app should run without the owner login) come
// from the shell or `.env`. Secrets that are not set are generated once and kept in
// data/local-secrets.json, which is never committed.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runPnpm } from "./pnpm.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(root);
if (existsSync(".env")) process.loadEnvFile(".env");

const setting = (name) => process.env[name];
const log = (message) => process.stdout.write(`[start] ${message}\n`);

if (!setting("DATABASE_URL")) {
  log(
    "Set DATABASE_URL in .env to a Postgres 16+ database (a Supabase session-pooler URL works). " +
      "`pnpm dev` starts a local Docker Postgres for you instead.",
  );
  process.exit(1);
}

/** A value someone set, as opposed to unset or the `replace-with-...` text copied from the example. */
const isReal = (value) => Boolean(value) && !/^replace-with/.test(value);

/** Secrets this machine needs, made once and reused so sessions and encrypted data survive restarts. */
function localSecrets() {
  const file = path.join(setting("DATA_DIR") ?? "data", "local-secrets.json");
  const saved = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  const wanted = {
    BETTER_AUTH_SECRET: 32,
    ENCRYPTION_KEY: 32,
    SCREEN_PROXY_SECRET: 32,
    SANDBOX_SUPERVISOR_TOKEN: 32,
  };
  let changed = false;
  for (const [name, bytes] of Object.entries(wanted)) {
    if (isReal(setting(name)) || saved[name]) continue;
    saved[name] = randomBytes(bytes).toString("hex");
    changed = true;
  }
  if (changed) {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, `${JSON.stringify(saved, null, 2)}\n`, { mode: 0o600 });
    log(`Generated local secrets in ${file}`);
  }
  // A set value wins; a placeholder never does.
  return Object.fromEntries(Object.entries(saved).filter(([name]) => !isReal(setting(name))));
}

const webPort = setting("WEB_PORT") ?? "5173";
const apiPort = setting("API_PORT") ?? "3100";
const origin = setting("WEB_ORIGIN") ?? `http://127.0.0.1:${webPort}`;
const env = {
  ...process.env,
  ...localSecrets(),
  NODE_ENV: "production",
  WEB_PORT: webPort,
  API_PORT: apiPort,
  API_HOST: setting("API_HOST") ?? "127.0.0.1",
  WEB_HOST: setting("WEB_HOST") ?? "127.0.0.1",
  WEB_ORIGIN: origin,
  BETTER_AUTH_URL: setting("BETTER_AUTH_URL") ?? origin,
  API_URL: setting("API_URL") ?? `http://127.0.0.1:${apiPort}`,
  API_PROXY_TARGET: setting("API_PROXY_TARGET") ?? `http://127.0.0.1:${apiPort}`,
  TRUSTED_PROXIES: setting("TRUSTED_PROXIES") ?? "127.0.0.1",
  SIGNUPS_ENABLED: setting("SIGNUPS_ENABLED") ?? "true",
};

// Single-owner mode makes every visitor the owner, so the server wants an explicit opt-in. This
// machine-only run gives it when nothing but loopback can reach the app.
const loopback = (host) => ["127.0.0.1", "localhost", "::1"].includes(host);
const singleOwner = env.AUTH_MODE === "single-owner" || env.JIMMY_SINGLE_OWNER === "true";
if (singleOwner && loopback(env.API_HOST) && loopback(env.WEB_HOST)) {
  env.JIMMY_I_UNDERSTAND_ANYONE_CAN_OWN_THIS = "true";
  log("Single-owner mode: anyone on this machine is the owner");
}

if (!existsSync("apps/api/dist/index.js") || !existsSync("apps/web/server-dist/standalone.js")) {
  log("Building");
  runPnpm(["build"], { cwd: root, env, stdio: "inherit" });
  runPnpm(["--filter", "@jimmy/web", "build:server"], { cwd: root, env, stdio: "inherit" });
}

log("Applying migrations");
runPnpm(["--filter", "@jimmy/api", "db:deploy"], { cwd: root, env, stdio: "inherit" });

let stopping = false;

// The long-running processes never see the owner login that migrations used.
const { DATABASE_MIGRATION_URL: _owner, ...runtime } = env;
const children = [
  ["api", "apps/api", ["--enable-source-maps", "dist/index.js"]],
  ["worker", "apps/worker", ["--enable-source-maps", "dist/index.js"]],
].map(([name, cwd, args]) => launch(name, cwd, args, runtime));

await waitForApi(`http://127.0.0.1:${apiPort}/ready`);

// The web server needs none of the API's secrets.
const {
  DATABASE_URL: _database,
  ENCRYPTION_KEY: _key,
  BETTER_AUTH_SECRET: _auth,
  ...webEnv
} = runtime;
children.push(launch("web", ".", ["apps/web/server-dist/standalone.js"], webEnv));
log(`Open ${origin}`);

function launch(name, cwd, args, childEnv) {
  const child = spawn(process.execPath, args, {
    cwd: path.join(root, cwd),
    env: childEnv,
    stdio: "inherit",
  });
  child.on("exit", (code, signal) => {
    log(`${name} stopped (${signal ?? code}); stopping the rest`);
    stop(code ?? 1);
  });
  return child;
}

async function waitForApi(url) {
  for (let attempt = 0; attempt < 90; attempt += 1) {
    const ready = await fetch(url, { signal: AbortSignal.timeout(2000) })
      .then((response) => response.ok)
      .catch(() => false);
    if (ready) return;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  log("The API did not become ready");
  stop(1);
}

function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill("SIGTERM");
  setTimeout(() => process.exit(code), 3000).unref();
}
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => stop(0));
