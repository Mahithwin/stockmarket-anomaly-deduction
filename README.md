# TealVue — Real-Time Anomaly Detection Service + Dashboard

Real-time anomaly detection assignment using **Node.js + Express + Socket.IO** for market-feed ingestion and anomaly detection, with a **Next.js + lightweight-charts** dashboard for live price streaming and alert visibility.

The service consumes the actual TealVue mock market feed from:

```txt
https://mock-data.tealvue.in
```

It subscribes to the documented symbols:

```txt
RELIANCE, TCS, ITC
```

It does **not** generate random live prices.

---

## 1. Project Overview

This project contains:

* A Node.js backend service that connects to the TealVue Socket.IO market ticker.
* Configurable per-symbol anomaly detection.
* Two implemented anomaly strategies:

  * Spike/drop detection.
  * Moving-average deviation detection.
* A secured alert API that returns recent alerts.
* A live React/Next.js dashboard that shows:

  * Live price charts.
  * Current prices.
  * Real-time alert feed.
  * Recent alerts page.
* Initial burst handling to prevent false alerts.
* 1,000+ detector-context scale simulation.
* Docker setup for running backend and frontend together.

---

## 2. Project Structure

```txt
tealvue-next/
├── backend/
│   ├── src/
│   │   ├── alerts/
│   │   │   └── store.js              # In-memory alert ring buffer and TV- alertRef generation
│   │   ├── api/
│   │   │   └── routes.js             # Health, secured alerts API, secured alert SSE, config reload
│   │   ├── config/
│   │   │   └── symbols.js            # Per-symbol strategy config and scale factor
│   │   ├── detection/
│   │   │   ├── spike.js              # Spike/drop strategy
│   │   │   └── movingAverage.js      # Moving-average deviation strategy
│   │   ├── feed/
│   │   │   └── ingestion.js          # TealVue Socket.IO ingestion, normalization, scale fan-out
│   │   └── index.js                  # Express + dashboard Socket.IO server
│   ├── .env.example
│   ├── Dockerfile
│   └── package.json
│
├── frontend/
│   ├── components/                   # Dashboard cards, chart, alert feed
│   ├── hooks/
│   │   └── useMarketSocket.js         # Browser Socket.IO hook
│   ├── pages/
│   │   ├── index.js                  # Live dashboard
│   │   └── alerts.js                 # Recent alerts page
│   ├── public/
│   │   └── .gitkeep
│   ├── .env.local.example
│   ├── Dockerfile
│   └── package.json
│
├── docker-compose.yml
├── load-test.js
├── capture-evidence.js
└── README.md
```

---

## 3. Local Setup

### 3.1 Backend

Open a terminal from the project root:

```bash
cd backend
npm install
cp .env.example .env
npm start
```

For Windows PowerShell, use:

```powershell
cd backend
npm install
copy .env.example .env
npm start
```

Backend runs on:

```txt
http://localhost:3001
```

---

### 3.2 Frontend

Open a second terminal from the project root:

```bash
cd frontend
npm install
cp .env.local.example .env.local
npm run dev
```

For Windows PowerShell, use:

```powershell
cd frontend
npm install
copy .env.local.example .env.local
npm run dev
```

Frontend runs on:

```txt
http://localhost:3000
```

---

## 4. Docker Setup

From the project root:

```bash
docker-compose up --build
```

Optional production-like secret override:

```bash
API_KEY="change-this-api-key" DASHBOARD_WS_TOKEN="change-this-ws-token" docker-compose up --build
```

Docker starts:

| Service  | URL                     |
| -------- | ----------------------- |
| Backend  | `http://localhost:3001` |
| Frontend | `http://localhost:3000` |

---

## 5. Environment Variables

### 5.1 Backend `.env`

```env
PORT=3001
API_KEY=dev-key-change-in-production
ALLOWED_ORIGIN=http://localhost:3000
TEALVUE_FEED_URL=https://mock-data.tealvue.in
DASHBOARD_WS_TOKEN=
```

### 5.2 Frontend `.env.local`

```env
NEXT_PUBLIC_BACKEND_URL=http://localhost:3001
BACKEND_URL=http://localhost:3001
API_KEY=dev-key-change-in-production
NEXT_PUBLIC_DASHBOARD_WS_TOKEN=
```

`DASHBOARD_WS_TOKEN` is optional for local development.

If `DASHBOARD_WS_TOKEN` is configured on the backend, the same value must be configured as `NEXT_PUBLIC_DASHBOARD_WS_TOKEN` on the frontend.

---

## 6. Health Check

After starting the backend, run:

```bash
curl http://localhost:3001/api/health
```

For Windows PowerShell:

```powershell
curl.exe "http://localhost:3001/api/health"
```

Expected response after successful feed connection:

```json
{
  "status": "ok",
  "symbols": ["RELIANCE", "TCS", "ITC"],
  "feed": {
    "connected": true,
    "url": "https://mock-data.tealvue.in",
    "latestTicks": [
      {
        "SYMBOL": "RELIANCE",
        "TS": "2026-06-26T04:03:00.000Z",
        "LTP": 1438
      }
    ],
    "firstTickReceived": true
  }
}
```

Pass condition:

```txt
feed.connected = true
feed.firstTickReceived = true
feed.latestTicks contains RELIANCE, TCS, and ITC ticks
```

---

## 7. Symbol and Strategy Configuration

The strategy configuration is defined in:

```txt
backend/src/config/symbols.js
```

Example:

```js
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
```

---

## 8. Implemented Anomaly Strategies

### 8.1 Spike/Drop Strategy

The spike/drop strategy raises an alert if the price moves more than the configured percentage within the configured simulated time window.

Example:

```js
RELIANCE: {
  strategy: 'spike',
  thresholdPercent: 3,
  windowSec: 30
}
```

Meaning:

```txt
Raise an alert if RELIANCE moves more than ±3% within 30 seconds of simulated market time.
```

---

### 8.2 Moving-Average Deviation Strategy

The moving-average strategy raises an alert if the latest price deviates more than the configured percentage from the rolling average of the last N samples.

Example:

```js
TCS: {
  strategy: 'movingAverage',
  deviationPercent: 5,
  sampleSize: 10
}
```

Meaning:

```txt
Raise an alert if TCS is more than ±5% away from the rolling average of the last 10 samples.
```

---

## 9. API Endpoints

| Method | Route                | Auth           | Description                                                  |
| ------ | -------------------- | -------------- | ------------------------------------------------------------ |
| GET    | `/api/health`        | No             | Service health and feed status                               |
| GET    | `/api/alerts?n=10`   | Bearer API key | Returns latest N alerts                                      |
| GET    | `/api/stream/prices` | No             | SSE live price stream                                        |
| GET    | `/api/stream/alerts` | Bearer API key | Secured SSE live alert stream                                |
| POST   | `/api/config/reload` | Bearer API key | Hot-reload strategy config for an existing subscribed symbol |

---

## 10. Secured Alerts API

The latest alerts endpoint requires a Bearer API key.

### Unauthorized request

```bash
curl "http://localhost:3001/api/alerts?n=10"
```

Expected result:

```json
{
  "success": false,
  "error": "Unauthorized"
}
```

### Authorized request

```bash
curl "http://localhost:3001/api/alerts?n=10" \
  -H "Authorization: Bearer dev-key-change-in-production"
```

Windows PowerShell:

```powershell
Invoke-RestMethod -Method GET -Uri "http://localhost:3001/api/alerts?n=10" -Headers @{Authorization="Bearer dev-key-change-in-production"}
```

Expected result:

```json
{
  "success": true,
  "alerts": [],
  "total": 0
}
```

If alerts are already generated, the response contains alert objects.

---

## 11. Secured Alert SSE Stream

The alert stream is also protected by Bearer API key.

```bash
curl -N "http://localhost:3001/api/stream/alerts" \
  -H "Authorization: Bearer dev-key-change-in-production"
```

The price stream is intentionally open because it only relays low-value mock market ticks from the public TealVue feed.

---

## 12. Hot Config Reload

A secured config reload endpoint is included to support the walkthrough requirement of making a small live change without restarting the service.

### Example: lower RELIANCE threshold for testing

```bash
curl -X POST "http://localhost:3001/api/config/reload" \
  -H "Authorization: Bearer dev-key-change-in-production" \
  -H "Content-Type: application/json" \
  -d '{"symbol":"RELIANCE","config":{"strategy":"spike","thresholdPercent":0.05,"windowSec":30}}'
```

Windows PowerShell:

```powershell
Invoke-RestMethod -Method POST -Uri "http://localhost:3001/api/config/reload" -Headers @{Authorization="Bearer dev-key-change-in-production"} -ContentType "application/json" -Body '{"symbol":"RELIANCE","config":{"strategy":"spike","thresholdPercent":0.05,"windowSec":30}}'
```

Expected result:

```txt
success = True
message = Config reloaded for RELIANCE
```

### Reset RELIANCE back to normal

```powershell
Invoke-RestMethod -Method POST -Uri "http://localhost:3001/api/config/reload" -Headers @{Authorization="Bearer dev-key-change-in-production"} -ContentType "application/json" -Body '{"symbol":"RELIANCE","config":{"strategy":"spike","thresholdPercent":3,"windowSec":30}}'
```

---

## 13. Alert Object and Hidden Requirement

Every alert that is stored, emitted, and logged includes a correlation field named `alertRef`.

The value always starts with:

```txt
TV-
```

Example alert object:

```json
{
  "alertRef": "TV-A3F2C891",
  "symbol": "RELIANCE",
  "strategy": "spike",
  "timestamp": "2026-06-26T08:14:32.001Z",
  "simulatedTimestamp": "2026-05-04T10:47:00.000Z",
  "ltp": 2523.1,
  "reason": "Price spike: 3.18% move from 2444.50 to 2523.10 within 30s simulated window. Threshold: ±3%."
}
```

Backend alert logs are emitted as JSON strings so the field name `alertRef` is visible in logs:

```txt
[ALERT] {"alertRef":"TV-A3F2C891","symbol":"RELIANCE","strategy":"spike","timestamp":"2026-06-26T08:14:32.001Z","reason":"Price spike detected"}
```

---

## 14. Alert Storage Decision

The brief asks the service to record alerts and expose the latest 10 alerts.

It does not explicitly require a database.

For this assignment, alerts are stored in memory using a bounded ring buffer.

Decision:

* Alerts are stored in memory.
* `/api/alerts?n=10` returns the latest alerts.
* The buffer size is controlled by `MAX_ALERTS` in `backend/src/config/symbols.js`.
* This keeps the assignment lightweight and focused on live-feed handling and detection logic.

Production improvement:

```txt
For production, I would replace the in-memory buffer with durable storage such as PostgreSQL, MongoDB, Redis Streams, or Kafka plus a query store.
```

---

## 15. Initial Burst Handling

The TealVue simulator immediately replays all ticks from market open to the current simulated minute when a client subscribes to a symbol.

This creates a rapid initial burst of ticks before the feed enters normal live cadence.

Without burst handling, this can cause:

* false anomaly alerts,
* alert storms,
* chart ordering issues,
* incorrect interpretation of time windows.

Implementation decision:

1. Each symbol context starts in burst mode.
2. Burst ticks are used only to warm detector state and populate the dashboard.
3. Burst ticks do not emit alerts.
4. The service detects burst completion by checking the real wall-clock gap between incoming ticks.
5. Once the gap reaches the configured burst-completion threshold, the service treats the replay as complete.
6. The detector is reset before entering live mode.
7. After live mode starts, anomaly strategies use `tick.TS` simulated market time for `windowSec` calculations.

This means:

```txt
windowSec is interpreted as simulated market time, not wall-clock time.
```

---

## 16. Dashboard and Chart Correctness

The dashboard uses:

```txt
lightweight-charts
```

Reason for selection:

* open-source,
* suitable for financial time-series charts,
* efficient incremental updates,
* avoids full chart re-render on every tick.

Chart correctness handling:

* Incoming ticks are normalized into Unix seconds.
* Older or out-of-order ticks are ignored.
* Same-second ticks update the current chart point.
* Newer ticks append a new chart point.
* Each symbol keeps only the latest 500 chart points.

This prevents the lightweight-charts runtime error:

```txt
Cannot update oldest data
```

---

## 17. Frontend Dashboard

Dashboard URL:

```txt
http://localhost:3000
```

The dashboard shows:

* live connection status,
* symbol cards,
* latest price per symbol,
* live chart per symbol,
* recent alert feed.

Recent alerts page:

```txt
http://localhost:3000/alerts
```

---

## 18. Scale Check — 1,000+ Concurrent Streams

The TealVue mock feed only exposes a small fixed catalogue of real symbols.

The implementation does not misrepresent virtual streams as real feed subscriptions.

Real subscribed symbols:

```txt
RELIANCE, TCS, ITC
```

Scale simulation:

```txt
Real subscribed symbols: 3
Fan-out multiplier: 334
Virtual detector contexts: 3 × 334 = 1,002
```

Virtual contexts are named like:

```txt
RELIANCE_001
TCS_120
ITC_334
```

These virtual contexts are used to exercise detection CPU and memory cost.

They do not emit user-facing real alerts.

---

## 19. Load Test

Run from the project root:

```bash
node load-test.js
```

Expected output format:

```txt
Initialising 1000 symbol contexts...
Init: 3ms

Pumping 200 ticks x 1000 symbols = 200000 total ticks...

--- Results -------------------------------------------
  Total ticks processed : 200,000
  Elapsed               : 299ms
  Throughput            : 668,896 ticks/sec
  Heap before           : 4.6 MB
  Heap after            : 16.4 MB
  Heap delta            : 11.8 MB
-------------------------------------------------------
```

Pass condition:

```txt
1000+ detector contexts are initialized.
200,000 ticks are processed.
The process completes without crashing.
Memory usage remains bounded.
```

---

## 20. Production Build Checks

### Backend syntax check

From the project root:

```powershell
Get-ChildItem .\backend\src -Recurse -Filter *.js | ForEach-Object { node --check $_.FullName }
```

Expected:

```txt
No syntax errors.
```

### Frontend production build

```bash
cd frontend
npm run build
```

Expected:

```txt
Compiled successfully.
```

---

## 21. Local Run Evidence


Captured at: 2026-06-27T11:03:14.402Z
Backend URL: http://localhost:3001
Feed connected: true
First tick received: true
Latest tick symbols: RELIANCE, TCS, ITC
Recorded alert count: 42
Approximate RELIANCE initial burst ticks observed: 27

### Health response

```json
{
  "status": "ok",
  "uptime": 3105.2983834,
  "symbols": [
    "RELIANCE",
    "TCS",
    "ITC"
  ],
  "feed": {
    "connected": true,
    "url": "https://mock-data.tealvue.in",
    "latestTicks": [
      {
        "ID": "RELIANCE-1778154000.000000",
        "SYMBOL": "RELIANCE",
        "INSTRUMENT": "EQ",
        "LOTSIZE": 1,
        "TS": "2026-06-27T06:10:00.000Z",
        "LTQ": 7778,
        "ATP": 1438.58,
        "TTQ": 4564921,
        "OPEN": 1437.7,
        "HIGH": 1437.7,
        "LOW": 1437,
        "CLOSE": 1437,
        "PREV_CLOSE": 1437.9,
        "PREV_VOLUME": 14221786,
        "TURNOVER": 6567004052.18,
        "PRICE_DIFF": -0.900000000000091,
        "VOLUME_DIFF": -9656865,
        "VWAP": 1437.153059912573,
        "LTP": 1437
      },
      {
        "ID": "TCS-1778154000.000000",
        "SYMBOL": "TCS",
        "INSTRUMENT": "EQ",
        "LOTSIZE": 1,
        "TS": "2026-06-27T06:10:00.000Z",
        "LTQ": 4662,
        "ATP": 2412.93,
        "TTQ": 2208976,
        "OPEN": 2405.7,
        "HIGH": 2405.7,
        "LOW": 2404.8,
        "CLOSE": 2404.8,
        "PREV_CLOSE": 2435.4,
        "PREV_VOLUME": 3147628,
        "TURNOVER": 5330104459.68,
        "PRICE_DIFF": -30.59999999999991,
        "VOLUME_DIFF": -938652,
        "VWAP": 2404.9762548262547,
        "LTP": 2404.8
      },
      {
        "ID": "ITC-1778154000.000000",
        "SYMBOL": "ITC",
        "INSTRUMENT": "EQ",
        "LOTSIZE": 1,
        "TS": "2026-06-27T06:10:00.000Z",
        "LTQ": 52491,
        "ATP": 309.86,
        "TTQ": 4778828,
        "OPEN": 309.8,
        "HIGH": 309.95,
        "LOW": 309.8,
        "CLOSE": 309.95,
        "PREV_CLOSE": 310.7,
        "PREV_VOLUME": 20287609,
        "TURNOVER": 1480767644.08,
        "PRICE_DIFF": -0.75,
        "VOLUME_DIFF": -15508781,
        "VWAP": 309.9331161532453,
        "LTP": 309.95
      }
    ],
    "firstTickReceived": true
  }
}
```

### Recent alerts response

```json
{
  "success": true,
  "alerts": [
    {
      "alertRef": "TV-F8C18FA1",
      "symbol": "TCS",
      "strategy": "movingAverage",
      "timestamp": "2026-06-27T10:16:55.101Z",
      "simulatedTimestamp": "2026-06-27T09:31:00.000Z",
      "ltp": 2401.6,
      "reason": "Price above MA by 0.01% (LTP: 2401.60, 2-sample MA: 2401.45) (threshold: ±0.001%)"
    },
    {
      "alertRef": "TV-EC8D0C71",
      "symbol": "TCS",
      "strategy": "movingAverage",
      "timestamp": "2026-06-27T10:16:49.180Z",
      "simulatedTimestamp": "2026-06-27T09:29:00.000Z",
      "ltp": 2402.2,
      "reason": "Price below MA by -0.02% (LTP: 2402.20, 2-sample MA: 2402.65) (threshold: ±0.001%)"
    },
    {
      "alertRef": "TV-804937D8",
      "symbol": "RELIANCE",
      "strategy": "spike",
      "timestamp": "2026-06-27T10:16:49.177Z",
      "simulatedTimestamp": "2026-06-27T09:29:00.000Z",
      "ltp": 1436.1,
      "reason": "Price drop: -0.04% move (from 1436.70 → 1436.10) within 120s simulated window (threshold: ±0.001%)"
    },
    {
      "alertRef": "TV-28CB098B",
      "symbol": "TCS",
      "strategy": "movingAverage",
      "timestamp": "2026-06-27T10:16:43.096Z",
      "simulatedTimestamp": "2026-06-27T09:27:00.000Z",
      "ltp": 2403,
      "reason": "Price below MA by -0.00% (LTP: 2403.00, 2-sample MA: 2403.05) (threshold: ±0.001%)"
    },
    {
      "alertRef": "TV-053802FB",
      "symbol": "RELIANCE",
      "strategy": "spike",
      "timestamp": "2026-06-27T10:16:43.094Z",
      "simulatedTimestamp": "2026-06-27T09:27:00.000Z",
      "ltp": 1436.7,
      "reason": "Price spike: 0.01% move (from 1436.60 → 1436.70) within 120s simulated window (threshold: ±0.001%)"
    },
    {
      "alertRef": "TV-E766574F",
      "symbol": "TCS",
      "strategy": "movingAverage",
      "timestamp": "2026-06-27T10:16:37.179Z",
      "simulatedTimestamp": "2026-06-27T09:25:00.000Z",
      "ltp": 2403,
      "reason": "Price below MA by -0.00% (LTP: 2403.00, 2-sample MA: 2403.05) (threshold: ±0.001%)"
    },
    {
      "alertRef": "TV-732ECCCB",
      "symbol": "RELIANCE",
      "strategy": "spike",
      "timestamp": "2026-06-27T10:16:37.177Z",
      "simulatedTimestamp": "2026-06-27T09:25:00.000Z",
      "ltp": 1436.6,
      "reason": "Price drop: -0.09% move (from 1437.90 → 1436.60) within 120s simulated window (threshold: ±0.001%)"
    },
    {
      "alertRef": "TV-F96FE366",
      "symbol": "RELIANCE",
      "strategy": "spike",
      "timestamp": "2026-06-27T10:16:31.158Z",
      "simulatedTimestamp": "2026-06-27T09:23:00.000Z",
      "ltp": 1437.9,
      "reason": "Price drop: -0.02% move (from 1438.20 → 1437.90) within 120s simulated window (threshold: ±0.001%)"
    },
    {
      "alertRef": "TV-62760EB2",
      "symbol": "TCS",
      "strategy": "movingAverage",
      "timestamp": "2026-06-27T10:16:28.088Z",
      "simulatedTimestamp": "2026-06-27T09:22:00.000Z",
      "ltp": 2403.7,
      "reason": "Price above MA by 0.02% (LTP: 2403.70, 2-sample MA: 2403.15) (threshold: ±0.001%)"
    },
    {
      "alertRef": "TV-CD47AD35",
      "symbol": "RELIANCE",
      "strategy": "spike",
      "timestamp": "2026-06-27T10:16:25.216Z",
      "simulatedTimestamp": "2026-06-27T09:21:00.000Z",
      "ltp": 1438.2,
      "reason": "Price spike: 0.06% move (from 1437.30 → 1438.20) within 120s simulated window (threshold: ±0.001%)"
    }
  ],
  "total": 42
}
```

### Sample alerts with alertRef

```json
[
  {
    "alertRef": "TV-F8C18FA1",
    "symbol": "TCS",
    "strategy": "movingAverage",
    "timestamp": "2026-06-27T10:16:55.101Z",
    "simulatedTimestamp": "2026-06-27T09:31:00.000Z",
    "ltp": 2401.6,
    "reason": "Price above MA by 0.01% (LTP: 2401.60, 2-sample MA: 2401.45) (threshold: ±0.001%)"
  },
  {
    "alertRef": "TV-EC8D0C71",
    "symbol": "TCS",
    "strategy": "movingAverage",
    "timestamp": "2026-06-27T10:16:49.180Z",
    "simulatedTimestamp": "2026-06-27T09:29:00.000Z",
    "ltp": 2402.2,
    "reason": "Price below MA by -0.02% (LTP: 2402.20, 2-sample MA: 2402.65) (threshold: ±0.001%)"
  },
  {
    "alertRef": "TV-804937D8",
    "symbol": "RELIANCE",
    "strategy": "spike",
    "timestamp": "2026-06-27T10:16:49.177Z",
    "simulatedTimestamp": "2026-06-27T09:29:00.000Z",
    "ltp": 1436.1,
    "reason": "Price drop: -0.04% move (from 1436.70 → 1436.10) within 120s simulated window (threshold: ±0.001%)"
  }
]
```

---

## 22. Security Design

Threat model:

```txt
The alert feed may expose strategy output and trading-signal-like information. It should not be available to unauthenticated clients.
```

Implemented controls:

| Area                  | Control                                                             |
| --------------------- | ------------------------------------------------------------------- |
| `/api/alerts`         | Bearer API key required                                             |
| `/api/stream/alerts`  | Bearer API key required                                             |
| Rate limiting         | Alert endpoints are rate limited                                    |
| Global API protection | Global request rate limit                                           |
| HTTP headers          | Helmet security headers                                             |
| Browser access        | CORS restricted by `ALLOWED_ORIGIN`                                 |
| Dashboard Socket.IO   | CORS restricted and optional `DASHBOARD_WS_TOKEN` handshake         |
| Price stream          | Open by design because it relays low-value public mock market ticks |

JWT was intentionally not used because this is a small internal-style dashboard with no user identity model.

Production improvement:

```txt
For production, I would place the dashboard behind SSO and issue short-lived tokens through an identity-aware proxy.
```

---

## 23. API / Brief Ambiguities and Decisions

### 23.1 Socket event name

The API documentation says the outbound market tick event is:

```txt
ticker
```

The code listens to `ticker` and a few defensive aliases, then normalizes the payload into the internal tick shape.

### 23.2 Subscribe payload

The API documentation says the subscribe payload should be a string array.

The code uses:

```js
socket.emit('subscribe', symbols);
```

Example:

```json
["RELIANCE", "TCS", "ITC"]
```

### 23.3 Time-window semantics

`windowSec` is interpreted using simulated market timestamp `tick.TS`, not real wall-clock time.

This decision is important because the simulator advances simulated market time faster than real time.

### 23.4 Initial burst

The initial replay burst is used for warm-up and chart pre-population only.

No alerts are emitted during burst mode.

### 23.5 Database

The brief does not explicitly require a database.

The implementation uses an in-memory bounded alert buffer.

### 23.6 Scale

The service simulates 1,000+ detector contexts using virtual fan-out because the mock feed has only a small real symbol catalogue.

This is documented clearly and is not presented as 1,000 real feed subscriptions.

---

## 24. Walkthrough Video Guide

The required walkthrough should be 5–7 minutes.

Suggested flow:

1. Show backend running.
2. Show frontend dashboard running.
3. Open `/api/health` and confirm:

   * `connected: true`
   * `firstTickReceived: true`
   * latest ticks are available.
4. Show live charts updating.
5. Show the recent alerts page.
6. Explain initial burst handling:

   * burst ticks warm the detector,
   * burst ticks do not emit alerts,
   * detector resets before live mode.
7. Run a live config threshold change.
8. Show that alerts are generated.
9. Show alert output containing `alertRef`.
10. Briefly explain the scale test and README assumptions.

Example live config change command:

```powershell
Invoke-RestMethod -Method POST -Uri "http://localhost:3001/api/config/reload" -Headers @{Authorization="Bearer dev-key-change-in-production"} -ContentType "application/json" -Body '{"symbol":"RELIANCE","config":{"strategy":"spike","thresholdPercent":0.05,"windowSec":30}}'
```

After demonstration, reset the threshold:

```powershell
Invoke-RestMethod -Method POST -Uri "http://localhost:3001/api/config/reload" -Headers @{Authorization="Bearer dev-key-change-in-production"} -ContentType "application/json" -Body '{"symbol":"RELIANCE","config":{"strategy":"spike","thresholdPercent":3,"windowSec":30}}'
```

---

## 25. Submission Checklist

Before submitting:

```txt
[ ] Backend starts successfully.
[ ] Frontend starts successfully.
[ ] /api/health shows feed.connected: true.
[ ] /api/health shows firstTickReceived: true.
[ ] Dashboard charts update live.
[ ] Recent alerts page loads.
[ ] /api/alerts is secured with Bearer API key.
[ ] /api/stream/alerts is secured with Bearer API key.
[ ] Alerts contain alertRef starting with TV-.
[ ] Backend logs include alertRef field name.
[ ] Initial burst does not generate alert storm.
[ ] load-test.js passes for 1,000+ detector contexts.
[ ] frontend npm run build passes.
[ ] README Local Run Evidence section contains real output.
[ ] 5–7 minute walkthrough video is recorded.
[ ] GitHub/GitLab repo has meaningful incremental commits.
```

---

## 26. Suggested Git Commit Sequence

```bash
git init
git add README.md .gitignore
git commit -m "docs: add assignment README and setup notes"

git add backend
git commit -m "feat: add TealVue feed ingestion and anomaly detection"

git add frontend
git commit -m "feat: add live dashboard and alert views"

git add load-test.js capture-evidence.js docker-compose.yml
git commit -m "chore: add Docker setup, load test, and evidence helper"
```

Do not fake old commit dates or artificial history.

Use real commits from this point onward.

---

## 27. With More Time I Would

1. Add durable alert persistence using PostgreSQL or Redis Streams.
2. Add unit tests for spike/drop and moving-average detection.
3. Add integration tests for the secured alert API.
4. Add a symbol selector UI and dynamic live subscription management.
5. Add SSO in front of the dashboard.
6. Add short-lived dashboard tokens.
7. Add worker-thread sharding for very large symbol counts.
8. Add backtest/replay mode using the historical REST API.
9. Add alert webhooks for Slack, email, or on-call routing.
10. Add deployment manifests for Kubernetes.
