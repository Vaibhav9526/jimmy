// @vitest-environment jsdom
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { ReactElement } from "react";
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { Table } from "./data.js";
import { EmptyChart } from "./dataviz.js";
import { PAGE_LOCALES, PAGE_MESSAGES, PageLanguage, pageLocaleOf, wordsFor } from "./labels.js";
import { Page } from "./layout.js";
import { Gallery } from "./media.js";
import "./index.js";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  document.documentElement.removeAttribute("lang");
  document.documentElement.removeAttribute("dir");
});

function mount(element: ReactElement) {
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  act(() => root.render(element));
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  return host;
}

const placeholders = (message: string) => new Set(message.match(/\{\w+\}/g) ?? []);
const forms = (message: string | Record<string, string>) =>
  typeof message === "string" ? [message] : Object.values(message);

const PIXEL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
const longRows = Array.from({ length: 250 }, (_, index) => [`Row ${index}`, index * 1000]);

describe("page words", () => {
  it("cover the app's shipped web languages", () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const shipped = readdirSync(join(here, "../../../../packages/i18n/locales"), {
      withFileTypes: true,
    })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    expect([...PAGE_LOCALES].sort()).toEqual(shipped);
  });

  it("give every language every word, with the English placeholders and a plural fallback", () => {
    const english = PAGE_MESSAGES.en;
    const keys = Object.keys(english).sort();
    for (const locale of PAGE_LOCALES) {
      const messages = PAGE_MESSAGES[locale];
      expect(Object.keys(messages).sort(), locale).toEqual(keys);
      for (const key of keys) {
        const message = messages[key as keyof typeof english];
        const source = english[key as keyof typeof english];
        if (typeof message !== "string") expect(message.other, `${locale} ${key}`).toBeTruthy();
        expect(typeof message === "string", `${locale} ${key} plural`).toBe(
          typeof source === "string",
        );
        const allowed = placeholders(forms(source).join(" "));
        for (const form of forms(message)) {
          expect(form.trim(), `${locale} ${key}`).not.toBe("");
          for (const name of placeholders(form))
            expect(allowed, `${locale} ${key}`).toContain(name);
          // A one-off form may spell its count out, but every other form names each value.
          if (typeof message === "string") expect(placeholders(form)).toEqual(allowed);
        }
      }
    }
  });

  it("pick the closest shipped language and fall back to English", () => {
    expect(pageLocaleOf("hi-IN")).toBe("hi");
    expect(pageLocaleOf("HI")).toBe("hi");
    expect(pageLocaleOf("fr-CA")).toBe("en");
    expect(pageLocaleOf("sw")).toBe("en");
    expect(pageLocaleOf(undefined)).toBe("en");
  });

  it("choose plural forms by the language's rules", () => {
    expect(wordsFor("en").t("photos", { count: 1 })).toBe("1 photo");
    expect(wordsFor("en").t("photos", { count: 2 })).toBe("2 photos");
  });

  it("keeps English and US formats for a page with no language", () => {
    const root = mount(
      <Page title="Report">
        <Table columns={["Name", "Value"]} rows={longRows} />
        <EmptyChart />
      </Page>,
    );
    expect(root.querySelector("input")!.placeholder).toBe("Filter rows");
    expect(root.querySelector(".rk-table-more span")!.textContent).toBe("Showing 200 of 250");
    expect(root.querySelector(".rk-chart-empty")!.textContent).toBe("No data");
    expect(root.querySelector("main")!.hasAttribute("dir")).toBe(false);
  });

  it("follow the reader's app language unless the page sets its own", () => {
    // The runtime provides the language the host passed in the boot data.
    const reader = mount(
      <PageLanguage.Provider value="hi">
        <Page title="Report">
          <EmptyChart />
        </Page>
      </PageLanguage.Provider>,
    );
    expect(reader.querySelector(".rk-chart-empty")!.textContent).toBe(PAGE_MESSAGES.hi.noData);
    // The reader's language says nothing about the content, so the page keeps its direction.
    expect(reader.querySelector("main")!.hasAttribute("dir")).toBe(false);
    expect(document.documentElement.hasAttribute("dir")).toBe(false);
    const own = mount(
      <PageLanguage.Provider value="hi">
        <Page title="Plan" lang="en">
          <EmptyChart />
        </Page>
      </PageLanguage.Provider>,
    );
    expect(own.querySelector(".rk-chart-empty")!.textContent).toBe(PAGE_MESSAGES.en.noData);
    // Outside a page, a language already on the document still applies.
    document.documentElement.lang = "hi";
    expect(mount(<EmptyChart />).textContent).toBe(PAGE_MESSAGES.hi.noData);
  });

  it.each([
    { reader: "en", hostLang: "en", hostDir: null },
    { reader: undefined, hostLang: "en-GB", hostDir: "ltr" },
    { reader: undefined, hostLang: null, hostDir: null },
    { reader: undefined, hostLang: "", hostDir: "rtl" },
  ])(
    "restores host metadata and words after clearing a language override ($hostLang)",
    ({ reader, hostLang, hostDir }) => {
      const html = document.documentElement;
      if (hostLang !== null) html.setAttribute("lang", hostLang);
      if (hostDir !== null) html.setAttribute("dir", hostDir);

      function Fixture() {
        const [lang, setLang] = useState<string | undefined>();
        const content = (
          <>
            <button type="button" onClick={() => setLang("  he  ")}>
              Hebrew
            </button>
            <button type="button" onClick={() => setLang("hi")}>
              German
            </button>
            <button type="button" onClick={() => setLang(" ")}>
              Follow reader
            </button>
            <Page title="Report" lang={lang}>
              <EmptyChart />
            </Page>
          </>
        );
        return reader ? (
          <PageLanguage.Provider value={reader}>{content}</PageLanguage.Provider>
        ) : (
          content
        );
      }
      const root = mount(<Fixture />);
      const [he, de, clear] = root.querySelectorAll("button");
      const main = root.querySelector("main")!;
      const checkHost = () => {
        expect(html.getAttribute("lang")).toBe(hostLang);
        expect(html.getAttribute("dir")).toBe(hostDir);
        expect(main.getAttribute("lang")).toBeNull();
        expect(main.getAttribute("dir")).toBeNull();
        expect(root.querySelector(".rk-chart-empty")!.textContent).toBe("No data");
      };

      checkHost(); // A Page with no override must leave the host alone.
      act(() => he!.click());
      expect(html.getAttribute("lang")).toBe("he");
      expect(main.getAttribute("dir")).toBe("rtl");
      expect(root.querySelector(".rk-chart-empty")!.textContent).toBe(PAGE_MESSAGES.en.noData);
      act(() => clear!.click());
      checkHost();

      act(() => he!.click());
      act(() => de!.click());
      expect(html.getAttribute("lang")).toBe("hi");
      expect(main.getAttribute("dir")).toBe("ltr");
      expect(root.querySelector(".rk-chart-empty")!.textContent).toBe(PAGE_MESSAGES.hi.noData);
      act(() => clear!.click());
      checkHost();
    },
  );

  it("restores host metadata when an overriding Page unmounts", () => {
    const html = document.documentElement;
    html.setAttribute("lang", "ja");
    html.setAttribute("dir", "auto");
    mount(<Page title="Report" lang="he" />);
    cleanups.pop()!();
    expect(html.getAttribute("lang")).toBe("ja");
    expect(html.getAttribute("dir")).toBe("auto");
  });

  it("does not overwrite a newer host language when an overriding Page unmounts", () => {
    const html = document.documentElement;
    html.setAttribute("lang", "en");
    html.setAttribute("dir", "ltr");
    mount(<Page title="Report" lang="he" />);
    // Another owner can change the root metadata while the Page is mounted.
    html.setAttribute("lang", "ar");
    cleanups.pop()!();
    expect(html.getAttribute("lang")).toBe("ar");
    expect(html.getAttribute("dir")).toBe("rtl");
  });

  it("lays a right-to-left page out right to left", () => {
    const root = mount(
      <Page title="דוח" lang="he">
        <Gallery photos={[{ src: PIXEL }, { src: PIXEL }]} />
      </Page>,
    );
    expect(root.querySelector("main")!.getAttribute("dir")).toBe("rtl");
    expect(document.documentElement.dir).toBe("rtl");
    // Hebrew has no shipped catalog, so the kit's own words fall back to English.
    expect(root.querySelector(".rk-gallery")!.getAttribute("aria-label")).toBe("2 photos");
    expect(wordsFor("en").dir).toBe("ltr");
  });
});
