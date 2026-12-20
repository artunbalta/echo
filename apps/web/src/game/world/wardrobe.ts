/**
 * What each body is wearing, found once per model (DECISIONS C132), so that every villager can be dressed in
 * their own colours (`dress.ts`) on the same twelve skinned bodies.
 *
 * The bodies came with one texture each, an atlas of scattered pieces: a green hoodie, light jeans, white
 * shoes, black hair. There is no list of which piece is which, so it is found: the texture's colours fall
 * into a few groups (k-means, `CLUSTERS`), and the vertices that sample each group say where on the body it
 * is worn (the bone that moves them most: head, face, torso, arm, hand, leg, foot). A group worn mostly on the
 * torso and arms is the top, on the legs the trousers, on the feet the shoes, on the head the hair; a
 * skin-coloured group on the face and hands is skin (`rolesFor`).
 *
 * The shader (`DRESS_VERTEX`, `DRESS_FRAGMENT`) does the same grouping per fragment, softly, and replaces
 * the colour of each part with the person's own, keeping the texture's light and dark: a fold stays a fold.
 */

/** How many colour groups a texture is split into. Also the GLSL array size. */
export const CLUSTERS = 8;
/** Where on the body: the region attribute's values. */
export const REGION = { head: 0, face: 1, torso: 2, arm: 3, hand: 4, leg: 5, foot: 6 } as const;
export const REGIONS = 7;
/** What a group is: keep it as it is, or one of the person's parts. Index into the shader's colours. */
export const ROLE = { keep: 0, skin: 1, hair: 2, top: 3, top2: 4, bottom: 5, shoes: 6 } as const;
export const ROLES = 7;
/** The roles table packed four to a vec4, as the shader takes it. */
export const ROLE_VECS = Math.ceil((CLUSTERS * REGIONS) / 4);

/** The region a bone moves. Mixamo names; fingers are hands, the hips go with the legs (trousers). */
export function regionOfBone(name: string): number {
  const n = name.toLowerCase();
  if (/head|neck|eye|jaw/.test(n)) return REGION.head;
  if (/hand|thumb|index|middle|ring|pinky/.test(n)) return REGION.hand;
  if (/forearm|arm|shoulder/.test(n)) return REGION.arm;
  if (/foot|toe/.test(n)) return REGION.foot;
  if (/upleg|leg|hips/.test(n)) return REGION.leg;
  return REGION.torso;
}

const srgbToLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const linearToSrgb = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
export const luma = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/**
 * The space colours are grouped in, from LINEAR rgb: two chroma axes that ignore how lit a texel is, faded out
 * where it is too dark to have a hue, and a weaker log-brightness axis. `DRESS_FRAGMENT` computes the same.
 */
export function featureOf(r: number, g: number, b: number, out: number[] | Float32Array, at = 0): void {
  const L = luma(r, g, b);
  const s = r + g + b + 0.03;
  const t = Math.min(1, Math.max(0, (L - 0.004) / (0.05 - 0.004)));
  const sat = t * t * (3 - 2 * t);
  out[at] = ((r - g) / s) * sat;
  out[at + 1] = (((r + g - 2 * b) / s) * 0.5) * sat;
  out[at + 2] = Math.log2(L + 0.02) * 0.11;
}

/** k-means++ with a fixed seed, so a model is always split the same way. Returns CLUSTERS centres (padded far away). */
export function kmeans(features: Float32Array, k = CLUSTERS, rounds = 12): Float32Array {
  const n = features.length / 3;
  const centres = new Float32Array(CLUSTERS * 3).fill(99);
  if (n === 0) return centres;
  let seed = 0x9e3779b9;
  const rand = () => ((seed = Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) ^ 0x297a2d39) >>> 0) / 4294967296;
  const d2 = (i: number, c: number) => {
    const x = features[i * 3]! - centres[c * 3]!, y = features[i * 3 + 1]! - centres[c * 3 + 1]!, z = features[i * 3 + 2]! - centres[c * 3 + 2]!;
    return x * x + y * y + z * z;
  };
  const first = Math.floor(rand() * n);
  centres.set(features.subarray(first * 3, first * 3 + 3), 0);
  const best = new Float32Array(n).fill(Infinity);
  for (let c = 1; c < k; c++) {
    let total = 0;
    for (let i = 0; i < n; i++) {
      best[i] = Math.min(best[i]!, d2(i, c - 1));
      total += best[i]!;
    }
    let x = rand() * total, chosen = n - 1;
    for (let i = 0; i < n; i++) if ((x -= best[i]!) <= 0) { chosen = i; break; }
    centres.set(features.subarray(chosen * 3, chosen * 3 + 3), c * 3);
  }
  const sum = new Float64Array(k * 3), count = new Float64Array(k);
  for (let r = 0; r < rounds; r++) {
    sum.fill(0);
    count.fill(0);
    for (let i = 0; i < n; i++) {
      let c0 = 0, d0 = Infinity;
      for (let c = 0; c < k; c++) { const d = d2(i, c); if (d < d0) { d0 = d; c0 = c; } }
      sum[c0 * 3] += features[i * 3]!;
      sum[c0 * 3 + 1] += features[i * 3 + 1]!;
      sum[c0 * 3 + 2] += features[i * 3 + 2]!;
      count[c0]++;
    }
    for (let c = 0; c < k; c++) if (count[c]) for (let j = 0; j < 3; j++) centres[c * 3 + j] = sum[c * 3 + j]! / count[c]!;
  }
  return centres;
}

export function nearest(centres: Float32Array, f: ArrayLike<number>, at = 0): number {
  let c0 = 0, d0 = Infinity;
  for (let c = 0; c < CLUSTERS; c++) {
    const x = f[at]! - centres[c * 3]!, y = f[at + 1]! - centres[c * 3 + 1]!, z = f[at + 2]! - centres[c * 3 + 2]!;
    const d = x * x + y * y + z * z;
    if (d < d0) { d0 = d; c0 = c; }
  }
  return c0;
}

/** Skin, in sRGB 0…1: warm, between pale and deep, never grey and never a garish orange. */
export function skinLike(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  if (max < 0.22 || !(r >= g && g >= b)) return false;
  const sat = (max - min) / max;
  const hue = (60 * (g - b)) / (max - min || 1);
  return sat >= 0.12 && sat <= 0.72 && hue >= 6 && hue <= 46;
}

export interface Group {
  /** Mean LINEAR colour. */
  mean: [number, number, number];
  /** Vertices sampling this group, per region. */
  counts: number[];
}

/** A colour's hue, without its brightness: two chroma axes of LINEAR rgb. Too dark to tell is grey. */
function chroma([r, g, b]: readonly [number, number, number]): [number, number] {
  const s = r + g + b + 0.03;
  const lit = Math.min(1, luma(r, g, b) / 0.02);
  return [((r - g) / s) * lit, (((r + g - 2 * b) / s) * 0.5) * lit];
}

/**
 * Each group's part in each region, `CLUSTERS * REGIONS` long. `hood`: the body's top has a hood.
 *
 * - A skin-coloured group on the hands or the face is skin everywhere. (Brown cloth is skin-coloured too:
 *   it is told apart by where it is worn.)
 * - A group worn a good deal on the head (30%) is hair there and in the face (brows, a beard); where it is
 *   worn elsewhere it is a strap or a bag on the torso, the trousers' on the legs, the shoes' on the feet.
 * - Any other group is a garment, one colour wherever it is: the top if it is worn mostly on the torso and
 *   arms, the trousers if on the legs, the shoes if on the feet. Its bit on the head is hair (a strand the
 *   colour of the sweater), or the scalp if it is skin-coloured, or the hood on a hooded body; in the face it
 *   keeps its drawn colour (the whites of the eyes are no shoe).
 * - Of the tops, the one covering most of the torso and arms is the top, and so is every other of the same
 *   hue (its shaded side); a top of another hue (a bag, a vest) takes the second colour.
 */
export function rolesFor(groups: readonly Group[], hood = false): Uint8Array {
  const role = new Uint8Array(CLUSTERS * REGIONS);
  const all = groups.reduce((a, g) => a + g.counts.reduce((x, y) => x + y, 0), 0) || 1;
  const set = (k: number, j: number, r: number) => (role[k * REGIONS + j] = r);
  const tops: number[] = [];
  groups.forEach((g, k) => {
    const total = g.counts.reduce((a, b) => a + b, 0);
    if (total === 0 || total / all < 0.004) return;
    const share = g.counts.map((c) => c / total);
    const [r, gg, b] = g.mean.map(linearToSrgb) as [number, number, number];
    const skinny = skinLike(r, gg, b);
    const face = share[REGION.face]!, hand = share[REGION.hand]!, head = share[REGION.head]! + face;
    if (skinny && (hand >= 0.1 || face + hand >= 0.3 || face >= 0.2)) {
      for (let j = 0; j < REGIONS; j++) set(k, j, ROLE.skin);
      return;
    }
    if (head >= 0.3) {
      [ROLE.hair, ROLE.hair, ROLE.top2, ROLE.top2, ROLE.keep, ROLE.bottom, ROLE.shoes].forEach((x, j) => set(k, j, x));
      return;
    }
    const upper = share[REGION.torso]! + share[REGION.arm]!, legs = share[REGION.leg]!, feet = share[REGION.foot]!;
    const kind = feet > upper && feet > legs ? ROLE.shoes : legs > upper ? ROLE.bottom : ROLE.top;
    for (let j = 0; j < REGIONS; j++) set(k, j, kind);
    set(k, REGION.head, skinny ? ROLE.skin : share[REGION.head]! >= 0.08 ? ROLE.hair : ROLE.keep);
    set(k, REGION.face, ROLE.keep);
    // Whatever is on the feet is footwear, even in the colour of the hoodie's strings or the bag.
    set(k, REGION.foot, ROLE.shoes);
    if (kind === ROLE.top) tops.push(k);
  });
  // The top among the tops, and its shades; any other top is a second garment.
  let main = -1, most = -1;
  for (const k of tops) {
    const n = groups[k]!.counts[REGION.torso]! + groups[k]!.counts[REGION.arm]!;
    if (n > most) { most = n; main = k; }
  }
  if (main < 0) return role;
  const hue = chroma(groups[main]!.mean);
  for (const k of tops) {
    const [x, y] = chroma(groups[k]!.mean);
    const same = Math.hypot(x - hue[0], y - hue[1]) < 0.07;
    for (let j = 0; j < REGIONS; j++) if (role[k * REGIONS + j] === ROLE.top) set(k, j, same ? ROLE.top : ROLE.top2);
    if (same && hood) {
      set(k, REGION.head, ROLE.top);
      set(k, REGION.face, ROLE.top);
    }
  }
  return role;
}

/**
 * The brightness each group is measured against: the mean of every group playing the same part, weighted by
 * how much of the body it covers, so a hoodie split into a lit and a shaded group keeps its shading when dyed.
 */
export function referencesFor(groups: readonly Group[], role: Uint8Array): Float32Array {
  const ref = new Float32Array(CLUSTERS * 3);
  const byRole = new Map<number, { r: number; g: number; b: number; n: number }>();
  const main = (k: number) => {
    const seen = new Map<number, number>();
    for (let j = 0; j < REGIONS; j++) seen.set(role[k * REGIONS + j]!, (seen.get(role[k * REGIONS + j]!) ?? 0) + groups[k]!.counts[j]!);
    return [...seen].sort((a, b) => b[1] - a[1])[0]![0];
  };
  groups.forEach((g, k) => {
    const r = main(k), n = g.counts.reduce((a, b) => a + b, 0);
    const acc = byRole.get(r) ?? { r: 0, g: 0, b: 0, n: 0 };
    acc.r += g.mean[0] * n;
    acc.g += g.mean[1] * n;
    acc.b += g.mean[2] * n;
    acc.n += n;
    byRole.set(r, acc);
  });
  for (let k = 0; k < CLUSTERS; k++) {
    const g = groups[k];
    if (!g) { ref.set([0.2, 0.2, 0.2], k * 3); continue; }
    const acc = byRole.get(main(k));
    ref.set(acc && acc.n ? [acc.r / acc.n, acc.g / acc.n, acc.b / acc.n] : g.mean, k * 3);
  }
  return ref;
}

export interface Wardrobe {
  centres: Float32Array;
  refs: Float32Array;
  roles: Uint8Array;
  /** What it was found from: each group's mean colour and where it is worn. */
  groups: Group[];
}

interface SkinLike {
  geometry: {
    attributes: Record<string, { count: number; getX(i: number): number; getY(i: number): number; getZ?(i: number): number; getComponent(i: number, j: number): number }>;
    setAttribute(name: string, attribute: unknown): unknown;
  };
  skeleton: { bones: { name: string }[] };
}

/**
 * Where on the body each vertex is (`REGION`): its heaviest bone's region, and the face picked out of the head
 * as the front of it below the hairline. `positions` are the bind-pose positions in the model's space, the body
 * facing +z.
 */
export function regionsOf(mesh: SkinLike, positions: (i: number, out: number[]) => void): Float32Array {
  const { skinIndex, skinWeight } = mesh.geometry.attributes;
  const n = skinIndex!.count;
  const boneRegion = mesh.skeleton.bones.map((b) => regionOfBone(b.name));
  const out = new Float32Array(n);
  const p = [0, 0, 0];
  let y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < n; i++) {
    let best = 0, w0 = -1;
    for (let j = 0; j < 4; j++) {
      const w = skinWeight!.getComponent(i, j);
      if (w > w0) { w0 = w; best = skinIndex!.getComponent(i, j); }
    }
    out[i] = boneRegion[best] ?? REGION.torso;
    if (out[i] === REGION.head) {
      positions(i, p);
      y0 = Math.min(y0, p[1]!); y1 = Math.max(y1, p[1]!);
      z0 = Math.min(z0, p[2]!); z1 = Math.max(z1, p[2]!);
    }
  }
  for (let i = 0; i < n; i++) {
    if (out[i] !== REGION.head) continue;
    positions(i, p);
    const y = (p[1]! - y0) / (y1 - y0 || 1), z = (p[2]! - z0) / (z1 - z0 || 1);
    if (z > 0.55 && y > 0.12 && y < 0.7) out[i] = REGION.face;
  }
  return out;
}

/**
 * The texels the body is painted from, each with the region of the triangle that samples it: the uv triangles
 * drawn into a `size` grid. A colour is then counted by the area of the body it covers, not by how many
 * vertices sample it (a curly head of hair has more vertices than all the clothes). Uncovered texels are -1.
 */
export function coverage(size: number, uv: { count: number; getX(i: number): number; getY(i: number): number }, index: { count: number; getX(i: number): number } | null, regions: Float32Array): Int8Array {
  const cover = new Int8Array(size * size).fill(-1);
  const n = index ? index.count : uv.count;
  const at = (k: number) => (index ? index.getX(k) : k);
  const vote = [0, 0, 0, 0, 0, 0, 0];
  for (let t = 0; t + 2 < n; t += 3) {
    const a = at(t), b = at(t + 1), c = at(t + 2);
    vote.fill(0);
    vote[regions[a]!]++; vote[regions[b]!]++; vote[regions[c]!]++;
    let region = regions[a]!;
    for (let j = 0; j < REGIONS; j++) if (vote[j]! >= 2) region = j;
    const u0 = uv.getX(a), v0 = uv.getY(a), u1 = uv.getX(b), v1 = uv.getY(b), u2 = uv.getX(c), v2 = uv.getY(c);
    const ox = Math.floor(Math.min(u0, u1, u2)), oy = Math.floor(Math.min(v0, v1, v2));
    const x0 = (u0 - ox) * size, y0 = (v0 - oy) * size, x1 = (u1 - ox) * size, y1 = (v1 - oy) * size, x2 = (u2 - ox) * size, y2 = (v2 - oy) * size;
    const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (area === 0 || Math.max(x0, x1, x2) - Math.min(x0, x1, x2) > size / 2) continue;
    const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2))), maxX = Math.min(size - 1, Math.ceil(Math.max(x0, x1, x2)));
    const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2))), maxY = Math.min(size - 1, Math.ceil(Math.max(y0, y1, y2)));
    for (let y = minY; y <= maxY; y++)
      for (let x = minX; x <= maxX; x++) {
        const px = x + 0.5, py = y + 0.5;
        const w0 = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) / area;
        const w1 = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) / area;
        if (w0 < -0.02 || w1 < -0.02 || 1 - w0 - w1 < -0.02) continue;
        cover[y * size + x] = region;
      }
  }
  return cover;
}

/**
 * The wardrobe of one body, from its texture's pixels (sRGB bytes, `size` × `size`, row 0 the top, as glTF's
 * uv (0, 0) is), its uvs and triangles and the regions of its vertices. Pure, so it is tested without a GPU.
 */
export function wardrobeOf(pixels: Uint8ClampedArray, size: number, uv: { count: number; getX(i: number): number; getY(i: number): number }, index: { count: number; getX(i: number): number } | null, regions: Float32Array, hood = false): Wardrobe {
  const cover = coverage(size, uv, index, regions);
  // Group the colours the body is painted with.
  const covered: number[] = [];
  for (let i = 0; i < size * size; i++) if (cover[i]! >= 0) covered.push(i);
  const step = Math.max(1, Math.floor(covered.length / 16384));
  const sample: number[] = [];
  const lin = new Float32Array(size * size * 3);
  for (let i = 0; i < size * size; i++) {
    lin[i * 3] = srgbToLinear(pixels[i * 4]! / 255);
    lin[i * 3 + 1] = srgbToLinear(pixels[i * 4 + 1]! / 255);
    lin[i * 3 + 2] = srgbToLinear(pixels[i * 4 + 2]! / 255);
  }
  for (let k = 0; k < covered.length; k += step) {
    const i = covered[k]!;
    sample.push(0, 0, 0);
    featureOf(lin[i * 3]!, lin[i * 3 + 1]!, lin[i * 3 + 2]!, sample, sample.length - 3);
  }
  const centres = kmeans(new Float32Array(sample));
  // Where each group is worn, by the area it covers in each region.
  const groups: Group[] = Array.from({ length: CLUSTERS }, () => ({ mean: [0, 0, 0], counts: new Array(REGIONS).fill(0) }));
  const sums = Array.from({ length: CLUSTERS }, () => [0, 0, 0, 0]);
  const f = [0, 0, 0];
  for (const i of covered) {
    const r = lin[i * 3]!, g = lin[i * 3 + 1]!, b = lin[i * 3 + 2]!;
    featureOf(r, g, b, f);
    const k = nearest(centres, f);
    groups[k]!.counts[cover[i]!]++;
    const s = sums[k]!;
    s[0] += r; s[1] += g; s[2] += b; s[3]++;
  }
  groups.forEach((g, k) => {
    const s = sums[k]!;
    g.mean = s[3] ? [s[0]! / s[3], s[1]! / s[3], s[2]! / s[3]] : [0.2, 0.2, 0.2];
  });
  const roles = rolesFor(groups, hood);
  return { centres, refs: referencesFor(groups, roles), roles, groups };
}

/** Declarations and the region hand-over, for a skinned standard material's vertex shader. */
export const DRESS_VERTEX = {
  head: "attribute float region;\nflat varying float vRegion;\n",
  body: "vRegion = region;\n",
};

/**
 * After `#include <map_fragment>`: for a villager (`uMain` 0), group the texel softly and dye each part with
 * the person's colour at the texel's own brightness relative to its part's. Skin keeps a little of the drawn
 * face's colour, so lips and cheeks stay.
 */
export const DRESS_FRAGMENT = {
  head: `uniform vec3 uCentre[${CLUSTERS}];
uniform vec3 uRef[${CLUSTERS}];
uniform vec4 uRole[${ROLE_VECS}];
uniform vec3 uPart[${ROLES}];
flat varying float vRegion;
`,
  body: `
  if (uMain < .5) {
    vec3 c = diffuseColor.rgb;
    float L = dot(c, vec3(.2126, .7152, .0722));
    float s = c.r + c.g + c.b + .03;
    float sat = smoothstep(.004, .05, L);
    vec3 f = vec3((c.r - c.g) / s * sat, (c.r + c.g - 2. * c.b) / s * .5 * sat, log2(L + .02) * .11);
    float d[${CLUSTERS}];
    float near = 1e9;
    for (int i = 0; i < ${CLUSTERS}; i++) { vec3 e = f - uCentre[i]; d[i] = dot(e, e); near = min(near, d[i]); }
    int region = int(vRegion + .5);
    vec3 dyed = vec3(0.);
    float total = 0.;
    for (int i = 0; i < ${CLUSTERS}; i++) {
      float w = exp(-(d[i] - near) * 260.);
      if (w < .002) continue;
      int at = i * ${REGIONS} + region;
      int role = int(uRole[at >> 2][at & 3] + .5);
      vec3 ref = uRef[i];
      vec3 to = c;
      if (role == ${ROLE.skin}) {
        // The person's skin at the texel's light, with a little of the drawn face's own colour (lips, cheeks).
        float Lr = max(dot(ref, vec3(.2126, .7152, .0722)), .003);
        vec3 detail = clamp((c / max(ref, vec3(.004))) / max(L / Lr, .05), vec3(.5), vec3(2.));
        to = uPart[${ROLE.skin}] * clamp(L / Lr, .3, 1.8) * mix(vec3(1.), detail, .3);
      }
      else if (role > 0) to = uPart[role] * clamp(L / max(dot(ref, vec3(.2126, .7152, .0722)), .003), .22, 2.4);
      dyed += w * to;
      total += w;
    }
    diffuseColor.rgb = dyed / max(total, 1e-4);
  }
`,
};
