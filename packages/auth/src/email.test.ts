import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { agentImportEmail } from "./agent-import-email.js";
import {
  accountDeletionEmail,
  CATALOGS,
  emailLocale,
  identityCodeEmail,
  passwordResetEmail,
  signInCodeEmail,
  verificationEmail,
} from "./email.js";
import { writeEmailCopyDir } from "./email-copy/email-copy.test-support.js";
import { homeDeletionEmail } from "./home-deletion-email.js";
import { modelCreditEmail } from "./model-connection-email.js";
import {
  organizationInvitationEmail,
  spaceInvitationEmail,
} from "./organization-invitation-email.js";
import {
  integrationClaimConfirmEmail,
  pluginSubmissionAdminEmail,
  pluginSubmissionReceivedEmail,
  pluginSubmissionReviewedEmail,
} from "./plugin-submission-email.js";
import { referralEmail } from "./referral-email.js";
import { welcomeEmail } from "./welcome-email.js";

const copyDir = writeEmailCopyDir({
  welcome: true,
  referral: true,
  "model-credit": true,
  "agent-import": true,
});
beforeEach(() => {
  vi.stubEnv("EMAIL_COPY_DIR", copyDir);
});

describe("account email templates", () => {
  const url = "https://app.example.test/verify?token=fake-token&callbackURL=%2Fsign-in";

  it.each([
    ["verification", () => verificationEmail("user@example.test", url)],
    [
      "password reset",
      () => passwordResetEmail({ id: "user-1", email: "user@example.test", name: "Test" }, url),
    ],
  ] as const)("preserves the exact %s link in HTML and text", async (_name, create) => {
    const message = await create();
    expect(message.to).toBe("user@example.test");
    expect(message.text).toContain(url);
    expect(message.html).toContain(`href="${url.replaceAll("&", "&amp;")}"`);
  });

  it.each([signInCodeEmail, accountDeletionEmail])(
    "escapes code content and includes a plain-text fallback",
    async (create) => {
      const message = await create("user@example.test", "<script>fake-code</script>");
      expect(message.text).toContain("<script>fake-code</script>");
      expect(message.html).toContain("&lt;script&gt;fake-code&lt;/script&gt;");
      expect(message.html).not.toContain("<script>");
      expect(message.html).not.toContain("<a ");
    },
  );
});

// Every template must retain the same layout and a text alternative.
it("shares the layout across account, product and marketplace emails", async () => {
  const user = { id: "user-1", name: "Alex", email: "alex@example.com" };
  const url = "https://app.example.com";
  const messages = await Promise.all([
    verificationEmail(user.email, url),
    signInCodeEmail(user.email, "123456"),
    passwordResetEmail(user, url),
    accountDeletionEmail(user.email, "123456"),
    identityCodeEmail(user.email, "123456"),
    welcomeEmail(user, url),
    homeDeletionEmail(user, new Date(), "plan-ended", url),
    homeDeletionEmail(user, new Date(), "unused", url),
    referralEmail(user, url, url),
    modelCreditEmail(user, { webOrigin: url, unsubscribeUrl: url }),
    agentImportEmail(user, { webOrigin: url, unsubscribeUrl: url }),
    organizationInvitationEmail(user.email, {
      organizationName: "Acme",
      inviterName: "Sam",
      url,
    }),
    pluginSubmissionReceivedEmail(user.email),
    integrationClaimConfirmEmail(user.email, url),
    pluginSubmissionAdminEmail(
      user.email,
      { name: "Example plugin", source: "https://example.com/plugin", email: user.email },
      url,
    ),
    pluginSubmissionReviewedEmail({
      email: user.email,
      name: "Example plugin",
      status: "approved",
      reason: null,
    }),
    pluginSubmissionReviewedEmail({
      email: user.email,
      name: "Example plugin",
      status: "rejected",
      reason: "Example reason",
    }),
  ]);
  for (const message of messages) {
    expect(message.html!.match(/class="email-card"/g)).toHaveLength(1);
    expect(message.html).toContain('role="presentation"');
    expect(message.text.length).toBeGreaterThan(0);
    expect(message.text).not.toContain("<table");
  }
});

describe("email languages", () => {
  const headers = (value: string) => new Headers({ "accept-language": value });

  it("writes in the saved app language, else the asking browser's, else English", () => {
    expect(emailLocale("hi", headers("de-DE,de;q=0.9"))).toBe("hi");
    expect(emailLocale(null, headers("hi-IN,hi;q=0.9,en;q=0.8"))).toBe("hi");
    expect(emailLocale(undefined, headers("sv-SE"))).toBe("en");
    expect(emailLocale("sv", headers("hi-IN"))).toBe("en");
    expect(emailLocale(null, headers("sv-SE,hi;q=0.9"))).toBe("hi");
    expect(emailLocale(null, headers("en-US,hi;q=0.9"))).toBe("en");
    expect(emailLocale(null, headers("*"))).toBe("en");
    expect(emailLocale(null, null)).toBe("en");
  });

  it("prefers the highest acceptable supported language in the request", () => {
    expect(emailLocale(null, headers("en;q=0,hi;q=1"))).toBe("hi");
    expect(emailLocale(null, headers("de;q=0.1,hi;q=0.9"))).toBe("hi");
    expect(emailLocale(null, headers("de;q=0.5,hi"))).toBe("hi");
    expect(emailLocale(null, headers("sv;q=1,HI-in;Q=0.9,en;q=0.8"))).toBe("hi");
    expect(emailLocale(null, headers("en-US;q=0.8,hi;q=0.7"))).toBe("en");
    expect(emailLocale(null, headers("hi;q=0.,de;q=1."))).toBe("en");
  });

  it.each([
    ["hi_IN", "hi"],
    ["hi_IN;q=0.9,en;q=0.8", "hi"],
    ["en_US;q=1,hi;q=0.5", "en"],
    ["hi_IN;q=0,en;q=0.5", "en"],
    ["hi_IN;q=bogus,en;q=0.5", "en"],
  ])("matches underscored request tags in %s to %s", (request, locale) => {
    expect(emailLocale(null, headers(request))).toBe(locale);
  });

  it("ignores malformed weights and falls back when no supported language is acceptable", () => {
    for (const invalid of ["-0.1", "1.1", "0.1234", "bogus", "0.5junk", ""]) {
      expect(emailLocale(null, headers(`de;q=${invalid},hi;q=0.1`))).toBe("hi");
    }
    expect(emailLocale(null, headers("de;q=0,hi;q=0"))).toBe("en");
    expect(emailLocale(null, headers("en;q=0"))).toBe("en");
    expect(emailLocale(null, headers("*;q=1,hi;q=0.5"))).toBe("hi");
    expect(emailLocale("hi", headers("en;q=1,hi;q=0"))).toBe("hi");
    expect(emailLocale("sv", headers("hi;q=1"))).toBe("en");
  });

  it("writes a code email in Hindi", async () => {
    const message = await signInCodeEmail("user@example.test", "123456", "hi");
    expect(message.subject).toBe("आपका Jimmy साइन-इन कोड");
    expect(message.html).toContain('lang="hi"');
    expect(message.text).toContain("Jimmy में साइन इन करने के लिए यह कोड डालें:");
    expect(message.html).toContain('dir="ltr"');
  });

  it("greets by name in Hindi and keeps English as written", async () => {
    const user = { id: "user-1", email: "user@example.test", name: "Ana" };
    expect((await passwordResetEmail(user, "https://example.test/r", "hi")).text).toContain(
      "नमस्ते Ana,",
    );
    const english = await welcomeEmail(user, "https://example.test/u");
    expect(english.subject).toBe("Test subject");
    expect(english.text).toContain("Hi Ana,");
    expect(english.text).not.toContain("Test apps iPhone");
  });

  it("names a Space invitation's Space, never an organization, in every language", async () => {
    const invitation = { spaceName: "Clients", inviterName: "Ana", url: "https://example.test/i" };
    const english = await spaceInvitationEmail("guest@example.test", invitation);
    expect(english.subject).toBe("Ana invited you to Clients on Jimmy");
    expect(english.text).toContain("This invitation expires in 7 days.");
    expect(english.text).not.toContain("Sign in with this email address");
    const hindi = await spaceInvitationEmail("guest@example.test", invitation, "hi");
    expect(hindi.subject).toBe("Ana ने आपको Jimmy पर Clients में आमंत्रित किया");
    expect(hindi.text).toContain("Clients");
  });

  it.each(Object.entries(CATALOGS))(
    "translates every email string into %s with its placeholders",
    (_locale, catalog) => {
      const dir = dirname(fileURLToPath(import.meta.url));
      const ids = readdirSync(dir)
        .filter((file) => file.endsWith(".tsx"))
        .flatMap((file) =>
          [...readFileSync(join(dir, file), "utf8").matchAll(/say\(\s*("(?:[^"\\]|\\.)*")/g)].map(
            (match) => JSON.parse(match[1] ?? '""') as string,
          ),
        );
      expect(ids.length).toBeGreaterThan(30);
      const placeholders = (text: string) => [...text.matchAll(/\{\w+\}/g)].map(String).sort();
      for (const id of ids) {
        expect(catalog[id], id).toBeTruthy();
        expect(placeholders(catalog[id] ?? ""), id).toEqual(placeholders(id));
      }
    },
  );
});

it("leads the model credit email with chatting, and offers connecting a model after", async () => {
  const unsubscribeUrl = "https://app.example.test/unsubscribe?token=fake-token";
  const message = await modelCreditEmail(
    { name: "Ana", email: "user@example.test" },
    { webOrigin: "https://app.example.test", unsubscribeUrl },
  );
  expect(message.subject).toBe("Test subject");
  const links = [...message.html!.matchAll(/href="([^"]+)"/g)].map((match) => match[1]);
  expect(links).toEqual([
    "https://app.example.test/app",
    "https://app.example.test/sign-in?next=%2Fonboarding%2Fmodel",
    unsubscribeUrl,
  ]);
});

it("asks for one thing in the agent import email: opening the import", async () => {
  const unsubscribeUrl = "https://app.example.test/unsubscribe?token=fake-token";
  const message = await agentImportEmail(
    { name: "Ana", email: "user@example.test" },
    { webOrigin: "https://app.example.test", unsubscribeUrl },
  );
  expect(message.subject).toBe("Test subject");
  expect(message.text).toContain("Hi Ana,");
  expect(message.text).toContain("Test intro Grok Bot, Hermes, or OpenClaw");
  const links = [...message.html!.matchAll(/href="([^"]+)"/g)].map((match) => match[1]);
  expect(links).toEqual(["https://app.example.test/sign-in?next=%2Fapp%3Fimport", unsubscribeUrl]);
  expect(message.headers?.["List-Unsubscribe"]).toBe(`<${unsubscribeUrl}>`);
});
