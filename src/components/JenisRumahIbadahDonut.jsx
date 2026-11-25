// src/components/JenisRumahIbadahDonut.jsx
import React, { useMemo } from 'react';
import {
  formatNumber,
  getNationalSummary,
  getReligionSummary,
  isYearPartial,
  getYearProvinceCount
} from '../services/dataService';
import { useData } from '../context/DataContext';
import DonutChart from './DonutChart';
import { RELIGIONS } from '../data/religionConfig';

const TIPOLOGI_PALETTE = [
  '#059669',
  '#2563eb',
  '#7c3aed',
  '#ea580c',
  '#0d9488',
  '#dc2626',
  '#3b82f6',
  '#f59e0b',
  '#0891b2',
  '#64748b'
];

/**
 * Komponen diagram donat "Jenis Rumah Ibadah":
 * - Mode 'all' / 'Semua': Komposisi jenis fasilitas ibadah utama di Indonesia
 *   (Masjid, Gereja Kristen, Gereja Katolik, Pura, Vihara, Kelenteng).
 * - Mode satu agama: Komposisi tipologi jenis fasilitas ibadah spesifik agama tersebut.
 * - Format seragam donat dengan cincin visual dan total fasilitas di tengah.
 * - Mendukung variant 'public' (card-kemenag) dan 'admin' (admin-panel-card).
 */
const JenisRumahIbadahDonut = ({
  agama = 'all',
  year = 2025,
  wilayah = 'Semua',
  variant = 'public',
  className = '',
  title = null
}) => {
  const { dataVersion, latestYear } = useData();

  const activeYear = year !== undefined && year !== null ? Number(year) : latestYear;
  const isAll = !agama || agama === 'all' || agama === 'Semua';
  const partial = isYearPartial(activeYear);
  const provCount = partial ? getYearProvinceCount(activeYear) : 34;

  const activeReligion = useMemo(() => {
    if (isAll) return null;
    const clean = String(agama).trim();
    const lower = clean.toLowerCase();
    return (
      RELIGIONS.find(
        (r) =>
          r.id === lower ||
          r.slug === lower ||
          r.name.toLowerCase() === lower ||
          (lower === 'katolik' && r.id === 'katolik')
      ) || {
        id: lower,
        name: clean.charAt(0).toUpperCase() + clean.slice(1),
        color: '#059669',
        rumahIbadahName: 'Rumah Ibadah'
      }
    );
  }, [agama, isAll]);

  // Data jenis rumah ibadah untuk mode 'Semua' (6 jenis utama)
  const allReligionsData = useMemo(() => {
    if (!isAll) return [];
    const summary = getNationalSummary(activeYear);
    const order = ['islam', 'kristen', 'katolik', 'hindu', 'buddha', 'konghucu'];

    const items = order.map((key) => {
      const relConfig = RELIGIONS.find((r) => r.id === key);
      const label = relConfig?.rumahIbadahName || (key.charAt(0).toUpperCase() + key.slice(1));
      let val = 0;

      if (wilayah && wilayah !== 'Semua') {
        const rSum = getReligionSummary(key, activeYear, wilayah);
        val = rSum.rumahIbadah || 0;
      } else {
        const rData = summary.byAgama?.[key] || { rumahIbadah: 0 };
        val = rData.rumahIbadah || 0;
      }

      return {
        id: key,
        label,
        value: val,
        color: relConfig?.color || '#059669'
      };
    }).sort((a, b) => b.value - a.value);

    const total = items.reduce((acc, curr) => acc + curr.value, 0);

    return items.map((item) => {
      const pct = total > 0 ? (item.value / total) * 100 : 0;
      return {
        ...item,
        percentage: pct < 0.1 ? pct.toFixed(2) : pct.toFixed(1)
      };
    });
  }, [isAll, activeYear, wilayah, dataVersion]);

  // Data tipologi lengkap untuk mode satu agama (urut dari terbesar)
  const tipologiData = useMemo(() => {
    if (isAll) return [];
    const summary = getReligionSummary(activeReligion.id, activeYear, wilayah);
    const tipMap = summary.tipologi || {};
    const entries = Object.entries(tipMap).filter(([, val]) => val > 0);
    const totalTipologi = entries.reduce((a, [, val]) => a + val, 0);

    if (entries.length > 0) {
      entries.sort((a, b) => b[1] - a[1]);

      return entries.map(([name, val], idx) => {
        const pct = totalTipologi > 0 ? (val / totalTipologi) * 100 : 0;
        return {
          label: name,
          value: val,
          color: TIPOLOGI_PALETTE[idx % TIPOLOGI_PALETTE.length],
          percentage: pct < 0.1 ? pct.toFixed(2) : pct.toFixed(1)
        };
      });
    }

    if (summary.rumahIbadah > 0) {
      return [
        {
          label: activeReligion.rumahIbadahName || `Fasilitas ${activeReligion.name}`,
          value: summary.rumahIbadah,
          color: activeReligion.color || '#059669',
          percentage: '100.0'
        }
      ];
    }

    return [];
  }, [isAll, activeReligion, activeYear, wilayah, dataVersion]);

  // List data aktif yang ditampilkan
  const activeList = isAll ? allReligionsData : tipologiData;

  // Total fasilitas aktif
  const activeTotal = useMemo(() => {
    if (isAll) {
      return allReligionsData.reduce((acc, curr) => acc + curr.value, 0);
    }
    const summary = getReligionSummary(activeReligion.id, activeYear, wilayah);
    return summary.rumahIbadah || 0;
  }, [isAll, allReligionsData, activeReligion, activeYear, wilayah, dataVersion]);

  // Judul dinamis: selalu "Jenis Rumah Ibadah"
  const displayTitle = useMemo(() => {
    if (title) return title;
    if (isAll) return 'Jenis Rumah Ibadah';
    return `Jenis Rumah Ibadah ${activeReligion?.name}`;
  }, [title, isAll, activeReligion]);

  // Subjudul dinamis: selalu "Komposisi jenis rumah ibadah (Total: ... unit)"
  const displaySubtitle = useMemo(() => {
    return `Komposisi jenis rumah ibadah (Total: ${formatNumber(activeTotal)} unit)`;
  }, [activeTotal]);

  // Irisan cincin donat: kategori < 1% digabung ke 'Lainnya' jika kategori > 3
  const donutSlices = useMemo(() => {
    if (activeList.length === 0) return [];
    if (activeList.length <= 3) return activeList;

    const mainSlices = [];
    let lainnyaVal = 0;

    activeList.forEach((item) => {
      const pct = parseFloat(item.percentage);
      if (pct < 1.0) {
        lainnyaVal += item.value;
      } else {
        mainSlices.push({
          label: item.label,
          value: item.value,
          color: item.color
        });
      }
    });

    if (lainnyaVal > 0) {
      mainSlices.push({
        label: 'Lainnya',
        value: lainnyaVal,
        color: '#64748b'
      });
    }

    return mainSlices;
  }, [activeList]);

  const isAdmin = variant === 'admin';
  const cardContainerClass = isAdmin
    ? `admin-panel-card ${className}`.trim()
    : `card-kemenag ${className}`.trim();

  return (
    <div
      className={cardContainerClass}
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: isAdmin ? '22px' : '24px'
      }}
    >
      <div>
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px',
            marginBottom: '16px'
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h4
                style={{
                  fontSize: isAdmin ? '1.02rem' : '1.05rem',
                  fontWeight: 800,
                  color: '#0f172a',
                  margin: 0
                }}
              >
                {displayTitle}
              </h4>
              {partial && (
                <span
                  className="badge-terbaru-pill"
                  title={`Data belum lengkap (${provCount} dari 34 provinsi)`}
                  style={{
                    background: '#fef3c7',
                    color: '#92400e',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: '12px'
                  }}
                >
                  Belum lengkap
                </span>
              )}
            </div>
            <p
              style={{
                fontSize: '0.78rem',
                color: 'var(--text-subtle, #64748b)',
                marginTop: '3px',
                marginBottom: 0
              }}
            >
              {displaySubtitle}
            </p>
          </div>
          {isAdmin && (
            <span className="panel-badge">
              {wilayah === 'Semua' ? 'Agregat Nasional' : wilayah}
            </span>
          )}
        </div>

        {activeList.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '36px 16px', color: '#64748b' }}>
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '50%',
                background: '#f1f5f9',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 12px',
                fontSize: '1.4rem'
              }}
            >
              🏛️
            </div>
            <div style={{ fontWeight: 700, fontSize: '0.92rem', color: '#334155' }}>
              Belum ada data jenis untuk pilihan ini
            </div>
            <p style={{ fontSize: '0.78rem', color: '#94a3b8', margin: '6px 0 0' }}>
              Data rincian jenis fasilitas {isAll ? '' : activeReligion?.name} untuk tahun {activeYear} belum tersedia.
            </p>
          </div>
        ) : (
          <div
            style={{
              display: 'flex',
              flexDirection: isAdmin ? 'row' : 'column',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '20px'
            }}
          >
            {/* Donut Chart with Center Hole & TOTAL FASILITAS */}
            <div
              style={{
                flex: isAdmin ? '0 0 auto' : '1',
                display: 'flex',
                justifyContent: 'center',
                margin: isAdmin ? '0' : '6px 0 16px'
              }}
            >
              <DonutChart
                data={donutSlices}
                size={isAdmin ? 200 : 210}
                showLegend={false}
                unit="Unit"
              />
            </div>

            {/* Tipologi Grid Boxes (Legenda Lengkap, urut dari terbesar) */}
            <div
              style={{
                flex: isAdmin ? '1 1 300px' : '1',
                width: '100%',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                gap: '8px'
              }}
            >
              {activeList.map((item) => (
                <div
                  key={item.label}
                  title={`${item.label}: ${formatNumber(item.value)} unit (${item.percentage}%)`}
                  style={{
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    padding: '8px 12px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    transition: 'border-color 0.15s ease, background-color 0.15s ease'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                    <span
                      style={{
                        width: '8px',
                        height: '8px',
                        borderRadius: '2px',
                        background: item.color,
                        flexShrink: 0
                      }}
                    />
                    <span
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: 600,
                        color: '#475569',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}
                      title={item.label}
                    >
                      {item.label}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '0.88rem', fontWeight: 800, color: '#0f172a' }}>
                      {formatNumber(item.value)}
                    </span>
                    <span style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 600 }}>
                      {item.percentage}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginTop: '16px',
          paddingTop: '12px',
          borderTop: '1px solid #f1f5f9',
          fontSize: '0.74rem'
        }}
      >
        <span style={{ color: '#64748b' }}>Fasilitas Terdaftar</span>
        <span style={{ fontWeight: 800, color: activeReligion?.color || '#073b2a' }}>
          {formatNumber(activeTotal)} Unit
        </span>
      </div>
    </div>
  );
};

export default JenisRumahIbadahDonut;
