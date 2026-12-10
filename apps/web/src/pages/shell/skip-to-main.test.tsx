// @vitest-environment jsdom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MAIN_CONTENT_ID, SkipToMainLink } from "./skip-to-main";

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <>
        <SkipToMainLink />
        <main id={MAIN_CONTENT_ID} tabIndex={-1} />
      </>,
    );
  });
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

it("moves focus to the main region when followed", async () => {
  const link = container.querySelector("a") as HTMLAnchorElement;
  expect(link.getAttribute("href")).toBe(`#${MAIN_CONTENT_ID}`);
  await act(async () => link.click());
  expect(document.activeElement?.id).toBe(MAIN_CONTENT_ID);
});
