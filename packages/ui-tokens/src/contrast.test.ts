import { describe, expect, it } from "vitest";
import { darkTokens, lightTokens, webDarkTokens, webLightTokens } from "./index.js";

/**
 * WCAG 2.2 AA contrast for the text tokens. The browser tests cannot check contrast without
 * layout, so the palette is checked here instead: every pair below is a fill and the ink that
 * sits on it, with translucent values composited over the surface underneath.
 */
type Palette = Record<string, string>;
type Pair = [ink: string, fill: string, under?: string];

const AA_TEXT = 4.5;

function parse(value: string): [number, number, number, number] {
  if (value.startsWith("#")) {
    let hex = value.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      hex = [...hex].map((digit) => digit + digit).join("");
    }
    if (hex.length === 6) hex += "FF";
    const channels = [0, 2, 4, 6].map((offset, index) => {
      const channel = Number.parseInt(hex.slice(offset, offset + 2), 16);
      return index < 3 ? channel : channel / 255;
    });
    return [channels[0]!, channels[1]!, channels[2]!, channels[3]!];
  }
  const match = /^rgba?\(([^)]+)\)$/.exec(value.trim());
  if (!match) throw new Error(`Unsupported colour ${value}`);
  const [red = 0, green = 0, blue = 0, alpha = 1] = match[1]!.split(",").map(Number);
  return [red, green, blue, alpha];
}

/** Puts a translucent colour on top of an opaque one, as the browser paints it. */
function over(top: [number, number, number, number], bottom: [number, number, number, number]) {
  return [0, 1, 2].map((index) => top[index]! * top[3] + bottom[index]! * (1 - top[3]));
}

function relativeLuminance(color: number[]): number {
  const [red, green, blue] = color.slice(0, 3).map((channel) => {
    const value = channel! / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
}

function contrast(ink: number[], fill: number[]): number {
  const first = relativeLuminance(ink);
  const second = relativeLuminance(fill);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

function ratio(palette: Palette, [inkKey, fillKey, underKey = "background"]: Pair): number {
  const under = parse(palette[underKey]!);
  const fill = over(parse(palette[fillKey]!), under);
  const ink = over(parse(palette[inkKey]!), [fill[0]!, fill[1]!, fill[2]!, 1]);
  return contrast(ink, fill);
}

const pairs: Pair[] = [
  ["foreground", "background"],
  ["foreground", "card"],
  ["cardForeground", "card"],
  ["popoverForeground", "popover"],
  ["primaryForeground", "primary"],
  ["secondaryForeground", "secondary"],
  ["accentForeground", "accent"],
  ["mutedForeground", "muted"],
  ["mutedForeground", "card"],
  ["faintForeground", "background"],
  ["faintForeground", "card"],
  ["destructive", "background"],
  ["destructive", "card"],
  ["destructiveForeground", "destructiveFill"],
  ["link", "background"],
  ["sidebarForeground", "sidebar"],
  ["sidebarAccentForeground", "sidebarAccent", "sidebar"],
  ["chatUserForeground", "chatUser"],
  ["success", "background"],
  ["warning", "background"],
];

describe.each([
  ["web dark", webDarkTokens],
  ["web light", webLightTokens],
  ["mobile dark", darkTokens],
  ["mobile light", lightTokens],
] as [string, Palette][])("%s palette", (_name, palette) => {
  it("keeps text at WCAG AA contrast on its surface", () => {
    const failures = pairs
      .map((pair) => {
        const value = ratio(palette, pair);
        return value < AA_TEXT
          ? `${pair[0]} on ${pair[1]}: ${value.toFixed(2)}:1, needs ${AA_TEXT}:1`
          : null;
      })
      .filter((failure): failure is string => failure !== null);

    expect(failures).toEqual([]);
  });
});
