import * as THREE from "three";

/** Local +X is the lean. The seed gives each palm its own bearing.
 * An arched, folded rachis carries swept pairs of leaflets. */
export function palm(quality: "silhouette" | "middle" | "near") {
  const far = quality === "silhouette",
    full = quality === "near";
  const pos: number[] = [],
    col: number[] = [];
  const uv: number[] = [];
  type P = [number, number, number, number, number];
  const tri = (a: P, b: P, c: P, t: THREE.Color) => {
    for (const v of [a, b, c]) {
      pos.push(v[0], v[1], v[2]);
      uv.push(v[3], v[4]);
    }
    for (let i = 0; i < 3; i++) col.push(t.r, t.g, t.b);
  };
  const sides = far ? 4 : full ? 9 : 6,
    rings = far ? 1 : full ? 13 : 4;
  const trunk = (i: number, r: number): P => {
    const a = (i * Math.PI * 2) / sides,
      h = r / rings;
    const w = far
      ? 0.145 + 0.18 * (1 - h) ** 2 + 0.07 * h ** 10
      : 0.145 +
        0.175 * (1 - h) ** 3 +
        0.127 * h ** 11 +
        0.12 * Math.exp(-29 * h) +
        0.014 * Math.sin(i * 5.7 + r * 3.8);
    return [0.98 * h * h + w * Math.cos(a), h * 10.2 - 0.06, w * Math.sin(a), (i / sides) * 1.55, -h * 5.2 - 0.01];
  };
  for (let i = 0; i < sides; i++)
    for (let j = 0; j < rings; j++) {
      const c = new THREE.Color(0x96613c).multiplyScalar(0.74 + 0.15 * Math.sin(i * 1.7) + (0.18 * j) / rings);
      const a = trunk(i, j),
        b = trunk(i, j + 1),
        d = trunk(i + 1, j),
        e = trunk(i + 1, j + 1);
      tri(a, b, d, c);
      tri(d, b, e, c);
    }
  // Lower dry leaves are shorter and fold against the bole. The
  // active crown bends in a spiral, youngest upright spears in the centre.
  const leaves = far ? 8 : 23;
  for (let i = 0; i < leaves; i++) {
    const a = i * 2.39996,
      tier = far ? i % 2 : i < 5 ? 0 : i < 15 ? 1 : 2,
      dry = !far && i < 5,
      lens = far
        ? 3.95 - tier * 0.42 + Math.sin(i * 11) * 0.31
        : (dry ? 1.04 : i > 19 ? 1.84 : 3.85 - 0.21 * tier) + 0.53 * Math.cos(i * 34.48);
    const leaf = (t: number, f: number): P => {
      const r = t * lens * (far ? 1 : 1.25 - 0.25 * t);
      const arc = a + (far ? 0 : 0.24 * Math.sin(i * 99) * t);
      const w = Math.pow(Math.max(0, Math.sin(t * Math.PI)), 0.69) * (0.84 - 0.09 * tier);
      const cross = w * f * (far ? 1 : dry ? 0.51 : 0.91 + 0.15 * Math.cos(i * 81 + t * 7));
      if (!far) {
        const slope = dry ? 0.52 : i > 19 ? 5.12 : 2.25 + (i - 4) * 0.212;
        const droop = dry ? 3.74 : i > 19 ? 2.17 : 6.48 - (i - 4) * 0.084;
        return [
          0.98 + Math.cos(arc) * r - Math.sin(arc) * cross,
          10.05 +
            0.014 * i +
            slope * t -
            droop * t * t +
            t * 0.54 * Math.sin(i * 53) -
            Math.abs(cross) * (0.61 + 0.27 * Math.cos(i * 56 + t * 7)) +
            cross * 0.41 * Math.sin(i * 9 + t * 6),
          Math.sin(arc) * r + Math.cos(arc) * cross,
          t,
          f,
        ];
      }
      return [
        0.98 + Math.cos(a) * r - Math.sin(a) * cross,
        10.14 +
          t * (2.99 + tier * 1.02) -
          t * t * (5.6 - 0.49 * tier) +
          Math.sin(i * 33) * t * 0.43 -
          Math.abs(cross) * 0.5 +
          cross * 0.14 * Math.sin(i * 21),
        Math.sin(a) * r + Math.cos(a) * cross,
        t,
        f,
      ];
    };
    const green = new THREE.Color(
      dry ? 0x8a6335 : far ? [0x3f5228, 0x637036, 0x8e983e][tier] : [0x384120, 0x4a6128, 0x81903a][tier],
    ).multiplyScalar(0.86 + 0.17 * Math.cos(i));
    if (far) {
      const a = leaf(0, 0),
        l = leaf(0.47, -1),
        r = leaf(0.47, 1),
        end = leaf(1, 0),
        e = leaf(0.85, 0.54),
        f = leaf(0.85, -0.54);
      tri(a, l, r, green);
      tri(l, r, e, green);
      tri(l, e, f, green);
      tri(f, e, end, green);
    } else {
      const steps = full ? (dry ? 5 : 8) : 5;
      for (let k = 0; k < steps; k++)
        for (const side of [-1, 1]) {
          const u = k / steps,
            v = (k + 1) / steps;
          const color = green.clone().multiplyScalar(0.68 + 0.38 * u + 0.08 * side);
          const l = leaf(u, 0),
            r = leaf(u, side),
            e = leaf(v, 0),
            f = leaf(v, side);
          if (k) tri(l, r, e, color);
          if (k < steps - 1) tri(r, f, e, color);
        }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  // Crown clearance for the swept (camera-facing) silhouette and vertex lean.
  const sphere = geometry.boundingSphere!;
  sphere.radius += Math.hypot(sphere.center.x, sphere.center.z) + (far ? 0.16 : 1.85);
  sphere.center.x = sphere.center.z = 0;
  return geometry;
}

/** Curved blades, also used for the reed patch. Each blade tapers to a point. */
export function tussock(height: number, count: number) {
  const pos: number[] = [],
    col: number[] = [];
  for (let i = 0; i < count; i++) {
    const a = i * 2.39996,
      k = (i + 0.5) / count;
    const s = Math.sin(a),
      c = Math.cos(a);
    const w = height > 1 ? 0.038 : 0.024;
    const h = height * (0.54 + 0.47 * Math.abs(Math.sin(i * 97))) * (1 - 0.24 * k);
    const blade = (x: number, y: number) => {
      const r = k * (0.21 + y * y * height * 0.39);
      pos.push(c * r + x * s * w, y * h, s * r - x * c * w);
      const color = new THREE.Color(i % 4 === 0 ? 0xb8ab5c : 0x79934a).multiplyScalar(0.36 + y * 0.94);
      col.push(color.r, color.g, color.b);
    };
    for (const [x, y] of [
      [-1, 0],
      [1, 0],
      [-0.7, 0.56],
      [1, 0],
      [0.7, 0.56],
      [-0.7, 0.56],
      [-0.7, 0.56],
      [0.7, 0.56],
      [0, 1],
    ])
      blade(x, y);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** Diverging shoots on a golden spiral. Atlas contains one full-height stem on the
 * left and a shorter stem above the bark on the right. The coarse set is a
 * subset so there is no sudden change in orientation at the band boundary. */
export function sprays(kind: "thicket" | "berry-bush" | "fern" | "vine-tangle", coarse: boolean) {
  const pos: number[] = [],
    uv: number[] = [],
    col: number[] = [],
    norm: number[] = [];
  const vine = kind === "vine-tangle",
    fern = kind === "fern",
    berry = kind === "berry-bush";
  const count = vine ? 12 : fern ? 10 : berry ? 26 : 45;
  const scale = berry ? 0.65 : fern ? 0.52 : 1;
  for (let i = 0; i < (coarse ? Math.ceil(count * 0.64) : count); i++) {
    const a = i * 2.39996,
      r = Math.sqrt((i * 0.419 + 0.07) % 1),
      h = (i * 0.6847 + 0.65) % 1;
    const x = Math.cos(a),
      z = Math.sin(a);
    const width = vine ? 0.39 : scale * (0.51 + 0.26 * h);
    const height = vine ? 3.37 - 0.84 * r : scale * (1.32 + 0.5 * h - 0.65 * r * r);
    const offset = vine ? 0.28 * r : fern ? 0 : scale * 0.49 * r;
    const reach = vine ? 0.18 : scale * r * (fern ? 1.3 : 0.92);
    const short = !vine && i % 3 === 1;
    const sections = vine ? 3 : 2;
    for (let j = 0; j < sections; j++) {
      for (const [side, row] of [
        [-1, 0],
        [1, 0],
        [1, 1],
        [-1, 0],
        [1, 1],
        [-1, 1],
      ] as const) {
        const t = (row + j) / sections;
        const bend = offset + reach * t * (0.6 + 0.4 * t);
        const w = width * 0.5 * side * (vine ? 1 : 0.55 + 0.45 * t);
        pos.push(x * bend - z * w, height * t - 0.06 + Math.sin(Math.PI * t) * 0.18 * scale, x * w + z * bend);
        norm.push(0.6 * x, 0.8, 0.6 * z);
        const v = vine ? (j + row) % 2 : t;
        uv.push(
          (short ? 0.635 : 0.225) + side * (short ? 0.17 : 0.216),
          (short ? 0.38 : 0.02) + v * (short ? 0.6 : 0.96),
        );
        const light = (0.44 + 0.56 * t) * (0.76 + 0.38 * h);
        col.push(light, light * (berry ? 0.85 : 1), light * 0.91);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, values] of Object.entries({ position: pos, uv, color: col, normal: norm })) {
    g.setAttribute(name, new THREE.Float32BufferAttribute(values, name === "uv" ? 2 : 3));
  }
  g.computeBoundingSphere();
  return g;
}
