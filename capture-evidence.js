// capture-evidence.js
// Run from project root after backend is running and the feed has delivered ticks:
//   node capture-evidence.js

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3001';
const API_KEY = process.env.API_KEY || 'dev-key-change-in-production';

async function fetchJson(path, options = {}) {
  const res = await fetch(`${BACKEND_URL}${path}`, options);
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch (_) {
    data = { raw: text };
  }

  if (!res.ok) {
    const details = typeof data === 'object' ? JSON.stringify(data) : String(data);
    throw new Error(`${path} failed: HTTP ${res.status} ${details}`);
  }
  return data;
}

function codeBlock(label, obj) {
  console.log(`\n### ${label}\n`);
  console.log('```json');
  console.log(JSON.stringify(obj, null, 2));
  console.log('```');
}

async function main() {
  const health = await fetchJson('/api/health');
  const alerts = await fetchJson('/api/alerts?n=10', {
    headers: { Authorization: `Bearer ${API_KEY}` },
  });

  const latestTicks = health.feed && Array.isArray(health.feed.latestTicks)
    ? health.feed.latestTicks
    : [];

  console.log('# Local Run Evidence');
  console.log(`\nCaptured at: ${new Date().toISOString()}`);
  console.log(`Backend URL: ${BACKEND_URL}`);
  console.log(`Feed connected: ${Boolean(health.feed && health.feed.connected)}`);
  console.log(`First tick received: ${Boolean(health.feed && health.feed.firstTickReceived)}`);
  console.log(`Latest tick symbols: ${latestTicks.map((t) => t.SYMBOL).join(', ') || '(none yet)'}`);
  console.log(`Recorded alert count: ${alerts.total || 0}`);

  codeBlock('Health response', health);
  codeBlock('Recent alerts response', alerts);

  const samples = (alerts.alerts || []).slice(0, 3);
  if (samples.length > 0) {
    codeBlock('Sample alerts with alertRef', samples);
  } else {
    console.log('\n### Sample alerts with alertRef\n');
    console.log('No alerts were recorded yet. Temporarily lower a threshold via /api/config/reload, wait for live ticks, then run this script again.');
  }
}

main().catch((err) => {
  console.error('\nFailed to capture evidence:', err.message);
  process.exitCode = 1;
});
