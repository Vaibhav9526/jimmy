import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FakeSandboxProvider } from "@jimmy/adapters";
import { runAsSystem } from "@jimmy/db";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { SINGLE_OWNER_EMAIL } from "./single-owner-email.js";

const databaseUrl = process.env.VERIFY_DATABASE === "1" ? process.env.DATABASE_URL : undefined;
const webOrigin = "http://127.0.0.1:5173";
const jsonHeaders = { "content-type": "application/json", origin: webOrigin };

describe.skipIf(!databaseUrl)("single-owner mode", () => {
  let dataDir: string | undefined;
  let handles: Awaited<ReturnType<typeof createApp>>;

  beforeAll(async () => {
    dataDir = await mkdtemp(join(tmpdir(), "jimmy-single-owner-"));
    handles = await createApp({
      databaseUrl: databaseUrl!,
      dataDir,
      singleOwner: true,
      authSecret: "single-owner-test-secret-at-least-32-characters",
      authUrl: webOrigin,
      webOrigin,
      sandbox: new FakeSandboxProvider(),
      wakeupDriver: "memory",
    });
  });

  afterAll(async () => {
    try {
      await runAsSystem("reset single-owner fixtures", () =>
        handles.prisma.user.deleteMany({ where: { email: SINGLE_OWNER_EMAIL } }),
      );
      await handles?.stop();
    } finally {
      if (dataDir) await rm(dataDir, { recursive: true, force: true });
    }
  });

  /** The `name=value` pairs a browser would send back for these `Set-Cookie` headers. */
  function cookieHeader(response: Response) {
    return response.headers
      .getSetCookie()
      .map((cookie) => cookie.split(";")[0])
      .join("; ");
  }

  const getSession = (cookie?: string) =>
    handles.app.request("/api/auth/get-session", {
      headers: cookie ? { cookie } : {},
    });

  it("signs a visitor in as the built-in owner and sends the session cookie", async () => {
    const response = await getSession();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ user: { email: SINGLE_OWNER_EMAIL } });
    expect(cookieHeader(response)).toContain("session_token");
  });

  it("keeps one session for a browser that sends its cookie back", async () => {
    const first = await getSession();
    const cookie = cookieHeader(first);
    const firstId = ((await first.json()) as { session: { id: string } }).session.id;

    const again = await getSession(cookie);
    expect(((await again.json()) as { session: { id: string } }).session.id).toBe(firstId);
    expect(again.headers.getSetCookie()).toHaveLength(0);
  });

  it("replaces a stale session cookie instead of failing", async () => {
    const response = await getSession("better-auth.session_token=stale.value");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ user: { email: SINGLE_OWNER_EMAIL } });
  });

  it("serves the app's own API as the owner", async () => {
    const cookie = cookieHeader(await getSession());
    const response = await handles.app.request("/rpc/me", {
      method: "POST",
      headers: { ...jsonHeaders, cookie },
      body: JSON.stringify({ json: {} }),
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ json: { email: SINGLE_OWNER_EMAIL } });
  });

  it("refuses public sign-up, so nobody else can create an account", async () => {
    const email = "stranger@example.test";
    const response = await handles.app.request("/api/auth/sign-up/email", {
      method: "POST",
      headers: jsonHeaders,
      body: JSON.stringify({ email, password: "a-long-enough-password-123", name: "Stranger" }),
    });
    expect(response.ok).toBe(false);
    const created = await runAsSystem("check for a stranger account", () =>
      handles.prisma.user.count({ where: { email } }),
    );
    expect(created).toBe(0);
  });

  it("leaves requests outside the API alone", async () => {
    const response = await handles.app.request("/health");
    expect(response.headers.getSetCookie()).toHaveLength(0);
  });
});
