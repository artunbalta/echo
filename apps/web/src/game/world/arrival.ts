/** Local east/north metres. Only used at the birth of an encounter. */
type Point = { x: number; y: number };
type Ground = (x: number, y: number) => boolean;

/** Cover the width of the whole group, including a camera offset behind
 * the traveller. A point on the edge is still in view. */
export function outsidePicture(eye: Point, heading: number, halfAngle: number, p: Point, margin: number) {
  const dx = p.x - eye.x,
    dy = p.y - eye.y;
  const depth = dx * Math.cos(heading) + dy * Math.sin(heading);
  const across = Math.abs(dy * Math.cos(heading) - dx * Math.sin(heading));
  return depth < -margin || across * Math.cos(halfAngle) - depth * Math.sin(halfAngle) > margin;
}

export function clearLeg(a: Point, b: Point, open: Ground) {
  const n = Math.ceil(Math.hypot(a.x - b.x, a.y - b.y) / 0.8);
  for (let k = 0; k < n; k++) {
    if (!open(a.x + ((b.x - a.x) * k) / n, a.y + ((b.y - a.y) * k) / n)) return false;
  }
  return true;
}

/** Rotate the entire crossing around the traveller. This preserves the
 * passing distance, the timing of the meeting and both leg lengths. */
export function crossingRoute<T extends { from: Point; meet: Point; to: Point }>(
  path: T,
  outside: (p: Point) => boolean,
  open: Ground,
  traveller: Point,
) {
  const { from, to } = path;
  const turn = (p: Point, a: number) => ({
    x: traveller.x + (p.x - traveller.x) * Math.cos(a) - (p.y - traveller.y) * Math.sin(a),
    y: traveller.y + (p.y - traveller.y) * Math.cos(a) + (p.x - traveller.x) * Math.sin(a),
  });
  // On a narrow shore shorten the approach only after trying full routes.
  // Shorten the exit first, to leave the encounter timing intact.
  for (const length of [1, 0.75, 0.5, 0.35])
    for (let k = 0; k < 48; k++) {
      const a = (Math.ceil(k / 2) * (k % 2 ? 1 : -1) * Math.PI) / 24;
      const meet = turn(path.meet, a);
      const trim = (p: Point) => ({ x: meet.x + length * (p.x - meet.x), y: meet.y + length * (p.y - meet.y) });
      const start = trim(turn(from, a)),
        end = trim(turn(to, a));
      if (!outside(start) || !outside(end)) continue;
      if (!open(meet.x, meet.y)) continue;
      // A straight route must not pass through a stationary player.
      const dx = end.x - start.x,
        dy = end.y - start.y;
      const gap = Math.abs((traveller.x - start.x) * dy - (traveller.y - start.y) * dx) / Math.hypot(dx, dy);
      if (gap < 0.72 || !clearLeg(start, meet, open) || !clearLeg(end, meet, open)) continue;
      return { from: start, meet, to: end };
    }
  // A house may block the far leg of every straight crossing. Approach
  // the existing, walkable rendezvous from the side, then turn back.
  const m = path.meet;
  const bearing = Math.atan2(m.y - traveller.y, m.x - traveller.x);
  const reach = Math.hypot(from.x - m.x, from.y - m.y);
  for (const amount of [1, 0.78, 0.55, 0.4])
    for (let k = 0; k < 24; k++) {
      const theta = bearing + ((k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI) / 24;
      const p = { x: m.x + Math.cos(theta) * reach * amount, y: m.y + Math.sin(theta) * reach * amount };
      if (outside(p) && clearLeg(p, m, open)) return { from: p, meet: m, to: p };
    }
  return null;
}
