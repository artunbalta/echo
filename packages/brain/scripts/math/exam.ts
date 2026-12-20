/**
 * The night's exam with its intervals (docs/MATH.md, 11). packages/sim lets the echoes of people kept apart walk without the
 * skill and with it at each leash, and passes the tightest leash at which they stand half as long against things and are
 * still taken for their own person, ten points fewer at most. It goes by the numbers as they come out. Here it is counted how
 * far those can be trusted: people are left out one after another, since the walks of one person's echo are alike. And how
 * far the next exam's will be, which counts the seconds in walks of their own and asks of ten points: a file of either kind
 * can be given. Beside what it asks stands what else becomes of the day: how much of it an echo is on its way, how many goals it
 * reaches in an hour, and how much of the standing was one single echo's.
 *
 *   node --import tsx scripts/math/exam.ts --from <exam.json> [--as exam]      what it is kept under in measured.json
 */
import { readFileSync } from "node:fs";
import { arg, keep, round } from "./common";
import { rng as draw } from "../../src/index";

interface Row { leash: number; who: number; taken: number; bits: number[]; tally: { seconds: number; headed: number; arrived: number; letGo: number; stuckS: number; into: number; inTheWay: number } }
const { net, rows } = JSON.parse(readFileSync(arg("from", ""), "utf8")) as { net: string; rows: Row[] }, people = [...new Set(rows.map((r) => r.who))], leashes = [...new Set(rows.map((r) => r.leash))].sort((a, b) => a - b);
/** Where the two things are counted in walks of their own, each is counted in its own. */
const apart = rows.some((r) => !r.bits.length), asked = rows.filter((r) => r.bits.length), walked = apart ? rows.filter((r) => !r.bits.length) : rows;
/** Where a row has the own point: among everybody's in its place, and first where it was asked of ten. */
const own = (r: Row) => (r.bits.length === people.length ? r.who : 0);
const told = (of: readonly Row[]) => {
  const w = of.filter((r) => !apart || !r.bits.length), q = of.filter((r) => r.bits.length), s = (f: (r: Row) => number) => w.reduce((a, r) => a + f(r), 0);
  return { onTheWay: s((r) => r.tally.headed) / Math.max(1, s((r) => r.tally.seconds)), reached: (3600 * s((r) => r.tally.arrived)) / Math.max(1, s((r) => r.tally.seconds)), stuck: (3600 * s((r) => r.tally.stuckS)) / Math.max(1, s((r) => r.tally.headed)), own: q.reduce((a, r) => a + (r.taken === r.who ? 1 : 0), 0) / Math.max(1, q.length), arrived: s((r) => r.tally.arrived) / Math.max(1, s((r) => r.tally.arrived + r.tally.letGo)), rough: (3600 * s((r) => r.tally.into + r.tally.inTheWay)) / Math.max(1, s((r) => r.tally.seconds)) };
};
/** A number worked out from all rows, and how far it goes up and down when one person after another is left out: 95 %. */
const sure = (f: (rows: readonly Row[]) => number) => {
  const n = people.length, all = f(rows), less = people.map((p) => f(rows.filter((r) => r.who !== p))), m = less.reduce((a, b) => a + b, 0) / n, w = 2.06 * Math.sqrt(((n - 1) / n) * less.reduce((s, v) => s + (v - m) ** 2, 0));
  return { is: round(all, 4), low: round(all - w, 4), high: round(all + w, 4) };
};
const at = (l: number) => (r: readonly Row[]) => told(r.filter((x) => x.leash === l));
/** The same question with more in it than yes or no: drawn against nine others, how often would the own point be the least surprised? Out of how many of the others were less. */
const ofTen = (r: Row): number => { let before = 0, s = 1; const n = r.bits.length - 1; r.bits.forEach((b, j) => (before += j !== own(r) && b < r.bits[own(r)] ? 1 : 0)); for (let k = 0; k < 9; k++) s *= Math.max(0, n - before - k) / (n - k); return 10 * s; };
const tens = (l: number) => (r: readonly Row[]) => { const of = r.filter((x) => x.leash === l && x.bits.length); return of.reduce((a, x) => a + ofTen(x), 0) / Math.max(1, of.length); };
const all = (l: number, f: (r: Row) => number) => round(walked.filter((r) => r.leash === l).reduce((a, r) => a + f(r), 0), 1);
/**
 * What the next exam can tell, from how much this one went up and down. One echo then says yes or no, asked of nine others
 * drawn, the same nine with the skill and without: how far apart the two answers lie from echo to echo, over the root of how
 * many echoes there are. At best, since the echoes of one person are alike. The seconds by the root of the hours.
 */
const next = (echoes: number, times: number, draws = 2000) => {
  const rand = draw(1), base = asked.filter((r) => r.leash === 0);
  return leashes.filter((l) => l).map((l) => {
    const other = asked.filter((r) => r.leash === l);
    let one = 0, two = 0, n = 0;
    base.forEach((a, i) => {
      const b = other[i];
      if (a.who !== b.who) throw new Error("the rows are not of the same echoes");
      for (let d = 0; d < draws; d++) {
        const nine = new Set<number>();
        while (nine.size < Math.min(9, a.bits.length - 1)) { const j = Math.floor(rand() * a.bits.length); if (j !== own(a)) nine.add(j); }
        const first = (r: Row) => ([...nine].every((j) => r.bits[own(r)] <= r.bits[j]) ? 1 : 0), by = first(a) - first(b);
        (one += by), (two += by * by), n++;
      }
    });
    const sd = Math.sqrt(two / n - (one / n) ** 2), half = sure((r) => at(l)(r).stuck / Math.max(1e-9, at(0)(r).stuck));
    return { leash: l, ownLessWithin: round((1.96 * sd) / Math.sqrt(echoes), 3), stuckOfWithoutWithin: round((half.high - half.low) / 2 / Math.sqrt(times), 2) };
  });
};
const found = { net, people: people.length, echoes: asked.filter((r) => r.leash === leashes[0]).length, luck: round(1 / asked[0].bits.length, 4), leashes: leashes.map((l) => ({
  leash: l, secondsStood: all(l, (r) => r.tally.stuckS), longest: Math.max(...walked.filter((r) => r.leash === l).map((r) => r.tally.stuckS)), hoursHeaded: all(l, (r) => r.tally.headed / 3600),
  stuck: sure((r) => at(l)(r).stuck), own: sure((r) => at(l)(r).own), ownOf100: sure((r) => 100 * at(l)(r).own), ofTen: sure(tens(l)), arrived: sure((r) => at(l)(r).arrived), rough: sure((r) => at(l)(r).rough), onTheWay: sure((r) => at(l)(r).onTheWay), reached: sure((r) => at(l)(r).reached),
  ...(l ? { reachedOfWithout: sure((r) => at(l)(r).reached / Math.max(1e-9, at(0)(r).reached)), onTheWayMore: sure((r) => at(l)(r).onTheWay - at(0)(r).onTheWay), stuckLess: sure((r) => at(0)(r).stuck - at(l)(r).stuck), stuckOfWithout: sure((r) => at(l)(r).stuck / Math.max(1e-9, at(0)(r).stuck)), ownLess: sure((r) => at(0)(r).own - at(l)(r).own), points: sure((r) => 100 * (at(0)(r).own - at(l)(r).own)), ofTenLess: sure((r) => tens(0)(r) - tens(l)(r)) } : {}),
})), ...(apart ? {} : { next: { echoes: 360, hours: 72, each: next(360, 6) } }) };
if ("next" in found) console.log("the next exam, at best:", JSON.stringify(found.next));
for (const { leash, ...v } of found.leashes) console.log(`leash ${leash}: ${Object.entries(v).map(([k, x]) => (typeof x === "number" ? `${k} ${x}` : `${k} ${x.is} [${x.low}, ${x.high}]`)).join("  ")}`);
keep(arg("as", "exam"), found, "echoes of invented people of packages/sim, in places no skill was practised in");
