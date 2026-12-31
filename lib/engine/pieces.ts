import { ringInnerDiameter } from "./catalog";
import {
  ccw,
  circlePoly,
  extrudePoly,
  heartPoly,
  ovalPoly,
  revolveProfile,
  roundedRect,
  teardropPoly,
  unionAll,
  type Kernel,
  type Scope,
} from "./kernel";
import { HOLLOW_FACE_MM, HOLLOW_MIN_INSET_MM, HOLLOW_RIM_MM, hollowBackAllowed } from "./hollow";
import { buildCutoutName, isCutout } from "./cutout";
import { isArmenianFont, textSection, textWidth } from "./text";
import type { BuildNote, BuiltPiece, Design, GemInstance, PendantShape, StoneCut } from "./types";
import type { Manifold, SimplePolygon } from "manifold-3d";

const SEG = 72;

function cutScale(cut: StoneCut): [number, number] {
  switch (cut) {
    case "oval":
      return [1, 1.35];
    case "pear":
      return [1, 1.45];
    case "marquise":
      return [1, 1.8];
    case "emerald":
      return [1, 1.3];
    case "cushion":
      return [1.05, 1.05];
    case "princess":
      return [1, 1];
    default:
      return [1, 1];
  }
}

function bandProfile(
  innerR: number,
  width: number,
  thickness: number,
  profile: Design["ring"]["profile"],
  comfort: boolean,
): SimplePolygon {
  const hw = width / 2;
  const outer = innerR + thickness;
  const edge = comfort ? innerR + Math.min(0.22, thickness * 0.16) : innerR;
  const corner = profile === "flat" ? 0.08 : Math.min(0.42, hw * 0.32, thickness * 0.32);
  const pts: SimplePolygon = [
    [edge, -hw],
    [innerR, -hw * 0.45],
    [innerR, hw * 0.45],
    [edge, hw],
    [outer - corner, hw],
  ];
  if (profile === "knife") {
    pts.push([outer + thickness * 0.12, 0]);
  } else {
    const dome = profile === "dome" ? thickness * 0.16 : profile === "court" ? thickness * 0.05 : 0;
    pts.push([outer + dome, hw * 0.28]);
    pts.push([outer + dome, -hw * 0.28]);
  }
  pts.push([outer - corner, -hw]);
  return pts;
}

function makeBand(kernel: Kernel, scope: Scope, design: Design): Manifold {
  const innerR = ringInnerDiameter(design.ring.size) / 2;
  const profile = bandProfile(innerR, design.ring.bandWidth, design.ring.bandThickness, design.ring.profile, design.ring.comfortFit);
  return revolveProfile(kernel, scope, profile, SEG);
}

function prongHead(
  kernel: Kernel,
  scope: Scope,
  stoneMm: number,
  cut: StoneCut,
  prongs: number,
  zBase: number,
): { solid: Manifold; gemZ: number; gem: { mm: number; cut: StoneCut } } {
  const [sx, sy] = cutScale(cut);
  const rx = (stoneMm / 2) * sx;
  const ry = (stoneMm / 2) * sy;
  const seatR = Math.max(rx, ry) + 0.55;
  const gallery = scope.keep(
    kernel.Manifold.cylinder(1.3, seatR, seatR * 0.82, 32, false).translate([0, 0, zBase]),
  );
  const parts: Manifold[] = [gallery];
  const prongH = Math.max(1.8, stoneMm * 0.42);
  const prongR = Math.max(0.45, stoneMm * 0.075);
  for (let i = 0; i < prongs; i++) {
    const a = (i / prongs) * Math.PI * 2 + Math.PI / prongs;
    const px = Math.cos(a) * Math.min(rx * 0.78, seatR * 0.72);
    const py = Math.sin(a) * Math.min(ry * 0.78, seatR * 0.72);
    const prong = scope.keep(
      kernel.Manifold.cylinder(prongH, prongR, prongR * 0.75, 12, false).translate([px, py, zBase + 0.55]),
    );
    parts.push(prong);
  }
  const solid = unionAll(kernel, scope, parts);
  return { solid, gemZ: zBase + 1.15, gem: { mm: stoneMm, cut } };
}

function settingOutline(cut: StoneCut, w: number, h: number): SimplePolygon {
  if (cut === "pear") return teardropPoly(w, h, 40);
  if (cut === "marquise") {
    const pts: SimplePolygon = [];
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const pinch = 0.42 + 0.58 * Math.abs(Math.sin(a));
      pts.push([Math.cos(a) * (w / 2) * pinch, Math.sin(a) * (h / 2)]);
    }
    return pts;
  }
  return ovalPoly(w, h, 40);
}

function bezelHead(kernel: Kernel, scope: Scope, stoneMm: number, cut: StoneCut, zBase: number): { solid: Manifold; gemZ: number } {
  const [sx, sy] = cutScale(cut);
  const rx = (stoneMm / 2) * sx + 0.55;
  const ry = (stoneMm / 2) * sy + 0.55;
  const wall = 0.7;
  const outer = scope.keep(new kernel.CrossSection([ccw(settingOutline(cut, rx * 2, ry * 2))]));
  const inner = scope.keep(new kernel.CrossSection([ccw(settingOutline(cut, (rx - wall) * 2, (ry - wall) * 2))]));
  const ring = scope.keep(outer.subtract(inner));
  const bezel = scope.keep(kernel.Manifold.extrude(ring, 1.5, 0, 0, 1, false).translate([0, 0, zBase]));
  const floor = scope.keep(
    kernel.Manifold.extrude(inner, 0.6, 0, 0, 1, false).translate([0, 0, zBase]),
  );
  return { solid: unionAll(kernel, scope, [bezel, floor]), gemZ: zBase + 0.85 };
}

function placeHead(scope: Scope, head: Manifold, outerR: number): Manifold {
  // Ring stands in XY, finger axis Z. Top of the ring is +Y.
  return scope.keep(head.rotate([-90, 0, 0]).translate([0, outerR - 0.85, 0]));
}

function engraveInside(kernel: Kernel, scope: Scope, band: Manifold, design: Design, notes: BuildNote[]): Manifold {
  const text = design.ring.engraving;
  if (!text) return band;
  const innerR = ringInnerDiameter(design.ring.size) / 2;
  const cap = Math.min(1.5, design.ring.bandWidth * 0.42);
  const width = textWidth(text, design.ring.font, cap);
  const maxW = innerR * 1.6;
  if (width > maxW) {
    notes.push({ level: "warn", text: "The inside engraving is long for this ring size. Shorten it so the letters stay readable." });
  }
  const section = textSection(kernel, scope, text, design.ring.font, cap, notes);
  if (!section) return band;
  const depth = 0.35;
  const flat = scope.keep(kernel.Manifold.extrude(section, depth + 0.15, 0, 0, 1, true));
  const cutter = scope.keep(
    flat.warp((vert) => {
      const [x, y, z] = vert;
      const radial = innerR + 0.12 - (z + depth / 2);
      const ang = x / innerR;
      vert[0] = Math.sin(ang) * radial;
      vert[1] = y;
      vert[2] = Math.cos(ang) * radial;
    }),
  );
  // Place the engraving on the lower inside, opposite a top setting.
  const placed = scope.keep(cutter.rotate([0, 180, 0]));
  return scope.keep(band.subtract(placed));
}

function signetHead(kernel: Kernel, scope: Scope, design: Design, outerR: number, notes: BuildNote[]): { solid: Manifold } {
  const faceW = Math.max(9, design.ring.bandWidth * 3.2);
  const faceH = Math.max(8, design.ring.bandWidth * 2.6);
  const plate = extrudePoly(kernel, scope, roundedRect(faceW, faceH, 1.6), 1.8, true);
  let solid = scope.keep(plate.rotate([-90, 0, 0]).translate([0, outerR + 0.4, 0]));
  if (design.ring.engraving) {
    const cap = Math.min(3.2, faceH * 0.38);
    if (textWidth(design.ring.engraving, design.ring.font, cap) > faceW - 2) {
      notes.push({ level: "warn", text: "The signet letters are wide for this face. Use fewer characters or a smaller style." });
    }
    const section = textSection(kernel, scope, design.ring.engraving, design.ring.font, cap, notes);
    if (section) {
      const letters = scope.keep(kernel.Manifold.extrude(section, 0.55, 0, 0, 1, false));
      const placed = scope.keep(
        letters.scale([-1, 1, 1]).rotate([-90, 0, 0]).translate([0, outerR + 1.28, 0]),
      );
      solid = scope.keep(solid.add(placed));
    }
  }
  return { solid };
}

function eternityStones(design: Design, outerR: number): GemInstance[] {
  const gems: GemInstance[] = [];
  const mm = Math.min(design.ring.stoneMm, design.ring.bandWidth - 0.7);
  const count = Math.max(8, Math.floor((Math.PI * 2 * outerR) / (mm + 0.45)));
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    gems.push({
      cut: "round",
      kind: design.ring.stone,
      mm,
      position: [Math.sin(a) * (outerR + 0.15), Math.cos(a) * (outerR + 0.15), 0],
      rotation: [0, 0, -a],
    });
  }
  return gems;
}

function channelCuts(kernel: Kernel, scope: Scope, band: Manifold, design: Design, outerR: number): Manifold {
  const mm = Math.min(design.ring.stoneMm, design.ring.bandWidth - 0.7);
  const count = Math.max(8, Math.floor((Math.PI * 2 * outerR) / (mm + 0.45)));
  const cutters: Manifold[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const seat = scope.keep(
      kernel.Manifold.cylinder(0.7, mm * 0.42, mm * 0.38, 16, true)
        .rotate([90, 0, 0])
        .rotate([0, 0, (-a * 180) / Math.PI])
        .translate([Math.sin(a) * (outerR - 0.15), Math.cos(a) * (outerR - 0.15), 0]),
    );
    cutters.push(seat);
  }
  return scope.keep(band.subtract(unionAll(kernel, scope, cutters)));
}

export function buildRing(kernel: Kernel, scope: Scope, design: Design, notes: BuildNote[]): { solid: Manifold; gems: GemInstance[] } {
  const innerR = ringInnerDiameter(design.ring.size) / 2;
  const outerR = innerR + design.ring.bandThickness;
  let band = makeBand(kernel, scope, design);
  const gems: GemInstance[] = [];
  const style = design.ring.style;

  if (design.ring.engraving && (style === "band" || design.ring.engravePlace === "inside") && style !== "signet") {
    band = engraveInside(kernel, scope, band, design, notes);
  }

  if (style === "band") {
    return { solid: band, gems };
  }

  if (style === "signet") {
    const head = signetHead(kernel, scope, design, outerR, notes);
    return { solid: scope.keep(band.add(head.solid)), gems };
  }

  if (style === "eternity") {
    band = channelCuts(kernel, scope, band, design, outerR);
    return { solid: band, gems: eternityStones(design, outerR) };
  }

  const headInfo =
    design.ring.setting === "bezel"
      ? bezelHead(kernel, scope, design.ring.stoneMm, design.ring.cut, 0)
      : prongHead(kernel, scope, design.ring.stoneMm, design.ring.cut, design.ring.prongs, 0);
  const head = placeHead(scope, headInfo.solid, outerR);
  let solid = scope.keep(band.add(head));
  gems.push({
    cut: design.ring.stone === "pearl" ? "pearl" : design.ring.cut,
    kind: design.ring.stone,
    mm: design.ring.stoneMm,
    position: [0, outerR - 0.85 + headInfo.gemZ, 0],
    rotation: [-Math.PI / 2, 0, 0],
  });

  if (style === "halo" || style === "three-stone") {
    const sideMm = style === "halo" ? design.ring.haloMm : design.ring.sideStoneMm;
    const count = style === "halo" ? Math.max(10, Math.round((design.ring.stoneMm * Math.PI) / (sideMm + 0.25))) : 2;
    const radius = style === "halo" ? design.ring.stoneMm * 0.62 + sideMm * 0.35 : design.ring.stoneMm * 0.72;
    for (let i = 0; i < count; i++) {
      const a = style === "halo" ? (i / count) * Math.PI * 2 : i === 0 ? Math.PI : 0;
      const x = Math.cos(a) * radius;
      const z = Math.sin(a) * radius * (style === "three-stone" ? 0 : 1);
      const bead = scope.keep(
        kernel.Manifold.sphere(Math.max(0.55, sideMm * 0.38), 12).translate([
          style === "three-stone" ? (i === 0 ? -radius : radius) : x,
          outerR + 0.55,
          style === "three-stone" ? 0 : z,
        ]),
      );
      solid = scope.keep(solid.add(bead));
      gems.push({
        cut: "round",
        kind: design.ring.stone,
        mm: sideMm,
        position: [
          style === "three-stone" ? (i === 0 ? -radius : radius) : x,
          outerR + 0.95,
          style === "three-stone" ? 0 : z,
        ],
        rotation: [-Math.PI / 2, 0, 0],
      });
    }
  }

  if (design.ring.bandThickness < 1.3) {
    notes.push({ level: "warn", text: "A band thinner than 1.3 mm can feel fragile in daily wear." });
  }
  return { solid, gems };
}

function pendantOutline(shape: PendantShape, w: number, h: number): SimplePolygon {
  if (shape === "heart") return heartPoly(w, h);
  if (shape === "teardrop") return teardropPoly(w, h);
  if (shape === "oval") return ovalPoly(w, h);
  if (shape === "bar" || shape === "initial") return roundedRect(w, h, Math.min(w, h) * 0.22);
  return circlePoly(Math.min(w, h) / 2, 48);
}

function bail(kernel: Kernel, scope: Scope, y: number, thickness: number): Manifold {
  const loop = revolveProfile(
    kernel,
    scope,
    [
      [1.05, -0.5],
      [1.75, -0.5],
      [1.75, 0.5],
      [1.05, 0.5],
    ],
    28,
  );
  // Sink the loop into the pendant so the bail and plate cast as one piece.
  return scope.keep(loop.rotate([90, 0, 0]).translate([0, y - 0.85, 0]));
}

function hollowPocket(
  kernel: Kernel,
  scope: Scope,
  shape: PendantShape,
  w: number,
  h: number,
  t: number,
): Manifold | null {
  const outline = scope.keep(new kernel.CrossSection([ccw(pendantOutline(shape, w, h))]));
  const inset = scope.keep(outline.offset(-HOLLOW_RIM_MM, "Round"));
  if (inset.isEmpty()) return null;
  const box = inset.bounds();
  const span = Math.min(box.max[0] - box.min[0], box.max[1] - box.min[1]);
  if (span <= HOLLOW_MIN_INSET_MM) return null;

  const depth = t - HOLLOW_FACE_MM;
  if (depth <= 0.05) return null;
  // Back is -Z. Cut from just behind the back face up to the 0.7 mm front wall.
  let pocket = scope.keep(kernel.Manifold.extrude(inset, depth + 0.04, 0, 0, 1, false));
  pocket = scope.keep(pocket.translate([0, 0, -t / 2 - 0.02]));

  // Keep the bail join solid. The loop sinks into the top of the plate.
  const bailKeep = scope.keep(kernel.Manifold.cube([4.8, 4.4, depth + 0.3], true));
  const bailAt = scope.keep(bailKeep.translate([0, h / 2 - 1.15, -t / 2 + depth / 2]));
  return scope.keep(pocket.subtract(bailAt));
}

export function buildPendantSolid(
  kernel: Kernel,
  scope: Scope,
  shape: PendantShape,
  w: number,
  h: number,
  t: number,
  engraving: string,
  font: Design["necklace"]["font"],
  notes: BuildNote[],
  hollowBack = false,
): Manifold {
  const plate = extrudePoly(kernel, scope, pendantOutline(shape, w, h), t, true);
  const loop = bail(kernel, scope, h / 2 + 1.1, t);
  let solid = scope.keep(plate.add(loop));
  if (engraving) {
    const roomy = Math.min(h * 0.42, shape === "bar" ? h * 0.55 : 4.2);
    // Armenian letters run wide, so they shrink to the plate, down to a readable 2.2 mm.
    const fit = isArmenianFont(font) ? Math.min(1, (w - 2.3) / textWidth(engraving, font, roomy)) : 1;
    const cap = Math.max(roomy * fit, Math.min(roomy, 2.2));
    if (textWidth(engraving, font, cap) > w - 2.2) {
      notes.push({ level: "warn", text: "The lettering is wide for this pendant. Shorten the text or enlarge the pendant." });
    }
    const section = textSection(kernel, scope, engraving, font, cap, notes);
    if (section) {
      const letters = scope.keep(
        kernel.Manifold.extrude(section, 1.05, 0, 0, 1, false).translate([0, 0, t / 2 - 0.04]),
      );
      solid = scope.keep(solid.add(letters));
    }
  }
  if (hollowBack) {
    const pocket = hollowPocket(kernel, scope, shape, w, h, t);
    if (pocket) solid = scope.keep(solid.subtract(pocket));
    else notes.push({ level: "warn", text: "Hollow back was turned off because the inset outline is too narrow." });
  }
  return solid;
}

export function buildNecklace(
  kernel: Kernel,
  scope: Scope,
  design: Design,
  notes: BuildNote[],
): { solid: Manifold; gems: GemInstance[]; anchors?: BuiltPiece["chainAnchors"] } {
  const n = design.necklace;
  const gems: GemInstance[] = [];
  if (isCutout(design)) {
    notes.push({ level: "info", text: "The chain is specified for assembly. The print file is the name with a ring at each end." });
    const name = buildCutoutName(kernel, scope, design, notes);
    return { solid: name.solid, gems, anchors: name.anchors };
  }
  notes.push({
    level: "info",
    text: "The chain is specified for assembly. The print file is the pendant, bail, and setting.",
  });

  if (n.style === "solitaire") {
    const head =
      n.setting === "bezel"
        ? bezelHead(kernel, scope, n.stoneMm, n.cut, 0)
        : prongHead(kernel, scope, n.stoneMm, n.cut, 4, 0);
    const loop = bail(kernel, scope, n.stoneMm * 0.7 + 1.4, 1.4);
    const solid = scope.keep(head.solid.add(loop));
    gems.push({
      cut: n.stone === "pearl" ? "pearl" : n.cut,
      kind: n.stone,
      mm: n.stoneMm,
      position: [0, 0, head.gemZ],
      rotation: [0, 0, 0],
    });
    return { solid, gems };
  }

  const shape = n.style === "nameplate" ? "bar" : n.style === "charm" ? n.pendant : n.pendant;
  const w = n.style === "nameplate" ? Math.max(n.pendantW, 18) : n.pendantW;
  const h = n.style === "nameplate" ? Math.min(n.pendantH, 12) : n.pendantH;
  const hollow = n.hollowBack && hollowBackAllowed(design);
  let solid = buildPendantSolid(kernel, scope, shape, w, h, n.pendantT, n.engraving, n.font, notes, hollow);

  if (n.style === "pendant" && n.stoneMm > 0) {
    const head =
      n.setting === "bezel"
        ? bezelHead(kernel, scope, Math.min(n.stoneMm, Math.min(w, h) - 3), n.cut, n.pendantT / 2 - 0.2)
        : prongHead(kernel, scope, Math.min(n.stoneMm, Math.min(w, h) - 3), n.cut, 4, n.pendantT / 2 - 0.3);
    solid = scope.keep(solid.add(head.solid));
    gems.push({
      cut: n.stone === "pearl" ? "pearl" : n.cut,
      kind: n.stone,
      mm: Math.min(n.stoneMm, Math.min(w, h) - 3),
      position: [0, 0, head.gemZ],
      rotation: [0, 0, 0],
    });
  }
  return { solid, gems };
}

function hoopSolid(kernel: Kernel, scope: Scope, diameter: number, tube: number, arcDeg = 300): Manifold {
  const r = diameter / 2;
  const tr = tube / 2;
  const profile: SimplePolygon = [];
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    profile.push([r + Math.cos(a) * tr, Math.sin(a) * tr]);
  }
  const section = scope.keep(new kernel.CrossSection([ccw(profile)]));
  const arc = scope.keep(kernel.Manifold.revolve(section, 48, arcDeg));
  return arc;
}

export function buildBracelet(kernel: Kernel, scope: Scope, design: Design, notes: BuildNote[]): { solid: Manifold; gems: GemInstance[] } {
  const b = design.bracelet;
  const gems: GemInstance[] = [];
  const innerR = b.innerMm / 2;
  const outerR = innerR + b.thickness;

  if (b.style === "charm") {
    notes.push({
      level: "info",
      text: "The chain is specified for assembly. The print file is the charm and its bail.",
    });
    const solid = buildPendantSolid(kernel, scope, b.charm, 12, 12, 1.6, b.engraving, b.font, notes);
    return { solid, gems };
  }

  const profile = bandProfile(innerR, b.width, b.thickness, "court", false);
  let solid: Manifold;
  if (b.style === "cuff") {
    const section = scope.keep(new kernel.CrossSection([ccw(profile)]));
    const sweep = Math.max(220, 360 - (b.gapMm / (Math.PI * b.innerMm)) * 360);
    solid = scope.keep(kernel.Manifold.revolve(section, SEG, sweep));
  } else {
    solid = revolveProfile(kernel, scope, profile, SEG);
  }

  if (b.style === "tennis") {
    const mm = b.stoneMm;
    const count = b.stoneCount;
    const cutters: Manifold[] = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      cutters.push(
        scope.keep(
          kernel.Manifold.cylinder(0.65, mm * 0.4, mm * 0.36, 14, true)
            .rotate([90, 0, 0])
            .rotate([0, 0, (-a * 180) / Math.PI])
            .translate([Math.sin(a) * (outerR - 0.1), Math.cos(a) * (outerR - 0.1), 0]),
        ),
      );
      gems.push({
        cut: "round",
        kind: b.stone,
        mm,
        position: [Math.sin(a) * (outerR + 0.55), Math.cos(a) * (outerR + 0.55), 0],
        rotation: [0, 0, -a],
      });
    }
    solid = scope.keep(solid.subtract(unionAll(kernel, scope, cutters)));
  }

  if (b.engraving && b.style !== "tennis") {
    const cap = Math.min(2.2, b.width * 0.45);
    const section = textSection(kernel, scope, b.engraving, b.font, cap, notes);
    if (section) {
      const flat = scope.keep(kernel.Manifold.extrude(section, 0.4, 0, 0, 1, true));
      const cutter = scope.keep(
        flat.warp((vert) => {
          const [x, y, z] = vert;
          const radial = outerR - 0.05 + (z + 0.1);
          const ang = x / outerR;
          vert[0] = Math.sin(ang) * radial;
          vert[1] = y;
          vert[2] = Math.cos(ang) * radial;
        }),
      );
      solid = scope.keep(solid.subtract(cutter));
    }
  }
  return { solid, gems };
}

function oneEarring(kernel: Kernel, scope: Scope, design: Design, notes: BuildNote[]): { solid: Manifold; gems: GemInstance[] } {
  const e = design.earrings;
  const gems: GemInstance[] = [];
  if (e.style === "hoop" || e.style === "huggie") {
    const diameter = e.style === "huggie" ? Math.min(e.diameter, 14) : e.diameter;
    const solid = hoopSolid(kernel, scope, diameter, e.tubeMm, e.style === "huggie" ? 280 : 310);
    if (e.style === "huggie") {
      const head = prongHead(kernel, scope, Math.min(e.stoneMm, 3.2), "round", 4, 0);
      const placed = scope.keep(head.solid.translate([0, -diameter / 2, 0]));
      gems.push({
        cut: "round",
        kind: e.stone,
        mm: Math.min(e.stoneMm, 3.2),
        position: [0, -diameter / 2 - 1.2, 0],
        rotation: [Math.PI, 0, 0],
      });
      return { solid: scope.keep(solid.add(placed)), gems };
    }
    return { solid, gems };
  }

  const post = scope.keep(kernel.Manifold.cylinder(9, 0.5, 0.5, 12, false).translate([0, 0, -8.3]));
  notes.push({
    level: "info",
    text: "Earring posts are included in the model. Very fine posts are often fitted after casting.",
  });
  const head =
    e.setting === "bezel"
      ? bezelHead(kernel, scope, e.stoneMm, e.cut, 0)
      : prongHead(kernel, scope, e.stoneMm, e.cut, 4, 0);
  let solid = scope.keep(head.solid.add(post));
  gems.push({
    cut: e.stone === "pearl" ? "pearl" : e.cut,
    kind: e.stone,
    mm: e.stoneMm,
    position: [0, 0, head.gemZ],
    rotation: [0, 0, 0],
  });

  if (e.style === "drop") {
    const link = scope.keep(
      kernel.Manifold.cylinder(e.dropMm + 1.2, 0.55, 0.55, 12, false)
        .rotate([90, 0, 0])
        .translate([0, 0.6, 0.45]),
    );
    const dropHead =
      e.setting === "bezel"
        ? bezelHead(kernel, scope, e.stoneMm * 0.9, e.cut, 0)
        : prongHead(kernel, scope, e.stoneMm * 0.9, e.cut, 4, 0);
    const drop = scope.keep(dropHead.solid.translate([0, -e.dropMm, 0]));
    solid = scope.keep(unionAll(kernel, scope, [solid, link, drop]));
    gems.push({
      cut: e.stone === "pearl" ? "pearl" : e.cut,
      kind: e.stone,
      mm: e.stoneMm * 0.9,
      position: [0, -e.dropMm, dropHead.gemZ],
      rotation: [0, 0, 0],
    });
  }
  return { solid, gems };
}

export function buildEarrings(kernel: Kernel, scope: Scope, design: Design, notes: BuildNote[]): { solid: Manifold; gems: GemInstance[] } {
  const left = oneEarring(kernel, scope, design, notes);
  const span = design.earrings.style === "hoop" || design.earrings.style === "huggie" ? design.earrings.diameter + 6 : design.earrings.stoneMm + 10;
  const rightSolid = scope.keep(left.solid.mirror([1, 0, 0]).translate([span, 0, 0]));
  const leftSolid = scope.keep(left.solid.translate([-span / 2, 0, 0]));
  const solid = scope.keep(leftSolid.add(scope.keep(rightSolid.translate([-span / 2, 0, 0]))));
  const gems = left.gems.flatMap((g) => [
    { ...g, position: [g.position[0] - span / 2, g.position[1], g.position[2]] as [number, number, number] },
    {
      ...g,
      position: [-g.position[0] + span / 2, g.position[1], g.position[2]] as [number, number, number],
    },
  ]);
  return { solid, gems };
}
