import { EXTERNAL_SESSION_PATH, isBlockedAuthPath } from "@jimmy/auth";
import type { Hono } from "hono";
import { requestClientIp, withClientIp } from "../http/client-ip.js";
import { emptyAuthBodyAsJson, withAuthLibraryFailures } from "./auth-library-failures.js";
import { createAuthResponseAudit } from "./security-audit.js";

/** With Supabase as the only way in, these are the only auth routes that stay reachable. */
const EXTERNAL_AUTH_PATHS: ReadonlySet<string> = new Set([
  EXTERNAL_SESSION_PATH,
  "/get-session",
  "/sign-out",
  "/list-sessions",
  "/revoke-session",
  "/revoke-sessions",
  "/revoke-other-sessions",
  "/update-user",
]);

type AuthHandler = { handler: (request: Request) => Promise<Response> };

/**
 * Serves `/api/auth/*` through the auth library. Routes the product never offers are a 404, and
 * when an external provider owns sign-in, so is every route outside its short list.
 */
export function mountAuthRoutes(
  app: Hono,
  { auth, externalSignIn }: { auth: AuthHandler; externalSignIn: boolean },
) {
  const auditAuthResponse = createAuthResponseAudit();
  app.on(["GET", "POST"], "/api/auth/*", async (c) => {
    const path = new URL(c.req.url).pathname.replace("/api/auth", "");
    if (isBlockedAuthPath(path) || (externalSignIn && !EXTERNAL_AUTH_PATHS.has(path))) {
      return c.json({ error: "Not available in version 1" }, 404);
    }
    const ip = requestClientIp(c);
    const response = await withAuthLibraryFailures(() =>
      auth.handler(withClientIp(emptyAuthBodyAsJson(c.req.raw), ip)),
    );
    await auditAuthResponse(path, ip, response);
    return response;
  });
}
