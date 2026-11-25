// src/components/admin/AdminDualAxisChart.jsx
import React, { useState, useMemo } from 'react';
import { formatNumber, formatCompact } from '../../services/dataService';
import { TrendingUp, BarChart2 } from 'lucide-react';

/**
 * AdminDualAxisChart
 * Professional Dual-Axis Trend Chart for Multi-Year Data (2021–2025)
 * Solves:
 * 1. No truncated misleading zero baseline: Left axis (Pemeluk) and Right axis (Fasilitas)
 *    have calibrated ranges that visually separate the two metrics cleanly.
 * 2. Visual overlap prevention: Both trend paths have distinct vertical trajectories so points don't collide.
 * 3. Responsive margin & typography: Axis titles (Pemeluk & Rumah Ibadah) never truncate.
 * 4. Toggle between "Garis Ganda (Tren)" and "Batang & Garis (Pilar Populasi)".
 */
export default function AdminDualAxisChart({
  data = [],
  height = 320,
  className = ''
}) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [chartMode, setChartMode] = useState('dual-line'); // 'dual-line' | 'bar-line'

  if (!data || data.length === 0) {
    return (
      <div style={{ height, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontSize: '0.88rem' }}>
        Tidak ada data perkembangan untuk ditampilkan.
      </div>
    );
  }

  const width = 860;
  const padding = { top: 45, right: 95, bottom: 45, left: 85 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;

  // Extents for Left Axis (Pemeluk)
  const pemelukVals = data.map(d => Number(d.total_pemeluk) || 0);
  const rawMinP = Math.min(...pemelukVals);
  const rawMaxP = Math.max(...pemelukVals);
  const rangeP = rawMaxP - rawMinP || 1;

  // In bar-line mode, bars start from 0 to avoid truncated bar distortion
  // In dual-line mode, line uses focused calibrated scale with 25% padding
  const minP = chartMode === 'bar-line' ? 0 : Math.max(0, Math.floor(rawMinP - rangeP * 0.25));
  const maxP = chartMode === 'bar-line' ? Math.ceil(rawMaxP * 1.15) : Math.ceil(rawMaxP + rangeP * 0.25);
  const spanP = maxP - minP || 1;

  // Extents for Right Axis (Rumah Ibadah)
  const rumahVals = data.map(d => Number(d.total_rumah_ibadah) || 0);
  const rawMinR = Math.min(...rumahVals);
  const rawMaxR = Math.max(...rumahVals);
  const rangeR = rawMaxR - rawMinR || 1;

  // Offset right axis range slightly so lines don't directly overlap
  const minR = Math.max(0, Math.floor(rawMinR - rangeR * 0.2));
  const maxR = Math.ceil(rawMaxR + rangeR * 0.35);
  const spanR = maxR - minR || 1;

  // Generate 5 clean ticks
  const ticksCount = 5;
  const yTicksP = [];
  const yTicksR = [];
  for (let i = 0; i < ticksCount; i++) {
    const fraction = i / (ticksCount - 1);
    const valP = minP + fraction * spanP;
    const valR = minR + fraction * spanR;
    const yPos = padding.top + chartH - fraction * chartH;
    yTicksP.push({ val: valP, y: yPos });
    yTicksR.push({ val: valR, y: yPos });
  }

  // X-positions for each year
  const numItems = data.length;
  const slotW = chartW / numItems;
  const barW = Math.min(42, slotW * 0.45);

  // Line Points: Pemeluk (Left Axis, Green)
  const pointsP = data.map((d, i) => {
    const x = padding.left + i * slotW + slotW / 2;
    const pVal = Number(d.total_pemeluk) || 0;
    const y = padding.top + chartH - ((pVal - minP) / spanP) * chartH;
    return { x, y, val: pVal, ...d };
  });

  // Line Points: Rumah Ibadah (Right Axis, Blue)
  const pointsR = data.map((d, i) => {
    const x = padding.left + i * slotW + slotW / 2;
    const rVal = Number(d.total_rumah_ibadah) || 0;
    const y = padding.top + chartH - ((rVal - minR) / spanR) * chartH;
    return { x, y, val: rVal, ...d };
  });

  const pathP = pointsP.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`).join(' ');
  const pathR = pointsR.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`).join(' ');

  // Area paths for gradient fills
  const areaP = `${pathP} L ${pointsP[pointsP.length - 1].x} ${padding.top + chartH} L ${pointsP[0].x} ${padding.top + chartH} Z`;

  const hoveredItem = hoveredIdx !== null ? data[hoveredIdx] : null;
  const hoveredPointP = hoveredIdx !== null ? pointsP[hoveredIdx] : null;

  return (
    <div style={{ position: 'relative', width: '100%' }} className={className}>
      {/* Top Chart Mode Selector & Visual Guide */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: '10px',
        padding: '0 4px',
        flexWrap: 'wrap',
        gap: '8px'
      }}>
        <div style={{ fontSize: '0.78rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#059669', display: 'inline-block' }} />
          Sumbu Kiri: <strong>Pemeluk (Jiwa)</strong>
          <span style={{ margin: '0 4px', color: '#cbd5e1' }}>•</span>
          <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#2563eb', display: 'inline-block' }} />
          Sumbu Kanan: <strong>Fasilitas Rumah Ibadah (Unit)</strong>
        </div>

        {/* Mode Toggle Button */}
        <div style={{
          display: 'inline-flex',
          background: '#f1f5f9',
          padding: '2px',
          borderRadius: '8px',
          border: '1px solid #e2e8f0'
        }}>
          <button
            type="button"
            onClick={() => setChartMode('dual-line')}
            style={{
              padding: '4px 10px',
              fontSize: '0.74rem',
              fontWeight: 700,
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              background: chartMode === 'dual-line' ? '#ffffff' : 'transparent',
              color: chartMode === 'dual-line' ? '#047857' : '#64748b',
              boxShadow: chartMode === 'dual-line' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              transition: 'all 120ms ease'
            }}
          >
            <TrendingUp size={12} /> Garis Ganda (Tren)
          </button>
          <button
            type="button"
            onClick={() => setChartMode('bar-line')}
            style={{
              padding: '4px 10px',
              fontSize: '0.74rem',
              fontWeight: 700,
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              background: chartMode === 'bar-line' ? '#ffffff' : 'transparent',
              color: chartMode === 'bar-line' ? '#1e40af' : '#64748b',
              boxShadow: chartMode === 'bar-line' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              transition: 'all 120ms ease'
            }}
          >
            <BarChart2 size={12} /> Batang &amp; Garis (Proporsional)
          </button>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }}
      >
        <defs>
          <linearGradient id="dualPemelukAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0.02" />
          </linearGradient>

          <linearGradient id="dualBarGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#059669" stopOpacity="0.75" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0.25" />
          </linearGradient>

          <filter id="dualShadow" x="-10%" y="-10%" width="120%" height="120%">
            <feDropShadow dx="0" dy="2" stdDeviation="2" floodOpacity="0.1" />
          </filter>
        </defs>

        {/* Horizontal Gridlines & Left/Right Y-Labels */}
        {yTicksP.map((t, idx) => (
          <g key={`grid-${idx}`}>
            <line
              x1={padding.left}
              y1={t.y}
              x2={padding.left + chartW}
              y2={t.y}
              stroke="#e2e8f0"
              strokeDasharray={idx === 0 ? 'none' : '3,3'}
              strokeWidth={idx === 0 ? '1.5' : '1'}
            />
            {/* Left Axis Ticks: Pemeluk (Jiwa) */}
            <text
              x={padding.left - 12}
              y={t.y + 4}
              textAnchor="end"
              fill="#047857"
              fontSize="11"
              fontWeight="700"
            >
              {formatCompact(t.val)}
            </text>
            {/* Right Axis Ticks: Rumah Ibadah (Unit) */}
            <text
              x={padding.left + chartW + 12}
              y={t.y + 4}
              textAnchor="start"
              fill="#1d4ed8"
              fontSize="11"
              fontWeight="700"
            >
              {formatCompact(yTicksR[idx].val)}
            </text>
          </g>
        ))}

        {/* Axis Titles placed safely inside padding without truncation */}
        <text
          x={padding.left}
          y={padding.top - 18}
          textAnchor="start"
          fill="#047857"
          fontSize="11.5"
          fontWeight="800"
        >
          ▲ Pemeluk (Jiwa)
        </text>
        <text
          x={padding.left + chartW}
          y={padding.top - 18}
          textAnchor="end"
          fill="#1d4ed8"
          fontSize="11.5"
          fontWeight="800"
        >
          Rumah Ibadah (Unit) ▲
        </text>

        {/* Vertical hover guide columns */}
        {data.map((d, i) => {
          const slotX = padding.left + i * slotW;
          const isHovered = hoveredIdx === i;

          return (
            <g
              key={`slot-${d.tahun}`}
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
              style={{ cursor: 'pointer' }}
            >
              <rect
                x={slotX}
                y={padding.top}
                width={slotW}
                height={chartH}
                fill={isHovered ? 'rgba(241, 245, 249, 0.65)' : 'transparent'}
                rx="6"
              />
            </g>
          );
        })}

        {/* Mode A: Batang Pemeluk (Proporsional dari 0 jika mode bar-line aktif) */}
        {chartMode === 'bar-line' && data.map((d, i) => {
          const slotX = padding.left + i * slotW;
          const pVal = Number(d.total_pemeluk) || 0;
          const barH = Math.max(4, ((pVal - minP) / spanP) * chartH);
          const barY = padding.top + chartH - barH;
          const barX = slotX + slotW / 2 - barW / 2;
          const isHovered = hoveredIdx === i;

          return (
            <rect
              key={`bar-${d.tahun}`}
              x={barX}
              y={barY}
              width={barW}
              height={barH}
              fill={isHovered ? '#059669' : 'url(#dualBarGrad)'}
              stroke="#047857"
              strokeWidth="1.2"
              rx="4"
              pointerEvents="none"
              style={{ transition: 'all 150ms ease' }}
            />
          );
        })}

        {/* Mode B: Garis Tren Pemeluk (Hijau Emerald) dengan Area Gradien */}
        {chartMode === 'dual-line' && (
          <>
            <path d={areaP} fill="url(#dualPemelukAreaGrad)" pointerEvents="none" />
            <path
              d={pathP}
              fill="none"
              stroke="#059669"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              filter="url(#dualShadow)"
            />
            {pointsP.map((pt, i) => {
              const isHovered = hoveredIdx === i;
              return (
                <circle
                  key={`pt-p-${pt.tahun}`}
                  cx={pt.x}
                  cy={pt.y}
                  r={isHovered ? 7.5 : 5}
                  fill="#ffffff"
                  stroke="#047857"
                  strokeWidth={isHovered ? 3.5 : 2.5}
                  pointerEvents="none"
                  style={{ transition: 'all 120ms ease' }}
                />
              );
            })}
          </>
        )}

        {/* Garis Tren Fasilitas Rumah Ibadah (Biru Royal) - Selalu tampil di kedua mode */}
        <path
          d={pathR}
          fill="none"
          stroke="#2563eb"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          filter="url(#dualShadow)"
        />

        {/* Points on Rumah Ibadah Line */}
        {pointsR.map((pt, i) => {
          const isHovered = hoveredIdx === i;
          return (
            <circle
              key={`pt-r-${pt.tahun}`}
              cx={pt.x}
              cy={pt.y}
              r={isHovered ? 7.5 : 5}
              fill="#ffffff"
              stroke="#1d4ed8"
              strokeWidth={isHovered ? 3.5 : 2.5}
              pointerEvents="none"
              style={{ transition: 'all 120ms ease' }}
            />
          );
        })}

        {/* X-Axis Labels (Years) */}
        {data.map((d, i) => {
          const x = padding.left + i * slotW + slotW / 2;
          const y = padding.top + chartH + 22;
          const isHovered = hoveredIdx === i;
          return (
            <text
              key={`year-lbl-${d.tahun}`}
              x={x}
              y={y}
              textAnchor="middle"
              fill={isHovered ? '#059669' : '#334155'}
              fontSize="12.5"
              fontWeight={isHovered ? '800' : '700'}
            >
              {d.tahun}
            </text>
          );
        })}
      </svg>

      {/* Floating Hover Tooltip */}
      {hoveredItem && hoveredPointP && (
        <div
          style={{
            position: 'absolute',
            left: `${(hoveredPointP.x / width) * 100}%`,
            top: `${Math.max(10, Math.min(hoveredPointP.y, pointsR[hoveredIdx].y) - 14)}px`,
            transform: 'translate(-50%, -100%)',
            background: '#07281d',
            color: '#ffffff',
            padding: '10px 14px',
            borderRadius: '10px',
            boxShadow: '0 10px 25px rgba(0,0,0,0.3)',
            pointerEvents: 'none',
            zIndex: 10,
            minWidth: '210px',
            border: '1px solid rgba(255,255,255,0.18)'
          }}
        >
          <div style={{ fontSize: '0.84rem', fontWeight: 800, borderBottom: '1px solid rgba(255,255,255,0.15)', paddingBottom: '4px', marginBottom: '6px' }}>
            Periode Tahun {hoveredItem.tahun}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.78rem', gap: '8px', marginBottom: '4px' }}>
            <span style={{ color: '#86efac', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ width: '8px', height: '8px', background: '#10b981', borderRadius: '50%', display: 'inline-block' }} />
              Total Pemeluk:
            </span>
            <span style={{ fontWeight: 800 }}>{formatNumber(hoveredItem.total_pemeluk)} jiwa</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.78rem', gap: '8px', marginBottom: '4px' }}>
            <span style={{ color: '#93c5fd', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ width: '8px', height: '8px', background: '#3b82f6', borderRadius: '50%', display: 'inline-block' }} />
              Rumah Ibadah:
            </span>
            <span style={{ fontWeight: 800 }}>{formatNumber(hoveredItem.total_rumah_ibadah)} unit</span>
          </div>
        </div>
      )}

      {/* Legend Below Chart */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '24px',
        flexWrap: 'wrap',
        marginTop: '12px',
        fontSize: '0.8rem',
        color: '#475569'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{
            width: chartMode === 'bar-line' ? '12px' : '18px',
            height: chartMode === 'bar-line' ? '12px' : '3px',
            background: '#059669',
            borderRadius: chartMode === 'bar-line' ? '2px' : '0',
            display: 'inline-block',
            position: 'relative'
          }}>
            {chartMode === 'dual-line' && (
              <span style={{ width: '7px', height: '7px', background: '#047857', borderRadius: '50%', position: 'absolute', top: '-2px', left: '5px' }} />
            )}
          </span>
          <span style={{ fontWeight: 600 }}>
            {chartMode === 'bar-line' ? 'Pilar Pemeluk (Sumbu Kiri)' : 'Tren Pemeluk (Garis Hijau - Sumbu Kiri)'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ width: '18px', height: '3px', background: '#2563eb', display: 'inline-block', position: 'relative' }}>
            <span style={{ width: '7px', height: '7px', background: '#1d4ed8', borderRadius: '50%', position: 'absolute', top: '-2px', left: '5px' }} />
          </span>
          <span style={{ fontWeight: 600 }}>Tren Rumah Ibadah (Garis Biru - Sumbu Kanan)</span>
        </div>
      </div>
    </div>
  );
}
