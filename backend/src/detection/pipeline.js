// src/detection/pipeline.js
// Per-symbol context machine with burst suppression and hot-reload support.

const { SpikeDetector } = require('./spike');
const { MovingAverageDetector } = require('./movingAverage');
const { recordAlert } = require('../alerts/store');
const { BURST_DETECTION_GAP_MS } = require('../config/symbols');

class SymbolContext {
  constructor(symbol, cfg) {
    this.symbol = symbol;
    this.cfg = cfg;
    this.strategy = cfg.strategy;
    this.detector = this._buildDetector(cfg);

    // Burst suppression state
    this.isBurst = true;
    this.lastWallMs = null;
    this.tickCount = 0;
  }

  _buildDetector(cfg) {
    if (cfg.strategy === 'spike') return new SpikeDetector(cfg);
    if (cfg.strategy === 'movingAverage') return new MovingAverageDetector(cfg);
    throw new Error('Unknown strategy: ' + cfg.strategy);
  }

  ingest(tick, onAlert) {
    const nowWall = Date.now();
    const simTs = new Date(tick.TS).getTime();
    const ltp = tick.LTP;

    if (this.isBurst) {
      if (this.lastWallMs !== null) {
        const gap = nowWall - this.lastWallMs;
        if (gap >= BURST_DETECTION_GAP_MS) {
          // Burst finished — reset so live detector starts fresh
          this.detector.reset();
          this.isBurst = false;
          console.log(`[${this.symbol}] Burst complete after ${this.tickCount} ticks → live mode`);
        }
      }
      this.lastWallMs = nowWall;
      this.tickCount++;
      // Feed into detector to warm it up, but never fire alerts during burst
      this.detector.process(simTs, ltp);
      return null;
    }

    // Live mode
    this.lastWallMs = nowWall;
    this.tickCount++;

    const result = this.detector.process(simTs, ltp);
    if (result.triggered) {
      const alert = recordAlert(this.symbol, this.strategy, result.reason, simTs, ltp);
      if (alert && onAlert) onAlert(alert);
      return alert;
    }
    return null;
  }

  updateConfig(newCfg) {
    this.cfg = newCfg;
    this.strategy = newCfg.strategy;
    this.detector = this._buildDetector(newCfg);
    // Re-enter burst mode so new detector warms up cleanly
    this.isBurst = true;
    this.lastWallMs = null;
    console.log(`[${this.symbol}] Config hot-reloaded — re-entering burst mode`);
  }
}

// Map<symbol, SymbolContext>
const contexts = new Map();

function initSymbol(symbol, cfg) {
  contexts.set(symbol, new SymbolContext(symbol, cfg));
}

function ingestTick(tick, onAlert) {
  const ctx = contexts.get(tick.SYMBOL);
  if (!ctx) return;
  ctx.ingest(tick, onAlert);
}

function updateSymbolConfig(symbol, newCfg) {
  const ctx = contexts.get(symbol);
  if (ctx) {
    ctx.updateConfig(newCfg);
  } else {
    initSymbol(symbol, newCfg);
  }
}

function getContexts() {
  return contexts;
}

module.exports = { initSymbol, ingestTick, updateSymbolConfig, getContexts };
