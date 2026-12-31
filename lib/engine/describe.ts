import { CUTOUT_THICKNESS_MM, isCutout } from "./cutout";
import {
  ARMENIAN_FONTS,
  BRACELET_STYLES,
  CHAINS,
  CUTS,
  EARRING_STYLES,
  FINISHES,
  FONTS,
  METALS,
  NECKLACE_STYLES,
  PENDANTS,
  PROFILES,
  RING_STYLES,
  SETTINGS,
  STONES,
  ringInnerDiameter,
} from "./catalog";
import type { Design } from "./types";

const ALL_FONTS = [...FONTS, ...ARMENIAN_FONTS];

function label<T extends string>(list: { id: T; label: string }[], id: T): string {
  return list.find((item) => item.id === id)?.label ?? id;
}

export function designTitle(design: Design): string {
  if (design.kind === "ring") return `${label(RING_STYLES, design.ring.style)} ring`;
  if (isCutout(design)) return "Cut-out name necklace";
  if (design.kind === "necklace") return `${label(NECKLACE_STYLES, design.necklace.style)} necklace`;
  if (design.kind === "bracelet") return `${label(BRACELET_STYLES, design.bracelet.style)} bracelet`;
  return `${label(EARRING_STYLES, design.earrings.style)} earrings`;
}

export function designSpecs(design: Design): [string, string][] {
  const rows: [string, string][] = [
    ["Piece", designTitle(design)],
    ["Metal", label(METALS, design.metal)],
    ["Finish", label(FINISHES, design.finish)],
  ];
  if (design.kind === "ring") {
    const r = design.ring;
    rows.push(
      ["Style", label(RING_STYLES, r.style)],
      ["US size", String(r.size)],
      ["Inside diameter", `${ringInnerDiameter(r.size).toFixed(2)} mm`],
      ["Band width", `${r.bandWidth.toFixed(2)} mm`],
      ["Band thickness", `${r.bandThickness.toFixed(2)} mm`],
      ["Profile", label(PROFILES, r.profile)],
      ["Comfort fit", r.comfortFit ? "Yes" : "No"],
    );
    if (r.style !== "band" && r.style !== "signet") {
      rows.push(
        ["Stone", label(STONES, r.stone)],
        ["Cut", label(CUTS, r.cut)],
        ["Stone size", `${r.stoneMm.toFixed(2)} mm`],
        ["Setting", label(SETTINGS, r.setting)],
      );
      if (r.setting === "prong" && r.style !== "eternity") rows.push(["Prongs", String(r.prongs)]);
      if (r.style === "halo") rows.push(["Halo stone", `${r.haloMm.toFixed(2)} mm`]);
      if (r.style === "three-stone") rows.push(["Side stones", `${r.sideStoneMm.toFixed(2)} mm`]);
    }
    if (r.engraving) rows.push(["Engraving", `${r.engraving} (${label(ALL_FONTS, r.font)}, ${r.engravePlace})`]);
  }
  if (design.kind === "necklace") {
    const n = design.necklace;
    rows.push(
      ["Style", label(NECKLACE_STYLES, n.style)],
      ["Chain", label(CHAINS, n.chain)],
      ["Chain length", `${n.lengthIn} in`],
      ["Chain width", `${n.chainMm.toFixed(2)} mm`],
    );
    if (isCutout(design)) {
      rows.push(
        ["Back plate", "None, the letters are the piece"],
        ["Letter height", `${n.letterMm.toFixed(1)} mm`],
        ["Thickness", `${CUTOUT_THICKNESS_MM[design.metal].toFixed(1)} mm`],
      );
    } else if (n.style !== "solitaire") {
      rows.push(
        ["Pendant", label(PENDANTS, n.style === "nameplate" ? "bar" : n.pendant)],
        ["Pendant size", `${n.pendantW.toFixed(1)} × ${n.pendantH.toFixed(1)} × ${n.pendantT.toFixed(1)} mm`],
      );
    }
    if (n.style === "pendant" || n.style === "solitaire") {
      rows.push(
        ["Stone", label(STONES, n.stone)],
        ["Cut", label(CUTS, n.cut)],
        ["Stone size", `${n.stoneMm.toFixed(2)} mm`],
        ["Setting", label(SETTINGS, n.setting)],
      );
    }
    if (n.engraving) rows.push(["Lettering", `${n.engraving} (${label(ALL_FONTS, n.font)})`]);
  }
  if (design.kind === "bracelet") {
    const b = design.bracelet;
    rows.push(["Style", label(BRACELET_STYLES, b.style)]);
    if (b.style !== "charm") {
      rows.push(
        ["Inside diameter", `${b.innerMm.toFixed(1)} mm`],
        ["Width", `${b.width.toFixed(2)} mm`],
        ["Thickness", `${b.thickness.toFixed(2)} mm`],
      );
    }
    if (b.style === "cuff") rows.push(["Opening", `${b.gapMm.toFixed(1)} mm`]);
    if (b.style === "tennis") {
      rows.push(["Stones", `${b.stoneCount} × ${label(STONES, b.stone)}, ${b.stoneMm.toFixed(2)} mm`]);
    }
    if (b.style === "charm") rows.push(["Charm", label(PENDANTS, b.charm)]);
    if (b.engraving) rows.push(["Engraving", `${b.engraving} (${label(ALL_FONTS, b.font)})`]);
  }
  if (design.kind === "earrings") {
    const e = design.earrings;
    rows.push(["Style", label(EARRING_STYLES, e.style)]);
    if (e.style === "hoop" || e.style === "huggie") {
      rows.push(["Diameter", `${e.diameter.toFixed(1)} mm`], ["Tube", `${e.tubeMm.toFixed(2)} mm`]);
    }
    if (e.style === "drop") rows.push(["Drop length", `${e.dropMm.toFixed(1)} mm`]);
    if (e.style !== "hoop") {
      rows.push(
        ["Stone", label(STONES, e.stone)],
        ["Cut", label(CUTS, e.cut)],
        ["Stone size", `${e.stoneMm.toFixed(2)} mm`],
        ["Setting", label(SETTINGS, e.setting)],
      );
    }
  }
  return rows;
}
