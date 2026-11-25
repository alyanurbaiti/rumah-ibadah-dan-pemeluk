// File: src/App.jsx
// Fungsi: Komponen root aplikasi yang mengatur pembacaan rute berbasis hash URL, navigasi, dan tata letak publik vs admin.
// Hubungan: Membungkus aplikasi dengan DataProvider, memuat Navbar, Footer, serta halaman-halaman utama (Home, Dashboard, Detail, Prediksi, Admin).

import { useState, useEffect } from 'react';
import { initData, getLatestYear } from './services/dataService';
import { DataProvider, useData } from './context/DataContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import HomePage from './pages/HomePage';
import DashboardPage from './pages/DashboardPage';
import ReligionDetailPage from './pages/ReligionDetailPage';
import PredictionPage from './pages/PredictionPage';
import AdminPage from './pages/admin/AdminPage';

// Mengelola pemilihan halaman aktif berdasarkan rute hash URL saat ini (currentRoute) dan merender navigasi publik atau admin
// Props: currentRoute (string, hash rute aktif), navigate (fungsi pengubah hash rute). Output: Elemen JSX halaman aktif
function AppContent({ currentRoute, navigate }) {
  const { dataVersion, latestYear, defaultYear } = useData();

  // Parsing rute hash dan parameter query URL
  const [path, queryString] = currentRoute.split('?');
  const queryParams = new URLSearchParams(queryString || '');

  // Rute panel admin dan login melewati template publik dan merender AdminPage secara mandiri
  if (path === '/admin' || path.startsWith('/admin') || path === '/login') {
    return <AdminPage navigate={navigate} />;
  }

  // Menentukan komponen halaman publik yang sesuai dengan rute hash
  const renderContent = () => {
    if (path === '/' || path === '') {
      return <HomePage navigate={navigate} />;
    }
    if (path === '/dashboard' || path.startsWith('/dashboard')) {
      const initialAgama = queryParams.get('agama') || 'all';
      const initialYear = queryParams.get('tahun') || null;
      return <DashboardPage initialAgama={initialAgama} initialYear={initialYear} navigate={navigate} />;
    }
    if (path.startsWith('/agama/')) {
      const slug = path.replace('/agama/', '').split('/')[0] || 'islam';
      const provinsi = queryParams.get('provinsi') || 'Semua';
      const tahun = queryParams.get('tahun') || String(defaultYear || 2025);

      return (
        <ReligionDetailPage
          key={`detail-${slug}`}
          slug={slug}
          initialProvinsi={provinsi}
          initialYear={tahun}
          navigate={navigate}
        />
      );
    }
    if (path === '/prediksi' || path.startsWith('/prediksi')) {
      return <PredictionPage navigate={navigate} />;
    }
    return <HomePage navigate={navigate} />;
  };

  return (
    <div className="app-container">
      {/* Navbar navigasi publik atas */}
      <Navbar currentPath={path} navigate={navigate} />
      {/* Konten utama halaman */}
      <main className="main-content">
        {renderContent()}
      </main>
      {/* Footer informasi resmi website */}
      <Footer navigate={navigate} />
    </div>
  );
}

// Komponen utama aplikasi yang menangani inisialisasi pemuatan data awal dari API backend dan penanganan status galat koneksi
// Output: Tampilan layar loading, pesan galat koneksi API, atau struktur hierarki DataProvider dan AppContent
function App() {
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [currentRoute, setCurrentRoute] = useState(() => {
    const hash = window.location.hash.replace(/^#/, '');
    return hash || '/';
  });

  // Pemuatan data awal aplikasi dari API Express backend saat pertama kali aplikasi dimuat
  useEffect(() => {
    let isMounted = true;
    async function loadBackendData() {
      try {
        setIsLoading(true);
        setLoadError(null);
        await initData();
      } catch (err) {
        if (isMounted) {
          setLoadError(
            err.message || 'Tidak dapat terhubung ke server API. Pastikan server backend dan database MySQL aktif.'
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadBackendData();

    return () => {
      isMounted = false;
    };
  }, []);

  // Sinkronisasi rute dengan event perubahan hash pada peramban (hashchange)
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace(/^#/, '');
      setCurrentRoute(hash || '/');
      window.scrollTo(0, 0);
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Fungsi navigasi programmatic untuk mengubah hash rute URL
  const navigate = (path) => {
    window.location.hash = path;
    window.scrollTo(0, 0);
  };

  // Menampilkan layar pemuatan (loading spinner) saat data awal sedang diambil dari API
  if (isLoading) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        background: '#f8fafc',
        color: '#0f172a',
        gap: '16px',
        fontFamily: 'var(--font-sans, sans-serif)'
      }}>
        <div style={{
          width: '44px',
          height: '44px',
          border: '4px solid #e2e8f0',
          borderTopColor: '#059669',
          borderRadius: '50%',
          animation: 'spin 0.8s linear infinite'
        }} />
        <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
        <div style={{ fontSize: '1.05rem', fontWeight: 700, color: '#334155' }}>
          Memuat data...
        </div>
      </div>
    );
  }

  // Menampilkan kartu pesan galat jika koneksi ke backend gagal
  if (loadError) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        background: '#f8fafc',
        padding: '24px',
        fontFamily: 'var(--font-sans, sans-serif)'
      }}>
        <div className="card-kemenag" style={{
          maxWidth: '520px',
          width: '100%',
          padding: '36px',
          textAlign: 'center',
          borderTop: '4px solid #dc2626'
        }}>
          <div style={{
            width: '56px',
            height: '56px',
            borderRadius: '50%',
            background: '#fef2f2',
            color: '#dc2626',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 16px',
            fontSize: '1.5rem',
            fontWeight: 800
          }}>
            !
          </div>
          <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', marginBottom: '8px' }}>
            Koneksi API Terkendala
          </h2>
          <p style={{ fontSize: '0.88rem', color: '#64748b', lineHeight: 1.6, marginBottom: '24px' }}>
            {loadError}
          </p>
          <button
            onClick={() => window.location.reload()}
            type="button"
            className="btn-filter-green"
            style={{ margin: '0 auto', padding: '10px 24px', fontSize: '0.9rem' }}
          >
            Coba Lagi
          </button>
        </div>
      </div>
    );
  }

  return (
    <DataProvider>
      <AppContent currentRoute={currentRoute} navigate={navigate} />
    </DataProvider>
  );
}

export default App;
