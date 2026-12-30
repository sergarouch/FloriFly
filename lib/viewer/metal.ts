import type { Design } from "@/lib/engine/types";

export function metalLook(design: Design) {
  const gold = design.metal === "gold";
  const roughness = design.finish === "polished" ? 0.07 : design.finish === "brushed" ? 0.28 : 0.4;
  return {
    color: gold ? "#c4923c" : "#b0aea8",
    roughness,
  };
}
