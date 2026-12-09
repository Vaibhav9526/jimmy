import { createHash, randomUUID } from "node:crypto";
import { emailAllowed, isMessagingEmail } from "@jimmy/core";
import type { Db } from "@jimmy/db";
import { bootstrapUserSpace, lockOwner, personalOrganizationSlug } from "@jimmy/db";
import { bestEffort } from "@jimmy/logging";
import type { AppEnv } from "../env.js";

export async function createSupabaseExchange(prisma: Db, env: NonNullable<AppEnv["supabaseAuth"]>) {
  const { supabaseSessionIssuer } = await import("@jimmy/adapters/supabase-session");
  const provider = supabaseSessionIssuer(env.origin, env.publishableKey);

  return async (token: string): Promise<string | null> => {
    const identity = await bestEffort("verify Supabase access token", provider.verify(token));
    if (
      !identity ||
      isMessagingEmail(identity.email) ||
      !emailAllowed(identity.email, env.allowedEmails)
    )
      return null;

    const providerId = "supabase";
    const accountId = `${provider.issuer}#${identity.subject}`;
    const digest = createHash("sha256")
      .update(`${provider.issuer}#${identity.sessionId}`)
      .digest("hex");
    const identifier = `external-session:${digest}`;

    return prisma.$transaction(async (tx) => {
      // The first admitted user and one-time exchange are decided across API instances.
      await lockOwner(tx, "deployment", "external sign-in");
      if (await tx.verification.findFirst({ where: { identifier } })) return null;
      await tx.verification.deleteMany({
        where: { identifier: { startsWith: "external-session:" }, expiresAt: { lt: new Date() } },
      });

      const linked = await tx.account.findFirst({
        where: { providerId, accountId },
        include: { user: true },
      });
      let user = linked?.user ?? (await tx.user.findUnique({ where: { email: identity.email } }));
      if (
        user &&
        (user.deactivatedAt || !user.emailVerified || user.email.toLowerCase() !== identity.email)
      )
        return null;
      if (
        !linked &&
        user &&
        (await tx.account.findFirst({ where: { providerId, userId: user.id } }))
      )
        return null;

      user ??= await tx.user.create({
        data: {
          id: randomUUID(),
          email: identity.email,
          emailVerified: true,
          name: identity.email.split("@")[0]!,
        },
      });
      if (!linked)
        await tx.account.create({
          data: { id: randomUUID(), providerId, accountId, userId: user.id },
        });
      // A repeat sign-in would hit the slug's unique index and abort this transaction.
      const slug = personalOrganizationSlug(user.id);
      if (!(await tx.organization.findUnique({ where: { slug }, select: { id: true } })))
        await bootstrapUserSpace(tx, user);
      await tx.deploymentSettings.updateMany({
        where: { id: "default", externalAuthOwnerUserId: null },
        data: { externalAuthOwnerUserId: user.id },
      });
      await tx.verification.create({
        data: { id: randomUUID(), identifier, value: "", expiresAt: identity.expiresAt },
      });
      return user.id;
    });
  };
}
