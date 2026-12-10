export const message =
  "Browser code may not import the @jimmy/logging root: it pulls in Node-only modules that the browser cannot bundle. Import the subpath you need, such as @jimmy/logging/best-effort or @jimmy/logging/monitoring.";

export const include = [
  "apps/web/src/**/*.{ts,tsx}",
  // Both are compiled into a client bundle by the web app and Metro, so a root import breaks
  // the bundle exactly as it does in the app that imports them.
  "packages/chat-ui/src/**/*.{ts,tsx}",
  "packages/ui-web/src/**/*.{ts,tsx}",
];

export const pattern = /(?:from|import\s*\(?)\s*["']@jimmy\/logging["']/g;
