// Turns original client photos into web masters (max 2880px, high-quality JPEG) inside the repo.
// Usage: node scripts/prepare-images.mjs <raw-dir>
import sharp from "sharp";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const raw = process.argv[2];
if (!raw) throw new Error("raw dir required");
const out = new URL("../sites/design/src/assets/projects/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });

// [source (relative to raw), target name]
const picks = [
  ["jerusalem-penthouse/03.jpg", "penthouse-jerusalem-kitchen.jpg"],
  ["jerusalem-penthouse/12.jpg", "penthouse-jerusalem-stair.jpg"],
  ["jerusalem-penthouse/13.jpg", "penthouse-jerusalem-living.jpg"],
  ["jerusalem-penthouse/16.jpg", "penthouse-jerusalem-lounge.jpg"],
  ["veil-house/03.jpg", "veil-house-stair.jpg"],
  ["veil-house/13.jpg", "veil-house-living.jpg"],
  ["veil-house/10.jpg", "veil-house-evening.jpg"],
  ["page-private-house-interiors/14.jpg", "private-house-living-view.jpg"],
  ["page-private-house-interiors/16.jpg", "private-house-living-glass.jpg"],
];

for (const [src, name] of picks) {
  const info = await sharp(join(raw, src))
    .rotate()
    .resize({ width: 2880, withoutEnlargement: true })
    .jpeg({ quality: 86, mozjpeg: true, chromaSubsampling: "4:4:4" })
    .toFile(join(out, name));
  console.log(name, `${info.width}x${info.height}`, Math.round(info.size / 1024) + "KB");
}
