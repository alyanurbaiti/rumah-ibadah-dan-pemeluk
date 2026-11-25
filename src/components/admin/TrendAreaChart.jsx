// File: src/components/admin/TrendAreaChart.jsx
// Fungsi: Komponen grafik area tren SVG interaktif untuk menampilkan tren 5 tahun penduduk atau rumah ibadah di panel admin.
// Dipakai oleh: AdminDashboardView.jsx.
import React, { useState, useMemo } from 'react';
import { formatNumber } from '../../services/dataService';
import { ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react';

// Menghitung batas interval sumbu Y dan titik tick yang rapi (nice numbers) agar label sumbu mudah dibaca.
// Input: minVal (number), maxVal (number), targetCount (number, default 5). Output: objek { min, max, ticks, range }.
function computeNiceTicks(minVal, maxVal, targetCount = 5) {
  if (minVal === maxVal) {
    const pad = minVal === 0 ? 10 : Math.abs(minVal) * 0.2;
    minVal = Math.max(0, minVal - pad);
    maxVal = maxVal + pad;
  }
  const range = maxVal - minVal || 1;
  const rawStep = range / (targetCount - 1);
  const safeRawStep = Math.max(1, rawStep);
  const mag = Math.pow(10, Math.floor(Math.log10(safeRawStep)));
  const residual = safeRawStep / mag;

  let niceStep = mag;
  if (residual > 5) niceStep = 10 * mag;
  else if (residual > 2) niceStep = 5 * mag;
  else if (residual > 1) niceStep = 2 * mag;

  const niceMin = Math.floor(minVal / niceStep) * niceStep;
  let niceMax = niceMin + niceStep * (targetCount - 1);
  if (niceMax < maxVal) {
    niceMax = Math.ceil(maxVal / niceStep) * niceStep;
  }

  const actualStep = (niceMax - niceMin) / (targetCount - 1) || niceStep;
  const ticks = [];
  for (let i = 0; i < targetCount; i++) {
    ticks.push(niceMin + i * actualStep);
  }
  return {
    min: niceMin,
    max: niceMax,
    ticks: ticks.reverse(), // Top to bottom
    range: niceMax - niceMin || 1
  };
}

// Menghasilkan path SVG kurva mulus (Catmull-Rom / Cardinal cubic Bezier spline) dari rangkaian titik koordinat.
// Input: points (array objek titik { x, y }). Output: string perintah path SVG 'M ... C ...'.
function getSplinePath(points) {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  if (points.length === 2) {
    return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)} L ${points[1].x.toFixed(1)} ${points[1].y.toFixed(1)}`;
  }

  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = i > 0 ? points[i - 1] : points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = i < points.length - 2 ? points[i + 2] : p2;

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

// Komponen grafik area SVG tren multi-tahun dengan tooltip hover, indikator data parsial, dan garis sumbu Y.
// Input props: title, subtitle, badgeText, dataPoints, unit, unitFormat, color, areaColor, height, note. Output: elemen kartu grafik tren.
export default function TrendAreaChart({
  title = '',
  subtitle = '',
  badgeText = '5 Tahun Terakhir',
  dataPoints = [],
  unit = 'Jiwa',
  unitFormat = 'millions', // 'millions' | 'thousands' | 'auto'
  color = '#059669',
  areaColor = '#10b981',
  height = 270,
  note = '* Sumbu Y tidak dimulai dari nol untuk memperjelas dinamika tren'
}) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const width = 560;
  const padding = { top: 20, right: 28, bottom: 38, left: 68 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;

  // Extract numerical values
  const vals = useMemo(() => {
    return dataPoints.map(d => (typeof d.val === 'number' ? d.val : Number(d.val) || 0));
  }, [dataPoints]);

  const rawMin = vals.length ? Math.min(...vals) : 0;
  const rawMax = vals.length ? Math.max(...vals) : 100;

  // Compute ticks
  const { min: yMin, max: yMax, ticks: yTicks, range: yRange } = useMemo(() => {
    return computeNiceTicks(rawMin, rawMax, 5);
  }, [rawMin, rawMax]);

  // Format tick labels
  const formatTickLabel = (val) => {
    if (unitFormat === 'millions') {
      const inM = val / 1_000_000;
      const rounded = inM % 1 === 0 ? inM.toFixed(0) : inM.toFixed(1);
      return `${rounded}M`;
    }
    if (unitFormat === 'thousands') {
      return Math.round(val).toLocaleString('id-ID');
    }
    if (unitFormat === 'auto') {
      if (val >= 1_000_000) {
        const inM = val / 1_000_000;
        const rounded = inM % 1 === 0 ? inM.toFixed(0) : inM.toFixed(1);
        return `${rounded}M`;
      }
      return Math.round(val).toLocaleString('id-ID');
    }
    return Math.round(val).toLocaleString('id-ID');
  };

  // Map coordinates
  const numPoints = dataPoints.length;
  const points = useMemo(() => {
    return dataPoints.map((d, i) => {
      const val = typeof d.val === 'number' ? d.val : Number(d.val) || 0;
      const rawX = padding.left + (i / Math.max(1, numPoints - 1)) * chartW;
      const rawY = padding.top + chartH - ((val - yMin) / yRange) * chartH;
      const x = Math.max(padding.left, Math.min(padding.left + chartW, rawX));
      const y = Math.max(padding.top, Math.min(padding.top + chartH, rawY));

      // Compute YoY
      let yoy = d.yoy !== undefined ? Number(d.yoy) : null;
      if (yoy === null && i > 0) {
        const prev = typeof dataPoints[i - 1].val === 'number' ? dataPoints[i - 1].val : Number(dataPoints[i - 1].val) || 0;
        yoy = prev > 0 ? Number((((val - prev) / prev) * 100).toFixed(2)) : 0;
      }

      const isPartial = !!d.isPartial;
      const provinceCount = d.provinceCount !== undefined ? d.provinceCount : (isPartial ? 2 : 34);

      return {
        ...d,
        val,
        yoy,
        x,
        y,
        isPartial,
        provinceCount
      };
    });
  }, [dataPoints, yMin, yRange, chartW, chartH, padding.left, padding.top, numPoints]);

  // Unique clipPath ID per chart
  const clipId = useMemo(() => {
    return `trend-clip-${title.replace(/[^a-zA-Z0-9]/g, '')}-${color.replace('#', '')}-${Math.random().toString(36).slice(2, 6)}`;
  }, [title, color]);

  // SVG segments (dashed for partial year)
  const segments = useMemo(() => {
    const segs = [];
    for (let i = 0; i < points.length - 1; i++) {
      const p1 = points[i];
      const p2 = points[i + 1];
      segs.push({
        p1,
        p2,
        isPartial: !!p2.isPartial,
        d: `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} L ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`
      });
    }
    return segs;
  }, [points]);

  // Continuous spline or polyline for area fill
  const pathD = useMemo(() => {
    if (points.some(p => p.isPartial)) {
      return points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    }
    return getSplinePath(points);
  }, [points]);

  const areaD = useMemo(() => {
    if (points.length === 0) return '';
    const lastX = points[points.length - 1].x;
    const firstX = points[0].x;
    const bottomY = padding.top + chartH;
    return `${pathD} L ${lastX.toFixed(1)} ${bottomY.toFixed(1)} L ${firstX.toFixed(1)} ${bottomY.toFixed(1)} Z`;
  }, [pathD, points, padding.top, chartH]);

  const gradientId = useMemo(() => {
    return `trend-area-grad-${title.replace(/[^a-zA-Z0-9]/g, '')}-${color.replace('#', '')}`;
  }, [title, color]);

  const hoveredItem = hoveredIdx !== null ? points[hoveredIdx] : null;
  const partialPoints = points.filter(p => p.isPartial);

  if (!dataPoints || dataPoints.length === 0) {
    return (
      <div className="admin-trend-card">
        <div className="admin-trend-header">
          <div className="admin-trend-titles">
            <h3 className="admin-trend-title">{title}</h3>
            {subtitle && <p className="admin-trend-subtitle">{subtitle}</p>}
          </div>
          {badgeText && <span className="admin-trend-badge">{badgeText}</span>}
        </div>
        <div style={{ height: '240px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8', fontSize: '0.88rem' }}>
          Tidak ada data untuk kombinasi filter ini.
        </div>
      </div>
    );
  }

  return (
    <div className="admin-trend-card">
      {/* Card Header */}
      <div className="admin-trend-header">
        <div className="admin-trend-titles">
          <h3 className="admin-trend-title">{title}</h3>
          {subtitle && <p className="admin-trend-subtitle">{subtitle}</p>}
        </div>
        {badgeText && (
          <span className="admin-trend-badge">{badgeText}</span>
        )}
      </div>

      {/* Chart Canvas Area */}
      <div className="admin-trend-svg-container">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="admin-trend-svg"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <clipPath id={clipId}>
              <rect
                x={padding.left}
                y={padding.top}
                width={chartW}
                height={chartH}
              />
            </clipPath>

            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={areaColor} stopOpacity="0.32" />
              <stop offset="70%" stopColor={areaColor} stopOpacity="0.08" />
              <stop offset="100%" stopColor={areaColor} stopOpacity="0.0" />
            </linearGradient>

            <filter id={`shadow-${gradientId}`} x="-10%" y="-10%" width="120%" height="120%">
              <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor={color} floodOpacity="0.2" />
            </filter>
          </defs>

          {/* Horizontal Gridlines & Y-Axis Labels */}
          {yTicks.map((tickVal, idx) => {
            const y = padding.top + (idx / Math.max(1, yTicks.length - 1)) * chartH;
            return (
              <g key={`ytick-${idx}`}>
                <line
                  x1={padding.left}
                  y1={y}
                  x2={width - padding.right}
                  y2={y}
                  stroke="#eef2f6"
                  strokeWidth="1.2"
                  strokeDasharray="4 4"
                />
                <text
                  x={padding.left - 12}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="#94a3b8"
                  fontWeight="600"
                >
                  {formatTickLabel(tickVal)}
                </text>
              </g>
            );
          })}

          {/* Clipped Area Gradient and Line Segments */}
          <g clipPath={`url(#${clipId})`}>
            {/* Area Gradient */}
            {areaD && (
              <path
                d={areaD}
                fill={`url(#${gradientId})`}
                pointerEvents="none"
              />
            )}

            {/* Segments: Solid for complete years, dashed and faded leading to partial year */}
            {segments.map((seg, idx) => (
              <path
                key={`seg-${idx}`}
                d={seg.d}
                fill="none"
                stroke={color}
                strokeWidth="3.2"
                strokeDasharray={seg.isPartial ? '5 5' : 'none'}
                opacity={seg.isPartial ? 0.55 : 1}
                strokeLinecap="round"
                strokeLinejoin="round"
                filter={`url(#shadow-${gradientId})`}
              />
            ))}
          </g>

          {/* X-Axis Year Labels */}
          {points.map((p, idx) => (
            <text
              key={`x-lbl-${p.year || idx}`}
              x={p.x}
              y={height - 10}
              textAnchor="middle"
              fontSize="12"
              fill={p.isPartial ? '#b45309' : (hoveredIdx === idx ? '#0f172a' : '#64748b')}
              fontWeight={hoveredIdx === idx ? '800' : '700'}
            >
              {p.year}
            </text>
          ))}

          {/* Interactive Hover Zones & Points */}
          {points.map((p, idx) => {
            const isHovered = hoveredIdx === idx;
            const sliceW = chartW / numPoints;
            const sliceX = p.x - sliceW / 2;

            return (
              <g
                key={`pt-${p.year || idx}`}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                style={{ cursor: 'pointer' }}
              >
                {/* Invisible vertical hover column */}
                <rect
                  x={sliceX}
                  y={padding.top}
                  width={sliceW}
                  height={chartH}
                  fill="transparent"
                />

                {/* Subtle vertical indicator line on hover */}
                {isHovered && (
                  <line
                    x1={p.x}
                    y1={padding.top}
                    x2={p.x}
                    y2={padding.top + chartH}
                    stroke={color}
                    strokeWidth="1.2"
                    strokeDasharray="2 2"
                    opacity="0.45"
                    pointerEvents="none"
                  />
                )}

                {/* Outer halo ring on hover */}
                {isHovered && (
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r="10"
                    fill={color}
                    opacity="0.18"
                    pointerEvents="none"
                  />
                )}

                {/* Circle point: Hollow for partial year, solid for complete years */}
                {p.isPartial ? (
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={isHovered ? 6.5 : 5}
                    fill="#ffffff"
                    stroke={color}
                    strokeWidth={isHovered ? 3.5 : 2.8}
                    strokeDasharray="3 2"
                    style={{ transition: 'all 120ms ease' }}
                  />
                ) : (
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={isHovered ? 6.5 : 5}
                    fill="#ffffff"
                    stroke={color}
                    strokeWidth={isHovered ? 3.5 : 2.8}
                    style={{ transition: 'all 120ms ease' }}
                  />
                )}
              </g>
            );
          })}
        </svg>

        {/* Floating Tooltip */}
        {hoveredItem && (
          <div
            className="admin-trend-tooltip"
            style={{
              left: `${Math.min(84, Math.max(16, (hoveredItem.x / width) * 100))}%`,
              top: `${Math.max(10, hoveredItem.y - 14)}px`
            }}
          >
            <div className="tooltip-year">Tahun {hoveredItem.year}</div>
            <div className="tooltip-value-row">
              <span className="tooltip-value-dot" style={{ backgroundColor: color }} />
              <span className="tooltip-value-text">
                {formatNumber(hoveredItem.val)} {unit}
              </span>
            </div>
            {hoveredItem.yoy !== null && (
              <div className="tooltip-yoy-row">
                <span className="tooltip-yoy-label">Pertumbuhan YoY:</span>
                {hoveredItem.yoy === 0 ? (
                  <span className="tooltip-yoy-val yoy-neutral">
                    <Minus size={11} /> 0.0%
                  </span>
                ) : hoveredItem.yoy > 0 ? (
                  <span className="tooltip-yoy-val yoy-up">
                    <ArrowUpRight size={11} /> +{hoveredItem.yoy.toFixed(2)}%
                  </span>
                ) : (
                  <span className="tooltip-yoy-val yoy-down">
                    <ArrowDownRight size={11} /> {hoveredItem.yoy.toFixed(2)}%
                  </span>
                )}
              </div>
            )}
            {hoveredItem.isPartial && (
              <div style={{ color: '#b45309', fontSize: '0.74rem', fontWeight: 700, marginTop: '6px', borderTop: '1px solid #e2e8f0', paddingTop: '4px' }}>
                ⚠️ Data belum lengkap ({hoveredItem.provinceCount || 2} dari 34 provinsi)
              </div>
            )}
            {hoveredIdx === 0 && !hoveredItem.isPartial && (
              <div className="tooltip-basis-tag">Tahun Awal (Basis)</div>
            )}
          </div>
        )}
      </div>

      {/* Footnotes */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
        {partialPoints.length > 0 && (
          <div className="admin-trend-footnote" style={{ color: '#b45309', fontWeight: 600 }}>
            * Tahun {partialPoints.map(p => p.year).join(', ')}: data belum lengkap ({partialPoints[0].provinceCount} dari 34 provinsi)
          </div>
        )}
        {note && (
          <div className="admin-trend-footnote">
            {note}
          </div>
        )}
      </div>
    </div>
  );
}
