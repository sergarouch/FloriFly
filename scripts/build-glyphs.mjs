// Flattens the engraving fonts into plain outlines so the geometry engine needs no
// font parser in the browser or on the server. Run after changing FONTS or CHARS:
//   node scripts/build-glyphs.mjs
import { readFile, writeFile } from "node:fs/promises";
import opentype from "opentype.js";

const FONTS = {
  script: "@fontsource/sacramento/files/sacramento-latin-400-normal.woff",
  brush: "@fontsource/pacifico/files/pacifico-latin-400-normal.woff",
  serif: "@fontsource/elsie/files/elsie-latin-900-normal.woff",
  sans: "@fontsource/hanken-grotesk/files/hanken-grotesk-latin-600-normal.woff",
};
const CHARS = [..." ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789&.,'-"];

const STEPS = 6;
const EM = 1000;

function flatten(commands) {
  const contours = [];
  let cur = [];
  let [px, py] = [0, 0];
  const push = (x, y) => {
    const X = Math.round(x);
    const Y = Math.round(-y);
    const n = cur.length;
    if (n >= 2 && cur[n - 2] === X && cur[n - 1] === Y) return;
    cur.push(X, Y);
  };
  const close = () => {
    const n = cur.length;
    if (n >= 4 && cur[0] === cur[n - 2] && cur[1] === cur[n - 1]) cur.length = n - 2;
    if (cur.length >= 6) contours.push(cur);
    cur = [];
  };
  for (const c of commands) {
    if (c.type === "M") {
      close();
      push(c.x, c.y);
    } else if (c.type === "L") push(c.x, c.y);
    else if (c.type === "Q")
      for (let i = 1; i <= STEPS; i++) {
        const t = i / STEPS;
        const u = 1 - t;
        push(u * u * px + 2 * u * t * c.x1 + t * t * c.x, u * u * py + 2 * u * t * c.y1 + t * t * c.y);
      }
    else if (c.type === "C")
      for (let i = 1; i <= STEPS; i++) {
        const t = i / STEPS;
        const u = 1 - t;
        push(
          u ** 3 * px + 3 * u * u * t * c.x1 + 3 * u * t * t * c.x2 + t ** 3 * c.x,
          u ** 3 * py + 3 * u * u * t * c.y1 + 3 * u * t * t * c.y2 + t ** 3 * c.y,
        );
      }
    else if (c.type === "Z") close();
    if (c.type !== "Z") [px, py] = [c.x, c.y];
  }
  close();
  return contours;
}

const out = {};
for (const [name, file] of Object.entries(FONTS)) {
  const buf = await readFile(`node_modules/${file}`);
  const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  const glyphs = {};
  for (const ch of CHARS) {
    const g = font.charToGlyph(ch);
    if (!g || g.index === 0) continue;
    glyphs[ch] = {
      a: Math.round((g.advanceWidth * EM) / font.unitsPerEm),
      c: flatten(g.getPath(0, 0, EM).commands),
    };
  }
  const H = glyphs.H.c.flat().filter((_, i) => i % 2 === 1);
  out[name] = { cap: Math.max(...H), glyphs };
}
await writeFile("lib/engine/glyphs.json", JSON.stringify(out));
console.log(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, [v.cap, Object.keys(v.glyphs).length]])));
