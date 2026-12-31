// Flattens the engraving fonts into plain outlines so the geometry engine needs no
// font parser in the browser or on the server. Run after changing FONTS or CHARS:
//   node scripts/build-glyphs.mjs
import { readFile, writeFile } from "node:fs/promises";
import opentype from "opentype.js";
import wawoff2 from "wawoff2";

const FONTS = {
  script: "@fontsource/sacramento/files/sacramento-latin-400-normal.woff",
  brush: "@fontsource/pacifico/files/pacifico-latin-400-normal.woff",
  serif: "@fontsource/elsie/files/elsie-latin-900-normal.woff",
  sans: "@fontsource/hanken-grotesk/files/hanken-grotesk-latin-600-normal.woff",
};
const CHARS = [..." ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789&.,'-"];

// Noto Serif and Sans Armenian, SIL OFL 1.1 (licenses/noto-armenian-OFL.txt). Written to
// their own file so the browser downloads them only when someone types Armenian.
// The first file that has a character wins; the second covers Latin letters and digits.
const ARMENIAN_FONTS = {
  "armenian-serif": [
    "@fontsource/noto-serif-armenian/files/noto-serif-armenian-armenian-700-normal.woff2",
    "@fontsource/noto-serif-armenian/files/noto-serif-armenian-latin-700-normal.woff2",
  ],
  "armenian-sans": [
    "@fontsource/noto-sans-armenian/files/noto-sans-armenian-armenian-700-normal.woff2",
    "@fontsource/noto-sans-armenian/files/noto-sans-armenian-latin-700-normal.woff2",
  ],
};
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => String.fromCodePoint(from + i));
const ARMENIAN_CHARS = [...CHARS, ...range(0x0530, 0x058f), ...range(0xfb13, 0xfb17)];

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

async function openFont(file) {
  let buf = await readFile(`node_modules/${file}`);
  if (file.endsWith(".woff2")) buf = Buffer.from(await wawoff2.decompress(buf));
  return opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
}

async function build(target, fontFiles, chars, capChar) {
  const out = {};
  for (const [name, files] of Object.entries(fontFiles)) {
    const fonts = await Promise.all([files].flat().map(openFont));
    const glyphs = {};
    const missing = [];
    for (const ch of chars) {
      const font = fonts.find((f) => f.charToGlyph(ch).index !== 0);
      if (!font) {
        missing.push(`U+${ch.codePointAt(0).toString(16).toUpperCase().padStart(4, "0")}`);
        continue;
      }
      const g = font.charToGlyph(ch);
      glyphs[ch] = {
        a: Math.round((g.advanceWidth * EM) / font.unitsPerEm),
        c: flatten(g.getPath(0, 0, EM).commands),
      };
    }
    const heights = glyphs[capChar].c.flat().filter((_, i) => i % 2 === 1);
    out[name] = { cap: Math.max(...heights), glyphs };
    console.log(target, name, "cap", out[name].cap, "glyphs", Object.keys(glyphs).length, "missing", missing.join(" ") || "none");
  }
  await writeFile(target, JSON.stringify(out));
}

await build("lib/engine/glyphs.json", FONTS, CHARS, "H");
// U+0544 (Men) is a plain full-height Armenian capital.
await build("lib/engine/glyphs-armenian.json", ARMENIAN_FONTS, ARMENIAN_CHARS, "\u0544");
