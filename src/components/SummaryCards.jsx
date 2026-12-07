// File: src/components/SummaryCards.jsx
// Fungsi: Dua kartu ringkasan utama (Total Penduduk & Total Fasilitas Rumah Ibadah) dengan penanganan tahun parsial.
// Dipakai oleh: DashboardPage.jsx, ReligionDetailPage.jsx.
import React, { useMemo } from 'react';
import { RELIGIONS } from '../data/religionConfig';
import { useData } from '../context/DataContext';
import {
  getNationalSummary,
  getReligionSummary,
  isYearPartial,
  formatNumber,
  formatPercent
} from '../services/dataService';
import { IconUsers, IconLandmark, IconTrendingUp } from './Icons';

// Menampilkan sepasang kartu KPI metrik penduduk dan rumah ibadah lengkap dengan tren pertumbuhan tahunan.
// Input props: agama (string/ID agama), wilayah (nama provinsi), tahun (number), religionColor. Output: grid kartu ringkasan KPI.
const SummaryCards = ({
  agama = 'all',
  wilayah = 'Semua',
  tahun = 2025,
  religionColor = null
}) => {
  const { dataVersion } = useData();

  const isAll = !agama || agama === 'all';
  const isPartial = isYearPartial(tahun);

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

  const stats = useMemo(() => {
    if (isAll) {
      const national = getNationalSummary(tahun, wilayah);
      return {
        card1Title: 'TOTAL PENDUDUK TERDATA',
        card2Title: 'TOTAL RUMAH IBADAH RESMI',
        pemeluk: national.totalPemeluk,
        rumahIbadah: national.totalRumahIbadah,
        yoyPemeluk: national.yoyPemelukGrowth,
        growthRumah: national.fiveYearRumahIbadahGrowth,
        color: religionColor || '#059669',
        colorLight: '#ecfdf5',
        color2: '#2563eb',
        colorLight2: '#eff6ff'
      };
    }

    const summary = getReligionSummary(activeReligion.id, tahun, wilayah);
    return {
      card1Title: `PEMELUK ${activeReligion.name.toUpperCase()} TERDATA`,
      card2Title: `TOTAL ${activeReligion.rumahIbadahName.toUpperCase()} RESMI`,
      pemeluk: summary.pemeluk,
      rumahIbadah: summary.rumahIbadah,
      yoyPemeluk: summary.yoyPemeluk,
      growthRumah: summary.fiveYearRumahIbadah,
      color: religionColor || activeReligion.color || '#059669',
      colorLight: activeReligion.colorLight || '#ecfdf5',
      color2: religionColor || activeReligion.color || '#059669',
      colorLight2: activeReligion.colorLight || '#ecfdf5'
    };
  }, [isAll, activeReligion, tahun, wilayah, religionColor, dataVersion]);

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
        gap: '20px',
        marginBottom: '28px'
      }}
    >
      {/* Kartu 1: Pemeluk / Penduduk */}
      <div className="card-kpi-box" style={{ borderLeft: `5px solid ${stats.color}` }}>
        <div className="kpi-top-row">
          <span className="kpi-title-text">{stats.card1Title}</span>
          <div className="kpi-icon-pill" style={{ background: stats.colorLight, color: stats.color }}>
            <IconUsers size={20} />
          </div>
        </div>
        <div className="kpi-number-main" style={{ marginBottom: '2px' }}>
          {formatNumber(stats.pemeluk)}
        </div>
        <div style={{ fontSize: '0.78rem', color: '#64748b', marginBottom: '14px' }}>
          Jiwa Terdata ({wilayah})
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem' }}>
          <span
            style={{
              color: isPartial ? '#b45309' : (stats.yoyPemeluk >= 0 ? '#059669' : '#dc2626'),
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            {isPartial ? (
              <span>⚠️ Data belum lengkap (-)</span>
            ) : (
              <>
                <IconTrendingUp size={14} />
                <span>{stats.yoyPemeluk >= 0 ? `+${stats.yoyPemeluk.toFixed(2)}%` : `${stats.yoyPemeluk.toFixed(2)}%`} YoY</span>
              </>
            )}
          </span>
          <span style={{ color: '#94a3b8' }}>Kemenag RI</span>
        </div>
      </div>

      {/* Kartu 2: Fasilitas Rumah Ibadah */}
      <div className="card-kpi-box" style={{ borderLeft: `5px solid ${stats.color2}` }}>
        <div className="kpi-top-row">
          <span className="kpi-title-text">{stats.card2Title}</span>
          <div className="kpi-icon-pill" style={{ background: stats.colorLight2, color: stats.color2 }}>
            <IconLandmark size={20} />
          </div>
        </div>
        <div className="kpi-number-main" style={{ marginBottom: '2px' }}>
          {formatNumber(stats.rumahIbadah)} Unit
        </div>
        <div style={{ fontSize: '0.78rem', color: '#64748b', marginBottom: '14px' }}>
          Fasilitas Terdaftar ({wilayah})
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem' }}>
          <span
            style={{
              color: isPartial ? '#b45309' : (stats.growthRumah >= 0 ? '#059669' : '#dc2626'),
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            {isPartial ? (
              <span>⚠️ Data belum lengkap (-)</span>
            ) : (
              <>
                <IconTrendingUp size={14} />
                <span>{stats.growthRumah >= 0 ? `+${stats.growthRumah.toFixed(2)}%` : `${stats.growthRumah.toFixed(2)}%`} Penambahan 5 Thn</span>
              </>
            )}
          </span>
          <span style={{ color: '#94a3b8' }}>Kemenag RI</span>
        </div>
      </div>
    </div>
  );
};

export default SummaryCards;
