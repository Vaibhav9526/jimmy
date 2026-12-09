import type { BetterAuthPlugin } from "better-auth";
import { APIError, createAuthEndpoint } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";

export const EXTERNAL_SESSION_PATH = "/supabase/session";

export function externalSession(
  origin: string,
  redeem: (token: string) => Promise<string | null>,
): BetterAuthPlugin {
  return {
    id: "external-session",
    endpoints: {
      exchangeExternalSession: createAuthEndpoint(
        EXTERNAL_SESSION_PATH,
        {
          method: "POST",
          requireHeaders: true,
        },
        async (ctx) => {
          const rejected = () => new APIError("UNAUTHORIZED", { message: "Sign-in failed" });
          if (ctx.headers?.get("origin") !== origin) throw rejected();
          const { accessToken } = (ctx.body ?? {}) as { accessToken?: unknown };
          if (typeof accessToken !== "string" || !accessToken.length || accessToken.length > 8192)
            throw rejected();
          const id = await redeem(accessToken);
          if (!id) throw rejected();
          const user = await ctx.context.internalAdapter.findUserById(id);
          if (!user) throw rejected();
          const session = await ctx.context.internalAdapter.createSession(id);
          if (!session) throw rejected();
          await setSessionCookie(ctx, { session, user });
          return ctx.json({ success: true });
        },
      ),
    },
  };
}
