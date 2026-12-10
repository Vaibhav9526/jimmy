import { createRemoteJWKSet, customFetch, jwtVerify } from "jose";
import * as z from "zod";

const identityClaims = z.object({
  sub: z.uuid(),
  session_id: z.uuid(),
  email: z.email(),
  role: z.literal("authenticated"),
  is_anonymous: z.literal(false),
  exp: z.number(),
});

const verifiedUser = z.object({
  id: z.uuid(),
  email: z.email(),
  email_confirmed_at: z.iso.datetime({ offset: true }),
  is_anonymous: z.literal(false),
});

export function supabaseSessionIssuer(origin: string, key: string, request: typeof fetch = fetch) {
  const issuer = `${origin}/auth/v1`;
  const keys = createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`), {
    [customFetch]: request,
    cacheMaxAge: 300_000,
    cooldownDuration: 5_000,
    timeoutDuration: 5_000,
  });

  return {
    issuer,
    async verify(token: string) {
      const { payload, protectedHeader } = await jwtVerify(token, keys, {
        algorithms: ["ES256"],
        issuer,
        audience: "authenticated",
        clockTolerance: 10,
        maxTokenAge: 300,
        requiredClaims: ["exp", "iat", "sub"],
      });
      if (!protectedHeader.kid || payload.aud !== "authenticated") return null;
      const claims = identityClaims.safeParse(payload);
      if (!claims.success) return null;
      const headers = { apikey: key, authorization: `Bearer ${token}` };
      const current = await request(`${issuer}/user`, {
        headers,
        redirect: "error",
        signal: AbortSignal.timeout(5_000),
      });
      if (!current.ok) return null;
      const user = verifiedUser.safeParse(await current.json());
      const email = claims.data.email.toLowerCase();
      if (
        !user.success ||
        user.data.id !== claims.data.sub ||
        user.data.email.toLowerCase() !== email
      )
        return null;

      // The upstream session is only an exchange credential. End it before minting our cookie.
      const ended = await request(`${issuer}/logout?scope=local`, {
        method: "POST",
        headers,
        redirect: "error",
        signal: AbortSignal.timeout(5_000),
      });
      if (!ended.ok) return null;
      return {
        subject: claims.data.sub,
        sessionId: claims.data.session_id,
        expiresAt: new Date((claims.data.exp + 10) * 1000),
        email,
      };
    },
  };
}
