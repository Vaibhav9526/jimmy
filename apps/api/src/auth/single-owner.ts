import { createHmac, randomUUID } from "node:crypto";
import type { Auth } from "@jimmy/auth";
import type { Db } from "@jimmy/db";
import { bootstrapUserSpace, runAsSystem } from "@jimmy/db";
import type { MiddlewareHandler } from "hono";
import { SINGLE_OWNER_EMAIL } from "./single-owner-email.js";

const OWNER_EMAIL = SINGLE_OWNER_EMAIL;

/** Derived from the auth secret, so no password is stored and none can be guessed without it. */
function ownerPassword(secret: string) {
  return createHmac("sha256", secret).update("jimmy single owner").digest("hex");
}

async function ensureOwner(auth: Auth, prisma: Db, password: string) {
  await runAsSystem("single owner bootstrap", async () => {
    const existing = await prisma.user.findUnique({ where: { email: OWNER_EMAIL } });
    if (!existing) {
      const hash = await (await auth.$context).password.hash(password);
      const id = randomUUID();
      await prisma.user.create({
        data: {
          id,
          name: "Owner",
          email: OWNER_EMAIL,
          emailVerified: true,
          accounts: {
            create: { id: randomUUID(), accountId: id, providerId: "credential", password: hash },
          },
        },
      });
    }
    const user = await prisma.user.findUniqueOrThrow({ where: { email: OWNER_EMAIL } });
    await bootstrapUserSpace(prisma, user);
  });
}

/**
 * For a deployment used by one person with no sign-in: a request without a session is signed in
 * as the built-in owner, and the session cookie is sent back so the browser keeps it.
 */
export function singleOwnerSession({
  auth,
  prisma,
  secret,
}: {
  auth: Auth;
  prisma: Db;
  secret: string;
}): MiddlewareHandler {
  const password = ownerPassword(secret);
  let ready: Promise<void> | undefined;
  return async (c, next) => {
    const path = c.req.path;
    if (!path.startsWith("/api/") && !path.startsWith("/rpc")) return next();
    const request = c.req.raw;
    const session = await auth.api.getSession({
      headers: request.headers,
      query: { disableRefresh: true },
    });
    if (session) return next();

    ready ??= ensureOwner(auth, prisma, password).catch((error) => {
      ready = undefined;
      throw error;
    });
    await ready;
    const { headers } = await auth.api.signInEmail({
      body: { email: OWNER_EMAIL, password },
      headers: request.headers,
      returnHeaders: true,
    });
    const cookies = headers.getSetCookie();
    const issued = new Set(cookies.map((cookie) => cookie.split("=")[0]));
    // A stale cookie of the same name must not shadow the one just issued.
    const kept = (request.headers.get("cookie") ?? "")
      .split(";")
      .map((cookie) => cookie.trim())
      .filter((cookie) => cookie && !issued.has(cookie.split("=")[0]));
    request.headers.set(
      "cookie",
      [...kept, ...cookies.map((cookie) => cookie.split(";")[0])].join("; "),
    );
    await next();
    for (const cookie of cookies) c.header("set-cookie", cookie, { append: true });
  };
}
