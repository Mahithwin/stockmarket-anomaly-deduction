// components/PriceChart.js
import { useEffect, useMemo, useRef } from 'react';

// lightweight-charts is ESM only in v4; dynamic import avoids SSR issues
let createChart = null;

function toChartTime(input) {
  if (input === null || input === undefined) return null;

  // Already a Unix timestamp in seconds
  if (typeof input === 'number' && Number.isFinite(input)) {
    // If milliseconds accidentally arrive, convert to seconds
    return input > 9999999999 ? Math.floor(input / 1000) : Math.floor(input);
  }

  // ISO string / date string
  if (typeof input === 'string') {
    const ms = new Date(input).getTime();
    return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
  }

  // Date object
  if (input instanceof Date) {
    const ms = input.getTime();
    return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
  }

  // lightweight-charts BusinessDay object: { year, month, day }
  if (
    typeof input === 'object' &&
    Number.isFinite(Number(input.year)) &&
    Number.isFinite(Number(input.month)) &&
    Number.isFinite(Number(input.day))
  ) {
    return Math.floor(
      Date.UTC(Number(input.year), Number(input.month) - 1, Number(input.day)) / 1000
    );
  }

  return null;
}

function normalizePoint(point) {
  if (!point) return null;

  const time = toChartTime(point.time ?? point.TS ?? point.ts ?? point.timestamp);
  const value = Number(point.value ?? point.LTP ?? point.ltp ?? point.price);

  if (!Number.isFinite(time) || !Number.isFinite(value) || value <= 0) return null;
  return { time, value };
}

function normalizeHistory(history) {
  if (!Array.isArray(history)) return [];

  // Use Map to remove duplicate times and keep the latest value for that second.
  const byTime = new Map();
  for (const item of history) {
    const point = normalizePoint(item);
    if (point) byTime.set(point.time, point.value);
  }

  return Array.from(byTime.entries())
    .map(([time, value]) => ({ time, value }))
    .sort((a, b) => a.time - b.time);
}

export default function PriceChart({ symbol, history, latestTick, hasAlert }) {
  const containerRef = useRef(null);
  const chartRef = useRef(null);
  const seriesRef = useRef(null);
  const lastTimeRef = useRef(null);

  const safeHistory = useMemo(() => normalizeHistory(history), [history]);

  // Initialize chart
  useEffect(() => {
    let destroyed = false;
    let roCleanup = null;

    async function init() {
      if (!containerRef.current) return;

      if (!createChart) {
        const mod = await import('lightweight-charts');
        createChart = mod.createChart;
      }

      if (destroyed || chartRef.current || !containerRef.current) return;

      const chart = createChart(containerRef.current, {
        width: containerRef.current.clientWidth,
        height: 190,
        layout: {
          background: { color: '#111820' },
          textColor: '#5a7a96',
          fontFamily: "'IBM Plex Mono', monospace",
          fontSize: 11,
        },
        grid: {
          vertLines: { color: '#1e2d3d' },
          horzLines: { color: '#1e2d3d' },
        },
        crosshair: {
          vertLine: { color: '#00c9a7', width: 1, labelBackgroundColor: '#00c9a7' },
          horzLine: { color: '#00c9a7', width: 1, labelBackgroundColor: '#00c9a7' },
        },
        rightPriceScale: { borderColor: '#1e2d3d' },
        timeScale: {
          borderColor: '#1e2d3d',
          timeVisible: true,
          secondsVisible: true,
        },
        handleScroll: true,
        handleScale: true,
      });

      const series = chart.addLineSeries({
        color: '#00c9a7',
        lineWidth: 1.5,
        priceLineVisible: true,
        priceLineColor: '#00c9a7',
        lastValueVisible: true,
      });

      chartRef.current = chart;
      seriesRef.current = series;

      if (safeHistory.length > 0) {
        series.setData(safeHistory);
        lastTimeRef.current = safeHistory[safeHistory.length - 1].time;
        chart.timeScale().fitContent();
      } else {
        lastTimeRef.current = null;
      }

      const ro = new ResizeObserver((entries) => {
        if (chartRef.current && entries[0]) {
          chartRef.current.applyOptions({ width: entries[0].contentRect.width });
        }
      });

      ro.observe(containerRef.current);
      roCleanup = () => ro.disconnect();
    }

    init();

    return () => {
      destroyed = true;
      if (roCleanup) roCleanup();
      if (chartRef.current) {
        chartRef.current.remove();
      }
      chartRef.current = null;
      seriesRef.current = null;
      lastTimeRef.current = null;
    };
  }, [symbol]);

  // Keep chart data synced with sanitized history.
  // This also recovers safely if feed ticks arrive out of order.
  useEffect(() => {
    if (!seriesRef.current) return;

    if (safeHistory.length === 0) {
      seriesRef.current.setData([]);
      lastTimeRef.current = null;
      return;
    }

    seriesRef.current.setData(safeHistory);
    lastTimeRef.current = safeHistory[safeHistory.length - 1].time;
  }, [safeHistory]);

  // Incremental tick update — ignore older/out-of-order ticks.
  useEffect(() => {
    if (!seriesRef.current || !latestTick) return;

    const point = normalizePoint({
      time: latestTick._CHART_TIME ?? latestTick.TS,
      value: latestTick.LTP,
    });

    if (!point) return;

    const lastTime = lastTimeRef.current;

    // lightweight-charts throws when update() receives an older time.
    // Ignore old feed messages instead of crashing the UI.
    if (lastTime !== null && point.time < lastTime) return;

    seriesRef.current.update(point);
    lastTimeRef.current = point.time;
  }, [latestTick]);

  // Alert flash
  useEffect(() => {
    if (!hasAlert || !containerRef.current) return;

    containerRef.current.classList.add('card-alert-flash');
    const t = setTimeout(() => {
      if (containerRef.current) containerRef.current.classList.remove('card-alert-flash');
    }, 1300);

    return () => clearTimeout(t);
  }, [hasAlert]);

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: 190,
        border: '1px solid #1e2d3d',
        borderRadius: 4,
        overflow: 'hidden',
      }}
    />
  );
}
