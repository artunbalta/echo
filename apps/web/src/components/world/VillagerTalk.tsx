"use client";

/**
 * Talking to a villager (DECISIONS C42, C44). Walk up to someone until their nameplate shows, press E
 * (or tap Talk), and say something; they stop, turn to you, and answer from the life they have lived.
 *
 * A CONVERSATION BEGINS WHERE THEY ARE. Pressing E asks the server to begin one (`talk/begin`) with
 * where you stand; the server checks that against where the villager is, counts the meeting in their
 * memory of you, and hands back the token every line carries. A villager who remembers you says so.
 *
 * WHAT IT SENDS AND WHAT IT KEEPS. The cell, the villager's id, your position at the start, your line
 * and the conversation so far — never a description of the villager, which the server rebuilds. Your
 * words go to the model to be answered and are not stored, unless you said yes to keeping them (C108, below). What the villager makes of you is: a short
 * note in their own words, so they remember you next time, private to you, and erased by "Forget me".
 * None of it is read into your echo. The line under the input says so before anything is typed.
 *
 * A CONVERSATION CAN CHANGE A LIFE (C44). When the villager decides something — to keep a grave, to
 * build a boat, to leave — the panel says so, and the page regenerates the village with the change in
 * it, so the stranger who caused it sees it at once and everyone else on their next visit.
 *
 * WHY IT WAITS FOR THE CARD. The routes need a signed id and minting one is only allowed after the
 * consent question is answered, either way (identity/session's own rule).
 *
 * IN A VILLAGE ROOM, ANYONE (C107). Whoever is nearest is the one `T` talks to, a villager or someone who
 * came in through the room's door (`nearestToTalk`), and this is the panel for both: the same header, the
 * same words, the same wait while they think. Only where a line goes differs. To someone who came in it goes
 * through the room to them alone (`talkInRoom`), and what they say back comes into this panel as a
 * villager's answer does; what they said to you a moment before you turned to them is where the
 * conversation starts. Nobody who does not answer within `ANSWER_WAIT_MS` has, and the panel says so as it
 * does of a villager who cannot hear: a person who walked off, or one whose body an echo keeps
 * and has not earned talking, read the same; an echo that has (C109) answers as a person does, after typing.
 * Nothing of it is sent anywhere else, and none of it is measured.
 *
 * NOTHING IN HOW THEY ANSWER TELLS THEM APART (C110). In a room a villager's answer waits as long as typing it
 * would take (`typingMs`, the echo's own pace), as a person's does; a villager says nothing of remembering you
 * before you have spoken (what they remember is in what they say); and they stop and turn to you once you have
 * said something, not the moment the panel opens, as a person who hears you does. Whoever you talk to, your
 * own body turns to them as you say it. A line someone who came in said is read in a voice picked for their
 * body as a villager's is picked for theirs, where the room vouched for it (`speakRoomCloud`).
 *
 * LEARNING HOW YOU TALK (C108). With a yes to keeping your words (under "When you leave"), the moment a
 * villager's line comes your echo is asked for its guess of your answer, sealed in a box this page cannot
 * open (`askGuess`), and when you answer, the box goes back with what you said (`settleGuess`). A line with
 * no guess waiting for it, to someone who came in or your first to a villager, is kept as it is
 * (`keepSaid`); what someone who came in says to you is never sent. Nothing of it shows in this panel, so a
 * panel open on a villager looks as one open on a person does; the line under the input says that your words
 * are kept, the same line whoever you are talking to.
 *
 * AND HOW YOU WRITE (C129) is another question, asked once under a line you have typed: how soon you begin, how fast, where
 * you stop, how much you take back (`lib/brain/writing.ts`). Only the length of what stands in the box is looked at, after a yes.
 */
import { workStory } from "./villageVoices";
import { canChoose } from "@/lib/knowable/readiness";
import { actionForecast } from "@/lib/knowable/habits";
import { Conversation, type useVisitEcho } from "./VisitEcho";
import { useCallback, useEffect, useRef, useState } from "react";
import { typingMs, type SaidMsg } from "@echo/shared";

import { tradeWord } from "@/lib/residentLanguage";
import { topicOf } from "@/lib/villagerRecall";
import { t as tr, useLang } from "@/lib/i18n";

import type { LifeChange } from "@echo/planet";

import type { ConsentState } from "@/game/world/measure";
import type { PlanetWorld } from "@/game/world/PlanetWorld";
import type { PlayerLayer } from "@/game/world/playerLayer";
import { nearestToTalk, type OthersLayer } from "@/game/world/othersLayer";
import type { NearVillager, VillagersLayer } from "@/game/world/villagersLayer";
import { doings } from "@/lib/brain/doings";
import { brain } from "@/lib/brain/client";
import { Line, onWriting, setWriting, writing } from "@/lib/brain/writing";
import { askGuess, keepSaid, onWordsKept, settleGuess, wordsKept } from "@/lib/echoWords";
import { ensureIdentity, identityHeaders } from "@/lib/identity";
import { ANSWER_WAIT_MS, blockInNight, onTold, roomCodeNow, roomNight, roomOthers, talkInRoom, tellHost, toldFrom, worldRoom } from "@/lib/villageRoom";
import { canRecord, canSpeak, cloudWanted, hearIt, hush, hushCloud, ownVoiceHere, recorder, setCloudWanted, setVoiceWanted, speak, speakCloud, speakRoomCloud, speakSelf, unlockCloud, voiceWanted } from "@/lib/villagerVoice";

interface Turn {
  role: "stranger" | "villager" | "decided";
  text: string;
}

/** Beyond this many metres a conversation is over: they have walked on with their day. */
const PARTING_M = 12;

export { ANSWER_WAIT_MS } from "@/lib/villageRoom";

/** What a refusal from the routes means, in the villager's world rather than the server's. */
function trouble(status: number, error: string | undefined, name: string, turkish: boolean): string {
  if (turkish) {
    if (error === "barred") return "Moderatör şu anda dünyada değişiklik yapmanı engelledi.";
    if (status === 429) return `${name} biraz yalnız kalmak istiyor. Sonra tekrar uğra.`;
    if (error === "too_far") return `${name} seni duyamayacak kadar uzakta.`;
    if (error === "not_out") return `${name} içeri girdi.`;
    if (error === "asleep") return `${name} uyuyor.`;
    if (error === "at_sea") return `${name} denize açıldı.`;
    if (error === "no_conversation") return "Söz yarım kaldı. Tekrar selam ver.";
    if (status === 401 || status === 403) return "Önce ekrandaki kartı yanıtla.";
    if (status === 413) return "Biraz daha kısa söylemeyi dene.";
    return `${name} şu anda seni duyamıyor.`;
  }
  if (error === "barred") return "A moderator has barred you from changing this world for now.";
  if (status === 429) return `${name} has had enough talk for now. Come back in a while.`;
  if (error === "too_far") return `${name} is too far away to hear you.`;
  if (error === "not_out") return `${name} has gone indoors.`;
  if (error === "asleep") return `${name} is asleep.`;
  if (error === "at_sea") return `${name} is out at sea.`;
  if (error === "no_conversation") return `${name} has lost the thread. Say hello again.`;
  if (status === 401 || status === 403) return "You need to answer the card first.";
  // The routes' own words for "not now", taken from rateLimit.ts and lib/subject.ts, not guessed.
  if (error === "identity_unconfigured" || error === "rate_limiter_unavailable") return `${name} cannot hear you just now.`;
  if (status === 413) return "That is too much to say at once.";
  return `${name} does not seem to hear you.`;
}

export default function VillagerTalk({ world, cell, consent, coarse, visit, preview = false }: { visit?: ReturnType<typeof useVisitEcho>; preview?: boolean; world: () => PlanetWorld | null; cell: string; consent: ConsentState; coarse: boolean }) {
  const lang = useLang();
  const [anecdote, setAnecdote] = useState(false);
  const [how, setHow] = useState(false);
  const [near, setNear] = useState<NearVillager | null>(null);
  const [talking, setTalking] = useState<NearVillager | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [greeting, setGreeting] = useState<string | null>(null);
  const [voice, setVoice] = useState(false);
  const conv = useRef<string | null>(null);
  const opening=useRef<Promise<boolean>|null>(null);
  const [resume,setResume]=useState<string|null>(null);
  const [memoryOn,setMemoryOn]=useState<boolean|null>(null);
  const [forgetting,setForgetting]=useState(false);
  /** The talk is ending because the other one went, not because the person ended it (C117). */
  const theyLeft = useRef(false);
  /** Which conversation this is: an answer that comes after the panel was closed, or opened on someone else, is dropped. */
  const epoch = useRef(0);
  /** The echo's sealed guess of your answer to the villager's last line, on its way or come (C108). */
  const guess = useRef<Promise<string | null> | null>(null);
  /** Whether your words are kept: what the line under the input says (C108). */
  const [keeping, setKeeping] = useState(false);
  useEffect(() => {
    setKeeping(wordsKept());
    return onWordsKept(setKeeping);
  }, []);
  /** How the line in the box is being written, once they have said yes to that (C129); and whether to ask them. */
  const pen = useRef(new Line());
  const [penAsked, setPenAsked] = useState(false);
  useEffect(() => onWriting(() => setPenAsked(false)), []);
  const input = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLDivElement>(null);

  /** Whether this stranger said yes to ElevenLabs (C60): yes, no, or never asked. */
  const [cloud, setCloud] = useState<boolean | null>(null);
  /** The question about ElevenLabs is showing. */
  const [asking, setAsking] = useState(false);
  const [recording, setRecording] = useState(false);
  const rec = useRef(recorder());
  /** The key or the button is down: what a late microphone is checked against. */
  const holding = useRef(false);
  /** This stranger has a voice of their own here (C62): typed lines are said in it. */
  const [mine, setMine] = useState(false);
  useEffect(() => {
    if (!cloud || consent === "unset") return;
    let live = true;
    void ensureIdentity()
      .then(() => ownVoiceHere(identityHeaders()))
      .then((yes) => live && setMine(yes))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [cloud, consent]);
  useEffect(() => {
    const c = cloudWanted();
    setCloud(c);
    setVoice(voiceWanted() && (canSpeak() || c === true));
  }, []);

  // The parent hands a fresh getter every render; held in a ref, so the four-a-second poll below is
  // set up once rather than torn down and rebuilt on every render it causes.
  const worldRef = useRef(world);
  worldRef.current = world;
  const layer = useCallback(() => worldRef.current()?.context().layer<VillagersLayer>("villagers") ?? null, []);
  const others = useCallback(() => worldRef.current()?.context().layer<OthersLayer>("others") ?? null, []);
  /** Waiting for someone who came in to answer (C107): the timer that gives up. */
  const waiting = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopWaiting = useCallback(() => {
    if (waiting.current) clearTimeout(waiting.current);
    waiting.current = null;
  }, []);
  const personOf = useCallback((id: string) => worldRef.current()?.region.village?.settlement.people.find((p) => p.id === id) ?? null, []);
  const first = (talking ?? near)?.name.split(" ")[0];

  const end = useCallback(() => {
    epoch.current++;
    opening.current=null;
    setMemoryOn(null);
    setResume(null);
    setForgetting(false);
    window.dispatchEvent(new CustomEvent("echo:talking", { detail: false }));
    doings.talkClosed(!theyLeft.current);
    theyLeft.current = false;
    worldRef.current()?.context()?.layer<PlayerLayer>("player")?.speakFor?.(0);
    layer()?.hold(null);
    others()?.hold(null);
    stopWaiting();
    hush();
    hushCloud();
    holding.current = false;
    rec.current.cancel();
    setRecording(false);
    conv.current = null;
    guess.current = null;
    pen.current = new Line();
    setPenAsked(false);
    setTalking(null);
    setTurns([]);
    setDraft("");
    setNote(null);
    setGreeting(null);
    setPending(false);
    (document.activeElement as HTMLElement | null)?.blur?.();
  }, [layer, others, stopWaiting]);

  /** Ask the server to begin: it checks where you both are and counts the meeting. */
  const begin = useCallback(
    async (who: NearVillager): Promise<boolean> => {
      const attempt = epoch.current;
      const at = layer()?.playerPosition();
      if (!at) return false;
      try {
        await ensureIdentity();
        const res = await fetch("/api/village/talk/begin", {
          method: "POST",
          headers: identityHeaders({ "content-type": "application/json" }),
          body: JSON.stringify({ cell, room: worldRoom(cell) ?? undefined, person: who.id, at, lang }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          conv?: string;
          recognised?: string | null;
          welcome?: string | null;
          prompt?: string | null;
          remembers?: boolean;
          error?: string;
        };
        if (attempt !== epoch.current) return false;
        if (!res.ok || !data.conv) {
          setNote(trouble(res.status, data.error, who.name.split(" ")[0], lang === "tr"));
          return false;
        }
        conv.current = data.conv;
        // In a room, remembering you is in what they say, not a line before it (C110): a person has no such line.
        setMemoryOn(data.remembers ?? null);
        setResume(data.prompt ?? null);
        setGreeting(worldRoom(cell) ? null : (data.welcome ?? data.recognised ?? null));
        return true;
      } catch {
        if (attempt === epoch.current)
          setNote(lang === "tr" ? "Sesini duymadı. Tekrar dener misin?" : `${who.name.split(" ")[0]} does not seem to hear you.`);
        return false;
      }
    },
    [cell, layer, lang],
  );

  const faceThem = useCallback((who: NearVillager) => {
    const ctx = worldRef.current()?.context();
    const at = who.room
      ? ctx?.layer<OthersLayer>("others")?.whereIs(who.id)
      : ctx?.layer<VillagersLayer>("villagers")?.whereIs(who.id);
    if (!ctx || !at) return;
    const [x, y] = ctx.frame.fromLocalM(at.x, at.y);
    ctx.layer<PlayerLayer>("player")?.face({ x, y });
  }, []);

  const start = useCallback(() => {
    const v = layer();
    const who = nearestToTalk(worldRef.current()?.context());
    if (!v || !who) return;
    epoch.current++;
    opening.current=null;
    setMemoryOn(null);
    setResume(null);
    setForgetting(false);
    if (who.room) others()?.hold(who.id);
    // In a room a villager stops and turns once you say something (C110), as a person who hears you does.
    else if (!worldRoom(cell)) v.hold(who.id);
    window.dispatchEvent(new CustomEvent("echo:talking", { detail: true }));
    setAnecdote(false);
    setTalking(who);
    doings.talkOpened(who);
    // Someone who came in begins where they left off: what they said to you a moment ago (C107).
    setTurns(who.room ? toldFrom(who.id).map((l) => ({ role: "villager" as const, text: l.text })) : []);
    setNote(null);
    setGreeting(null);
    conv.current = null;
    guess.current = null;
    if (preview) {
      setGreeting(lang === "tr" ? "Merhaba, ben " + who.name.split(" ")[0] + ". Buraya ilk kez mi geliyorsun?" :
        "Hi, I’m " + who.name.split(" ")[0] + ". First time here?");
      v.replyFor?.(who.id, 2.3);
    } else if (consent === "unset") setNote("Answer the card first: talking needs the answer, either way.");
    else if (!who.room) opening.current=begin(who);
    faceThem(who);
  }, [layer, others, consent, begin, cell,faceThem,preview,lang]);

  // The line has the keys as soon as it stands there. A timer set where the talk begins could fire before the panel was
  // drawn, and then whatever was typed after T went to the village's own keys and opened its panels one after the other.
  useEffect(() => {
    if (talking && !coarse && !preview) input.current?.focus();
  }, [talking, coarse, preview]);

  // Who is near, four times a second; and whether the one being talked to has walked off.
  useEffect(() => {
    const id = setInterval(() => {
      const v = layer();
      setNear(nearestToTalk(worldRef.current()?.context()));
      if (talking && v) {
        const d = talking.room ? (others()?.distanceTo(talking.id) ?? null) : v.distanceTo(talking.id);
        if (d === null || d > PARTING_M) {
          // A villager who is talked to stands still, so whoever walked off is the person; in a room nobody can say.
          theyLeft.current = d === null || Boolean(talking.room);
          setNote(`${talking.name.split(" ")[0]} has gone on with their day.`);
          setTimeout(end, 1600);
        }
      }
    }, 250);
    return () => clearInterval(id);
  }, [layer, others, talking, end]);

  // Escape ends a conversation; beginning one is `Interact`'s (C45): one prompt for everything within
  // reach, `T` for whoever is near enough to talk to, and an `echo:talk` event to open this panel.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Escape" && talking) {
        e.preventDefault();
        end();
      }
    };
    const onTalk = () => {
      if (!talking) start();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("echo:talk", onTalk);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("echo:talk", onTalk);
    };
  }, [talking, start, end]);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [turns, pending]);

  // Whose turn it is, for the sense (C117): from the moment their line stands there until the person begins to
  // answer it, with the first key, the voice or a ready reply. The words are nobody's business here, only the wait.
  useEffect(() => {
    if (draft || recording || pending) doings.answering();
  }, [draft, recording, pending]);
  const lastTurn = turns.at(-1);
  const theirLine = !talking || pending ? null : lastTurn ? (lastTurn.role === "stranger" ? null : `turn ${turns.length}`) : greeting;
  useEffect(() => doings.waiting(theirLine), [theirLine]);
  // Their turn to write, from now on, whether anything was said to them yet or not.
  useEffect(() => {
    if (talking && !pending) pen.current.turn(performance.now() / 1000);
  }, [talking, pending, theirLine]);

  /** A decision this conversation made, folded into the page's own village at once. */
  const adopt = useCallback((change: LifeChange) => {
    const w = worldRef.current();
    const had = w?.region.village?.changes ?? [];
    if (w && !had.some((c) => c.id === change.id)) w.revillage([...had, change]);
  }, []);

  /**
   * A line someone who came in said, when voice is on: in the cloud voice picked for their body where the room
   * vouched for the line and the stranger said yes to the cloud (C110), as a villager's is; in this browser's
   * voice for a body like theirs otherwise.
   */
  const voiceOf = useCallback(
    (who: NearVillager, m: SaidMsg) => {
      if (!voice) return;
      const o = roomOthers().get(who.id);
      if (!o) return;
      const local = () => {
        if (canSpeak()) speak(m.text, { id: `room:${o.lookSeed}`, sex: o.sex, age: o.age });
      };
      const room = roomCodeNow();
      if (cloud && m.voice && room) void speakRoomCloud({ cell, room, seed: o.lookSeed, sex: o.sex, age: o.age, at: m.voice.at, text: m.text, token: m.voice.token }, identityHeaders()).then((ok) => ok || local());
      else local();
    },
    [voice, cloud, cell],
  );

  /** Turn this body to the one being talked to (C110), as a villager turns to whoever talks to them. */
  // What the one you are talking to in a room says back (C107), as a villager's answer comes.
  useEffect(() => {
    if (!talking?.room) return;
    return onTold((m) => {
      if (m.from !== talking.id) return;
      stopWaiting();
      setPending(false);
      setNote(null);
      setTurns((ts) => [...ts, { role: "villager", text: m.text }]);
      voiceOf(talking, m);
    });
  }, [talking, stopWaiting, voiceOf]);

  const send = useCallback(
    async (spoken?: string, suggested = false) => {
      const text = (spoken ?? draft).trim();
      if (!talking || !text || pending || forgetting) return;
      if (voice && cloud) {
        unlockCloud();
        // Typed, it is said in your own voice where you have one; spoken aloud, it already was.
        if (mine && spoken === undefined) void speakSelf(text, identityHeaders());
      }
      if (consent === "unset") {
        setNote("Answer the card first: talking needs the answer, either way.");
        return;
      }
      const how = pen.current.sent(performance.now() / 1000);
      if (spoken === undefined) {
        if (how && writing()) doings.wrote(how);
        else if (writing() === null && brain.state === "learning" && brain.keeps) setPenAsked(true);
      }
      faceThem(talking);
      worldRef.current()?.context()?.layer<PlayerLayer>("player")?.speakFor?.(Math.min(1.5, .61 + .018 * text.length));
      if (talking.room) {
        // Someone who came in (C107): through the room to them alone; their answer comes by `onTold`.
        const said = talkInRoom(talking.id, text);
        if (!said) {
          setNote(`${talking.name.split(" ")[0]} does not seem to hear you.`);
          return;
        }
        setDraft("");
        setNote(null);
        setTurns((ts) => [...ts, { role: "stranger", text: said }]);
        // Your line is kept with your others when you let it be (C108); theirs never is.
        keepSaid({ cell, room: worldRoom(cell), to: "person", said });
        setPending(true);
        stopWaiting();
        const who = talking.name.split(" ")[0];
        waiting.current = setTimeout(() => {
          waiting.current = null;
          setPending(false);
          setNote(`${who} does not seem to hear you.`);
          if (!coarse) setTimeout(() => input.current?.focus(), 0);
        }, ANSWER_WAIT_MS);
        if (!coarse) setTimeout(() => input.current?.focus(), 0);
        return;
      }
      setDraft("");
      setPending(true);
      setNote(null);
      // Heard, a villager in a room stops and turns to you now (C110); outside one they did when you came up.
      const inRoom = worldRoom(cell) !== null;
      if (inRoom) layer()?.hold(talking.id);
      const sentAt = performance.now();
      const mine_ = epoch.current;
      const history = turns.filter((t) => t.role !== "decided") as { role: "stranger" | "villager"; text: string }[];
      // The guess sealed before you wrote this goes back with it (C108); a line no guess waited for is kept as it is.
      const sealed = guess.current;
      guess.current = null;
      const last = history[history.length - 1];
      const heard = last?.role === "villager" ? last.text : null;
      // A suggestion is our wording. Never treat it as a sample of this player’s voice.
      if (!suggested && sealed)
        void sealed.then((box) =>
          box ? settleGuess(box, text) : keepSaid({ cell, room: worldRoom(cell), to: "villager", said: text, heard }),
        );
      else if (!suggested) keepSaid({ cell, room: worldRoom(cell), to: "villager", said: text, heard });
      const before = turns;
      setTurns([...before, { role: "stranger", text }]);
      try {
        if (!conv.current) {
          const ok = await (opening.current ?? begin(talking));
          if (epoch.current !== mine_) return;
          opening.current = null;
          if (!ok) {
            setTurns(before);
            setDraft(text);
            return;
          }
        }
        const res = await fetch("/api/village/talk", {
          method: "POST",
          headers: identityHeaders({ "content-type": "application/json" }),
          body: JSON.stringify({
            cell,
            room: worldRoom(cell) ?? undefined,
            person: talking.id,
            message: text,
            history: history.slice(-12),
            conv: conv.current,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          reply?: string;
          error?: string;
          change?: LifeChange;
          decided?: string;
          invited?: string;
          voice?: string | null;
          remembered?: boolean;
        };
        if (epoch.current !== mine_) return;
        if (!worldRoom(cell) && data.remembered !== undefined) setMemoryOn(data.remembered);
        opening.current = null;
        if (!res.ok || !data.reply) {
          if (data.error === "no_conversation") conv.current = null;
          setTurns(before);
          setDraft(text);
          setNote(trouble(res.status, data.error, talking.name.split(" ")[0], lang === "tr"));
        } else {
          // In a room, as long as typing it would take (C110): an answer at once would say a villager gave it.
          if (inRoom) {
            const wait = typingMs(data.reply) - (performance.now() - sentAt);
            if (wait > 0) await new Promise((r) => setTimeout(r, wait));
            if (epoch.current !== mine_) return;
          }
          layer()?.replyFor?.(talking.id, Math.min(7, 0.56 + data.reply.length * 0.052));
          const next: Turn[] = [...before, { role: "stranger", text }, { role: "villager", text: data.reply }];
          if (data.change && data.decided) {
            next.push({ role: "decided", text: data.decided });
            adopt(data.change);
          }
          // Asked in (C54): their door is open to you for the day — the interior layer hears of it.
          if (data.invited) {
            if (data.decided) next.push({ role: "decided", text: data.decided });
            window.dispatchEvent(new CustomEvent("echo:invited", { detail: { house: data.invited, host: talking.id } }));
          }
          if (!talking.room) visit?.observe("talk","villager",undefined,undefined,talking.id);
          setTurns(next);
          // Before you answer, your echo guesses what you will say and seals it (C108).
          if (wordsKept() && conv.current) {
            const said = next.filter((t) => t.role !== "decided") as { role: "stranger" | "villager"; text: string }[];
            guess.current = askGuess({
              cell,
              room: worldRoom(cell),
              person: talking.id,
              conv: conv.current,
              history: said.slice(-16),
            });
          }
          if (voice) {
            // In their own voice when the stranger said yes to ElevenLabs (C60); in this browser's
            // local voice otherwise, or when the cloud does not answer.
            const p = personOf(talking.id);
            const local = () => {
              if (p) speak(data.reply!, { id: p.id, sex: p.sex, age: talking.age });
            };
            if (cloud)
              void speakCloud({ cell, person: talking.id, text: data.reply, token: data.voice ?? null }, identityHeaders()).then(
                (ok) => ok || local(),
              );
            else local();
          }
        }
      } catch {
        if (epoch.current !== mine_) return;
        setTurns(before);
        setDraft(text);
        setNote(`${talking.name.split(" ")[0]} does not seem to hear you.`);
      } finally {
        if (epoch.current !== mine_) return;
        setPending(false);
        if (!coarse) setTimeout(() => input.current?.focus(), 0);
      }
    },
    [
      visit?.observe,
      draft,
      talking,
      pending,
      forgetting,
      consent,
      turns,
      cell,
      begin,
      adopt,
      voice,
      personOf,
      cloud,
      mine,
      stopWaiting,
      faceThem,
      layer,
      coarse,
    ],
  );

  const forget = useCallback(async () => {
    if (!talking || consent === "unset") return;
    // Someone who came in (C107): nothing of you is kept for them anywhere to forget, which is what the
    // panel says of a villager once their note of you is gone.
    if (talking.room) {
      setNote(`${talking.name.split(" ")[0]} will not remember you.`);
      setGreeting(null);
      return;
    }
    if (pending || forgetting) return;
    const mine = epoch.current;
    setForgetting(true);
    try {
      await opening.current;
      if (epoch.current !== mine) return;
      await ensureIdentity();
      const res = await fetch("/api/village/memory", {
        method: "DELETE",
        headers: identityHeaders({ "content-type": "application/json" }),
        body: JSON.stringify({ cell, room: worldRoom(cell) ?? undefined, person: talking.id }),
      });
      if (epoch.current !== mine) return;
      if (!res.ok) throw Error("forget");
      // A new encounter must start with a fresh token and an empty history.
      conv.current = null;
      opening.current = null;
      guess.current = null;
      setGreeting(null);
      setTurns([]);
      setMemoryOn(null);
      setResume(null);
      setNote(
        lang === "tr"
          ? "Bu tanışmayı unuttu. Tekrar yazarsan baştan tanışacaksınız."
          : "They’ve forgotten you. Your next line starts a new meeting.",
      );
    } catch {
      if (epoch.current === mine)
        setNote(lang === "tr" ? "Hafıza silinemedi. Tekrar dener misin?" : "That did not go through. Try again.");
    } finally {
      if (epoch.current === mine) setForgetting(false);
    }
  }, [talking, consent, cell, pending, forgetting, lang]);

  const toggleVoice = useCallback(() => {
    const on = !voice;
    // Asked once, before anything goes to ElevenLabs (C60).
    if (on && cloud === null) {
      setAsking(true);
      return;
    }
    setVoice(on);
    setVoiceWanted(on);
    if (!on) {
      hush();
      hushCloud();
    }
  }, [voice, cloud]);
  const answer = useCallback((yes: boolean) => {
    if (yes) unlockCloud();
    setCloudWanted(yes);
    setCloud(yes);
    setAsking(false);
    setVoice(yes || canSpeak());
    setVoiceWanted(yes || canSpeak());
  }, []);
  /** Taking the yes back: nothing more goes to ElevenLabs from this browser. */
  const withdraw = useCallback(() => {
    setCloudWanted(false);
    setCloud(false);
    hushCloud();
    holding.current = false;
    rec.current.cancel();
    setRecording(false);
    if (!canSpeak()) setVoice(false);
  }, []);

  // Speaking aloud (C60): hold the button, or Ctrl alone, and let go to send what was said.
  const talkStart = useCallback(async () => {
    if (!cloud || pending || holding.current) return;
    holding.current = true;
    hush();
    hushCloud();
    const got = await rec.current.start();
    if (got === "on" && holding.current) setRecording(true);
    else if (got === "denied") {
      holding.current = false;
      setNote("The microphone is not allowed on this page.");
    }
  }, [cloud, pending]);
  const talkCancel = useCallback(() => {
    holding.current = false;
    rec.current.cancel();
    setRecording(false);
  }, []);
  const talkStop = useCallback(async () => {
    if (!holding.current) return;
    holding.current = false;
    if (voice) unlockCloud();
    setRecording(false);
    const blob = await rec.current.stop();
    if (!blob) return;
    setNote(`${talking?.name.split(" ")[0] ?? "They"} listens…`);
    await ensureIdentity();
    const heard = await hearIt(blob, identityHeaders());
    if ("text" in heard && heard.text) {
      setNote(null);
      void send(heard.text);
    } else setNote("That did not come through. Say it again, or type it.");
  }, [talking, send, voice]);
  useEffect(() => {
    if (!talking || !cloud) return;
    const down = (e: KeyboardEvent) => {
      if ((e.code === "ControlLeft" || e.code === "ControlRight") && !e.repeat) void talkStart();
      // Ctrl with another key is a shortcut, not speech.
      else if (holding.current && e.key !== "Control") talkCancel();
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "ControlLeft" || e.code === "ControlRight") void talkStop();
    };
    // A window left with the key down never hears it come up: what was being said is dropped.
    const away = () => {
      if (holding.current) talkCancel();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", away);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", away);
    };
  }, [talking, cloud, talkStart, talkStop, talkCancel]);

  // The prompt to talk is `Interact`'s now (C45); this is only the conversation.
  if (!talking) return null;
  const turkish=lang==="tr";
  const hasPier=!!worldRef.current()?.region.village?.plan.dock;
  if (preview || (anecdote && visit)) {
    // On a short visit no visitor id, microphone or typed words are needed.
    // Give real directions using the settlement plan and the player's heading.
    const ctx = worldRef.current()?.context();
    const plan = ctx?.region.village?.plan;
    const spot = plan?.dock?.root ?? plan?.centre;
    const at = layer()?.playerPosition();
    const destination = hasPier ? (turkish ? "İskele" : "The pier") : (turkish ? "Kuyu" : "The well");
    const distance = at && spot ? Math.round(Math.hypot(spot.x-at.x, spot.y-at.y)) : 0;
    const heading = at && spot ? Math.atan2(spot.y-at.y,spot.x-at.x) : 0;
    const bearing = (Math.round(heading / (Math.PI / 4)) + 8) % 8;
    const compass = (turkish ? ["doğu","kuzeydoğu","kuzey","kuzeybatı","batı","güneybatı","güney","güneydoğu"]
      : ["east","northeast","north","northwest","west","southwest","south","southeast"])[bearing];
    const [story, question, detail] = workStory(talking.occupation, talking.age, turkish);
    const heard = turns.some(t=> t.text === story);
    const workQuestion = talking.age < 13 ? (turkish ? "Ne oynuyorsunuz?" : "What do you play?") :
      (turkish ? "Ne iş yapıyorsun?" : "What do you do?");
    const choices = [
      heard ? [question,detail] : [workQuestion,story],
      [turkish ? "Burası neresi?" : "Where am I?", plan && ctx?.region.village ?
        (turkish ? "Burası " + ctx.region.village.settlement.name + ". Ben buralıyım." : "You’re in " + ctx.region.village.settlement.name + ". I live just up the road.") : (turkish ? "Köyün kıyısındasın." : "You’re at the edge of the village.")],
      [turkish ? destination + " nerede?" : "Where’s the " + (hasPier ? "pier?" : "well?"),
        distance < 6 ? (turkish ? "Tam yanındasın." : "You’re right beside it.") :
        (turkish ? destination + " " + compass + " yönünde, yaklaşık " + distance + " metre ileride." :
          destination + " is about " + distance + " metres " + compass + " of us. Take a look at your map.")],
    ];
    const continuation = visit && visit.state.log.length % 2 ? visit.state.log.at(-1) : null;
    const canAsk = visit && !talking.room && talking.age >= 13 && (!continuation || continuation.speaker === talking.id);
    // Only menu ids go into private memory. Neither names nor dialogue text travel with them.
    const topics = choices.map(([line,answer],i)=>({line,answer,id:[heard?"ask-more":"ask-work","ask-place","ask"][i]!}))
      .filter(({line})=>!turns.some(t=>t.text===line));
    const invitation=continuation?"ask-next":"ask-need";
    const menu=canAsk?[{id:invitation},...topics]:topics;
    const resident = talking.room ? undefined : talking.id;
    const guess=visit?.enabled?actionForecast(visit.state,"conversation",menu,resident):undefined;
    function chooseTopic(id:string,delegated=false){
      if(!talking)return;
      doings.answering();
      if(!delegated)visit?.observe(id,"conversation",guess?.winner?.id,guess?.trial,resident);
      if(canAsk&&id===invitation){
        setAnecdote(true);
        ctx?.layer<PlayerLayer>("player")?.speakFor?.(.85);
        layer()?.replyFor?.(talking.id, 3.3, 1);
        return;
      }
      const item=topics.find(t=>t.id===id);
      if(!item)return;
      const {line,answer}=item;
      setTurns(ts => [...ts, { role:"stranger", text:line }, { role:"villager", text:answer }]);
      if (spot && line === choices.at(-1)?.[0] && distance >= 6) layer()?.indicate?.(talking.id,spot);
      ctx?.layer<PlayerLayer>("player")?.speakFor?.(.92);
      layer()?.replyFor?.(talking.id, Math.min(5, 0.7 + answer.length * 0.045), .75);
    }
    const suggested=visit&&guess?.winner&&canChoose(visit.state,"conversation",guess.trial)?guess.winner.id:null;
    const remembered = visit?.state.log.filter(x => x.speaker === talking.id).at(-1);
    const welcome = remembered ? (remembered.choice === 0 ? (turkish ? "Seni hatırladım. Yardımın için sağ ol." : "I remember you. Thanks again for helping.") :
      (turkish ? "Yeniden merhaba. Biraz vaktin var mı?" : "Good to see you again. Got a moment?")) : greeting;
    return <section data-talk-panel={talking.id} aria-label={talking.name} className="hud-pop hud-in absolute bottom-6 left-1/2 z-40 max-h-[87dvh] w-[min(500px,92vw)] -translate-x-1/2 overflow-auto p-5 text-white">
      <header className="flex items-center justify-between gap-4">
        <strong className="text-lg font-medium tracking-tight">{talking.name}</strong>
        <button type="button" className="min-h-10 underline underline-offset-4" data-talk-leave onClick={end}>{turkish ? "Ayrıl" : "Leave"}</button>
      </header>
      {anecdote && visit ? <Conversation person={talking} session={visit} onBack={end} onPrompt={(line) => layer()?.replyFor?.(talking.id,Math.min(5, .68+line.length*.043))} speak={(line,reply) => {
        const duration = Math.min(2.3, .42 + line.length*.038);
        ctx?.layer<PlayerLayer>("player")?.speakFor?.(duration);
        layer()?.replyFor?.(talking.id, Math.min(5, .68 + reply.length*.043), duration + .16);
      }}/> : <>
      <div aria-live="polite" className="my-4 text-[17px] leading-snug">{turns.at(-1)?.text ?? welcome}</div>
      <div className="flex flex-wrap gap-2" data-talk-choices>
        {canAsk && <button type="button" data-visit-ask className="echo-reply" onClick={()=>chooseTopic(invitation)}>
          {continuation ? (turkish ? "Sonra ne oldu?" : "What happened next?") : (turkish ? "Bir şeye ihtiyacın var mı?" : "Need a hand?")}</button>}
        {topics.map(({line,id}) =>
          <button key={line} type="button" className="echo-reply" onClick={()=>chooseTopic(id)}>{line}</button>)}
        {suggested&&<button type="button" className="echo-reply" data-echo-topic onClick={()=>chooseTopic(suggested,true)}>
          {turkish?"Konuyu Yankım seçsin":"Let Echo choose a topic"}
        </button>}
        <button type="button" className="echo-reply" onClick={end}>{turkish ? "Teşekkürler." : "Thanks."}</button>
      </div></>}
    </section>;
  }
  const greetingLine = turkish
    ? (talking.age < 13 ? "Burada ne oynuyorsun?" : "Ne iş yapıyorsun?")
    : (talking.age < 13 ? "What do you play here?" : "What do you do?");
  const opener = resume ?? (greeting ? (turkish ? "Nerede kalmıştık?" : "Where did we leave off?") : greetingLine);
  const resumed = resume ? topicOf(resume) : null;
  const offer = turkish ? "Yardım edebilir miyim?" : "Can I help?";
  const pier = turkish ? "İskele nerede?" : "Where is the pier?";
  const well = turkish ? "Kuyu nerede?" : "Where is the well?";
  const firstChoices = [
    opener,
    resumed === "help" ? greetingLine : offer,
    hasPier && resumed !== "pier" ? pier : resumed === "well" ? greetingLine : well,
  ];
  const suggestions = turns.length
    ? (turkish ? ["Nasıl yani?", "Peki, ya ailen?", "Teşekkür ederim."] : ["How so?", "And your family?", "Thank you."])
    : firstChoices;


  return (
    <section
      data-talk-panel={talking.id}
      aria-label={lang === "tr" ? `${talking.name} ile konuşuyorsun` : `Talking to ${talking.name}`}
      className="absolute bottom-6 left-1/2 z-40 w-[min(560px,92vw)] -translate-x-1/2 hud-pop hud-in text-parchment"
    >
      <header className="flex items-baseline justify-between gap-3 px-5 pt-4">
        <p className="font-serif text-lg text-parchment">
          {talking.name}
          <span className="ml-2 text-xs text-parchment/45">
            {talking.age} · {talking.age >= 13 ? (lang === "tr" ? tradeWord(talking.occupation) : talking.occupation) : tr(lang, "talk.child")}
          </span>
        </p>
        <div className="flex shrink-0 items-baseline gap-3 text-xs text-parchment/50">
          {/* A guest of a night may stop seeing this one, or tell the host, in one press each (C131). */}
          {talking.room && roomNight() ? (
            <>
              <button
                type="button"
                data-night-block={talking.id}
                onClick={() => {
                  blockInNight(talking.id);
                  end();
                }}
                className="hover:text-parchment"
              >
                {tr(lang, "night.block")}
              </button>
              <button
                type="button"
                data-night-tell={talking.id}
                onClick={() => {
                  if (tellHost(talking.id)) setNote(tr(lang, "night.told"));
                }}
                className="hover:text-parchment"
              >
                {tr(lang, "night.tell")}
              </button>
            </>
          ) : null}
          {canSpeak() || canRecord() ? (
            <button type="button" onClick={toggleVoice} aria-pressed={voice} data-talk-voice className="hover:text-parchment">
              {voice ? tr(lang, "talk.voiceOn") : tr(lang, "talk.voiceOff")}
            </button>
          ) : null}
          <button type="button" onClick={() => void forget()} disabled={pending||forgetting} data-talk-forget className="hover:text-parchment">
            {tr(lang, "talk.forget")}
          </button>
          <button type="button" onClick={end} aria-label={tr(lang, "talk.leave")} className="hover:text-parchment">
            {coarse ? tr(lang, "talk.leave") : `Esc · ${tr(lang, "talk.leave")}`}
          </button>
        </div>
      </header>
      {asking ? (
        <div data-voice-question className="mx-5 mt-3 rounded-xl border border-ember/30 bg-ember/10 px-4 py-3 text-xs leading-relaxed text-parchment/85">
          <p>{tr(lang, "talk.voiceAsk")}</p>
          <div className="mt-2 flex gap-2">
            <button type="button" data-voice-yes onClick={() => answer(true)} className="rounded-full bg-parchment px-3 py-1 font-medium text-ink">
              {tr(lang, "talk.voiceYes")}
            </button>
            <button type="button" data-voice-no onClick={() => answer(false)} className="rounded-full border border-parchment/20 px-3 py-1">
              {tr(lang, "talk.voiceNo")}
            </button>
          </div>
        </div>
      ) : null}
      <div ref={log} className="mt-2 max-h-[38vh] space-y-2 overflow-y-auto px-5">
        {greeting ? <p className="text-sm italic text-ember/80">{greeting}</p> : null}
        {!greeting && turns.length === 0 && !pending ? <p className="text-sm italic text-parchment/45">{tr(lang, worldRoom(cell) ? "talk.near" : "talk.looks", { name: first })}</p> : null}
        {turns.map((t, i) =>
          t.role === "decided" ? (
            <p key={i} data-talk-decided className="rounded-lg bg-ember/10 px-3 py-1.5 text-sm italic text-ember">
              {t.text}
            </p>
          ) : (
            <p key={i} className={t.role === "stranger" ? "text-right text-sm text-parchment/70" : "text-sm leading-relaxed text-parchment"}>
              {t.role === "villager" ? <span className="mr-1.5 text-ember">{first}:</span> : null}
              {t.text}
            </p>
          ),
        )}
        {pending ? <p className="text-sm italic text-parchment/45">{tr(lang, "talk.thinks", { name: first })}</p> : null}
        {note ? <p className="text-sm italic text-ember/80">{note}</p> : null}
      </div>
      {memoryOn===false&&!worldRoom(cell)&&<p role="status" className="mt-2 px-5 text-xs text-ember">{turkish?"Bu konuşma şimdilik hafızaya kaydedilemiyor.":"This conversation can’t be remembered right now."}</p>}
      {!pending&&!forgetting&&!draft&&consent!=="unset"&&!worldRoom(cell)&&<div className="mt-3 flex flex-wrap gap-1.5 px-5" data-talk-choices>
        {visit && !talking.room && talking.age >= 13 &&
          (visit.state.log.length%2===0 || visit.state.log.at(-1)?.speaker===talking.id) &&
          <button className="echo-reply" type="button" data-visit-ask onClick={() => {
            doings.answering();
            setAnecdote(true);
            layer()?.replyFor?.(talking.id, 3);
          }}>{turkish ? "Yankımla dene" : "Try with Echo"}</button>}
        {suggestions.filter(line=>!turns.some(t=>t.text===line)).map(line=>
          <button className="echo-reply" key={line} type="button" onClick={()=>void send(line,true)}>{line}</button>
        )}
      </div>}
      <form
        className="flex gap-2 px-5 pb-2 pt-3"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <input
          ref={input}
          value={draft}
          onChange={(e) => {
            const next = e.target.value.slice(0, 400);
            if (writing()) pen.current.now(performance.now() / 1000, next.length, draft.length);
            setDraft(next);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              end();
            }
          }}
          placeholder={tr(lang, "talk.placeholder", { name: first })}
          maxLength={400}
          className="min-w-0 flex-1 rounded-full border border-parchment/15 bg-parchment/5 px-4 py-2 text-sm text-parchment placeholder:text-parchment/35 focus:border-echo/60 focus:outline-none"
        />
        {cloud && canRecord() ? (
          <button
            type="button"
            data-talk-mic={recording ? "on" : "off"}
            aria-label={tr(lang, "talk.hold")}
            onPointerDown={(e) => {
              e.preventDefault();
              void talkStart();
            }}
            onPointerUp={() => void talkStop()}
            onPointerLeave={() => void talkStop()}
            disabled={pending}
            className={`rounded-full px-3 py-2 text-sm ${recording ? "bg-ember text-ink" : "border border-parchment/20 text-parchment/70"} disabled:opacity-40`}
          >
            {recording ? tr(lang, "talk.listening") : tr(lang, "talk.hold")}
          </button>
        ) : null}
        <button type="submit" disabled={pending || !draft.trim()} className="rounded-full bg-parchment px-4 py-2 text-sm font-medium text-ink disabled:opacity-40">
          {tr(lang, "talk.say")}
        </button>
      </form>
      {penAsked ? (
        <div data-pen-ask className="mx-5 mb-2 border-t border-parchment/15 pt-2 text-xs leading-snug text-parchment/70">
          <p>{tr(lang, "talk.pen")}</p>
          <div className="mt-1.5 flex gap-2">
            <button type="button" data-pen-yes onClick={() => setWriting(true)} className="rounded-full bg-parchment px-3 py-1 font-medium text-ink">
              {tr(lang, "talk.pen.yes")}
            </button>
            <button type="button" data-pen-no onClick={() => setWriting(false)} className="rounded-full border border-parchment/20 px-3 py-1">
              {tr(lang, "talk.pen.no")}
            </button>
          </div>
        </div>
      ) : null}
      {/* What happens to what is said, in one line; the whole of it a tap away (C68). Every promise
          the long paragraph made is still made, word for word, behind "How this works". */}
      <div className="px-5 pb-3 text-[11px] leading-snug text-parchment/40">
        <p>
          {tr(lang, keeping ? "talk.kept" : "talk.private")}{" "}
          <button type="button" data-talk-how aria-expanded={how} onClick={() => setHow((h) => !h)} className="underline decoration-parchment/25 hover:text-parchment">
            {tr(lang, "talk.how")}
          </button>
        </p>
        {how ? (
          <p data-talk-how-open className="mt-1.5 text-[10.5px] text-parchment/45">
            {tr(lang, keeping ? "talk.detailKept" : "talk.detail", { name: first })}
            {cloud ? ` ${tr(lang, "talk.detailCloud")}` : ""}
            {cloud && canRecord() ? ` ${tr(lang, "talk.detailMic")}` : ""}{" "}
            {cloud ? (
              <button type="button" data-voice-withdraw onClick={withdraw} className="underline decoration-parchment/30 hover:text-parchment">
                {tr(lang, "talk.stopCloud")}
              </button>
            ) : cloud === false ? (
              <button type="button" data-voice-ask onClick={() => setAsking(true)} className="underline decoration-parchment/30 hover:text-parchment">
                {tr(lang, "talk.useCloud")}
              </button>
            ) : null}
          </p>
        ) : null}
      </div>
    </section>
  );
}
