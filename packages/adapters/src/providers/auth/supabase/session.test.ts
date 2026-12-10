import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { supabaseSessionIssuer } from "./session.js";

const origin = "https://auth.example.test";
const issuer = `${origin}/auth/v1`;
const email = "viewer@example.test";
const subject = "ab1c203d-4032-403d-b0db-11e12e805032";
const sessionId = "a12c203d-4032-403d-b0db-11e12e805032";
const key = "fake-publishable-key";

describe("external email identity", () => {
  let first: Awaited<ReturnType<typeof generateKeyPair>>;
  let next: Awaited<ReturnType<typeof generateKeyPair>>;
  beforeAll(async () => {
    [first, next] = await Promise.all([generateKeyPair("ES256"), generateKeyPair("ES256")]);
  });

  async function fixture() {
    const firstJwk = { ...(await exportJWK(first.publicKey)), kid: "first" };
    const nextJwk = { ...(await exportJWK(next.publicKey)), kid: "next" };
    let activeKeys = [firstJwk];
    let confirmed: string | null = new Date().toISOString();
    const request: typeof fetch = vi.fn(async (input: RequestInfo | URL) => {
      const path = new URL(String(input)).pathname;
      if (path.endsWith("/jwks.json")) return Response.json({ keys: activeKeys });
      if (path.endsWith("/user"))
        return Response.json({
          id: subject,
          email,
          email_confirmed_at: confirmed,
          is_anonymous: false,
        });
      if (path.endsWith("/logout")) return new Response(null, { status: 204 });
      throw new Error("Unexpected request");
    });
    return {
      verify: supabaseSessionIssuer(origin, key, request).verify,
      rotate: () => {
        activeKeys = [nextJwk];
      },
      unconfirm: () => {
        confirmed = null;
      },
    };
  }

  function token(
    payload: Record<string, unknown> = {},
    kid = "first",
    signingKey = first.privateKey,
  ) {
    const iat = Math.floor(Date.now() / 1000);
    return new SignJWT({
      sub: subject,
      email,
      role: "authenticated",
      aud: "authenticated",
      iss: issuer,
      session_id: sessionId,
      is_anonymous: false,
      iat,
      exp: iat + 300,
      ...payload,
    })
      .setProtectedHeader({ alg: "ES256", kid })
      .sign(signingKey);
  }

  it("returns a confirmed identity", async () => {
    const { verify } = await fixture();
    await expect(verify(await token())).resolves.toMatchObject({ subject, sessionId, email });
  });

  it.each([
    ["expired", { exp: 1 }],
    ["not yet valid", { nbf: 4_000_000_000 }],
    ["wrong issuer", { iss: "https://different.example.test/auth/v1" }],
    ["wrong audience", { aud: "service_role" }],
    ["stale", { iat: 1 }],
  ])("rejects %s tokens", async (_reason, claims) => {
    const { verify } = await fixture();
    await expect(verify(await token(claims))).rejects.toThrow();
  });

  it("rejects an anonymous or unconfirmed identity", async () => {
    const { verify, unconfirm } = await fixture();
    await expect(verify(await token({ is_anonymous: true }))).resolves.toBeNull();
    unconfirm();
    await expect(verify(await token())).resolves.toBeNull();
  });

  it("rejects an invalid signature and unsupported algorithms", async () => {
    const { verify } = await fixture();
    await expect(verify(await token({}, "first", next.privateKey))).rejects.toThrow();
    await expect(verify("eyJhbGciOiJub25lIn0.e30.")).rejects.toThrow();
    const unrelatedKey = new Uint8Array(32);
    await expect(
      verify(
        await new SignJWT({}).setProtectedHeader({ alg: "HS256", kid: "first" }).sign(unrelatedKey),
      ),
    ).rejects.toThrow();
  });

  it("reloads rotated keys after the bounded cooldown", async () => {
    const { verify, rotate } = await fixture();
    const second = await token({}, "next", next.privateKey);
    await verify(await token());
    await expect(verify(second)).rejects.toThrow();
    rotate();
    const time = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(time + 5001);
    try {
      await expect(verify(second)).resolves.toMatchObject({ subject });
    } finally {
      clock.mockRestore();
    }
  });
});
