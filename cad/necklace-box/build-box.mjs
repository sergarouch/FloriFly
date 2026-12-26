import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Module from "manifold-3d";

const here = path.dirname(fileURLToPath(import.meta.url));
const printDir = path.join(here, "print");

export const BOX = {
  outer: 124,
  corner: 8,
  baseHeight: 24,
  wall: 3.2,
  floor: 3,
  lidPlate: 3.2,
  skirtHeight: 8,
  clearance: 0.35,
  insertHeight: 8,
  insertClearance: 0.35,
  logoEmboss: 1.2,
  pendantWell: [42, 50, 3.6],
  pendantFloor: 2.2,
  chainWellDepth: 5.2,
  chainWellInset: 7.5,
  snapProud: 0.85,
};

function roundedRect(width, height, radius, segments = 10) {
  const hw = width / 2;
  const hh = height / 2;
  const rr = Math.min(radius, hw - 0.05, hh - 0.05);
  const points = [];
  const corners = [
    [hw - rr, hh - rr, 0],
    [-hw + rr, hh - rr, Math.PI / 2],
    [-hw + rr, -hh + rr, Math.PI],
    [hw - rr, -hh + rr, (Math.PI * 3) / 2],
  ];
  for (const [cx, cy, start] of corners) {
    for (let i = 0; i <= segments; i++) {
      const angle = start + (i / segments) * (Math.PI / 2);
      points.push([cx + Math.cos(angle) * rr, cy + Math.sin(angle) * rr]);
    }
  }
  return points;
}

function extrude(kernel, polygon, height) {
  const section = new kernel.CrossSection([polygon]);
  const solid = kernel.Manifold.extrude(section, height);
  section.delete();
  return solid;
}

function meshToStl(mesh, name) {
  const positions = mesh.vertProperties;
  const stride = mesh.numProp;
  const indices = mesh.triVerts;
  const triCount = indices.length / 3;
  const buffer = new ArrayBuffer(84 + triCount * 50);
  const view = new DataView(buffer);
  const header = `Florifly ${name}`.slice(0, 80);
  for (let i = 0; i < 80; i++) view.setUint8(i, i < header.length ? header.charCodeAt(i) : 0);
  view.setUint32(80, triCount, true);
  let offset = 84;
  for (let t = 0; t < triCount; t++) {
    const ia = indices[t * 3] * stride;
    const ib = indices[t * 3 + 1] * stride;
    const ic = indices[t * 3 + 2] * stride;
    const ax = positions[ia];
    const ay = positions[ia + 1];
    const az = positions[ia + 2];
    const bx = positions[ib];
    const by = positions[ib + 1];
    const bz = positions[ib + 2];
    const cx = positions[ic];
    const cy = positions[ic + 1];
    const cz = positions[ic + 2];
    const ux = bx - ax;
    const uy = by - ay;
    const uz = bz - az;
    const vx = cx - ax;
    const vy = cy - ay;
    const vz = cz - az;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const length = Math.hypot(nx, ny, nz) || 1;
    view.setFloat32(offset, nx / length, true);
    view.setFloat32(offset + 4, ny / length, true);
    view.setFloat32(offset + 8, nz / length, true);
    view.setFloat32(offset + 12, ax, true);
    view.setFloat32(offset + 16, ay, true);
    view.setFloat32(offset + 20, az, true);
    view.setFloat32(offset + 24, bx, true);
    view.setFloat32(offset + 28, by, true);
    view.setFloat32(offset + 32, bz, true);
    view.setFloat32(offset + 36, cx, true);
    view.setFloat32(offset + 40, cy, true);
    view.setFloat32(offset + 44, cz, true);
    view.setUint16(offset + 48, 0, true);
    offset += 50;
  }
  return new Uint8Array(buffer);
}

function boundsOf(solid) {
  const box = solid.boundingBox();
  return {
    min: box.min,
    max: box.max,
    size: [box.max[0] - box.min[0], box.max[1] - box.min[1], box.max[2] - box.min[2]],
  };
}

export async function buildNecklaceBox() {
  const kernel = await Module();
  kernel.setup();
  const logo = JSON.parse(await readFile(path.join(here, "logo-contours.json"), "utf8"));

  const inner = BOX.outer - BOX.wall * 2;
  const cavityRadius = Math.max(1.2, BOX.corner - BOX.wall);
  const baseOuter = extrude(kernel, roundedRect(BOX.outer, BOX.outer, BOX.corner), BOX.baseHeight);
  const baseCavity = extrude(kernel, roundedRect(inner, inner, cavityRadius), BOX.baseHeight).translate([
    0,
    0,
    BOX.floor,
  ]);
  let base = baseOuter.subtract(baseCavity);

  const notch = kernel.Manifold.cube([22, 10, 6], true).translate([0, -BOX.outer / 2 + 1.5, BOX.baseHeight - 1.2]);
  base = base.subtract(notch);

  const grooveDepth = BOX.snapProud + 0.2;
  const groove = kernel.Manifold.cube([grooveDepth + 0.4, 10, 1.7], true);
  const grooveZ = BOX.baseHeight - BOX.skirtHeight + 2.2;
  base = base.subtract(groove.translate([inner / 2 + 0.1, 0, grooveZ]));
  base = base.subtract(groove.translate([-inner / 2 - 0.1, 0, grooveZ]));

  const lidPlate = extrude(kernel, roundedRect(BOX.outer, BOX.outer, BOX.corner), BOX.lidPlate);
  const skirtOuter = inner - BOX.clearance * 2;
  const skirtWall = 2.2;
  const skirtRadius = Math.max(1, cavityRadius - BOX.clearance);
  const skirtShell = extrude(
    kernel,
    roundedRect(skirtOuter, skirtOuter, skirtRadius),
    BOX.skirtHeight,
  );
  const skirtHole = extrude(
    kernel,
    roundedRect(skirtOuter - skirtWall * 2, skirtOuter - skirtWall * 2, Math.max(0.8, skirtRadius - skirtWall)),
    BOX.skirtHeight + 0.2,
  ).translate([0, 0, -0.1]);
  const skirt = skirtShell.subtract(skirtHole).translate([0, 0, -BOX.skirtHeight]);
  let lid = lidPlate.add(skirt);

  const bead = kernel.Manifold.cube([BOX.snapProud, 8.4, 1.3], true);
  const beadZ = -BOX.skirtHeight + 2.2;
  lid = lid.add(bead.translate([skirtOuter / 2 + BOX.snapProud / 2 - 0.05, 0, beadZ]));
  lid = lid.add(bead.translate([-skirtOuter / 2 - BOX.snapProud / 2 + 0.05, 0, beadZ]));

  const logoSection = kernel.CrossSection.nonZero(logo.polygons);
  const logoSolid = kernel.Manifold.extrude(logoSection, BOX.logoEmboss + 0.2).translate([
    0,
    1.5,
    BOX.lidPlate - 0.2,
  ]);
  lid = lid.add(logoSolid);

  const insertSize = inner - BOX.insertClearance * 2;
  let insert = extrude(
    kernel,
    roundedRect(insertSize, insertSize, Math.max(1, cavityRadius - BOX.insertClearance)),
    BOX.insertHeight,
  );
  const chainWell = insertSize - BOX.chainWellInset * 2;
  const chainCut = extrude(
    kernel,
    roundedRect(chainWell, chainWell, 16),
    BOX.chainWellDepth + 0.2,
  ).translate([0, 0, BOX.insertHeight - BOX.chainWellDepth]);
  insert = insert.subtract(chainCut);

  const [wellW, wellH, wellD] = BOX.pendantWell;
  const pendantCut = extrude(kernel, roundedRect(wellW, wellH, 6), wellD + 0.4).translate([
    0,
    -6,
    BOX.pendantFloor,
  ]);
  insert = insert.subtract(pendantCut);

  const scoop = kernel.Manifold.cube([16, 8, 5], true);
  insert = insert.subtract(scoop.translate([insertSize / 2 - 2, 0, BOX.insertHeight - 1.2]));
  insert = insert.subtract(scoop.translate([-insertSize / 2 + 2, 0, BOX.insertHeight - 1.2]));

  const parts = {
    base,
    lid,
    insert,
  };

  const report = {};
  for (const [name, solid] of Object.entries(parts)) {
    const status = solid.status();
    if (status !== "NoError") {
      throw new Error(`${name} failed: ${status}`);
    }
    report[name] = {
      volumeMm3: Number(solid.volume().toFixed(1)),
      bounds: boundsOf(solid),
      triangles: solid.numTri(),
    };
  }

  return { kernel, parts, report, logo };
}

export async function writeNecklaceBox() {
  await mkdir(printDir, { recursive: true });
  const built = await buildNecklaceBox();
  const files = {};
  for (const [name, solid] of Object.entries(built.parts)) {
    const mesh = solid.getMesh();
    const stl = meshToStl(mesh, `necklace box ${name}`);
    const file = path.join(printDir, `florifly-necklace-box-${name}.stl`);
    await writeFile(file, stl);
    files[name] = file;
  }
  const fit = checkFit(built);
  await writeFile(
    path.join(here, "dimensions.json"),
    JSON.stringify({ box: BOX, report: built.report, fit }, null, 2),
  );
  return { files, report: built.report, fit };
}

function checkFit(built) {
  const inner = BOX.outer - BOX.wall * 2;
  const insertSize = inner - BOX.insertClearance * 2;
  const skirtOuter = inner - BOX.clearance * 2;
  const cavityDepth = BOX.baseHeight - BOX.floor;
  const headroom = cavityDepth - BOX.insertHeight;
  const necklace = {
    pendantMm: [28, 32, 3],
    bailMm: 8,
    chainLengthMm: 24 * 25.4,
    chainWidthMm: 3.2,
  };
  const well = BOX.pendantWell;
  const problems = [];
  if (insertSize >= inner) problems.push("insert is wider than the base cavity");
  if (skirtOuter >= inner) problems.push("lid skirt is wider than the base cavity");
  if (well[0] < necklace.pendantMm[0] + 8) problems.push("pendant well is too narrow");
  if (well[1] < necklace.pendantMm[1] + necklace.bailMm) problems.push("pendant well is too short for the pendant and bail");
  if (well[2] < necklace.pendantMm[2]) problems.push("pendant well is too shallow");
  if (BOX.pendantFloor < 1.8) problems.push("pendant well floor is too thin");
  if (headroom < 8) problems.push("closed box has too little room above the insert");
  if (BOX.wall < 2.4 || BOX.floor < 2.4) problems.push("walls are thin for shipping");
  if (problems.length) throw new Error(problems.join("; "));
  return {
    innerMm: inner,
    insertMm: insertSize,
    skirtMm: skirtOuter,
    headroomMm: headroom,
    necklace,
    ok: true,
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const result = await writeNecklaceBox();
  console.log(JSON.stringify(result, null, 2));
}
