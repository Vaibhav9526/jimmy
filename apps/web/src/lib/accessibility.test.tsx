// @vitest-environment jsdom

import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import axe from "axe-core";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PageLoading } from "../components/PageLoading";
import { NotFoundPage } from "../pages/NotFound";
import { MAIN_CONTENT_ID, SkipToMainLink } from "../pages/shell/skip-to-main";

vi.mock("@jimmy/ui-web", async () => {
  const { Spinner } = await import("@jimmy/ui-web/components/ui/spinner");
  return { Spinner };
});

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  i18n.load("en", {});
  i18n.activate("en");
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

/** Layout rules such as color contrast need a browser, so they stay with the Playwright suite. */
async function violations() {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  return result.violations.map((violation) => `${violation.id}: ${violation.help}`);
}

it("has no detectable violations on the not-found page behind the skip link", async () => {
  await act(async () => {
    root.render(
      <I18nProvider i18n={i18n}>
        <MemoryRouter>
          <SkipToMainLink />
          <div id={MAIN_CONTENT_ID} tabIndex={-1}>
            <NotFoundPage />
          </div>
        </MemoryRouter>
      </I18nProvider>,
    );
  });
  expect(await violations()).toEqual([]);
  expect(container.querySelectorAll("h1")).toHaveLength(1);
});

it("names the loading state for assistive technology", async () => {
  await act(async () => {
    root.render(
      <I18nProvider i18n={i18n}>
        <PageLoading />
      </I18nProvider>,
    );
  });
  expect(await violations()).toEqual([]);
});
