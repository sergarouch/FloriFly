import { copyFile } from "node:fs/promises";

await copyFile("node_modules/manifold-3d/manifold.wasm", "public/manifold.wasm");
