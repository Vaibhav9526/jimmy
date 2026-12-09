import { createStoredPreference } from "../preferences/stored-preference";

const TOOL_ACTIVITY_STORAGE_KEY = "jimmy.showToolActivity";

/** Only a saved "on" shows tool cards. Missing or unreadable storage stays off so chats stay clean. */
function normalizeToolActivityEnabled(raw: string | null | undefined): boolean {
  return raw?.trim().toLowerCase() === "on";
}

export const toolActivityPreference = createStoredPreference({
  key: TOOL_ACTIVITY_STORAGE_KEY,
  parse: normalizeToolActivityEnabled,
  serialize: (enabled) => (enabled ? "on" : "off"),
});
