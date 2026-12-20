/**
 * What each villager wears, and the body they have (DECISIONS C132).
 *
 * The owner saw four children side by side who were the same child: one boy model, one green hoodie, one
 * backpack, one haircut, and two of them walking inside each other. Every person here is now dressed from
 * who they are: a body chosen from every model that fits their age and sex, the colour of what they wear
 * above and below, a second colour for whatever else is on the torso (a shirt under a jacket, a bag), shoes,
 * hair, skin and build. All of it is a pure function of the person, so every browser sees them the same.
 *
 * FAMILY. Skin and hair come from the parents where the village knows them (`dressVillage`): a child's skin
 * lies between the two, the hair is one of theirs. Brothers and sisters therefore look related, and never
 * alike, because what they wear is their own.
 *
 * NOBODY TWICE. Within a village, and within any group the moments cast, no two people share a body, a top,
 * trousers and hair (`distinctDresses`); a clash moves the later person's top to the next colour.
 *
 * NO VIOLET. Art bible §8 keeps violet for live humans and the echo; nothing here comes near it.
 */

/** The skinned bodies, in the order `people.ts` loads them. Index 0 is the traveller's own. */
export const MODEL_NAMES = [
  "hiker",
  "man-in-t-shirt",
  "fisherman",
  "female-mechanic",
  "woman-base-character",
  "teacher",
  "elderly-woman",
  "mechanic",
  "man",
  "hoodie-teen",
  "teen-girl",
  "woman-in-sweater",
] as const;
/** The bodies whose top has a hood: on them the top's colour on the head is the hood, not hair. */
export const HOODED: ReadonlySet<number> = new Set([9, 10]);

export interface Dress {
  /** Index into {@link MODEL_NAMES}; never 0, which is the traveller's. */
  model: number;
  /** sRGB hex of each part. */
  top: number;
  top2: number;
  bottom: number;
  shoes: number;
  hair: number;
  /** The hair before it greyed: what children are born with. */
  youngHair: number;
  skin: number;
  /** -1 slight … 1 broad. */
  build: number;
  /** Carries a bag on the back: only some children (the hooded bodies are drawn with one; without, it is dyed
   * the top's colour and reads as the hood hanging down). */
  bag: boolean;
}

/** A small deterministic number from a string, in [0, 1): FNV-1a, as `crowd.ts` `hashUnit`. */
function unit(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return (h >>> 0) / 4294967296;
}
const pick = <T>(xs: readonly T[], u: number): T => xs[Math.min(xs.length - 1, Math.floor(u * xs.length))]!;

/** Grown people's clothes: madder, woad, weld, undyed linen, olive, rust, slate, teal, walnut, wine, moss, oat, navy, brick. */
export const TOPS = [
  0x8c3b2e, 0x2f4f6f, 0xb8902f, 0xd9cdb0, 0x55633a, 0x9a5a2c, 0x4b5560, 0x2f6b66, 0x6b4a32, 0x7a2f3b, 0x3e6b45, 0xc7b28a,
  0x1f2a3a, 0xa8463a,
] as const;
/** Children wear brighter, mended things. */
export const CHILD_TOPS = [0xc0503c, 0x3a6ea5, 0xd4a83a, 0x4f8a5b, 0xb5654a, 0x6a8fb0, 0xe0d4b8, 0x2f7a7a, 0xc9783a, 0x8a9a3c, 0xa33f4f] as const;
/** The old, darker and plainer. */
export const OLD_TOPS = [0x3a3430, 0x4a3a2c, 0x2c3446, 0x5a5a58, 0x6b5a48, 0x3d4430, 0x7a6b52, 0x5a2e2a] as const;
/** A suit is one cloth, jacket and trousers. */
export const SUITS = [0x5a4632, 0x48474a, 0x3a4352, 0x6b5a3e, 0x4f523c, 0x6e6152] as const;
export const BOTTOMS = [0x2b2b2e, 0x4a3a2c, 0x2c3446, 0x7a6b52, 0x5a5a58, 0x3d4430, 0x47566e, 0x6b5a48, 0x3a3027] as const;
/** What else is on the torso: a shirt under a jacket, a bag, a belt. */
export const SECONDS = [0xd8ccb2, 0x8a8478, 0x5a4636, 0x2e2a26, 0xb8a88a, 0x6b6052, 0x9a7a52] as const;
export const SHOES = [0x3a2a1e, 0x1e1b19, 0x6b4a30, 0x4a4a48, 0x8a6a4a, 0x2e2620] as const;
/** Hair, black to fair. */
export const HAIRS = [0x1c1714, 0x2e2119, 0x4a3222, 0x6b3f24, 0x7a3a1e, 0x8a6a3e, 0xb8955a, 0xd0b47a] as const;
/** Greying, then white. */
export const GREYS = [0x6e6862, 0x8e8a84, 0xa8a49c, 0xcfcac2] as const;
/** Skin, fair to deep. */
export const SKINS = [0xf1c9a5, 0xe5b48f, 0xd9a07a, 0xc68863, 0xa86f4c, 0x8a5838, 0x6b4229, 0x4f3020] as const;

/** A trade's own colours, worn half the time: the sea's blues for a fisher, earth for a farmer. */
const TRADE_TOPS: Record<string, readonly number[]> = {
  fisher: [0x2f4f6f, 0x2f6b66, 0x1f2a3a, 0x4b5560, 0xb8902f],
  farmer: [0x55633a, 0x6b4a32, 0xc7b28a, 0x3e6b45, 0x9a5a2c],
  herder: [0x6b4a32, 0xc7b28a, 0x55633a, 0x9a5a2c],
  smith: [0x4b5560, 0x2b2b2e, 0x6b4a32, 0x8c3b2e],
  miner: [0x4b5560, 0x6b4a32, 0x5a5a58],
  potter: [0x9a5a2c, 0xa8463a, 0xc7b28a],
  weaver: [0x7a2f3b, 0x2f4f6f, 0xb8902f, 0xd9cdb0],
  healer: [0xd9cdb0, 0xc7b28a, 0x3e6b45],
  teacher: [0x1f2a3a, 0x7a2f3b, 0x4b5560],
  trader: [0x8c3b2e, 0xb8902f, 0x2f6b66],
  innkeeper: [0x7a2f3b, 0x8c3b2e, 0x6b4a32],
};

export interface Who {
  id: string;
  age: number;
  sex: "f" | "m";
  occupation?: string;
}

/** The bodies that fit an age and sex, each with a weight; a trade leans the choice. */
function bodiesFor(w: Who): readonly (readonly [number, number])[] {
  const { age, sex, occupation: trade } = w;
  const f = sex === "f";
  const hands = trade === "smith" || trade === "miner" || trade === "carpenter" || trade === "stonecutter";
  // The bodies by the age they look: a hoodie teen (9) and a teen girl (10) for children, a man in a t-shirt
  // (1), a man (8), a mechanic (7), a woman in a sweater (11) and a woman mechanic (3) for grown-ups, an old
  // fisherman (2), a teacher (5) and an old woman (6) for the old. The base character (4) wears underwear:
  // nobody in the village does.
  if (age < 13) return f ? [[10, 1]] : [[9, 1]];
  if (age < 20) return f ? [[10, 4], [11, 1]] : [[9, 4], [1, 1]];
  if (f) {
    if (age >= 58) return [[6, 3], [11, 1]];
    return hands || trade === "farmer" || trade === "herder" ? [[3, 3], [11, 2]] : [[11, 3], [3, 1]];
  }
  if (age >= 64) return trade === "fisher" ? [[2, 3], [5, 1]] : [[5, 3], [2, 2]];
  if (age >= 52) return trade === "fisher" ? [[2, 3], [8, 1]] : hands ? [[7, 2], [8, 1], [2, 1]] : [[8, 2], [2, 1], [7, 1]];
  if (trade === "fisher") return [[8, 2], [1, 2], [7, 1]];
  if (hands) return [[7, 4], [8, 1], [1, 1]];
  return [[1, 2], [8, 3], [7, 1]];
}
function weighted(options: readonly (readonly [number, number])[], u: number): number {
  const total = options.reduce((a, [, w]) => a + w, 0);
  let x = u * total;
  for (const [v, w] of options) if ((x -= w) < 0) return v;
  return options[options.length - 1]![0];
}

/**
 * One person's clothes and body. `kin` gives the parents' skin and hair where they are known: the skin is
 * between theirs, give or take a shade, and the hair is one of theirs (fairer hair darkens a little with age).
 */
export function dressFor(w: Who, kin?: { skin: readonly [number, number]; hair: readonly [number, number] } | null): Dress {
  const u = (k: string) => unit(`${w.id}/dress/${k}`);
  const model = weighted(bodiesFor(w), u("body"));
  const tops = w.age < 13 ? CHILD_TOPS : w.age >= 58 ? OLD_TOPS : u("trade") < 0.5 && w.occupation && TRADE_TOPS[w.occupation] ? TRADE_TOPS[w.occupation]! : TOPS;
  let top: number = pick(tops, u("top"));
  let bottom: number = pick(BOTTOMS, u("bottom"));
  // Trousers the colour of the top read as one garment: move them along.
  if (bottom === top) bottom = BOTTOMS[(BOTTOMS.indexOf(bottom as (typeof BOTTOMS)[number]) + 1) % BOTTOMS.length]!;
  // The teacher's body wears a suit: one cloth.
  if (model === 5) top = bottom = pick(SUITS, u("suit"));
  let skinI: number;
  let hairI: number;
  if (kin) {
    const [a, b] = kin.skin.map((s) => Math.max(0, SKINS.indexOf(s as (typeof SKINS)[number])));
    skinI = Math.round((a! + b!) / 2 + (u("skin") - 0.5) * 1.4);
    const parentHair = kin.hair[u("hair") < 0.5 ? 0 : 1]!;
    hairI = HAIRS.indexOf(parentHair as (typeof HAIRS)[number]);
    if (hairI < 0) hairI = Math.floor(u("hair/own") * HAIRS.length);
    if (u("hair/shift") < 0.3) hairI += u("hair/way") < 0.5 ? -1 : 1;
  } else {
    // Without parents: skin across the whole range, a little more of the middle; hair darker with darker skin.
    skinI = Math.floor(((u("skin") + u("skin/2")) / 2) * SKINS.length);
    hairI = Math.floor(u("hair/own") * HAIRS.length * (1 - (skinI / SKINS.length) * 0.6));
  }
  skinI = Math.min(SKINS.length - 1, Math.max(0, skinI));
  hairI = Math.min(HAIRS.length - 1, Math.max(0, hairI));
  // Fair children's hair darkens as they grow.
  if (w.age >= 20 && hairI >= 6 && u("hair/dark") < 0.5) hairI--;
  let hair: number = HAIRS[hairI]!;
  const grey = (w.age - 42) / 30 + (u("grey") - 0.5) * 0.5;
  if (grey > 0.25) hair = GREYS[Math.min(GREYS.length - 1, Math.floor((grey - 0.25) * 4))]!;
  return {
    model,
    top,
    top2: pick(SECONDS, u("second")),
    bottom,
    shoes: pick(SHOES, u("shoes")),
    hair,
    youngHair: HAIRS[hairI]!,
    skin: SKINS[skinI]!,
    build: u("build") * 2 - 1,
    bag: HOODED.has(model) && u("bag") < (w.age >= 7 ? 0.4 : 0.15),
  };
}

/** What two people would have to share to look the same at a glance. */
export const dressSignature = (d: Dress): string => `${d.model}:${d.top}:${d.bottom}:${d.hair}`;

/**
 * Nobody twice (C132): in order, anyone whose body, top, trousers and hair are someone's before them changes
 * top to the next colour of the same palette, then trousers. `strict`, for the few who go about together (the
 * children of one game, brothers and sisters): nobody's body and top are anybody else's, as the top is what
 * is seen first. Changes the dresses in place; stable for a list in the same order.
 */
export function distinctDresses(dresses: readonly Dress[], taken: Set<string> = new Set(), strict = false): void {
  const palettes: readonly (readonly number[])[] = [CHILD_TOPS, OLD_TOPS, TOPS, ...Object.values(TRADE_TOPS)];
  const sign = strict ? (d: Dress) => `${d.model}:${d.top}` : dressSignature;
  for (const d of dresses) {
    if (d.model === 5) {
      // A suit stays one cloth.
      for (let k = 0; taken.has(sign(d)) && k < SUITS.length; k++) d.top = d.bottom = SUITS[(SUITS.indexOf(d.top as (typeof SUITS)[number]) + 1) % SUITS.length]!;
    } else {
      const tops = palettes.find((p) => p.includes(d.top)) ?? TOPS;
      for (let k = 0; taken.has(sign(d)) && k < tops.length * BOTTOMS.length; k++) {
        d.top = tops[(tops.indexOf(d.top) + 1) % tops.length]!;
        if ((k + 1) % tops.length === 0) d.bottom = BOTTOMS[(BOTTOMS.indexOf(d.bottom as (typeof BOTTOMS)[number]) + 1) % BOTTOMS.length]!;
      }
    }
    taken.add(sign(d));
  }
}

/** The people of a village as `dressVillage` reads them: what `@echo/planet`'s `Person` already has. */
export interface Kin {
  id: string;
  sex: "f" | "m";
  birthDay: number;
  parents: readonly [number, number] | null;
}

/**
 * Everyone in a village, dressed: parents before their children (a person's parents always come earlier in
 * the settlement's list), skin and hair inherited, then nobody twice among those `present`. `age` and `trade`
 * are the person's on the day the village is drawn.
 */
export function dressVillage(people: readonly Kin[], age: (p: Kin) => number, trade: (p: Kin) => string | undefined, present: (p: Kin) => boolean = () => true): Map<string, Dress> {
  const out = new Map<string, Dress>();
  const byIndex: Dress[] = [];
  people.forEach((p, i) => {
    const pa = p.parents ? byIndex[p.parents[0]] : undefined;
    const pb = p.parents ? byIndex[p.parents[1]] : undefined;
    const kin = pa && pb ? { skin: [pa.skin, pb.skin] as const, hair: [pa.youngHair, pb.youngHair] as const } : null;
    const d = dressFor({ id: p.id, age: age(p), sex: p.sex, occupation: trade(p) }, kin);
    byIndex[i] = d;
    out.set(p.id, d);
  });
  // The dead and the unborn are dressed for their children's sake; only the living have to look like themselves:
  // brothers and sisters each in their own top, then nobody in the village twice.
  const living = people.filter(present);
  const families = new Map<string, Dress[]>();
  for (const p of living) if (p.parents) {
    const key = `${p.parents[0]}/${p.parents[1]}`;
    families.set(key, [...(families.get(key) ?? []), out.get(p.id)!]);
  }
  for (const children of families.values()) distinctDresses(children, new Set(), true);
  distinctDresses(living.map((p) => out.get(p.id)!));
  return out;
}
