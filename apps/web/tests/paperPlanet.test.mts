import test from "node:test";
import { Raycaster, Vector3 } from "three";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { createTerrain, globeRadiusAt, type Calibration } from "@echo/planet";
import { paperTerrain, surfacePicker } from "../src/game/planet/paperTerrain";
import { matchesAtlas } from "../src/components/planet/readAtlas";
import atlas from "../src/game/planet/atlas.json";

test("the printed planet has a small immutable height field and the same coordinates as the village", () => {
  const data = readFileSync(new URL("../public" + atlas.url, import.meta.url));
  assert.ok(data.length < 600 * 1024);
  assert.ok(atlas.url.includes(createHash("sha256").update(data).digest("hex").slice(0,12)));
  assert.ok(matchesAtlas(atlas));
  assert.ok(!matchesAtlas({ ...atlas, seed: "different-world" }));
  assert.ok(!matchesAtlas({ ...atlas, seaLevel: atlas.seaLevel + .001 }));
  const bytes = new Uint8Array(gunzipSync(data));
  assert.equal(bytes.length, atlas.height * atlas.width * 2);
  const mesh = paperTerrain(bytes);
  const { position, normal } = mesh.geometry.attributes;
  assert.ok(position.array.every(Number.isFinite), "the seam and both poles are finite");
  assert.ok(mesh.geometry.index!.count / 3 < 150_000);
  const field = createTerrain(atlas.seed);
  const calibration: Calibration = { ...atlas, landFraction: 0.6 };
  let max = 0, mean = 0, n = 0;
  for (let i = 0; i < position.count; i += 47) {
    const expected = globeRadiusAt(field, calibration, [normal.getX(i), normal.getY(i), normal.getZ(i)]);
    const actual = Math.hypot(position.getX(i), position.getY(i), position.getZ(i));
    const gap = Math.abs(actual - expected);
    mean += gap;
    max = Math.max(max, gap);
    n++;
  }
  assert.ok(mean / n < .00025, "mean radius error " + mean / n);
  assert.ok(max < .002, "maximum radius error " + max);
  const pick = surfacePicker(mesh.geometry);
  const origin = new Vector3(0, .22, 4);
  for (const x of [-1.3, -.91, -.22, .1, .67, .87, 1.3]) {
    const ray = new Vector3(x, .15, 0).sub(origin).normalize();
    const actual = pick(origin, ray);
    const expected = new Raycaster(origin, ray).intersectObject(mesh)[0];
    if (expected) {
      assert.ok(actual && new Vector3(...actual.direction).distanceTo(expected.point.normalize()) < 1e-7);
    } else {
      assert.equal(actual, null);
    }
  }
  mesh.geometry.dispose();
  mesh.material.dispose();
});
