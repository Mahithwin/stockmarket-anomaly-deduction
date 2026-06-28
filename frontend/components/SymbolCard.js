// components/SymbolCard.js
import dynamic from 'next/dynamic';
import styles from './SymbolCard.module.css';

// PriceChart uses browser APIs — disable SSR
const PriceChart = dynamic(() => import('./PriceChart'), { ssr: false });

// Safe number formatter — returns '—' for anything that isn't a finite number
function fmt(val, decimals) {
  if (val === null || val === undefined || typeof val !== 'number' || !isFinite(val)) return '—';
  return val.toFixed(decimals === undefined ? 2 : decimals);
}

export default function SymbolCard({ symbol, tick, history, recentAlert }) {
  // Treat any non-finite / undefined LTP as "no data yet"
  const rawLtp = tick && tick.LTP;
  const ltp = typeof rawLtp === 'number' && isFinite(rawLtp) ? rawLtp : null;

  const rawPrev = tick && tick.PREV_CLOSE;
  const prevClose = typeof rawPrev === 'number' && isFinite(rawPrev) && rawPrev !== 0 ? rawPrev : null;

  const pctChange = ltp !== null && prevClose !== null
    ? ((ltp - prevClose) / prevClose) * 100
    : null;
  const isUp = pctChange !== null ? pctChange >= 0 : null;

  return (
    <div className={`${styles.card} ${recentAlert ? styles.alertBorder : ''}`}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <span className={styles.symbol}>{symbol}</span>

          {ltp !== null ? (
            <span className={styles.ltp} style={{ color: isUp ? 'var(--teal)' : 'var(--red)' }}>
              {fmt(ltp)}
            </span>
          ) : (
            <span className={styles.waiting}>waiting for data…</span>
          )}

          {pctChange !== null && (
            <span
              className={styles.pct}
              style={{ color: isUp ? 'var(--teal)' : 'var(--red)' }}
            >
              {isUp ? '+' : ''}{fmt(pctChange)}%
            </span>
          )}
        </div>

        <div className={styles.headerRight}>
          {recentAlert && (
            <span className={styles.anomalyBadge}>⚠ ANOMALY</span>
          )}
        </div>
      </div>

      {/* OHLC row */}
      {tick && (
        <div className={styles.ohlc}>
          <span>O <b>{fmt(tick.OPEN)}</b></span>
          <span>H <b>{fmt(tick.HIGH)}</b></span>
          <span>L <b>{fmt(tick.LOW)}</b></span>
          <span>ATP <b>{fmt(tick.ATP)}</b></span>
          <span>Vol <b>{tick.TTQ != null ? Number(tick.TTQ).toLocaleString() : '—'}</b></span>
        </div>
      )}

      {/* Chart */}
      <PriceChart
        symbol={symbol}
        history={history}
        latestTick={tick}
        hasAlert={!!recentAlert}
      />

      {/* Latest alert reason */}
      {recentAlert && (
        <div className={styles.alertReason}>
          <span className={styles.alertRef}>{recentAlert.alertRef}</span>
          <span className={styles.alertText}>{recentAlert.reason}</span>
        </div>
      )}
    </div>
  );
}
