// components/AlertFeed.js
import { useEffect, useRef } from 'react';
import styles from './AlertFeed.module.css';

function getBadge(strategy) {
  if (strategy === 'spike') return { label: 'SPIKE', cls: styles.badgeRed };
  return { label: 'MA-DEV', cls: styles.badgeAmber };
}

function formatTime(iso) {
  try {
    return new Date(iso).toLocaleTimeString('en-IN', { hour12: false });
  } catch (_) {
    return iso;
  }
}

export default function AlertFeed({ alerts }) {
  const listRef = useRef(null);

  // Auto-scroll to top (newest) when new alert arrives
  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = 0;
  }, [alerts.length]);

  return (
    <div className={styles.feed}>
      {/* Header */}
      <div className={styles.feedHeader}>
        <span className={styles.dot} />
        <span className={styles.feedTitle}>ANOMALY ALERTS</span>
        {alerts.length > 0 && (
          <span className={styles.countBadge}>{alerts.length}</span>
        )}
      </div>

      {/* List */}
      <div ref={listRef} className={styles.list}>
        {alerts.length === 0 ? (
          <div className={styles.empty}>monitoring — no anomalies detected yet</div>
        ) : (
          alerts.map((alert) => {
            const badge = getBadge(alert.strategy);
            return (
              <div key={alert.alertRef} className={`${styles.item} slide-down`}>
                {/* Row 1: symbol + badge + time */}
                <div className={styles.itemHeader}>
                  <span className={styles.itemSymbol}>{alert.symbol}</span>
                  <span className={`${styles.badge} ${badge.cls}`}>{badge.label}</span>
                  <span className={styles.itemTime}>{formatTime(alert.timestamp)}</span>
                </div>

                {/* Row 2: LTP */}
                <div className={styles.itemLtp}>
                  LTP{' '}
                  <span className={styles.ltpValue}>
                    {alert.ltp ? alert.ltp.toFixed(2) : '—'}
                  </span>
                </div>

                {/* Row 3: reason */}
                <div className={styles.itemReason}>{alert.reason}</div>

                {/* Row 4: alertRef + sim time */}
                <div className={styles.itemMeta}>
                  <span className={styles.alertRef}>{alert.alertRef}</span>
                  <span className={styles.simTime}>
                    sim {formatTime(alert.simulatedTimestamp)}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
