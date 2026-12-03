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
  // project sections
  ["jerusalem-penthouse/06.jpg", "penthouse-jerusalem-library.jpg"],
  ["jerusalem-penthouse/09.jpg", "penthouse-jerusalem-roof.jpg"],
  ["jerusalem-penthouse/14.jpg", "penthouse-jerusalem-dining.jpg"],
  ["jerusalem-penthouse/08.jpg", "penthouse-jerusalem-bedroom.jpg"],
  ["w-apartment-tel-aviv/03.jpg", "w-apartment-kitchen.jpg"],
  ["w-apartment-tel-aviv/09.jpg", "w-apartment-living.jpg"],
  ["veil-house/08.jpg", "veil-house-kitchen.jpg"],
  ["obsidian-house/26.jpg", "obsidian-house-living.jpg"],
  ["obsidian-house/23.jpg", "obsidian-house-kitchen.jpg"],
  ["aura-house/13.jpg", "aura-house-living.jpg"],
  ["aura-house/14.jpg", "aura-house-kitchen.jpg"],
  ["luma-house/17.jpg", "luma-house-kitchen.jpg"],
  ["luma-house/34.jpg", "luma-house-living.jpg"],
  ["mythera-house/20.jpg", "mythera-house-bedroom.jpg"],
  ["jerusalem-penthouse/11.jpg", "penthouse-jerusalem-stone-stair.jpg"],
  ["jerusalem-penthouse/10.jpg", "penthouse-jerusalem-roof-kitchen.jpg"],
  ["veil-house/07.jpg", "veil-house-spiral.jpg"],
  ["veil-house/12.jpg", "veil-house-bedroom.jpg"],
];

// Founders' portraits (About page of the studio site), unified to black and white.
const studioOut = new URL("../sites/design/src/assets/studio/", import.meta.url).pathname;
mkdirSync(studioOut, { recursive: true });
// Hila's source is a waist-up shot; it is cropped to head and shoulders so both founders read at a similar scale.
const portraits = [
  ["studio-founders/01.jpg", "founder-dan.jpg", null],
  ["studio-founders/02.jpg", "founder-hila.jpg", { left: 226, top: 60, width: 416, height: 520 }],
];
for (const [src, name, crop] of portraits) {
  let img = sharp(join(raw, src)).rotate();
  if (crop) img = sharp(await img.extract(crop).toBuffer());
  const info = await img
    .grayscale()
    .resize({ width: 1200, withoutEnlargement: true })
    .jpeg({ quality: 88, mozjpeg: true })
    .toFile(join(studioOut, name));
  console.log(name, `${info.width}x${info.height}`, Math.round(info.size / 1024) + "KB");
}

for (const [src, name] of picks) {
  const info = await sharp(join(raw, src))
    .rotate()
    .resize({ width: 2880, withoutEnlargement: true })
    .jpeg({ quality: 86, mozjpeg: true, chromaSubsampling: "4:4:4" })
    .toFile(join(out, name));
  console.log(name, `${info.width}x${info.height}`, Math.round(info.size / 1024) + "KB");
}
