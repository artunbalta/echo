/**
 * The shadow of the point, for the page that shows it all: where it lies, how it has moved since this page was opened,
 * and where two hundred people who do not exist would lie. Two directions of a place that has a couple of hundred, and
 * nothing of the part without an end: it is drawn under that name only (`shadow` in @echo/brain, components/live/Shadow.tsx).
 */
import { Ways, fnv, gauss, rng, shadow, somewhere, type Net } from "@echo/brain";

export interface Cast {
  at: [number, number];
  path: [number, number][];
  /** Invented people, x and y in turn. */
  others: Float32Array | null;
}

/** Steps of the way that are kept; when there are more, every other one goes and they are taken half as often. */
const KEPT = 240;
const OTHERS = 240;

export class Caster {
  private path: [number, number][] = [];
  private every = 1;
  private n = 0;
  private others: Float32Array | null = null;
  private constructor(private ways: Ways, private shade: (c: ArrayLike<number>) => [number, number]) {}

  static of(net: Net): Caster | null {
    const ways = Ways.of(net);
    return ways && new Caster(ways, shadow(ways));
  }

  /** At every report, looked at or not: the way it goes is the whole of this visit's. */
  step(place: ArrayLike<number>): void {
    if (this.n++ % this.every) return;
    this.path.push(this.shade(place));
    if (this.path.length <= KEPT) return;
    this.path = this.path.filter((_, i) => i % 2 === 0);
    this.every *= 2;
  }
  cast(place: ArrayLike<number>): Cast {
    if (!this.others) {
      const r = rng(fnv("others"));
      this.others = Float32Array.from(Array.from({ length: OTHERS }, () => this.shade(somewhere(this.ways, () => gauss(r)))).flat());
    }
    return { at: this.shade(place), path: this.path, others: this.others };
  }
}
