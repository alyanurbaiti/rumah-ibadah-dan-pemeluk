// File: src/context/DataContext.jsx
// Fungsi: Pengelola konteks React (React Context) untuk sinkronisasi state data global, versi data, dan deteksi status usang (stale).
// Hubungan: Digunakan oleh seluruh komponen dan halaman frontend melalui hook useData() untuk merespons pembaruan data real-time.

import React, { createContext, useContext, useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { refreshData, getLatestYear, getDefaultYear, getAvailableYears, getIsDataLoaded } from '../services/dataService';

const DataContext = createContext(null);

// Komponen penyedia konteks data global yang melakukan polling berkala (/api/meta) dan sinkronisasi antar-tab peramban
// Props: children (ReactNode) | Menyediakan: dataVersion, latestYear, defaultYear, isDataStale, isRefreshing, refreshData, availableYears
export function DataProvider({ children }) {
  const [dataVersion, setDataVersion] = useState(1);
  const [latestYear, setLatestYear] = useState(() => getLatestYear());
  const [isDataStale, setIsDataStale] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const currentVersionRef = useRef(null);
  const checkMetaRef = useRef(null);

  // Memperbarui database dalam memori dan menaikkan nomor versi state secara aman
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

  // Polling metadata versi data (/api/meta) setiap 30 detik serta saat jendela peramban kembali mendapatkan fokus (focus)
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

        // Jika versi data di server lebih baru dari memori klien, picu penyegaran data
        if (serverVersion !== currentVersionRef.current) {
          currentVersionRef.current = serverVersion;
          await triggerRefresh(serverVersion);
        } else {
          setIsDataStale(false);
        }
      } catch (err) {
        if (isCancelled) return;
        // Jika server tidak dapat dihubungi, pertahankan data terakhir namun tandai status sebagai usang (stale)
        console.warn('[DataProvider] Polling /api/meta failed, server might be offline:', err.message);
        setIsDataStale(true);
      }
    }

    checkMetaRef.current = checkMeta;

    // Pengecekan versi saat pertama kali provider dipasang
    checkMeta();

    // Pengecekan otomatis saat tab peramban aktif kembali
    const handleFocus = () => {
      checkMeta();
    };
    window.addEventListener('focus', handleFocus);

    // Interval polling berkala setiap 30 detik sesuai PRD
    const interval = setInterval(checkMeta, 30000);

    return () => {
      isCancelled = true;
      window.removeEventListener('focus', handleFocus);
      clearInterval(interval);
    };
  }, [triggerRefresh]);

  // Mendengarkan event kustom datarefreshed, BroadcastChannel antar-tab, dan storage event
  useEffect(() => {
    const handleRefreshed = () => {
      setDataVersion(v => v + 1);
      setLatestYear(getLatestYear());
      setIsDataStale(false);
    };

    if (typeof window === 'undefined') return;

    window.addEventListener('datarefreshed', handleRefreshed);

    // Saluran komunikasi antar tab (BroadcastChannel) untuk sinkronisasi mutasi data admin seketika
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

    // Pendengar event penyimpanan lokal untuk fallback sinkronisasi antar-tab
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

  // Menghitung daftar tahun yang tersedia secara memoized berdasarkan versi data aktif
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
      {/* Spanduk peringatan data usang ketika server backend sedang tidak dapat dihubungi */}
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

// Hook kustom untuk mengakses nilai konteks data global dari komponen manapun di dalam aplikasi
// Output: Objek state konteks data (dataVersion, latestYear, defaultYear, isDataStale, isRefreshing, refreshData, availableYears)
export function useData() {
  const context = useContext(DataContext);
  if (!context) {
    // Nilai cadangan jika dipanggil di luar DataProvider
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
