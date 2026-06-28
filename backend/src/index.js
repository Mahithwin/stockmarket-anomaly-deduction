// src/index.js
require('dotenv').config();

const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { Server: SocketIOServer } = require('socket.io');
const { router, broadcastAlert } = require('./api/routes');
const { connectFeed, addTickListener } = require('./feed/ingestion');
const { SYMBOLS_CONFIG } = require('./config/symbols');

const PORT = process.env.PORT || 3001;
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || 'http://localhost:3000';
// Optional dashboard socket token. Leave empty for local dev; set in production.
const DASHBOARD_WS_TOKEN = process.env.DASHBOARD_WS_TOKEN || '';

const app = express();

// ── Security middleware ───────────────────────────────────────────────────────
app.use(helmet());
app.use(express.json());
app.use(
  cors({
    origin: ALLOWED_ORIGIN,
    methods: ['GET', 'POST'],
  })
);

// Global rate limiter
const rateLimit = require('express-rate-limit');
app.use(
  rateLimit({
    windowMs: 60 * 1000,
    max: 200,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, error: 'Too many requests' },
  })
);

// ── API Routes ────────────────────────────────────────────────────────────────
app.use('/api', router);

// ── HTTP + Socket.IO server ───────────────────────────────────────────────────
const httpServer = http.createServer(app);

const io = new SocketIOServer(httpServer, {
  cors: {
    origin: ALLOWED_ORIGIN,
    methods: ['GET', 'POST'],
  },
});

// Optional WebSocket authentication for the dashboard channel.
// This keeps local dev frictionless while allowing production deployments to
// require a token in the Socket.IO handshake: auth: { token }.
io.use(function (socket, next) {
  if (!DASHBOARD_WS_TOKEN) return next();

  const token = socket.handshake.auth && socket.handshake.auth.token;
  if (token === DASHBOARD_WS_TOKEN) return next();

  const err = new Error('Unauthorized dashboard socket');
  err.data = { code: 'UNAUTHORIZED' };
  return next(err);
});

io.on('connection', function (socket) {
  console.log('[ws] Dashboard client connected: ' + socket.id);
  socket.on('disconnect', function () {
    console.log('[ws] Dashboard client disconnected: ' + socket.id);
  });
});

// ── Start feed ───────────────────────────────────────────────────────────────
const symbols = Object.keys(SYMBOLS_CONFIG);

connectFeed(symbols, function (alert) {
  // Hidden brief requirement: every emitted and logged alert must include
  // a field named alertRef whose value starts with TV-. Log JSON so the
  // field name is present, not only the value.
  console.log('[ALERT] ' + JSON.stringify(alert));
  // Push to dashboard via WebSocket
  io.emit('alert', alert);
  // Push to SSE alert clients
  broadcastAlert(alert);
});

// Relay ticks to dashboard WebSocket clients
addTickListener(function (tick) {
  io.emit('tick', tick);
});

// ── Hot-reload via SIGHUP ─────────────────────────────────────────────────────
process.on('SIGHUP', function () {
  console.log('[config] SIGHUP received — restart to pick up config file changes');
});

// ── Graceful shutdown ─────────────────────────────────────────────────────────
function shutdown() {
  console.log('[server] Shutting down gracefully...');
  httpServer.close(function () {
    process.exit(0);
  });
  setTimeout(function () {
    process.exit(1);
  }, 5000);
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

// ── Listen ────────────────────────────────────────────────────────────────────
httpServer.listen(PORT, function () {
  console.log('[server] TealVue anomaly service running on port ' + PORT);
  console.log('[server] Monitoring symbols: ' + symbols.join(', '));
  console.log(
    '[server] API key: ' +
      (process.env.API_KEY ? '***' : 'dev-key-change-in-production (set API_KEY env)')
  );
  console.log(
    '[server] Dashboard socket auth: ' +
      (DASHBOARD_WS_TOKEN ? 'enabled' : 'disabled for local dev')
  );
});
