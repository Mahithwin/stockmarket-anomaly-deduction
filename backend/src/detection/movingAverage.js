// src/detection/movingAverage.js
// Fires if price deviates more than ±deviationPercent% from the N-sample SMA.
// Uses a fixed-size ring buffer + running sum for true O(1) per-tick cost.

class MovingAverageDetector {
  constructor(cfg) {
    this.deviation = cfg.deviationPercent;
    this.size = cfg.sampleSize;
    this.ring = new Array(this.size).fill(null);
    this.head = 0;
    this.count = 0;
    this.runningSum = 0;
  }

  process(_simTs, ltp) {
    const evicted = this.ring[this.head];
    if (evicted !== null) {
      this.runningSum -= evicted;
    } else {
      this.count++;
    }

    this.ring[this.head] = ltp;
    this.runningSum += ltp;
    this.head = (this.head + 1) % this.size;

    if (this.count < this.size) {
      return { triggered: false, reason: null, deviationPercent: null, avg: null };
    }

    const avg = this.runningSum / this.size;
    const devPercent = ((ltp - avg) / avg) * 100;
    const absDeviation = Math.abs(devPercent);

    if (absDeviation >= this.deviation) {
      const direction = devPercent > 0 ? 'above' : 'below';
      const reason =
        `Price ${direction} MA by ${devPercent.toFixed(2)}% ` +
        `(LTP: ${ltp.toFixed(2)}, ${this.size}-sample MA: ${avg.toFixed(2)}) ` +
        `(threshold: ±${this.deviation}%)`;
      return { triggered: true, reason, deviationPercent: devPercent, avg };
    }

    return { triggered: false, reason: null, deviationPercent: devPercent, avg };
  }

  reset() {
    this.ring = new Array(this.size).fill(null);
    this.head = 0;
    this.count = 0;
    this.runningSum = 0;
  }
}

module.exports = { MovingAverageDetector };
