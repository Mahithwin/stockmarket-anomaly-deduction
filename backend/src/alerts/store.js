// src/alerts/store.js
// Ring buffer of alerts, cooldown per symbol+strategy, TV- alertRef generation.

const crypto = require('crypto');
const { MAX_ALERTS, ALERT_COOLDOWN_SIM_SEC } = require('../config/symbols');

const alertBuffer = [];
// key: `${symbol}:${strategy}`, value: simulated timestamp ms of last alert
const lastAlertSimTime = new Map();

function makeAlertRef() {
  // Built-in crypto avoids an extra runtime dependency for the hidden alertRef requirement.
  return 'TV-' + crypto.randomBytes(4).toString('hex').toUpperCase();
}

function recordAlert(symbol, strategy, reason, simTimestampMs, ltp) {
  const cooldownKey = `${symbol}:${strategy}`;
  const lastSim = lastAlertSimTime.get(cooldownKey) || -Infinity;
  const cooldownMs = ALERT_COOLDOWN_SIM_SEC * 1000;

  if (simTimestampMs - lastSim < cooldownMs) {
    return null; // suppressed by cooldown
  }

  lastAlertSimTime.set(cooldownKey, simTimestampMs);

  const alert = {
    alertRef: makeAlertRef(),
    symbol,
    strategy,
    timestamp: new Date().toISOString(),
    simulatedTimestamp: new Date(simTimestampMs).toISOString(),
    ltp,
    reason,
  };

  alertBuffer.push(alert);
  if (alertBuffer.length > MAX_ALERTS) {
    alertBuffer.shift();
  }

  return alert;
}

function getRecentAlerts(n) {
  n = n || 10;
  return alertBuffer.slice(-n).reverse();
}

function getAlertCount() {
  return alertBuffer.length;
}

module.exports = { recordAlert, getRecentAlerts, getAlertCount };
