// File: src/components/BarChart.jsx
// Fungsi: Grafik batang horizontal populasi pemeluk agama berdasarkan referensi visual Tableau dengan format angka juta (M).
// Dipakai oleh: DashboardPage.jsx.
import React, { useState, useMemo } from 'react';
import { formatNumber, getPendudukData } from '../services/dataService';
import { useData } from '../context/DataContext';

// Exact religion order, colors and styling from Tableau reference chart
const RELIGION_CONFIGS = [
  { id: 'buddha', key: 'Buddha', label: 'Buddha', color: '#355c7d' },
  { id: 'hindu', key: 'Hindu', label: 'Hindu', color: '#6f92bc' },
  { id: 'islam', key: 'Islam', label: 'Islam', color: '#e43b3f' },
  { id: 'konghucu', key: 'Konghucu', label: 'Konghucu', color: '#eb9c88' },
  { id: 'kristen', key: 'Kristen', label: 'Kristen', color: '#8c5f48' },
  { id: 'katolik', key: 'Kristen Katolik', label: 'Kristen Katolik', color: '#cfa08c' },
  { id: 'lainnya', key: 'Lainnya', label: 'Lainnya', color: '#1bb3c4' }
];

// Memformat angka besar ke satuan juta (M) dengan 2 digit desimal
const formatMillions = (val) => {
  if (val >= 1_000_000) {
    return (val / 1_000_000).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + 'M';
  }
  return (val / 1_000_000).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + 'M';
};

// Komponen diagram batang horizontal perbandingan pemeluk 6 agama resmi di Indonesia.
// Input props: year (tahun data), provinsi (nama wilayah atau 'Semua'). Output: elemen visual grafik batang.
const BarChart = ({ year = null, provinsi = 'Semua' }) => {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const { dataVersion, latestYear } = useData();

  const activeYear = year !== null && year !== undefined ? Number(year) : latestYear;

  // Compute religion population dynamically from API data for the given year & province
  const religionBars = useMemo(() => {
    const activePenduduk = getPendudukData() || [];
    let filtered = activePenduduk.filter((d) => d.tahun === Number(activeYear));

    if (provinsi && provinsi !== 'Semua' && provinsi !== '*') {
      filtered = filtered.filter((d) => d.provinsi === provinsi);
    }

    return RELIGION_CONFIGS.map((cfg) => {
      const records = filtered.filter((d) => {
        if (cfg.id === 'katolik') {
          return d.agama === 'Kristen Katolik' || d.agama === 'Katolik';
        }
        return d.agama === cfg.key || d.agama === cfg.label;
      });
      const total = records.reduce((acc, curr) => acc + Number(curr.jumlah_penduduk !== undefined ? curr.jumlah_penduduk : (curr.jumlah || 0)), 0);
      return {
        ...cfg,
        value: total,
        displayVal: formatMillions(total)
      };
    });
  }, [activeYear, provinsi, dataVersion]);

  const isNational = !provinsi || provinsi === 'Semua' || provinsi === '*';
  const maxVal = useMemo(() => {
    if (isNational) return 260000000;
    const highest = Math.max(...religionBars.map((b) => b.value), 0);
    if (highest <= 0) return 1000000;
    const mag = Math.pow(10, Math.floor(Math.log10(highest)));
    return Math.ceil((highest * 1.15) / mag) * mag;
  }, [isNational, religionBars]);

  const yTicks = useMemo(() => {
    if (isNational) {
      return [
        { label: '260M', val: 260000000 },
        { label: '200M', val: 200000000 },
        { label: '150M', val: 150000000 },
        { label: '100M', val: 100000000 },
        { label: '50M', val: 50000000 },
        { label: '0M', val: 0 }
      ];
    }
    const steps = 5;
    const ticks = [];
    for (let i = steps; i >= 0; i--) {
      const val = (maxVal * i) / steps;
      const label = val >= 1_000_000
        ? `${Number((val / 1_000_000).toFixed(1))}M`
        : (val >= 1_000 ? `${Math.round(val / 1_000)}K` : `${Math.round(val)}`);
      ticks.push({ label, val });
    }
    return ticks;
  }, [isNational, maxVal]);

  const chartHeight = 220;

  return (
    <div className="card-kemenag" style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '14px' }}>
          <div>
            <h4 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
              Jumlah Penduduk Berdasarkan Agama
            </h4>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-subtle)', marginTop: '2px' }}>
              Perbandingan jumlah penduduk menurut agama yang dianut ({isNational ? activeYear : `${provinsi}, ${activeYear}`})
            </p>
          </div>
          <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 600 }}>Agama</span>
        </div>

        {/* Center Agama Label above chart like in the reference image */}
        <div style={{ textAlign: 'center', fontSize: '0.75rem', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>
          Agama
        </div>

        {/* Bar Chart Container */}
        <div style={{ display: 'flex', alignItems: 'stretch', height: `${chartHeight + 40}px`, marginTop: '4px' }}>
          {/* Y Axis Label */}
          <div
            style={{
              writingMode: 'vertical-rl',
              transform: 'rotate(180deg)',
              fontSize: '0.68rem',
              color: '#94a3b8',
              textAlign: 'center',
              marginRight: '6px',
              fontWeight: 600
            }}
          >
            Jumlah Penduduk
          </div>

          {/* Y Axis Ticks */}
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: `${chartHeight}px`, paddingRight: '8px', textAlign: 'right', minWidth: '40px' }}>
            {yTicks.map((t) => (
              <span key={t.label} style={{ fontSize: '0.68rem', color: '#94a3b8', lineHeight: 1 }}>
                {t.label}
              </span>
            ))}
          </div>

          {/* Bars Area with horizontal gridlines */}
          <div style={{ position: 'relative', flex: 1, height: `${chartHeight}px`, borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-around', padding: '0 6px' }}>
            {/* Gridlines */}
            {yTicks.map((t) => {
              const bottomPct = (t.val / maxVal) * 100;
              return (
                <div
                  key={t.label}
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    bottom: `${bottomPct}%`,
                    borderBottom: '1px dashed #f1f5f9',
                    pointerEvents: 'none'
                  }}
                />
              );
            })}

            {/* Render Bars */}
            {religionBars.map((item, idx) => {
              // Ensure even small numbers (Konghucu, Lainnya) are rendered with a visible ~1.8% baseline bar
              const heightPct = Math.max((item.value / maxVal) * 100, 1.8);
              const isHovered = hoveredIdx === idx;

              return (
                <div
                  key={item.id}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                    height: '100%',
                    width: '32px',
                    cursor: 'pointer',
                    zIndex: 2,
                    position: 'relative'
                  }}
                >
                  {/* Tableau-style Hover Tooltip */}
                  {isHovered && (
                    <div
                      style={{
                        position: 'absolute',
                        bottom: 'calc(100% + 10px)',
                        ...(idx >= 5 ? { right: '-12px' } : idx <= 1 ? { left: '-12px' } : { left: '50%', transform: 'translateX(-50%)' }),
                        background: '#ffffff',
                        color: '#1e293b',
                        fontSize: '0.72rem',
                        padding: '10px 14px',
                        borderRadius: '6px',
                        boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.15), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
                        border: '1px solid #cbd5e1',
                        whiteSpace: 'nowrap',
                        zIndex: 30,
                        pointerEvents: 'none',
                        minWidth: '170px'
                      }}
                    >
                      <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: '14px', rowGap: '4px', textAlign: 'left' }}>
                        <span style={{ color: '#64748b' }}>Agama:</span>
                        <strong style={{ color: '#0f172a', textAlign: 'right' }}>{item.label}</strong>
                        
                        <span style={{ color: '#64748b' }}>Provinsi:</span>
                        <span style={{ color: '#334155', textAlign: 'right' }}>{provinsi === 'Semua' ? '*' : provinsi}</span>
                        
                        <span style={{ color: '#64748b' }}>Tahun:</span>
                        <span style={{ color: '#334155', textAlign: 'right' }}>{activeYear}</span>
                        
                        <span style={{ color: '#64748b', fontWeight: 600 }}>Jumlah Penduduk:</span>
                        <strong style={{ color: '#0f172a', textAlign: 'right' }}>{formatNumber(item.value)}</strong>
                      </div>
                    </div>
                  )}

                  <div
                    style={{
                      width: '100%',
                      height: `${heightPct}%`,
                      background: item.color,
                      borderRadius: '3px 3px 0 0',
                      transition: 'all 150ms ease',
                      transform: isHovered ? 'scaleY(1.02)' : 'none',
                      filter: isHovered ? 'brightness(1.08)' : 'none'
                    }}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* X Axis Labels */}
        <div style={{ display: 'flex', justifyContent: 'space-around', marginLeft: '52px', padding: '0 6px', marginTop: '8px' }}>
          {religionBars.map((item) => (
            <div
              key={item.id}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                width: '38px',
                textAlign: 'center'
              }}
            >
              <span
                style={{
                  fontSize: '0.67rem',
                  color: '#64748b',
                  fontWeight: 600,
                  lineHeight: 1.15,
                  wordBreak: 'break-word'
                }}
                title={item.label}
              >
                {item.label}
              </span>
            </div>
          ))}
        </div>

        {/* Bottom Legend Matching Reference */}
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '8px 12px', marginTop: '16px', paddingTop: '12px', borderTop: '1px solid #f1f5f9' }}>
          {religionBars.map((item) => (
            <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.68rem', color: '#475569' }}>
              <span style={{ width: '9px', height: '9px', borderRadius: '2px', background: item.color }} />
              <span>{item.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default BarChart;
