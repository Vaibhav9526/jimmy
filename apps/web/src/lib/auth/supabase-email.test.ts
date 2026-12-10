import { expect, it, vi } from "vitest";
import { supabaseEmailCode } from "./supabase-email";

it("requests a code and exchanges only the verified access token with Jimmy", async () => {
  const origin = "https://auth.example.test";
  const fetch = vi.fn<typeof globalThis.fetch>(async (url) =>
    String(url).endsWith("/verify")
      ? Response.json({ access_token: "fake-access", refresh_token: "fake-refresh" })
      : new Response(null, { status: 204 }),
  );
  const auth = supabaseEmailCode(
    {
      VITE_SUPABASE_URL: origin,
      VITE_SUPABASE_PUBLISHABLE_KEY: "fake-publishable-key",
    } as ImportMetaEnv,
    fetch,
  );
  await auth.send("owner@example.test");
  await expect(auth.exchange("owner@example.test", "123456")).resolves.toBe(true);
  expect(fetch.mock.calls.map(([url]) => url)).toEqual([
    `${origin}/auth/v1/otp`,
    `${origin}/auth/v1/verify`,
    "/api/auth/supabase/session",
  ]);
  expect(JSON.parse(String(fetch.mock.calls[2]?.[1]?.body))).toEqual({
    accessToken: "fake-access",
  });
});
