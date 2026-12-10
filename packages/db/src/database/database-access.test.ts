import { describe, expect, it } from "vitest";
import {
  databaseUrls,
  provisionRuntimeGrants,
  rowSecurityWarning,
  scramSha256Verifier,
  timeZoneWarning,
} from "./database-access.js";

const owner = "postgres://jimmy:owner-password@postgres:5432/jimmy";
const runtime = "postgres://jimmy_app:app-password@postgres:5432/jimmy";

describe("databaseUrls", () => {
  it("migrates as the owner and runs the app as the runtime login", () => {
    expect(databaseUrls({ DATABASE_URL: runtime, DATABASE_MIGRATION_URL: owner })).toEqual({
      url: runtime,
      migrationUrl: owner,
      separate: true,
    });
  });

  it("falls back to one shared login when only DATABASE_URL is set", () => {
    expect(databaseUrls({ DATABASE_URL: owner })).toEqual({
      url: owner,
      migrationUrl: owner,
      separate: false,
    });
    expect(databaseUrls({ DATABASE_URL: owner, DATABASE_MIGRATION_URL: " " }).separate).toBe(false);
  });

  it("treats two URLs for the same login as shared", () => {
    const sameLogin = "postgres://jimmy:owner-password@127.0.0.1:5433/jimmy";
    expect(databaseUrls({ DATABASE_URL: sameLogin, DATABASE_MIGRATION_URL: owner }).separate).toBe(
      false,
    );
  });

  it("identifies the same SQL role through the session pooler and directly", () => {
    const pooled =
      "postgres://jimmy.abcdefghijklmnopqrst:fake@aws-0.example.pooler.supabase.com:5432/jimmy";
    expect(databaseUrls({ DATABASE_URL: pooled, DATABASE_MIGRATION_URL: owner }).separate).toBe(
      false,
    );
  });

  it("requires DATABASE_URL", () => {
    expect(() => databaseUrls({ DATABASE_MIGRATION_URL: owner })).toThrow("DATABASE_URL");
  });
});

describe("rowSecurityWarning", () => {
  it("is silent when the policies apply", () => {
    expect(rowSecurityWarning({ enforced: true, role: "jimmy_app" })).toBeUndefined();
  });

  it("says to rerun db:migrate when the bypass key is stale", () => {
    expect(rowSecurityWarning({ enforced: true, role: "jimmy_app", systemBlocked: true })).toMatch(
      /db:migrate/,
    );
  });

  it("names the login and why it bypasses the policies", () => {
    expect(
      rowSecurityWarning({ enforced: false, role: "jimmy", reason: "is a superuser" }),
    ).toContain("connects as jimmy, which is a superuser");
  });
});

describe("scramSha256Verifier", () => {
  it("matches what PostgreSQL stores for the same password, salt and iterations", () => {
    expect(
      scramSha256Verifier("app-password", Buffer.from("sTvbJ/EJNVLOgpmYdsR30Q==", "base64")),
    ).toBe(
      "SCRAM-SHA-256$4096:sTvbJ/EJNVLOgpmYdsR30Q==$KyaqWOivMwaMBR/m/ef/wkRtX2w6mPEhZg8xjgAKi/Y=:rGhNKb4nxeU9ipcVOm0JEOaPoHFJO2QHItj2UNOcVV4=",
    );
  });

  it("prepares the password the way PostgreSQL does before hashing", () => {
    expect(
      scramSha256Verifier("\uFB01\u00A0x", Buffer.from("n3PEXisxfO3xisw8EGkLvw==", "base64")),
    ).toBe(
      "SCRAM-SHA-256$4096:n3PEXisxfO3xisw8EGkLvw==$dHX8hzcpW/+6sZ5VFjapRaC+7GEk08wlDfKwwF0m+BU=:y2HSQo6LJdUG4Z+vmfVE1ItSGQ4qo4LeqKSY0Zn+mgM=",
    );
  });
});

describe("provisionRuntimeGrants", () => {
  function captureProvisioningSql() {
    const sent: string[] = [];
    const owner = {
      async query(sql: string) {
        sent.push(sql);
        if (sql === "SELECT session_user AS login")
          return { rowCount: 1, rows: [{ login: "jimmy" }] };
        if (sql.includes("current_user"))
          return { rowCount: 1, rows: [{ can: true, superuser: true }] };
        return sql.startsWith("SELECT 1") ? { rowCount: 1, rows: [{}] } : { rowCount: 0, rows: [] };
      },
    } as Parameters<typeof provisionRuntimeGrants>[0];
    return { sent, owner };
  }

  it("sets the runtime password without sending it to the server", async () => {
    const { owner, sent } = captureProvisioningSql();
    await provisionRuntimeGrants(owner, runtime, "jimmy_app");
    const setPassword = sent.find((sql) => sql.includes("PASSWORD"));
    expect(setPassword).toMatch(/^CREATE ROLE "jimmy_app" LOGIN PASSWORD 'SCRAM-SHA-256\$4096:/);
    expect(sent.join("\n")).not.toContain("app-password");
  });

  it("provisions the PostgreSQL role when the pool uses a different login name", async () => {
    const { owner, sent } = captureProvisioningSql();
    const pool = runtime.replace("jimmy_app:", "jimmy_app.project:");
    await expect(provisionRuntimeGrants(owner, pool, "jimmy_app")).resolves.toEqual({});
    expect(sent.find((sql) => sql.startsWith("CREATE ROLE"))).toContain('"jimmy_app"');
    expect(sent.join("\n")).not.toContain('"jimmy_app.project"');
  });
});

describe("timeZoneWarning", () => {
  const session = (zone: string) =>
    ({ $queryRawUnsafe: async () => [{ zone, login: "jimmy_app", database: "jimmy" }] }) as never;

  it.each(["UTC", "Etc/UTC", "GMT", "Etc/GMT", "GMT0", "Etc/GMT+0", "Greenwich", "Zulu"])(
    "stays quiet for %s",
    async (zone) => {
      await expect(timeZoneWarning(session(zone))).resolves.toBeUndefined();
    },
  );

  it("warns for a zone with an offset, naming the database and the login", async () => {
    const warning = await timeZoneWarning(session("Europe/London"));
    expect(warning).toContain("ALTER DATABASE jimmy SET timezone TO 'UTC'");
    expect(warning).toContain("ALTER ROLE jimmy_app");
    expect(warning).not.toContain("db:migrate");
  });
});
