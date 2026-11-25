// File: src/components/ReligionFilterBar.jsx
// Fungsi: Bilah kontrol filter terpadu untuk memilih provinsi dan tahun data pada halaman publik tanpa reload.
// Dipakai oleh: DashboardPage.jsx, ReligionDetailPage.jsx.
import React from 'react';
import { isYearPartial } from '../services/dataService';
import { IconRotateCcw } from './Icons';

// Menampilkan barisan dropdown filter wilayah provinsi dan tahun data dengan indikator status tahun parsial.
// Input props: selectedWilayah, onSelectWilayah, selectedYear, onSelectYear, availableYears, defaultYear, allProvinces, onReset. Output: elemen filter bar.
const ReligionFilterBar = ({
  selectedWilayah = 'Semua',
  onSelectWilayah,
  selectedYear = 2025,
  onSelectYear,
  availableYears = [2026, 2025, 2024, 2023, 2022, 2021],
  defaultYear = 2025,
  allProvinces = [],
  onReset
}) => {
  const isPartial = isYearPartial(selectedYear);

  return (
    <div style={{ marginBottom: '22px' }}>
      <div
        className="card-kemenag"
        style={{
          padding: '14px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '14px',
          background: '#ffffff',
          boxShadow: 'var(--shadow-sm)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          {/* Dropdown Provinsi */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#475569' }}>
              PROVINSI:
            </span>
            <select
              value={selectedWilayah}
              onChange={(e) => onSelectWilayah && onSelectWilayah(e.target.value)}
              className="select-kemenag"
              style={{ minWidth: '220px' }}
              title="Pilih Wilayah / Provinsi"
            >
              <option value="Semua">Semua Provinsi (Nasional)</option>
              {allProvinces.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          {/* Dropdown Tahun Data */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#475569' }}>
              TAHUN:
            </span>
            <select
              value={selectedYear}
              onChange={(e) => onSelectYear && onSelectYear(Number(e.target.value))}
              className="select-kemenag"
              style={{ minWidth: '180px' }}
              title="Pilih Tahun Data"
            >
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr} {yr === defaultYear ? '(Lengkap)' : (isYearPartial(yr) ? '(belum lengkap)' : (yr === 2021 ? '(Baseline)' : ''))}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Tombol Reset Filter */}
        {onReset && (
          <button
            type="button"
            onClick={onReset}
            className="btn-filter-reset"
            style={{ fontSize: '0.8rem', padding: '6px 14px' }}
            title="Reset ke Nasional dan Tahun Lengkap Terakhir"
          >
            <IconRotateCcw size={14} color="#475569" />
            <span>Reset Filter</span>
          </button>
        )}
      </div>

      {/* Peringatan jika memilih tahun parsial */}
      {isPartial && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '0.82rem',
            color: '#b45309',
            background: '#fef3c7',
            padding: '10px 16px',
            borderRadius: '8px',
            border: '1px solid #fde68a',
            marginTop: '10px'
          }}
        >
          <span>
            ℹ️ Tahun {selectedYear} merupakan tahun berjalan (data sedang diinput bertahap oleh Admin). Pilih tahun {defaultYear} untuk melihat data lengkap.
          </span>
        </div>
      )}
    </div>
  );
};

export default ReligionFilterBar;
