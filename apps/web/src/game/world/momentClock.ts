/**
 * The person is away from the village during a private encounter. Deadlines
 * and dwell durations use active seconds. Recorded dates still describe when
 * the first sighting / resolution actually happened on the wall clock.
 */
export class MomentClock {
  private stopped: number | null = null;
  private elapsedAway = 0;
  private readonly gaps: { after: number; elapsedAway: number }[] = [];

  constructor(
    private readonly monotonic = () => performance.now() / 1000,
    private readonly epoch = () => Date.now(),
  ) {}

  seconds() {
    return (this.stopped ?? this.monotonic()) - this.elapsedAway;
  }

  pause(on: boolean) {
    if (on) this.stopped ??= this.monotonic();
    else if (this.stopped !== null) {
      const after = this.seconds();
      const duration = this.monotonic() - this.stopped;
      this.stopped = null;
      if (duration <= 0) return;
      this.elapsedAway += duration;
      this.gaps.push({ after, elapsedAway: this.elapsedAway });
    }
  }

  wall(active: number) {
    let at = active;
    for (let i = this.gaps.length - 1; i >= 0; i--) {
      const gap = this.gaps[i]!;
      if (active > gap.after) {
        at += gap.elapsedAway;
        break;
      }
    }
    return new Date(this.epoch() - (this.monotonic() - at) * 1000).toISOString();
  }
}
