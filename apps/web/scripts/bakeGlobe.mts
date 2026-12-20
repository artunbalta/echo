// Run from apps/web with node --import tsx scripts/bakeGlobe.mts after terrain changes.
// The static file contains no registry, names or ownership information.
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import {
  BIOME_COLOUR_LINEAR, PLANET_PARAMS, biome, calibratePlanet, createTerrain, globeHeightAt,
} from "@echo/planet";

const seed = process.env.PLANET_SEED ?? "echo-capacity-1";
const field = createTerrain(seed);
const calibration = calibratePlanet(field, PLANET_PARAMS.landFractionTarget);
const { seaLevel, peakElevation } = calibration;
const width = 1536, height = width / 2;
const bytes = new Uint8Array(width * height * 2);
for (let row = 0; row < height; row++) {
  // SphereGeometry starts at -X and moves towards +Z. Texture row zero is south.
  const latitude = Math.PI * ((row + .5) / height - .5);
  const c = Math.cos(latitude);
  for (let col = 0; col < width; col++) {
    const a = 2 * Math.PI * (col + .5) / width;
    const d: [number, number, number] = [-Math.cos(a) * c, Math.sin(latitude), Math.sin(a) * c];
    const h = globeHeightAt(field, calibration, d);
    const [r, g, b] = BIOME_COLOUR_LINEAR[biome(h, field.moisture(d), field.temperature(d))];
    const i = 2 * (row * width + col);
    bytes[i] = Math.round(255 * Math.max(0, h));
    bytes[i + 1] = Math.round(255 * Math.sqrt(.2126 * r + .7152 * g + .0722 * b));
  }
}
const buffer = gzipSync(bytes, {level: 9});
const hash = createHash("sha256").update(buffer).digest("hex").slice(0, 12);
const url = "/assets/globe-" + hash + ".bin";
writeFileSync(new URL("../public" + url, import.meta.url), buffer);
writeFileSync(new URL("../src/game/planet/atlas.json", import.meta.url),
  JSON.stringify({url, width, height, seed, seaLevel, peakElevation}, null, 2) + "\n");
console.log(url, buffer.length, "bytes");
