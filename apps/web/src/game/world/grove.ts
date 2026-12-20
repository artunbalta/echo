import * as THREE from "three";
import { surfaceMap } from "./surfaces";

export const BRANCHED = new Set(["buttress-tree", "acacia", "conifer", "broadleaf"]);

/** Close deciduous crowns have real gaps. The branches fork into sprays
 * of backlit leaves, with a softer normal field than the planes carrying them. */
export function grove(kind: string) {
  const position: number[] = [],
    normal: number[] = [],
    color: number[] = [],
    uv: number[] = [];
  const V = THREE.Vector3;
  const put = (p: THREE.Vector3, n: THREE.Vector3, u: number, v: number, r: number, g: number, b: number) => {
    position.push(p.x, p.y, p.z);
    normal.push(n.x, n.y, n.z);
    color.push(r, g, b);
    uv.push(u, v);
  };
  const radial = (a: number, r: number, y: number) => new V(Math.cos(a) * r, y, Math.sin(a) * r);
  const { sin, cos, PI } = Math;
  const tree = (a: THREE.Vector3, b: THREE.Vector3, w: number, tip: number, sides = 5) => {
    const axis = b.clone().sub(a).normalize();
    const across = axis
        .clone()
        .cross(new V(0, 0, 1))
        .normalize(),
      along = axis.clone().cross(across);
    for (let i = 0; i < sides; i++)
      for (const j of [0, 1, 2, 1, 3, 2]) {
        const t = (i + (j % 2)) / sides;
        const n = across
          .clone()
          .multiplyScalar(cos(t * PI * 2))
          .addScaledVector(along, sin(t * PI * 2));
        const p = (j < 2 ? a : b).clone().addScaledVector(n, j < 2 ? w : tip);
        const val = 0.46 + 0.43 * Math.min(1, p.y * 1.5);
        put(p, n, t * 1.5, -1 - p.y * 0.37, val, val * 0.97, val * 0.9);
      }
  };
  const tall = kind === "buttress-tree",
    fan = kind === "acacia",
    pine = kind === "conifer";
  const scale = tall ? 1.36 : 1,
    length = tall ? 12.9 : pine ? 8.55 : fan ? 4.97 : 5.86;
  const base = tall ? 0.75 : pine ? 0.31 : 0.41;
  let p = new V(0, -0.15, 0);
  const trunk = (u: number) => radial(0.82 + u * 1.33, scale * (pine ? 0.13 : 0.45) * u * u, length * u);
  for (let i = 0; i < 5; i++) {
    const end = trunk((i + 1) / 5);
    tree(p, end, base * (1 - 0.169 * i), base * (1 - 0.169 * (i + 1)), 10);
    p = end;
  }
  for (let i = 0; i < 7; i++)
    tree(
      radial(i * 2.4, base * (2.3 + 0.29 * sin(i * 32)), -0.09),
      trunk(0.073 + 0.025 * cos(i)),
      0.06,
      base * 0.568,
      5,
    );
  const count = pine ? 39 : tall ? 20 : 16;
  for (let i = 0; i < count; i++) {
    const a = i * 2.39996,
      t = i / count;
    const fork = trunk(
      pine ? 0.235 + t * 0.715 : tall ? 0.652 + 0.327 * t : fan ? 0.58 + t * 0.32 : 0.445 + 0.537 * t,
    );
    const r =
      (0.88 + 0.14 * cos(i * 7.71)) *
      (pine ? 1.57 - 1.36 * t : fan ? 2.7 - 1.33 * t : tall ? 2.7 - 1.04 * t : 2.2 - 1.04 * t);
    const y = pine ? fork.y + 0.17 : tall ? 11.65 + t * 2.57 : fan ? 5.22 + t * 0.28 : 4.63 + 2.41 * t;
    const end = radial(a, r, y),
      mid = fork
        .clone()
        .lerp(end, 0.53)
        .add(radial(a + 1.57, 0.18 * sin(i), pine ? -0.125 : 0.22));
    const thick = pine ? 0.049 : 0.14 * scale;
    tree(fork, mid, thick, thick * 0.58, 5);
    tree(mid, end, thick * 0.58, 0.018, 4);
    const sprays = pine ? 7 : fan ? 13 : 19;
    for (let j = 0; j < sprays; j++) {
      const turn = j * 2.39996 + i * 1.28;
      const f = j / sprays;
      const branch = pine ? Math.min(1, 0.21 + 0.72 * f) : 0.76 + 0.28 * sin(i * 71 + j * 81);
      const foot = fork.clone().lerp(end, branch);
      const span = (0.9 + sin(j * 133 + i) * 0.22) * (pine ? 0.91 - 0.48 * t : 1.18 * scale);
      const dir = pine ? a + sin(j * 2.16) * 1.24 : turn;
      const out = radial(
        dir,
        span,
        pine ? -0.54 * span : span * (fan ? 0.11 + 0.27 * sin(turn * 3.9) : 0.26 + 0.87 * cos(turn * 3.9)),
      );
      const across = radial(dir + 1.57, 0.61 * span, span * 0.51 * sin(4 * turn));
      const n = radial(dir, 0.71, 0.7).normalize();
      for (const q of [0, 1, 2, 1, 3, 2]) {
        const side = (q % 2) * 2 - 1,
          h = q > 1 ? 1 : 0;
        const point = foot
          .clone()
          .addScaledVector(out, h * 1.23)
          .addScaledVector(across, side * (0.71 + 0.29 * h));
        const lum = (0.51 + 0.69 * h) * (0.82 + 0.33 * t + 0.175 * cos(j * 4.14));
        put(
          point,
          n,
          0.222 + 0.215 * side,
          0.025 + 0.954 * h,
          lum * (fan ? 1.37 : pine ? 0.42 : 0.94),
          lum * (pine ? 0.81 : 1.2),
          lum * 0.76,
        );
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, values] of Object.entries({ position, normal, color, uv }))
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, name === "uv" ? 2 : 3));
  geometry.computeBoundingSphere();
  return geometry;
}

export function leafyMaterial(clock: { value: number }) {
  const leaves = surfaceMap("tree_small_02_leaves"),
    bark = surfaceMap("tree_small_02");
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.addEventListener("dispose", () => {
    leaves.dispose();
    bark.dispose();
  });
  m.customProgramCacheKey = () => "branch-wind-1";
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uSpray: leaves.map,
      uBark: bark.map,
      uWood: bark.ready,
      uReady: leaves.ready,
      uSeconds: clock,
    });
    shader.vertexShader =
      "varying vec2 vLeaf; uniform float uSeconds;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      vLeaf=uv;
      float phi=dot(instanceMatrix[3].xz,vec2(.13,.17));
      float wave=sin(phi+uSeconds*1.1);
      float h=clamp(position.y*.128,0.,1.);
      transformed.x+=h*h*(wave*.088+.46*sin(phi*55.3));
      transformed.y*=1.+.083*cos(phi*127.);
      if(uv.y>0.){
        transformed.y+=uv.y*.058*(wave+sin(position.z*3.+phi+uSeconds*2.42));
        transformed.z+=.047*uv.y*cos(phi+position.x+uSeconds*1.7);
      }
    `,
      );
    shader.fragmentShader =
      "varying vec2 vLeaf; uniform sampler2D uSpray,uBark; uniform float uReady,uWood;\n" +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
      #include <color_fragment>
      if(vLeaf.y>.0){
        vec4 leaf=texture2D(uSpray,vLeaf);
        if(uReady>.5 && leaf.a<.33)discard;
        diffuseColor.rgb*=mix(vec3(.074,.18,.033),leaf.rgb*1.81,uReady);
      }else{
        diffuseColor.rgb*=mix(vec3(.12,.064,.043),texture2D(uBark,vLeaf).rgb,uWood);
      }
    `,
        )
        .replace(
          "#include <opaque_fragment>",
          "if(vLeaf.y>0.)outgoingLight+=diffuseColor.rgb*(.16+.14*vLeaf.y);\n#include <opaque_fragment>",
        );
  };
  return m;
}
