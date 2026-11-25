// File: src/components/PieChartKemenag.jsx
// Fungsi: Komponen diagram lingkaran proporsi rumah ibadah per agama dengan palet warna resmi Kemenag.
// Dipakai oleh: DashboardPage.jsx.
import { useState, useMemo } from 'react';
import { formatNumber, getNationalSummary, getReligionSummary } from '../services/dataService';
import { useData } from '../context/DataContext';
import DonutChart from './DonutChart';
import { RELIGIONS } from '../data/religionConfig';

// Exact slices & colors matching verified dataset
const RELIGION_PALETTE = {
  islam: { label: 'Islam', color: '#ef4444' },
  katolik: { label: 'Kristen Katolik', color: '#06b6d4' },
  buddha: { label: 'Buddha', color: '#10b981' },
  kristen: { label: 'Kristen', color: '#8b5cf6' },
  hindu: { label: 'Hindu', color: '#f97316' },
  konghucu: { label: 'Konghucu', color: '#eab308' }
};

const TIPOLOGI_PALETTE = [
  '#059669',
  '#2563eb',
  '#7c3aed',
  '#ea580c',
  '#0d9488',
  '#dc2626',
  '#3b82f6',
  '#f59e0b',
  '#64748b'
];

// Menampilkan diagram lingkaran proporsi fasilitas ibadah 6 agama resmi dengan tooltip detail persentase.
// Input props: year (tahun analisis), selectedAgama (filter agama atau 'all'). Output: elemen kartu diagram lingkaran Kemenag.
const PieChartKemenag = ({ year, selectedAgama = 'all' }) => {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const { dataVersion, latestYear } = useData();

  const activeYear = year !== undefined && year !== null ? Number(year) : latestYear;

  // Active religion info if a specific religion is filtered
  const activeReligion = useMemo(() => {
    if (!selectedAgama || selectedAgama === 'all') return null;
    return RELIGIONS.find((r) => r.id === selectedAgama || r.slug === selectedAgama) || {
      id: selectedAgama,
      name: selectedAgama.charAt(0).toUpperCase() + selectedAgama.slice(1),
      color: '#059669',
      rumahIbadahName: 'Rumah Ibadah'
    };
  }, [selectedAgama]);

  // Tipologi data for single religion donut mode
  const tipologiData = useMemo(() => {
    if (!selectedAgama || selectedAgama === 'all') return [];
    const summary = getReligionSummary(selectedAgama, activeYear, 'Semua');
    const tipMap = summary.tipologi || {};
    const entries = Object.entries(tipMap).filter(([, val]) => val > 0);
    const totalTipologi = entries.reduce((a, [, val]) => a + val, 0);

    if (entries.length > 0) {
      return entries.map(([name, val], idx) => ({
        label: name,
        value: val,
        color: TIPOLOGI_PALETTE[idx % TIPOLOGI_PALETTE.length],
        percentage: totalTipologi > 0 ? ((val / totalTipologi) * 100).toFixed(1) : '0.0'
      }));
    }

    if (summary.rumahIbadah > 0) {
      return [{
        label: activeReligion?.rumahIbadahName || `Fasilitas ${activeReligion?.name || selectedAgama}`,
        value: summary.rumahIbadah,
        color: activeReligion?.color || '#059669',
        percentage: '100.0'
      }];
    }

    return [];
  }, [selectedAgama, activeYear, activeReligion, dataVersion]);

  const religionTotalRumah = useMemo(() => {
    if (!selectedAgama || selectedAgama === 'all') return 0;
    const summary = getReligionSummary(selectedAgama, activeYear, 'Semua');
    return summary.rumahIbadah || 0;
  }, [selectedAgama, activeYear, dataVersion]);

  // National 6-religion pie chart data for "all" mode
  const pieData = useMemo(() => {
    if (selectedAgama && selectedAgama !== 'all') return [];
    const summary = getNationalSummary(activeYear);
    const order = ['islam', 'katolik', 'buddha', 'kristen', 'hindu', 'konghucu'];
    return order.map((key) => {
      const info = RELIGION_PALETTE[key] || { label: key, color: '#64748b' };
      const rData = summary.byAgama?.[key] || { rumahIbadah: 0 };
      return {
        id: key,
        label: info.label,
        value: rData.rumahIbadah || 0,
        color: info.color
      };
    });
  }, [selectedAgama, activeYear, dataVersion]);

  const total = useMemo(() => {
    return pieData.reduce((acc, curr) => acc + curr.value, 0);
  }, [pieData]);

  const size = 230;
  const cx = size / 2;
  const cy = size / 2;
  const radius = (size / 2) - 10;

  const slices = useMemo(() => {
    if (total === 0 || (selectedAgama && selectedAgama !== 'all')) return [];
    const result = [];
    let runningAngle = -Math.PI / 2;

    for (let idx = 0; idx < pieData.length; idx++) {
      const item = pieData[idx];
      const fraction = total > 0 ? item.value / total : 0;
      const sliceAngle = fraction * 2 * Math.PI;
      const startAngle = runningAngle;
      const endAngle = startAngle + sliceAngle;
      runningAngle = endAngle;

      const isHovered = hoveredIdx === idx;
      const r = isHovered ? radius + 5 : radius;

      const x1 = cx + r * Math.cos(startAngle);
      const y1 = cy + r * Math.sin(startAngle);
      const x2 = cx + r * Math.cos(endAngle);
      const y2 = cy + r * Math.sin(endAngle);

      const largeArc = sliceAngle > Math.PI ? 1 : 0;
      const pathData = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;

      const midAngle = (startAngle + endAngle) / 2;
      const centroidX = cx + (radius * 0.65) * Math.cos(midAngle);
      const centroidY = cy + (radius * 0.65) * Math.sin(midAngle);

      result.push({
        ...item,
        fraction,
        percentage: total > 0 ? ((item.value / total) * 100).toFixed(1) : '0.0',
        pathData,
        centroidX,
        centroidY,
        isHovered
      });
    }

    return result;
  }, [pieData, total, hoveredIdx, radius, cx, cy, selectedAgama]);

  // --- RENDER 1: MODE AGAMA TERTENTU (DONAT JENIS RUMAH IBADAH) ---
  if (selectedAgama && selectedAgama !== 'all') {
    return (
      <div className="card-kemenag" style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '24px' }}>
        <div>
          <h4 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
            Jenis Rumah Ibadah {activeReligion?.name}
          </h4>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-subtle)', marginTop: '2px', marginBottom: '20px' }}>
            Komposisi jenis fasilitas {activeReligion?.name} di Indonesia ({formatNumber(religionTotalRumah)} unit, {activeYear})
          </p>

          {tipologiData.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '36px 16px', color: '#64748b' }}>
              <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px', fontSize: '1.4rem' }}>
                🏛️
              </div>
              <div style={{ fontWeight: 700, fontSize: '0.92rem', color: '#334155' }}>
                Tidak Ada Data Jenis Rumah Ibadah
              </div>
              <p style={{ fontSize: '0.78rem', color: '#94a3b8', margin: '6px 0 0' }}>
                Data rincian jenis fasilitas {activeReligion?.name} untuk tahun {activeYear} belum tersedia.
              </p>
            </div>
          ) : (
            <>
              {/* Donut Chart */}
              <div style={{ display: 'flex', justifyContent: 'center', margin: '6px 0 16px' }}>
                <DonutChart
                  data={tipologiData}
                  size={210}
                  showLegend={false}
                  unit="Unit"
                />
              </div>

              {/* Tipologi Grid Boxes */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                  gap: '8px',
                  marginTop: '12px'
                }}
              >
                {tipologiData.map((item) => (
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
                      justifyContent: 'space-between'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                      <span style={{ width: '8px', height: '8px', borderRadius: '2px', background: item.color, flexShrink: 0 }} />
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
            </>
          )}
        </div>
      </div>
    );
  }

  // --- RENDER 2: MODE SEMUA AGAMA (PIE CHART 6 AGAMA) ---
  return (
    <div className="card-kemenag" style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
      <div>
        <h4 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
          Jumlah Rumah Ibadah Berdasarkan Agama
        </h4>
        <p style={{ fontSize: '0.78rem', color: 'var(--text-subtle)', marginTop: '2px', marginBottom: '22px' }}>
          Distribusi total {formatNumber(total)} rumah ibadah di Indonesia ({activeYear})
        </p>

        {total === 0 ? (
          <div style={{ textAlign: 'center', padding: '36px 16px', color: '#64748b' }}>
            <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px', fontSize: '1.4rem' }}>
              🏛️
            </div>
            <div style={{ fontWeight: 700, fontSize: '0.92rem', color: '#334155' }}>
              Belum Ada Data Rumah Ibadah ({activeYear})
            </div>
            <p style={{ fontSize: '0.78rem', color: '#94a3b8', margin: '6px 0 0' }}>
              Data fasilitas untuk tahun {activeYear} masih dalam proses penginputan.
            </p>
          </div>
        ) : (
          <div
            className="pie-chart-wrapper"
            style={{
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-around',
              gap: '20px',
              flexWrap: 'wrap',
              padding: '10px 0'
            }}
          >
          {/* Floating Tooltip */}
          {hoveredIdx !== null && slices[hoveredIdx] && (
            <div
              style={{
                position: 'absolute',
                left: `${tooltipPos.x}px`,
                top: `${tooltipPos.y - 12}px`,
                transform: 'translate(-50%, -100%)',
                background: '#0f172a',
                color: '#ffffff',
                padding: '8px 14px',
                borderRadius: '8px',
                fontSize: '0.74rem',
                fontWeight: 600,
                pointerEvents: 'none',
                whiteSpace: 'nowrap',
                boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.3), 0 8px 10px -6px rgba(0, 0, 0, 0.2)',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                zIndex: 50,
                transition: 'left 60ms ease, top 60ms ease'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '2px', background: slices[hoveredIdx].color }} />
                <span style={{ fontWeight: 700, color: '#f8fafc' }}>{slices[hoveredIdx].label}</span>
              </div>
              <div style={{ fontSize: '0.88rem', fontWeight: 800, color: slices[hoveredIdx].color }}>
                {formatNumber(slices[hoveredIdx].value)} Unit
                <span style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 500, marginLeft: '6px' }}>
                  ({slices[hoveredIdx].percentage}%)
                </span>
              </div>
            </div>
          )}

          {/* SVG Pie Chart */}
          <div style={{ position: 'relative' }}>
            <svg
              width={size}
              height={size}
              viewBox={`0 0 ${size} ${size}`}
              style={{ overflow: 'visible', filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.04))' }}
              onMouseMove={(e) => {
                const rect = e.currentTarget.closest('.pie-chart-wrapper')?.getBoundingClientRect();
                if (rect) {
                  setTooltipPos({
                    x: e.clientX - rect.left,
                    y: e.clientY - rect.top
                  });
                }
              }}
            >
              {slices.map((slice, idx) => (
                <path
                  key={idx}
                  d={slice.pathData}
                  fill={slice.color}
                  stroke="#ffffff"
                  strokeWidth="1.8"
                  style={{
                    cursor: 'pointer',
                    transition: 'all 150ms ease',
                    opacity: hoveredIdx === null || hoveredIdx === idx ? 1 : 0.55
                  }}
                  onMouseEnter={(e) => {
                    setHoveredIdx(idx);
                    const rect = e.currentTarget.closest('.pie-chart-wrapper')?.getBoundingClientRect();
                    if (rect) {
                      setTooltipPos({
                        x: e.clientX - rect.left,
                        y: e.clientY - rect.top
                      });
                    }
                  }}
                  onMouseLeave={() => setHoveredIdx(null)}
                />
              ))}
            </svg>
          </div>

          {/* Legend on right */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', minWidth: '130px' }}>
            {slices.map((item, idx) => {
              const isHovered = hoveredIdx === idx;
              return (
                <div
                  key={item.id}
                  onMouseEnter={(e) => {
                    setHoveredIdx(idx);
                    const rect = e.currentTarget.closest('.pie-chart-wrapper')?.getBoundingClientRect();
                    const elRect = e.currentTarget.getBoundingClientRect();
                    if (rect) {
                      setTooltipPos({
                        x: elRect.left - rect.left + 50,
                        y: elRect.top - rect.top - 5
                      });
                    }
                  }}
                  onMouseLeave={() => setHoveredIdx(null)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    fontSize: '0.78rem',
                    fontWeight: isHovered ? 700 : 600,
                    color: isHovered ? '#0f172a' : '#334155',
                    cursor: 'pointer',
                    padding: '4px 6px',
                    borderRadius: '6px',
                    background: isHovered ? '#f1f5f9' : 'transparent',
                    transition: 'all 150ms ease',
                    opacity: hoveredIdx === null || isHovered ? 1 : 0.5
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ width: '9px', height: '9px', borderRadius: '2px', background: item.color }} />
                    <span>{item.label}</span>
                  </div>
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b' }}>
                    {formatNumber(item.value)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
        )}
      </div>
    </div>
  );
};

export default PieChartKemenag;
