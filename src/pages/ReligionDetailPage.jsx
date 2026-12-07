// File: src/pages/ReligionDetailPage.jsx
// Fungsi: Halaman rincian mendalam untuk satu agama resmi dengan kartu tipologi fasilitas, peta spasial, tren, dan tabel historis.
// Dipakai oleh: App.jsx.
import React, { useState, useMemo, useEffect } from 'react';
import { RELIGIONS } from '../data/religionConfig';
import ReligionPicker from '../components/ReligionPicker';
import ReligionFilterBar from '../components/ReligionFilterBar';
import SummaryCards from '../components/SummaryCards';
import TrendCharts from '../components/TrendCharts';
import IndonesiaMap from '../components/IndonesiaMap';
import JenisRumahIbadahDonut from '../components/JenisRumahIbadahDonut';
import ProvinceTable from '../components/ProvinceTable';
import { useData } from '../context/DataContext';
import {
  getProvincesList,
  getAvailableYears,
  getDefaultYear,
  getYearlyTrend,
  isYearPartial,
  formatNumber,
  exportToCsv
} from '../services/dataService';
import {
  IconDownload,
  getReligionIcon
} from '../components/Icons';
import { getReligionImage } from '../utils/religionImages';

// Menampilkan halaman analitik terperinci untuk satu agama resmi dengan filter wilayah dan tahun data.
// Input props: slug (slug/id agama), initialProvinsi, initialYear, navigate. Output: tampilan halaman Detail Agama.
const ReligionDetailPage = ({
  slug = 'islam',
  initialProvinsi = 'Semua',
  initialYear = null,
  navigate
}) => {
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

  const [currentSlug, setCurrentSlug] = useState(slug);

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

  const [selectedProvinsi, setSelectedProvinsi] = useState(() => {
    const fromUrl = getQueryParam('provinsi');
    return fromUrl || initialProvinsi || 'Semua';
  });

  useEffect(() => {
    setCurrentSlug(slug);
  }, [slug]);

  const activeReligion = useMemo(() => {
    return RELIGIONS.find((r) => r.slug === currentSlug || r.id === currentSlug) || RELIGIONS[0];
  }, [currentSlug]);

  const updateUrlParams = (newSlug, newYear, newProv) => {
    const params = new URLSearchParams();
    if (newYear && newYear !== defaultYear) params.set('tahun', String(newYear));
    if (newProv && newProv !== 'Semua') params.set('provinsi', newProv);
    const qs = params.toString();
    const newHash = `/agama/${newSlug}${qs ? '?' + qs : ''}`;
    window.history.replaceState(null, '', `#${newHash}`);
  };

  const handleSwitchReligion = (newSlug) => {
    if (newSlug === 'all') {
      const targetUrl = `/dashboard?tahun=${selectedYear}${selectedProvinsi !== 'Semua' ? '&provinsi=' + encodeURIComponent(selectedProvinsi) : ''}`;
      if (navigate) navigate(targetUrl);
      else window.location.hash = `#${targetUrl}`;
      return;
    }
    setCurrentSlug(newSlug);
    updateUrlParams(newSlug, selectedYear, selectedProvinsi);
  };

  const handleSelectYear = (yr) => {
    setSelectedYear(yr);
    updateUrlParams(currentSlug, yr, selectedProvinsi);
  };

  const handleSelectWilayah = (prov) => {
    setSelectedProvinsi(prov);
    updateUrlParams(currentSlug, selectedYear, prov);
  };

  const handleResetFilter = () => {
    setSelectedProvinsi('Semua');
    setSelectedYear(defaultYear);
    updateUrlParams(currentSlug, defaultYear, 'Semua');
  };

  // Yearly trend for historical table
  const yearlyTrend = useMemo(() => {
    return getYearlyTrend(activeReligion.id, selectedProvinsi);
  }, [activeReligion.id, selectedProvinsi, dataVersion]);

  const minTrendYear = yearlyTrend.length > 0 ? yearlyTrend[0].tahun : 2021;
  const maxTrendYear = yearlyTrend.length > 0 ? yearlyTrend[yearlyTrend.length - 1].tahun : defaultYear;

  const handleExportCsv = () => {
    const headers = ['Tahun', 'Provinsi', `Pemeluk ${activeReligion.name}`, 'Pertumbuhan YoY (%)', 'Total Fasilitas'];
    const rows = yearlyTrend.map((r) => [
      r.tahun,
      selectedProvinsi,
      r.pemeluk,
      isYearPartial(r.tahun) ? '-' : (r.yoyGrowthPemeluk ? `${r.yoyGrowthPemeluk.toFixed(2)}%` : 'Baseline'),
      r.rumahIbadah
    ]);
    exportToCsv(`rincian-${activeReligion.slug}-${selectedProvinsi}-${selectedYear}`, headers, rows);
  };

  return (
    <div style={{ padding: '28px 0 60px' }}>
      <div className="container">
        {/* 1. Breadcrumbs */}
        <div className="breadcrumb-row">
          <span>Navigasi:</span>
          <a
            href="#/dashboard"
            onClick={(e) => {
              e.preventDefault();
              if (navigate) navigate('/dashboard');
              else window.location.hash = '#/dashboard';
            }}
            style={{ color: '#059669', textDecoration: 'none', fontWeight: 600 }}
          >
            Dashboard Nasional
          </a>
          <span>/</span>
          <span>Klasifikasi Agama</span>
          <span>/</span>
          <span className="breadcrumb-active-tag">
            {activeReligion.name} ({selectedProvinsi})
          </span>
        </div>

        {/* 2. Header Detail Card Profil Agama & Tombol Kembali */}
        <div className="card-kemenag" style={{ padding: '24px 28px', marginBottom: '24px', borderTop: `4px solid ${activeReligion.color}` }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '18px', flexWrap: 'wrap' }}>
              <div
                style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '14px',
                  overflow: 'hidden',
                  flexShrink: 0,
                  border: `1.5px solid ${activeReligion.colorBorder || '#e2e8f0'}`,
                  boxShadow: 'var(--shadow-sm)'
                }}
              >
                {getReligionImage(activeReligion.id) ? (
                  <img
                    src={getReligionImage(activeReligion.id)}
                    alt={activeReligion.name}
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                ) : (
                  getReligionIcon(activeReligion.id, { size: 30, color: activeReligion.color })
                )}
              </div>

              <div>
                <h1 style={{ fontSize: '1.6rem', fontWeight: 800, color: '#0f172a', margin: '0 0 4px 0' }}>
                  Statistik Rumah Ibadah &amp; Pemeluk Agama {activeReligion.name} di Indonesia
                </h1>
                <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', margin: 0, lineHeight: 1.5, maxWidth: '780px' }}>
                  {activeReligion.description}
                </p>
              </div>
            </div>

            <a
              href="#/dashboard"
              onClick={(e) => {
                e.preventDefault();
                if (navigate) navigate('/dashboard');
                else window.location.hash = '#/dashboard';
              }}
              className="btn-filter-reset"
              style={{ fontSize: '0.82rem', padding: '8px 16px', textDecoration: 'none', fontWeight: 700 }}
            >
              <span>&larr; Kembali ke Dashboard Nasional</span>
            </a>
          </div>
        </div>

        {/* 3. Pemilih Agama (Tetap bisa diganti tanpa meninggalkan halaman) */}
        <div style={{ marginBottom: '20px' }}>
          <ReligionPicker
            selectedAgama={activeReligion.id}
            onSelect={handleSwitchReligion}
            showSubCount={true}
            includeAllOption={true}
          />
        </div>

        {/* 4. Satu Set Filter Bersama (Wilayah & Tahun) */}
        <ReligionFilterBar
          selectedWilayah={selectedProvinsi}
          onSelectWilayah={handleSelectWilayah}
          selectedYear={selectedYear}
          onSelectYear={handleSelectYear}
          availableYears={availableYears}
          defaultYear={defaultYear}
          allProvinces={allProvinces}
          onReset={handleResetFilter}
        />

        {/* 5. Kartu Ringkasan (Pemeluk dan Rumah Ibadah) */}
        <SummaryCards
          agama={activeReligion.id}
          wilayah={selectedProvinsi}
          tahun={selectedYear}
          religionColor={activeReligion.color}
        />

        {/* 6. Dua Grafik Tren & Kartu Tren Per Tahun */}
        <TrendCharts
          agama={activeReligion.id}
          wilayah={selectedProvinsi}
          selectedYear={selectedYear}
          onSelectYear={handleSelectYear}
          religionColor={activeReligion.color}
        />

        {/* 7. Peta Persebaran */}
        <IndonesiaMap
          year={selectedYear}
          selectedAgama={activeReligion.id}
          selectedProvince={selectedProvinsi}
          onSelectProvince={(pName) => handleSelectWilayah(pName)}
        />

        {/* 8. Donat Jenis Fasilitas Agama */}
        <div style={{ marginBottom: '32px' }}>
          <JenisRumahIbadahDonut
            agama={activeReligion.id}
            year={selectedYear}
            wilayah={selectedProvinsi}
          />
        </div>

        {/* 9. Tabel Data Persebaran 34 Provinsi di Indonesia */}
        <ProvinceTable
          selectedAgama={activeReligion.id}
          selectedYear={selectedYear}
          selectedWilayah={selectedProvinsi}
          onSelectWilayah={handleSelectWilayah}
          onSelectProvince={handleSelectWilayah}
          allProvinces={allProvinces}
          navigate={navigate}
        />

        {/* 10. Tabel Rincian Perkembangan Data [Agama] (Deret Waktu Historis dengan Ekspor CSV) */}
        <div className="card-kemenag" style={{ padding: '26px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <path d="M3 9h18" />
                  <path d="M3 15h18" />
                  <path d="M9 3v18" />
                </svg>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                  Rincian Perkembangan Data {activeReligion.name} ({minTrendYear}&ndash;{maxTrendYear})
                </h3>
              </div>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-subtle)', marginTop: '3px' }}>
                Tabel data tahunan wilayah {selectedProvinsi}
              </p>
            </div>

            <button
              onClick={handleExportCsv}
              type="button"
              className="btn-filter-reset"
              style={{ fontSize: '0.82rem', padding: '8px 16px' }}
            >
              <IconDownload size={15} color="#475569" />
              <span>Ekspor CSV</span>
            </button>
          </div>

          <div style={{ width: '100%', overflowX: 'auto' }}>
            <table className="table-kemenag">
              <thead>
                <tr>
                  <th>TAHUN</th>
                  <th>WILAYAH</th>
                  <th>JUMLAH PEMELUK (JIWA)</th>
                  <th>PERTUMBUHAN YOY (%)</th>
                  <th style={{ textAlign: 'right' }}>TOTAL FASILITAS IBADAH</th>
                </tr>
              </thead>
              <tbody>
                {yearlyTrend.map((row) => {
                  const isPart = isYearPartial(row.tahun);
                  const isLatestComplete = row.tahun === defaultYear;
                  return (
                    <tr key={row.tahun} style={isPart ? { background: '#fffdf5' } : undefined}>
                      <td style={{ fontWeight: 800 }}>
                        <span>{row.tahun}</span>
                        {isLatestComplete && (
                          <span className="badge-terbaru-pill" style={{ marginLeft: '6px' }}>Terbaru</span>
                        )}
                        {isPart && (
                          <span
                            style={{
                              marginLeft: '6px',
                              fontSize: '0.68rem',
                              padding: '2px 7px',
                              borderRadius: '9999px',
                              background: '#fef3c7',
                              color: '#b45309',
                              border: '1px solid #fde68a',
                              fontWeight: 700
                            }}
                          >
                            Belum lengkap
                          </span>
                        )}
                      </td>
                      <td style={{ fontWeight: 600 }}>{selectedProvinsi}</td>
                      <td style={{ fontWeight: 800, color: '#0f172a' }}>{formatNumber(row.pemeluk)}</td>
                      <td style={{ color: isPart ? '#64748b' : (row.yoyGrowthPemeluk > 0 ? '#059669' : (row.yoyGrowthPemeluk < 0 ? '#dc2626' : '#94a3b8')), fontWeight: 700 }}>
                        {isPart ? '-' : (row.yoyGrowthPemeluk ? `${row.yoyGrowthPemeluk > 0 ? '+' : ''}${row.yoyGrowthPemeluk.toFixed(2)}%` : 'Baseline')}
                      </td>
                      <td style={{ fontWeight: 800, textAlign: 'right', color: activeReligion.color }}>
                        {formatNumber(row.rumahIbadah)} Unit
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReligionDetailPage;
