import {surfaceMap} from "./surfaces";
import { palm, sprays, tussock } from "./botany";
/** Rounded, close-range vegetation and rock forms. Positions, scale and colliders belong to
 * scatterLayer; detailLayer replaces only visible geometry and leaves distant/shadow forms light.
 * Parts merge into one geometry per asset class, preserving a single instanced draw per class.
 */
import * as THREE from "three";
import type { AssetClassId } from "@echo/planet";

import { PALETTE } from "../three/palette";

interface Part {
  geometry: THREE.BufferGeometry;
  colour: number;

  at?: readonly [number, number, number];

  turn?: readonly [number, number, number];

  stretch?: readonly [number, number, number];
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _t = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

function merge(parts: readonly Part[]): THREE.BufferGeometry {
  const chunks: { position: Float32Array; normal: Float32Array; rgb: [number, number, number] }[] = [];
  let vertices = 0;

  for (const part of parts) {
    const flat = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry;
    _e.set(...(part.turn ?? [0, 0, 0]));
    _q.setFromEuler(_e);
    _t.set(...(part.at ?? [0, 0, 0]));
    _s.set(...(part.stretch ?? [1, 1, 1]));
    _m.compose(_t, _q, _s);
    flat.applyMatrix4(_m);
    const position = flat.getAttribute("position").array as Float32Array;
    const normal = flat.getAttribute("normal").array as Float32Array;
    _c.set(part.colour);
    chunks.push({ position, normal, rgb: [_c.r, _c.g, _c.b] });
    vertices += position.length / 3;
    if (flat !== part.geometry) flat.dispose();
    part.geometry.dispose();
  }

  const position = new Float32Array(vertices * 3);
  const normal = new Float32Array(vertices * 3);
  const colour = new Float32Array(vertices * 3);
  let o = 0;
  for (const chunk of chunks) {
    position.set(chunk.position, o);
    normal.set(chunk.normal, o);
    for (let i = 0; i < chunk.position.length; i += 3) {
      colour[o + i] = chunk.rgb[0];
      colour[o + i + 1] = chunk.rgb[1];
      colour[o + i + 2] = chunk.rgb[2];
    }
    o += chunk.position.length;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colour, 3));
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * Segment budget for the form being built right now: 1 is the close-range form, below 1 the mid
 * band. Every primitive below is formula-driven — `card` bends by its own y, `stone` displaces by
 * position — so a coarser segment count is the SAME SHAPE with fewer vertices, and none of the 26
 * builders has to know, or be edited to say, which band it is being built for.
 */
let COARSE = 1;

/** A segment count at the current budget, never below the floor that keeps a solid closed. */
const seg = (n: number, floor: number) => Math.max(floor, Math.round(n * COARSE));

/** Build at a reduced budget. Geometry construction is synchronous, so the knob cannot straddle. */
export function coarsened(quality: number, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  COARSE = quality;
  try {
    return make();
  } finally {
    COARSE = 1;
  }
}

const stem = (top: number, bottom: number, height: number, sides = 10) =>
  new THREE.CylinderGeometry(top, bottom, height, seg(sides, 3), 1, true);

const flare = (radius: number, height: number, sides = 5) =>
  new THREE.ConeGeometry(radius, height, seg(sides, 3), 1, true);

const blob = () => new THREE.SphereGeometry(1, seg(12, 4), seg(8, 3));

const nub = () => new THREE.SphereGeometry(1, seg(8, 4), seg(6, 3));

const stone = () => {
  const g = new THREE.IcosahedronGeometry(1, COARSE < 1 ? 1 : 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const r = 1 + .07 * Math.sin(x * 7 + y * 3) * Math.cos(z * 5);
    p.setXYZ(i, x * r, y * r, z * r);
  }
  return g;
};

const card = (w: number, h: number) => {
  const g = new THREE.PlaneGeometry(w, h, seg(2, 1), seg(4, 2));
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) + h / 2) / h;
    p.setXYZ(i, p.getX(i) * Math.sin(Math.PI * t) * (1 - t * .4), t * h, t * t * h * .22);
  }
  g.computeVertexNormals();
  return g;
};

const disc = (radius: number, sides = 8) => {
  const g = new THREE.CircleGeometry(radius, seg(sides, 4));
  g.rotateX(-Math.PI / 2);
  return g;
};

function fan(n: number, w: number, h: number, tilt: number, y: number, colour: number, radius = 0): Part[] {
  const parts: Part[] = [];
  const sweep = radius > 0 ? Math.PI * 2 : Math.PI;
  for (let i = 0; i < n; i++) {
    const yaw = (i / n) * sweep;
    const leaf = card(w, h);
    leaf.rotateX(tilt);
    parts.push({
      geometry: leaf,
      colour,
      at: [Math.sin(yaw) * radius, y, Math.cos(yaw) * radius],
      turn: [0, yaw, 0],
    });
  }
  return parts;
}

const mix = (a: number, b: number, t: number): number => {
  const channel = (shift: number) => {
    const from = (a >> shift) & 0xff;
    const to = (b >> shift) & 0xff;
    return Math.round(from + (to - from) * t) & 0xff;
  };
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
};

const P = PALETTE;

const buttressTree = () =>
  merge([
    { geometry: flare(1.6, 3.2), colour: P.trunk, at: [0, 1.6, 0] },
    { geometry: stem(0.34, 0.85, 12.5), colour: P.trunk, at: [0, 7.4, 0] },
    { geometry: blob(), colour: P.leafDark, at: [-0.6, 12.6, 0.4], stretch: [3.6, 2.0, 3.4] },
    { geometry: blob(), colour: P.leaf, at: [1.0, 13.6, -0.5], stretch: [2.8, 1.7, 2.6] },
  ]);

const vineTangle = () => sprays("vine-tangle", COARSE<1);

const fallenLog = () =>
  merge([
    { geometry: new THREE.CylinderGeometry(0.3, 0.36, 3.4, 6), colour: P.trunk, at: [0, 0.34, 0], turn: [0, 0, Math.PI / 2] },
    { geometry: flare(0.13, 0.9, 4), colour: P.trunk, at: [1.5, 0.6, 0.25], turn: [0, 0, -1.1] },
    { geometry: blob(), colour: P.bush, at: [-0.3, 0.6, 0], stretch: [1.1, 0.16, 0.3] },
  ]);

const bromeliad = () =>
  merge([
    ...fan(6, 0.24, 0.85, 0.55, 0.05, P.leafLight, 0.06),
    { geometry: nub(), colour: P.flower, at: [0, 0.44, 0], stretch: [0.11, 0.17, 0.11] },
  ]);

const canopyPalm = () => palm(COARSE < 1 ? "middle" : "near");

const thicket = () => sprays("thicket",COARSE<1);
const fern = () => sprays("fern",COARSE<1);

const grassTuft = () =>
  merge([
    { geometry: tussock(.5, seg(25, 12)), colour: 0x8baa47 },
    { geometry: stem(.012, .015, .5, 5), colour: P.grass, at: [.06, .25, 0] },
    ...Array.from({ length: 6 }, (_, i): Part => ({
      geometry: new THREE.SphereGeometry(1, 8, 4), colour: 0xf5efd9,
      at: [.06 + Math.cos(i * Math.PI / 3) * .064, .50, Math.sin(i * Math.PI / 3) * .064],
      stretch: [.054, .016, .044],
    })),
    { geometry: nub(), colour: 0xd9b54e, at: [.06, .52, 0], stretch: [.033, .022, .033] },
  ]);

const reeds = () => tussock(2, seg(24, 12));

const boulder = () =>
  merge([
    { geometry: stone(), colour: P.rock, at: [0, 0.78, 0], stretch: [1.25, 0.9, 1.05], turn: [0.12, 0.7, 0.08] },
    { geometry: blob(), colour: P.rockLight, at: [0.95, 0.3, 0.5], stretch: [0.55, 0.4, 0.5] },
  ]);

const duneRipple = () =>
  merge([
    { geometry: blob(), colour: P.sand, at: [0, 0.07, 0], stretch: [2.4, 0.16, 0.55], turn: [0, 0.25, 0] },
    { geometry: blob(), colour: P.sandWet, at: [0.3, 0.05, 0.7], stretch: [1.6, 0.1, 0.35], turn: [0, 0.4, 0] },
  ]);

const driftwood = () =>
  merge([
    { geometry: new THREE.CylinderGeometry(0.17, 0.22, 2.1, 5), colour: P.rope, at: [0, 0.2, 0], turn: [0, 0.3, Math.PI / 2 - 0.08] },
    { geometry: flare(0.09, 0.85, 4), colour: P.cloth, at: [0.85, 0.4, 0.2], turn: [0.3, 0, -0.9] },
  ]);

const shell = () =>
  merge([
    { geometry: flare(0.11, 0.24, 6), colour: P.cloth, at: [0, 0.07, 0], turn: [Math.PI / 2 - 0.25, 0, 0] },
    { geometry: blob(), colour: P.sandWet, at: [0, 0.03, 0.06], stretch: [0.13, 0.03, 0.1] },
  ]);

const tidepool = () =>
  merge([
    { geometry: disc(1.25), colour: P.seaShallow, at: [0, 0.04, 0] },
    { geometry: blob(), colour: P.rock, at: [1.1, 0.12, 0.35], stretch: [0.5, 0.28, 0.45] },
    { geometry: blob(), colour: P.rockLight, at: [-0.75, 0.1, -0.85], stretch: [0.45, 0.22, 0.4] },
    { geometry: blob(), colour: P.rock, at: [-0.35, 0.09, 1.05], stretch: [0.4, 0.2, 0.38] },
  ]);

const shoreRock = () =>
  merge([
    { geometry: blob(), colour: P.rock, at: [0, 0.3, 0], stretch: [0.8, 0.55, 0.7], turn: [0.1, 0.5, 0] },
    { geometry: blob(), colour: P.rockLight, at: [0.6, 0.18, 0.3], stretch: [0.45, 0.3, 0.42] },
    { geometry: blob(), colour: P.sandWet, at: [-0.5, 0.12, -0.35], stretch: [0.4, 0.18, 0.38] },
  ]);

const conifer = () => merge([
  { geometry: stem(.10, .32, 8.6), colour: P.trunk, at: [0, 4.3, 0] },
  ...Array.from({ length: 6 }, (_, level): Part => ({
    geometry: new THREE.ConeGeometry(1.45 - level * .19, 2.7 - level * .2, 12, 2),
    colour: level % 2 ? P.leaf : P.conifer, at: [Math.sin(level) * .12, 2.6 + level * 1.07, 0],
    turn: [0, level * .65, .035 * Math.sin(level)],
  })),
]);

const broadleaf = () =>
  merge([
    { geometry: stem(0.28, 0.46, 4.3), colour: P.trunk, at: [0, 2.15, 0] },
    ...Array.from({ length: 5 }, (_, i): Part => ({
      geometry: stem(.09, .23, 2.8), colour: P.trunk,
      at: [Math.sin(i*2.4)*.65, 3.8, Math.cos(i*2.4)*.65], turn: [Math.cos(i*2.4)*.65, 0, -Math.sin(i*2.4)*.65],
    })),
    ...Array.from({ length: 7 }, (_, i): Part => ({
      geometry: blob(), colour: i % 3 ? P.leaf : P.leafDark,
      at: [Math.sin(i*2.4)*1.7, 5.3 + (i % 3)*.6, Math.cos(i*2.4)*1.6], stretch: [1.8, 1.45, 1.7],
    })),
    { geometry: nub(), colour: P.leaf, at: [1.0, 6.7, -0.6], stretch: [1.7, 1.5, 1.6], turn: [0, 0.6, 0] },
  ]);

const acacia = () =>
  merge([
    { geometry: stem(0.22, 0.42, 3.5), colour: P.rope, at: [0, 1.75, 0] },
    { geometry: flare(0.13, 1.5, 4), colour: P.rope, at: [-0.45, 4.0, 0.15], turn: [0, 0, 0.5] },
    { geometry: flare(0.12, 1.4, 4), colour: P.rope, at: [0.5, 4.1, -0.2], turn: [0, 0, -0.55] },
    { geometry: blob(), colour: P.leafDark, at: [0, 5.5, 0], stretch: [3.2, 0.45, 2.8] },
    { geometry: nub(), colour: P.bushDry, at: [1.6, 5.35, 0.5], stretch: [1.3, 0.28, 1.1] },
  ]);

const deadTree = () =>
  merge([
    { geometry: stem(0.24, 0.36, 2.2, 4), colour: P.trunk, at: [0, 1.1, 0] },
    { geometry: stem(0.08, 0.23, 2.9, 4), colour: P.rope, at: [0.06, 3.55, 0], turn: [0, 0, -0.04] },
    { geometry: flare(0.07, 0.95, 3), colour: P.rope, at: [0.42, 3.0, 0.1], turn: [0, 0, -0.95] },
    { geometry: flare(0.06, 0.75, 3), colour: P.rope, at: [-0.3, 4.05, -0.15], turn: [0.2, 0, 1.05] },
  ]);

const berryBush = () => sprays("berry-bush",COARSE<1);
const deadShrub = () =>
  merge([
    { geometry: card(0.95, 0.72), colour: P.bushDry, turn: [0.1, 0, 0] },
    { geometry: card(0.86, 0.62), colour: P.bushDry, turn: [0.08, 1.05, 0] },
    { geometry: card(0.74, 0.55), colour: P.rope, turn: [0.1, 2.1, 0] },
  ]);

const cactus = () =>
  merge([
    { geometry: stem(0.26, 0.32, 2.35), colour: P.leafDark, at: [0, 1.175, 0] },
    { geometry: stem(0.1, 0.12, 0.62, 3), colour: P.leafDark, at: [-0.3, 1.15, 0], turn: [0, 0, 1.15] },
    { geometry: flare(0.1, 0.62, 3), colour: P.bushDry, at: [-0.54, 1.7, 0], turn: [0, 0, 0.06] },
    { geometry: stem(0.09, 0.11, 0.5, 3), colour: P.leafDark, at: [0.28, 0.85, 0.05], turn: [0, 0, -1.2] },
    { geometry: flare(0.09, 0.5, 3), colour: P.bushDry, at: [0.48, 1.3, 0.05], turn: [0, 0, -0.05] },
  ]);

const mossPatch = () =>
  merge([
    { geometry: nub(), colour: P.bush, at: [0, 0.05, 0], stretch: [0.95, 0.1, 0.85] },
    { geometry: nub(), colour: P.leafLight, at: [0.14, 0.08, -0.1], stretch: [0.5, 0.09, 0.44], turn: [0, 0.9, 0] },
  ]);

const scree = () =>
  merge([
    { geometry: nub(), colour: P.rock, at: [0, 0.14, 0], stretch: [0.3, 0.16, 0.26], turn: [0.3, 0.5, 0.15] },
    { geometry: nub(), colour: P.rockLight, at: [0.34, 0.09, -0.2], stretch: [0.19, 0.1, 0.17], turn: [0.5, 1.7, 0.2] },
  ]);

const lichenRock = () =>
  merge([
    { geometry: blob(), colour: P.rock, at: [0, 0.22, 0], stretch: [0.6, 0.33, 0.54], turn: [0.1, 0.6, 0.06] },
    { geometry: nub(), colour: P.lichen, at: [0.02, 0.44, 0.03], stretch: [0.34, 0.11, 0.3], turn: [0, 0.8, 0] },
  ]);

const snowDrift = () =>
  merge([
    { geometry: blob(), colour: P.snowLit, at: [0, 0.17, 0], stretch: [1.9, 0.3, 0.72] },
    { geometry: blob(), colour: P.snowShade, at: [0.85, 0.09, 0.38], stretch: [1.35, 0.17, 0.5], turn: [0, 0.22, 0] },
  ]);

export const DETAIL_GEOMETRY: Record<AssetClassId, () => THREE.BufferGeometry> = {
  "buttress-tree": buttressTree,
  "vine-tangle": vineTangle,
  "fallen-log": fallenLog,
  bromeliad,
  "canopy-palm": canopyPalm,
  thicket,
  fern,
  "grass-tuft": grassTuft,
  reeds,
  boulder,
  "dune-ripple": duneRipple,
  driftwood,
  shell,
  tidepool,
  "shore-rock": shoreRock,
  conifer,
  broadleaf,
  acacia,
  "dead-tree": deadTree,
  "berry-bush": berryBush,
  "dead-shrub": deadShrub,
  cactus,
  "moss-patch": mossPatch,
  scree,
  "lichen-rock": lichenRock,
  "snow-drift": snowDrift,
};

/**
 * The mid band: every detail form rebuilt at half its segment budget (DECISIONS C37).
 *
 * C36 measured the gap this fills — ordinary forms are 4-36 triangles and detail forms 38-1,376,
 * so `detailLayer` had nothing to draw between "as cheap as a distant impostor" and "as expensive
 * as arm's reach", and picked the expensive one for the whole 180 m. These are not new art: the
 * same 26 builders run against coarser primitives, which is why the mid form cannot drift from the
 * detail form it stands in for.
 */
export const MID_COARSENING = 0.5;

export const MID_GEOMETRY: Record<AssetClassId, () => THREE.BufferGeometry> = {};
for (const [id, build] of Object.entries(DETAIL_GEOMETRY)) {
  MID_GEOMETRY[id] = () => coarsened(MID_COARSENING, build);
}

/**
 * Where the mid form takes over from the detail form, metres — the inner edge of the third band.
 *
 * ONE ENTRY, and the emptiness of this table is the measurement, not an oversight. A mid mesh costs
 * ONE UNAVOIDABLE DRAW CALL per class with instances: `detailLayer` gives it the source's whole-disk
 * bounding sphere, which is never frustum-culled. C16's ceiling is 600,000 triangles AND 120 calls,
 * and the demo parcel measures 119 of 120 (DECISIONS C16, and the reading at DECISIONS.md:1844), so
 * the call budget is the binding half and there is room for almost nothing.
 *
 * `broadleaf` is the one class that is free: it is the most expensive form in the registry at 1,376
 * triangles, it holds the 180 m band, and it does not grow on the demo parcel at all — that cell is
 * rainforest and beach, whose largest tree is `buttress-tree` at 361. So this band adds a call only
 * on the forest parcel, which measures 109. `buttress-tree` is the next candidate and would put the
 * demo at exactly 120, which is a budget decision and not a derivation.
 *
 * THE NUMBER IS DERIVED, by `tests/midBand.test.mts`, from the error the renderer already accepts at
 * the outer edge: R * sqrt(k / (1 - fog(R))) where k is the mid form's silhouette error as a
 * fraction of the ordinary form's. That test re-measures k and fails if this number drifts from it.
 */
export const MID_BAND_INNER_M: Partial<Record<AssetClassId, number>> = { broadleaf: 79 };

const CARDED = new Set<AssetClassId>(["thicket", "berry-bush", "vine-tangle", "bromeliad", "canopy-palm", "fern", "grass-tuft", "reeds", "tidepool", "dead-shrub"]);

/** Local-space grain stays attached to a swaying branch, without image/UV seams. */
function naturalMaterial(side: THREE.Side, id: string): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: false, side });
  const palmMap=id==="canopy-palm"?surfaceMap("palm_bark"):null;
  const spray=["thicket","vine-tangle","berry-bush","fern"].includes(id);
  const tree=["buttress-tree","conifer","acacia","broadleaf","fallen-log"].includes(id);
  const rock=["shore-rock","boulder","lichen-rock","scree"].includes(id);
  const leaves=spray||tree?surfaceMap("tree_small_02_leaves"):null;
  const finish=tree?surfaceMap("tree_small_02"):rock?surfaceMap("sandy_gravel"):null;
  material.addEventListener("dispose",()=>{palmMap?.dispose();leaves?.dispose();finish?.dispose()});
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 vNaturalPoint;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vNaturalPoint = position;');
    shader.fragmentShader = `
      varying vec3 vNaturalPoint;
      float naturalHash(vec3 p) {
        p = fract(p * .1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }
      float naturalNoise(vec3 p) {
        vec3 i = floor(p), f = fract(p);
        f = f*f*(3.-2.*f);
        return mix(mix(mix(naturalHash(i), naturalHash(i+vec3(1,0,0)), f.x),
                       mix(naturalHash(i+vec3(0,1,0)), naturalHash(i+vec3(1,1,0)), f.x), f.y),
                   mix(mix(naturalHash(i+vec3(0,0,1)), naturalHash(i+vec3(1,0,1)), f.x),
                       mix(naturalHash(i+vec3(0,1,1)), naturalHash(i+vec3(1,1,1)), f.x), f.y), f.z);
      }
    ` + shader.fragmentShader;
    if(leaves){
      Object.assign(shader.uniforms,{uLeaves:leaves.map,uLeavesReady:leaves.ready});
      shader.fragmentShader="uniform sampler2D uLeaves; uniform float uLeavesReady;\n"+shader.fragmentShader;
    }
    if(finish){
      Object.assign(shader.uniforms,{uFinish:finish.map,uFinishReady:finish.ready});
      shader.fragmentShader="uniform sampler2D uFinish; uniform float uFinishReady;\n"+shader.fragmentShader;
    }
    if(spray){
      shader.vertexShader="varying vec2 vTwig;\n"+shader.vertexShader.replace("#include <begin_vertex>",`
        #include <begin_vertex>
        vTwig=uv;
      `);
      shader.fragmentShader="varying vec2 vTwig;\n"+shader.fragmentShader;
    }
    if (palmMap) {
      shader.uniforms.uPalmMap=palmMap.map;
      shader.uniforms.uPalmReady=palmMap.ready;
      shader.vertexShader="varying vec2 vBlade;\n"+shader.vertexShader.replace("#include <begin_vertex>",`
        #include <begin_vertex>
        vBlade=uv;
        #ifdef USE_INSTANCING
          float seed=fract(sin(dot(instanceMatrix[3].xz,vec2(.79,1.09)))*871.3);
          float trunkH=clamp(position.y*.098,0.,1.);
          float crown=smoothstep(.33,1.25,length(position.xz-vec2(.98,0.)))*smoothstep(5.,7.,position.y);
          transformed.x+=(seed*2.16-.73)*trunkH*trunkH+.36*sin(3.14*trunkH)*sin(seed*41.);
          transformed.z+=sin(seed*59.)*trunkH*trunkH*1.14;
          transformed.y*=.71+.47*seed;
          transformed.y+=crown*(sin(position.z*1.42+seed*71.)*.41+.53*cos(seed*88.));
          transformed.x+=crown*(position.x-.98)*.21*cos(seed*42.);
          transformed.z+=crown*position.z*.24*sin(seed*11.);
        #ifdef ECHO_WIND
          transformed.y+=crown*.134*sin(uFoliageTime*1.88+position.z+.68*position.x+seed*52.);
        #endif
        #endif
      `);
      shader.fragmentShader="varying vec2 vBlade; uniform sampler2D uPalmMap; uniform float uPalmReady;\n"+shader.fragmentShader.replace("#include <clipping_planes_fragment>", `
        #include <clipping_planes_fragment>
        float fiber=1.;
        if(vBlade.y> -1.001 && vNaturalPoint.y>5.2 && length(vNaturalPoint.xz-vec2(.98,0.))>.29) {
          float crossBlade=abs(vBlade.y);
          float cuts = vBlade.x*37. - crossBlade*(5.6-3.3*vBlade.x) + .6*sin(vBlade.x*14.);
          float tear=naturalHash(vec3(floor(cuts),sign(vBlade.y),0.));
          float width=abs(fract(cuts)-.5);
          if (fwidth(cuts)<1. && crossBlade>.043 && (width>.50-crossBlade*(.19+tear*.30) || crossBlade>.57+tear*.52)) discard;
          fiber=mix(.79,1.29-.46*width-.35*tear,1.-smoothstep(.38,1.,fwidth(cuts)));
        }
      `).replace("#include <map_fragment>", `
        #include <map_fragment>
        if(vBlade.y< -1.001 || vNaturalPoint.y<=5.2){
          diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(uPalmMap,vBlade).rgb*vec3(5.17,6.4,8.),uPalmReady);
          float ridge=fract(vBlade.y*9.+.074*sin(vBlade.x*7.1+vBlade.y*22.));
          diffuseColor.rgb*=(.62+.4*smoothstep(.02,.19,ridge)+.14*smoothstep(.75,.96,ridge))*(.61+.39*smoothstep(.0,1.,vNaturalPoint.y));
        }else diffuseColor.rgb*=fiber;
      `);
    }
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      ${spray?`
        vec4 branch=texture2D(uLeaves,vTwig);
        float margin=min(vTwig.y,1.-vTwig.y);
        if(uLeavesReady>.5 && (branch.a<.37 || margin<.021)) discard;
        diffuseColor.rgb*=mix(vec3(.13,.28,.055), branch.rgb*vec3(1.85,2.15,1.42),uLeavesReady);
      `:""}
      float green = smoothstep(.015, .07, diffuseColor.g - diffuseColor.r);
      float bark = (1.-green) * smoothstep(.015, .07, diffuseColor.r - diffuseColor.b);
      vec3 grainPoint = vNaturalPoint * mix(vec3(7.), vec3(18., .7, 18.), bark);
      float grain = naturalNoise(grainPoint);
      float broadGrain = naturalNoise(vNaturalPoint * 1.8);
      // Suppress fine grain once a fragment covers several texels, avoiding distant shimmer.
      float filterGrain = 1.-smoothstep(.35, 1.5, length(fwidth(grainPoint)));
      diffuseColor.rgb *= .88 + .24*broadGrain + (grain-.5)*.3*filterGrain;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.93,1.04,.89), green*broadGrain*.45);
      float barkRing = fract(vNaturalPoint.y*5.7+grain*.21);
      diffuseColor.rgb *= 1.-.31*bark*(1.-smoothstep(.0,.14,barkRing))*filterGrain;
      if(green>.22){
        float foliage=naturalNoise(vNaturalPoint*vec3(5.,9.,5.));
        diffuseColor.rgb *= mix(vec3(.54,.69,.66),vec3(1.57,1.39,.91),smoothstep(.29,.69,foliage));
      }
      ${tree?`
        vec3 p=vNaturalPoint;
        vec2 barkUV=vec2(atan(p.z,p.x)*.53,p.y*.37);
        vec3 barkSkin=texture2D(uFinish,barkUV).rgb;
        vec2 tip=vec2(dot(p.xz,vec2(.79,.52)),p.y+.32*p.z);
        vec2 leafUV=fract(tip*vec2(1.26,.6))*vec2(.426,.97)+.01;
        vec4 leafSkin=texture2D(uLeaves,leafUV);
        if(diffuseColor.g>diffuseColor.r*1.18){
          if(uLeavesReady>.5 && broadGrain<.45 && leafSkin.a<.28) discard;
          diffuseColor.rgb=mix(diffuseColor.rgb*.79,leafSkin.rgb*1.46,uLeavesReady*leafSkin.a*.75);
        }else{
          diffuseColor.rgb=mix(diffuseColor.rgb,barkSkin*vec3(.84,.76,.63)*(.76+.4*grain),uFinishReady);
        }
      `:""}
      ${rock?`
        vec3 p=vNaturalPoint;
        vec3 cut=texture2D(uFinish,p.xz*.42+p.y*vec2(.24,.31)).rgb;
        vec3 strata=vec3(.71,.79,.87)*cut*(.49+.54*broadGrain+.48*grain);
        diffuseColor.rgb=mix(diffuseColor.rgb,strata,uFinishReady*(1.-green)*.87);
      `:""}
    `);
    shader.fragmentShader=shader.fragmentShader.replace("#include <opaque_fragment>", `
      outgoingLight += diffuseColor.rgb * green * (.13+.14*max(0.,normal.y));
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => "natural-surface-v2-" + id;
  return material;
}

export const DETAIL_MATERIAL: Record<AssetClassId, () => THREE.MeshLambertMaterial> = {};
for (const id of Object.keys(DETAIL_GEOMETRY)) {
  const side = CARDED.has(id) ? THREE.DoubleSide : THREE.FrontSide;
  DETAIL_MATERIAL[id] = () => naturalMaterial(side, id);
}

export function hasScatterGeometry(id: AssetClassId): boolean {
  return Object.hasOwn(DETAIL_GEOMETRY, id);
}
