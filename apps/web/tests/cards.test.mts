/**
 * The open village asks nobody anything (DECISIONS C116), and what stands there instead says only what is so (C118).
 *
 * What is pinned: the cards are off unless a build asks for them, the question is asked in one place, and every way a
 * card reaches a person goes through that one question; the one card that stays is the consent, in the owner's own
 * words; and the corner and its page never say "nothing is kept" of somebody whose point is still in this browser.
 *
 * Run:  cd apps/web && node --import tsx --test tests/cards.test.mts
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

const SRC = new URL("../src/", import.meta.url);
const read = (file: string) => readFileSync(new URL(file, SRC), "utf8");
const canvas = read("components/planet/ParcelCanvas.tsx");
const hud = read("components/world/WorldHud.tsx");

delete process.env.NEXT_PUBLIC_ECHO_CARDS;
const { CARDS } = await import("../src/lib/cards");
const { t } = await import("../src/lib/i18n");
const { read: reading, say, sayIdle, sayMyself, sayPlays } = await import("../src/components/live/reading");

test("the cards are off, behind one switch asked in one place", () => {
  assert.equal(CARDS, false);
  assert.match(read("lib/cards.ts"), /process\.env\.NEXT_PUBLIC_ECHO_CARDS === "1"/);
  const askers = readdirSync(SRC, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && /from "[^"]*lib\/cards"/.test(read(f)));
  assert.deepEqual(askers, ["components/planet/ParcelCanvas.tsx"]);
});

test("nothing that asks or counts is drawn, sealed or opened with them off", () => {
  assert.match(canvas, /const cards = CARDS \|\| !!demo;/);
  // Nothing is sealed, no count is fetched, and `O` is not theirs.
  assert.match(canvas, /useEnvelopes\(\(\) => world\.current, consent, cards && !pilot, here, !demo\)/);
  // The letters, the rehearsal, the bar of choices wanted, the echo at their side, what it remembers: all of it is this.
  assert.match(canvas, /const privateVisit = CARDS && /);
  assert.match(canvas, /const mayMeet = privateVisit && /);
  assert.match(canvas, /readiness=\{!CARDS\|\|/);
  assert.match(canvas, /under=\{!cards \|\| pilot \|\| preview \? null : /);
  assert.match(canvas, /if \(!cards \|\| pilot \|\| asked\.current/);
  for (const tag of ["EnvelopesPanel", "EnvelopeAsides"]) assert.match(canvas, new RegExp(`\\{cards \\? <${tag} `), tag);
  for (const at of ["data-hud-envelopes", '"help.touch.guesses"', '"help.guesses"']) {
    const before = hud.slice(0, hud.indexOf(at));
    assert.ok(before.lastIndexOf("cards") > before.length - 260, `${at} is drawn whatever the cards are`);
  }
});

test("one card stays, the consent, and it says the owner's words", () => {
  const all = (lang: "en" | "tr") => `${t(lang, "consent.title")} ${t(lang, "consent.body")}`;
  assert.equal(
    all("tr"),
    "Yankın seni nasıl oynadığından öğrenir: nasıl yürüdüğün, nerede durduğun, neye baktığın, kiminle ne yaptığın. Ham kayıt bu tarayıcıdan çıkmaz. İstediğin an kapatıp silebilirsin.",
  );
  assert.equal(
    all("en"),
    "Your echo learns you from how you play: how you walk, where you stop, what you look at, what you do and with whom. The raw record never leaves this browser. You can turn it off and delete it whenever you like.",
  );
});

test("the corner is there only where somebody is learned from, and its words are true of this browser", () => {
  assert.match(canvas, /sense \? <LearningGauge coarse=\{coarse\} keyed=\{!cards\} \/> : <RecognitionMeter /);
  assert.match(canvas, /\{sense \? <LearningPanel chain=\{chain\} alone=\{!worldRoom\(here\)\} \/> : null\}/);
  assert.match(canvas, /live=\{!!sense\}/);
  for (const lang of ["en", "tr"] as const) {
    const kept = lang === "en" ? /nothing is kept/i : /hiçbir şey tutulmuyor/i;
    assert.match(sayIdle("off", lang).long, kept);
    for (const why of ["stopped", "cannot", "coming"] as const) {
      const said = sayIdle(why, lang);
      assert.doesNotMatch(Object.values(said).join(" "), kept, why);
      assert.ok(said.head && said.under && said.long, why);
    }
    assert.deepEqual(say(reading(null), lang), sayIdle("off", lang));
  }
  // Stopping keeps what was learned and forgetting does not, and both are offered as what they are.
  const panel = read("components/world/Learning.tsx");
  assert.match(panel, /"live\.stop"\), \(\) => brain\.pause\(true\)/);
  assert.match(panel, /"live\.forget\.yes"\), \(\) => void brain\.forget\(\)/);
});

test("the page about somebody claims no more than the corner of the village does, and asks nothing of a server", () => {
  for (const lang of ["en", "tr"] as const) {
    const at = (stage: "off" | "new" | "same" | "better" | "knows") => sayMyself({ stage, share: 0.32, knows: stage === "knows" ? ["body", "eye"] : [], seconds: 900 }, lang);
    assert.match(at("off").head, lang === "en" ? /^I don’t know you yet\.$/ : /^Seni daha tanımıyorum\.$/);
    // a number only where the corner gives one, and "I know" only where it has been shown
    for (const stage of ["off", "new", "same", "knows"] as const) assert.doesNotMatch(at(stage).head + at(stage).long, /\d/, stage);
    assert.match(at("better").head, lang === "en" ? /32% less/ : /%32 daha az/);
    assert.match(at("better").long, lang === "en" ? /not sure yet/ : /henüz emin değilim/);
    assert.equal(at("knows").head, lang === "en" ? "I know how you walk and where you look." : "Nasıl yürüdüğünü ve nereye baktığını biliyorum.");
  }
  const page = read("app/(site)/me/page.tsx"), strip = read("components/me/Walked.tsx"), kept = read("lib/brain/kept.ts");
  assert.equal(page.match(/<Walked /g)?.length, 2, "with their choices and without");
  assert.doesNotMatch(strip + kept, /fetch\(|sendBeacon|load\(/);
  assert.match(kept, /landingConsent\(\) !== "accepted"/);
});

test("let it play: one press, `O` where the cards have not got it, and it says how much of them there is in it (C119)", () => {
  const press = read("components/world/LetItPlay.tsx"), panel = read("components/world/Learning.tsx");
  // every way to press it is the one press: the key, the button, the menu, the page behind the corner
  assert.equal(press.match(/letItPlay\(lang\)/g)?.length, 3);
  assert.match(panel, /"play\.back" : "play\.let"\), \(\) => letItPlay\(lang\), true\)/);
  assert.match(hud, /live \? <PlayItem /);
  // its key is the envelopes' where there are envelopes, so it is neither listened for nor promised there
  assert.match(panel, /const line = usePlayKey\(keyed && !sitting\);/);
  assert.match(hud, /keycap=\{coarse \|\| cards \? null : /);
  assert.match(hud, /\{live && !cards && !seat\(\) \? <Row keys=\{\["O"\]\} what=\{t\(lang, "help\.play"\)\} \/> : null\}/);
  assert.equal([t("en", "play.let"), t("tr", "play.let")].join(" / "), "Let it play / Bırak, o oynasın");
  // no number it does not have, and no promise before there is enough to keep it
  assert.match(sayPlays(0, "en"), /less than a minute of you\. Do not expect yourself yet\./);
  assert.match(sayPlays(59, "tr"), /bir dakika bile yok/);
  assert.match(sayPlays(65, "en"), /one minute of you\. Do not expect yourself yet\./);
  assert.match(sayPlays(299, "en"), /4 minutes of you\. Do not/);
  assert.equal(sayPlays(12 * 60 + 5, "en"), "It plays from 12 minutes of you. Move, and you have it back.");
  assert.equal(sayPlays(12 * 60 + 5, "tr"), "Senin 12 dakikandan oynuyor. Hareket ettiğin an yine sen oynarsın.");
});
