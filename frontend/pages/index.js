// pages/index.js
import { useMemo, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useMarketSocket } from '../hooks/useMarketSocket';
import StatusBar from '../components/StatusBar';
import SymbolCard from '../components/SymbolCard';
import AlertFeed from '../components/AlertFeed';
import styles from '../styles/Dashboard.module.css';

export default function Dashboard() {
  const { connected, ticks, priceHistory, alerts, symbols } = useMarketSocket();
  const [activeTab, setActiveTab] = useState('charts'); // 'charts' | 'alerts' — mobile tabs

  // Map symbol → most recent alert (for card highlight)
  const recentAlertBySymbol = useMemo(() => {
    const map = {};
    alerts.forEach((alert) => {
      if (!map[alert.symbol]) map[alert.symbol] = alert;
    });
    return map;
  }, [alerts]);

  // Derive latest simulated time from most recent tick
  const simTime = useMemo(() => {
    const allTicks = Object.values(ticks);
    if (allTicks.length === 0) return null;
    const ts = allTicks[allTicks.length - 1].TS;
    try {
      return new Date(ts).toLocaleTimeString('en-IN', { hour12: false, timeZone: 'Asia/Kolkata' });
    } catch (_) {
      return ts;
    }
  }, [ticks]);

  return (
    <>
      <Head>
        <title>TealVue — Live Anomaly Detection</title>
      </Head>

      <div className={styles.root}>
        {/* Top status bar */}
        <StatusBar
          connected={connected}
          symbolCount={symbols.length}
          alertCount={alerts.length}
          simTime={simTime}
        />

        {/* Mobile tab switcher */}
        <div className={styles.mobileTabs}>
          <button
            className={`${styles.tabBtn} ${activeTab === 'charts' ? styles.tabActive : ''}`}
            onClick={() => setActiveTab('charts')}
          >
            Charts ({symbols.length})
          </button>
          <button
            className={`${styles.tabBtn} ${activeTab === 'alerts' ? styles.tabActive : ''}`}
            onClick={() => setActiveTab('alerts')}
          >
            Alerts {alerts.length > 0 && <span className={styles.tabBadge}>{alerts.length}</span>}
          </button>
          <Link href="/alerts" className={styles.tabLink}>
            History →
          </Link>
        </div>

        {/* Main layout */}
        <div className={styles.main}>
          {/* Charts panel */}
          <div
            className={styles.chartsPanel}
            style={{ display: activeTab === 'charts' ? undefined : undefined }}
            data-mobile-hidden={activeTab !== 'charts'}
          >
            {symbols.length === 0 ? (
              <div className={styles.waiting}>
                <div className={styles.waitingDot} />
                {connected
                  ? 'Connected — waiting for first tick from TealVue mock feed…'
                  : 'Connecting to anomaly detection service…'}
              </div>
            ) : (
              <div className={styles.grid}>
                {symbols.map((sym) => (
                  <SymbolCard
                    key={sym}
                    symbol={sym}
                    tick={ticks[sym] || null}
                    history={priceHistory[sym] || []}
                    recentAlert={recentAlertBySymbol[sym] || null}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Alert feed panel */}
          <div
            className={styles.alertPanel}
            data-mobile-hidden={activeTab !== 'alerts'}
          >
            <AlertFeed alerts={alerts} />
            {alerts.length > 0 && (
              <div className={styles.alertFooter}>
                <Link href="/alerts" className={styles.viewAll}>
                  View full history (server-rendered) →
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
