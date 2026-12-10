// Report drift between web routes and the feature map.
import { existsSync, readFileSync } from "node:fs";
import { relative } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { areas } from "./feature-map.mjs";

const repo = new URL("../../", import.meta.url);
const read = (file) => readFileSync(new URL(file, repo), "utf8");

function listIn(file, block, item) {
  const found = [...(block.exec(read(file))?.[1] ?? "").matchAll(item)].map((match) => match[1]);
  if (!found.length) throw new Error(`Cannot read the ids in ${file}`);
  return found;
}

function webRoutes() {
  const app = read("apps/web/src/App.tsx");
  const single = [...app.matchAll(/<Route\s+(?:key=\{\w+\}\s+)?path=(?:"([^"]+)"|\{([A-Z_]+)\})/g)]
    .map((match) => match[1] ?? match[2])
    .filter((path) => path !== undefined);
  const mapped = [...app.matchAll(/\{\[((?:\s*"[^"]+",?)+)\s*\]\.map\(\(path\)/g)].flatMap(
    (match) => [...match[1].matchAll(/"([^"]+)"/g)].map((entry) => entry[1]),
  );
  return [...single, ...mapped];
}

/** Web routes, settings sections, overlays and panels that the map must name. */
export function readInventory() {
  const overlay = "apps/web/src/pages/shell/shell-overlay-url.ts";
  return {
    web: [
      ...webRoutes(),
      ...listIn(overlay, /const SETTINGS_SECTIONS = \[([\s\S]*?)\]/, /"([\w-]+)"/g).map(
        (id) => `settings:${id}`,
      ),
      ...listIn(overlay, /export type ShellOverlay =([\s\S]*?);\n/, /kind: "(\w+)"/g)
        .filter((kind) => kind !== "settings")
        .map((kind) => `overlay:${kind}`),
      ...listIn(
        "apps/web/src/pages/shell/right-panel-state.ts",
        /export type Panel =([\s\S]*?);/,
        /"([\w-]+)"/g,
      ).map((id) => `panel:${id}`),
    ],
  };
}

/** What the map gets wrong about the web app: places it misses, names that are gone, bad entries. */
export function findDrift(inventory, map = areas) {
  const problems = [];
  const named = new Set();
  const ids = new Set();
  for (const feature of map.flatMap((area) => area.features)) {
    if (ids.has(feature.id)) problems.push(`Two features are named ${feature.id}`);
    ids.add(feature.id);
    for (const place of feature.web) {
      named.add(place);
      const fileExists = /\.\w+$/.test(place) && existsSync(new URL(`apps/web/src/${place}`, repo));
      if (!inventory.web.includes(place) && !fileExists)
        problems.push(`${feature.id}: web has no ${place}`);
    }
  }
  for (const place of inventory.web) {
    if (!named.has(place)) problems.push(`Not in the feature map: web ${place}`);
  }
  return problems;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { values } = parseArgs({ options: { json: { type: "boolean" } } });
  const drift = findDrift(readInventory());
  if (values.json) console.log(JSON.stringify({ areas, drift }, null, 2));
  if (drift.length && !values.json) {
    const map = relative(process.cwd(), fileURLToPath(new URL("feature-map.mjs", import.meta.url)));
    console.log(`\nFeature map notes (${map}):\n${drift.join("\n")}`);
  }
}
