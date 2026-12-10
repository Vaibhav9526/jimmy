import { formatCron } from "@jimmy/core";
import type { Messages } from "@lingui/core";
import { i18n } from "@lingui/core";
import { afterEach, describe, expect, it } from "vitest";
import { messages as hi } from "../locales/hi/messages.po";
import { cronLabels } from "./cron";

const catalogs: Record<string, Messages> = { hi };

/** Schedule words in `locale`, with its catalog active as in either app. */
function labelsIn(locale: string) {
  i18n.load(locale, catalogs[locale] ?? {});
  i18n.activate(locale);
  return cronLabels(locale);
}

afterEach(() => i18n.activate("en"));

describe("cronLabels", () => {
  it("keeps English schedules readable, including an interval of one", () => {
    const labels = cronLabels("en");
    expect(formatCron("*/1 * * * *", labels)).toBe("Every 1 minute");
    expect(formatCron("0 8 * * 1-5", labels)).toBe("Weekdays at 8:00 AM");
    expect(formatCron("43 */2 * * *", labels)).toBe("Every 2 hours at :43");
  });

  it("writes times the way the language does, even before its words are translated", () => {
    i18n.activate("en");
    expect(formatCron("0 21 * * 1-5", cronLabels("de"))).toBe("Weekdays at 21:00");
    expect(formatCron("30 7 1 * *", cronLabels("de"))).toBe("Monthly on day 1 at 7:30");
    expect(formatCron("15 */2 * * *", cronLabels("de"))).toBe("Every 2 hours at :15");
  });

  it("localizes each clock in a list of run times", () => {
    i18n.activate("en");
    expect(formatCron("0 9,17 * * 1-5", cronLabels("de"))).toBe("Weekdays at 9:00 and 17:00");
  });

  it("writes schedules in Hindi from the Hindi catalog", () => {
    const labels = labelsIn("hi");
    expect(formatCron("0 8 * * 1-5", labels)).toBe("कार्यदिवस 8:00 am बजे");
    expect(formatCron("*/5 * * * *", labels)).toBe("हर 5 मिनट");
    expect(formatCron("30 18 * * 2", labels)).toBe("हर मंगलवार 6:30 pm बजे");
  });
});
