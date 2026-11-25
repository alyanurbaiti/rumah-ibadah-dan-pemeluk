// File: src/pages/PredictionPage.jsx
// Fungsi: Halaman proyeksi dan peramalan data masa depan (2026-2030) menggunakan metode Ordinary Least Squares (OLS) linear regression.
// Dipakai oleh: App.jsx.
import React, { useState, useMemo } from 'react';
import ReligionPicker from '../components/ReligionPicker';
import StatCard from '../components/StatCard';
import YearlyTrendBarChart from '../components/YearlyTrendBarChart';
import {
  IconTrendingUp,
  IconCalendar,
  IconBarChart,
  IconFilter,
  IconRotateCcw,
  IconInfo,
  IconUsers,
  IconLandmark
} from '../components/Icons';
import { useData } from '../context/DataContext';
import {
  getForecastSeries,
  getProvincesList,
  formatNumber,
  formatPercent,
  formatCompact,
  getIsDataLoaded
} from '../services/dataService';
import { RELIGIONS, WILAYAH_LIST } from '../data/religionConfig';

// Menampilkan halaman proyeksi tren masa depan (2026-2030) dengan switcher metrik, cakupan horizon tahun, dan kartu statistik prediksi.
// Input props: navigate. Output: tampilan halaman Prediksi Masa Depan.
const PredictionPage = ({ navigate }) => {
  const { dataVersion } = useData();

  // Filter States
  const [selectedAgama, setSelectedAgama] = useState('all'); // 'all' | religion id
  const [selectedWilayah, setSelectedWilayah] = useState('Semua'); // 'Semua' | wilayah group | province name
  const [metric, setMetric] = useState('pemeluk'); // 'pemeluk' | 'rumahIbadah'
  const [horizonYears, setHorizonYears] = useState(3); // 1 | 2 | 3 years (2026, 2027, 2028)

  // Target years based on horizon
  const targetYears = useMemo(() => {
    if (horizonYears === 1) return [2026];
    if (horizonYears === 2) return [2026, 2027];
    return [2026, 2027, 2028];
  }, [horizonYears]);

  // Province list for dropdown
  const provincesList = useMemo(() => {
    return getProvincesList();
  }, [dataVersion]);

  // Religion configuration
  const currentReligionConfig = useMemo(() => {
    if (selectedAgama === 'all') {
      return {
        id: 'all',
        name: 'Semua Agama',
        shortName: 'Nasional',
        rumahIbadahName: 'Rumah Ibadah',
        color: '#059669',
        colorLight: '#ecfdf5'
      };
    }
    return (
      RELIGIONS.find((r) => r.id === selectedAgama) || {
        id: selectedAgama,
        name: 'Agama',
        shortName: 'Agama',
        rumahIbadahName: 'Rumah Ibadah',
        color: '#059669',
        colorLight: '#ecfdf5'
      }
    );
  }, [selectedAgama]);

  // Forecast data using service
  const forecastData = useMemo(() => {
    try {
      return getForecastSeries({
        agamaId: selectedAgama,
        wilayah: selectedWilayah,
        metric,
        targetYears
      });
    } catch (err) {
      console.error('getForecastSeries error:', err);
      return null;
    }
  }, [selectedAgama, selectedWilayah, metric, targetYears, dataVersion]);

  // Reset filter helper
  const handleResetFilters = () => {
    setSelectedAgama('all');
    setSelectedWilayah('Semua');
    setMetric('pemeluk');
    setHorizonYears(3);
  };

  const isDataReady = getIsDataLoaded() || (forecastData && forecastData.fullSeries.length > 0);

  if (!isDataReady) {
    return (
      <div className="container" style={{ padding: '60px 0', textAlign: 'center' }}>
        <div style={{
          width: '40px',
          height: '40px',
          border: '4px solid #e2e8f0',
          borderTopColor: '#059669',
          borderRadius: '50%',
          animation: 'spin 0.8s linear infinite',
          margin: '0 auto 16px'
        }} />
        <p style={{ color: '#64748b', fontSize: '0.95rem', fontWeight: 600 }}>
          Memuat data deret historis dan memproses proyeksi...
        </p>
      </div>
    );
  }

  const { fullSeries = [], stats = {} } = forecastData || {};
  const lastTargetYear = targetYears[targetYears.length - 1];
  const unitLabel = metric === 'pemeluk' ? 'Jiwa' : `Unit ${currentReligionConfig.rumahIbadahName}`;

  return (
    <div className="dashboard-page-container container" style={{ paddingBottom: '70px' }}>
      {/* 1. Header Section */}
      <section className="section-header-kemenag" style={{ marginTop: '24px', marginBottom: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={{
              width: '44px',
              height: '44px',
              borderRadius: '12px',
              background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(5, 150, 105, 0.25)',
              flexShrink: 0
            }}>
              <IconTrendingUp size={24} color="#ffffff" />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h1 style={{
                  fontSize: '1.65rem',
                  fontWeight: 800,
                  color: 'var(--kemenag-dark, #073b2a)',
                  letterSpacing: '-0.02em',
                  margin: 0
                }}>
                  Prediksi Jumlah Pemeluk & Rumah Ibadah
                </h1>
                <span style={{
                  background: '#fef3c7',
                  color: '#92400e',
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  padding: '3px 9px',
                  borderRadius: '9999px',
                  border: '1px solid #fde68a'
                }}>
                  Regresi Linear (2026–2028)
                </span>
              </div>
            </div>
          </div>

          {/* Quick Indicator Badge */}
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            padding: '6px 14px',
            borderRadius: '10px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
            fontSize: '0.8rem',
            color: '#334155'
          }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10b981' }} />
            <span>Wilayah: <strong>{selectedWilayah === 'Semua' ? 'Nasional' : selectedWilayah}</strong></span>
            <span style={{ color: '#cbd5e1' }}>&bull;</span>
            <span>Horizon: <strong>+{horizonYears} Tahun</strong></span>
          </div>
        </div>
      </section>

      {/* 2. Filter Controls Section */}
      <section style={{ marginBottom: '24px' }}>
        {/* Religion Picker */}
        <div style={{ marginBottom: '16px' }}>
          <ReligionPicker
            selectedAgama={selectedAgama}
            onSelect={(id) => setSelectedAgama(id)}
            includeAllOption={true}
          />
        </div>

        {/* Detailed Controls Toolbar */}
        <div className="card-kemenag" style={{ padding: '16px 20px', borderRadius: '12px' }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '16px'
          }}>
            {/* Filter Wilayah */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#475569', fontSize: '0.84rem', fontWeight: 700 }}>
                <IconFilter size={15} color="#059669" />
                <span>Provinsi:</span>
              </div>
              <select
                value={selectedWilayah}
                onChange={(e) => setSelectedWilayah(e.target.value)}
                style={{
                  padding: '7px 12px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  color: '#0f172a',
                  cursor: 'pointer',
                  minWidth: '220px',
                  outline: 'none'
                }}
              >
                <option value="Semua">Semua Provinsi (Nasional)</option>
                <optgroup label="Gugus Wilayah">
                  {WILAYAH_LIST.map((w) => (
                    <option key={w} value={w}>Gugus {w}</option>
                  ))}
                </optgroup>
                <optgroup label="Provinsi (34 Provinsi)">
                  {provincesList.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </optgroup>
              </select>
            </div>

            {/* Metrik Toggle */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.84rem', fontWeight: 700, color: '#475569' }}>
                Tampilkan Berdasarkan:
              </span>
              <div style={{
                display: 'inline-flex',
                background: '#f1f5f9',
                padding: '3px',
                borderRadius: '8px',
                border: '1px solid #e2e8f0'
              }}>
                <button
                  type="button"
                  onClick={() => setMetric('pemeluk')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '6px 14px',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    border: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    background: metric === 'pemeluk' ? currentReligionConfig.color : 'transparent',
                    color: metric === 'pemeluk' ? '#ffffff' : '#64748b',
                    transition: 'all 150ms ease'
                  }}
                >
                  <IconUsers size={14} />
                  <span>Pemeluk (Jiwa)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMetric('rumahIbadah')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '6px 14px',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    border: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    background: metric === 'rumahIbadah' ? currentReligionConfig.color : 'transparent',
                    color: metric === 'rumahIbadah' ? '#ffffff' : '#64748b',
                    transition: 'all 150ms ease'
                  }}
                >
                  <IconLandmark size={14} />
                  <span>Rumah Ibadah (Unit)</span>
                </button>
              </div>
            </div>

            {/* Horizon Proyeksi Picker */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.84rem', fontWeight: 700, color: '#475569' }}>
                Periode:
              </span>
              <div style={{
                display: 'inline-flex',
                background: '#f1f5f9',
                padding: '3px',
                borderRadius: '8px',
                border: '1px solid #e2e8f0'
              }}>
                {[1, 2, 3].map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setHorizonYears(yr)}
                    style={{
                      padding: '5px 12px',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      border: 'none',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      background: horizonYears === yr ? '#0f172a' : 'transparent',
                      color: horizonYears === yr ? '#ffffff' : '#64748b',
                      transition: 'all 150ms ease'
                    }}
                  >
                    {yr} Tahun ({2025 + yr})
                  </button>
                ))}
              </div>

              {/* Reset Button */}
              <button
                type="button"
                onClick={handleResetFilters}
                title="Kembalikan semua filter ke awal"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: '#ffffff',
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                  padding: '6px 12px',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  color: '#64748b',
                  cursor: 'pointer',
                  marginLeft: '4px'
                }}
              >
                <IconRotateCcw size={13} />
                <span>Reset</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Main Chart Section */}
      <section style={{ marginBottom: '24px' }}>
        <div className="card-kemenag" style={{ padding: '24px' }}>
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
            gap: '12px',
            marginBottom: '18px'
          }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h3 style={{ fontSize: '1.18rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                  Tren Historis (2021–2025) & Proyeksi ({targetYears[0]}–{lastTargetYear})
                </h3>
              </div>
              <p style={{ fontSize: '0.82rem', color: '#64748b', margin: '4px 0 0 0' }}>
                Agama: <strong>{currentReligionConfig.name}</strong> &bull; Wilayah: <strong>{selectedWilayah === 'Semua' ? 'Nasional' : selectedWilayah}</strong> &bull; Metrik: <strong>{metric === 'pemeluk' ? 'Pemeluk Agama' : 'Fasilitas Rumah Ibadah'}</strong>
              </p>
            </div>

            {/* Catatan Proyeksi Kemenag */}
            <div style={{
              background: '#f8fafc',
              border: '1px dashed #cbd5e1',
              borderRadius: '8px',
              padding: '6px 12px',
              fontSize: '0.76rem',
              color: '#475569',
              maxWidth: '380px'
            }}>
              💡 <em>Proyeksi dihitung dari tren 2021-2025 dengan regresi linear sederhana, bukan data resmi.</em>
            </div>
          </div>

          {/* Interactive Bar Chart */}
          <YearlyTrendBarChart
            data={fullSeries}
            selectedYear={lastTargetYear}
            religionColor={currentReligionConfig.color}
            religionColorLight={currentReligionConfig.colorLight}
            religionName={currentReligionConfig.name}
            rumahIbadahName={currentReligionConfig.rumahIbadahName}
            selectedProvinsi={selectedWilayah === 'Semua' ? 'Nasional' : selectedWilayah}
            controlledMetric={metric}
            onMetricChange={(m) => setMetric(m)}
            showMetricSwitcher={false}
            showPredictionLegend={true}
          />
        </div>
      </section>

      {/* 4. Stat Summary Cards */}
      <section style={{ marginBottom: '28px' }}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: '16px'
        }}>
          {/* Card 1: Nilai Tahun Terakhir Proyeksi */}
          <StatCard
            title={`Proyeksi Akhir Tahun ${lastTargetYear}`}
            value={formatNumber(stats.lastPredictionValue)}
            subvalue={`${formatCompact(stats.lastPredictionValue)} ${unitLabel}`}
            growth={fullSeries.find((d) => d.tahun === lastTargetYear)?.growthPercent ?? 0}
            growthLabel={`vs tahun ${lastTargetYear - 1}`}
            icon={<IconCalendar size={22} />}
            accentColor={currentReligionConfig.color}
            badgeText={`Horizon ${horizonYears} Thn`}
          />

          {/* Card 2: Selisih Terhadap 2025 (Baseline) */}
          <StatCard
            title="Pertumbuhan Kumulatif vs 2025"
            value={`${stats.diffFrom2025 >= 0 ? '+' : ''}${formatNumber(stats.diffFrom2025)}`}
            subvalue={`${stats.percentFrom2025 >= 0 ? '+' : ''}${stats.percentFrom2025.toFixed(2)}% dari baseline 2025`}
            growth={stats.percentFrom2025}
            growthLabel={`total pertumbuhan ${horizonYears} tahun`}
            icon={<IconTrendingUp size={22} />}
            accentColor={stats.diffFrom2025 >= 0 ? '#059669' : '#dc2626'}
            badgeText="Baseline 2025"
          />

          {/* Card 3: Rata-rata Pertumbuhan Tahunan */}
          <StatCard
            title="Laju Tren Rata-rata Tahunan"
            value={`${stats.averageAnnualChange >= 0 ? '+' : ''}${formatNumber(stats.averageAnnualChange)} / thn`}
            subvalue={`${stats.averageGrowthRate.toFixed(2)}% YoY per tahun`}
            growth={stats.averageGrowthRate}
            growthLabel="slope Ordinary Least Squares (OLS)"
            icon={<IconBarChart size={22} />}
            accentColor="#2563eb"
            badgeText="Tren 2021–2025"
          />
        </div>
      </section>

      {/* 5. Detailed Data Table */}
      <section style={{ marginBottom: '28px' }}>
        <div className="card-kemenag" style={{ padding: '24px', overflowX: 'auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <h4 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                Tabel Rincian Deret Historis & Proyeksi
              </h4>
              <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '2px 0 0 0' }}>
                Perbandingan angka realisasi resmi (2021–2025) dan hasil model regresi ({targetYears[0]}–{lastTargetYear}).
              </p>
            </div>
            <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
              Satuan: <strong>{unitLabel}</strong>
            </span>
          </div>

          <table style={{
            width: '100%',
            borderCollapse: 'collapse',
            textAlign: 'left',
            fontSize: '0.85rem'
          }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e2e8f0', color: '#475569' }}>
                <th style={{ padding: '12px 14px', fontWeight: 700 }}>Tahun</th>
                <th style={{ padding: '12px 14px', fontWeight: 700 }}>Status Data</th>
                <th style={{ padding: '12px 14px', fontWeight: 700, textAlign: 'right' }}>Jumlah ({metric === 'pemeluk' ? 'Jiwa' : 'Unit'})</th>
                <th style={{ padding: '12px 14px', fontWeight: 700, textAlign: 'right' }}>Perubahan Tahunan (YoY)</th>
                <th style={{ padding: '12px 14px', fontWeight: 700, textAlign: 'right' }}>Selisih vs Thn Sebelumnya</th>
                <th style={{ padding: '12px 14px', fontWeight: 700, textAlign: 'right' }}>Selisih vs Baseline 2025</th>
              </tr>
            </thead>
            <tbody>
              {fullSeries.map((row) => {
                const isPred = row.isPrediction;
                const isBaseline = row.tahun === 2025;

                return (
                  <tr
                    key={row.tahun}
                    style={{
                      borderBottom: '1px solid #f1f5f9',
                      background: isBaseline ? '#f0fdf4' : (isPred ? '#fffbeb' : '#ffffff'),
                      transition: 'background 120ms ease'
                    }}
                  >
                    {/* Tahun */}
                    <td style={{ padding: '12px 14px', fontWeight: 800, color: '#0f172a' }}>
                      {row.tahun}
                    </td>

                    {/* Status Data */}
                    <td style={{ padding: '12px 14px' }}>
                      {isPred ? (
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          background: '#fef3c7',
                          color: '#92400e',
                          padding: '3px 9px',
                          borderRadius: '6px',
                          fontSize: '0.74rem',
                          fontWeight: 800,
                          border: '1px dashed #f59e0b'
                        }}>
                          <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#d97706' }} />
                          Proyeksi
                        </span>
                      ) : (
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          background: isBaseline ? '#dcfce7' : '#ecfdf5',
                          color: '#065f46',
                          padding: '3px 9px',
                          borderRadius: '6px',
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          border: '1px solid #a7f3d0'
                        }}>
                          <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#059669' }} />
                          {isBaseline ? 'Data Resmi (Baseline)' : 'Data Resmi'}
                        </span>
                      )}
                    </td>

                    {/* Jumlah Nilai */}
                    <td style={{ padding: '12px 14px', textAlign: 'right', fontWeight: 800, color: '#0f172a' }}>
                      {formatNumber(row.nilai)}
                    </td>

                    {/* Perubahan Tahunan (%) */}
                    <td style={{ padding: '12px 14px', textAlign: 'right' }}>
                      {row.tahun === 2021 ? (
                        <span style={{ color: '#94a3b8', fontStyle: 'italic', fontSize: '0.78rem' }}>Titik Awal (0%)</span>
                      ) : (
                        <span style={{
                          fontWeight: 700,
                          color: row.growthPercent >= 0 ? '#059669' : '#dc2626'
                        }}>
                          {formatPercent(row.growthPercent)}
                        </span>
                      )}
                    </td>

                    {/* Selisih Tahunan */}
                    <td style={{ padding: '12px 14px', textAlign: 'right', color: '#475569', fontWeight: 600 }}>
                      {row.tahun === 2021 ? (
                        <span style={{ color: '#94a3b8' }}>-</span>
                      ) : (
                        <span>{row.change >= 0 ? `+${formatNumber(row.change)}` : formatNumber(row.change)}</span>
                      )}
                    </td>

                    {/* Selisih vs Baseline 2025 */}
                    <td style={{ padding: '12px 14px', textAlign: 'right', fontWeight: 700 }}>
                      {isPred ? (
                        <span style={{ color: row.diffFromBase2025 >= 0 ? '#b45309' : '#dc2626' }}>
                          {row.diffFromBase2025 >= 0 ? `+${formatNumber(row.diffFromBase2025)}` : formatNumber(row.diffFromBase2025)}
                          <span style={{ fontSize: '0.74rem', marginLeft: '4px', fontWeight: 600 }}>
                            ({row.percentFromBase2025 >= 0 ? '+' : ''}{row.percentFromBase2025.toFixed(2)}%)
                          </span>
                        </span>
                      ) : (
                        <span style={{ color: '#94a3b8', fontSize: '0.78rem' }}>
                          {isBaseline ? 'Titik Acuan' : 'Historis'}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 6. Catatan Metodologi & Batasan */}
      <section>
        <div style={{
          background: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderLeft: '5px solid #059669',
          borderRadius: '10px',
          padding: '20px 24px',
          boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
            <IconInfo size={18} color="#059669" />
            <h4 style={{ fontSize: '0.98rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
              Catatan Metodologi & Keterbatasan Proyeksi
            </h4>
          </div>
          <div style={{ fontSize: '0.85rem', color: '#475569', lineHeight: 1.65 }}>
            <p style={{ margin: '0 0 6px 0' }}>
              1. <strong>Metode Matematis:</strong> Proyeksi dihitung menggunakan metode <em>Regresi Linear Sederhana</em> (Ordinary Least Squares) yang didasarkan pada 5 titik data historis resmi Kementerian Agama dari tahun 2021 hingga 2025.
            </p>
            <p style={{ margin: '0 0 6px 0' }}>
              2. <strong>Asumsi Tren Konstan:</strong> Model memproyeksikan laju pertumbuhan rata-rata masa lampau ke depan dengan asumsi bahwa tren kenaikan atau penurunan berlanjut secara linear tanpa gangguan dinamika makro.
            </p>
            <p style={{ margin: '0 0 6px 0' }}>
              3. <strong>Bukan Data Resmi:</strong> Seluruh angka bertanda <span style={{ color: '#b45309', fontWeight: 700 }}>Proyeksi</span> merupakan estimasi matematis untuk keperluan studi, simulasi tren, dan pemetaan akademis semata. Angka ini <strong>bukan merupakan data sensus resmi Kementerian Agama ataupun ketetapan kebijakan pemerintah yang mengikat</strong>.
            </p>
            <p style={{ margin: 0 }}>
              4. <strong>Faktor Eksternal:</strong> Realisasi data di masa mendatang dapat mengalami deviasi akibat dinamika demografi, migrasi penduduk antar-daerah, pemekaran wilayah administratif, serta kebijakan pembangunan sarana ibadah baru.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};

export default PredictionPage;
