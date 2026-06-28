// src/feed/ingestion.js
// Connects to TealVue mock Socket.IO feed, normalises ticks, handles reconnects,
// burst processing, and scale fan-out.

const { io } = require('socket.io-client');
const { initSymbol, ingestTick } = require('../detection/pipeline');
const { SYMBOLS_CONFIG, SCALE_FACTOR } = require('../config/symbols');

const TICKER_URL = process.env.TEALVUE_FEED_URL || 'https://mock-data.tealvue.in';

let socket = null;
let tickListeners = [];
let alertCallback = null;
let firstTickLogged = false;
let lastTickBySymbol = new Map();
let rawEventCount = 0;

function toNumber(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function firstDefined() {
  for (let i = 0; i < arguments.length; i++) {
    if (arguments[i] !== undefined && arguments[i] !== null && arguments[i] !== '') {
      return arguments[i];
    }
  }
  return undefined;
}

function normalizeTick(input) {
  if (!input) return null;

  // Some feeds send { data: {...} }, { tick: {...} }, or an array of ticks.
  if (Array.isArray(input)) {
    return input.map(normalizeTick).filter(Boolean);
  }

  const raw = input.tick || input.data || input.payload || input.message || input;
  if (!raw || typeof raw !== 'object') return null;

  const symbol = String(
    firstDefined(raw.SYMBOL, raw.symbol, raw.Symbol, raw.scrip, raw.instrument, raw.name) || ''
  ).trim().toUpperCase();

  const ltp = toNumber(
    firstDefined(raw.LTP, raw.ltp, raw.price, raw.lastPrice, raw.last_price, raw.close, raw.CLOSE)
  );

  const tsRaw = firstDefined(
    raw.TS,
    raw.ts,
    raw.timestamp,
    raw.time,
    raw.datetime,
    raw.date,
    raw.createdAt
  );

  const tsMs = tsRaw ? new Date(tsRaw).getTime() : Date.now();

  if (!symbol || !Number.isFinite(ltp) || ltp <= 0 || !Number.isFinite(tsMs)) {
    return null;
  }

  // Emit one consistent format to the dashboard and detection pipeline.
  return {
    ...raw,
    SYMBOL: symbol,
    LTP: ltp,
    TS: new Date(tsMs).toISOString(),
  };
}

// ── Scale simulation ──────────────────────────────────────────────────────────
function initScaleContexts() {
  Object.keys(SYMBOLS_CONFIG).forEach(function (sym) {
    for (var i = 1; i <= SCALE_FACTOR; i++) {
      var vSym = sym + '_' + String(i).padStart(3, '0');
      initSymbol(vSym, SYMBOLS_CONFIG[sym]);
    }
  });

  console.log(
    '[scale] Initialised ' +
      Object.keys(SYMBOLS_CONFIG).length * SCALE_FACTOR +
      ' virtual symbol contexts'
  );
}

function emitSubscribe(symbols) {
  // Official TealVue contract: event name `subscribe`, payload `string[]`.
  // Do not emit alternate payload shapes because the mock server treats
  // subscribe as a replacement of the current subscription list.
  socket.emit('subscribe', symbols);
  console.log('[feed] Subscribe requested for: ' + symbols.join(', '));
}

function processOneTick(rawTick) {
  const normalized = normalizeTick(rawTick);

  if (Array.isArray(normalized)) {
    normalized.forEach(processOneTick);
    return;
  }

  if (!normalized) {
    if (rawEventCount <= 5) {
      console.warn('[feed] Ignored non-tick payload:', JSON.stringify(rawTick).slice(0, 500));
    }
    return;
  }

  // Ignore symbols that are not configured locally.
  if (!SYMBOLS_CONFIG[normalized.SYMBOL]) {
    if (rawEventCount <= 10) {
      console.warn('[feed] Ignored unsupported symbol: ' + normalized.SYMBOL);
    }
    return;
  }

  lastTickBySymbol.set(normalized.SYMBOL, normalized);

  if (!firstTickLogged) {
    firstTickLogged = true;
    console.log('[feed] First tick received:', JSON.stringify(normalized));
  }

  // Real pipeline
  ingestTick(normalized, alertCallback);

  // Scale fan-out. These are virtual contexts only and do not emit real alerts.
  for (var i = 1; i <= SCALE_FACTOR; i++) {
    var vTick = Object.assign({}, normalized, {
      SYMBOL: normalized.SYMBOL + '_' + String(i).padStart(3, '0'),
    });
    ingestTick(vTick, null);
  }

  // Notify all registered tick listeners: Socket.IO dashboard + SSE.
  tickListeners.forEach(function (fn) {
    try {
      fn(normalized);
    } catch (_) {}
  });
}

function handleFeedEvent(eventName, payload) {
  rawEventCount++;

  // Log only first few raw events to help confirm the real mock-feed payload shape.
  if (rawEventCount <= 5) {
    console.log('[feed] Raw event #' + rawEventCount + ' [' + eventName + ']: ' + JSON.stringify(payload).slice(0, 500));
  }

  processOneTick(payload);
}

function connectFeed(symbols, onAlert) {
  alertCallback = onAlert;

  // Init real symbol contexts.
  Object.keys(SYMBOLS_CONFIG).forEach(function (sym) {
    initSymbol(sym, SYMBOLS_CONFIG[sym]);
  });

  // Init scale simulation contexts.
  initScaleContexts();

  socket = io(TICKER_URL, {
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
  });

  socket.on('connect', function () {
    console.log('[feed] Connected to ' + TICKER_URL + ' (id: ' + socket.id + ')');
    emitSubscribe(symbols);
  });

  socket.on('disconnect', function (reason) {
    console.warn('[feed] Disconnected: ' + reason);
  });

  socket.on('connect_error', function (err) {
    console.error('[feed] Connection error: ' + err.message);
  });

  socket.io.on('reconnect', function (attempt) {
    console.log('[feed] Reconnected after ' + attempt + ' attempt(s)');
    emitSubscribe(symbols);
  });

  // Known/likely event names.
  ['ticker', 'tick', 'price', 'prices', 'marketTick', 'marketData', 'data', 'message'].forEach(function (eventName) {
    socket.on(eventName, function (payload) {
      handleFeedEvent(eventName, payload);
    });
  });

  // Safety net: if the feed uses a different custom event, still try to parse it.
  socket.onAny(function (eventName, payload) {
    const ignored = new Set([
      'connect',
      'disconnect',
      'connect_error',
      'reconnect',
      'subscribed',
      'subscription',
    ]);

    if (ignored.has(eventName)) return;

    // Avoid double-processing events already registered above.
    if (['ticker', 'tick', 'price', 'prices', 'marketTick', 'marketData', 'data', 'message'].includes(eventName)) {
      return;
    }

    handleFeedEvent(eventName, payload);
  });
}

function addTickListener(fn) {
  tickListeners.push(fn);
  return function () {
    tickListeners = tickListeners.filter(function (f) {
      return f !== fn;
    });
  };
}

function getSocket() {
  return socket;
}

function getFeedStatus() {
  return {
    connected: !!(socket && socket.connected),
    url: TICKER_URL,
    latestTicks: Array.from(lastTickBySymbol.values()),
    firstTickReceived: firstTickLogged,
  };
}

module.exports = { connectFeed, addTickListener, getSocket, getFeedStatus, normalizeTick };
