import { monitorEventLoopDelay, performance } from 'node:perf_hooks';

// How long the event loop was stuck, so a ball that arrives late can be blamed on the right thing:
// the database save, the server being busy, or everything after the server sent it.
export function createLoopLag() {
  const histogram = monitorEventLoopDelay({ resolution: 10 });
  histogram.enable();
  return {
    // Worst and 99th percentile delay in ms since the last call, then start counting again.
    take() {
      const lag = { maxMs: histogram.max / 1e6, p99Ms: histogram.percentile(99) / 1e6 };
      histogram.reset();
      return lag;
    },
    stop: () => histogram.disable(),
  };
}

export const msSince = (t0) => performance.now() - t0;
export const round1 = (n) => Math.round(n * 10) / 10;
