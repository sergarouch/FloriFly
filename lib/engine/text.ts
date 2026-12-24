import glyphs from "./glyphs.json";
import type { Kernel, Scope } from "./kernel";
import type { CrossSection } from "manifold-3d";
import type { EngraveFont } from "./types";

type Glyph = { a: number; c: number[][] };
type FontData = { cap: number; glyphs: Record<string, Glyph> };

const FONTS = glyphs as Record<EngraveFont, FontData>;

export const ENGRAVE_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789&.,'- ";

export function cleanEngraving(text: string, max = 18): string {
  return [...text]
    .filter((ch) => ENGRAVE_CHARS.includes(ch))
    .join("")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

export function textSection(
  kernel: Kernel,
  scope: Scope,
  text: string,
  font: EngraveFont,
  capMm: number,
): CrossSection | null {
  const clean = cleanEngraving(text);
  if (!clean) return null;
  const data = FONTS[font] ?? FONTS.serif;
  const scale = capMm / data.cap;
  let cursor = 0;
  const contours: [number, number][][] = [];
  for (const ch of clean) {
    const glyph = data.glyphs[ch] ?? data.glyphs[ch.toUpperCase()];
    if (!glyph) continue;
    for (const flat of glyph.c) {
      const poly: [number, number][] = [];
      for (let i = 0; i < flat.length; i += 2) {
        poly.push([(flat[i] + cursor) * scale, flat[i + 1] * scale]);
      }
      if (poly.length >= 3) contours.push(poly);
    }
    cursor += glyph.a;
  }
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
  const data = FONTS[font] ?? FONTS.serif;
  const scale = capMm / data.cap;
  let w = 0;
  for (const ch of cleanEngraving(text)) {
    const glyph = data.glyphs[ch];
    if (glyph) w += glyph.a * scale;
  }
  return w;
}
