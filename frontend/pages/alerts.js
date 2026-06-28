// pages/alerts.js
// Server-side-rendered page that fetches the last 10 alerts from the backend
// (demonstrates the secured /api/alerts endpoint from Next.js getServerSideProps)

import Link from 'next/link';
import styles from '../styles/Alerts.module.css';

export async function getServerSideProps() {
  try {
    const API_KEY = process.env.API_KEY || 'dev-key-change-in-production';
    const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3001';

    const res = await fetch(`${BACKEND_URL}/api/alerts?n=10`, {
      headers: { Authorization: `Bearer ${API_KEY}` },
    });
    const data = await res.json();
    return { props: { alerts: data.alerts || [], total: data.total || 0, error: null } };
  } catch (err) {
    return { props: { alerts: [], total: 0, error: err.message } };
  }
}

function getBadgeStyle(strategy) {
  if (strategy === 'spike') return { color: '#ff4f6d', background: 'rgba(255,79,109,0.1)' };
  return { color: '#f5a623', background: 'rgba(245,166,35,0.1)' };
}

export default function AlertsPage({ alerts, total, error }) {
  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Recent Alerts</h1>
          <p className={styles.sub}>Last 10 of {total} recorded anomalies</p>
        </div>
        <Link href="/" className={styles.backLink}>← Live Dashboard</Link>
      </div>

      {error && (
        <div className={styles.error}>
          Failed to fetch alerts: {error}
        </div>
      )}

      {alerts.length === 0 && !error && (
        <div className={styles.empty}>No alerts recorded yet.</div>
      )}

      <div className={styles.list}>
        {alerts.map((alert) => {
          const badge = getBadgeStyle(alert.strategy);
          return (
            <div key={alert.alertRef} className={styles.card}>
              <div className={styles.cardHeader}>
                <span className={styles.cardSymbol}>{alert.symbol}</span>
                <span className={styles.cardBadge} style={badge}>
                  {alert.strategy === 'spike' ? 'SPIKE' : 'MA-DEV'}
                </span>
                <span className={styles.cardRef}>{alert.alertRef}</span>
                <span className={styles.cardTime}>
                  {new Date(alert.timestamp).toLocaleString('en-IN')}
                </span>
              </div>
              <div className={styles.cardReason}>{alert.reason}</div>
              <div className={styles.cardMeta}>
                <span>LTP: <b>{alert.ltp ? alert.ltp.toFixed(2) : '—'}</b></span>
                <span>Sim time: <b>{new Date(alert.simulatedTimestamp).toLocaleTimeString('en-IN', { hour12: false })}</b></span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
