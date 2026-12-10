// @vitest-environment jsdom

import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import axe from "axe-core";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ErrorNotice } from "./ErrorNotice";
import { Notice } from "./Notice";
import { PageLoading } from "./PageLoading";

// PageLoading only needs the spinner; mocking the barrel keeps the rest of the UI out of this test.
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

async function render(ui: React.ReactNode) {
  await act(async () => {
    root.render(<I18nProvider i18n={i18n}>{ui}</I18nProvider>);
  });
}

/** Color and layout rules need a browser, so this checks structure and accessible names only. */
async function violations() {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  return result.violations.map((violation) => `${violation.id}: ${violation.help}`);
}

it("announces errors immediately and updates politely", async () => {
  await render(
    <div>
      <Notice tone="error">Upload failed</Notice>
      <Notice tone="warning">The key expires soon</Notice>
      <Notice tone="success">Saved</Notice>
      <ErrorNotice error={{ message: "The server did not answer" }} />
    </div>,
  );

  expect(container.querySelectorAll('[role="alert"]')).toHaveLength(2);
  expect(container.querySelectorAll('[role="status"]')).toHaveLength(2);
  expect(await violations()).toEqual([]);
});

it("gives the whole-page loading state a live status a screen reader can read", async () => {
  await render(<PageLoading />);

  const status = container.querySelector('[role="status"]');
  expect(status?.getAttribute("aria-label")).toBe("Loading…");
  expect(await violations()).toEqual([]);
});
