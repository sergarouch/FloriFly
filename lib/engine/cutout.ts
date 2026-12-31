import { circlePoly, revolveProfile, type Kernel, type Scope } from "./kernel";
import { layoutText, missingLettersMessage, type PlacedGlyph } from "./text";
import type { BuildNote, Design, EngraveFont, Metal } from "./types";
import type { CrossSection, Manifold } from "manifold-3d";

export const CUTOUT_THICKNESS_MM: Record<Metal, number> = { silver: 1.2, gold: 1 };
export const CUTOUT_MIN_CHARS = 3;
export const CUTOUT_MAX_CHARS = 10;

const MIN_STROKE = 0.8;
const MIN_GAP = 0.6;
const BAR_HEIGHT = 0.8;
const BAR_WELD = 0.15; // how far the bar reaches above the baseline, into the letters
const RING_WIRE = 1;
const RING_INNER = 3;
const RING_CENTER_R = (RING_INNER + RING_WIRE) / 2;
const RING_WELD_MM2 = 1;
const RING_REACH = 3; // how far past the end of the word a ring may tuck in to meet a sloped letter
const MAX_THICKEN = 0.35;

// Rounded corners always leave slivers in the width checks. Smaller leftovers than these are corners.
const THIN_AREA = 0.15;
const GAP_AREA = 0.5;

const JOINED_FONTS: EngraveFont[] = ["script", "brush"];

export function isCutout(design: Design): boolean {
  return design.kind === "necklace" && design.necklace.style === "nameplate" && !design.necklace.backPlate;
}

type Point = [number, number];

class Flat {
  constructor(
    private kernel: Kernel,
    private scope: Scope,
  ) {}
  of(contours: Point[][]): CrossSection {
    return this.scope.keep(this.kernel.CrossSection.nonZero(contours));
  }
  rect(x0: number, y0: number, x1: number, y1: number): CrossSection {
    return this.of([[[x0, y0], [x1, y0], [x1, y1], [x0, y1]]]);
  }
  circle(r: number, x = 0, y = 0): CrossSection {
    return this.of([circlePoly(r, 48, x, y) as Point[]]);
  }
  union(parts: CrossSection[]): CrossSection {
    return this.scope.keep(this.kernel.CrossSection.union(parts));
  }
  offset(section: CrossSection, by: number): CrossSection {
    return this.scope.keep(section.offset(by, "Round"));
  }
  cut(a: CrossSection, b: CrossSection): CrossSection {
    return this.scope.keep(a.subtract(b));
  }
  common(a: CrossSection, b: CrossSection): CrossSection {
    return this.scope.keep(a.intersect(b));
  }
  pieces(section: CrossSection): CrossSection[] {
    return section.decompose().map((piece) => this.scope.keep(piece));
  }
  largest(section: CrossSection): number {
    return Math.max(0, ...this.pieces(section).map((piece) => piece.area()));
  }
}

function hasThinStroke(flat: Flat, section: CrossSection): boolean {
  const r = MIN_STROKE / 2 - 0.005;
  const opened = flat.offset(flat.offset(section, -r), r + 0.02);
  return flat.largest(flat.cut(section, opened)) > THIN_AREA;
}

function hasThinJoint(flat: Flat, section: CrossSection): boolean {
  const eroded = flat.offset(section, -(MIN_STROKE / 2 - 0.02));
  return flat.pieces(eroded).filter((piece) => piece.area() > 0.05).length > 1;
}

function openHoles(section: CrossSection): number {
  return section.toPolygons().filter((poly) => {
    let sum = 0;
    for (let i = 0; i < poly.length; i++) {
      const [x1, y1] = poly[i];
      const [x2, y2] = poly[(i + 1) % poly.length];
      sum += x1 * y2 - x2 * y1;
    }
    return sum / 2 < -THIN_AREA;
  }).length;
}

function hasTightGap(flat: Flat, raw: CrossSection, section: CrossSection): boolean {
  if (openHoles(section) < openHoles(raw)) return true;
  const r = MIN_GAP / 2 - 0.005;
  const closed = flat.offset(flat.offset(section, r), -r - 0.02);
  return flat.largest(flat.cut(closed, section)) > GAP_AREA;
}

/** Ties floating parts of one letter, such as the dot on an i, to its stem. */
function tieLetter(flat: Flat, letter: CrossSection): CrossSection {
  const [body, ...loose] = flat.pieces(letter).sort((a, b) => b.area() - a.area());
  if (loose.length === 0) return letter;
  const bodyBox = body.bounds();
  const posts = loose.map((part) => {
    const box = part.bounds();
    const half = MIN_STROKE / 2;
    const cx = (box.min[0] + box.max[0]) / 2;
    const x = Math.min(Math.max(cx, bodyBox.min[0] + half), Math.max(bodyBox.max[0] - half, bodyBox.min[0] + half));
    const cy = (box.min[1] + box.max[1]) / 2;
    const under = flat.common(body, flat.rect(x - half, bodyBox.min[1], x + half, bodyBox.max[1]));
    if (under.isEmpty()) return part;
    const reach = under.bounds();
    const above = cy > (reach.min[1] + reach.max[1]) / 2;
    return above
      ? flat.rect(x - half, reach.max[1] - MIN_STROKE, x + half, cy)
      : flat.rect(x - half, cy, x + half, reach.min[1] + MIN_STROKE);
  });
  return flat.union([letter, ...posts]);
}

/** Letters thickened just enough for the minimum stroke. */
function letterShapes(flat: Flat, placed: PlacedGlyph[]): { raw: CrossSection; letters: CrossSection } {
  const outlines = placed.map((glyph) => flat.of(glyph.contours));
  const raw = flat.union(outlines);
  let by = 0.06;
  while (by < MAX_THICKEN && hasThinStroke(flat, flat.offset(raw, by))) by += 0.04;
  const amount = Math.min(by, MAX_THICKEN);
  return { raw, letters: flat.union(outlines.map((outline) => tieLetter(flat, flat.offset(outline, amount)))) };
}

/** Where a ring centered at height y meets one end of the word, or null if it cannot join there. */
function ringAt(flat: Flat, end: CrossSection, side: 1 | -1, edge: number, y: number): number | null {
  const outer = RING_CENTER_R + RING_WIRE / 2;
  for (let inward = -outer; inward <= RING_REACH - RING_CENTER_R; inward += 0.15) {
    const x = edge - side * inward;
    const hole = flat.circle(RING_INNER / 2, x, y);
    if (flat.common(end, hole).area() > 0.02) return null;
    const wire = flat.cut(flat.circle(outer, x, y), hole);
    if (flat.common(end, wire).area() >= RING_WELD_MM2) return x;
  }
  return null;
}

function placeRings(flat: Flat, word: CrossSection): [Point, Point] | null {
  const box = word.bounds();
  const span = RING_CENTER_R * 2 + RING_REACH;
  const left = flat.common(word, flat.rect(box.min[0], box.min[1], box.min[0] + span, box.max[1]));
  const right = flat.common(word, flat.rect(box.max[0] - span, box.min[1], box.max[0], box.max[1]));
  let bestLeft: Point | null = null;
  let bestRight: Point | null = null;
  // Highest first: rings above the middle keep the name upright, and matching heights keep it level.
  for (let y = box.max[1] - RING_WIRE; y >= box.min[1]; y -= 0.5) {
    const lx = ringAt(flat, left, -1, box.min[0], y);
    const rx = ringAt(flat, right, 1, box.max[0], y);
    if (lx !== null && rx !== null) return [[lx, y], [rx, y]];
    if (lx !== null) bestLeft ??= [lx, y];
    if (rx !== null) bestRight ??= [rx, y];
  }
  return bestLeft && bestRight ? [bestLeft, bestRight] : null;
}

function middleHeight(section: CrossSection): number {
  let area = 0;
  let moment = 0;
  for (const poly of section.toPolygons()) {
    for (let i = 0; i < poly.length; i++) {
      const [x1, y1] = poly[i];
      const [x2, y2] = poly[(i + 1) % poly.length];
      const cross = x1 * y2 - x2 * y1;
      area += cross / 2;
      moment += ((y1 + y2) * cross) / 6;
    }
  }
  return moment / area;
}

export function buildCutoutName(
  kernel: Kernel,
  scope: Scope,
  design: Design,
  notes: BuildNote[],
): { solid: Manifold; anchors: [Point, Point] } {
  const { engraving, font, letterMm } = design.necklace;
  const count = [...engraving].length;
  if (count < CUTOUT_MIN_CHARS || count > CUTOUT_MAX_CHARS) {
    throw new Error(`A cut-out name needs ${CUTOUT_MIN_CHARS} to ${CUTOUT_MAX_CHARS} characters. This one has ${count}.`);
  }
  const { placed, missing } = layoutText(engraving, font, letterMm);
  if (missing.length > 0) throw new Error(`${missingLettersMessage(missing)} Change the lettering or the font.`);

  const flat = new Flat(kernel, scope);
  const { raw, letters } = letterShapes(flat, placed);
  const box = letters.bounds();
  const bar = flat.rect(box.min[0], BAR_WELD - BAR_HEIGHT, box.max[0], BAR_WELD);
  let word = letters;
  if (!JOINED_FONTS.includes(font)) {
    word = flat.union([letters, bar]);
  } else if (flat.pieces(letters).length > 1) {
    word = flat.union([letters, bar]);
    notes.push({ level: "warn", text: "These letters don't all join in this font, so a bar was added under the name to hold it together." });
  }

  if (hasThinStroke(flat, word) || hasThinJoint(flat, word)) {
    notes.push({ level: "warn", text: "Some strokes or joins are thinner than 0.8 mm and could break. Raise the letter height or pick a bolder font." });
  }
  if (hasTightGap(flat, raw, word)) {
    notes.push({ level: "warn", text: "Some gaps are narrower than 0.6 mm and could fill in when cast. Raise the letter height or pick a simpler font." });
  }

  const rings = placeRings(flat, word);
  if (!rings) throw new Error("The chain rings can't join the ends of this name. Try another font or letter height.");
  if (Math.min(rings[0][1], rings[1][1]) < middleHeight(word)) {
    notes.push({ level: "warn", text: "The chain rings sit below the middle of this name, so it may tip forward when worn. Another font may hang better." });
  }

  const thickness = CUTOUT_THICKNESS_MM[design.metal];
  const cx = (box.min[0] + box.max[0]) / 2;
  const cy = (box.min[1] + box.max[1]) / 2;
  const wire = revolveProfile(kernel, scope, circlePoly(RING_WIRE / 2, 20, RING_CENTER_R, 0), 48);
  const parts = [
    scope.keep(kernel.Manifold.extrude(word, thickness, 0, 0, 1, true)),
    ...rings.map(([x, y]) => scope.keep(wire.translate([x, y, 0]))),
  ];
  const solid = scope.keep(scope.keep(kernel.Manifold.union(parts)).translate([-cx, -cy, 0]));
  return { solid, anchors: rings.map(([x, y]) => [x - cx, y - cy]) as [Point, Point] };
}
