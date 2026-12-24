"use client";

import { JewelryViewer } from "./JewelryViewer";
import { TEMPLATES } from "@/lib/engine/catalog";

const hero = TEMPLATES[0].design;

export function HeroStage() {
  return (
    <div className="stage">
      <JewelryViewer design={hero} />
    </div>
  );
}
