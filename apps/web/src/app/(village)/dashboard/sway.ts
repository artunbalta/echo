/**
 * A dot of the map can be taken hold of, and the map answers as things do (C184). Every tie is a spring as long as it was drawn, every dot has a weight
 * that grows with what hangs on it, two that come too near push each other away, and the air slows them all. What one does to another the
 * other does back. Where the map was laid out (`lay.ts`) nothing pulls on anything: let go, it comes to rest there again.
 */
import type { Spot } from './lay';

/** Per unit of weight, a second squared: a tie, the ground under each of them, and two that touch. `AIR` is a second. */
const TIE = 90, GROUND = 7, PUSH = 260, AIR = 4.6, NEAR = 44, STEP = 1 / 120, FASTEST = 2600;
export class Sway {
  private ids = new Map<string, number>();
  private X = new Float64Array(0); private Y = this.X; private U = this.X; private V = this.X; private HX = this.X; private HY = this.X; private M = this.X;
  private ties: { i: number; j: number; long: number; k: number }[] = [];
  private held = -1; private tx = 0; private ty = 0; private hu = 0; private hv = 0; private left = 0;
  /** How long nobody has held any of them. Springs can lean on each other the wrong way round and stay so: the ground holds each of them faster by the second, and all of them get home. */
  private free = 0;
  /** Whether anything still moves. */
  moving = false;
  /** For whoever asked their computer for less movement: it follows and comes back, and does not swing. */
  calm = false;

  /** `keep`: the same map with somebody new on it. Everybody goes from where they are to where they now belong. */
  set(dots: readonly ({ id: string } & Spot)[], links: readonly (readonly [string, string])[], keep = false) {
    const was = new Map(this.ids), old = [this.X, this.Y, this.U, this.V], hand = [...was].find(([, i]) => i === this.held)?.[0], n = dots.length, of = () => new Float64Array(n);
    this.ids = new Map(dots.map((d, i) => [d.id, i])); [this.X, this.Y, this.U, this.V, this.HX, this.HY, this.M] = [of(), of(), of(), of(), of(), of(), of().fill(1)];
    const seen = new Set<string>(); this.ties = [];
    for (const [a, b] of links) { const i = this.ids.get(a), j = this.ids.get(b), key = Math.min(i!, j!) + '.' + Math.max(i!, j!); if (i === undefined || j === undefined || i === j || seen.has(key)) continue; seen.add(key); this.M[i] += 0.25; this.M[j] += 0.25; this.ties.push({ i, j, long: 0, k: 0 }); }
    dots.forEach((d, i) => { const o = keep ? was.get(d.id) : undefined; this.HX[i] = d.x; this.HY[i] = d.y; this.X[i] = o === undefined ? d.x : old[0][o]; this.Y[i] = o === undefined ? d.y : old[1][o]; if (o !== undefined) { this.U[i] = old[2][o]; this.V[i] = old[3][o]; } });
    for (const t of this.ties) { t.long = Math.hypot(this.HX[t.i] - this.HX[t.j], this.HY[t.i] - this.HY[t.j]); t.k = (TIE * this.M[t.i] * this.M[t.j]) / (this.M[t.i] + this.M[t.j]); }
    this.held = keep && hand !== undefined ? (this.ids.get(hand) ?? -1) : -1;
    this.free = 0; this.moving = this.held >= 0 || dots.some((_, i) => Math.hypot(this.X[i] - this.HX[i], this.Y[i] - this.HY[i]) > 0.3); if (!this.moving) this.rest();
  }
  at(id: string): Spot | undefined { const i = this.ids.get(id); return i === undefined ? undefined : { x: this.X[i], y: this.Y[i] }; }
  hold(id: string) { const i = this.ids.get(id); if (i === undefined) return; this.held = i; this.tx = this.X[i]; this.ty = this.Y[i]; this.hu = this.hv = this.free = 0; this.moving = true; }
  /** Where the hand is. */
  pull(x: number, y: number) { this.tx = x; this.ty = y; }
  /** It goes on as fast as the hand was going. */
  drop() { const i = this.held; if (i < 0) return; this.held = -1; const s = Math.hypot(this.hu, this.hv), c = this.calm ? 0 : s > FASTEST ? FASTEST / s : 1; this.U[i] = this.hu * c; this.V[i] = this.hv * c; }
  private rest() { this.X.set(this.HX); this.Y.set(this.HY); this.U.fill(0); this.V.fill(0); this.moving = false; this.left = 0; }

  /** So much time goes by. It is lived in steps of one length, so that it is the same on a slow screen and a fast one. Says whether there is more to come. */
  step(dt: number): boolean {
    if (!this.moving) return false;
    this.left += Math.min(dt, 0.05); const steps = Math.floor(this.left / STEP + 1e-9); this.left -= steps * STEP; const { X, Y, U, V, HX, HY, M, held } = this, n = X.length, FX = new Float64Array(n), FY = new Float64Array(n);
    for (let s = 0; s < steps; s++) {
      if (held < 0) this.free += STEP;
      const more = 1 + Math.min(60, (this.free / 0.8) ** 3), ground = GROUND * more, slow = Math.exp(-(this.calm ? 4 : 1) * AIR * Math.sqrt(more) * STEP);
      FX.fill(0); FY.fill(0);
      for (const { i, j, long, k } of this.ties) { const x = X[j] - X[i], y = Y[j] - Y[i], d = Math.hypot(x, y) || 1e-3, f = (k * (d - long)) / d; FX[i] += x * f; FY[i] += y * f; FX[j] -= x * f; FY[j] -= y * f; }
      // Past some hundreds they are too many to ask each of each.
      if (n <= 500) for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        const x = X[j] - X[i], y = Y[j] - Y[i]; if (x > NEAR || x < -NEAR || y > NEAR || y < -NEAR) continue;
        const d = Math.hypot(x, y) || 1e-3, room = Math.min(NEAR, Math.hypot(HX[j] - HX[i], HY[j] - HY[i])); if (d >= room) continue;
        const f = (PUSH * (room - d)) / d; FX[i] -= x * f; FY[i] -= y * f; FX[j] += x * f; FY[j] += y * f;
      }
      for (let i = 0; i < n; i++) {
        if (i === held) { const go = 1 / (steps - s), u = ((this.tx - X[i]) * go) / STEP, v = ((this.ty - Y[i]) * go) / STEP, new_ = STEP / 0.045; X[i] += u * STEP; Y[i] += v * STEP; this.hu += (u - this.hu) * new_; this.hv += (v - this.hv) * new_; U[i] = V[i] = 0; continue; }
        U[i] = (U[i] + (FX[i] / M[i] + ground * (HX[i] - X[i])) * STEP) * slow; V[i] = (V[i] + (FY[i] / M[i] + ground * (HY[i] - Y[i])) * STEP) * slow; X[i] += U[i] * STEP; Y[i] += V[i] * STEP;
      }
    }
    if (held < 0) { let far = 0; for (let i = 0; i < n; i++) far = Math.max(far, Math.hypot(X[i] - HX[i], Y[i] - HY[i]), Math.hypot(U[i], V[i]) / 8); if (far < 0.3) this.rest(); }
    return this.moving;
  }
}
