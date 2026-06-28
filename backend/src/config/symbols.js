// src/config/symbols.js
// Edit thresholds here. Hot-reload via: POST /api/config/reload or restart the backend.

// IMPORTANT:
// The TealVue mock feed currently provides these core symbols reliably.
// Keeping the backend subscription aligned with the feed prevents the app from
// staying on: "Connected — waiting for first tick..." because of unsupported symbols.
const SYMBOLS_CONFIG = {
  RELIANCE: {
    strategy: 'spike',
    thresholdPercent: 3,
    windowSec: 30,
  },
  TCS: {
    strategy: 'movingAverage',
    deviationPercent: 5,
    sampleSize: 10,
  },
  ITC: {
    strategy: 'spike',
    thresholdPercent: 2.5,
    windowSec: 60,
  },
};

// Suppress duplicate alerts for same symbol+strategy for this many simulated seconds
const ALERT_COOLDOWN_SIM_SEC = 120;

// Max alerts kept in memory ring buffer
const MAX_ALERTS = 200;

// Wall-clock gap (ms) between consecutive ticks that signals burst -> live transition
// Burst ticks arrive very fast; live ticks arrive slower.
const BURST_DETECTION_GAP_MS = 500;

// Fan-out multiplier for scale simulation.
// 3 real TealVue symbols × 334 virtual copies = 1,002 concurrent contexts.
const SCALE_FACTOR = 334;

module.exports = {
  SYMBOLS_CONFIG,
  ALERT_COOLDOWN_SIM_SEC,
  MAX_ALERTS,
  BURST_DETECTION_GAP_MS,
  SCALE_FACTOR,
};
