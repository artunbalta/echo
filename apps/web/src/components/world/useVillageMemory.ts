"use client";
import { useCallback, useEffect, useRef, useState, type SetStateAction, type RefObject } from "react";
import type { PlanetWorld } from "@/game/world/PlanetWorld";
import type { PlayerLayer } from "@/game/world/playerLayer";
import type { VillagersLayer } from "@/game/world/villagersLayer";
import { areaAt, arrive, emptyAreas, Walk } from "@/lib/knowable/villageContext";
import { closePanel } from "@/lib/panels";
import { peekUserId } from "@/lib/identity";
import { FORGET_EVENT } from "@/lib/knowable/keeper";
import type { Scope } from "@/lib/knowable/readiness";
import {
  actionForecast,
  keyForMemory,
  packMemory,
  readMemory,
  remember,
  toHabit,
} from "@/lib/knowable/habits";
import type { Trial } from "@/lib/knowable/learning";
import type { Visit } from "@/lib/knowable/visit";

const empty = (): Visit => ({ initial: [], log: [] });
function scope() {
  try {
    return keyForMemory(peekUserId());
  } catch {
    return null;
  }
}
export type Observe = (
  verb: string,
  kind: string,
  predicted?: string,
  trial?: Trial,
  resident?: string,
) => void;

export function useVillageMemory(active: boolean, world: RefObject<PlanetWorld | null>, paused: boolean) {
  const [state, render] = useState<Visit>(empty);
  const [focus, focusOn] = useState<Scope>();
  const [enabled, toggle] = useState(false);
  const [returned, welcome] = useState(false);
  const [failed, fail] = useState(false);
  const [companion, show] = useState(false);
  const current = useRef(state);
  const key = useRef<string | null>(null);
  const write = useRef<string | null>(null);
  const previous = useRef<string | null>(null);
  const awake = useRef(active);
  awake.current = active;
  const reset = useCallback((value: Visit | null) => {
    previous.current = null;
    write.current = value ? key.current : null;
    toggle(!!value);
    welcome(!!value && !!(value.log.length || value.actions?.length));
    current.current = value ?? empty();
    render(current.current);
    if (!value) show(false);
  }, []);
  const restore = useCallback(() => {
    key.current = awake.current ? scope() : null;
    let stored = null;
    if (key.current)
      try {
        stored = localStorage.getItem(key.current);
      } catch {
        fail(true);
      }
    reset(readMemory(stored));
    previous.current = stored;
  }, [reset]);
  const forget = useCallback(() => {
    const k = key.current;
    if (k)
      try {
        localStorage.removeItem(k);
        fail(false);
      } catch {
        fail(true);
      }
    reset(null);
  }, [reset]);
  useEffect(() => {
    if (!active) {
      key.current = null;
      reset(null);
      return;
    }
    restore();
    const changed = (e: StorageEvent) => {
      if (e.key === null || e.key === "echo.userId" || e.key === key.current) {
        closePanel("visit");
        restore();
      }
    };
    const check = () => {
      if (scope() !== key.current) {
        closePanel("visit");
        restore();
      }
    };
    const timer = setInterval(check, 1200);
    window.addEventListener("storage", changed);
    window.addEventListener(FORGET_EVENT, forget);
    window.addEventListener("pageshow", check);
    return () => {
      window.removeEventListener("storage", changed);
      window.removeEventListener(FORGET_EVENT, forget);
      window.removeEventListener("pageshow", check);
      clearInterval(timer);
      write.current = null;
    };
  }, [active, restore, forget, reset]);
  const set = useCallback(
    (change: SetStateAction<Visit>) => {
      if (!awake.current) return;
      if (key.current !== scope()) {
        restore();
        return;
      }
      const before = current.current;
      const next = typeof change === "function" ? change(before) : change;
      if (next === before) return;
      const k = write.current;
      if (k) {
        try {
          // A stale tab may not resurrect an erased record or overwrite a newer one.
          if (localStorage.getItem(k) !== previous.current) {
            restore();
            return;
          }
          const serialized = packMemory(next);
          localStorage.setItem(k, serialized);
          previous.current = serialized;
          fail(false);
        } catch {
          write.current = null;
          toggle(false);
          fail(true);
          show(false);
        }
      }
      current.current = next;
      render(next);
    },
    [restore],
  );
  const enable = useCallback(() => {
    if (!awake.current || !key.current || key.current !== scope()) {
      fail(true);
      return;
    }
    write.current = key.current;
    toggle(true);
    set((s) => ({ ...s, areas: emptyAreas() }));
  }, [set]);
  const last = useRef({ stamp: -Infinity, id: "" });
  const observe = useCallback<Observe>(
    (verb, kind, predicted, trial, resident) => {
      if (!awake.current || !write.current || document.hidden) return;
      const id = kind + "/" + verb + "/" + (resident ?? ""),
        stamp = performance.now();
      if (last.current.id === id && stamp - last.current.stamp < 1200) return;
      last.current = { id, stamp };
      set((s) =>
        remember(s, {
          ...toHabit(verb, kind, predicted),
          ...(s.areas && resident && { resident }),
          trial: trial?.choices.includes(verb) ? trial : undefined,
        }),
      );
    },
    [set],
  );
  useEffect(() => {
    if (!enabled || paused || !active) return;
    // One forecast per movement bout, frozen before counting its steps.
    // Idling, holding a key and riding a boat cannot multiply correct calls.
    let walk = new Walk();
    let onWater = 0;
    let pace: ReturnType<typeof actionForecast> | undefined,
      settled = false;
    let moves = 0,
      runs = 0,
      jumped = false;
    const timer = setInterval(() => {
      const ctx = world.current?.context();
      const p = ctx?.layer<PlayerLayer>("player");
      if (document.hidden || !document.hasFocus() || !p || p.act()) {
        walk = new Walk();
        moves = runs = 0;
        pace = undefined;
        return;
      }
      const body = p.mover();
      const plan = ctx?.region.village?.plan;
      if (plan && current.current.areas && !p.aboard()) {
        const at = ctx.layer<VillagersLayer>("villagers")?.playerPosition();
        if (at) {
          const moving = p.wantsToMove() && (body.state === "walk" || body.state === "run");
          const area = walk.sample(at, areaAt(plan, at), moving);
          if (area) set((s) => arrive(s, area));
        }
      } else if (p.aboard()) walk = new Walk();
      if (body.jumpT >= 0 && !jumped) observe("jump", "path");
      jumped = body.jumpT >= 0;
      if (p.aboard() && p.wantsToMove()) {
        if (++onWater >= 10) {
          observe("row", "path");
          onWater = 0;
        }
      } else onWater = 0;
      if (!p.wantsToMove() || p.aboard()) {
        moves = runs = 0;
        pace = undefined;
        settled = false;
        return;
      }
      if (body.state !== "walk" && body.state !== "run") return;
      if (!moves && !settled)
        pace = actionForecast(current.current, "path", [{ id: "run" }, { id: "stroll" }]);
      moves++;
      if (body.state === "run") runs++;
      if (moves >= 10) {
        if (!settled) observe(runs > 5 ? "run" : "stroll", "path", pace?.winner?.id, pace?.trial);
        settled = true;
        pace = undefined;
        moves = runs = 0;
      }
    }, 300);
    return () => clearInterval(timer);
  }, [active, enabled, paused, observe, world, set]);
  return { state, set, focus, focusOn, enabled, returned, failed, enable, forget, observe, companion, show };
}
