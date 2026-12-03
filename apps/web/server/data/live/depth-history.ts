const SAMPLE_EVERY_MS = 5 * 60_000;
const MAX_SAMPLES = 48;

type Sample = { at: number; depthUsd: number };

/**
 * Real depth samples per pair, held in memory: at most one sample every 5
 * minutes, the last 48 kept (about four hours). They reset when the server
 * restarts. Persisting them to the depth_snapshots table is GitHub issue #1.
 */
export class DepthHistory {
  private readonly samples = new Map<string, Sample[]>();

  record(pairId: string, depthUsd: number, now: number): void {
    const list = this.samples.get(pairId) ?? [];
    const last = list.at(-1);
    if (last && now - last.at < SAMPLE_EVERY_MS) {
      last.depthUsd = depthUsd;
    } else {
      list.push({ at: now, depthUsd });
      if (list.length > MAX_SAMPLES) list.shift();
    }
    this.samples.set(pairId, list);
  }

  series(pairId: string): Sample[] {
    return this.samples.get(pairId) ?? [];
  }
}

export const depthHistory = new DepthHistory();
