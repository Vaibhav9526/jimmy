import type { ServerResponse } from "node:http";
import { createServiceLogger } from "@jimmy/logging";
import { expect, it } from "vitest";
import { setSecurityHeaders, webServerSettings } from "./preview-middleware.js";

const logger = createServiceLogger({ service: "web-test" });

function headerSink() {
  const headers = new Map<string, string>();
  const res = {
    setHeader: (name: string, value: string | number | readonly string[]) => {
      headers.set(name.toLowerCase(), String(value));
    },
  } as unknown as ServerResponse;
  return { headers, res };
}

it("allows connections to the configured email auth origin", () => {
  const origin = "https://auth.example.test";
  const settings = webServerSettings(
    (name) => (name === "VITE_SUPABASE_URL" ? origin : undefined),
    logger,
  );
  expect(settings.appPolicy).toContain(`connect-src 'self' ${origin};`);
  expect(webServerSettings(() => undefined, logger).appPolicy).toContain("connect-src 'self';");
});

it("refuses to add a wildcard or a path to the auth policy", () => {
  for (const origin of ["https://*.example.test", "https://auth.example.test/path"])
    expect(() =>
      webServerSettings((name) => (name === "VITE_SUPABASE_URL" ? origin : undefined), logger),
    ).toThrow("VITE_SUPABASE_URL");
});

it("sends nosniff, same-origin framing and the app policy with a page", () => {
  const { headers, res } = headerSink();
  setSecurityHeaders(res, "/app/bot-1", "default-src 'self'");
  expect(headers.get("x-content-type-options")).toBe("nosniff");
  expect(headers.get("x-frame-options")).toBe("SAMEORIGIN");
  expect(headers.get("content-security-policy")).toBe("default-src 'self'");
  expect(headers.get("reporting-endpoints")).toContain("csp=");
});

it("leaves the proxied API's own policy and the nested runtime's framing alone", () => {
  const proxied = headerSink();
  setSecurityHeaders(proxied.res, "/api/csp-report", "default-src 'self'");
  expect(proxied.headers.get("x-content-type-options")).toBe("nosniff");
  expect(proxied.headers.has("content-security-policy")).toBe(false);

  const runtime = headerSink();
  setSecurityHeaders(runtime.res, "/computer-screen/sdk/ASP/container.html", "default-src 'self'");
  expect(runtime.headers.has("x-frame-options")).toBe(false);
  expect(runtime.headers.get("content-security-policy")).toContain("sandbox");
});
