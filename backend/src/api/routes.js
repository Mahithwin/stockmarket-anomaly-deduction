// src/api/routes.js
// Express router — alerts endpoint, SSE streams, hot-reload.

const express = require('express');
const rateLimit = require('express-rate-limit');
const { getRecentAlerts, getAlertCount } = require('../alerts/store');
const { addTickListener, getFeedStatus } = require('../feed/ingestion');
const { SYMBOLS_CONFIG } = require('../config/symbols');
const { updateSymbolConfig } = require('../detection/pipeline');

const router = express.Router();

// ── Rate limiters ──────────────────────────────────────────────────────────────
const alertsLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Rate limit exceeded on alerts endpoint' },
});

// ── API key middleware ─────────────────────────────────────────────────────────
// Security rationale:
//   Threat model: scraping of alert signals, DoS via polling, strategy enumeration.
//   Controls: static Bearer key (easy to rotate, no user DB), per-IP rate limiting,
//   Helmet headers, and CORS allowlist.
//   JWT rejected — single internal consumer, adds complexity with no benefit.

function validateStrategyConfig(config) {
  if (!config || typeof config !== 'object') return 'config must be an object';
  if (!['spike', 'movingAverage'].includes(config.strategy)) return 'strategy must be spike or movingAverage';

  if (config.strategy === 'spike') {
    if (!Number.isFinite(Number(config.thresholdPercent)) || Number(config.thresholdPercent) <= 0) {
      return 'thresholdPercent must be a positive number';
    }
    if (!Number.isFinite(Number(config.windowSec)) || Number(config.windowSec) <= 0) {
      return 'windowSec must be a positive number';
    }
    return null;
  }

  if (!Number.isFinite(Number(config.deviationPercent)) || Number(config.deviationPercent) <= 0) {
    return 'deviationPercent must be a positive number';
  }
  if (!Number.isInteger(Number(config.sampleSize)) || Number(config.sampleSize) < 2) {
    return 'sampleSize must be an integer >= 2';
  }
  return null;
}


function coerceStrategyConfig(config) {
  if (config.strategy === 'spike') {
    return {
      strategy: 'spike',
      thresholdPercent: Number(config.thresholdPercent),
      windowSec: Number(config.windowSec),
    };
  }
  return {
    strategy: 'movingAverage',
    deviationPercent: Number(config.deviationPercent),
    sampleSize: Number(config.sampleSize),
  };
}

function requireApiKey(req, res, next) {
  const authHeader = req.headers['authorization'] || '';
  const key = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7)
    : req.headers['x-api-key'];
  const expected = process.env.API_KEY || 'dev-key-change-in-production';
  if (!key || key !== expected) {
    return res.status(401).json({ success: false, error: 'Unauthorized — valid API key required' });
  }
  next();
}

// ── Routes ────────────────────────────────────────────────────────────────────

// Health
router.get('/health', function (req, res) {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    symbols: Object.keys(SYMBOLS_CONFIG),
    feed: getFeedStatus(),
  });
});

// GET /api/alerts — last N alerts (secured)
router.get('/alerts', alertsLimiter, requireApiKey, function (req, res) {
  var requested = parseInt(req.query.n || '10', 10);
  var n = Number.isFinite(requested) ? Math.max(1, Math.min(requested, 50)) : 10;
  res.json({ success: true, alerts: getRecentAlerts(n), total: getAlertCount() });
});

// GET /api/stream/prices — SSE live price feed (open — low-value data)
router.get('/stream/prices', function (req, res) {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  // Send config immediately
  res.write('event: config\ndata: ' + JSON.stringify({ symbols: Object.keys(SYMBOLS_CONFIG) }) + '\n\n');

  var remove = addTickListener(function (tick) {
    res.write('data: ' + JSON.stringify(tick) + '\n\n');
  });

  req.on('close', remove);
});

// GET /api/stream/alerts — SSE live alert stream (secured)
// Alert events are pushed via the global alertBroadcaster set in index.js
router.get('/stream/alerts', alertsLimiter, requireApiKey, function (req, res) {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  // Register this response for alert broadcasts
  if (!router._alertClients) router._alertClients = new Set();
  router._alertClients.add(res);

  req.on('close', function () {
    if (router._alertClients) router._alertClients.delete(res);
  });
});

// POST /api/config/reload — hot-reload an existing symbol's config
router.post('/config/reload', requireApiKey, function (req, res) {
  var symbol = String(req.body.symbol || '').trim().toUpperCase();
  var config = req.body.config;

  if (!symbol || !config || typeof config !== 'object') {
    return res.status(400).json({ success: false, error: 'symbol and config required' });
  }

  if (!SYMBOLS_CONFIG[symbol]) {
    return res.status(400).json({
      success: false,
      error: 'Only already-configured symbols can be hot-reloaded. Restart to add a new feed subscription.',
      supportedSymbols: Object.keys(SYMBOLS_CONFIG),
    });
  }

  var validationError = validateStrategyConfig(config);
  if (validationError) {
    return res.status(400).json({ success: false, error: validationError });
  }

  try {
    var cleanConfig = coerceStrategyConfig(config);
    // Keep the exported config object in sync for /api/health and future reads.
    SYMBOLS_CONFIG[symbol] = cleanConfig;
    updateSymbolConfig(symbol, cleanConfig);
    res.json({ success: true, message: 'Config reloaded for ' + symbol, config: cleanConfig });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Called by index.js whenever an alert fires — broadcasts to all SSE alert clients
function broadcastAlert(alert) {
  if (!router._alertClients) return;
  var data = 'data: ' + JSON.stringify(alert) + '\n\n';
  router._alertClients.forEach(function (res) {
    try { res.write(data); } catch (_) {}
  });
}

module.exports = { router, broadcastAlert };
