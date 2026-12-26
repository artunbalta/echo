/**
 * The village's forms (DECISIONS C41): houses, ruins, the well, the dock, the fields, the graveyard
 * and the boats, built from a `VillagePlan` and seated on the ground the terrain mesh is drawn from.
 *
 * THE BUDGET DECIDED THE SHAPE OF THIS FILE. An ordinary parcel already spends 103 of C16's 120 draw
 * calls before anyone lives on it (C31), so a village drawn the way the scatter draws a forest — one
 * mesh per class — would cost a call per kind of thing, twice over with shadows. Everything that
 * never moves is therefore ONE merged, non-indexed, vertex-coloured geometry: every house, every
 * grave, the dock, the fields, the well, in a single draw (plus its shadow). The boats are separate
 * because they will sail; the lit windows are separate because they change with the hour.
 *
 * THE ART BIBLE (§8): soft low-poly, flat-shaded, built things geometric. Every form here is boxes,
 * prisms and draped quads, flat-shaded by per-face normals, coloured from `PALETTE` and nowhere else.
 * The bible's carved-clay softness is the scatter's job; a house is a made thing and looks it.
 *
 * WHAT THE GROUND IS. Every form is seated with `frame.heightAtTile`, the one height function the
 * terrain mesh and the mover share. A house's floor is level with the HIGHEST ground under it, on a
 * stone plinth that reaches down to the lowest, so no corner of a floor is buried and nothing floats
 * on a slope.
 *
 * Coordinates: the plan is in planet-local metres (east, north). A local heading θ is three's
 * rotation.y = θ, because rotating +x by θ about y lands on (cos θ, 0, −sin θ), which is east-north
 * (cos θ, sin θ) once three's z is read as south.
 */

import * as THREE from "three";
import { BENCH, DYES, HOME, PLACEABLE, gravesOn, plotState, type Home, type Plot, type PlotState, type SettledParcel, type VillageStyle } from "@echo/planet";

import { PALETTE } from "../three/palette";
import type { WorldFrame } from "./PlanetWorld";

// ── a tiny flat-shaded mesher ────────────────────────────────────────────────────

type RGB = readonly [number, number, number];

const rgb = (hex: number): RGB => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};
const mix = (a: number, b: number, t: number): RGB => {
  const c = new THREE.Color(a).lerp(new THREE.Color(b), t);
  return [c.r, c.g, c.b];
};

/**
 * Non-indexed triangles with a normal and a colour per vertex: the same layout scatterGeometry.ts
 * merges into, so a village form could be handed to `deriveImpostor` one day without a conversion.
 */
export class Mesher {
  readonly positions: number[] = [];
  readonly normals: number[] = [];
  readonly colors: number[] = [];
  // Material coordinates in the building's own frame survive merging.
  readonly surface: number[] = [];
  finish = 0;
  constructor(private readonly mapped = false) {}
  private readonly m = new THREE.Matrix4();
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private readonly c = new THREE.Vector3();
  private readonly ab = new THREE.Vector3();
  private readonly ac = new THREE.Vector3();

  setTransform(m: THREE.Matrix4): void {
    this.m.copy(m);
  }

  get triangles(): number {
    return this.positions.length / 9;
  }

  tri(p: readonly number[], q: readonly number[], r: readonly number[], color: RGB): void {
    if (this.mapped) for (const pt of [p,q,r]) this.surface.push(pt[0],pt[1],pt[2],this.finish);
    this.a.set(p[0], p[1], p[2]).applyMatrix4(this.m);
    this.b.set(q[0], q[1], q[2]).applyMatrix4(this.m);
    this.c.set(r[0], r[1], r[2]).applyMatrix4(this.m);
    this.ab.subVectors(this.b, this.a);
    this.ac.subVectors(this.c, this.a);
    const n = this.ab.cross(this.ac).normalize();
    for (const v of [this.a, this.b, this.c]) {
      this.positions.push(v.x, v.y, v.z);
      this.normals.push(n.x, n.y, n.z);
      this.colors.push(color[0], color[1], color[2]);
    }
  }

  /** A quad, counter-clockwise seen from the side it faces. */
  quad(p: readonly number[], q: readonly number[], r: readonly number[], s: readonly number[], color: RGB): void {
    this.tri(p, q, r, color);
    this.tri(p, r, s, color);
  }

  /** An axis-aligned box in the current transform, centred at (x, y, z). */
  box(x: number, y: number, z: number, sx: number, sy: number, sz: number, color: RGB, top: RGB = color): void {
    const [x0, x1, y0, y1, z0, z1] = [x - sx / 2, x + sx / 2, y - sy / 2, y + sy / 2, z - sz / 2, z + sz / 2];
    this.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], color); // +x
    this.quad([x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0], color); // -x
    this.quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], top); // +y
    this.quad([x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], color); // -y
    this.quad([x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [x0, y0, z1], color); // +z
    this.quad([x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0], color); // -z
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.normals, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.colors, 3));
    if (this.mapped) g.setAttribute("surface", new THREE.Float32BufferAttribute(this.surface, 4));
    g.computeBoundingSphere();
    return g;
  }
}

// ── materials of the place ──────────────────────────────────────────────────────

interface Swatch {
  wall: RGB;
  timber: boolean;
  frame: RGB | null;
  roof: RGB;
  roofUnder: RGB;
}

function swatch(style: VillageStyle): Swatch {
  const wall =
    style.walls === "stone" ? mix(PALETTE.rockLight, PALETTE.sand, 0.25)
    : style.walls === "timber" ? rgb(PALETTE.wood)
    : mix(PALETTE.cloth, PALETTE.sand, 0.2);
  const frame = style.walls === "stone" ? null : style.walls === "timber" ? rgb(PALETTE.trunk) : rgb(PALETTE.wood);
  const roofHex =
    style.roof === "slate" ? PALETTE.rock
    : style.roof === "shingle" ? 0x9d4631
    : style.roof === "tile" ? PALETTE.clay
    : PALETTE.thatch;
  return { wall, timber: style.walls === "timber", frame, roof: rgb(roofHex), roofUnder: mix(roofHex, PALETTE.shadow, 0.55) };
}

const DOOR = rgb(PALETTE.trunk);
const GLASS = rgb(0x397080);
const STONE = rgb(0x9c8a77);
const STONE_OLD = mix(PALETTE.rock, PALETTE.lichen, 0.6);
const RUIN = rgb(0xb9a17a);
const DECK = rgb(PALETTE.woodLight);
const DECK_ALT = mix(PALETTE.woodLight, PALETTE.wood, 0.5);
const POST = rgb(PALETTE.trunk);
const SOIL = rgb(PALETTE.soil);
const GLOW = rgb(PALETTE.lantern);

/** Crops through a world year: sprouting, green, ripe, stubble. Seventy-three real hours a year (C24). */
export function cropColour(dayOfYear: number): RGB {
  const t = ((dayOfYear % 365) + 365) % 365 / 365;
  if (t < 0.3) return mix(PALETTE.soil, PALETTE.leafLight, t / 0.3);
  if (t < 0.55) return rgb(PALETTE.leaf);
  if (t < 0.75) return mix(PALETTE.leaf, PALETTE.thatch, (t - 0.55) / 0.2);
  return mix(PALETTE.thatch, PALETTE.soil, (t - 0.75) / 0.25);
}

// ── seating ─────────────────────────────────────────────────────────────────────

/** Ground height at a local point, metres above sea level (negative under water). */
const groundAt = (frame: WorldFrame, x: number, y: number): number => {
  const [tx, ty] = frame.fromLocalM(x, y);
  return frame.heightAtTile(tx, ty);
};

/** three's position of a local point at a given height. */
const sceneAt = (frame: WorldFrame, x: number, y: number, h: number, out = new THREE.Vector3()): THREE.Vector3 => {
  const [tx, ty] = frame.fromLocalM(x, y);
  return out.set(tx * frame.tileM, h, ty * frame.tileM);
};

/** The four corners of a rectangle along `heading`, `along` × `across`, centred at (x, y), local metres. */
function corners(x: number, y: number, heading: number, along: number, across: number): [number, number][] {
  const c = Math.cos(heading);
  const s = Math.sin(heading);
  const out: [number, number][] = [];
  for (const [a, b] of [[1, 1], [1, -1], [-1, -1], [-1, 1]] as const) {
    out.push([x + (c * a * along) / 2 - (s * b * across) / 2, y + (s * a * along) / 2 + (c * b * across) / 2]);
  }
  return out;
}

export const placement = (frame: WorldFrame, x: number, y: number, heading: number, h: number): THREE.Matrix4 =>
  new THREE.Matrix4().compose(sceneAt(frame, x, y, h), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), heading), new THREE.Vector3(1, 1, 1));

/** A small deterministic stream for the cosmetic variation a plot carries (door side, window count). */
function variation(key: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619) >>> 0;
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0;
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

// ── the forms ───────────────────────────────────────────────────────────────────

const STOREY_M = 2.6;

// The seed has an independent architectural stream. Furniture and entry
// points are shared with the server and must keep using the old stream.
function ridgeTiles(m:Mesher,y:number,width:number,colour:RGB) {
  const count=Math.ceil(width/.46);
  for(let k=0;k<count;k++) {
    const z=width*(k/count-.5),step=width/count;
    const arc=(j:number,r:number,z:number)=>[r*Math.cos(j*Math.PI/6),y+r*Math.sin(j*Math.PI/6)-.045,z];
    for(let j=0;j<6;j++){
      m.quad(arc(j,.168,z),arc(j+1,.168,z),arc(j+1,.143,z+step),arc(j,.143,z+step),colour);
      m.quad(arc(j,.168,z),arc(j,.132,z),arc(j+1,.132,z),arc(j+1,.168,z),POST);
    }
  }
}

/** Ivy runners along the boards. Their bases and the rail beneath are
 * fixed in plot coordinates, and stay on the wall through a cutaway. */
function trailingIvy(m:Mesher,d:number,w:number,height:number,r:()=>number) {
  const side=r()<.5?1:-1;
  const x=-d*.5-.205;
  const z=(w*.5-.22)*side;
  const dark=rgb(0x354721);
  const top=height-.32;
  for(let line=0;line<7;line++){
    const u=line*.177;
    const length=(line<2?height-.25:.19+r()*.65);
    const root=(h:number)=>[x-.072*Math.sin(8*h+line),top-h,z-side*(u+.094*Math.sin(line*12+h*4))];
    const n=Math.ceil(length*8);
    for(let j=0;j<n;j++){
      const h=j*.121;
      const base=root(h),b=root(h+.124);
      m.tri(base,b,[b[0],b[1],b[2]+.028],dark);
      for(const polarity of [-1,1]) {
        const endZ=base[2]+polarity*(.048+r()*.14),endY=base[1]-.06-.13*r();
        const mid=(base[2]+endZ)*.5, y=(base[1]+endY)*.5;
        const tip=[base[0]-.087,endY,endZ],a=[base[0]-.12,y+.028,mid-.091],c=[base[0]-.083,y+.03,mid+.091];
        const color=mix(0x284524,0x88943d,r()*.9);
        m.tri(base,tip,c,color);
        m.tri(base,a,tip,color);
      }
    }
  }
}

function roofLight(m:Mesher,glow:Mesher,side:number,z:number,end:number,ridge:number,slope:number,lit:boolean,trim:RGB) {
  const x=side*(end-.73);
  const floor=ridge-Math.abs(x)*slope;
  const e=floor+.76, top=e+.42;
  const p=(u:number,v:number,h:number)=>[x+side*u,h,z+side*v];
  m.finish=2;
  for(const a of [-1,1]){
    const near=p(0,a*.71,floor-.02), high=p(0,a*.71,e), rear=p(-.76/slope,a*.71,e);
    if(a>0)m.tri(near,high,rear,DECK_ALT);
    else m.tri(near,rear,high,DECK_ALT);
  }
  m.finish=0;
  m.box(x-side*.04,floor+.35,z,.12,.84,1.42,POST);
  m.tri(p(0,-.71,e),p(0,0,top),p(0,.71,e),trim);
  m.finish=5;
  m.box(x+side*.03,floor+.365,z,.042,.63,1.02,GLASS);
  if(lit)glow.box(x+side*.051,floor+.365,z,.02,.55,.97,GLOW);
  m.finish=0;
  for(const q of [-.55,0,.55])m.box(x+side*.076,floor+.368,z+q,.085,.72,.055,DECK);
  for(const dy of [.032,.36,.71])m.box(x+side*.08,floor+dy,z,.19,.069,1.22,DECK);
  for(const a of [-1,1]){
    const u=-(top-floor)/slope;
    const A=p(.24,0,top+.04),B=p(.24,a*.86,e-.024),C=p(u,a*.86,e-.024),D=p(u,0,top+.04);
    m.finish=3;
    if(a>0)m.quad(A,B,C,D,DECK_ALT);
    else m.quad(A,D,C,B,DECK_ALT);
    m.finish=0;
    const T=p(.24,0,top-.084),U=p(.24,a*.86,e-.138);
    if(a>0)m.quad(A,T,U,B,POST);
    else m.quad(A,B,U,T,POST);
  }
}

// Slightly cupped leaves, flower heads, trailing runners below the sill.
function windowBox(m:Mesher,x:number,y:number,z:number,face:number,r:()=>number) {
  const point=(u:number,v:number,h:number)=>[x+u*face,y+h,z+v*face];
  const clay=[0xab5636,0x865031,0x973f2a][Math.floor(r()*3)];
  const poppy=rgb([0xf9d275,0xf25d47,0xffecb6][Math.floor(r()*3)]);
  m.box(x+face*.248,y-.541,z,.237,.217,.98,rgb(clay),SOIL);
  m.box(x+face*.246,y-.457,z,.264,.056,1.034,rgb(clay+0x130d09),SOIL);
  for(let i=0;i<19;i++){
    const v=(r()-.5)*.94,h=-.42+r()*.23;
    const origin=point(.23,v,-.44);
    const mid=point(.294+r()*.09,v,h);
    const tip=point(.38+r()*.123,v+r()*.15-.078,h-.2*r());
    const left=point(.345,v-.059,h-.041),right=point(.345,v+.065,h-.023);
    m.tri(origin,mid,left,rgb(0x42632c));m.tri(origin,right,mid,rgb(0x345223));
    m.tri(left,mid,tip,rgb(0x809238));m.tri(mid,right,tip,rgb(0x63802a));
    if(i%3===0)for(let k=0;k<6;k++){
      const petal=(j:number)=>point(.389,v+Math.cos(j*1.047)*.046,h+Math.sin(j*1.047)*.053);
      m.tri(mid,petal(k+1),petal(k),poppy);
    }
  }
}

/**
 * One house in its own frame: +x is the way the door faces (the plot's depth), z is across (its
 * width), the floor is y = 0. Lit windows go to `glow`, which only a lived-in house gets.
 */
function house(m: Mesher, glow: Mesher, plot: Plot, state: PlotState, sw: Swatch, pitch: number, skirt: number, seed: string, doorAt?: number): { door: number; hearth: number } {
  const d = plot.depthM;
  const w = plot.widthM;
  const r = variation(`${seed}/plot/${plot.index}`);
  // The stone skirt every house stands on, down to the lowest ground under it.
  m.finish = 1;
  m.box(0, -skirt / 2 + 0.12, 0, d + 0.25, skirt + 0.24, w + 0.25, STONE);

  if (state === "foundation") {
    // Only the footing is left: a low ring of stones in the grass.
    for (const [x, z, sx, sz] of [[d / 2, 0, 0.4, w], [-d / 2, 0, 0.4, w], [0, w / 2, d, 0.4], [0, -w / 2, d, 0.4]] as const) {
      m.box(x, 0.3, z, sx, 0.36, sz, STONE_OLD);
    }
    return { door: 0, hearth: 0 };
  }
  if (state === "ruin") {
    // Walls fallen to uneven stumps, one side open, no roof.
    const open = Math.floor(r() * 4);
    const sides = [[d / 2, 0, 0.35, w], [-d / 2, 0, 0.35, w], [0, w / 2, d, 0.35], [0, -w / 2, d, 0.35]] as const;
    sides.forEach(([x, z, sx, sz], i) => {
      const h = i === open ? 0.35 : 0.6 + r() * 1.3;
      const n = Math.ceil(Math.max(sx,sz)/.82);
      for(let j=0;j<n;j++) {
        const t=(j+.5)/n-.5, dx=sx>sz?t*sx:0, dz=sx>sz?0:t*sz;
        const top=h*(.56+.45*r());
        m.box(x+dx,top/2,z+dz,sx>sz?sx/n:sx,top,sz>sx?sz/n:sz,RUIN);
        if(r()<.65) m.box(x+dx,top,z+dz,sx>sz?sx/n+.025:sx+.06,.074,sz>sx?sz/n+.025:sz+.06,STONE_OLD);
      }
    });
    m.box(0.3, 0.12, 0, d * 0.8, 0.18, 0.22, mix(PALETTE.trunk, PALETTE.humus, 0.5)); // the fallen ridge beam
    return { door: 0, hearth: 0 };
  }

  const H = STOREY_M * plot.storeys;
  // Independent stream: painting a shutter must never move the door.
  const tint=variation(seed+"/paint/"+plot.index);
  const detail=variation(seed+"/architecture/"+plot.index);
  const limewash=detail()<.43;
  const wash=limewash?rgb([0xf0ddae,0xd99b67,0xcee2da,0xe3cfb1][Math.floor(detail()*4)]):sw.timber ? rgb([0xe5b47a,0xa4c9c2,0xe0cb9d,0xc58966,0xdbd8b4][Math.floor(tint()*5)]) : sw.wall;
  const trim=rgb([0x336a66,0x8e4630,0x455d68,0x67744d,0x78452c,0xa8895e][(Math.floor(tint()*6)+plot.index)%6]);
  const lime=rgb(0xf0d7a2);
  const cladding=limewash?6:sw.timber?2:sw.frame?6:1;
  m.finish = cladding+H*.01;
  m.box(0,H/2,0,d,H,w,wash);
  m.finish=0;

  // Timber framing: corner posts, and a rail at every storey line.
  if (sw.frame) {
    for (const [x, z] of [[d / 2, w / 2], [d / 2, -w / 2], [-d / 2, w / 2], [-d / 2, -w / 2]] as const) {
      m.box(x, H / 2, z, 0.2, H, 0.2, sw.frame);
    }
    for (let k = 1; k <= plot.storeys; k++) {
      const y = k * STOREY_M - 0.1;
      m.box(d / 2 + 0.03, y, 0, 0.08, 0.16, w, sw.frame);
      m.box(-d / 2 - 0.03, y, 0, 0.08, 0.16, w, sw.frame);
    }
  }

  // The roof: a gable whose ridge runs across, so the eaves are over the door.
  const ov = .39+detail()*.22;
  pitch*=.92+.18*detail();
  const rise = (d / 2) * Math.tan(pitch);
  const drop = ov * Math.tan(pitch);
  const zE = w / 2 + ov * 0.7;
  const ridge = H + rise;
  const eave = H - drop;
  const t = 0.14; // thickness
  const end=d/2+ov;
  ridgeTiles(m,ridge,2*zE+.14,mix(0xc45f35,0x652817,detail()*.57));
  const soffit=rgb(0x423025);
  for(const side of [-1,1]) {
    m.box(side*end,eave-.09,0,.12,.21,2*zE+.04,soffit);
    m.box(side*(end+.079),eave-.093,0,.116,.108,2*zE+.068,rgb(0x554437));
    for(let q=0;q<Math.ceil(w*.89);q++)m.box(side*(end+.136),eave-.092,(q+.5)*w/Math.ceil(w*.89)-w*.5,.031,.114,.037,POST);
    m.box(side*end,eave-.025,0,.135,.054,2*zE+.05,DECK);
    for(let z=-w/2+.14;z<w/2;z+=.68)
      m.box(side*(d/2+.195),eave-.17,z,.46,.13,.115,POST);
    m.box(0,H-.075,side*w/2,d,.17,.15,POST);
    m.box(0,H+rise*.44,side*w/2,.17,rise*.93,.16,POST);
    for(const dir of [-1,1]){
      const z=side*(zE+.004);
      const a=[0,ridge,z], b=[dir*end,eave,z], c=[dir*end,eave-.18,z], e=[0,ridge-.18,z];
      if(side*dir<0) m.quad(a,b,c,e,POST);
      else m.quad(e,c,b,a,POST);
    }
    for(const a of [-1,1]) m.box(a*d*.31,1.31,side*(w/2+.02),.13,2.51,.1,POST);
  }
  m.finish=3;
  const fired=rgb([0x9f4126,0x713b27,0x81432a,0xb66b45,0x74473b][plot.index%5]);
  // Top faces, then their undersides a thickness lower.
  m.quad([d / 2 + ov, eave, zE], [d / 2 + ov, eave, -zE], [0, ridge, -zE], [0, ridge, zE], fired);
  m.quad([-d / 2 - ov, eave, -zE], [-d / 2 - ov, eave, zE], [0, ridge, zE], [0, ridge, -zE], fired);
  m.finish=0;
  m.quad([d / 2 + ov, eave - t, -zE], [d / 2 + ov, eave - t, zE], [0, ridge - t, zE], [0, ridge - t, -zE], sw.roofUnder);
  m.quad([-d / 2 - ov, eave - t, zE], [-d / 2 - ov, eave - t, -zE], [0, ridge - t, -zE], [0, ridge - t, zE], sw.roofUnder);
  m.finish=cladding;
  // The gables, in the wall's own colour.
  m.tri([d / 2, H, w / 2], [0, ridge - t, w / 2], [-d / 2, H, w / 2], wash);
  m.tri([-d / 2, H, -w / 2], [0, ridge - t, -w / 2], [d / 2, H, -w / 2], wash);

  m.finish=0;
  // The door, on the front, and the windows: both faces, every storey.
  const drawn = (r() - 0.5) * (w * 0.4), doorZ = doorAt ?? drawn;
  m.box(d / 2 + 0.04, 0.95, doorZ, 0.1, 1.9, 0.95, DOOR);
  const lit = state === "lived";
  const roofDetail=variation(seed+"/roof/"+plot.index);
  const backLights=Array.from({length:plot.storeys},()=> (r()-.5)*w*.5);
  const cz = (r() < 0.5 ? 1 : -1) * (w / 2 - 0.8);
  if(lit && w>4.3 && roofDetail()<.72)trailingIvy(m,d,w,H,roofDetail);
  if (w>4.35 && rise>1.04 && (end-.73)*Math.tan(pitch)>1.04 && roofDetail()<.69 && (!limewash || plot.storeys>1)) {
    roofLight(m,glow,-1,-Math.sign(cz)*w*.196,end,ridge,Math.tan(pitch),lit,trim);
    if(w>6.1 && detail()<.54)roofLight(m,glow,1,-w*.216,end,ridge,Math.tan(pitch),lit,trim);
  }
  // Recessed timber panels and bronze strap hinges.
  for(let k=0;k<6;k++)m.box(d*.5+.096,.96,doorZ+(k-2.5)*.153,.032,1.82,.143,mix(0x572f1e,0x97603a,detail()));
  for(const height of [.32,1.56])m.box(d*.5+.126,height,doorZ-.31,.026,.058,.37,rgb(0x382d20));
  for(const s of [-1,1]) {
    m.box(d/2+.07,1,doorZ+s*.55,.16,2.04,.11,POST);
    m.box(d/2+.1,1+s*.56,doorZ,.035,.104,.92,DECK_ALT);
  }
  m.box(d/2+.083,2,doorZ,.21,.16,1.32,trim);
  m.box(d/2+.145,.94,doorZ+.31,.085,.091,.091,rgb(0xe0a339));
  m.box(d/2+.27,.14,doorZ,.49,.22,1.24,STONE,DECK);
  m.box(d/2+.14,1.81,doorZ-.78,.32,.073,.11,POST);
  m.box(d/2+.26,1.626,doorZ-.78,.157,.303,.157,DOOR);
  if(lit) glow.box(d/2+.26,1.63,doorZ-.78,.17,.208,.17,GLOW);
  const window = (x: number, y: number, z: number, face: 1 | -1) => {
    m.box(x,y,z,.10,1.05,1.02,POST);
    m.finish=5;
    m.box(x+face*.05,y,z,.05,.9,.84,GLASS);
    m.finish=0;
    if (lit) glow.box(x+face*.073,y,z,.02,.87,.82,GLOW);
    for(const dir of [-1,1]){
      m.box(x+face*.045,y,z+dir*.731,.112,1.088,.412,trim);
      m.box(x+face*.093,y,z+dir*.731,.026,.95,.321,POST);
      for(let n=-5;n<=5;n++){
        const v=z+dir*.731, h=y+n*.085;
        m.quad([x+face*.11,h+.039,v-face*.16],[x+face*.11,h+.039,v+face*.16],
          [x+face*.143,h-.035,v+face*.16],[x+face*.143,h-.035,v-face*.16],trim);
      }
      m.box(x+face*.092,y,z+dir*.467,.105,1.06,.071,lime);
      m.box(x+face*.105,y-.738,z+dir*.411,.215,.27,.086,POST);
      m.box(x+face*.095,y+dir*.51,z,.16,.073,1.09,lime);
      for(const dy of [-.31,.31]) m.box(x+face*.107,y+dy,z+dir*.71,.032,.06,.34,POST);
    }
    m.box(x+face*.091,y,z,.04,.94,.046,lime);
    m.box(x+face*.091,y+.068,z,.04,.052,.86,lime);
    m.box(x+face*.14,y-.601,z,.32,.128,1.24,trim);
    if(lit&&detail()<.61)windowBox(m,x,y,z,face,detail);
  };
  for (let k = 0; k < plot.storeys; k++) {
    const y = k * STOREY_M + 1.45;
    const zs = k === 0 ? [doorZ + (doorZ > 0 ? -1.6 : 1.6)] : [-w / 4, w / 4];
    for (const z of zs) if (Math.abs(z) < w / 2 - 0.5) window(d / 2 + 0.04, y, z, 1);
    const rear=backLights[k];
    const backs=w>5.24?[-w*.232+rear*.13,w*.224+rear*.074]:[rear*.66];
    for(const z of backs)window(-d*.5-.04,y,z,-1);
    for(const side of [-1,1]) {
      if(d<3.2 || (k>0&&detail()<.38))continue;
      const z=side*(w*.5+.062);
      m.box(0,y,z,1.26,1.265,.126,POST);
      m.finish=5;
      m.box(0,y,z+side*.07,1.08,1.11,.033,GLASS);
      if(lit)glow.box(0,y,z+side*.085,1.036,1.07,.015,GLOW);
      m.finish=0;
      for(const x of [-.56,0,.56])m.box(x,y,z+side*.12,.048,1.18,.08,lime);
      for(const dy of [-.58,.1,.58])m.box(0,y+dy,z+side*.109,1.15,.048,.075,lime);
      m.box(0,y-.676,z+side*.093,1.53,.14,.33,STONE,DECK);
      m.box(0,y+.728,z+side*.117,1.48,.13,.39,POST,trim);
    }
  }

  // Hand-built details all live in the existing opaque draw. No extra
  // colliders in the street or across the door, including on a narrow plot.
  for(const side of [-1,1]){
    const wall=side*(w/2+.041);
    if (rise>.72) {
      const high=H+rise*.35;
      m.box(0,high,wall,.77,.49,.11,DOOR);
      for(let k=-2;k<=2;k++) m.box(0,high+k*.083,wall+side*.061,.79,.041,.09,DECK);
    }
    // Rain chain at the corner, going from the gutter down to a stone pad.
    const lineX=side*(d*.5-.14),lineZ=side*(w*.5+.112);
    m.box(lineX,eave*.5,lineZ,.092,eave,.086,POST);
    for(const y of [.29,eave-.25])m.box(lineX,y,lineZ,.124,.07,.122,DECK);
    m.box(lineX,.034,lineZ,.36,.11,.33,STONE);
  }
  if(lit && w>4.6){
    const awning=tint()>.36;
    const front=awning?1:-1;
    const center=awning?doorZ:0;
    const span=awning?1.22:Math.min(2.5,w*.39);
    const reach=awning?1.1:.86;
    const top=awning?2.36:2.18;
    const shade=awning?trim:rgb(0xa6713e);
    const edge=front*(d*.5+reach);
    const count=awning?7:9;
    for(let i=0;i<count;i++){
      const z=center+span*(i*2/count-1),endZ=z+2*span/count;
      const fabric=awning && i%2?shade:awning?rgb(0xe8c493):mix(0x663d21,0xaf7540,detail());
      const from=front*d*.5;
      const a=[from,top,z],b=[from,top,endZ],c=[edge,top-.28,endZ],e=[edge,top-.28,z];
      if(front>0)m.quad(a,b,c,e,fabric);
      else m.quad(e,c,b,a,fabric);
      const hem=top-.402;
      const f=[edge,hem,z],g=[edge,hem,endZ],mid=[edge,hem-.061,(z+endZ)*.5];
      if(front>0){m.quad(f,g,c,e,fabric);m.tri(mid,g,f,fabric);}
      else {m.quad(e,c,g,f,fabric);m.tri(f,g,mid,fabric);}
    }
    m.box(edge,top-.318,center,.052,.071,span*2+.17,POST);
    for (const side of [-1,1]) {
      const z=center+side*span;
      m.box(front*(d*.5+reach*.5),top-.363,z,reach,.092,.094,POST);
      m.box(front*(d*.5+.092),top-.47,z,.156,.42,.13,POST);
    }
  }

  // A chimney through the back slope, near one gable. An emptied house keeps its chimney cold.
  const cx = -d / 4;
  const roofAt = ridge - (Math.abs(cx) / (d / 2)) * rise;
  m.finish=1;
  m.box(cx, (roofAt + ridge + 0.9) / 2, cz, 0.7, ridge + 0.9 - roofAt + 0.4, 0.7, STONE, STONE);
  m.finish=1;
  m.box(cx,ridge+.95,cz,.79,.25,.79,STONE);
  m.finish=0;
  m.box(cx,ridge+1.095,cz,.9,.08,.9,POST);
  for(const side of [-1,1]){
    const x=cx+side*.166,h=ridge+1.145;
    for(let i=0;i<10;i++){
      const v=(k:number,r:number,u:number)=>[x+r*Math.cos(k*Math.PI/5),h+u,cz+r*Math.sin(k*Math.PI/5)];
      m.quad(v(i,.16,0),v(i,.122,.31),v(i+1,.122,.31),v(i+1,.16,0),rgb(0x8b4430));
      m.quad(v(i,.154,.285),v(i,.154,.349),v(i+1,.154,.349),v(i+1,.154,.285),rgb(0xaa5738));
      m.tri(v(i,.15,.329),[x,h+.327,cz],v(i+1,.15,.329),rgb(0x241913));
    }
  }
  return { door: doorZ, hearth: cz };
}

/** A house of the village's own make, somewhere the village has none today (C145): its size, and how it is told from the rest. */
export interface Addition {
  key: string;
  /** Its paint and its roof, out of the village's own. */
  tone: number;
  depthM: number;
  widthM: number;
  storeys: 1 | 2;
  /** Across, from its middle to its door, to the left as one comes out. */
  door: number;
  style?: Partial<VillageStyle>;
  /** How far the stone it stands on goes down, metres. */
  skirtM: number;
  more?: "sign" | "bell" | "stage";
}

/** The house in its own frame, standing on y = 0 with its door toward +x: the walls, and the lit windows. */
export function additionForms(style: VillageStyle, a: Addition): { built: THREE.BufferGeometry; glow: THREE.BufferGeometry } {
  const as = { ...style, ...a.style }, sw = swatch(as), m = new Mesher(true), glow = new Mesher(), d = a.depthM, w = a.widthM;
  if (a.more === "stage") {
    // Boards on posts, with cloths over them: where something is held for a day.
    m.finish = 4;
    m.box(0, 0.32, 0, d, 0.16, w, DECK);
    m.finish = 2;
    for (const x of [-d / 2 + 0.2, d / 2 - 0.2]) for (const z of [-w / 2 + 0.2, w / 2 - 0.2]) m.box(x, -a.skirtM / 2 + 0.2, z, 0.22, a.skirtM + 0.4, 0.22, POST);
    m.box(d / 2 + 0.25, 0.12, 0, 0.5, 0.16, 1.6, DECK_ALT);
    for (const z of [-w / 2 + 0.2, 0, w / 2 - 0.2]) m.box(-d / 2 + 0.2, 1.9, z, 0.13, 3.2, 0.13, POST);
    m.finish = 0;
    m.box(-d / 2 + 0.2, 3.44, 0, 0.12, 0.12, w - 0.2, POST);
    [0xc4512f, 0xe7c46a, 0x3f7f86, 0xe7dcc2].forEach((hex, i) => m.box(-d / 2 + 0.28, 2.62, (i - 1.5) * ((w - 0.6) / 4), 0.04, 1.5, (w - 0.6) / 4 - 0.12, rgb(hex)));
    return { built: m.geometry(), glow: glow.geometry() };
  }
  const at = house(m, glow, { index: a.tone, x: 0, y: 0, facing: 0, depthM: d, widthM: w, storeys: a.storeys, households: [] }, "lived", sw, as.pitch, a.skirtM, a.key, -a.door), H = STOREY_M * a.storeys;
  if (a.more === "sign") {
    m.finish = 2;
    m.box(d / 2 + 0.12, STOREY_M + 0.18, at.door, 0.08, 0.62, 2.5, POST);
    m.finish = 0;
    m.box(d / 2 + 0.17, STOREY_M + 0.18, at.door, 0.05, 0.44, 2.28, rgb(0xe7c46a));
  } else if (a.more === "bell") {
    const ridge = H + (d / 2) * as.pitch;
    m.finish = 1;
    m.box(0, ridge + 0.5, 0, 1.5, 2.4, 1.5, sw.wall);
    m.finish = 0;
    for (const x of [-0.62, 0.62]) for (const z of [-0.62, 0.62]) m.box(x, ridge + 2.3, z, 0.2, 1.3, 0.2, POST);
    m.box(0, ridge + 2.2, 0, 0.5, 0.6, 0.5, rgb(0xc79a3d));
    m.finish = 3;
    const e = ridge + 2.92, top: [number, number, number] = [0, ridge + 4.5, 0], c = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([x, z]) => [x * 1.02, e, z * 1.02] as [number, number, number]);
    for (let i = 0; i < 4; i++) m.tri(c[i]!, c[(i + 1) % 4]!, top, sw.roof);
  }
  return { built: m.geometry(), glow: glow.geometry() };
}

/** The well on the green: a stone ring, two posts, a little roof. */
function well(m: Mesher, sw: Swatch): void {
  m.finish=1;
  for(let row=0;row<4;row++)for(let i=0;i<16;i++){
    const point=(edge:number,h:number,r:number):RGB=>{
      const a=(i+row*.5+edge)*Math.PI/8;
      return [Math.cos(a)*r,row*.204+h,Math.sin(a)*r];
    };
    const r=row===3?1.04:.99;
    const a=point(0,0,r),b=point(.99,0,r),c=point(.99,.202,r),d=point(0,.202,r);
    const e=point(0,0,.64),f=point(.99,0,.64),g=point(.99,.202,.64),h=point(0,.202,.64);
    m.quad(a,d,c,b,STONE);m.quad(f,g,h,e,STONE);m.quad(d,h,g,c,STONE);m.quad(e,h,d,a,STONE);
  }
  m.finish=2;
  m.box(0,1.55,0,.09,.09,1.88,POST);
  m.box(.04,1.112,0,.024,.89,.024,POST);
  m.box(0,1.53,.94,.065,.42,.048,POST);
  m.box(0,1.34,1.035,.067,.065,.21,POST);
  m.box(0,2.41,0,.13,.14,2.14,POST);
  m.box(0, 1.1, 0.75, 0.14, 2.2, 0.14, POST);
  m.box(0, 1.1, -0.75, 0.14, 2.2, 0.14, POST);
  m.finish=3;
  m.quad([0.7, 2.0, 1.0], [0.7, 2.0, -1.0], [0, 2.5, -1.0], [0, 2.5, 1.0], sw.roof);
  m.quad([-0.7, 2.0, -1.0], [-0.7, 2.0, 1.0], [0, 2.5, 1.0], [0, 2.5, -1.0], sw.roof);
  m.finish=0;
}

// ── the whole village ───────────────────────────────────────────────────────────

export interface VillageForms {
  built: THREE.BufferGeometry;
  glow: THREE.BufferGeometry;
  /**
   * House footprints for the mover, local metres: centre, heading, half extents. A house's also says
   * which plot it is, what state it is in, where its floor is, and — in the house's own frame, `z`
   * across as it is drawn — where its doorway and its chimney are (C54: the room inside is built round them).
   */
  footprints: {
    x: number;
    y: number;
    heading: number;
    halfAlong: number;
    halfAcross: number;
    house?: { plot: number; state: PlotState; floor: number; door: number; hearth: number; depthM: number; widthM: number };
  }[];
  triangles: number;
}

/** A family's paint, by household. Muted, and never violet (§8). */
export const BOAT_PAINT = [0x4e6d7a, 0x7a4a3a, 0x5d6b4a, 0x6b6a5a, 0x8a6a3a] as const;

/**
 * A small open boat in its own frame: +x is the bow. Four and a half metres, flat-bottomed. Drawn by
 * the villagers layer, which moves it; the moorings are `mooringsOn`'s, in @echo/planet, so the
 * drawing and the schedule cannot disagree about which boat is whose.
 */
export function boatForm(): THREE.BufferGeometry {
  const m = new Mesher();
  // Stations along a carvel-built skiff. The chines narrow at the water,
  // with a raked stem and a nearly square transom. +X is still forward.
  const shell = rgb(0xc9824b), dark = rgb(0x71462f), lip = rgb(0xffda85);
  const paint = [rgb(0x96704e),rgb(0xc7bdb0),rgb(0xeee0cb),rgb(0xd8bd9f),rgb(0x9a3f28)];
  const layers = [-.145,.012,.146,.286,.434,.495];
  const n = 24;
  const point = (i:number, side:number, j:number, inner=0):RGB => {
    const t=i/n,v=j/5;
    const beam=(.61+.21*Math.sin(Math.PI*t)-.61*t**3.4)*(.59+.41*Math.sqrt(v));
    const x=-2.05+4.65*t+(.17-.46*t**3)*(1-v);
    const lift=.116*(1-t)**6+.275*t**6;
    return [x,layers[j]+lift,side*Math.max(.012,beam-inner)];
  };
  for(const side of [-1,1]){
    const face=(a:RGB,b:RGB,c:RGB,d:RGB,col:RGB)=>{
      if(side>0)m.quad(a,b,c,d,col);else m.quad(d,c,b,a,col);
    };
    for(let i=0;i<n;i++){
      const k=i+1;
      for(let j=0;j<5;j++){
        face(point(i,side,j),point(k,side,j),point(k,side,j+1),point(i,side,j+1),paint[j]);
        if(j>=1)face(point(i,side,j+1,.055),point(k,side,j+1,.055),point(k,side,j,.055),point(i,side,j,.055),j%2?shell:dark);
      }
      face(point(i,side,5),point(k,side,5),point(k,side,5,.074),point(i,side,5,.074),lip);
      if(side===1) {
        m.quad(point(i,1,1),point(k,1,1),point(k,-1,1),point(i,-1,1),dark);
        m.quad(point(i,1,0),point(i,-1,0),point(k,-1,0),point(k,1,0),shell);
      }
    }
  }
  for(const i of [0,n]){
    const side=i===0?1:-1;
    for(let j=0;j<5;j++){
      m.quad(point(i,-side,j),point(i,side,j),point(i,side,j+1),point(i,-side,j+1),paint[j]);
      m.quad(point(i,-side,j+1),point(i,side,j+1),point(i,side,j),point(i,-side,j),shell);
    }
  }
  for (const i of [4,10,16]) {
    const [x,,beam]=point(i,1,4);
    m.box(x,.394,0,.29,.055,beam*2-.045,shell,lip);
    m.box(x,.22,0,.11,.334,.15,dark);
  }
  for(const side of [-1,1]){
    m.box(-.32,.46,side*.46,2.46,.047,.048,lip);
    m.box(-1.48,.46,side*.46,.63,.058,.164,shell);
    m.box(.02,.532,side*.74,.088,.136,.087,dark);
  }
  return m.geometry();
}

/**
 * The stranger's own raft (C47, C57): six driftwood logs side by side, lashed across with two beams,
 * bow toward +x like the village boat. Each log is a slightly different grey-brown, as driftwood is.
 */
export function raftForm(): THREE.BufferGeometry {
  const m = new Mesher();
  const L = 3.0;
  const W = 0.29;
  for (let i = 0; i < 6; i++) {
    const c = mix(PALETTE.wood, PALETTE.shadow, 0.12 + 0.07 * ((i * 5) % 3));
    m.box((i % 2) * 0.12 - 0.06, 0.12, (i - 2.5) * W, L - (i === 0 || i === 5 ? 0.3 : 0), 0.24, W - 0.02, c);
  }
  const lash = rgb(PALETTE.woodLight);
  m.box(-0.9, 0.26, 0, 0.16, 0.06, W * 6 + 0.06, lash);
  m.box(0.9, 0.26, 0, 0.16, 0.06, W * 6 + 0.06, lash);
  return m.geometry();
}

/** The raft's mast and square sail (C57): drawn only while the raft is under sail. */
export function sailForm(): THREE.BufferGeometry {
  const m = new Mesher();
  m.box(0.35, 1.25, 0, 0.08, 2.3, 0.08, rgb(PALETTE.woodLight));
  m.box(0.4, 2.2, 0, 0.06, 0.06, 1.7, rgb(PALETTE.woodLight));
  const cloth = mix(PALETTE.cloth, PALETTE.sand, 0.35);
  m.quad([0.44, 0.75, 0.8], [0.44, 2.15, 0.8], [0.44, 2.15, -0.8], [0.44, 0.75, -0.8], cloth);
  m.quad([0.42, 0.75, -0.8], [0.42, 2.15, -0.8], [0.42, 2.15, 0.8], [0.42, 0.75, 0.8], cloth);
  return m.geometry();
}

/**
 * A stranger's own house (C59), in its own frame: the floor's middle at the origin, the door toward
 * +x, the house's left (`v`) toward −z, as `homeLayer` turns it by its facing. Three pieces, so the
 * roof can be lifted off while the stranger is inside and the furniture rebuilt alone:
 *
 * - the shell: stakes and string, or the foundation, the walls and the door, by stage;
 * - the roof;
 * - what is set down inside.
 */
export function homeForms(home: Home, cutM?: number): { shell: THREE.BufferGeometry; roof: THREE.BufferGeometry | null; furniture: THREE.BufferGeometry | null } {
  const D = HOME.depthM;
  const W = HOME.widthM;
  const T = HOME.wallM;
  // Cut down to `cutM` while the stranger is inside, so the camera behind them sees over the walls.
  const H = cutM ?? HOME.wallHeightM;
  const wood = rgb(PALETTE.wood);
  const light = rgb(PALETTE.woodLight);
  const stone = mix(PALETTE.rockLight, PALETTE.sand, 0.2);
  const s = new Mesher();
  if (home.stage === 0) {
    for (const [x, z] of [[D / 2, W / 2], [D / 2, -W / 2], [-D / 2, W / 2], [-D / 2, -W / 2]]) s.box(x, 0.3, z, 0.06, 0.6, 0.06, wood);
    const string = mix(PALETTE.cloth, PALETTE.sand, 0.6);
    s.box(D / 2, 0.45, 0, 0.015, 0.015, W, string);
    s.box(-D / 2, 0.45, 0, 0.015, 0.015, W, string);
    s.box(0, 0.45, W / 2, D, 0.015, 0.015, string);
    s.box(0, 0.45, -W / 2, D, 0.015, 0.015, string);
  } else {
    // The foundation: a stone footing round the edge, and a boarded floor inside it.
    s.box(D / 2 - T / 2, 0.1, 0, T, 0.24, W, stone);
    s.box(-D / 2 + T / 2, 0.1, 0, T, 0.24, W, stone);
    s.box(0, 0.1, W / 2 - T / 2, D - 2 * T, 0.24, T, stone);
    s.box(0, 0.1, -W / 2 + T / 2, D - 2 * T, 0.24, T, stone);
    s.box(0, 0.11, 0, D - 2 * T, 0.02, W - 2 * T, mix(PALETTE.wood, PALETTE.woodLight, 0.4));
  }
  if (home.stage >= 2) {
    const wall = home.colours.walls ? rgb(DYES[home.colours.walls]!.hex) : mix(PALETTE.woodLight, PALETTE.sand, 0.35);
    const y = 0.22 + H / 2;
    const gap = HOME.doorM;
    // The back wall, the two sides, and the front either side of the doorway, with a lintel over it.
    s.box(-D / 2 + T / 2, y, 0, T, H, W, wall);
    s.box(0, y, W / 2 - T / 2, D, H, T, wall);
    s.box(0, y, -W / 2 + T / 2, D, H, T, wall);
    const side = (W - gap) / 2;
    s.box(D / 2 - T / 2, y, gap / 2 + side / 2, T, H, side, wall);
    s.box(D / 2 - T / 2, y, -gap / 2 - side / 2, T, H, side, wall);
    if (cutM === undefined) s.box(D / 2 - T / 2, 0.22 + H - 0.2, 0, T, 0.4, gap, wall);
  }
  if (home.stage >= 4 && cutM === undefined) {
    // The door, standing open against the wall inside: hinged at the left of the doorway.
    const door = home.colours.door ? rgb(DYES[home.colours.door]!.hex) : wood;
    s.box(D / 2 - T - HOME.doorM / 2 + 0.05, 0.22 + (H - 0.42) / 2, -HOME.doorM / 2 - 0.04, HOME.doorM - 0.1, H - 0.42, 0.05, door);
  }
  let roof: THREE.BufferGeometry | null = null;
  if (home.stage >= 3) {
    const r = new Mesher();
    const thatch = mix(PALETTE.woodLight, PALETTE.sand, 0.15);
    const under = mix(PALETTE.woodLight, PALETTE.shadow, 0.4);
    const eave = 0.22 + H;
    const ridge = eave + 1.5;
    const o = 0.35;
    // Two slopes along the depth, the ridge running front to back, and the two gables.
    r.quad([-D / 2 - o, eave - 0.1, W / 2 + o], [D / 2 + o, eave - 0.1, W / 2 + o], [D / 2 + o, ridge, 0], [-D / 2 - o, ridge, 0], thatch);
    r.quad([-D / 2 - o, ridge, 0], [D / 2 + o, ridge, 0], [D / 2 + o, eave - 0.1, -W / 2 - o], [-D / 2 - o, eave - 0.1, -W / 2 - o], thatch);
    r.quad([-D / 2 - o, ridge - 0.02, 0], [D / 2 + o, ridge - 0.02, 0], [D / 2 + o, eave - 0.12, W / 2 + o], [-D / 2 - o, eave - 0.12, W / 2 + o], under);
    r.quad([-D / 2 - o, eave - 0.12, -W / 2 - o], [D / 2 + o, eave - 0.12, -W / 2 - o], [D / 2 + o, ridge - 0.02, 0], [-D / 2 - o, ridge - 0.02, 0], under);
    const gable = home.colours.walls ? rgb(DYES[home.colours.walls]!.hex) : mix(PALETTE.woodLight, PALETTE.sand, 0.35);
    for (const x of [D / 2 - T / 2, -D / 2 + T / 2]) {
      r.tri([x, eave, W / 2], [x, eave, -W / 2], [x, ridge - 0.05, 0], gable);
      r.tri([x, eave, -W / 2], [x, eave, W / 2], [x, ridge - 0.05, 0], gable);
    }
    roof = r.geometry();
  }
  let furniture: THREE.BufferGeometry | null = null;
  if (home.items.length > 0) {
    const f = new Mesher();
    const at = new THREE.Matrix4();
    for (const it of home.items) {
      const p = PLACEABLE[it.kind] ?? { du: 0.4, dv: 0.4, dy: 0.4, solid: false };
      at.makeRotationY(it.turn).setPosition(it.u, 0.22, -it.v);
      f.setTransform(at);
      const { du, dv, dy } = p;
      switch (it.kind) {
        case "bed":
          f.box(0, 0.15, 0, du, 0.3, dv, wood);
          f.box(0.05, 0.36, 0, du - 0.2, 0.12, dv - 0.08, mix(PALETTE.cloth, PALETTE.sand, 0.3));
          f.box(-du / 2 + 0.25, 0.44, 0, 0.35, 0.08, dv - 0.25, mix(PALETTE.sand, 0xffffff, 0.4));
          break;
        case "table":
          f.box(0, dy - 0.03, 0, du, 0.06, dv, light);
          for (const [x, z] of [[du / 2 - 0.08, dv / 2 - 0.08], [du / 2 - 0.08, -dv / 2 + 0.08], [-du / 2 + 0.08, dv / 2 - 0.08], [-du / 2 + 0.08, -dv / 2 + 0.08]]) f.box(x, (dy - 0.06) / 2, z, 0.06, dy - 0.06, 0.06, wood);
          break;
        case "stool":
          f.box(0, dy - 0.03, 0, du, 0.06, dv, light);
          f.box(0, (dy - 0.06) / 2, 0, 0.08, dy - 0.06, 0.08, wood);
          break;
        case "shelf":
          f.box(0, dy / 2, -dv / 2 + 0.03, du, dy, 0.04, wood);
          for (const y of [0.35, 0.8, 1.25]) f.box(0, y, 0, du, 0.04, dv, light);
          break;
        case "cloth":
          f.box(0, 0.01, 0, du, 0.02, dv, rgb(GOOD_COLOUR.cloth!));
          break;
        case "torch":
          f.box(0, dy / 2, 0, 0.06, dy, 0.06, wood);
          f.box(0, dy + 0.06, 0, 0.12, 0.12, 0.12, rgb(0xffb050));
          break;
        default:
          f.box(0, dy / 2, 0, du, dy, dv, rgb(GOOD_COLOUR[it.kind] ?? (it.kind === "basket" ? 0xb59660 : PALETTE.woodLight)));
      }
    }
    furniture = f.geometry();
  }
  return { shell: s.geometry(), roof, furniture };
}

/** What each good looks like piled on a stall (C58): its colour, roughly. */
const GOOD_COLOUR: Record<string, number> = {
  fish: 0x9fb4c0,
  "a handful of grain": 0xd8b25a,
  cheese: 0xe9d68a,
  "dry branch": 0x7a5a3a,
  ore: 0x6e4b44,
  stone: 0x9a978f,
  knife: 0xb8bcc2,
  pot: 0xb5643c,
  cloth: 0x8f6fa8,
  bowl: 0xa47a4c,
  herbs: 0x6f9a4e,
  bread: 0xb98a4e,
};

/**
 * A market stall (C58): a trestle table under an awning, with a pile of each good the traders
 * brought, centred on the origin and facing +x (where the buyers stand). One geometry, one draw.
 */
export function stallForm(goods: readonly string[]): THREE.BufferGeometry {
  const m = new Mesher();
  const wood = rgb(PALETTE.wood);
  const light = rgb(PALETTE.woodLight);
  m.box(0, 0.78, 0, 0.9, 0.06, 2.4, light);
  for (const z of [-1.05, 1.05]) for (const x of [-0.35, 0.35]) m.box(x, 0.38, z, 0.07, 0.76, 0.07, wood);
  // The awning: two tall posts at the back, a cloth sloping to the front.
  for (const z of [-1.2, 1.2]) m.box(-0.5, 1.1, z, 0.08, 2.2, 0.08, wood);
  const cloth = mix(PALETTE.cloth, PALETTE.sand, 0.15);
  m.quad([-0.5, 2.2, -1.3], [-0.5, 2.2, 1.3], [0.75, 1.75, 1.3], [0.75, 1.75, -1.3], cloth);
  m.quad([0.75, 1.75, -1.3], [0.75, 1.75, 1.3], [-0.5, 2.2, 1.3], [-0.5, 2.2, -1.3], cloth);
  goods.forEach((g, i) => {
    const z = (i - (goods.length - 1) / 2) * 0.7;
    const c = rgb(GOOD_COLOUR[g] ?? PALETTE.woodLight);
    m.box(0.05, 0.93, z, 0.42, 0.24, 0.5, c, mix(GOOD_COLOUR[g] ?? PALETTE.woodLight, 0xffffff, 0.15));
  });
  return m.geometry();
}

export function buildVillage(frame: WorldFrame, v: SettledParcel, day: number): VillageForms {
  const { plan, settlement } = v;
  const sw = swatch(plan.style);
  const built = new Mesher(true);
  const glow = new Mesher();
  const footprints: VillageForms["footprints"] = [];
  const seed = `${settlement.seed}/${settlement.cell}`;

  // Houses, in whatever state the day leaves them.
  for (const plot of plan.plots) {
    const state = plotState(settlement, plot, day);
    if (state === null) continue;
    const pts = corners(plot.x, plot.y, plot.facing, plot.depthM, plot.widthM);
    const hs = [...pts.map(([x, y]) => groundAt(frame, x, y)), groundAt(frame, plot.x, plot.y)];
    const low = Math.min(...hs);
    const high = Math.max(...hs);
    const floor = Math.max(0, high) + 0.12;
    const mat = placement(frame, plot.x, plot.y, plot.facing, floor);
    built.setTransform(mat);
    glow.setTransform(mat);
    const at = house(built, glow, plot, state, sw, plan.style.pitch, floor - low + 0.4, seed);
    built.finish=0;
    if (state !== "foundation") {
      footprints.push({
        x: plot.x,
        y: plot.y,
        heading: plot.facing,
        halfAlong: plot.depthM / 2 + 0.2,
        halfAcross: plot.widthM / 2 + 0.2,
        house: { plot: plot.index, state, floor, door: at.door, hearth: at.hearth, depthM: plot.depthM, widthM: plot.widthM },
      });
    }
  }

  // The well, at the heart of the green.
  built.setTransform(placement(frame, plan.centre.x, plan.centre.y, 0, Math.max(0, groundAt(frame, plan.centre.x, plan.centre.y))));
  well(built, sw);
  footprints.push({ x: plan.centre.x, y: plan.centre.y, heading: 0, halfAlong: 1.1, halfAcross: 1.1 });

  // The benches round the green, where the old sit. A plank on two trestles, built from `BENCH`:
  // whoever sits on one is put on that top (`Pose.seatM`, `Seat.topM`), so the two cannot drift.
  for (const b of plan.benches) {
    built.setTransform(placement(frame, b.x, b.y, b.heading, Math.max(0, groundAt(frame, b.x, b.y))));
    built.box(0, BENCH.seatTopM - 0.05, 0, BENCH.lengthM, 0.1, BENCH.depthM, rgb(PALETTE.woodLight));
    for (const x of [-0.9, 0.9]) built.box(x, (BENCH.seatTopM - 0.09) / 2, 0, 0.14, BENCH.seatTopM - 0.09, BENCH.depthM - 0.04, rgb(PALETTE.wood));
  }

  // Fields, draped on the ground in furrow stripes along their length.
  const crop = cropColour(day);
  for (const f of plan.fields) {
    const nx = Math.ceil(f.lengthM / 3);
    const ny = Math.ceil(f.widthM / 1.6);
    const c = Math.cos(f.heading);
    const s = Math.sin(f.heading);
    const at = (i: number, j: number): number[] => {
      const u = (i / nx - 0.5) * f.lengthM;
      const w = (j / ny - 0.5) * f.widthM;
      const x = f.x + c * u - s * w;
      const y = f.y + s * u + c * w;
      const p = sceneAt(frame, x, y, Math.max(0, groundAt(frame, x, y)) + 0.07);
      return [p.x, p.y, p.z];
    };
    built.setTransform(new THREE.Matrix4());
    for (let j = 0; j < ny; j++) {
      const colour = j % 2 === 0 ? SOIL : crop;
      // Counter-clockwise from above: along, then across. The other order faces the ground and the
      // renderer culls it, which is a field you can only see from underneath.
      for (let i = 0; i < nx; i++) built.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), colour);
    }
  }

  // The graveyard: a low wall with a gap toward the green, and a stone for every grave dug.
  const yard = plan.graveyard;
  if (yard) {
    const gate = Math.atan2(plan.centre.y - yard.y, plan.centre.x - yard.x);
    const n = Math.max(12, Math.round((2 * Math.PI * yard.radiusM) / 2.4));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      if (Math.abs(Math.atan2(Math.sin(a - gate), Math.cos(a - gate))) < 0.22) continue;
      const x = yard.x + Math.cos(a) * yard.radiusM;
      const y = yard.y + Math.sin(a) * yard.radiusM;
      built.setTransform(placement(frame, x, y, a + Math.PI / 2, Math.max(0, groundAt(frame, x, y))));
      built.box(0, 0.3, 0, (2 * Math.PI * yard.radiusM) / n + 0.05, 0.75, 0.4, STONE);
    }
    for (const g of gravesOn(settlement, plan, day)) {
      const years = (day - g.deathDay) / 365;
      const r = variation(g.person);
      const lean = Math.min(0.35, years / 400) * (r() - 0.5) * 2;
      built.setTransform(
        placement(frame, g.x, g.y, gate + (r() - 0.5) * 0.12, Math.max(0, groundAt(frame, g.x, g.y)) - Math.min(0.25, years / 600))
          .multiply(new THREE.Matrix4().makeRotationX(lean)),
      );
      const colour = years > 80 ? STONE_OLD : mix(PALETTE.rockLight, PALETTE.lichen, Math.min(1, years / 80));
      built.box(0, 0.38, 0, 0.14, 0.76, 0.46, colour);
      built.box(0.55, 0.05, 0, 0.9, 0.12, 0.5, mix(PALETTE.grass, PALETTE.soil, 0.5));
    }
  }

  // The dock: a deck of planks on posts, from the shore out over the water. Its boats are the
  // villagers layer's, because they sail.
  const dock = plan.dock;
  if (dock) {
    const rootH = groundAt(frame, dock.root.x, dock.root.y);
    const deck = Math.max(0.75, rootH + 0.25);
    built.setTransform(placement(frame, dock.root.x, dock.root.y, dock.heading, deck));
    built.finish=4;
    // A short gangway rises from the bank onto the deck.
    for(let n=0;n<10;n++){
      const u=n/10,v=(n+1)/10;
      const h=(t:number)=>(rootH+.035-deck)*(1-t)+.07*t;
      const x=(t:number)=>(t-1)*2.4;
      built.quad([x(u),h(u),-1.1],[x(u),h(u),1.1],[x(v),h(v),1.1],[x(v),h(v),-1.1],n%2?DECK:DECK_ALT);
    }
    const planks = Math.ceil(dock.lengthM / .36);
    for (let i = 0; i < planks; i++) {
      const x = (i + 0.5) * (dock.lengthM / planks);
      built.box(x, 0, 0, dock.lengthM / planks - 0.014, 0.14, 2.2, i % 3 === 0 ? DECK_ALT : DECK);
    }
    built.finish=2;
    for (let x = 1.5; x < dock.lengthM; x += 3) {
      for (const z of [1.05, -1.05]) {
        built.box(x, -1.03, z, .17, 3.26, .17, POST);
        built.box(x,.6,z,.2,.072,.2,DECK,DECK_ALT);
        for(const h of [.44,.472,.504])built.box(x,h,z,.19,.023,.19,rgb(0xb89063));
      }
      built.box(x,-.147,0,.19,.174,2.4,POST);

    }
  }

  built.finish=0;
  // The mine (C45): a timbered mouth in a heap of broken rock, facing the village, with the spoil and
  // a cart of ore beside it. The heap stops a body; the mouth is where you stand.
  const mine = plan.mine;
  if (mine) {
    const h = Math.max(0, groundAt(frame, mine.x, mine.y));
    built.setTransform(placement(frame, mine.x, mine.y, mine.heading, h));
    const rock = rgb(PALETTE.rock);
    const rockDark = mix(PALETTE.rock, PALETTE.shadow, 0.35);
    built.box(-2.4, 1.2, 0, 3.2, 2.4, 6.4, rock, rockDark);
    built.box(-3.6, 2.6, 0, 2.6, 1.6, 4.6, rockDark);
    built.box(-0.85, 0.95, 0, 0.2, 1.9, 1.7, rgb(0x15110f));
    for (const z of [-0.95, 0.95]) built.box(-0.7, 1.0, z, 0.24, 2.0, 0.24, POST);
    built.box(-0.7, 2.05, 0, 0.3, 0.24, 2.3, POST);
    built.box(1.6, 0.25, 2.2, 1.6, 0.5, 1.4, rockDark);
    built.box(1.2, 0.35, -2.2, 1.1, 0.5, 0.8, rgb(PALETTE.wood));
    built.box(1.2, 0.65, -2.2, 0.9, 0.18, 0.6, mix(PALETTE.rock, PALETTE.rockLight, 0.5));
    footprints.push({ x: mine.x - Math.cos(mine.heading) * 2.6, y: mine.y - Math.sin(mine.heading) * 2.6, heading: mine.heading, halfAlong: 1.7, halfAcross: 3.2 });
  }

  return {
    built: built.geometry(),
    glow: glow.geometry(),
    footprints,
    triangles: built.triangles + glow.triangles,
  };
}

/**
 * The marks acts have left on the village (C45), as one small mesh over it: trampled rows, a weeded
 * stripe, a door forced off its bar, flowers at a tidied grave, fresh spoil at a worked mine. Rebuilt
 * whenever the marks change; a thing that was taken is not drawn here but hidden in the scatter.
 */
export function buildMarks(frame: WorldFrame, v: SettledParcel, marks: ReadonlyMap<string, { kind: string }>, day: number): THREE.BufferGeometry | null {
  const { plan, settlement } = v;
  const m = new Mesher();
  let any = false;
  for (const [ref, mark] of marks) {
    const [what, id] = ref.split(":");
    if (what === "field" && (mark.kind === "trampled" || mark.kind === "tended")) {
      const f = plan.fields[Number(id)];
      if (!f) continue;
      const c = Math.cos(f.heading);
      const sn = Math.sin(f.heading);
      const r = variation(`${ref}/${mark.kind}`);
      const colour = mark.kind === "trampled" ? mix(PALETTE.soil, PALETTE.thatch, 0.55) : mix(PALETTE.soil, PALETTE.shadow, 0.25);
      const blobs = mark.kind === "trampled" ? 7 : 1;
      m.setTransform(new THREE.Matrix4());
      for (let b = 0; b < blobs; b++) {
        const u0 = (r() - 0.5) * f.lengthM * 0.7;
        const w0 = mark.kind === "trampled" ? (r() - 0.5) * f.widthM * 0.7 : f.widthM * 0.25;
        const lu = mark.kind === "trampled" ? 1.6 + r() * 2.4 : f.lengthM * 0.9;
        const lw = mark.kind === "trampled" ? 1.2 + r() * 1.6 : 0.6;
        const at = (du: number, dw: number): number[] => {
          const u = (mark.kind === "trampled" ? u0 : 0) + du;
          const w = w0 + dw;
          const x = f.x + c * u - sn * w;
          const y = f.y + sn * u + c * w;
          const p = sceneAt(frame, x, y, Math.max(0, groundAt(frame, x, y)) + 0.11);
          return [p.x, p.y, p.z];
        };
        m.quad(at(-lu / 2, -lw / 2), at(lu / 2, -lw / 2), at(lu / 2, lw / 2), at(-lu / 2, lw / 2), colour);
      }
      any = true;
    } else if (what === "house" && mark.kind === "forced") {
      const plot = plan.plots[Number(id)];
      if (!plot) continue;
      const door = { x: plot.x + Math.cos(plot.facing) * (plot.depthM / 2 + 0.02), y: plot.y + Math.sin(plot.facing) * (plot.depthM / 2 + 0.02) };
      m.setTransform(placement(frame, door.x, door.y, plot.facing, Math.max(0, groundAt(frame, door.x, door.y)) + 0.12));
      m.box(0.03, 0.85, 0, 0.04, 1.7, 0.85, rgb(0x0e0b09));
      m.setTransform(placement(frame, door.x, door.y, plot.facing + 0.9, Math.max(0, groundAt(frame, door.x, door.y)) + 0.12));
      m.box(0.45, 0.8, 0.2, 0.06, 1.6, 0.8, rgb(PALETTE.wood));
      any = true;
    } else if (what === "grave" && mark.kind === "tidied") {
      const g = gravesOn(settlement, plan, day).find((x) => x.person === id);
      if (!g) continue;
      m.setTransform(placement(frame, g.x, g.y, 0, Math.max(0, groundAt(frame, g.x, g.y))));
      const r = variation(ref);
      for (let i = 0; i < 4; i++) m.box(0.4 + r() * 0.5, 0.12, (r() - 0.5) * 0.4, 0.08, 0.24, 0.08, i % 2 === 0 ? rgb(0xe8d66a) : rgb(0xf2efe6));
      any = true;
    } else if (what === "mine" && mark.kind === "worked" && plan.mine) {
      const mn = plan.mine;
      m.setTransform(placement(frame, mn.x, mn.y, mn.heading, Math.max(0, groundAt(frame, mn.x, mn.y))));
      m.box(1.8, 0.3, -0.6, 1.2, 0.6, 1.0, mix(PALETTE.rock, PALETTE.rockLight, 0.6));
      any = true;
    }
  }
  return any ? m.geometry() : null;
}
