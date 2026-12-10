import { describe, expect, it } from "vitest";
import { AppLocaleSchema } from "./preferences.js";

describe("AppLocaleSchema", () => {
  it("accepts the app's language codes and nothing else", () => {
    for (const locale of ["en", "hi"]) {
      expect(AppLocaleSchema.safeParse(locale).success, locale).toBe(true);
    }
    for (const locale of [
      "xx",
      "fil",
      "es",
      "de",
      "pt-BR",
      "zh-CN",
      "hi-IN",
      "",
      "HI",
      "hi_IN",
      "hi-in",
      "hi-IN-x-private",
      "<b>",
      "e".repeat(40),
    ]) {
      expect(AppLocaleSchema.safeParse(locale).success, locale).toBe(false);
    }
  });
});
