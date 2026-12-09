import type { AppLocaleSchema } from "@jimmy/contracts";

/** Each app language named in itself, for language pickers. */
export const APP_LOCALE_LABELS: Record<(typeof AppLocaleSchema.options)[number], string> = {
  en: "English",
  hi: "हिन्दी",
};

/**
 * Match a BCP-47 tag (`hi-IN`, `en_US`) to one of the
 * `supported` UI locales, else English. Each surface ships its own catalogs, so it passes its own
 * list.
 */
export function matchUiLocale<L extends string>(
  raw: string | null | undefined,
  supported: readonly L[],
): L | "en" {
  const candidate = uiLocaleCandidate(raw);
  return (supported as readonly string[]).includes(candidate) ? (candidate as L) : "en";
}

function uiLocaleCandidate(raw: string | null | undefined): string {
  if (!raw) return "en";
  return raw.trim().toLowerCase().replace(/_/g, "-").split("-")[0] ?? "";
}

/** Repair a language write overtaken by a local choice while the request was in flight. */
export async function reportUiLocale<L extends string>(
  current: () => L,
  write: (locale: L) => Promise<unknown>,
): Promise<void> {
  let locale: L;
  do {
    locale = current();
    await write(locale);
  } while (current() !== locale);
}
