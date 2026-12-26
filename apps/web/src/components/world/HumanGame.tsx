"use client";

/**
 * A game of "Who's human?" on the page (DECISIONS C140): the village as every page of the game has it, the way into its
 * room, and the panel over it (`HumanPanel`).
 *
 * A WORLD OF ITS OWN, and a small one: `parcelLayers({ game: true })`, with nothing in it that is there for one person and
 * not for the others. No question about being watched, because nothing is: the chain is a look's, which never arms.
 *
 * ONE CLOCK. Every round is a new morning, and it is the same hour on every page and in the room, or the village's own
 * people would stand elsewhere on each. The world reads one clock object for as long as it lives, and the room's word
 * moves that.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { HUMAN, epochFor } from "@echo/shared";
import { WORLD_DAY_S, WORLD_EPOCH, worldClock } from "@echo/planet";

import HumanPanel from "@/components/world/HumanPanel";
import Interact from "@/components/world/Interact";
import TouchControls from "@/components/world/TouchControls";
import VillageLoad from "@/components/world/VillageLoad";
import WorldCanvas from "@/components/world/WorldCanvas";
import { createMeasureChain } from "@/game/world/measure";
import type { PlanetWorld } from "@/game/world/PlanetWorld";
import { parcelLayers } from "@/game/world/parcelWorld";
import { createTouchControls } from "@/game/world/touchInput";
import { canDrawVillage } from "@/lib/canDraw";
import { useLang } from "@/lib/lang";
import { useCoarsePointer } from "@/lib/pointerKind";
import { useHumanView, useRoomView } from "@/lib/villageRoom";

export interface HumanGameProps {
  cell: string;
  seed: string;
  seaLevel: number;
  peakElevation: number;
  radiusKm: number;
  k: number;
  commons: readonly string[];
  code: string;
  ticket: string;
  host: boolean;
}

export default function HumanGame({ code, ticket, host, ...manifest }: HumanGameProps) {
  const tr = useLang() === "tr", coarse = useCoarsePointer();
  const chain = useMemo(() => createMeasureChain({ preview: true }), []);
  const touch = useMemo(() => createTouchControls(), []);
  const clock = useMemo(() => {
    const { epochMs } = worldClock(WORLD_EPOCH);
    return { epochMs: epochFor(epochMs, WORLD_DAY_S * 1000, Date.now(), HUMAN.hour) };
  }, []);
  const world = useRef<PlanetWorld | null>(null);
  const [ready, setReady] = useState(false);
  const [can, setCan] = useState<boolean | null>(null);
  useEffect(() => setCan(canDrawVillage()), []);

  const { game, offset } = useHumanView(), room = useRoomView();
  const epoch = game?.epochMs;
  useEffect(() => {
    if (epoch) clock.epochMs = epoch - offset;
  }, [epoch, offset, clock]);

  const layers = useCallback(
    (built: PlanetWorld) => {
      if (process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_ECHO_WORLD_HANDLE === "1") (window as unknown as { __world?: PlanetWorld }).__world = built;
      return parcelLayers({ chain, touch, clock, game: true });
    },
    [chain, touch, clock],
  );
  const now = useCallback(() => world.current, []);

  if (can === false) return <VillageLoad error={tr ? "Bu tarayıcı köyü çizemiyor. Bağlantıyı Safari ya da Chrome’da aç." : "This browser cannot draw the village. Open the link in Safari or Chrome."} />;
  if (can === null) return <VillageLoad />;
  const free = room.status === "in" && (game?.phase === "lobby" || game?.phase === "round");
  return (
    <WorldCanvas {...manifest} changes={[]} layers={layers} onPhase={(p) => setReady(p === "ready")} onWorld={(w) => (world.current = w)} className="relative h-full w-full">
      {/* another round is another body: what the last one was doing is not this one's */}
      {free ? <Interact key={game?.round ?? 0} world={now} cell={manifest.cell} consent="unset" chain={chain} coarse={coarse} look alone /> : null}
      {coarse && ready ? <TouchControls handle={touch} /> : null}
      <HumanPanel world={now} cell={manifest.cell} code={code} ticket={ticket} host={host} link={`${window.location.origin}/human/${code}`} ready={ready} coarse={coarse} />
    </WorldCanvas>
  );
}
