import { describe, expect, it } from "vitest";
import { matchUiLocale } from "./ui-locale.js";

const SHIPPED = ["en", "hi"] as const;

describe("matchUiLocale", () => {
  it("maps regional, underscored, and cased tags onto a supported locale", () => {
    expect(matchUiLocale("hi-IN", SHIPPED)).toBe("hi");
    expect(matchUiLocale(" HI ", SHIPPED)).toBe("hi");
    expect(matchUiLocale("hi_IN", SHIPPED)).toBe("hi");
    expect(matchUiLocale(" HI_in ", SHIPPED)).toBe("hi");
    expect(matchUiLocale("en-GB", SHIPPED)).toBe("en");
    expect(matchUiLocale("en_US", SHIPPED)).toBe("en");
  });

  it("falls back to English for locales the surface does not ship", () => {
    expect(matchUiLocale("de-DE", SHIPPED)).toBe("en");
    expect(matchUiLocale("zh-Hant-HK", SHIPPED)).toBe("en");
    expect(matchUiLocale("pt-BR", SHIPPED)).toBe("en");
    expect(matchUiLocale("sv-SE", SHIPPED)).toBe("en");
    expect(matchUiLocale("hi-IN", ["en"])).toBe("en");
    expect(matchUiLocale("", SHIPPED)).toBe("en");
    expect(matchUiLocale(null, SHIPPED)).toBe("en");
    expect(matchUiLocale(undefined, SHIPPED)).toBe("en");
  });

  it("matches only the language, so extension subtags cannot change the answer", () => {
    expect(matchUiLocale("hi-IN-u-ca-gregory", SHIPPED)).toBe("hi");
    expect(matchUiLocale("en-x-hi", SHIPPED)).toBe("en");
  });
});
