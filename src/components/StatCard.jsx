// File: src/components/StatCard.jsx
// Fungsi: Kartu ringkasan statistik metrik publik dengan garis aksen warna, angka utama, subnilai, dan persentase pertumbuhan.
// Dipakai oleh: DashboardPage.jsx, ReligionDetailPage.jsx.
import React from 'react';
import { IconTrendingUp, IconTrendingDown } from './Icons';
import { formatPercent } from '../services/dataService';

// Menampilkan kartu statistik metrik tunggal dengan indikator tren naik/turun dan warna aksen agama.
// Input props: title, value, subvalue, growth, growthLabel, icon, accentColor, description, badgeText. Output: elemen kartu stat.
const StatCard = ({
  title,
  value,
  subvalue,
  growth = null,
  growthLabel = 'vs tahun sebelumnya',
  icon,
  accentColor = '#059669',
  description,
  badgeText = null
}) => {
  const isPositive = growth !== null && Number(growth) >= 0;

  return (
    <div
      className="card stat-card"
      style={{
        borderTop: `4px solid ${accentColor}`,
        boxShadow: 'var(--shadow-sm)'
      }}
    >
      <div>
        <div className="stat-header">
          <span className="stat-title">{title}</span>
          <div
            className="stat-icon"
            style={{
              background: `${accentColor}18`,
              color: accentColor
            }}
          >
            {icon}
          </div>
        </div>

        <div className="stat-value" style={{ color: '#0f172a' }}>
          {value}
        </div>

        {subvalue && (
          <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-subtle)', marginBottom: '8px' }}>
            {subvalue}
          </div>
        )}
      </div>

      <div className="stat-footer">
        {growth !== null ? (
          <div className={`trend-indicator ${isPositive ? 'trend-up' : 'trend-down'}`}>
            {isPositive ? <IconTrendingUp size={14} /> : <IconTrendingDown size={14} />}
            <span>{formatPercent(growth)}</span>
          </div>
        ) : null}

        {growthLabel && (
          <span style={{ fontSize: '0.78rem', color: 'var(--text-subtle)' }}>
            {growthLabel}
          </span>
        )}

        {badgeText && (
          <span
            style={{
              marginLeft: 'auto',
              fontSize: '0.72rem',
              fontWeight: 700,
              padding: '2px 8px',
              borderRadius: '9999px',
              background: '#f1f5f9',
              color: '#475569'
            }}
          >
            {badgeText}
          </span>
        )}

        {description && !growthLabel && (
          <span style={{ fontSize: '0.78rem', color: 'var(--text-subtle)' }}>
            {description}
          </span>
        )}
      </div>
    </div>
  );
};

export default StatCard;
