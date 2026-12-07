// File: src/pages/DashboardPage.jsx
// Fungsi: Halaman dashboard analitik nasional terpadu dengan pemilih agama, bilah filter provinsi/tahun, KPI, grafik tren, peta, dan tabel.
// Dipakai oleh: App.jsx.
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { RELIGIONS } from '../data/religionConfig';
import ReligionPicker from '../components/ReligionPicker';
import ReligionFilterBar from '../components/ReligionFilterBar';
import SummaryCards from '../components/SummaryCards';
import TrendCharts from '../components/TrendCharts';
import IndonesiaMap from '../components/IndonesiaMap';
import JenisRumahIbadahDonut from '../components/JenisRumahIbadahDonut';
import BarChart from '../components/BarChart';
import ProvinceTable from '../components/ProvinceTable';
import { useData } from '../context/DataContext';
import {
  getProvincesList,
  getAvailableYears,
  getDefaultYear
} from '../services/dataService';

// Menampilkan halaman dashboard analitik interaktif publik dengan sinkronisasi parameter URL hash.
// Input props: initialAgama, initialYear, initialWilayah, navigate. Output: tampilan halaman Dashboard Nasional.
const DashboardPage = ({ initialAgama = 'all', initialYear = null, initialWilayah = 'Semua', navigate }) => {
  const { dataVersion, defaultYear: ctxDefaultYear } = useData();
  const availableYears = useMemo(() => getAvailableYears().sort((a, b) => b - a), [dataVersion]);
  const allProvinces = useMemo(() => getProvincesList(), [dataVersion]);

  const defaultYear = useMemo(() => {
    return ctxDefaultYear || getDefaultYear() || 2025;
  }, [ctxDefaultYear, dataVersion]);

  // Read URL query params on initial load
  const getQueryParam = (key) => {
    const hash = window.location.hash || '';
    const [, search] = hash.split('?');
    if (!search) return null;
    const params = new URLSearchParams(search);
    return params.get(key);
  };

  const [selectedAgama, setSelectedAgama] = useState(() => {
    const fromUrl = getQueryParam('agama');
    return fromUrl || initialAgama || 'all';
  });

  const [selectedYear, setSelectedYear] = useState(() => {
    const fromUrl = getQueryParam('tahun');
    if (fromUrl && availableYears.includes(Number(fromUrl))) {
      return Number(fromUrl);
    }
    if (initialYear && availableYears.includes(Number(initialYear))) {
      return Number(initialYear);
    }
    return defaultYear || 2025;
  });

  const [selectedWilayah, setSelectedWilayah] = useState(() => {
    const fromUrl = getQueryParam('provinsi');
    return fromUrl || initialWilayah || 'Semua';
  });

  // Active religion metadata
  const activeReligion = useMemo(() => {
    if (!selectedAgama || selectedAgama === 'all') return null;
    return RELIGIONS.find((r) => r.id === selectedAgama || r.slug === selectedAgama) || {
      id: selectedAgama,
      slug: selectedAgama,
      name: selectedAgama.charAt(0).toUpperCase() + selectedAgama.slice(1),
      color: '#059669',
      colorLight: '#ecfdf5',
      rumahIbadahName: 'Rumah Ibadah'
    };
  }, [selectedAgama]);

  // Sync state if initial props change
  const prevInitialAgamaRef = useRef(initialAgama);
  const prevInitialYearRef = useRef(initialYear);
  useEffect(() => {
    if (initialAgama !== prevInitialAgamaRef.current) {
      prevInitialAgamaRef.current = initialAgama;
      if (initialAgama) setSelectedAgama(initialAgama);
    }
    if (initialYear !== prevInitialYearRef.current) {
      prevInitialYearRef.current = initialYear;
      if (initialYear && availableYears.includes(Number(initialYear))) {
        setSelectedYear(Number(initialYear));
      }
    }
  }, [initialAgama, initialYear, availableYears]);

  // Sync URL hash query params on filter change
  const updateUrlParams = (newAgama, newYear, newWilayah) => {
    const params = new URLSearchParams();
    if (newAgama && newAgama !== 'all') params.set('agama', newAgama);
    if (newYear && newYear !== defaultYear) params.set('tahun', String(newYear));
    if (newWilayah && newWilayah !== 'Semua') params.set('provinsi', newWilayah);
    const qs = params.toString();
    const newHash = `/dashboard${qs ? '?' + qs : ''}`;
    window.history.replaceState(null, '', `#${newHash}`);
  };

  const handleSelectReligion = (slug) => {
    setSelectedAgama(slug);
    updateUrlParams(slug, selectedYear, selectedWilayah);
  };

  const handleSelectYear = (yr) => {
    setSelectedYear(yr);
    updateUrlParams(selectedAgama, yr, selectedWilayah);
  };

  const handleSelectWilayah = (prov) => {
    setSelectedWilayah(prov);
    updateUrlParams(selectedAgama, selectedYear, prov);
  };

  const handleResetFilter = () => {
    setSelectedWilayah('Semua');
    setSelectedYear(defaultYear);
    updateUrlParams(selectedAgama, defaultYear, 'Semua');
  };

  const isAll = !selectedAgama || selectedAgama === 'all';

  return (
    <div style={{ padding: '32px 0 60px' }}>
      <div className="container">
        {/* 1. Judul Dinamis & Paragraf Pengantar */}
        <div style={{ textAlign: 'center', marginBottom: '28px' }}>
          <h1
            className="hero-main-title"
            style={{
              fontSize: 'clamp(1.6rem, 3.2vw, 2.4rem)',
              lineHeight: 1.2,
              letterSpacing: '-0.01em',
              textWrap: 'balance',
              maxWidth: '860px',
              margin: '0 auto 12px',
              textAlign: 'center'
            }}
          >
            {isAll
              ? 'Data Rumah Ibadah & Penduduk Berdasarkan Agama di Indonesia'
              : `Statistik Rumah Ibadah & Pemeluk Agama ${activeReligion?.name} di Indonesia`}
          </h1>
          <p
            className="hero-sub-title"
            style={{
              maxWidth: '640px',
              lineHeight: 1.7,
              textWrap: 'balance',
              color: 'var(--text-muted)',
              margin: '0 auto',
              textAlign: 'center',
              fontSize: '0.95rem'
            }}
          >
            {isAll
              ? 'Temukan data perkembangan jumlah rumah ibadah, jumlah penduduk berdasarkan 6 agama, serta persebaran rumah ibadah di berbagai provinsi di Indonesia.'
              : `Data persebaran fasilitas ${activeReligion?.rumahIbadahName} dan jumlah pemeluk agama ${activeReligion?.name} di ${selectedWilayah}.`}
          </p>
        </div>

        {/* 2. Pemilih Agama (ReligionPicker) */}
        <div style={{ textAlign: 'center', marginBottom: '20px' }}>
          <div className="section-label-kemenag">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
            </svg>
            <span>PILIHAN KLASIFIKASI AGAMA</span>
          </div>
          <h2 style={{ fontSize: '1.45rem', fontWeight: 800, color: '#0f172a', margin: '4px 0 2px' }}>
            Pilih Agama
          </h2>
          <p style={{ fontSize: '0.86rem', color: 'var(--text-subtle)' }}>
            Klik agama yang ingin kamu lihat untuk mengetahui jumlah pemeluk dan rumah ibadahnya.
          </p>
        </div>

        <ReligionPicker
          selectedAgama={selectedAgama}
          onSelect={handleSelectReligion}
          showSubCount={true}
          includeAllOption={true}
        />

        {/* 3. Satu Set Filter Bersama (Wilayah & Tahun) */}
        <div style={{ paddingBottom: '6px' }}>
          <ReligionFilterBar
            selectedWilayah={selectedWilayah}
            onSelectWilayah={handleSelectWilayah}
            selectedYear={selectedYear}
            onSelectYear={handleSelectYear}
            availableYears={availableYears}
            defaultYear={defaultYear}
            allProvinces={allProvinces}
            onReset={handleResetFilter}
          />
        </div>

        {/* 4. Kartu Ringkasan (Pemeluk dan Rumah Ibadah) */}
        <SummaryCards
          agama={selectedAgama}
          wilayah={selectedWilayah}
          tahun={selectedYear}
          religionColor={activeReligion?.color}
        />

        {/* 5. Dua Grafik Tren & Kartu Tren Per Tahun */}
        <TrendCharts
          agama={selectedAgama}
          wilayah={selectedWilayah}
          selectedYear={selectedYear}
          onSelectYear={handleSelectYear}
          religionColor={activeReligion?.color}
        />

        {/* 6. Peta Persebaran */}
        <IndonesiaMap
          year={selectedYear}
          selectedAgama={selectedAgama}
          selectedProvince={selectedWilayah}
          onSelectProvince={(pName) => handleSelectWilayah(pName)}
        />

        {/* 7. Donat Jenis Fasilitas & Bar Chart Komparasi Penduduk */}
        {isAll ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '20px', marginBottom: '32px' }}>
            <JenisRumahIbadahDonut agama="all" year={selectedYear} wilayah={selectedWilayah} />
            <BarChart year={selectedYear} provinsi={selectedWilayah} />
          </div>
        ) : (
          <div style={{ marginBottom: '32px' }}>
            <JenisRumahIbadahDonut agama={selectedAgama} year={selectedYear} wilayah={selectedWilayah} />
          </div>
        )}

        {/* 8. Tabel Data Persebaran 34 Provinsi di Indonesia */}
        <ProvinceTable
          selectedAgama={selectedAgama}
          selectedYear={selectedYear}
          selectedWilayah={selectedWilayah}
          onSelectWilayah={handleSelectWilayah}
          onSelectProvince={handleSelectWilayah}
          allProvinces={allProvinces}
          navigate={navigate}
        />
      </div>
    </div>
  );
};

export default DashboardPage;
