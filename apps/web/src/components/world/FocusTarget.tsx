"use client";

import { useEffect, useRef } from "react";
import { Vector3 } from "three";
import type { PlanetWorld } from "@/game/world/PlanetWorld";
import type { NearThing } from "@/game/world/interactLayer";

/** Track the actual point in the scene. Keep verb choices in a stable
 * location so pointer users never have to chase a moving target. */
export function FocusTarget({
  world,
  thing,
  title,
}: {
  world: () => PlanetWorld | null;
  thing: NearThing;
  title: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const latest = useRef({ world, thing });
  latest.current = { world, thing };
  useEffect(() => {
    let ticket = 0;
    const point = new Vector3();
    const draw = () => {
      ticket = requestAnimationFrame(draw);
      const el = ref.current,
        { world, thing } = latest.current;
      const ctx = world()?.context();
      if (!ctx || !el) return;
      const [x, y] = ctx.frame.fromLocalM(thing.x, thing.y);
      const animal = thing.kind === "hen" ? 0.58 : thing.kind === "goat" ? 1.35 : thing.kind === "dog" ? 0.89 : 0;
      ctx.frame.toScene(x, y, animal || Math.min(1.7, 0.36 + thing.sizeM * 0.62), point);
      point.project(ctx.camera);
      el.style.visibility =
        point.z <= 1 && point.z >= -1 && Math.abs(point.x) < 0.85 && Math.abs(point.y) < 0.72
          ? "visible"
          : "hidden";
      el.style.left = 50 + 50 * point.x + "%";
      el.style.top = 50 - 50 * point.y + "%";
    };
    draw();
    return () => cancelAnimationFrame(ticket);
  }, []);
  return (
    <span ref={ref} aria-hidden className="echo-focus">
      {title}
    </span>
  );
}
