import { isCutout } from "./cutout";
import type { Design } from "./types";

export const HOLLOW_FACE_MM = 0.7;
export const HOLLOW_RIM_MM = 0.8;
export const HOLLOW_MIN_THICKNESS_MM = 1.4;
export const HOLLOW_MIN_INSET_MM = 2;

export function pendantBuildSize(design: Design): { w: number; h: number; t: number } {
  const n = design.necklace;
  return {
    w: n.style === "nameplate" ? Math.max(n.pendantW, 18) : n.pendantW,
    h: n.style === "nameplate" ? Math.min(n.pendantH, 12) : n.pendantH,
    t: n.pendantT,
  };
}

/** Why hollow back is unavailable, or null when the option may be offered. */
export function hollowBackBlockReason(design: Design): string | null {
  if (design.kind !== "necklace" || design.necklace.style === "solitaire" || isCutout(design)) {
    return "Hollow back is only for pendants with a plate.";
  }
  const { w, h, t } = pendantBuildSize(design);
  if (t < HOLLOW_MIN_THICKNESS_MM) {
    return "Hollow back needs a pendant at least 1.4 mm thick.";
  }
  // Inset by 0.8 mm on every side, then require the remaining outline to stay wider than 2 mm.
  if (Math.min(w, h) - HOLLOW_RIM_MM * 2 <= HOLLOW_MIN_INSET_MM) {
    return "Hollow back needs a wider pendant so the inset outline stays wider than 2 mm.";
  }
  return null;
}

export function hollowBackAllowed(design: Design): boolean {
  return hollowBackBlockReason(design) === null;
}
