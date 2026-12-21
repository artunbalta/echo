/**
 * The village opens in turns (DECISIONS C97): who is given a short look and who the village, the
 * link that is a turn, and the language a page is served in.
 *
 * Run:  node --import tsx --test apps/web/tests/preview.test.mts
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require_ = createRequire(import.meta.url);
const SERVER_ONLY = require_.resolve("server-only");
require_.cache[SERVER_ONLY] = { id: SERVER_ONLY, filename: SERVER_ONLY, path: SERVER_ONLY, loaded: true, exports: {}, children: [], paths: [] } as never;

const { hasPass, inTurns, isPreview, passDigest, passFor } = await import("../src/lib/previewPass");
const { PREVIEW_MS, PREVIEW_SECONDS } = await import("../src/lib/preview");
const { langOf } = await import("../src/lib/langOf");

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "../src");
const read = (path: string) => readFileSync(resolve(SRC, path), "utf8");

test("the village is open to everyone, on the live site too, and opens in turns only where it is asked to (C137)", () => {
  assert.equal(inTurns({ NODE_ENV: "production" }), false);
  assert.equal(inTurns({ NODE_ENV: "development" }), false);
  assert.equal(inTurns({ NODE_ENV: "test" }), false);
  // The two settings: one gives looks and turns again on any build, the other opens it whatever else is set.
  assert.equal(inTurns({ NODE_ENV: "production", ECHO_GATE: "1" }), true);
  assert.equal(inTurns({ NODE_ENV: "development", ECHO_GATE: "1" }), true);
  assert.equal(inTurns({ NODE_ENV: "production", ECHO_OPEN: "1", ECHO_GATE: "1" }), false);
  assert.equal(inTurns({ NODE_ENV: "production", ECHO_GATE: "true" }), false);
});

test("a look is thirty seconds where one is asked for, and no way into the village promises a limit", () => {
  assert.equal(PREVIEW_SECONDS, 30);
  assert.equal(PREVIEW_MS, 30_000);
  // The village is open (C137): the landing's link and the footer's only say "walk the village".
  for (const file of ["app/(village)/_landing/Village.tsx", "components/site/SiteFooter.tsx", "components/site/SiteHeader.tsx"]) {
    assert.doesNotMatch(read(file), /PREVIEW_SECONDS|seconds|saniye/, file);
  }
  assert.match(read("app/(village)/_landing/Village.tsx"), /"Köyü gez":"Walk the village"/);
  assert.match(read("components/site/SiteFooter.tsx"), /\{copy\.walk\}/);
});

test("a turn is a code on the list: its cookie holds a digest, and taking the code off the list ends it", () => {
  const env = { NODE_ENV: "production", ECHO_GATE: "1", ECHO_PASS: "first-friends, demo-day-2026 ,short" };
  const pass = passFor("first-friends", env);
  assert.ok(pass);
  assert.equal(pass, passDigest("first-friends"));
  assert.ok(!pass.includes("first-friends"));
  assert.equal(passFor("demo-day-2026", env), passDigest("demo-day-2026"));
  // A code that can be guessed is not a turn, on the list or not; neither is one that is not there.
  assert.equal(passFor("short", env), null);
  assert.equal(passFor("someone-else", env), null);
  assert.equal(passFor("", env), null);
  assert.equal(passFor("first-friends", { NODE_ENV: "production" }), null);

  assert.equal(hasPass(pass, env), true);
  assert.equal(hasPass("first-friends", env), false);
  assert.equal(hasPass(undefined, env), false);
  assert.equal(hasPass(pass, { NODE_ENV: "production", ECHO_PASS: "demo-day-2026" }), false);

  assert.equal(isPreview(undefined, env), true);
  assert.equal(isPreview(pass, env), false);
  assert.equal(isPreview(undefined, { NODE_ENV: "development", ECHO_PASS: "first-friends" }), false);
  assert.equal(isPreview(undefined, { NODE_ENV: "production", ECHO_OPEN: "1" }), false);
  // open to everyone unless turns are asked for (C137): nobody is given a look, with a code or without
  assert.equal(isPreview(undefined, { NODE_ENV: "production", ECHO_PASS: "first-friends" }), false);
});

test("the link a friend is sent: a turn that names a room walks into that room's copy, and only a turn does", async () => {
  const IN = await import("../src/app/in/[code]/route");
  const saved = process.env.ECHO_PASS;
  const gate = process.env.ECHO_GATE;
  process.env.ECHO_PASS = "first-friends";
  process.env.ECHO_GATE = "1";
  try {
    const go = async (path: string) => {
      const [code, query] = path.split("?");
      const res = await IN.GET(new Request(`https://echo.test/in/${path}`), { params: Promise.resolve({ code: code! }) });
      return { status: res.status, to: new URL(res.headers.get("location")!).pathname + new URL(res.headers.get("location")!).search, cookie: res.headers.get("set-cookie") ?? "", query };
    };
    const room = await go("first-friends?room=sh-ape");
    assert.equal(room.status, 303);
    assert.equal(room.to, "/parcel/84dcee5ffffffff?room=SHAPE", "into the copy, the code as the door writes it");
    assert.match(room.cookie, /echo_pass=/, "and the turn is given");
    assert.equal((await go("first-friends")).to, "/parcel/84dcee5ffffffff", "no room named: the village");
    assert.equal((await go("first-friends?room=nope!")).to, "/parcel/84dcee5ffffffff", "a room that is no code: the village");
    const stranger = await go("someone-else?room=SHAPE");
    assert.equal(stranger.to, "/echo", "a room named without a turn leads to the waitlist");
    assert.equal(stranger.cookie, "", "and gives nothing");
    // while the village is open to everyone (C137) the same link walks into the room, and still gives no turn
    delete process.env.ECHO_GATE;
    const open = await go("someone-else?room=SHAPE");
    assert.equal(open.to, "/parcel/84dcee5ffffffff?room=SHAPE");
    assert.equal(open.cookie, "");
  } finally {
    if (saved === undefined) delete process.env.ECHO_PASS;
    else process.env.ECHO_PASS = saved;
    if (gate === undefined) delete process.env.ECHO_GATE;
    else process.env.ECHO_GATE = gate;
  }
});

test("a page is served in English, and in Turkish only to a reader who chose Turkish here", () => {
  assert.equal(langOf(undefined), "en");
  assert.equal(langOf(""), "en");
  assert.equal(langOf("en"), "en");
  assert.equal(langOf("tr"), "tr");
  // Anything else in the cookie is not a choice.
  assert.equal(langOf("xx"), "en");
  // A stale preference cannot override an explicit landing URL.
  const home = read("app/(village)/_landing/Landing.tsx");
  assert.match(home, /const lang = useServedLang\(\)/);
  assert.doesNotMatch(home, /useLang\(|navigator\.language|accept-language/i);
});

test("the route asks once and hands it down; a look is never asked the question, and ends with the village gone", () => {
  const page = read("app/(village)/parcel/[cell]/page.tsx");
  assert.match(page, /isPreview\(\(await cookies\(\)\)\.get\(PASS_COOKIE\)\?\.value\)/);
  assert.match(page, /<ParcelVisit\s+look=\{look\}/);
  // The address that forces a look is a development server's alone.
  assert.match(page, /process\.env\.NODE_ENV !== "production" && query\.look === "1"/);

  const visit = read("components/planet/ParcelVisit.tsx");
  assert.match(visit, /onEnd: \(\) => setState\("ended"\)/);
  // Over, or never open (C115): the box is returned in the village's place, before there is a canvas at all.
  const look = visit.slice(visit.indexOf("function Look"));
  for (const why of ["ended", "unavailable"]) {
    const at = look.indexOf(`if (state === "${why}")`);
    assert.ok(at > 0 && at < look.indexOf("<ParcelCanvas\n"), why);
    assert.match(look.slice(at), new RegExp(`^if \\(state === "${why}"\\)\\s+return \\(?\\s*<PreviewGate\\s+why="${why}"`));
  }

  const canvas = read("components/planet/ParcelCanvas.tsx");
  assert.match(canvas, /consent=\{preview \? "declined" : consent\}/);
  assert.match(canvas, /PREVIEW_MS - \(performance\.now\(\) - shownAt - paused.current\)/);
  // The pilot's visit and the demo's mount the canvas themselves and pass no look.
  for (const own of ["components/pilot/PilotFlow.tsx", "components/demo/YouDemo.tsx"]) assert.doesNotMatch(read(own), /preview=/);
});

test("the landing's main button is the world itself, and the short story keeps its address (C116)", () => {
  const landing = read("app/(village)/_landing/Landing.tsx");
  const village = read("app/(village)/_landing/Village.tsx");
  assert.match(village, /<WaitlistForm\s+where="landing"/);
  assert.ok(village.indexOf("data-village-echo") < village.indexOf("data-walk-in") && village.indexOf("data-walk-in") < village.indexOf("<WaitlistForm"), "try the Echo and walk before registration");
  assert.match(village, /href=\{MEET_PATH\}/);
  // What the page is made of, apart from what its comments say went.
  const code = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  assert.doesNotMatch(code(landing), /Splash|Lenis|italic|eyebrow/);
  for (const part of ["app/(village)/_landing/Section.tsx", "app/(village)/_landing/TryOne.tsx", "app/(village)/_landing/Evidence.tsx", "app/(village)/_landing/Film.tsx", "app/(village)/_landing/Closing.tsx", "components/site/SiteFooter.tsx"]) {
    assert.doesNotMatch(code(read(part)), /border-[tblr]\b|border-y\b|className="eyebrow|italic/, part);
  }
  assert.match(landing, /href=\{OPEN_VILLAGE_PATH\}\s+prefetch=\{false\}\s+data-first-play/);
  assert.match(landing, /"Dünyaya gir" : "Enter the world"/);
  assert.match(landing, /href="\/echo\/first#play"/);
  assert.doesNotMatch(landing, /href="\/playtest"/);
  assert.ok(landing.indexOf("<Join tr=") >= 0 && landing.indexOf("<Join tr=") < landing.indexOf("data-first-play"));
  assert.match(landing, /href="\/village"/);
  assert.doesNotMatch(landing, /WaitlistForm|HeroPlanet|<video|<img/);
  assert.match(village, /visible\s*&&\s*<HeroPlanet/);
  assert.equal(code(village).match(/<HeroPlanet\b/g)?.length, 1);
  const css = read("app/(village)/globals.css");
  assert.match(css, /@media \(min-width: 1024px\), \(min-width: 640px\) and \(min-aspect-ratio: 5\/4\) \{[\s\S]*?\.hero-planet \{ position: absolute;/);
  // And a place on it can be picked on every screen: no screen is left out, and a finger gets no hover card.
  const planet = code(read("components/planet/HeroPlanet.tsx"));
  assert.doesNotMatch(planet, /picking: \w+\s*\?/);
  assert.match(planet, /onHover: hovers \? setHover : undefined/);
  assert.match(planet, /className="hero-card /);
  // Both builds of the landing are the same page; the Turkish one says which language it was built in.
  assert.match(read("app/(village)/echo/page.tsx"), /<Landing \/>/);
  assert.match(read("app/(village)/echo/tr/page.tsx"), /<ServedLang lang="tr">[\s\S]*<Landing \/>/);
});
