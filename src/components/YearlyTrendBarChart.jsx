// File: src/components/YearlyTrendBarChart.jsx
// Fungsi: Grafik batang tren tahunan historis (2021-2025) dan proyeksi masa depan (2026-2030) dengan switcher metrik.
// Dipakai oleh: PredictionPage.jsx.
import { useState } from 'react';
import { formatNumber, formatCompact, isYearPartial, getYearProvinceCount } from '../services/dataService';
import { IconTrendingUp } from './Icons';

// Menampilkan grafik batang SVG tren multi-tahun dengan pembeda visual garis putus-putus untuk tahun proyeksi masa depan.
// Input props: data, selectedYear, onSelectYear, religionColor, religionColorLight, religionName, rumahIbadahName, selectedProvinsi, controlledMetric. Output: elemen grafik batang SVG.
const YearlyTrendBarChart = ({
  data = [],
  selectedYear = 2025,
  onSelectYear,
  religionColor = '#059669',
  religionColorLight = '#ecfdf5',
  religionName = 'Islam',
  rumahIbadahName = 'Masjid',
  selectedProvinsi = 'Semua',
  controlledMetric = null,
  onMetricChange = null,
  showMetricSwitcher = true,
  showPredictionLegend = false
}) => {
  const [localMetric, setLocalMetric] = useState('pemeluk'); // 'pemeluk' | 'rumahIbadah'
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const metric = controlledMetric || localMetric;
  const handleMetricToggle = (m) => {
    if (onMetricChange) {
      onMetricChange(m);
    } else {
      setLocalMetric(m);
    }
  };

  const chartData = data.map((d) => {
    const yr = d.tahun !== undefined ? d.tahun : d.year;
    const isPart = Boolean(d.isPartial || isYearPartial(yr));
    const provCount = d.provinceCount !== undefined ? d.provinceCount : (isPart ? getYearProvinceCount(yr) : 34);
    return {
      year: yr,
      value: d.nilai !== undefined ? d.nilai : (metric === 'pemeluk' ? d.pemeluk : d.rumahIbadah),
      yoy: isPart ? null : (d.growthPercent !== undefined ? d.growthPercent : (metric === 'pemeluk' ? d.yoyGrowthPemeluk : d.yoyGrowthRumahIbadah)),
      isPrediction: Boolean(d.isPrediction),
      isPartial: isPart,
      provinceCount: provCount
    };
  });

  const hasPredictions = chartData.some((d) => d.isPrediction);
  const hasPartial = chartData.some((d) => d.isPartial);
  const width = chartData.length > 5 ? 600 : 520;
  const height = hasPredictions || hasPartial ? 250 : 230;
  const padding = { top: 32, right: 20, bottom: hasPredictions || hasPartial ? 52 : 42, left: 62 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;

  const rawMax = Math.max(...chartData.map((d) => d.value), 10);
  const maxVal = rawMax * 1.18; // 18% headroom for top value labels

  const formatTick = (val) => {
    if (val === 0) return '0';
    if (val >= 1_000_000_000) return (val / 1_000_000_000).toFixed(1).replace('.', ',') + ' M';
    if (val >= 1_000_000) return (val / 1_000_000).toFixed(1).replace('.', ',') + ' Jt';
    if (val >= 1_000) return (val / 1_000).toFixed(0) + ' Rb';
    return Math.round(val).toString();
  };

  const yTicks = [
    { val: maxVal, label: formatTick(maxVal) },
    { val: maxVal * 0.75, label: formatTick(maxVal * 0.75) },
    { val: maxVal * 0.5, label: formatTick(maxVal * 0.5) },
    { val: maxVal * 0.25, label: formatTick(maxVal * 0.25) },
    { val: 0, label: '0' }
  ];

  const slotWidth = chartW / (chartData.length || 1);
  const barWidth = Math.min(44, Math.max(26, slotWidth * 0.6));

  const hoveredItem = hoveredIdx !== null ? chartData[hoveredIdx] : null;

  return (
    <div style={{ width: '100%' }}>
      {/* Metric Toggle & Active Indicator Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px',
          marginBottom: '16px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: religionColorLight,
              padding: '4px 10px',
              borderRadius: '6px',
              border: `1px solid ${religionColor}30`
            }}
          >
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: religionColor }} />
            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: religionColor }}>
              {metric === 'pemeluk' ? `Pemeluk ${religionName} (Jiwa)` : `Fasilitas ${rumahIbadahName} (Unit)`}
            </span>
          </div>

          {/* Legenda Proyeksi jika ada data prediksi */}
          {(showPredictionLegend || hasPredictions) && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '12px', fontSize: '0.74rem', color: '#64748b' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '2px', background: religionColor }} />
                Data Resmi (2021–2025)
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <span style={{
                  width: '10px',
                  height: '10px',
                  borderRadius: '2px',
                  background: `${religionColor}40`,
                  border: `1.5px dashed ${religionColor}`
                }} />
                Proyeksi Linear (2026+)
              </span>
            </div>
          )}
        </div>

        {/* Metric switcher buttons */}
        {showMetricSwitcher && (
          <div
            style={{
              display: 'inline-flex',
              background: '#f1f5f9',
              padding: '3px',
              borderRadius: '8px',
              border: '1px solid #e2e8f0'
            }}
          >
            <button
              type="button"
              onClick={() => handleMetricToggle('pemeluk')}
              style={{
                padding: '4px 10px',
                fontSize: '0.74rem',
                fontWeight: 700,
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                background: metric === 'pemeluk' ? religionColor : 'transparent',
                color: metric === 'pemeluk' ? '#ffffff' : '#64748b',
                transition: 'all 150ms ease'
              }}
            >
              Pemeluk
            </button>
            <button
              type="button"
              onClick={() => handleMetricToggle('rumahIbadah')}
              style={{
                padding: '4px 10px',
                fontSize: '0.74rem',
                fontWeight: 700,
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                background: metric === 'rumahIbadah' ? religionColor : 'transparent',
                color: metric === 'rumahIbadah' ? '#ffffff' : '#64748b',
                transition: 'all 150ms ease'
              }}
            >
              Rumah Ibadah
            </button>
          </div>
        )}
      </div>

      {/* SVG Bar Chart Area */}
      <div style={{ position: 'relative', width: '100%', marginBottom: '16px' }}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          style={{ width: '100%', height: 'auto', overflow: 'visible', display: 'block' }}
        >
          <defs>
            <linearGradient id={`bar-gradient-${metric}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={religionColor} stopOpacity="1" />
              <stop offset="100%" stopColor={religionColor} stopOpacity="0.8" />
            </linearGradient>
            <linearGradient id={`bar-inactive-${metric}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={religionColor} stopOpacity="0.65" />
              <stop offset="100%" stopColor={religionColor} stopOpacity="0.45" />
            </linearGradient>
            {/* Pattern/Gradient for Predictions */}
            <linearGradient id={`bar-prediction-${metric}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={religionColor} stopOpacity="0.5" />
              <stop offset="100%" stopColor={religionColor} stopOpacity="0.25" />
            </linearGradient>
            {/* Gradient for Partial Year */}
            <linearGradient id={`bar-partial-${metric}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={religionColor} stopOpacity="0.45" />
              <stop offset="100%" stopColor={religionColor} stopOpacity="0.2" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines & Y-Axis Labels */}
          {yTicks.map((t, idx) => {
            const y = padding.top + (idx / (yTicks.length - 1)) * chartH;
            return (
              <g key={idx}>
                <line
                  x1={padding.left}
                  y1={y}
                  x2={width - padding.right}
                  y2={y}
                  stroke="#f1f5f9"
                  strokeWidth="1.2"
                  strokeDasharray={idx === yTicks.length - 1 ? 'none' : '3 3'}
                />
                <text
                  x={padding.left - 10}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize="9.5"
                  fill="#94a3b8"
                  fontWeight="600"
                >
                  {t.label}
                </text>
              </g>
            );
          })}

          {/* Bars */}
          {chartData.map((d, i) => {
            const isSelected = d.year === selectedYear;
            const isHovered = hoveredIdx === i;
            const isPred = d.isPrediction;
            const isPart = d.isPartial;
            const barX = padding.left + i * slotWidth + (slotWidth - barWidth) / 2;
            const barHeight = Math.max((d.value / maxVal) * chartH, 6);
            const barY = padding.top + chartH - barHeight;

            let barFill = `url(#bar-inactive-${metric})`;
            if (isPart) {
              barFill = `url(#bar-partial-${metric})`;
            } else if (isPred) {
              barFill = `url(#bar-prediction-${metric})`;
            } else if (isSelected) {
              barFill = `url(#bar-gradient-${metric})`;
            } else if (isHovered) {
              barFill = religionColor;
            }

            return (
              <g
                key={d.year}
                style={{ cursor: 'pointer' }}
                onClick={() => onSelectYear && onSelectYear(d.year)}
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
              >
                {/* Value on top of bar */}
                <text
                  x={barX + barWidth / 2}
                  y={barY - 8}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="800"
                  fill={isSelected ? '#0f172a' : (isPart || isPred ? '#b45309' : '#64748b')}
                >
                  {formatCompact(d.value)}
                </text>

                {/* Background Clickable Target */}
                <rect
                  x={padding.left + i * slotWidth}
                  y={padding.top}
                  width={slotWidth}
                  height={chartH}
                  fill="transparent"
                />

                {/* Actual Bar */}
                <rect
                  x={barX}
                  y={barY}
                  width={barWidth}
                  height={barHeight}
                  rx="6"
                  ry="6"
                  fill={barFill}
                  stroke={isPart ? '#d97706' : (isPred ? religionColor : (isSelected ? religionColor : 'transparent'))}
                  strokeWidth={isPart || isPred ? '1.8' : (isSelected ? '2' : '0')}
                  strokeDasharray={isPart || isPred ? '4 3' : 'none'}
                  style={{
                    transition: 'all 200ms ease',
                    opacity: isPart ? (isHovered || isSelected ? 0.95 : 0.75) : (isPred ? (isHovered || isSelected ? 1 : 0.85) : 1),
                    filter: isSelected
                      ? `drop-shadow(0 4px 8px ${religionColor}45)`
                      : (isHovered ? 'drop-shadow(0 2px 5px rgba(0,0,0,0.15))' : 'none')
                  }}
                />

                {/* Year Label on X Axis */}
                <text
                  x={barX + barWidth / 2}
                  y={padding.top + chartH + 18}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight={isSelected ? '800' : '700'}
                  fill={isSelected ? religionColor : (isPart || isPred ? '#b45309' : '#475569')}
                >
                  {d.year}
                </text>

                {/* Penanda "Belum lengkap" atau "Proyeksi" di bawah tahun */}
                {isPart ? (
                  <g>
                    <rect
                      x={barX + barWidth / 2 - 28}
                      y={padding.top + chartH + 24}
                      width="56"
                      height="14"
                      rx="4"
                      fill="#fef3c7"
                      stroke="#f59e0b"
                      strokeWidth="0.8"
                    />
                    <text
                      x={barX + barWidth / 2}
                      y={padding.top + chartH + 34}
                      textAnchor="middle"
                      fontSize="7.5"
                      fontWeight="800"
                      fill="#b45309"
                    >
                      Belum lengkap
                    </text>
                  </g>
                ) : isPred ? (
                  <g>
                    <rect
                      x={barX + barWidth / 2 - 20}
                      y={padding.top + chartH + 24}
                      width="40"
                      height="14"
                      rx="4"
                      fill="#fef3c7"
                      stroke="#f59e0b"
                      strokeWidth="0.8"
                    />
                    <text
                      x={barX + barWidth / 2}
                      y={padding.top + chartH + 34}
                      textAnchor="middle"
                      fontSize="7.5"
                      fontWeight="800"
                      fill="#b45309"
                    >
                      Proyeksi
                    </text>
                  </g>
                ) : (
                  /* Selected Indicator Dot for historical */
                  isSelected && (
                    <circle
                      cx={barX + barWidth / 2}
                      cy={padding.top + chartH + 28}
                      r="3.5"
                      fill={religionColor}
                    />
                  )
                )}
              </g>
            );
          })}
        </svg>

        {/* Hover Tooltip Overlay */}
        {hoveredItem && (
          <div
            style={{
              position: 'absolute',
              left: `${((padding.left + hoveredIdx * slotWidth + slotWidth / 2) / width) * 100}%`,
              top: '4px',
              transform: 'translateX(-50%)',
              background: '#07281d',
              color: '#ffffff',
              padding: '8px 14px',
              borderRadius: '8px',
              fontSize: '0.74rem',
              fontWeight: 700,
              pointerEvents: 'none',
              whiteSpace: 'nowrap',
              boxShadow: '0 4px 14px rgba(0,0,0,0.25)',
              zIndex: 10,
              border: hoveredItem.isPartial || hoveredItem.isPrediction ? '1.5px solid #f59e0b' : '1px solid rgba(255,255,255,0.15)',
              textAlign: 'center'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', marginBottom: '2px' }}>
              <span style={{ color: '#93c5fd', fontSize: '0.72rem', fontWeight: 600 }}>
                Tahun {hoveredItem.year} &bull; {selectedProvinsi}
              </span>
              {hoveredItem.isPartial ? (
                <span style={{
                  background: '#fef3c7',
                  color: '#92400e',
                  fontSize: '0.62rem',
                  fontWeight: 800,
                  padding: '1px 6px',
                  borderRadius: '4px'
                }}>
                  BELUM LENGKAP
                </span>
              ) : hoveredItem.isPrediction ? (
                <span style={{
                  background: '#fef3c7',
                  color: '#92400e',
                  fontSize: '0.62rem',
                  fontWeight: 800,
                  padding: '1px 6px',
                  borderRadius: '4px'
                }}>
                  PROYEKSI
                </span>
              ) : (
                <span style={{
                  background: '#ecfdf5',
                  color: '#065f46',
                  fontSize: '0.62rem',
                  fontWeight: 700,
                  padding: '1px 6px',
                  borderRadius: '4px'
                }}>
                  RESMI
                </span>
              )}
            </div>

            <div style={{ color: '#ffffff', fontSize: '0.88rem', fontWeight: 800, marginTop: '2px' }}>
              {formatNumber(hoveredItem.value)} {metric === 'pemeluk' ? 'Jiwa' : `Unit ${rumahIbadahName}`}
            </div>

            {hoveredItem.isPartial ? (
              <div style={{ marginTop: '4px' }}>
                <div style={{ fontSize: '0.7rem', color: '#fef08a' }}>
                  ⚠️ Data belum lengkap ({hoveredItem.provinceCount} dari 34 provinsi)
                </div>
                <div style={{ fontSize: '0.68rem', color: '#cbd5e1', marginTop: '2px' }}>
                  Pertumbuhan YoY: -
                </div>
              </div>
            ) : (
              <div
                style={{
                  fontSize: '0.7rem',
                  color: hoveredItem.yoy > 0 ? '#86efac' : (hoveredItem.yoy < 0 ? '#fca5a5' : '#cbd5e1'),
                  marginTop: '3px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '3px'
                }}
              >
                {hoveredItem.yoy !== null && hoveredItem.yoy !== undefined ? (
                  <>
                    <IconTrendingUp size={12} />
                    <span>{hoveredItem.yoy > 0 ? '+' : ''}{hoveredItem.yoy.toFixed(2)}% vs thn sebelumnya</span>
                  </>
                ) : (
                  <span>Tahun Basis (Baseline 2021)</span>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <div style={{ textAlign: 'center', fontSize: '0.7rem', color: '#94a3b8', marginTop: '-4px' }}>
        *Klik salah satu batang untuk memilih tahun yang ingin dianalisis
      </div>
    </div>
  );
};

export default YearlyTrendBarChart;
