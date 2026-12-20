/**
 * The landing shows what it used to say (DECISIONS C100): the film in its frame, how it works by doing
 * it once, and the thirteen twins drawn where they scored.
 *
 * What is held here is what could go wrong without anyone seeing it: a number typed where it should be
 * counted, a picture that says more than the record does, a toy that keeps what is chosen in it, a film
 * that asks someone else for its letters.
 *
 * Run:  node --import tsx --test apps/web/tests/landingShown.test.mts
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const WEB = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(resolve(WEB, path), "utf8");
/** A file's code, apart from what its comments say. */
const code = (path: string) => read(path).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

interface Twin {
  accuracy: number;
  crowd: number;
  retest: number;
  with_one_look: number;
  vs_crowd_ci95: number[];
  one_look_gain_ci95: number[];
}
const audit = JSON.parse(read("src/lib/knowable/data/twin2k-audit.json")) as { people: number; items: number; twins: Record<string, Twin> };
const twins = Object.values(audit.twins);

test("the finding's numbers are counted from the audit's record, and the picture says no more than the record does", () => {
  const src = code("src/app/(village)/_landing/Evidence.tsx");
  // Counted: how many twins there are is nowhere in the file as a figure.
  assert.match(src, /import audit from "@\/lib\/knowable\/data\/twin2k-audit\.json"/);
  assert.doesNotMatch(src, /\b1[0-9] (of|twins|published)\b|["`'>]\s*13\b/, "a count of twins is typed");
  assert.doesNotMatch(src, /2,058|2\.058|\b122\b/, "the panel's size is typed");
  // What the three counts are, as the page computes them, on the record as it stands.
  const below = twins.filter((t) => t.vs_crowd_ci95[1]! < 0).length;
  const lifted = twins.filter((t) => t.one_look_gain_ci95[0]! > 0).length;
  const past = twins.filter((t) => t.with_one_look > t.retest).length;
  assert.match(src, /vs_crowd_ci95\[1\]! < 0/);
  assert.match(src, /one_look_gain_ci95\[0\]! > 0/);
  assert.match(src, /with_one_look > t\.retest/);
  // The picture: every released twin is drawn left of its line and every one-look twin right of it,
  // which is true of every one of them, and all of it is inside the axis.
  const axis = /const LO = ([\d.]+);\s*const HI = ([\d.]+);/.exec(src);
  assert.ok(axis, "the axis's two ends");
  const [lo, hi] = [Number(axis[1]), Number(axis[2])];
  for (const [name, t] of Object.entries(audit.twins)) {
    assert.ok(t.accuracy > lo && t.with_one_look < hi, `${name} is off the axis`);
    if (below === twins.length) assert.ok(t.accuracy < t.crowd, `${name} is not below the crowd`);
    if (past === twins.length) assert.ok(t.with_one_look > t.retest && t.with_one_look > t.crowd, `${name} is not past the retest`);
  }
  // One line stands for thirteen crowds: they must agree to within what the eye can see (half a hundredth of the axis's 0.18).
  const crowds = twins.map((t) => t.crowd);
  assert.ok(Math.max(...crowds) - Math.min(...crowds) < 0.01, "the crowd's line is not one line");
  assert.equal(lifted, twins.length, "the page says one look lifted every one");
  // The two series' colours are the pair that passed the validator on this band's surface, and words do not wear them.
  assert.match(src, /const ALONE = "#c9832f";\s*const LOOKED = "#a06cd5";/);
  assert.doesNotMatch(src, /style=\{\{ color: (ALONE|LOOKED)/);
  // The same numbers without the picture: a table, in a box that hides it from the eye only.
  assert.match(src, /<div className="sr-only">\s*<table>/);
});

test("trying one keeps nothing and calls from the one thing it saw", () => {
  const src = code("src/app/(village)/_landing/TryOne.tsx");
  assert.doesNotMatch(src, /fetch\(|sendBeacon|XMLHttpRequest|step\(|localStorage|sessionStorage|cookie/, "the page's toy talks to something");
  assert.match(src, /const callFrom = \(first: First\): "one" \| "three" => \(first === "take" \? "three" : "one"\);/);
  // The card says whether the call was right by comparing it with what was done, nothing else.
  assert.match(src, /second === called \? copy\.right : copy\.wrong/);
  // Both languages say every line.
  for (const lang of ["en", "tr"]) assert.match(src, new RegExp(`${lang}: \\{\\s*title:`));
});

test("the bilingual film plays locally on demand and ends at the world's door", () => {
  const player = code("src/app/(village)/_landing/Film.tsx");
  const art = code("src/app/(village)/_landing/filmFrames.ts");
  assert.match(player, /useServedLang\(\)/);
  assert.match(player, /<audio preload="none"[^>]+src="\/film\/the-dot\.m4a"/);
  assert.ok(statSync(resolve(WEB, "public/film/the-dot.m4a")).size > 10000);
  assert.match(player, /prefers-reduced-motion: reduce/);
  assert.match(player, /href=\{OPEN_VILLAGE_PATH\}/);
  assert.match(player, /<summary>/);
  assert.match(art, /Helvetica Neue/);
  assert.doesNotMatch(player + art, /<iframe|https?:|Jersey|Pixelify|navigator\.language/);
});

test("both languages have the same story, film, experiment and route to the village", () => {
  const landing = code("src/app/(village)/_landing/Landing.tsx");
  const village = code("src/app/(village)/_landing/Village.tsx");
  const order = ["data-first-play", "data-first-invite", "<Film />", "<TryOne />", "<LegendBook />", 'id="evidence"', "<GlobeSection />", "<PrintFooter"].map((tag) => landing.indexOf(tag));
  assert.ok(order.every((at, i) => at > 0 && (i === 0 || at > order[i - 1]!)), "section order " + order.join(", "));
  assert.match(landing, /<h1>[^]*?Seni en iyi[^]*?Who knows/);
  assert.doesNotMatch(landing, /<img|<video|HeroPlanet|font-display/);
  assert.match(landing, /prefers-reduced-motion: no-preference/);
  // Every way on from the front page is into the world itself (C116): the main button, the film's end, the scene's, the book's.
  for (const file of ["Landing", "Film", "TryOne", "LegendBook"]) assert.match(code(`src/app/(village)/_landing/${file}.tsx`), /href=\{OPEN_VILLAGE_PATH\}/, file);
  for (const file of ["Film", "TryOne", "LegendBook"]) assert.doesNotMatch(code(`src/app/(village)/_landing/${file}.tsx`), /echo\/first/, file);
  assert.match(village, /IntersectionObserver/);
  assert.match(village, /<CharacterSelect/);
  assert.match(code("src/game/planet/PlanetGlobe.ts"), /!this.options.reducedMotion/);
});

test("the scene and film use a single drawing of the pouch", () => {
  for (const file of ["TryOne.tsx", "filmFrames.ts"]) {
    const source = code("src/app/(village)/_landing/" + file);
    assert.match(source, /import \{ pouchOutline, pouchStrokes \} from "\.\/pouch"/);
    assert.ok(source.split("pouchOutline").length > 2);
    assert.ok(source.split("pouchStrokes").length > 2);
  }
});
