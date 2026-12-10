// @vitest-environment jsdom

import { Button } from "@jimmy/ui-web/components/ui/button";
import { Checkbox } from "@jimmy/ui-web/components/ui/checkbox";
import { Input } from "@jimmy/ui-web/components/ui/input";
import { Label } from "@jimmy/ui-web/components/ui/label";
import { Switch } from "@jimmy/ui-web/components/ui/switch";
import { Textarea } from "@jimmy/ui-web/components/ui/textarea";
import axe from "axe-core";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

/** Layout rules such as color contrast need a browser, so only structure is checked here. */
async function violations(ui: React.ReactNode) {
  await act(async () => root.render(<main>{ui}</main>));
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  return result.violations.map((violation) => `${violation.id}: ${violation.help}`);
}

it("labelled text fields have an accessible name", async () => {
  expect(
    await violations(
      <form>
        <Label htmlFor="name">Name</Label>
        <Input id="name" />
        <Label htmlFor="notes">Notes</Label>
        <Textarea id="notes" />
      </form>,
    ),
  ).toEqual([]);
});

it("controls with a label expose it to assistive technology", async () => {
  expect(
    await violations(
      <div>
        <Label htmlFor="notify">Notify me</Label>
        <Switch id="notify" />
        <Label htmlFor="agree">I agree</Label>
        <Checkbox id="agree" />
      </div>,
    ),
  ).toEqual([]);
});

it("icon-only buttons need a name, and named ones pass", async () => {
  expect(
    await violations(
      <div>
        <Button aria-label="Send">→</Button>
        <Button>Save</Button>
      </div>,
    ),
  ).toEqual([]);
  expect(await violations(<Button />)).toContain("button-name: Buttons must have discernible text");
});
