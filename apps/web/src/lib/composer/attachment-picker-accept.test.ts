import { ATTACHMENT_ALLOWED_MIME_TYPES } from "@jimmy/contracts";
import { expect, it } from "vitest";
import { attachmentPickerAccept } from "./attachment-picker-accept.js";

it("lets Android show every file, because its picker drops CSV from a long MIME list", () => {
  expect(attachmentPickerAccept("Mozilla/5.0 (Linux; Android 15)")).toBe("*/*");
  expect(attachmentPickerAccept("mozilla/5.0 (linux; android 15)")).toBe("*/*");
});

it("keeps the explicit MIME and extension list everywhere else", () => {
  const accept = attachmentPickerAccept("Mozilla/5.0 (Macintosh; Intel Mac OS X 15_0)");
  const values = accept.split(",");
  for (const mime of ATTACHMENT_ALLOWED_MIME_TYPES) expect(values).toContain(mime);
  for (const extension of [".zip", ".csv", ".xlsx", ".docx", ".pptx", ".epub"]) {
    expect(values).toContain(extension);
  }
});
