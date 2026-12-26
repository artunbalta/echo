"use client";

/**
 * Walk into your parcel, and, on one cell, walk into the demo (build order step 10, on the layer
 * host from plan §4).
 *
 * The layers, their order and the reasoning for that order live in game/world/parcelWorld.ts, which
 * is the list BOTH shapes of this page build from. What this file owns is the mount: the manifest,
 * the HUD, and the measurement.
 *
 * ONE MOUNT, TWO WORLDS, AND THE DIFFERENCE IS ONE PROP (tasks A3, A5). `stations` is the server's
 * answer to `?stations=slice`, and it is null on every parcel but the demo cell (lib/stationSet.ts,
 * DECISIONS.md C15). Given a set, this mounts the slice with its cave, its campfire, its beats and
 * its reactions; given null, it mounts a parcel, which has none of those and is not pretending to.
 * The demo used to be a second component with its own copy of all of this, and the copy is what
 * made a fourteen metre tree possible in front of the cave: two files, one of them not migrated.
 *
 * IT MEASURES, AND IT ASKS FIRST (task A1). A person walking their own land is being measured
 * exactly as much as a person in the demo, and has the same right to see it and to refuse it, so
 * the whole apparatus is here and not only on the demo cell: one chain for the life of the page,
 * the consent card, the recognition meter, the inspector, and the line in the HUD that says which
 * key opens it. Consent is unset-means-OFF on this path: until somebody says yes, no position is
 * sampled, nothing is buffered, and the walk layer keeps no tally either.
 *
 * THE INSPECTOR IS TOLD WHICH WORLD IT IS IN by which of the two it is handed. With stations there
 * are reactions to show, because there is a fire that answers a posterior. Without them the panel
 * takes the walk tally instead and says plainly that nothing has moved the posterior, which is the
 * truth on ground with no bounded act in it; see Inspector.tsx and DECISIONS.md C15.
 *
 * IT IS PLAYABLE WITH A THUMB (task C23). Looking around always worked on a phone, because the
 * canvas takes pointer events and refuses `touch-action`; everything else was a key nobody has on a
 * phone. So this mount makes one TouchControlHandle, hands it to the world (where game/world/input.ts
 * merges it with the keys into the single InputFrame the mover reads) and to the HUD (where
 * TouchControls draws the thumbstick and the buttons). It is made HERE and not inside either of them
 * because it is the one thing both halves have to be holding the same instance of. It is drawn only
 * on a coarse pointer, and only once the consent question has been answered — the card is a gate
 * standing in the bottom band of a phone screen, which is exactly where a thumb goes.
 *
 * NO CARDS IN THE OPEN VILLAGE (C116). Letters to answer, guesses to open, a rehearsal, how many more choices are
 * wanted, the count of what people chose: all of it is one switch, `lib/cards.ts`, asked here and nowhere else, and it
 * is off. A demo keeps its cards. What stands in their place is the corner that says how well the live network guesses
 * this person, and the page behind it (`Learning.tsx`).
 *
 * The player layer drives the camera (orbit, terrain collision) from its own update, so no `follow`
 * is passed: PlanetWorld's provisional boom runs after the layers whenever one is set and would
 * overwrite the orbit camera every frame.
 *
 * THE CELL COMES OFF THE URL AND IS NOT CHECKED HERE. It already has one place to fail and one
 * sentence to fail with: PlanetWorld's constructor resolves the spawn before it allocates anything,
 * WorldCanvas catches the throw into its "failed" phase, and what a person reads is the message the
 * throw carried. An all-ocean cell such as 8400403ffffffff under the shipped seed gives up after
 * about 40 ms, because `spawnPointFor` stops at depth 5 rather than searching forever, and says
 * "The ground could not be built: 8400403ffffffff has no dry ground to spawn on". A second guard
 * here would only be a second thing to keep true, so the HUD below is still just the name of the
 * place and the controls.
 *
 * The one arbitrary cell that hangs instead of failing is a cell too COARSE to be a parcel. The
 * registry deals in resolutions 4 through 7; a resolution 1 commons cell in the URL builds a 40 km
 * disk whose biome mask alone is 63.6 M samples against a parcel's 172 k. That was already true
 * when this route was terrain and a player, so it is the route's input that wants a guard, not this
 * list, but nobody should discover it from a spinner.
 */
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { CROSSING, cellAtLocal, outsideBy, type Home, type LifeChange, type Look, type WorldEffect } from "@echo/planet";

import ConsentCard from "@/components/world/ConsentCard";
import TouchControls from "@/components/world/TouchControls";
import Inspector, { useMeasureChain, type ReactionReading } from "@/components/world/Inspector";
import { LearningGauge, LearningPanel } from "@/components/world/Learning";
import RecognitionMeter from "@/components/world/RecognitionMeter";
import Mirror from "@/components/world/Mirror";
import Director from "@/components/world/Director";
import Moments from "@/components/world/Moments";
import DemoOverlay, { type DemoSettings } from "@/components/demo/DemoOverlay";
import PilotOverlay, { type PilotSettings } from "@/components/pilot/PilotOverlay";
import EchoAway from "@/components/world/EchoAway";
import EchoMeeting from "@/components/world/EchoMeeting";
import EchoPairs from "@/components/world/EchoPairs";
import RoomPanel from "@/components/world/RoomPanel";
import NightPanel, { nightHome, type NightProp } from "@/components/world/NightPanel";
import { useStandIn } from "@/components/world/useStandIn";
import { useSignature } from "@/components/world/useSignature";
import { useWalk } from "@/components/world/useWalk";
import { useWords } from "@/components/world/useWords";
import { EnvelopeAsides, EnvelopeChip, EnvelopesPanel, LEAVING_AT, useEnvelopes } from "@/components/world/Envelopes";
import ReportPanel from "@/components/world/ReportPanel";
import GamesRail from "@/components/world/GamesRail";
import Interact from "@/components/world/Interact";
import Gatherings from "@/components/world/Gatherings";
import { EchoBar, RoomReadiness } from "@/components/world/Readiness";
import { useVisitEcho, VisitLetters, VisitButton } from "@/components/world/VisitEcho";
import VillagerTalk from "@/components/world/VillagerTalk";
import VillageLoad from "@/components/world/VillageLoad";
import WorldCanvas from "@/components/world/WorldCanvas";
import WorldHud from "@/components/world/WorldHud";
import { createMeasureChain, type MeasureChain } from "@/game/world/measure";
import { companionLayer } from "@/game/world/companion";
import { parcelLayers, sliceOptionsFor } from "@/game/world/parcelWorld";
import { Sense } from "@/game/world/senseLayer";
import { createTouchControls } from "@/game/world/touchInput";
import { brain } from "@/lib/brain/client";
import { doings } from "@/lib/brain/doings";
import { Play } from "@/lib/brain/play";
import { CARDS } from "@/lib/cards";
import { useCoarsePointer } from "@/lib/pointerKind";
import type { InteractLayer } from "@/game/world/interactLayer";
import type { PlayerLayer } from "@/game/world/playerLayer";
import { carryHandoff } from "@/game/world/crossTo";
import type { HomeLayer } from "@/game/world/homeLayer";
import { ensureIdentity, identityHeaders } from "@/lib/identity";
import { roomable, worldQuery, worldRoom } from "@/lib/villageRoom";
import { useLang, type Lang } from "@/lib/lang";
import { PREVIEW_MS } from "@/lib/preview";
import { step } from "@/lib/steps";
import { closePanel, openPanel, panelNow, setTabs, usePanel } from "@/lib/panels";
import type { SliceLayer } from "@/game/world/sliceLayer";
import type { PlanetWorld, WorldLayer } from "@/game/world/PlanetWorld";
import type { WalkLayer } from "@/game/world/walkLayer";
import type { StationSet } from "@/lib/stationSet";

export interface ParcelCanvasProps {
  /** A browser-only layer of private characters, supplied by the personal dashboard. */
  localLayer?: () => WorldLayer;
  exitWorld?: () => void;
  cell: string;
  seed: string;
  seaLevel: number;
  peakElevation: number;
  radiusKm: number;
  /** Ring count of the built disk; 1 is the cell and its six neighbours. */
  k?: number;
  /** The world's commons cells, which a settled parcel needs to build its village (DECISIONS C41). */
  commons?: readonly string[];
  /**
   * The furniture this cell is allowed to stand, as the SERVER resolved it. Null is an ordinary
   * parcel and is the only answer any cell but the demo cell can get, whatever the URL asked for.
   */
  stations?: StationSet | null;
  /** A demo visitor's five minutes (C72): the director at a demo's pace, the clock, their voice, the meeting. */
  demo?: DemoSettings | null;
  /**
   * A pilot visit (C75): the pilot's six at the pilot's pace, the clock, and nothing that shows how the
   * echo reads you while you play (no meter, no mirror, no inspector, no meetings).
   */
  pilot?: PilotSettings | null;
  /**
   * A short look (C97, `lib/preview.ts`): the village for a visitor whose turn has not come.
   * The question about being watched is never asked, so someone who has never said yes to it is not
   * measured by the study. Optional private game memory is local to this browser. A count runs from when the world is shown,
   * and at its end `onEnd` unmounts the world.
   */
  preview?: {
    onEnd: () => void;
    /** The village is on the screen, or it is not going to be (C115). */
    onReady?: () => void;
    onFail?: () => void;
    /** Something stands over the village: the count waits. */
    held?: boolean;
  } | null;
  /**
   * A night (C131): a guest of it, come in through its door. The world and the people in it, and nothing of
   * the echo: no question about watching, no meter, no envelopes, no mirror, no lanterns, nobody standing in.
   */
  night?: NightProp | null;
}

/** The look's two lines, in both languages: how long is left, and how to move. */
const LOOK: Record<Lang, { left: (s: number) => string; keys: string; thumb: string }> = {
  en: { left: (s) => `Preview · ${s} s`, keys: "W A S D to walk, drag to look", thumb: "Drag the stick to walk" },
  tr: { left: (s) => `Önizleme · ${s} sn`, keys: "Yürümek için W A S D, bakmak için sürükle", thumb: "Yürümek için kolu sürükle" },
};

/** How long the count's sentence must have been on the consent card for a yes to cover it. */
const SENTENCE_READ_MS = 2000;
const MeetYourEcho = lazy(() => import("@/components/world/MeetYourEcho"));

export default function ParcelCanvas({ localLayer, exitWorld, stations = null, demo = null, pilot = null, preview = null, night = null, ...manifest }: ParcelCanvasProps) {
  const lanterns=!demo&&!pilot&&!preview&&!stations&&!night;
  // Cards in front of the person (C116): off, but for a demo, which was built round them.
  const cards = CARDS || !!demo;
  // One chain for the life of the page. It arms itself if this browser has already consented.
  //
  // It is deliberately never disposed. Disposal is the right thing on a real unmount, and it is
  // what /play does, but React StrictMode unmounts and remounts the effects while this useMemo
  // keeps the same instance, so a cleanup that disposed would leave every development mount
  // holding a dead chain. What is left running is the collector's 2 s interval, which flushes an
  // empty buffer and sends nothing.
  // A night's guest is never measured (C131): the chain is a look's, which never arms, and the world's
  // panels are told the question was answered no, so talking and acting need nothing more.
  const guest = !!preview || !!night;
  const chain = useMemo<MeasureChain>(() => createMeasureChain({ preview: guest }), [guest]);
  const measured = useMeasureChain(chain);
  const { posterior, log } = measured;
  const consent = night ? "declined" : measured.consent;

  // What the person here does and leaves undone, ten times a second, and whoever learns from it (C117, C118): in the
  // open village and in a room, never in a demo, a study's visit or a look. One for the life of the page, so a raft
  // crossing goes on in the same one; it attends while the page is shown, and nothing is sensed without a yes.
  const sense = useMemo(() => (lanterns ? new Sense({ chain, sink: brain, doings, reads: () => panelNow() !== null }) : undefined), [chain, lanterns]);
  useEffect(() => sense?.attend(), [sense]);
  useEffect(() => setTabs({ live: !!sense, guesses: cards && !pilot }), [sense, cards, pilot]);

  // One handle for the life of the page, for the same reason the chain is: the world is built with
  // it once, and a new instance would leave the HUD writing into something nothing reads.
  const touch = useMemo(() => createTouchControls(), []);
  const coarse = useCoarsePointer();
  // The inspector's open state lives here now, so a backtick and a thumb reach ONE piece of state.
  const [inspecting, setInspecting] = useState(false);
  // One thing open over the world at a time (C96): the inspector used to open over the mirror, each
  // with its own way of closing. A panel opening closes it, and it opening closes the panel.
  const panel = usePanel();
  const panelOpen = panel !== null;
  useEffect(() => {
    if (panelOpen) setInspecting(false);
  }, [panelOpen]);
  useEffect(() => {
    if (inspecting) closePanel();
  }, [inspecting]);
  // Escape closes whatever is open. The envelopes did it for every panel (C89), and where there are none nobody did.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code === "Escape") closePanel();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  // The privacy page's line to it ("what is measured, in detail").
  useEffect(() => {
    const ask = () => setInspecting(true);
    window.addEventListener("echo:inspector", ask);
    return () => window.removeEventListener("echo:inspector", ask);
  }, []);

  // Both of these stay empty for the life of an ordinary parcel: only the slice emits them, and
  // there is no slice unless the server said there could be one.
  const [reactions, setReactions] = useState<ReactionReading[]>([]);
  const [beat, setBeat] = useState<string | null>(null);
  const onReaction = useCallback((r: ReactionReading) => {
    setReactions((prev) => [...prev.filter((p) => p.channel !== r.channel), r]);
  }, []);

  // The world, so the panel can ask the walk layer what it has measured. It is read from the
  // world's own layer registry rather than from a reference kept here, so this cannot go on naming
  // a layer the list stopped building.
  const world = useRef<PlanetWorld | null>(null);
  const walk = useCallback(() => world.current?.context().layer<WalkLayer>("walk")?.tally() ?? null, []);

  // The echo's hands on the body, for when the person lets it play (C119). What it does then is not their doing, so the
  // chain takes none of it.
  useEffect(() => {
    if (!sense) return;
    brain.hands = new Play({ sense, doings, brain, player: () => world.current?.context().layer<PlayerLayer>("player") ?? null, plays: (on) => chain.echoPlays(on) });
    return () => {
      brain.takeBack();
      brain.hands = null;
    };
  }, [sense, chain]);

  const layers = useCallback(
    (built: PlanetWorld): WorldLayer[] => {
      const list = parcelLayers({ chain, lanterns, touch, sense, slice: sliceOptionsFor(stations, { onReaction, onBeat: setBeat }) });
      // Their own figure beside them, when they ask for it (C119): after the sense, whose ground it looks at too.
      if (sense) list.push(companionLayer());
      if (localLayer && !guest) list.push(localLayer());
      // A handle for the browser tests, and for anyone debugging in a console. Never in a
      // production bundle: the demo must not carry a way to move the player it did not earn.
      // The two layers are read out of the world's own registry, so this cannot go on naming
      // something the list stopped building, and it is only ever attached where there is a slice
      // for it to name.
      if (stations && process.env.NODE_ENV !== "production") {
        (window as unknown as { __demo?: unknown }).__demo = {
          world: built,
          chain,
          get player() {
            return built.context().layer<PlayerLayer>("player");
          },
          get slice() {
            return built.context().layer<SliceLayer>("slice");
          },
        };
      }
      // The same, for any parcel in development: how a browser script looks at the village from where
      // its people are (placing the player beside them). Never in a production bundle, unless a test
      // build asks for it (`NEXT_PUBLIC_ECHO_WORLD_HANDLE=1`, which no deployment sets): a played visit
      // measured against a production build that later edits cannot change.
      // The ground grain's own modules, for the test that draws with them (tests/e2e/groundGrain.spec.ts): the bundler keeps them to itself.
      if (process.env.NODE_ENV !== "production")
        void Promise.all([import("three"), import("@/game/world/groundGrain")]).then(([THREE, grain]) => ((window as unknown as { __parts?: unknown }).__parts = { THREE, grain }));
      if (process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_ECHO_WORLD_HANDLE === "1") {
        (window as unknown as { __world?: PlanetWorld }).__world = built;
        // and what is being learned, for the script that counts its ticks (tests/e2e/brain.spec.ts)
        (window as unknown as { __brain?: unknown }).__brain = { brain, sense };
      }
      return list;
    },
    [chain, lanterns, touch, sense, stations, onReaction, localLayer, guest],
  );

  // The village's changes (C44), fetched BEFORE the world is built so the browser generates the same
  // people the talk route does. One small request; a parcel with no commons has no village and does
  // not wait, and a request that fails or takes too long builds the seed's village, as the route would.
  const hasVillage = Boolean(manifest.commons);
  const [changes, setChanges] = useState<readonly LifeChange[] | null>(hasVillage ? null : []);
  // The marks acts have left (C45), from the same request: drawn by the interact layer once it exists.
  const marks = useRef<readonly WorldEffect[]>([]);
  useEffect(() => {
    if (!hasVillage) return;
    let live = true;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 2500);
    fetch(`/api/village/changes?${worldQuery(manifest.cell)}`, { signal: ctl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { changes?: LifeChange[]; effects?: WorldEffect[] } | null) => {
        if (!live) return;
        marks.current = Array.isArray(d?.effects) ? d.effects : [];
        setChanges(Array.isArray(d?.changes) ? d.changes : []);
      })
      .catch(() => {
        if (live) setChanges([]);
      })
      .finally(() => clearTimeout(timer));
    return () => {
      live = false;
      ctl.abort();
      clearTimeout(timer);
    };
  }, [manifest.cell, hasVillage]);

  // ── crossing to the next parcel by raft (C57) ─────────────────────────────────────
  // The parcel the person is in now. It starts as the page's and moves when a raft crosses; the
  // world canvas keeps the page's, so it never rebuilds — the crossing hands it a successor instead.
  const [here, setHere] = useState(manifest.cell);
  /** Whose shore it is, once a raft has brought the person to one that is not the page's. */
  const [hereName, setHereName] = useState<string | null>(null);
  const [shore, setShore] = useState(false);
  const adopt = useRef<((next: PlanetWorld) => void) | null>(null);

  // What the echo sealed about the stranger before each moment (C89): never in a pilot visit.
  const envelopes = useEnvelopes(() => world.current, consent, cards && !pilot, here, !demo);
  // Your echo standing in for you when you leave a room (C103): the yes, and where it has earned the right to.
  const standIn = useStandIn(envelopes, consent, here);
  const words = useWords(consent);
  // When the count's sentence came onto the consent card (C91): a yes covers it only if it had been
  // there long enough to be read. The answer to "is the count on" can land a moment before the click.
  const sentenceAt = useRef<number | null>(null);
  useEffect(() => {
    if (envelopes.count.on && sentenceAt.current === null) sentenceAt.current = performance.now();
  }, [envelopes.count.on]);
  const [leaving, setLeaving] = useState(false);
  const asked = useRef(false);
  useEffect(() => {
    type Job = { cell: string; next: PlanetWorld | null; dropped: boolean };
    let job: Job | null = null;
    let live = true;
    const drop = () => {
      if (!job) return;
      job.dropped = true;
      job.next?.dispose();
      job = null;
    };
    const prepare = async (j: Job, from: PlanetWorld) => {
      // The next parcel's village as conversations have changed it, and its marks, as on a first visit.
      let changesThere: LifeChange[] = [];
      let marksThere: WorldEffect[] = [];
      try {
        const r = await fetch(`/api/village/changes?${worldQuery(j.cell)}`);
        const d = r.ok ? ((await r.json()) as { changes?: LifeChange[]; effects?: WorldEffect[] }) : null;
        changesThere = Array.isArray(d?.changes) ? d.changes : [];
        marksThere = Array.isArray(d?.effects) ? d.effects : [];
      } catch {
        // The seed's village: what a first visit would see if the store were down.
      }
      if (j.dropped || !live) return;
      const next = from.successor({ cell: j.cell, changes: changesThere });
      j.next = next;
      for (const layer of parcelLayers({ chain, lanterns, touch, sense })) next.addLayer(layer);
      try {
        await next.start();
      } catch {
        if (job === j) drop();
        return;
      }
      if (j.dropped || !live || job !== j || world.current !== from) {
        if (job === j) drop();
        else next.dispose();
        return;
      }
      // The body, the raft, its speed and the eye behind it, carried into the next frame.
      const fromPlayer = from.context().layer<PlayerLayer>("player");
      const toPlayer = next.context().layer<PlayerLayer>("player");
      const carried = fromPlayer && toPlayer ? carryHandoff(fromPlayer.handOff(), from.frame, next.frame) : null;
      if (!carried || !toPlayer || !fromPlayer?.onRaft()) {
        drop();
        return;
      }
      toPlayer.adopt(carried);
      next.context().layer<InteractLayer>("interact")?.setMarks(marksThere);
      job = null;
      // In one task: the old world gives up the renderer and goes, the new one starts drawing.
      from.handOver(next);
      from.dispose();
      chain.breakPath();
      next.wake();
      adopt.current?.(next);
      setHere(j.cell);
      setHereName(next.region.village?.settlement.name ?? null);
      setShore(true);
      try {
        window.history.replaceState(window.history.state, "", `/parcel/${j.cell}${window.location.search}`);
      } catch {
        // The address is a convenience; the crossing has happened either way.
      }
    };
    const watch = setInterval(() => {
      const from = world.current;
      if (!from || from.phase !== "ready") return;
      const ctx = from.context();
      const player = ctx.layer<PlayerLayer>("player");
      if (!player) return;
      const at = player.position();
      const [xm, ym] = ctx.frame.toLocalM(at.x, at.y);
      // Only the stranger's own raft crosses, and only once it is well past the line.
      const want = player.onRaft() && outsideBy(ctx.frame.patch, xm, ym) >= CROSSING.intoM ? cellAtLocal(ctx.frame.patch, xm, ym) : null;
      if (job && job.cell !== want) drop();
      if (!want || job) return;
      job = { cell: want, next: null, dropped: false };
      void prepare(job, from);
    }, 400);
    return () => {
      live = false;
      clearInterval(watch);
      drop();
    };
  }, [chain, lanterns, touch, sense]);

  // ── your own land and house (C59) ─────────────────────────────────────────────────
  // Whose land this is and what stands on it, asked of the home route for the parcel the person is
  // on now, and handed to whichever world is showing it. Before the consent card is answered there
  // is no identity to ask with, so it asks again once there is.
  const homeState = useRef<{ cell: string; home: Home | null; owner: boolean; look: Look | null } | null>(null);
  const [owned, setOwned] = useState(false);
  const applyHome = useCallback((w: PlanetWorld | null) => {
    const st = homeState.current;
    if (!w || !st || w.region.cell !== st.cell) return;
    w.context().layer<HomeLayer>("home")?.setHome({ home: st.home, owner: st.owner });
    if (st.look) w.context().layer<PlayerLayer>("player")?.setLook(st.look);
  }, []);
  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        if (consent !== "unset") await ensureIdentity();
        const r = await fetch(`/api/home?cell=${encodeURIComponent(here)}`, { headers: consent !== "unset" ? identityHeaders() : {} });
        const d = r.ok ? ((await r.json()) as { owner?: boolean; home?: Home | null; look?: Look | null }) : null;
        if (!live || !d) return;
        homeState.current = { cell: here, home: d.home ?? null, owner: Boolean(d.owner), look: d.look ?? null };
        setOwned(Boolean(d.owner));
        applyHome(world.current);
      } catch {
        // No house to show; the land is still the land.
      }
    })();
    return () => {
      live = false;
    };
  }, [here, consent, applyHome]);

  // ── a short look (C97) ───────────────────────────────────────────────────────
  // The count starts when the world is on the screen, not when the page was asked for: the seconds a
  // slow machine spends building the ground are not seconds of looking.
  const [shownAt, setShownAt] = useState<number | null>(null);
  // An agent of theirs may send their echo out from this page while they are away (C125), where they have let it.
  useWalk(lanterns && shownAt !== null && consent === "accepted", here, useCallback(() => world.current, []), standIn.on);
  useSignature(lanterns && shownAt !== null && consent === "accepted");
  // A solo visit or a private guest rehearsal. No private memories exposed on a demo machine,
  // no mid-study feedback and no second identity in a shared room.
  const [talking, setTalking] = useState(false);
  useEffect(() => {
    const change = (e: Event) => setTalking(Boolean((e as CustomEvent).detail));
    window.addEventListener("echo:talking", change);
    return () => window.removeEventListener("echo:talking", change);
  }, []);
  const canRehearse = !!preview && !demo && !pilot && !stations;
  const privateVisit = CARDS && (canRehearse || (lanterns && consent !== "unset")) && !worldRoom(here);
  const visit=useVisitEcho(privateVisit,world,panelOpen||talking||inspecting);
  const mayMeet = privateVisit && !talking && shownAt !== null;
  // The same links where the cards are off (C116): what they promise is the page that shows it learning.
  const mayLook = !cards && !!sense && shownAt !== null && consent !== "unset";
  useEffect(() => {
    if (!mayMeet && !mayLook) return;
    const meet = () => {
      const hash=window.location.hash;
      if(hash!=="#meet-your-echo"&&hash!=="#your-echo"&&hash!=="#learning")return;
      if(mayLook)openPanel("live");
      else{
        visit.openLoss.current=hash==="#learning";
        openPanel(hash==="#meet-your-echo"?"encounter":"visit");
      }
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    };
    meet();
    window.addEventListener("hashchange", meet);
    return () => {
      window.removeEventListener("hashchange", meet);
      closePanel("encounter");
    };
  }, [mayMeet, mayLook]);
  const [left, setLeft] = useState(PREVIEW_MS);
  const onEnd = preview?.onEnd;
  const paused = useRef(0);
  const pausedAt = useRef<number | null>(null);
  const meeting = panel === "encounter" || panel === "visit" || talking;
  const held = meeting || !!preview?.held;
  useEffect(() => {
    if (!onEnd || shownAt === null) return;
    if (held) {
      pausedAt.current ??= performance.now();
      return;
    }
    if (pausedAt.current !== null) {
      paused.current += performance.now() - pausedAt.current;
      pausedAt.current = null;
    }
    const tick = setInterval(() => {
      const rest = PREVIEW_MS - (performance.now() - shownAt - paused.current);
      setLeft(Math.max(0, rest));
      if (rest > 0) return;
      clearInterval(tick);
      onEnd();
    }, 200);
    return () => clearInterval(tick);
  }, [onEnd, shownAt, held]);
  const look = LOOK[useLang()];

  if (changes === null) return <div className="relative h-full w-full" data-phase="changes"><VillageLoad /></div>;

  return (
    <WorldCanvas
      {...manifest}
      changes={changes}
      layers={layers}
      onPhase={(phase) => {
        if (phase === "failed") preview?.onFail?.();
        if (phase !== "ready") return;
        setShownAt((at) => at ?? performance.now());
        if (!pilot && !demo) step("village_ready");
        preview?.onReady?.();
      }}
      onWorld={(w, adoptNext) => {
        const first = world.current === null;
        world.current = w;
        adopt.current = adoptNext;
        // The page's own marks go on the page's own world; a crossed-into world brought its own.
        if (first) w?.context().layer<InteractLayer>("interact")?.setMarks(marks.current);
        if (first && w) setHereName(w.region.village?.settlement.name ?? null);
        // How far people come (C92): the open world, arrived in. A study's visit and a demo's are not counted.
        if (first && w && !pilot && !demo && !night) step("arrived");
        applyHome(w);
      }}
      className="relative h-full w-full"
    >
      {/* data-stations is the one place the server's answer is legible without a GL context, the
          way WorldCanvas exposes data-phase. It says "none" rather than going missing, because an
          absent attribute cannot tell a parcel with no stations apart from a HUD that has not
          rendered yet, and the thing worth testing is precisely that a refused parameter left
          this saying "none". */}
      <span hidden data-stations={stations ?? "none"} />

      {/* The place, the meter, the news, the map, the menu and the way back (C68): one HUD where
          there were five cards. */}
      <WorldHud
        cards={cards}
        live={!!sense}
        readiness={!CARDS||shownAt===null||demo||pilot||night?null:privateVisit?
          <EchoBar session={visit} talking={talking}/>:
          standIn.on&&standIn.standing&&worldRoom(here)?
            <RoomReadiness records={standIn.standing} moment={envelopes.book.chain.at(-1)?.kind} talking={talking} words={words.on}/>:null}
        observe={privateVisit?visit.observe:undefined}
        world={() => world.current}
        name={hereName}
        owned={owned}
        shore={shore}
        cell={here}
        coarse={coarse}
        consent={consent}
        inspecting={inspecting}
        onToggleInspector={() => setInspecting((v) => !v)}
        study={!!pilot || !!night}
        mayMeet={mayMeet}
        preview={canRehearse}
        rooms={!pilot && !demo && !preview && !night && roomable(here)}
        under={!cards || pilot || preview ? null : <>{mayMeet&&!panelOpen&&<VisitButton session={visit}/>}<EnvelopeChip env={envelopes} /></>}
        onBack={(e) => {
          if (exitWorld) { e.preventDefault(); exitWorld(); return; }
          // Out of a night is its own page, where its question is (C131).
          if (night) {
            e.preventDefault();
            window.location.assign(nightHome(night));
            return;
          }
          // Leaving with envelopes never opened: asked once, and the second press goes.
          if (!cards || pilot || asked.current || envelopes.ready < LEAVING_AT) return;
          asked.current = true;
          e.preventDefault();
          setLeaving(true);
        }}
        meter={
          // Handed the same chain state the inspector gets, so the glance and the panel cannot
          // disagree; what it may say about it is decided in recognitionReading.ts. None in a pilot visit.
          // Where they are learned from as they play (C118) it is that learning's corner instead.
          canRehearse && mayMeet && !panelOpen ? <VisitButton session={visit} /> : pilot || preview || night ? null : sense ? <LearningGauge coarse={coarse} keyed={!cards} /> : <RecognitionMeter posterior={posterior} log={log} consent={consent} sealing={!envelopes.stopped} onInspect={() => setInspecting((v) => !v)} />
        }
      />

      {/* The beat's line, and nothing that names what to look for: the slice is judged on whether
          a person notices the consequence unprompted. */}
      {beat ? (
        <p className="hud-shadow hud-in pointer-events-none absolute bottom-28 left-1/2 -translate-x-1/2 font-serif text-[15px] text-parchment/85 max-sm:bottom-[13rem] max-sm:w-[80vw] max-sm:text-center">
          {beat}
        </p>
      ) : null}

      {/* A look: how long is left, and the one thing needed to use it. In the place the how-to card
          takes on a visit, which a look never shows (it follows the consent question). */}
      {preview && !meeting && shownAt !== null ? (
        <div data-preview-left={Math.ceil(left / 1000)} className="pointer-events-none absolute right-4 top-[4rem] z-20 flex flex-col items-end gap-1 max-sm:top-[6.5rem] sm:right-4">
          <p className="hud-pop px-4 py-1.5 text-[13px] tabular-nums text-parchment">{look.left(Math.ceil(left / 1000))}</p>
          <p className="hud-shadow text-right text-[12px] text-parchment/85 max-sm:hidden">{coarse ? look.thumb : look.keys}</p>
        </div>
      ) : null}

      {/* Never asked on a look: unanswered is off (see the header), so a look by someone who has never
          said yes measures nothing. A guest never inherits consent from an earlier visit. */}
      <ConsentCard
        consent={preview || night ? "declined" : consent}
        crowd={envelopes.count.on}
        onAccept={() => {
          chain.accept();
          if (!pilot && !demo) step("watched");
          // Said yes with the count's sentence on the card (C91): that yes covers it, if the sentence
          // had stood there two seconds. Otherwise the envelopes' panel asks, in its own words.
          if (envelopes.count.on && sentenceAt.current !== null && performance.now() - sentenceAt.current >= SENTENCE_READ_MS) void envelopes.setAdding(true);
        }}
        onDecline={() => {
          chain.decline();
          if (!pilot && !demo) step("declined");
        }}
      />

      {/* Talking to a villager, where the cell has a village (C42). It reads the villagers layer out of
          the same ref the minimap does, so a parcel with no village simply never shows it. */}
      {privateVisit && panel === "visit" && world.current && <VisitLetters session={visit} world={world.current} />}
      <VillagerTalk visit={privateVisit ? visit : undefined} preview={guest} world={() => world.current} cell={here} consent={consent} coarse={coarse} />

      {/* Everything within reach, and the act (C45): one prompt, the registry's verbs, the echo and
          the village told. It opens the conversation above with `T`. */}
      <Interact memory={privateVisit&&visit.enabled?visit:undefined} world={() => world.current} cell={here} consent={consent} chain={chain} coarse={coarse} look={!!preview} />
      <Gatherings observe={privateVisit?visit.observe:undefined} world={() => world.current} cell={here} consent={consent} chain={chain} />
      {/* Now and then, the one encounter that would teach the echo most (C63), only with consent. Never in a night. */}
      {night ? null : <Director world={() => world.current} cell={here} consent={consent} chain={chain} pace={pilot ? "pilot" : demo ? "demo" : "world"} />}
      {night ? null : <Moments world={() => world.current} chain={chain} pilot={pilot ? { n: pilot.n } : null} />}
      {night ? (
        <NightPanel cell={manifest.cell} night={night} />
      ) : pilot ? (
        <PilotOverlay pilot={pilot} />
      ) : (
        <>
          {/* What your echo did while you were away, and where it waits (C64). */}
          <EchoAway world={() => world.current} cell={here} consent={consent} />
          {/* Your echo and a friend's, met while you were both away (C71); and whom yours may meet. */}
          <EchoMeeting world={() => world.current} cell={here} consent={consent} guide={!!demo} />
          {demo ? <DemoOverlay demo={demo} /> : null}
          <EchoPairs consent={consent} />
          {/* A village room with friends (C101): the door, the room's chip and the line said. Not in the demo. */}
          {demo || preview ? null : <RoomPanel cell={manifest.cell} world={() => world.current} standIn={standIn} words={words} />}
          {/* How the echo sees you and what moved it, with your say over it (C61): `Y`, or the meter. */}
          <Mirror consent={consent} onAccept={() => chain.accept()} onRevoke={() => chain.revoke()} />
          {/* What the live network is learning, and stop, or forget me (C118): the corner, or the menu. */}
          {sense ? <LearningPanel chain={chain} alone={!worldRoom(here)} /> : null}
          {/* What the echo sealed before each moment, opened afterwards (C89): `O`, the envelope, the way out. */}
          {cards ? <EnvelopesPanel env={envelopes} consent={consent} mayMeet={mayMeet} /> : null}
          {mayMeet && panel === "encounter" && world.current ? (
            <Suspense fallback={<VillageLoad />}>
              <MeetYourEcho memory={visit.enabled?visit.state:undefined} visit={visit.result} key={here} world={world.current} env={envelopes} consent={preview ? "declined" : consent} />
            </Suspense>
          ) : null}
          {cards ? <EnvelopeAsides env={envelopes} coarse={coarse} leaving={leaving} onStay={() => setLeaving(false)} onLeave={() => window.location.assign("/")} /> : null}
        </>
      )}
      <ReportPanel cell={here} />
      {localLayer || pilot || preview || demo || night ? null : <GamesRail />}

      {/* Exactly one of these two is ever passed, and which one IS the mode: reactions where there
          are stations to react, the walk tally where there are none. Not in a pilot visit (C75), nor
          where the live network learns, but for whoever works on it: it tells of somebody along named lines. */}
      {pilot || night || (sense && process.env.NODE_ENV === "production") ? null : (
        <Inspector
          posterior={posterior}
          log={log}
          consent={consent}
          onRevoke={() => chain.revoke()}
          reactions={stations ? reactions : undefined}
          walk={stations ? undefined : walk}
          open={inspecting}
          onOpenChange={setInspecting}
        />
      )}

      {/* Last, so it paints over the HUD it shares a screen with, and only where there is a thumb to
          use it. The consent card is answered first: see the header. */}
      {/* Not while the envelopes are open (C89), or what it is learning: the panel fills a phone's screen, and a
          thumbstick painted over its last lines would take the taps meant for them. */}
      {coarse && !talking && (consent !== "unset" || preview || night) && !envelopes.open && panel !== "live" && !meeting ? (
        <TouchControls handle={touch} />
      ) : null}
    </WorldCanvas>
  );
}
