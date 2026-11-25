// File: src/components/LineChart.jsx
// Fungsi: Grafik garis tren deret waktu tahunan (2021-2025) berbasis SVG murni dengan area gradien dan baseline dinamis.
// Dipakai oleh: TrendCharts.jsx.
import React, { useState, useMemo } from 'react';
import { formatNumber } from '../services/dataService';

// Komponen grafik garis SVG dengan kurva tren, titik data interaktif, dan format sumbu otomatis.
// Input props: title, sublabel, dataPoints, metric, height, lineColor, areaColor. Output: elemen grafik garis SVG.
const LineChart = ({
  title = '',
  sublabel = 'Jumlah Penduduk',
  yTicks: propYTicks,
  dataPoints = [
    { year: 2021, val: 240060900 },
    { year: 2022, val: 242580400 },
    { year: 2023, val: 245250180 },
    { year: 2024, val: 248002310 },
    { year: 2025, val: 250676496 }
  ],
  maxVal: propMaxVal,
  minVal: propMinVal,
  metric = 'pemeluk',
  height = 230,
  lineColor = '#059669',
  areaColor = '#10b981'
}) => {
  const [hoveredPoint, setHoveredPoint] = useState(null);

  const width = 500;
  const padding = { top: 22, right: 24, bottom: 34, left: 58 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;
  const baselineY = padding.top + chartH;

  // Sumbu Y dihitung dari tahun lengkap agar dinamika garis 2021-2025 tidak menjadi datar
  const completePoints = useMemo(() => {
    const valid = (dataPoints || []).filter((d) => !d.isPartial);
    return valid.length > 0 ? valid : (dataPoints || []);
  }, [dataPoints]);

  const vals = useMemo(() => {
    return completePoints
      .map((d) => (typeof d.val === 'number' ? d.val : Number(d.val) || 0));
  }, [completePoints]);

  const rawMax = vals.length ? Math.max(...vals) : 100;
  const rawMin = vals.length ? Math.min(...vals) : 0;
  const rawRange = rawMax - rawMin || 1;

  // Sumbu Y dihitung dari min/maks tahun lengkap dengan padding 10%
  const pad = rawRange * 0.10;
  const minVal = Math.max(0, rawMin - pad);
  const maxVal = rawMax + pad;
  const range = maxVal - minVal || 1;

  // Generate dynamic 5 ticks across calculated range
  const yTicks = useMemo(() => {
    const ticksCount = 5;
    const step = range / (ticksCount - 1);
    const result = [];
    for (let i = 0; i < ticksCount; i++) {
      const v = maxVal - (i * step);
      if (v >= 1_000_000) {
        const inM = v / 1_000_000;
        result.push(`${inM >= 10 ? inM.toFixed(0) : inM.toFixed(1)}M`);
      } else if (v >= 1_000) {
        result.push(Math.round(v).toLocaleString('id-ID'));
      } else {
        result.push(Math.round(v).toString());
      }
    }
    return result;
  }, [maxVal, range]);

  // Compute points and clamp within chart plot boundaries
  const numPoints = dataPoints.length;
  const points = useMemo(() => {
    return (dataPoints || []).map((d, i) => {
      const val = typeof d.val === 'number' ? d.val : Number(d.val) || 0;
      const rawX = padding.left + (i / Math.max(1, numPoints - 1)) * chartW;
      const rawY = baselineY - ((val - minVal) / range) * chartH;

      // Clamp points strictly inside plot area
      const x = Math.max(padding.left, Math.min(padding.left + chartW, rawX));
      const y = Math.max(padding.top, Math.min(baselineY, rawY));

      // Compute YoY percentage
      let yoy = d.yoy !== undefined ? Number(d.yoy) : null;
      if (yoy === null && i > 0) {
        const prevVal = typeof dataPoints[i - 1].val === 'number'
          ? dataPoints[i - 1].val
          : Number(dataPoints[i - 1].val) || 0;
        yoy = prevVal > 0 ? Number((((val - prevVal) / prevVal) * 100).toFixed(2)) : 0;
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
  }, [dataPoints, numPoints, chartW, chartH, baselineY, minVal, range, padding.left, padding.top]);

  // Unique ID for SVG clipPath and gradient per chart
  const chartId = useMemo(() => {
    const cleanTitle = (title || 'line').toLowerCase().replace(/[^a-z0-9]/g, '');
    return `chart-${cleanTitle}-${Math.random().toString(36).substring(2, 7)}`;
  }, [title]);

  const clipId = `clip-${chartId}`;
  const gradientId = `grad-${chartId}`;

  // Segments between points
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

  // Continuous path for closed area gradient
  const pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaD = points.length > 0
    ? `${pathD} L ${points[points.length - 1].x.toFixed(1)} ${baselineY.toFixed(1)} L ${points[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`
    : '';

  // Check for partial years
  const partialPoints = points.filter((p) => p.isPartial);
  const hasPartialPoint = partialPoints.length > 0;
  const partialYearsText = partialPoints.map((p) => p.year).join(', ');
  const partialProvincesText = partialPoints.length > 0 ? partialPoints[0].provinceCount : 0;

  return (
    <div className="card-kemenag" style={{ padding: '22px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
        <div>
          <h4 style={{ fontSize: '1.02rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
            {title}
          </h4>
          <span style={{ fontSize: '0.74rem', color: 'var(--text-subtle)', marginTop: '2px', display: 'block' }}>
            {sublabel}
          </span>
        </div>
        <span style={{ background: '#ecfdf5', color: '#065f46', fontSize: '0.7rem', fontWeight: 700, padding: '3px 8px', borderRadius: '6px' }}>
          {points.length > 0 ? `${points[0].year}–${points[points.length - 1].year}` : 'Periode Tren'}
        </span>
      </div>

      <div style={{ position: 'relative', width: '100%' }}>
        <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', overflow: 'hidden' }}>
          <defs>
            {/* Unique clipPath enclosing only the plot area */}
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
              <stop offset="100%" stopColor={areaColor} stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines & Y-labels */}
          {yTicks.map((label, idx) => {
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
                  strokeDasharray="3 3"
                />
                <text
                  x={padding.left - 10}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize="9.5"
                  fill="#94a3b8"
                  fontWeight="600"
                >
                  {label}
                </text>
              </g>
            );
          })}

          {/* Clipped Area Gradient and Line Segments */}
          <g clipPath={`url(#${clipId})`}>
            {/* Area Gradient Fill closed to plot baseline */}
            {areaD && (
              <path d={areaD} fill={`url(#${gradientId})`} />
            )}

            {/* Segments: Solid for complete years, dashed and faded leading to partial year */}
            {segments.map((seg, idx) => (
              <path
                key={idx}
                d={seg.d}
                fill="none"
                stroke={lineColor}
                strokeWidth="2.8"
                strokeDasharray={seg.isPartial ? '5 5' : 'none'}
                opacity={seg.isPartial ? 0.55 : 1}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
          </g>

          {/* X Axis Year Labels */}
          {points.map((p) => (
            <text
              key={p.year}
              x={p.x}
              y={height - 8}
              textAnchor="middle"
              fontSize="10"
              fill={p.isPartial ? '#b45309' : '#64748b'}
              fontWeight="700"
            >
              {p.year}
            </text>
          ))}

          {/* Data Points: Hollow for partial year, solid for complete years */}
          {points.map((p, idx) => {
            const isHovered = hoveredPoint && hoveredPoint.year === p.year;
            if (p.isPartial) {
              return (
                <g
                  key={idx}
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => setHoveredPoint(p)}
                  onMouseLeave={() => setHoveredPoint(null)}
                >
                  {/* Invisible hit target for smooth hover */}
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r="16"
                    fill="transparent"
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() => setHoveredPoint(p)}
                    onMouseLeave={() => setHoveredPoint(null)}
                  />
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={isHovered ? 7.5 : 6}
                    fill="none"
                    stroke={lineColor}
                    strokeWidth="1.5"
                    strokeDasharray="3 2"
                    opacity="0.4"
                  />
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r="4.2"
                    fill="#ffffff"
                    stroke={lineColor}
                    strokeWidth="2.4"
                    strokeDasharray="3 2"
                    style={{ transition: 'all 150ms ease' }}
                  />
                </g>
              );
            }

            return (
              <g
                key={idx}
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => setHoveredPoint(p)}
                onMouseLeave={() => setHoveredPoint(null)}
              >
                {/* Invisible hit target for smooth hover */}
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={16}
                  fill="transparent"
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => setHoveredPoint(p)}
                  onMouseLeave={() => setHoveredPoint(null)}
                />
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isHovered ? 8 : 6.5}
                  fill={lineColor}
                  opacity="0.16"
                  style={{ transition: 'r 150ms ease' }}
                />
                <circle
                  cx={p.x}
                  cy={p.y}
                  r="4.2"
                  fill="#ffffff"
                  stroke={lineColor}
                  strokeWidth="2.5"
                  style={{ transition: 'r 150ms ease' }}
                />
              </g>
            );
          })}
        </svg>

        {/* Hover Tooltip */}
        {hoveredPoint && (
          <div
            className="linechart-tooltip"
            style={{
              position: 'absolute',
              left: `${(hoveredPoint.x / width) * 100}%`,
              top: `${Math.max(10, hoveredPoint.y - 12)}px`,
              transform: 'translate(-50%, -100%)',
              background: '#07281d',
              color: '#ffffff',
              padding: '7px 12px',
              borderRadius: '8px',
              fontSize: '0.74rem',
              fontWeight: 800,
              pointerEvents: 'none',
              whiteSpace: 'nowrap',
              boxShadow: '0 4px 14px rgba(0,0,0,0.25)',
              zIndex: 10,
              border: '1px solid rgba(255,255,255,0.15)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <span>Tahun {hoveredPoint.year}</span>
              {hoveredPoint.yoy !== null && hoveredPoint.yoy !== undefined && (
                <span style={{ fontSize: '0.68rem', color: hoveredPoint.yoy >= 0 ? '#86efac' : '#fca5a5' }}>
                  {hoveredPoint.yoy > 0 ? `+${Number(hoveredPoint.yoy).toFixed(2)}%` : `${Number(hoveredPoint.yoy).toFixed(2)}%`}
                </span>
              )}
            </div>
            <div style={{ color: '#86efac', fontWeight: 900, marginTop: '2px', fontSize: '0.82rem' }}>
              {formatNumber(hoveredPoint.val)} {metric === 'pemeluk' ? 'Jiwa' : (metric === 'rumahIbadah' ? 'Unit' : '')}
            </div>
            {hoveredPoint.isPartial && (
              <div style={{ color: '#fef08a', fontSize: '0.68rem', fontWeight: 700, marginTop: '4px', borderTop: '1px solid rgba(255,255,255,0.2)', paddingTop: '3px' }}>
                ⚠️ Data belum lengkap ({hoveredPoint.provinceCount || 2} dari 34 provinsi)
              </div>
            )}
          </div>
        )}
      </div>

      {/* Catatan kecil di bawah grafik */}
      <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
        {hasPartialPoint && (
          <div style={{ fontSize: '0.72rem', color: '#b45309', fontWeight: 600 }}>
            * Tahun {partialYearsText}: data belum lengkap ({partialProvincesText} dari 34 provinsi)
          </div>
        )}
        {minVal > 0 && (
          <div style={{ fontSize: '0.70rem', color: '#94a3b8' }}>
            * Sumbu tidak dimulai dari nol untuk memperjelas dinamika tren
          </div>
        )}
      </div>
    </div>
  );
};

export default LineChart;
