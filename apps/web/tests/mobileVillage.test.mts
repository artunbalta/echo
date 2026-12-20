import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { VillageView, staticVisibility, partitionFlock } from "../src/game/world/visibility";
import { crossingRoute, outsidePicture, clearLeg } from "../src/game/world/arrival";
import { distribution } from "../src/game/world/frameTest";

function cameraView() {
  const camera = new THREE.PerspectiveCamera(65, 1, 0.1, 40);
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  sun.position.set(10, 1, 0);
  sun.target.position.set(0, 0, -6);
  sun.shadow.camera.left = sun.shadow.camera.bottom = -20;
  sun.shadow.camera.right = sun.shadow.camera.top = 20;
  sun.shadow.camera.updateProjectionMatrix();
  const view = new VillageView();
  view.update(camera, sun);
  return view;
}
test("a clipped object can still cast on screen", () => {
  const view = cameraView();
  const box = new THREE.Box3(new THREE.Vector3(8, 0, -3), new THREE.Vector3(9, 1, -2));
  assert.ok(!view.eye.intersectsBox(box));
  assert.ok(view.casts(box));
  assert.ok(!view.casts(box.translate(new THREE.Vector3(-20, 0, 0))));
});
test("mobile triangle packing preserves crossing geometry, shadow ranges and stable buffers", () => {
  const g = new THREE.BufferGeometry();
  const points = new THREE.Float32BufferAttribute(
    [8, 0, -3, 9, 0, -2, 8, 1, -2, -20, 0, -3, 0, 0, -5, 1, 1, -5, 88, 0, -3, 89, 0, -2, 88, 1, -2],
    3,
  );
  g.setAttribute("position", points);
  const m = new THREE.Mesh(g);
  const update = staticVisibility(m, 5);
  const view = cameraView();
  update(view);
  const version = g.index!.version;
  assert.equal(g.drawRange.count, 3);
  assert.deepEqual([...g.index!.array.slice(0, 3)], [3, 4, 5]);
  (m.onBeforeShadow as () => void)();
  assert.equal(g.drawRange.count, 6);
  (m.onAfterShadow as () => void)();
  assert.equal(g.drawRange.count, 3);
  update(view);
  assert.equal(g.index!.version, version);
  assert.equal(g.getAttribute("position"), points);
});
test("a hen keeps its motion and colour when moved to the visible prefix", () => {
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 3);
  const motions = new THREE.InstancedBufferAttribute(new Float32Array([0, 1, 2]), 1);
  [88, 8, 0].forEach((x, i) => {
    m.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 0, -3));
    m.setColorAt(i, new THREE.Color(i, 0, 0));
  });
  assert.equal(partitionFlock(cameraView(), m, motions, 0.3), 2);
  assert.equal(m.count, 1);
  assert.equal(m.instanceMatrix.array[12], 0);
  assert.equal(motions.getX(0), 2);
  assert.equal(m.instanceColor?.getX(0), 2);
});
test("passers approach on foot, clear the player and avoid the camera at birth and exit", () => {
  const eye = { x: -4, y: 0 },
    player = { x: 0, y: 0 };
  for (const fov of [0.25, 0.6, 0.92]) {
    const outside = (p: typeof eye) => outsidePicture(eye, 0, fov, p, 1.4);
    const route = crossingRoute(
      { from: { x: 16, y: 1.8 }, meet: { x: 0, y: 1.8 }, to: { x: -16, y: 1.8 } },
      outside,
      () => true,
      player,
    );
    assert.ok(route && outside(route.from) && outside(route.to));
  }
  assert.equal(
    clearLeg({ x: 16, y: 0 }, player, (x) => x < 6 || x > 8),
    false,
  );
});
test("frame rate is derived from elapsed time and slow frames remain in the sample", () => {
  assert.deepEqual(distribution([10, 10, 60, 20]), { fps: 40, p95: 60, stalls: 1, frames: 4 });
  assert.equal(distribution([]), null);
});
