import { LIMITS, defaultDesign } from "./catalog";
import { hollowBackAllowed } from "./hollow";
import { cleanEngraving, fontForText } from "./text";
import type {
  BandProfile,
  BraceletStyle,
  ChainStyle,
  Design,
  EarringStyle,
  EngraveFont,
  EngravePlace,
  Finish,
  Metal,
  NecklaceStyle,
  PendantShape,
  PieceKind,
  RingStyle,
  SettingStyle,
  StoneCut,
  StoneKind,
} from "./types";

const KINDS: PieceKind[] = ["ring", "necklace", "bracelet", "earrings"];
const METALS: Metal[] = ["silver", "gold"];
const FINISHES: Finish[] = ["polished", "brushed", "hammered"];
const STONES: StoneKind[] = ["diamond", "pink-sapphire", "sapphire", "ruby", "emerald", "pearl"];
const CUTS: StoneCut[] = ["round", "oval", "princess", "emerald", "pear", "marquise", "cushion"];
const SETTINGS: SettingStyle[] = ["prong", "bezel"];
const PROFILES: BandProfile[] = ["court", "flat", "knife", "dome"];
const RING: RingStyle[] = ["band", "solitaire", "halo", "three-stone", "signet", "eternity"];
const NECK: NecklaceStyle[] = ["pendant", "solitaire", "nameplate", "charm"];
const BRACE: BraceletStyle[] = ["bangle", "cuff", "tennis", "charm"];
const EAR: EarringStyle[] = ["stud", "hoop", "huggie", "drop"];
const CHAINS: ChainStyle[] = ["cable", "curb", "rope", "box", "paperclip"];
const PENDANTS: PendantShape[] = ["circle", "oval", "heart", "bar", "teardrop", "initial"];
const FONTS: EngraveFont[] = ["script", "brush", "serif", "sans", "armenian-serif", "armenian-sans"];
const PLACES: EngravePlace[] = ["inside", "signet", "pendant", "band"];

function pick<T extends string>(value: unknown, allowed: T[], fallback: T): T {
  return typeof value === "string" && (allowed as string[]).includes(value) ? (value as T) : fallback;
}

function num(value: unknown, min: number, max: number, fallback: number, step = 0): number {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  if (!Number.isFinite(n)) return fallback;
  const clamped = Math.min(max, Math.max(min, n));
  if (step > 0) return Math.round(clamped / step) * step;
  return Math.round(clamped * 100) / 100;
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

export function sanitizeDesign(input: unknown): Design {
  const src = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const kind = pick(src.kind, KINDS, "ring");
  const base = defaultDesign(kind);
  const ring = (src.ring && typeof src.ring === "object" ? src.ring : {}) as Record<string, unknown>;
  const necklace = (src.necklace && typeof src.necklace === "object" ? src.necklace : {}) as Record<string, unknown>;
  const bracelet = (src.bracelet && typeof src.bracelet === "object" ? src.bracelet : {}) as Record<string, unknown>;
  const earrings = (src.earrings && typeof src.earrings === "object" ? src.earrings : {}) as Record<string, unknown>;

  base.metal = pick(src.metal, METALS, base.metal);
  base.finish = pick(src.finish, FINISHES, base.finish);

  base.ring.style = pick(ring.style, RING, base.ring.style);
  base.ring.size = num(ring.size, LIMITS.ringSize[0], LIMITS.ringSize[1], base.ring.size, 0.5);
  base.ring.bandWidth = num(ring.bandWidth, LIMITS.bandWidth[0], LIMITS.bandWidth[1], base.ring.bandWidth);
  base.ring.bandThickness = num(ring.bandThickness, LIMITS.bandThickness[0], LIMITS.bandThickness[1], base.ring.bandThickness);
  base.ring.profile = pick(ring.profile, PROFILES, base.ring.profile);
  base.ring.comfortFit = bool(ring.comfortFit, base.ring.comfortFit);
  base.ring.stone = pick(ring.stone, STONES, base.ring.stone);
  base.ring.cut = pick(ring.cut, CUTS, base.ring.cut);
  base.ring.stoneMm = num(ring.stoneMm, LIMITS.stoneMm[0], LIMITS.stoneMm[1], base.ring.stoneMm);
  base.ring.setting = pick(ring.setting, SETTINGS, base.ring.setting);
  base.ring.prongs = ring.prongs === 6 ? 6 : 4;
  base.ring.haloMm = num(ring.haloMm, LIMITS.haloMm[0], LIMITS.haloMm[1], base.ring.haloMm);
  base.ring.sideStoneMm = num(ring.sideStoneMm, LIMITS.sideStoneMm[0], LIMITS.sideStoneMm[1], base.ring.sideStoneMm);
  base.ring.engraving = cleanEngraving(typeof ring.engraving === "string" ? ring.engraving : "");
  base.ring.font = fontForText(base.ring.engraving, pick(ring.font, FONTS, base.ring.font));
  base.ring.engravePlace = pick(ring.engravePlace, PLACES, base.ring.engravePlace);

  base.necklace.style = pick(necklace.style, NECK, base.necklace.style);
  base.necklace.chain = pick(necklace.chain, CHAINS, base.necklace.chain);
  base.necklace.lengthIn = num(necklace.lengthIn, LIMITS.lengthIn[0], LIMITS.lengthIn[1], base.necklace.lengthIn, 1);
  base.necklace.chainMm = num(necklace.chainMm, LIMITS.chainMm[0], LIMITS.chainMm[1], base.necklace.chainMm);
  base.necklace.pendant = pick(necklace.pendant, PENDANTS, base.necklace.pendant);
  base.necklace.pendantW = num(necklace.pendantW, LIMITS.pendantW[0], LIMITS.pendantW[1], base.necklace.pendantW);
  base.necklace.pendantH = num(necklace.pendantH, LIMITS.pendantH[0], LIMITS.pendantH[1], base.necklace.pendantH);
  base.necklace.pendantT = num(necklace.pendantT, LIMITS.pendantT[0], LIMITS.pendantT[1], base.necklace.pendantT);
  base.necklace.stone = pick(necklace.stone, STONES, base.necklace.stone);
  base.necklace.cut = pick(necklace.cut, CUTS, base.necklace.cut);
  base.necklace.stoneMm = num(necklace.stoneMm, LIMITS.stoneMm[0], LIMITS.stoneMm[1], base.necklace.stoneMm);
  base.necklace.setting = pick(necklace.setting, SETTINGS, base.necklace.setting);
  base.necklace.engraving = cleanEngraving(typeof necklace.engraving === "string" ? necklace.engraving : "");
  base.necklace.font = fontForText(base.necklace.engraving, pick(necklace.font, FONTS, base.necklace.font));
  base.necklace.backPlate = base.necklace.style !== "nameplate" || bool(necklace.backPlate, true);
  base.necklace.letterMm = num(necklace.letterMm, LIMITS.letterMm[0], LIMITS.letterMm[1], base.necklace.letterMm, 0.5);
  base.necklace.hollowBack = bool(necklace.hollowBack, base.necklace.hollowBack);
  if (!hollowBackAllowed(base)) base.necklace.hollowBack = false;

  base.bracelet.style = pick(bracelet.style, BRACE, base.bracelet.style);
  base.bracelet.innerMm = num(bracelet.innerMm, LIMITS.innerMm[0], LIMITS.innerMm[1], base.bracelet.innerMm);
  base.bracelet.width = num(bracelet.width, LIMITS.braceletWidth[0], LIMITS.braceletWidth[1], base.bracelet.width);
  base.bracelet.thickness = num(bracelet.thickness, LIMITS.braceletThickness[0], LIMITS.braceletThickness[1], base.bracelet.thickness);
  base.bracelet.gapMm = num(bracelet.gapMm, LIMITS.gapMm[0], LIMITS.gapMm[1], base.bracelet.gapMm);
  base.bracelet.stoneCount = Math.round(num(bracelet.stoneCount, LIMITS.stoneCount[0], LIMITS.stoneCount[1], base.bracelet.stoneCount, 1));
  base.bracelet.stone = pick(bracelet.stone, STONES, base.bracelet.stone);
  base.bracelet.stoneMm = num(bracelet.stoneMm, 1.8, 4, base.bracelet.stoneMm);
  base.bracelet.charm = pick(bracelet.charm, PENDANTS, base.bracelet.charm);
  base.bracelet.engraving = cleanEngraving(typeof bracelet.engraving === "string" ? bracelet.engraving : "");
  base.bracelet.font = fontForText(base.bracelet.engraving, pick(bracelet.font, FONTS, base.bracelet.font));

  base.earrings.style = pick(earrings.style, EAR, base.earrings.style);
  base.earrings.diameter = num(earrings.diameter, LIMITS.hoopMm[0], LIMITS.hoopMm[1], base.earrings.diameter);
  base.earrings.tubeMm = num(earrings.tubeMm, LIMITS.tubeMm[0], LIMITS.tubeMm[1], base.earrings.tubeMm);
  base.earrings.dropMm = num(earrings.dropMm, LIMITS.dropMm[0], LIMITS.dropMm[1], base.earrings.dropMm);
  base.earrings.stone = pick(earrings.stone, STONES, base.earrings.stone);
  base.earrings.cut = pick(earrings.cut, CUTS, base.earrings.cut);
  base.earrings.stoneMm = num(earrings.stoneMm, LIMITS.stoneMm[0], Math.min(8, LIMITS.stoneMm[1]), base.earrings.stoneMm);
  base.earrings.setting = pick(earrings.setting, SETTINGS, base.earrings.setting);

  if (base.ring.style === "eternity") base.ring.stoneMm = Math.min(base.ring.stoneMm, Math.max(1.8, base.ring.bandWidth - 0.8));
  if (base.ring.style === "band") base.ring.engravePlace = "inside";
  if (base.ring.style === "signet") base.ring.engravePlace = "signet";
  return base;
}
