export function supabaseEmailCode(env = import.meta.env, request: typeof fetch = fetch) {
  const origin = env.VITE_SUPABASE_URL;
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const url = URL.parse(origin ?? "");
  if (!url || url.origin !== origin || !key || !url.origin.startsWith("https://"))
    throw new Error("Email sign-in is not configured");

  function post(url: string, body: object, headers: Record<string, string> = {}) {
    return request(url, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
  }

  return {
    async send(email: string) {
      const response = await post(
        `${origin}/auth/v1/otp`,
        { email, create_user: true },
        { apikey: key },
      );
      if (!response.ok) throw new Error("Could not send code");
    },
    async exchange(email: string, code: string) {
      const verified = await post(
        `${origin}/auth/v1/verify`,
        {
          email,
          token: code,
          type: "email",
        },
        { apikey: key },
      );
      if (!verified.ok) return false;
      const { access_token: accessToken } = (await verified.json()) as { access_token?: unknown };
      if (typeof accessToken !== "string") return false;
      const response = await post("/api/auth/supabase/session", { accessToken });
      return response.ok;
    },
  };
}
