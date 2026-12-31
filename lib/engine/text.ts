import glyphs from "./glyphs.json";
import type { Kernel, Scope } from "./kernel";
import type { CrossSection } from "manifold-3d";
import type { BuildNote, EngraveFont } from "./types";

type Glyph = { a: number; c: number[][] };
type FontData = { cap: number; glyphs: Record<string, Glyph> };

const FONTS = { ...glyphs } as unknown as Partial<Record<EngraveFont, FontData>>;

export const ENGRAVE_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789&.,'- ";

// The Armenian block, plus the ligatures at U+FB13 to U+FB17.
const ARMENIAN = /[\u0530-\u058F\uFB13-\uFB17]/;

const ARMENIAN_FONTS: EngraveFont[] = ["armenian-serif", "armenian-sans"];

export function hasArmenian(text: string): boolean {
  return ARMENIAN.test(text);
}

export function isArmenianFont(font: EngraveFont): boolean {
  return ARMENIAN_FONTS.includes(font);
}

/** Keeps the chosen font when it can draw the text, or switches to the closest one that can. */
export function fontForText(text: string, font: EngraveFont): EngraveFont {
  if (hasArmenian(text)) {
    if (isArmenianFont(font)) return font;
    return font === "sans" ? "armenian-sans" : "armenian-serif";
  }
  if (!isArmenianFont(font)) return font;
  return font === "armenian-sans" ? "sans" : "serif";
}

let armenianPromise: Promise<void> | null = null;

/** Armenian outlines are a separate download, fetched only for designs that use them. */
export function loadGlyphsFor(text: string): Promise<void> {
  if (!hasArmenian(text)) return Promise.resolve();
  armenianPromise ??= import("./glyphs-armenian.json").then(
    (module) => {
      Object.assign(FONTS, module.default);
    },
    () => {
      armenianPromise = null;
      throw new Error("The Armenian letters could not be loaded. Check your connection and try again.");
    },
  );
  return armenianPromise;
}

export function cleanEngraving(text: string, max = 18): string {
  return [...text]
    .filter((ch) => ENGRAVE_CHARS.includes(ch) || ARMENIAN.test(ch))
    .join("")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

export type PlacedGlyph = { ch: string; contours: [number, number][][] };

/** Letters placed along a baseline at y = 0, with the characters the font cannot draw. */
export function layoutText(
  text: string,
  font: EngraveFont,
  capMm: number,
): { placed: PlacedGlyph[]; width: number; missing: string[] } {
  const data = FONTS[font];
  if (!data) throw new Error("The lettering font is not loaded.");
  const scale = capMm / data.cap;
  const placed: PlacedGlyph[] = [];
  const missing = new Set<string>();
  let cursor = 0;
  for (const ch of cleanEngraving(text)) {
    const glyph = data.glyphs[ch];
    if (!glyph) {
      missing.add(ch);
      continue;
    }
    const contours: [number, number][][] = [];
    for (const flat of glyph.c) {
      const poly: [number, number][] = [];
      for (let i = 0; i < flat.length; i += 2) poly.push([(flat[i] + cursor) * scale, flat[i + 1] * scale]);
      if (poly.length >= 3) contours.push(poly);
    }
    if (contours.length > 0) placed.push({ ch, contours });
    cursor += glyph.a;
  }
  return { placed, width: cursor * scale, missing: [...missing] };
}

export function missingLettersMessage(missing: string[]): string {
  const list = missing.map((ch) => `“${ch}”`).join(", ");
  return `This font can't draw ${list}.`;
}

export function textSection(
  kernel: Kernel,
  scope: Scope,
  text: string,
  font: EngraveFont,
  capMm: number,
  notes: BuildNote[],
): CrossSection | null {
  const { placed, missing } = layoutText(text, font, capMm);
  if (missing.length > 0) notes.push({ level: "warn", text: `${missingLettersMessage(missing)} It is missing from the piece. Change the lettering or the font.` });
  const contours = placed.flatMap((glyph) => glyph.contours);
  if (contours.length === 0) return null;
  const raw = scope.keep(kernel.CrossSection.nonZero(contours));
  const bounds = raw.bounds();
  const cx = (bounds.min[0] + bounds.max[0]) / 2;
  const cy = (bounds.min[1] + bounds.max[1]) / 2;
  const centered = scope.keep(raw.translate([-cx, -cy]));
  // Thicken hairlines so script strokes survive casting.
  return scope.keep(centered.offset(0.06, "Round"));
}

export function textWidth(text: string, font: EngraveFont, capMm: number): number {
  return layoutText(text, font, capMm).width;
}
