// hooks/useMarketSocket.js
import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:3001';
const DASHBOARD_WS_TOKEN = process.env.NEXT_PUBLIC_DASHBOARD_WS_TOKEN || '';

function toUnixSeconds(input) {
  if (input === null || input === undefined) return null;

  if (typeof input === 'number' && Number.isFinite(input)) {
    return input > 9999999999 ? Math.floor(input / 1000) : Math.floor(input);
  }

  const ms = new Date(input).getTime();
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
}

function normalizeTick(rawTick) {
  if (!rawTick || typeof rawTick !== 'object') return null;

  const symbol = String(
    rawTick.SYMBOL ?? rawTick.symbol ?? rawTick.Symbol ?? rawTick.ticker ?? ''
  ).trim().toUpperCase();

  if (!symbol || symbol.includes('_')) return null;

  const ltp = Number(rawTick.LTP ?? rawTick.ltp ?? rawTick.price ?? rawTick.lastPrice);
  if (!Number.isFinite(ltp) || ltp <= 0) return null;

  const sourceTs =
    rawTick.TS ?? rawTick.ts ?? rawTick.timestamp ?? rawTick.time ?? rawTick.eventTime ?? Date.now();
  const chartTime = toUnixSeconds(sourceTs);
  if (!Number.isFinite(chartTime)) return null;

  return {
    ...rawTick,
    SYMBOL: symbol,
    LTP: ltp,
    TS: new Date(chartTime * 1000).toISOString(),
    _CHART_TIME: chartTime,
    OPEN: rawTick.OPEN != null ? Number(rawTick.OPEN) : rawTick.OPEN,
    HIGH: rawTick.HIGH != null ? Number(rawTick.HIGH) : rawTick.HIGH,
    LOW: rawTick.LOW != null ? Number(rawTick.LOW) : rawTick.LOW,
    ATP: rawTick.ATP != null ? Number(rawTick.ATP) : rawTick.ATP,
    PREV_CLOSE: rawTick.PREV_CLOSE != null ? Number(rawTick.PREV_CLOSE) : rawTick.PREV_CLOSE,
    TTQ: rawTick.TTQ != null ? Number(rawTick.TTQ) : rawTick.TTQ,
  };
}

export function useMarketSocket() {
  const socketRef = useRef(null);
  const lastTimeBySymbolRef = useRef({});

  const [connected, setConnected] = useState(false);
  const [ticks, setTicks] = useState({});
  const [priceHistory, setPriceHistory] = useState({});
  const [alerts, setAlerts] = useState([]);
  const [symbols, setSymbols] = useState([]);

  useEffect(() => {
    const socket = io(BACKEND_URL, {
      transports: ['websocket'],
      reconnection: true,
      reconnectionDelay: 1000,
      auth: DASHBOARD_WS_TOKEN ? { token: DASHBOARD_WS_TOKEN } : undefined,
    });

    socketRef.current = socket;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('tick', (rawTick) => {
      const tick = normalizeTick(rawTick);
      if (!tick) return;

      const sym = tick.SYMBOL;
      const simTime = tick._CHART_TIME;
      const ltp = tick.LTP;
      const lastTime = lastTimeBySymbolRef.current[sym];

      // Ignore truly older/out-of-order feed messages.
      // Same-second messages are allowed and update the last point.
      if (Number.isFinite(lastTime) && simTime < lastTime) return;

      lastTimeBySymbolRef.current[sym] = simTime;

      setTicks((prev) => ({ ...prev, [sym]: tick }));

      setPriceHistory((prev) => {
        const existing = prev[sym] || [];
        const lastPoint = existing[existing.length - 1];
        let next;

        if (lastPoint && lastPoint.time === simTime) {
          next = [...existing];
          next[next.length - 1] = { time: simTime, value: ltp };
        } else {
          next = [...existing, { time: simTime, value: ltp }];
        }

        if (next.length > 500) next = next.slice(next.length - 500);
        return { ...prev, [sym]: next };
      });

      setSymbols((prev) => (prev.includes(sym) ? prev : [...prev, sym]));
    });

    socket.on('alert', (alert) => {
      if (!alert || !alert.alertRef) return;
      setAlerts((prev) => [alert, ...prev].slice(0, 100));
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  const disconnect = useCallback(() => {
    if (socketRef.current) socketRef.current.disconnect();
  }, []);

  return { connected, ticks, priceHistory, alerts, symbols, disconnect };
}
