// src/detection/spike.js
// Fires if price moves more than thresholdPercent% within windowSec SIMULATED seconds.
// Data structure: sliding array of {simTs, ltp} — O(1) amortized append/evict.

class SpikeDetector {
  constructor(cfg) {
    this.threshold = cfg.thresholdPercent;
    this.windowMs = cfg.windowSec * 1000; // simulated ms
    this.window = []; // [{simTs, ltp}]
  }

  process(simTs, ltp) {
    this.window.push({ simTs, ltp });

    // Evict entries older than windowMs
    const cutoff = simTs - this.windowMs;
    while (this.window.length > 1 && this.window[0].simTs < cutoff) {
      this.window.shift();
    }

    if (this.window.length < 2) {
      return { triggered: false, reason: null, changePercent: null };
    }

    const baseline = this.window[0].ltp;
    const changePercent = ((ltp - baseline) / baseline) * 100;
    const abs = Math.abs(changePercent);

    if (abs >= this.threshold) {
      const direction = changePercent > 0 ? 'spike' : 'drop';
      const reason =
        `Price ${direction}: ${changePercent.toFixed(2)}% move ` +
        `(from ${baseline.toFixed(2)} → ${ltp.toFixed(2)}) ` +
        `within ${this.windowMs / 1000}s simulated window ` +
        `(threshold: ±${this.threshold}%)`;
      return { triggered: true, reason, changePercent };
    }

    return { triggered: false, reason: null, changePercent };
  }

  reset() {
    this.window = [];
  }
}

module.exports = { SpikeDetector };
