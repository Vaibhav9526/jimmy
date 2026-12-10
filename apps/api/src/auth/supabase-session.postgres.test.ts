import { generateKeyPairSync, randomUUID, sign } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FakeSandboxProvider } from "@jimmy/adapters";
import { runAsSystem } from "@jimmy/db";
import { expect, it, vi } from "vitest";
import { createApp } from "../app.js";

const databaseUrl = process.env.VERIFY_DATABASE === "1" ? process.env.DATABASE_URL : undefined;
const externalOrigin = "https://auth.example.test";
const webOrigin = "https://jimmy.example.test";
const issuer = `${externalOrigin}/auth/v1`;

it.skipIf(!databaseUrl)(
  "exchanges a confirmed email once, admits allow-listed users and remembers the owner",
  async () => {
    const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
    const subjects = new Map<string, { email: string; sub: string; sessionId: string }>();
    const externalSessionsEnded = new Set<string>();
    function token(email: string, sub = randomUUID()) {
      const part = (object: object) => Buffer.from(JSON.stringify(object)).toString("base64url");
      const iat = Math.floor(Date.now() / 1_000);
      const sessionId = randomUUID();
      const header = part({ alg: "ES256", kid: "proof" });
      const payload = part({
        sub,
        email,
        iss: issuer,
        aud: "authenticated",
        iat,
        exp: iat + 600,
        role: "authenticated",
        is_anonymous: false,
        session_id: sessionId,
      });
      const input = `${header}.${payload}`;
      const signature = sign("SHA256", Buffer.from(input), {
        key: privateKey,
        dsaEncoding: "ieee-p1363",
      });
      const jwt = `${input}.${signature.toString("base64url")}`;
      subjects.set(jwt, { email, sub, sessionId });
      return jwt;
    }

    vi.stubGlobal("fetch", async (url: string | URL, init?: RequestInit) => {
      const path = new URL(url).pathname;
      if (path.endsWith("/jwks.json"))
        return Response.json({ keys: [{ ...publicKey.export({ format: "jwk" }), kid: "proof" }] });
      const identity = subjects.get(
        new Headers(init?.headers).get("authorization")?.slice(7) ?? "",
      );
      if (!identity) return new Response(null, { status: 401 });
      if (path.endsWith("/user"))
        return Response.json({
          id: identity.sub,
          email: identity.email,
          email_confirmed_at: new Date().toISOString(),
          is_anonymous: false,
        });
      if (path.endsWith("/logout")) {
        externalSessionsEnded.add(identity.sessionId);
        return new Response(null, { status: 204 });
      }
      throw new Error("Unexpected fake identity endpoint");
    });

    const dataDir = await mkdtemp(join(tmpdir(), "jimmy-external-auth-"));
    const handle = await createApp({
      authMode: "supabase",
      authSecret: "fake-external-auth-cookie-secret-for-testing",
      authUrl: webOrigin,
      webOrigin,
      databaseUrl: databaseUrl!,
      dataDir,
      wakeupDriver: "memory",
      sandbox: new FakeSandboxProvider(),
      signupsEnabled: "false",
      passwordAuth: false,
      supabaseAuth: {
        origin: externalOrigin,
        publishableKey: "fake-publishable-key",
        allowedEmails: ["owner@example.test", "@team.example"],
      },
    });
    const post = (path: string, body: object, origin = webOrigin, cookie?: string) =>
      handle.app.request(path, {
        method: "POST",
        headers: { origin, "content-type": "application/json", ...(cookie ? { cookie } : {}) },
        body: JSON.stringify(body),
      });
    const exchange = (accessToken: string, origin?: string) =>
      post("/api/auth/supabase/session", { accessToken }, origin);
    const cookie = (response: Response) =>
      response.headers
        .getSetCookie()
        .map((value) => value.split(";")[0])
        .join("; ");
    const session = async (response: Response) => {
      const value = cookie(response);
      return (
        await handle.app.request("/api/auth/get-session", { headers: { cookie: value } })
      ).json();
    };

    try {
      const ownerSubject = randomUUID();
      const ownerToken = token("Owner@example.test", ownerSubject);
      expect((await exchange(ownerToken, "https://different.example.test")).ok).toBe(false);
      expect((await exchange(token("stranger@example.test"))).status).toBe(401);
      const first = await exchange(ownerToken);
      expect(first.status).toBe(200);
      expect(
        first.headers
          .getSetCookie()
          .some((value) => /HttpOnly.*Secure|Secure.*HttpOnly/.test(value)),
      ).toBe(true);
      const owner = await session(first);
      expect(owner.user.email).toBe("owner@example.test");
      expect(externalSessionsEnded.has(subjects.get(ownerToken)!.sessionId)).toBe(true);
      expect((await exchange(ownerToken)).status).toBe(401);
      const again = await session(await exchange(token("owner@example.test", ownerSubject)));
      expect(again.user.id).toBe(owner.user.id);
      const member = await session(await exchange(token("member@team.example")));
      expect(member.user.id).not.toBe(owner.user.id);
      const settings = await runAsSystem("check external owner fixture", () =>
        handle.prisma.deploymentSettings.findUnique({ where: { id: "default" } }),
      );
      expect(settings?.externalAuthOwnerUserId).toBe(owner.user.id);

      for (const path of ["sign-in/email", "sign-up/email", "sign-in/social"])
        expect((await post(`/api/auth/${path}`, {})).status).toBe(404);

      const signedOut = await post("/api/auth/sign-out", {}, webOrigin, cookie(first));
      expect(signedOut.ok).toBe(true);
      expect(
        await (
          await handle.app.request("/api/auth/get-session", {
            headers: { cookie: cookie(first) },
          })
        ).json(),
      ).toBeNull();
    } finally {
      await runAsSystem("clean external authentication fixtures", async () => {
        await handle.prisma.deploymentSettings.update({
          where: { id: "default" },
          data: { externalAuthOwnerUserId: null },
        });
        await handle.prisma.user.deleteMany({
          where: { email: { in: ["owner@example.test", "member@team.example"] } },
        });
      });
      await handle.stop();
      await rm(dataDir, { recursive: true, force: true });
      vi.unstubAllGlobals();
    }
  },
);
