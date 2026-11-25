// src/context/DataContext.jsx
import React, { createContext, useContext, useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { refreshData, getLatestYear, getDefaultYear, getAvailableYears, getIsDataLoaded } from '../services/dataService';

const DataContext = createContext(null);

export function DataProvider({ children }) {
  const [dataVersion, setDataVersion] = useState(1);
  const [latestYear, setLatestYear] = useState(() => getLatestYear());
  const [isDataStale, setIsDataStale] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const currentVersionRef = useRef(null);
  const checkMetaRef = useRef(null);

  // Function to refresh in-memory database and bump state version
  const triggerRefresh = useCallback(async (forcedVersion = null) => {
    setIsRefreshing(true);
    try {
      await refreshData();
      const newVersion = forcedVersion !== null ? forcedVersion : (currentVersionRef.current ? currentVersionRef.current + 1 : 1);
      currentVersionRef.current = newVersion;
      setDataVersion(newVersion);
      setLatestYear(getLatestYear());
      setIsDataStale(false);
    } catch (err) {
      console.warn('triggerRefresh failed:', err.message);
      setIsDataStale(true);
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  // Polling /api/meta every 30 seconds + on window focus
  useEffect(() => {
    let isCancelled = false;

    async function checkMeta() {
      try {
        const res = await fetch(`/api/meta?_t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) {
          throw new Error(`HTTP error ${res.status}`);
        }
        const data = await res.json();
        if (isCancelled) return;

        const serverVersion = Number(data.versi) || 1;

        if (currentVersionRef.current === null) {
          currentVersionRef.current = serverVersion;
          setDataVersion(serverVersion);
          setLatestYear(getLatestYear());
          setIsDataStale(false);
          return;
        }

        if (serverVersion !== currentVersionRef.current) {
          currentVersionRef.current = serverVersion;
          await triggerRefresh(serverVersion);
        } else {
          // Connected and version is up to date
          setIsDataStale(false);
        }
      } catch (err) {
        if (isCancelled) return;
        // Server unreachable: retain last known data in memory, but mark as stale
        console.warn('[DataProvider] Polling /api/meta failed, server might be offline:', err.message);
        setIsDataStale(true);
      }
    }

    checkMetaRef.current = checkMeta;

    // Initial check
    checkMeta();

    // Check immediately whenever the browser tab gains focus
    const handleFocus = () => {
      checkMeta();
    };
    window.addEventListener('focus', handleFocus);

    // 30 seconds polling interval as required
    const interval = setInterval(checkMeta, 30000);

    return () => {
      isCancelled = true;
      window.removeEventListener('focus', handleFocus);
      clearInterval(interval);
    };
  }, [triggerRefresh]);

  // Listen to in-tab datarefreshed, cross-tab BroadcastChannel, and storage events
  useEffect(() => {
    const handleRefreshed = () => {
      setDataVersion(v => v + 1);
      setLatestYear(getLatestYear());
      setIsDataStale(false);
    };

    if (typeof window === 'undefined') return;

    window.addEventListener('datarefreshed', handleRefreshed);

    // Cross-tab BroadcastChannel listener
    let syncChannel = null;
    try {
      if ('BroadcastChannel' in window) {
        syncChannel = new BroadcastChannel('kemenag_sync');
        syncChannel.onmessage = (event) => {
          if (event.data && (event.data.type === 'MUTATION' || event.data.type === 'REFRESH')) {
            checkMetaRef.current?.();
          }
        };
      }
    } catch (e) {
      console.warn('BroadcastChannel error:', e);
    }

    // Cross-tab localStorage storage event listener
    const handleStorageEvent = (e) => {
      if (e.key === 'kemenag_sync_time') {
        checkMetaRef.current?.();
      }
    };
    window.addEventListener('storage', handleStorageEvent);

    return () => {
      window.removeEventListener('datarefreshed', handleRefreshed);
      window.removeEventListener('storage', handleStorageEvent);
      if (syncChannel) {
        syncChannel.close();
      }
    };
  }, []);

  const availableYears = useMemo(() => {
    return getAvailableYears();
  }, [dataVersion]);

  const value = useMemo(() => ({
    dataVersion,
    latestYear,
    defaultYear: getDefaultYear(),
    isDataStale,
    isRefreshing,
    refreshData: triggerRefresh,
    availableYears
  }), [dataVersion, latestYear, isDataStale, isRefreshing, triggerRefresh, availableYears]);

  return (
    <DataContext.Provider value={value}>
      {/* Stale data warning banner when server is unreachable */}
      {isDataStale && (
        <div
          id="stale-data-banner"
          style={{
            position: 'sticky',
            top: 0,
            zIndex: 9999,
            backgroundColor: '#fffbeb',
            color: '#b45309',
            borderBottom: '1px solid #fde68a',
            padding: '8px 16px',
            fontSize: '0.84rem',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
            transition: 'all 200ms ease'
          }}
        >
          <span style={{ fontSize: '1rem' }}>⚠️</span>
          <span>Data mungkin tidak terbaru (server sedang tidak dapat dihubungi)</span>
        </div>
      )}
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const context = useContext(DataContext);
  if (!context) {
    // Graceful fallback if used outside DataProvider
    return {
      dataVersion: 1,
      latestYear: getLatestYear(),
      defaultYear: getDefaultYear(),
      isDataStale: false,
      isRefreshing: false,
      refreshData: refreshData,
      availableYears: getAvailableYears()
    };
  }
  return context;
}

export default DataContext;
