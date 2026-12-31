import type {
  BandProfile,
  BraceletStyle,
  ChainStyle,
  Design,
  EarringStyle,
  EngraveFont,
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

export const METALS: { id: Metal; label: string; detail: string; density: number }[] = [
  { id: "silver", label: "Sterling silver", detail: "Bright, cool white metal", density: 10.36 },
  { id: "gold", label: "14k yellow gold", detail: "Warm gold, made to order", density: 13.07 },
];

export const FINISHES: { id: Finish; label: string }[] = [
  { id: "polished", label: "High polish" },
  { id: "brushed", label: "Brushed" },
  { id: "hammered", label: "Hammered" },
];

export const STONES: { id: StoneKind; label: string; color: string }[] = [
  { id: "diamond", label: "Diamond", color: "#f7fbff" },
  { id: "pink-sapphire", label: "Pink sapphire", color: "#f4a0c0" },
  { id: "sapphire", label: "Blue sapphire", color: "#3d6fd6" },
  { id: "ruby", label: "Ruby", color: "#c4234a" },
  { id: "emerald", label: "Emerald", color: "#1f8a5b" },
  { id: "pearl", label: "Pearl", color: "#f6efe6" },
];

export const CUTS: { id: StoneCut; label: string }[] = [
  { id: "round", label: "Round" },
  { id: "oval", label: "Oval" },
  { id: "princess", label: "Princess" },
  { id: "emerald", label: "Emerald" },
  { id: "pear", label: "Pear" },
  { id: "marquise", label: "Marquise" },
  { id: "cushion", label: "Cushion" },
];

export const PROFILES: { id: BandProfile; label: string }[] = [
  { id: "court", label: "Court" },
  { id: "flat", label: "Flat" },
  { id: "knife", label: "Knife edge" },
  { id: "dome", label: "Dome" },
];

export const RING_STYLES: { id: RingStyle; label: string }[] = [
  { id: "band", label: "Band" },
  { id: "solitaire", label: "Solitaire" },
  { id: "halo", label: "Halo" },
  { id: "three-stone", label: "Three stone" },
  { id: "signet", label: "Signet" },
  { id: "eternity", label: "Eternity" },
];

export const NECKLACE_STYLES: { id: NecklaceStyle; label: string }[] = [
  { id: "pendant", label: "Pendant" },
  { id: "solitaire", label: "Solitaire" },
  { id: "nameplate", label: "Nameplate" },
  { id: "charm", label: "Charm" },
];

export const BRACELET_STYLES: { id: BraceletStyle; label: string }[] = [
  { id: "bangle", label: "Bangle" },
  { id: "cuff", label: "Cuff" },
  { id: "tennis", label: "Tennis band" },
  { id: "charm", label: "Chain and charm" },
];

export const EARRING_STYLES: { id: EarringStyle; label: string }[] = [
  { id: "stud", label: "Stud" },
  { id: "hoop", label: "Hoop" },
  { id: "huggie", label: "Huggie" },
  { id: "drop", label: "Drop" },
];

export const CHAINS: { id: ChainStyle; label: string }[] = [
  { id: "cable", label: "Cable" },
  { id: "curb", label: "Curb" },
  { id: "rope", label: "Rope" },
  { id: "box", label: "Box" },
  { id: "paperclip", label: "Paperclip" },
];

export const PENDANTS: { id: PendantShape; label: string }[] = [
  { id: "circle", label: "Circle" },
  { id: "oval", label: "Oval" },
  { id: "heart", label: "Heart" },
  { id: "bar", label: "Bar" },
  { id: "teardrop", label: "Teardrop" },
  { id: "initial", label: "Initial" },
];

export const FONTS: { id: EngraveFont; label: string }[] = [
  { id: "script", label: "Script" },
  { id: "brush", label: "Brush" },
  { id: "serif", label: "Serif" },
  { id: "sans", label: "Sans" },
];

export const ARMENIAN_FONTS: { id: EngraveFont; label: string }[] = [
  { id: "armenian-serif", label: "Armenian serif" },
  { id: "armenian-sans", label: "Armenian sans" },
];

export const SETTINGS: { id: SettingStyle; label: string }[] = [
  { id: "prong", label: "Prong" },
  { id: "bezel", label: "Bezel" },
];

export const PIECES: { id: PieceKind; label: string; blurb: string }[] = [
  { id: "ring", label: "Rings", blurb: "Bands, solitaires, halos, and signets" },
  { id: "necklace", label: "Necklaces", blurb: "Pendants, nameplates, and charms" },
  { id: "bracelet", label: "Bracelets", blurb: "Bangles, cuffs, and tennis bands" },
  { id: "earrings", label: "Earrings", blurb: "Studs, hoops, huggies, and drops" },
];

export const LIMITS = {
  ringSize: [3, 13] as const,
  bandWidth: [1.6, 8] as const,
  bandThickness: [1.2, 3.2] as const,
  stoneMm: [2.5, 12] as const,
  haloMm: [1.1, 2.2] as const,
  sideStoneMm: [2, 6] as const,
  lengthIn: [14, 24] as const,
  chainMm: [1.1, 3.2] as const,
  pendantW: [8, 28] as const,
  pendantH: [8, 32] as const,
  pendantT: [1.2, 3] as const,
  letterMm: [8, 12] as const,
  innerMm: [54, 72] as const,
  braceletWidth: [2, 14] as const,
  braceletThickness: [1.4, 4] as const,
  gapMm: [18, 36] as const,
  stoneCount: [8, 28] as const,
  hoopMm: [10, 42] as const,
  tubeMm: [1.2, 3.4] as const,
  dropMm: [8, 28] as const,
  engraving: 18,
};

export function ringInnerDiameter(size: number): number {
  return (0.458 + 0.032 * size) * 25.4;
}

export function defaultDesign(kind: PieceKind = "ring"): Design {
  return {
    kind,
    metal: "gold",
    finish: "polished",
    ring: {
      style: "solitaire",
      size: 6.5,
      bandWidth: 2.2,
      bandThickness: 1.7,
      profile: "court",
      comfortFit: true,
      stone: "diamond",
      cut: "round",
      stoneMm: 6.5,
      setting: "prong",
      prongs: 4,
      haloMm: 1.4,
      sideStoneMm: 3.2,
      engraving: "",
      font: "script",
      engravePlace: "inside",
    },
    necklace: {
      style: "pendant",
      chain: "cable",
      lengthIn: 18,
      chainMm: 1.4,
      pendant: "circle",
      pendantW: 14,
      pendantH: 14,
      pendantT: 1.6,
      stone: "pink-sapphire",
      cut: "round",
      stoneMm: 4.5,
      setting: "bezel",
      engraving: "",
      font: "script",
      hollowBack: false,
      backPlate: true,
      letterMm: 10,
    },
    bracelet: {
      style: "bangle",
      innerMm: 62,
      width: 4,
      thickness: 2.2,
      gapMm: 26,
      stoneCount: 16,
      stone: "diamond",
      stoneMm: 2.4,
      charm: "heart",
      engraving: "",
      font: "script",
    },
    earrings: {
      style: "hoop",
      diameter: 18,
      tubeMm: 1.8,
      dropMm: 14,
      stone: "pink-sapphire",
      cut: "round",
      stoneMm: 4,
      setting: "prong",
    },
  };
}

export type Template = {
  id: string;
  name: string;
  kind: PieceKind;
  blurb: string;
  design: Design;
};

function withDesign(kind: PieceKind, patch: (d: Design) => void): Design {
  const d = defaultDesign(kind);
  patch(d);
  return d;
}

export const TEMPLATES: Template[] = [
  {
    id: "ridgewood-solitaire",
    name: "Ridgewood Solitaire",
    kind: "ring",
    blurb: "A round diamond on a court band, four prongs.",
    design: withDesign("ring", (d) => {
      d.metal = "gold";
      d.ring.style = "solitaire";
      d.ring.cut = "round";
      d.ring.stoneMm = 6.5;
      d.ring.prongs = 4;
    }),
  },
  {
    id: "saddle-river-halo",
    name: "Saddle River Halo",
    kind: "ring",
    blurb: "An oval center stone circled by a fine halo.",
    design: withDesign("ring", (d) => {
      d.metal = "silver";
      d.ring.style = "halo";
      d.ring.cut = "oval";
      d.ring.stone = "pink-sapphire";
      d.ring.stoneMm = 7;
      d.ring.haloMm = 1.35;
    }),
  },
  {
    id: "hackensack-signet",
    name: "Hackensack Signet",
    kind: "ring",
    blurb: "A flat signet face, ready for initials.",
    design: withDesign("ring", (d) => {
      d.metal = "gold";
      d.ring.style = "signet";
      d.ring.bandWidth = 3.2;
      d.ring.bandThickness = 2;
      d.ring.engraving = "FF";
      d.ring.font = "serif";
      d.ring.engravePlace = "signet";
    }),
  },
  {
    id: "paramus-eternity",
    name: "Paramus Eternity",
    kind: "ring",
    blurb: "Channel-set stones around the whole band.",
    design: withDesign("ring", (d) => {
      d.metal = "gold";
      d.ring.style = "eternity";
      d.ring.bandWidth = 3.4;
      d.ring.stoneMm = 2.2;
      d.ring.stone = "diamond";
    }),
  },
  {
    id: "englewood-band",
    name: "Englewood Band",
    kind: "ring",
    blurb: "A quiet comfort-fit band with an inside engraving.",
    design: withDesign("ring", (d) => {
      d.metal = "silver";
      d.finish = "brushed";
      d.ring.style = "band";
      d.ring.profile = "court";
      d.ring.bandWidth = 4;
      d.ring.engraving = "Always";
      d.ring.font = "script";
      d.ring.engravePlace = "inside";
    }),
  },
  {
    id: "alpine-pendant",
    name: "Alpine Pendant",
    kind: "necklace",
    blurb: "A round bezel pendant on a cable chain.",
    design: withDesign("necklace", (d) => {
      d.metal = "gold";
      d.necklace.style = "pendant";
      d.necklace.pendant = "circle";
      d.necklace.stone = "pink-sapphire";
      d.necklace.stoneMm = 4.5;
    }),
  },
  {
    id: "teaneck-nameplate",
    name: "Teaneck Nameplate",
    kind: "necklace",
    blurb: "Raised script on a slim bar.",
    design: withDesign("necklace", (d) => {
      d.metal = "silver";
      d.necklace.style = "nameplate";
      d.necklace.pendant = "bar";
      d.necklace.pendantW = 26;
      d.necklace.pendantH = 9;
      d.necklace.engraving = "Florifly";
      d.necklace.font = "serif";
      d.necklace.chain = "paperclip";
      d.necklace.lengthIn = 16;
    }),
  },
  {
    id: "fort-lee-drop",
    name: "Fort Lee Drop",
    kind: "necklace",
    blurb: "A pear stone hung as a solitaire.",
    design: withDesign("necklace", (d) => {
      d.metal = "gold";
      d.necklace.style = "solitaire";
      d.necklace.cut = "pear";
      d.necklace.stone = "diamond";
      d.necklace.stoneMm = 6;
      d.necklace.chain = "box";
      d.necklace.lengthIn = 18;
    }),
  },
  {
    id: "mahwah-bangle",
    name: "Mahwah Bangle",
    kind: "bracelet",
    blurb: "A slim round bangle with an optional engraving.",
    design: withDesign("bracelet", (d) => {
      d.metal = "gold";
      d.bracelet.style = "bangle";
      d.bracelet.width = 3.2;
      d.bracelet.thickness = 2;
      d.bracelet.engraving = "Bergen";
      d.bracelet.font = "sans";
    }),
  },
  {
    id: "ramsey-cuff",
    name: "Ramsey Cuff",
    kind: "bracelet",
    blurb: "An open cuff with a hammered face.",
    design: withDesign("bracelet", (d) => {
      d.metal = "silver";
      d.finish = "hammered";
      d.bracelet.style = "cuff";
      d.bracelet.width = 8;
      d.bracelet.thickness = 1.8;
      d.bracelet.gapMm = 28;
    }),
  },
  {
    id: "glen-rock-tennis",
    name: "Glen Rock Tennis",
    kind: "bracelet",
    blurb: "A cast tennis band set with round stones.",
    design: withDesign("bracelet", (d) => {
      d.metal = "gold";
      d.bracelet.style = "tennis";
      d.bracelet.stoneCount = 18;
      d.bracelet.stoneMm = 2.6;
      d.bracelet.width = 3.4;
    }),
  },
  {
    id: "ho-ho-kus-hoops",
    name: "Ho-Ho-Kus Hoops",
    kind: "earrings",
    blurb: "Classic hoops with a fine tube.",
    design: withDesign("earrings", (d) => {
      d.metal = "gold";
      d.earrings.style = "hoop";
      d.earrings.diameter = 20;
      d.earrings.tubeMm = 1.6;
    }),
  },
  {
    id: "ridgewood-studs",
    name: "Ridgewood Studs",
    kind: "earrings",
    blurb: "Prong-set stones on a short post.",
    design: withDesign("earrings", (d) => {
      d.metal = "silver";
      d.earrings.style = "stud";
      d.earrings.stone = "diamond";
      d.earrings.cut = "round";
      d.earrings.stoneMm = 4.5;
      d.earrings.setting = "prong";
    }),
  },
  {
    id: "wyckoff-drops",
    name: "Wyckoff Drops",
    kind: "earrings",
    blurb: "A small stud with a pear drop below.",
    design: withDesign("earrings", (d) => {
      d.metal = "gold";
      d.earrings.style = "drop";
      d.earrings.cut = "pear";
      d.earrings.stone = "pink-sapphire";
      d.earrings.stoneMm = 5;
      d.earrings.dropMm = 16;
    }),
  },
];

export function templateById(id: string): Template | undefined {
  return TEMPLATES.find((t) => t.id === id);
}
