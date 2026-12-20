/**
 * From here to there on foot (C119): the corners to walk to, for an echo that has the body.
 *
 * Where to go is the person's way of choosing, and the network's to guess. How to get there round a house is nobody's,
 * so it is worked out here: straight, when nothing stands between; else the villagers' own way round their houses
 * (`nav.ts`), which is how anybody goes through a village; and where trees, the sea or a market's stall stand in that
 * too, a search over half-metre squares, the same one the village without a screen has (`packages/sim/src/ground.ts`).
 *
 * IT RUNS BETWEEN TWO FRAMES of somebody's game, so it looks at so many squares and no more. A place it finds no way to
 * within that is a place the echo does not set out for. What it has seen of the ground it remembers, until the walls
 * may have moved: a door opened, a stall set up.
 */
import type { At } from "@echo/brain";

/** The ground, as it can be asked: metres, x east, y south. */
export interface Walks {
  /** Can a body stand here, with `r` metres about it (its own width when not said)? */
  open(x: number, y: number, r?: number): boolean;
  /** The villagers' way from a to b: the corners between, none when it is straight or there is no village. */
  road(ax: number, ay: number, bx: number, by: number): readonly At[];
}

/** The search's window, half-metre squares a side: nothing the echo heads for is further than about eighty metres. */
const W = 256;
/** Squares looked into before it gives up. */
const MOST = 9000;
/** With this much about the body there is room to spare; with less it brushes past, and goes there only if it must. */
const ROOM_M = 0.6;
/** What cannot be stood on (a house, a well, a tree) is reached when one stands this near it. */
const BESIDE_M = 4;

const DI = [1, -1, 0, 0, 1, 1, -1, -1], DJ = [0, 0, 1, -1, 1, -1, 1, -1];
const key = (i: number, j: number): number => (i + 32768) * 65536 + (j + 32768);

export class Ways {
  /** 0 nobody fits, 1 a body fits, 2 with room to spare. */
  private squares = new Map<number, number>();
  private cost = new Float32Array(W * W);
  private from = new Int32Array(W * W);
  private seen = new Int32Array(W * W);
  private shut = new Int32Array(W * W);
  private turn = 0;

  constructor(private ground: Walks) {}

  /** The walls may have moved. */
  forget(): void {
    this.squares.clear();
  }

  private square(i: number, j: number): number {
    const k = key(i, j);
    let v = this.squares.get(k);
    if (v === undefined) {
      const x = i / 2, y = j / 2;
      v = !this.ground.open(x, y) ? 0 : this.ground.open(x, y, ROOM_M) ? 2 : 1;
      this.squares.set(k, v);
    }
    return v;
  }

  /** Straight from a to b with nothing in between: with room to spare, or (1) just about. */
  clear(a: At, b: At, room = 2): boolean {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.25);
    for (let k = 1; k <= n; k++) if (this.square(Math.round((a.x + ((b.x - a.x) * k) / n) * 2), Math.round((a.y + ((b.y - a.y) * k) / n) * 2)) < room) return false;
    return true;
  }

  /** The place itself, or the nearest one beside it that can be stood on, on the side one comes from. */
  private beside(p: At, a: At): At | null {
    const ci = Math.round(p.x * 2), cj = Math.round(p.y * 2), n = BESIDE_M * 2;
    if (this.square(ci, cj) === 2) return p;
    let best: At | null = null, top = Infinity;
    for (let j = -n; j <= n; j++)
      for (let i = -n; i <= n; i++) {
        const d = Math.hypot(i, j) / 2;
        if (d > BESIDE_M || d >= top) continue;
        const x = (ci + i) / 2, y = (cj + j) / 2, s = d + 0.15 * Math.hypot(x - a.x, y - a.y);
        if (s >= top) continue;
        const v = this.square(ci + i, cj + j);
        if (v && s + (v === 1 ? 0.4 : 0) < top) (top = s + (v === 1 ? 0.4 : 0)), (best = { x, y });
      }
    return best;
  }

  /** The corners of the way from a to b, b (or the nearest place beside it) last; none when there is no way. */
  way(a: At, b: At): At[] {
    const end = this.beside(b, a);
    if (!end) return [];
    if (this.clear(a, end)) return [end];
    const via = [...this.ground.road(a.x, a.y, end.x, end.y), end];
    if (via.length > 1 && via.every((p, i) => this.clear(i ? via[i - 1]! : a, p))) return via;
    return this.search(a, end);
  }

  /** The shortest way over the squares, from the one nearest a to the one nearest b, pulled tight. */
  private search(a: At, b: At): At[] {
    const { cost, from, seen, shut } = this;
    const ai = Math.round(a.x * 2), aj = Math.round(a.y * 2), bi = Math.round(b.x * 2), bj = Math.round(b.y * 2);
    if (Math.abs(ai - bi) > W - 8 || Math.abs(aj - bj) > W - 8) return [];
    const i0 = Math.round((ai + bi) / 2) - W / 2, j0 = Math.round((aj + bj) / 2) - W / 2;
    const at = (i: number, j: number) => (j - j0) * W + (i - i0);
    const goal = at(bi, bj), turn = ++this.turn;
    // a heap of squares by what the way through them comes to at least
    const heap: number[] = [], worth: number[] = [];
    const push = (k: number, v: number) => {
      let i = heap.length;
      heap.push(k), worth.push(v);
      for (let p = (i - 1) >> 1; i && worth[p]! > v; p = (i - 1) >> 1) (heap[i] = heap[p]!), (worth[i] = worth[p]!), (i = p);
      (heap[i] = k), (worth[i] = v);
    };
    const pop = (): number => {
      const top = heap[0]!, k = heap.pop()!, v = worth.pop()!, n = heap.length;
      if (!n) return top;
      let i = 0;
      for (let c = 1; c < n; c = 2 * i + 1) {
        if (c + 1 < n && worth[c + 1]! < worth[c]!) c++;
        if (worth[c]! >= v) break;
        (heap[i] = heap[c]!), (worth[i] = worth[c]!), (i = c);
      }
      (heap[i] = k), (worth[i] = v);
      return top;
    };
    const start = at(ai, aj);
    (cost[start] = 0), (from[start] = -1), (seen[start] = turn);
    push(start, 0);
    for (let left = MOST; heap.length && left; left--) {
      const k = pop();
      if (shut[k] === turn) continue;
      shut[k] = turn;
      if (k === goal) break;
      const i = (k % W) + i0, j = Math.floor(k / W) + j0;
      if (i <= i0 || j <= j0 || i >= i0 + W - 1 || j >= j0 + W - 1) continue;
      for (let q = 0; q < 8; q++) {
        const di = DI[q]!, dj = DJ[q]!, m = k + dj * W + di;
        if (shut[m] === turn) continue;
        const v = this.square(i + di, j + dj);
        // between two corners there is no squeezing through
        if (!v || (q > 3 && (!this.square(i + di, j) || !this.square(i, j + dj)))) continue;
        const g = cost[k]! + (q > 3 ? Math.SQRT2 : 1) * (v === 1 ? 3 : 1);
        if (seen[m] === turn && g >= cost[m]!) continue;
        (seen[m] = turn), (cost[m] = g), (from[m] = k);
        const hx = Math.abs(i + di - bi), hy = Math.abs(j + dj - bj);
        push(m, g + Math.max(hx, hy) + 0.414 * Math.min(hx, hy));
      }
    }
    if (shut[goal] !== turn) return [];
    const steps: At[] = [];
    for (let k = goal; k >= 0; k = from[k]!) steps.push({ x: ((k % W) + i0) / 2, y: (Math.floor(k / W) + j0) / 2 });
    steps.reverse();
    steps[steps.length - 1] = b;
    // as a person cuts the corners of a way they can see
    const out: At[] = [];
    for (let k = 0, here = a; k < steps.length - 1; ) {
      let far = k + 1;
      for (let n = steps.length - 1 - k; n > 1; n = Math.floor(n * 0.7))
        if (this.clear(here, steps[k + n]!) || (n < 8 && this.clear(here, steps[k + n]!, 1))) {
          far = k + n;
          break;
        }
      out.push((here = steps[(k = far)]!));
    }
    return out;
  }
}
