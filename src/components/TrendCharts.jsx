// File: src/components/TrendCharts.jsx
// Fungsi: Pembungkus dua grafik tren berdampingan (pertumbuhan penduduk dan fasilitas ibadah) beserta kartu ringkasan tahunan.
// Dipakai oleh: DashboardPage.jsx, ReligionDetailPage.jsx.
import React, { useMemo } from 'react';
import LineChart from './LineChart';
import { RELIGIONS } from '../data/religionConfig';
import { useData } from '../context/DataContext';
import {
  getYearlyTrend,
  isYearPartial,
  getYearProvinceCount,
  formatNumber,
  formatCompact
} from '../services/dataService';

// Menampilkan dua grafik tren LineChart berdampingan (Pemeluk dan Rumah Ibadah) dengan sinkronisasi tahun.
// Input props: agama, wilayah, selectedYear, onSelectYear, religionColor. Output: kontainer grid grafik tren.
const TrendCharts = ({
  agama = 'all',
  wilayah = 'Semua',
  selectedYear = 2025,
  onSelectYear,
  religionColor = null
}) => {
  const { dataVersion } = useData();

  const isAll = !agama || agama === 'all';

  const activeReligion = useMemo(() => {
    if (isAll) return null;
    return RELIGIONS.find((r) => r.id === agama || r.slug === agama) || {
      id: agama,
      name: agama.charAt(0).toUpperCase() + agama.slice(1),
      color: '#059669',
      colorLight: '#ecfdf5',
      rumahIbadahName: 'Rumah Ibadah'
    };
  }, [agama, isAll]);

  const yearlyTrendData = useMemo(() => {
    return getYearlyTrend(isAll ? 'all' : activeReligion.id, wilayah);
  }, [isAll, activeReligion, wilayah, dataVersion]);

  const minYear = yearlyTrendData[0]?.tahun || 2021;
  const maxYear = yearlyTrendData[yearlyTrendData.length - 1]?.tahun || 2025;

  const pendudukPoints = useMemo(() => {
    return yearlyTrendData.map((d) => ({
      year: d.tahun,
      val: d.pemeluk,
      isPartial: d.isPartial || isYearPartial(d.tahun),
      provinceCount: d.provinceCount || (isYearPartial(d.tahun) ? getYearProvinceCount(d.tahun) : 34),
      yoy: d.yoyGrowthPemeluk
    }));
  }, [yearlyTrendData]);

  const rumahIbadahPoints = useMemo(() => {
    return yearlyTrendData.map((d) => ({
      year: d.tahun,
      val: d.rumahIbadah,
      isPartial: d.isPartial || isYearPartial(d.tahun),
      provinceCount: d.provinceCount || (isYearPartial(d.tahun) ? getYearProvinceCount(d.tahun) : 34),
      yoy: d.yoyGrowthRumahIbadah
    }));
  }, [yearlyTrendData]);

  const primaryColor = religionColor || (activeReligion ? activeReligion.color : '#059669');

  const isNational = !wilayah || wilayah === 'Semua';

  const chart1Title = isAll
    ? (isNational ? `Pertumbuhan Penduduk Indonesia ${minYear}–${maxYear}` : `Pertumbuhan Penduduk ${wilayah} ${minYear}–${maxYear}`)
    : `Tren Penduduk Pemeluk ${activeReligion.name} ${minYear}–${maxYear}`;

  const chart1Sublabel = isAll
    ? (isNational ? 'Jumlah Penduduk Nasional (Jiwa)' : `Jumlah Penduduk ${wilayah} (Jiwa)`)
    : `Jumlah Pemeluk ${activeReligion.name} (${wilayah})`;

  const chart2Title = isAll
    ? (isNational ? `Pertumbuhan Fasilitas Rumah Ibadah ${minYear}–${maxYear}` : `Pertumbuhan Fasilitas Rumah Ibadah ${wilayah} ${minYear}–${maxYear}`)
    : `Tren Fasilitas ${activeReligion.rumahIbadahName} ${minYear}–${maxYear}`;

  const chart2Sublabel = isAll
    ? (isNational ? 'Jumlah Fasilitas Rumah Ibadah Resmi' : `Jumlah Fasilitas Rumah Ibadah (${wilayah})`)
    : `Jumlah Fasilitas ${activeReligion.rumahIbadahName} (${wilayah})`;

  return (
    <div style={{ marginBottom: '28px' }}>
      {/* 1. Dua Grafik Area Garis Bersisian */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))',
          gap: '20px',
          marginBottom: '14px'
        }}
      >
        <LineChart
          title={chart1Title}
          metric="pemeluk"
          sublabel={chart1Sublabel}
          dataPoints={pendudukPoints}
          lineColor={primaryColor}
          areaColor={primaryColor}
        />

        <LineChart
          title={chart2Title}
          metric="rumahIbadah"
          sublabel={chart2Sublabel}
          dataPoints={rumahIbadahPoints}
          lineColor="#2563eb"
          areaColor="#3b82f6"
        />
      </div>

      {/* 2. Kartu Mini Tren Per Tahun */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(88px, 1fr))',
          gap: '8px'
        }}
      >
        {yearlyTrendData.map((c) => {
          const isSelected = c.tahun === selectedYear;
          const isPart = isYearPartial(c.tahun);
          const provCount = isPart ? getYearProvinceCount(c.tahun) : 34;
          return (
            <div
              key={c.tahun}
              title={isPart ? `Data belum lengkap (${provCount} dari 34 provinsi)` : undefined}
              onClick={() => onSelectYear && onSelectYear(c.tahun)}
              style={{
                background: isSelected ? (activeReligion ? activeReligion.colorLight : '#ecfdf5') : (isPart ? '#fffbeb' : '#ffffff'),
                border: isPart
                  ? `1.5px dashed ${isSelected ? primaryColor : '#f59e0b'}`
                  : `1.5px solid ${isSelected ? primaryColor : '#e2e8f0'}`,
                borderRadius: '10px',
                padding: '10px 6px',
                textAlign: 'center',
                cursor: 'pointer',
                transition: 'all 150ms ease',
                boxShadow: isSelected ? '0 2px 6px rgba(0,0,0,0.08)' : 'none',
                opacity: isPart && !isSelected ? 0.88 : 1
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '4px',
                  fontSize: '0.72rem',
                  color: isPart ? '#b45309' : '#64748b',
                  fontWeight: 800
                }}
              >
                <span>{c.tahun}</span>
                {isPart && (
                  <span
                    style={{
                      fontSize: '0.58rem',
                      background: '#fef3c7',
                      color: '#b45309',
                      padding: '1px 4px',
                      borderRadius: '4px',
                      fontWeight: 800
                    }}
                  >
                    Parsial
                  </span>
                )}
              </div>
              <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0f172a', margin: '2px 0' }}>
                {formatCompact(c.pemeluk)}
              </div>
              <div style={{ fontSize: '0.7rem', color: '#64748b' }}>
                {formatNumber(c.rumahIbadah)} Unit
              </div>
              <div
                style={{
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  color: isPart ? '#b45309' : (c.yoyGrowthPemeluk > 0 ? '#059669' : (c.yoyGrowthPemeluk < 0 ? '#dc2626' : '#94a3b8')),
                  marginTop: '3px'
                }}
              >
                {isPart ? 'Belum lengkap (-)' : (c.yoyGrowthPemeluk ? `${c.yoyGrowthPemeluk > 0 ? '+' : ''}${c.yoyGrowthPemeluk.toFixed(1)}%` : 'Baseline')}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default TrendCharts;
