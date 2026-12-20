/**
 * What is carried is in the hands (DECISIONS C132). A basket or a loaf sits between the two palms the body
 * was just drawn with (`Crowd.hands`), its rim at the fingers; a sack lies over the shoulder above the hand
 * that holds it. The body is posed for it (`Pose.load`): `front`, `offer`, `shoulder`. A bucket, a jug or a
 * staff hangs from one hand (`HangingLoad`). Nothing is put beside a body by a formula: whatever a hand
 * cannot hold this way is not shown carried.
 */
import * as THREE from "three";

const v = new THREE.Vector3();

/**
 * `o` held in both hands: between the palms, `drop` metres below them (a basket hangs from its rim; a negative
 * drop rests a loaf on the fingers), turned with the body (`yaw`, three's).
 */
export function holdBetween(o: THREE.Object3D, right: THREE.Vector3, left: THREE.Vector3, drop: number, yaw: number): void {
  o.position.addVectors(right, left).multiplyScalar(0.5);
  o.position.y -= drop;
  o.rotation.set(0, yaw, 0);
  o.visible = true;
}

/**
 * `o` on the shoulder above `hand`, the hand that holds it there: a little above and behind the hand and in
 * towards the neck, lying over the shoulder. `side` is +1 for the procedural right, `size` the body's metres
 * per rig unit.
 */
export function onShoulder(o: THREE.Object3D, hand: THREE.Vector3, yaw: number, side: number, size: number): void {
  // The rig faces +z: forward is (sin yaw, cos yaw), the procedural right (-cos yaw, sin yaw).
  v.set(Math.sin(yaw), 0, Math.cos(yaw));
  o.position.copy(hand).addScaledVector(v, -0.07 * size);
  v.set(-Math.cos(yaw), 0, Math.sin(yaw));
  o.position.addScaledVector(v, -side * 0.06 * size);
  o.position.y += 0.1 * size;
  o.rotation.set(0, yaw, side * 0.9);
  o.visible = true;
}
