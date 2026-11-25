// File: src/components/ProvinceTable.jsx
// Fungsi: Tabel persebaran 34 provinsi dengan pemilahan data (sorting), penyorotan kolom agama aktif, dan tombol ekspor CSV.
// Dipakai oleh: DashboardPage.jsx, ReligionDetailPage.jsx.
import React, { useState, useMemo } from 'react';
import { RELIGIONS } from '../data/religionConfig';
import { useData } from '../context/DataContext';
import CsvExportButton from './CsvExportButton';
import {
  getProvincesRanking,
  getReligionSummary,
  formatNumber
} from '../services/dataService';

// Menampilkan tabel peringkat provinsi se-Indonesia dengan pencarian nama, filter metrik, dan ekspor spreadsheet.
// Input props: selectedAgama, selectedYear, selectedWilayah, onSelectWilayah, onSelectProvince, allProvinces, navigate. Output: kartu tabel data provinsi.
const ProvinceTable = ({
  selectedAgama = 'all',
  selectedYear = 2025,
  selectedWilayah = 'Semua',
  onSelectWilayah,
  onSelectProvince,
  allProvinces = [],
  navigate
}) => {
  const { dataVersion } = useData();
  const [tableSearch, setTableSearch] = useState('');
  const [tableMetric, setTableMetric] = useState('rumahIbadah'); // 'rumahIbadah' | 'pemeluk'

  const isAll = !selectedAgama || selectedAgama === 'all';

  const activeReligion = useMemo(() => {
    if (isAll) return null;
    return RELIGIONS.find((r) => r.id === selectedAgama || r.slug === selectedAgama) || {
      id: selectedAgama,
      name: selectedAgama.charAt(0).toUpperCase() + selectedAgama.slice(1),
      color: '#059669',
      rumahIbadahName: 'Rumah Ibadah'
    };
  }, [selectedAgama, isAll]);

  // Total nasional agama aktif untuk menghitung Porsi Nasional (%)
  const nationalAgamaTotal = useMemo(() => {
    if (isAll) return 0;
    const summary = getReligionSummary(activeReligion.id, selectedYear, 'Semua');
    return tableMetric === 'rumahIbadah' ? (summary.rumahIbadah || 0) : (summary.pemeluk || 0);
  }, [isAll, activeReligion, selectedYear, tableMetric, dataVersion]);

  // Data ranking provinsi
  const provincesList = useMemo(() => {
    return getProvincesRanking(selectedYear, tableSearch, selectedWilayah, isAll ? 'all' : activeReligion.id, tableMetric);
  }, [selectedYear, tableSearch, selectedWilayah, isAll, activeReligion, tableMetric, dataVersion]);

  // Headers untuk CSV
  const csvHeaders = useMemo(() => {
    const base = ['Kode Wilayah', 'Provinsi', 'Gugus Wilayah', 'Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu'];
    if (!isAll) {
      const relName = activeReligion?.name || 'Agama';
      const metricLabel = tableMetric === 'rumahIbadah' ? `Total ${relName}` : `Pemeluk ${relName}`;
      return [...base, metricLabel, 'Porsi Nasional (%)'];
    }
    return [...base, 'Total Fasilitas', 'Total Penduduk'];
  }, [isAll, activeReligion, tableMetric]);

  // Rows untuk CSV
  const csvRows = useMemo(() => {
    return provincesList.map((p) => {
      const base = [
        p.kodeWilayah || '',
        p.provinsi,
        p.wilayah,
        tableMetric === 'rumahIbadah' ? p.islam : p.islam_pemeluk,
        tableMetric === 'rumahIbadah' ? p.kristen : p.kristen_pemeluk,
        tableMetric === 'rumahIbadah' ? p.katolik : p.katolik_pemeluk,
        tableMetric === 'rumahIbadah' ? p.hindu : p.hindu_pemeluk,
        tableMetric === 'rumahIbadah' ? p.buddha : p.buddha_pemeluk,
        tableMetric === 'rumahIbadah' ? p.konghucu : p.konghucu_pemeluk,
      ];
      if (!isAll) {
        const val = tableMetric === 'rumahIbadah' ? (p[activeReligion.id] || 0) : (p[`${activeReligion.id}_pemeluk`] || 0);
        const share = nationalAgamaTotal > 0 ? ((val / nationalAgamaTotal) * 100).toFixed(2) + '%' : '0,00%';
        return [...base, val, share];
      }
      return [...base, p.totalRumahIbadah, p.totalPemeluk];
    });
  }, [provincesList, isAll, activeReligion, tableMetric, nationalAgamaTotal]);

  const handleRowClick = (provName) => {
    if (onSelectProvince) {
      onSelectProvince(provName);
    } else if (onSelectWilayah) {
      onSelectWilayah(provName);
    }
  };

  return (
    <div className="card-kemenag" style={{ padding: '26px', marginBottom: '28px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px', marginBottom: '20px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#059669' }} />
            <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
              Tabel Data Persebaran 34 Provinsi di Indonesia
            </h3>
          </div>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-subtle)', margin: '3px 0 0' }}>
            {isAll
              ? 'Distribusi fasilitas rumah ibadah dan penduduk seluruh agama per provinsi'
              : `Distribusi dan urutan konsentrasi ${activeReligion?.name} per provinsi`}
          </p>
        </div>

        {/* Filter Controls Bar */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {/* Metric Toggle */}
          <div style={{ display: 'flex', background: '#f1f5f9', borderRadius: '8px', padding: '3px', border: '1px solid #cbd5e1' }}>
            <button
              type="button"
              onClick={() => setTableMetric('rumahIbadah')}
              style={{
                padding: '6px 12px',
                borderRadius: '6px',
                fontSize: '0.78rem',
                fontWeight: 700,
                border: 'none',
                cursor: 'pointer',
                background: tableMetric === 'rumahIbadah' ? '#073b2a' : 'transparent',
                color: tableMetric === 'rumahIbadah' ? '#ffffff' : '#475569',
                transition: 'all 150ms ease'
              }}
            >
              Rumah Ibadah
            </button>
            <button
              type="button"
              onClick={() => setTableMetric('pemeluk')}
              style={{
                padding: '6px 12px',
                borderRadius: '6px',
                fontSize: '0.78rem',
                fontWeight: 700,
                border: 'none',
                cursor: 'pointer',
                background: tableMetric === 'pemeluk' ? '#073b2a' : 'transparent',
                color: tableMetric === 'pemeluk' ? '#ffffff' : '#475569',
                transition: 'all 150ms ease'
              }}
            >
              Jumlah Penduduk
            </button>
          </div>

          {/* Provinsi Select */}
          {onSelectWilayah && (
            <select
              value={selectedWilayah}
              onChange={(e) => onSelectWilayah(e.target.value)}
              className="select-kemenag"
              style={{ minWidth: '190px' }}
              title="Filter Provinsi / Gugus"
            >
              <option value="Semua">Semua Provinsi (Nasional)</option>
              {allProvinces.map((prov) => (
                <option key={prov} value={prov}>
                  {prov}
                </option>
              ))}
            </select>
          )}

          {/* Search Box */}
          <input
            type="text"
            placeholder="Cari provinsi / kode..."
            value={tableSearch}
            onChange={(e) => setTableSearch(e.target.value)}
            className="input-search-kemenag"
            style={{ width: '180px' }}
          />

          {/* Export CSV */}
          <CsvExportButton
            filename={`data-provinsi-${!isAll ? activeReligion.id + '-' : ''}${tableMetric}-${selectedYear}`}
            headers={csvHeaders}
            rows={csvRows}
            buttonText="Ekspor CSV"
          />
        </div>
      </div>

      {/* Table */}
      <div style={{ width: '100%', overflowX: 'auto' }}>
        <table className="table-kemenag">
          <thead>
            <tr>
              <th style={{ width: '110px' }}>Kode Wilayah</th>
              <th>Provinsi</th>
              <th>Gugus Wilayah</th>
              <th style={selectedAgama === 'islam' ? { background: '#ecfdf5', color: '#065f46', borderBottom: '2.5px solid #059669', fontWeight: 800 } : {}}>
                Islam {selectedAgama === 'islam' && '✓'}
              </th>
              <th style={selectedAgama === 'kristen' ? { background: '#eff6ff', color: '#1e40af', borderBottom: '2.5px solid #2563eb', fontWeight: 800 } : {}}>
                Kristen {selectedAgama === 'kristen' && '✓'}
              </th>
              <th style={selectedAgama === 'katolik' ? { background: '#f5f3ff', color: '#5b21b6', borderBottom: '2.5px solid #7c3aed', fontWeight: 800 } : {}}>
                Katolik {selectedAgama === 'katolik' && '✓'}
              </th>
              <th style={selectedAgama === 'hindu' ? { background: '#fffbeb', color: '#92400e', borderBottom: '2.5px solid #d97706', fontWeight: 800 } : {}}>
                Hindu {selectedAgama === 'hindu' && '✓'}
              </th>
              <th style={selectedAgama === 'buddha' ? { background: '#fefce8', color: '#854d0e', borderBottom: '2.5px solid #ca8a04', fontWeight: 800 } : {}}>
                Buddha {selectedAgama === 'buddha' && '✓'}
              </th>
              <th style={selectedAgama === 'konghucu' ? { background: '#fef2f2', color: '#991b1b', borderBottom: '2.5px solid #dc2626', fontWeight: 800 } : {}}>
                Konghucu {selectedAgama === 'konghucu' && '✓'}
              </th>
              <th style={{ textAlign: 'right', fontWeight: 800 }}>
                {!isAll
                  ? (tableMetric === 'rumahIbadah' ? `Total ${activeReligion?.name || 'Agama'}` : `Pemeluk ${activeReligion?.name || 'Agama'}`)
                  : (tableMetric === 'rumahIbadah' ? 'Total Fasilitas' : 'Total Penduduk')}
              </th>
              {!isAll && (
                <th style={{ textAlign: 'right', minWidth: '125px', fontWeight: 800, color: '#0284c7' }}>
                  Porsi Nasional (%)
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {provincesList.map((row) => {
              const targetVal = !isAll
                ? (tableMetric === 'rumahIbadah' ? (row[activeReligion.id] || 0) : (row[`${activeReligion.id}_pemeluk`] || 0))
                : (tableMetric === 'rumahIbadah' ? row.totalRumahIbadah : row.totalPemeluk);

              const porsiShare = nationalAgamaTotal > 0
                ? ((targetVal / nationalAgamaTotal) * 100).toFixed(2)
                : '0,00';

              return (
                <tr
                  key={row.provinsi}
                  style={{ cursor: 'pointer' }}
                  onClick={() => handleRowClick(row.provinsi)}
                  title={`Klik untuk memfilter provinsi ${row.provinsi}`}
                >
                  <td>
                    <span className="kode-wilayah-badge">
                      {row.kodeWilayah || '-'}
                    </span>
                  </td>
                  <td style={{ fontWeight: 800, color: '#0f172a' }}>
                    {row.provinsi}
                  </td>
                  <td style={{ color: '#64748b', fontSize: '0.8rem' }}>{row.wilayah}</td>
                  <td style={selectedAgama === 'islam' ? { background: '#f0fdf4', color: '#047857', fontWeight: 800 } : {}}>
                    {formatNumber(tableMetric === 'rumahIbadah' ? row.islam : row.islam_pemeluk)}
                  </td>
                  <td style={selectedAgama === 'kristen' ? { background: '#eff6ff', color: '#1d4ed8', fontWeight: 800 } : {}}>
                    {formatNumber(tableMetric === 'rumahIbadah' ? row.kristen : row.kristen_pemeluk)}
                  </td>
                  <td style={selectedAgama === 'katolik' ? { background: '#f5f3ff', color: '#6d28d9', fontWeight: 800 } : {}}>
                    {formatNumber(tableMetric === 'rumahIbadah' ? row.katolik : row.katolik_pemeluk)}
                  </td>
                  <td style={selectedAgama === 'hindu' ? { background: '#fffbeb', color: '#b45309', fontWeight: 800 } : {}}>
                    {formatNumber(tableMetric === 'rumahIbadah' ? row.hindu : row.hindu_pemeluk)}
                  </td>
                  <td style={selectedAgama === 'buddha' ? { background: '#fefce8', color: '#a16207', fontWeight: 800 } : {}}>
                    {formatNumber(tableMetric === 'rumahIbadah' ? row.buddha : row.buddha_pemeluk)}
                  </td>
                  <td style={selectedAgama === 'konghucu' ? { background: '#fef2f2', color: '#b91c1c', fontWeight: 800 } : {}}>
                    {formatNumber(tableMetric === 'rumahIbadah' ? row.konghucu : row.konghucu_pemeluk)}
                  </td>
                  <td style={{ textAlign: 'right', fontWeight: 800, color: '#059669' }}>
                    {formatNumber(targetVal)}
                  </td>
                  {!isAll && (
                    <td style={{ textAlign: 'right', fontWeight: 800, color: '#0284c7' }}>
                      {porsiShare}%
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '14px', fontSize: '0.74rem', color: '#64748b', flexWrap: 'wrap', gap: '8px' }}>
        <span>Menampilkan {provincesList.length} Provinsi Indonesia &bull; Klik baris provinsi untuk memilih wilayah</span>
        <span>Sumber: Kementerian Agama RI</span>
      </div>
    </div>
  );
};

export default ProvinceTable;
