// components/StatusBar.js
import styles from './StatusBar.module.css';

export default function StatusBar({ connected, symbolCount, alertCount, simTime }) {
  return (
    <header className={styles.bar}>
      {/* Brand */}
      <div className={styles.brand}>
        <span className={styles.brandName}>TEALVUE</span>
        <span className={styles.brandSub}>ANOMALY TRACKER</span>
      </div>

      <div className={styles.divider} />

      {/* Connection */}
      <div className={styles.stat}>
        <span
          className={styles.statusDot}
          style={{ background: connected ? 'var(--teal)' : 'var(--red)', boxShadow: connected ? '0 0 6px var(--teal)' : 'none' }}
        />
        <span style={{ color: connected ? 'var(--teal)' : 'var(--red)' }}>
          {connected ? 'LIVE' : 'RECONNECTING'}
        </span>
      </div>

      <div className={styles.divider} />

      <div className={styles.stat}>
        <span className={styles.statLabel}>SYMBOLS</span>
        <span className={styles.statValue}>{symbolCount}</span>
      </div>

      <div className={styles.divider} />

      <div className={styles.stat}>
        <span className={styles.statLabel}>ALERTS</span>
        <span className={styles.statValue} style={{ color: alertCount > 0 ? 'var(--red)' : 'var(--text-dim)' }}>
          {alertCount}
        </span>
      </div>

      {simTime && (
        <>
          <div className={styles.divider} />
          <div className={styles.stat}>
            <span className={styles.statLabel}>SIM</span>
            <span className={styles.statValue} style={{ fontFamily: 'var(--mono)', fontSize: 11 }}>
              {simTime}
            </span>
          </div>
        </>
      )}

      <div className={styles.right}>
        NSE Mock Feed · 09:15–15:30 IST · 30sim-sec / 1.5s
      </div>
    </header>
  );
}
