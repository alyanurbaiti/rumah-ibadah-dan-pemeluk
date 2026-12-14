// File: src/components/ProvinceTable.jsx
// Fungsi: Tabel persebaran 34 provinsi dengan pemilahan data (sorting), perbandingan pemeluk & rumah ibadah, penyorotan kolom agama aktif, dan tombol ekspor CSV.
// Dipakai oleh: DashboardPage.jsx, ReligionDetailPage.jsx.
import React, { useState, useMemo } from 'react';
import { RELIGIONS } from '../data/religionConfig';
import { useData } from '../context/DataContext';
import CsvExportButton from './CsvExportButton';
import {
  getProvincesRanking,
  getPerbandinganProvinsi,
  getReligionSummary,
  formatNumber
} from '../services/dataService';

// Menampilkan tabel peringkat provinsi se-Indonesia dengan pencarian nama, filter metrik, perbandingan rasio pemeluk vs rumah ibadah, dan ekspor spreadsheet.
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
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'desc' });
  const [showFormulaInfo, setShowFormulaInfo] = useState(false);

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

  // Data perbandingan pemeluk, rumah ibadah, dan rasio per provinsi (identik dengan rumus Laporan admin)
  const perbandingan = useMemo(() => {
    return getPerbandinganProvinsi(selectedYear, isAll ? 'all' : activeReligion.id);
  }, [selectedYear, isAll, activeReligion, dataVersion]);

  const isPartialYear = perbandingan.isPartial;

  // Total nasional agama aktif untuk menghitung Porsi Nasional (%)
  const nationalAgamaTotal = useMemo(() => {
    if (isAll) return 0;
    const summary = getReligionSummary(activeReligion.id, selectedYear, 'Semua');
    return tableMetric === 'rumahIbadah' ? (summary.rumahIbadah || 0) : (summary.pemeluk || 0);
  }, [isAll, activeReligion, selectedYear, tableMetric, dataVersion]);

  // Data ranking provinsi (mengikuti pencarian, filter provinsi/wilayah, agama, dan toggle metrik)
  const provincesList = useMemo(() => {
    return getProvincesRanking(selectedYear, tableSearch, selectedWilayah, isAll ? 'all' : activeReligion.id, tableMetric);
  }, [selectedYear, tableSearch, selectedWilayah, isAll, activeReligion, tableMetric, dataVersion]);

  // Agregat nasional 6 agama (34 provinsi penuh) untuk baris Total Nasional di footer tabel
  const nationalReligionTotals = useMemo(() => {
    const all34 = getProvincesRanking(selectedYear, '', 'Semua', 'all', tableMetric);
    const totals = {
      islam: 0,
      kristen: 0,
      katolik: 0,
      hindu: 0,
      buddha: 0,
      konghucu: 0,
      islam_pemeluk: 0,
      kristen_pemeluk: 0,
      katolik_pemeluk: 0,
      hindu_pemeluk: 0,
      buddha_pemeluk: 0,
      konghucu_pemeluk: 0
    };
    all34.forEach((p) => {
      totals.islam += p.islam || 0;
      totals.kristen += p.kristen || 0;
      totals.katolik += p.katolik || 0;
      totals.hindu += p.hindu || 0;
      totals.buddha += p.buddha || 0;
      totals.konghucu += p.konghucu || 0;
      totals.islam_pemeluk += p.islam_pemeluk || 0;
      totals.kristen_pemeluk += p.kristen_pemeluk || 0;
      totals.katolik_pemeluk += p.katolik_pemeluk || 0;
      totals.hindu_pemeluk += p.hindu_pemeluk || 0;
      totals.buddha_pemeluk += p.buddha_pemeluk || 0;
      totals.konghucu_pemeluk += p.konghucu_pemeluk || 0;
    });
    return totals;
  }, [selectedYear, tableMetric, dataVersion]);

  // Menggabungkan daftar ranking provinsi dengan metrik perbandingan pemeluk & rumah ibadah, lalu menerapkan urutan kolom bila dipilih
  const sortedRows = useMemo(() => {
    const merged = provincesList.map((row) => {
      const comp = perbandingan.byProvince[row.provinsi];
      const compTotalPemeluk = comp ? comp.totalPemeluk : 0;
      const compTotalRumahIbadah = comp ? comp.totalRumahIbadah : 0;
      const targetVal = !isAll
        ? (tableMetric === 'rumahIbadah' ? compTotalRumahIbadah : compTotalPemeluk)
        : (tableMetric === 'rumahIbadah' ? compTotalRumahIbadah : compTotalPemeluk);
      const porsiNumeric = !isAll && nationalAgamaTotal > 0
        ? (targetVal / nationalAgamaTotal) * 100
        : 0;

      return {
        ...row,
        compTotalPemeluk,
        compTotalRumahIbadah,
        pemelukPerRumah: comp ? comp.pemelukPerRumah : null,
        pemelukPerRumahFormatted: comp ? comp.pemelukPerRumahFormatted : '-',
        rumahPer10k: comp ? comp.rumahPer10k : null,
        rumahPer10kFormatted: comp ? comp.rumahPer10kFormatted : '-',
        porsiNumeric
      };
    });

    if (!sortConfig.key) return merged;

    const { key, direction } = sortConfig;
    const mult = direction === 'asc' ? 1 : -1;

    return [...merged].sort((a, b) => {
      if (key === 'provinsi') {
        return a.provinsi.localeCompare(b.provinsi, 'id-ID') * mult;
      }

      const getVal = (item) => {
        switch (key) {
          case 'totalPemeluk':
            return item.compTotalPemeluk;
          case 'totalRumahIbadah':
            return item.compTotalRumahIbadah;
          case 'pemelukPerRumah':
            return item.pemelukPerRumah;
          case 'rumahPer10k':
            return item.rumahPer10k;
          case 'porsi':
            return item.porsiNumeric;
          case 'islam':
          case 'kristen':
          case 'katolik':
          case 'hindu':
          case 'buddha':
          case 'konghucu':
            return tableMetric === 'rumahIbadah' ? (item[key] || 0) : (item[`${key}_pemeluk`] || 0);
          default:
            return null;
        }
      };

      const valA = getVal(a);
      const valB = getVal(b);
      const aInvalid = valA === null || valA === undefined || !Number.isFinite(valA);
      const bInvalid = valB === null || valB === undefined || !Number.isFinite(valB);

      // Nilai kosong / "-" selalu ditempatkan di bagian bawah tabel
      if (aInvalid && bInvalid) return a.provinsi.localeCompare(b.provinsi, 'id-ID');
      if (aInvalid) return 1;
      if (bInvalid) return -1;
      if (valA !== valB) return (valA - valB) * mult;
      return a.provinsi.localeCompare(b.provinsi, 'id-ID');
    });
  }, [provincesList, perbandingan, isAll, tableMetric, nationalAgamaTotal, sortConfig]);

  // Mengatur klik kolom untuk mengurutkan (menurun -> menaik -> urutan bawaan)
  const handleSort = (key) => {
    setSortConfig((prev) => {
      if (prev.key !== key) {
        return { key, direction: key === 'provinsi' ? 'asc' : 'desc' };
      }
      if (key === 'provinsi') {
        if (prev.direction === 'asc') return { key, direction: 'desc' };
        return { key: null, direction: 'desc' };
      }
      if (prev.direction === 'desc') return { key, direction: 'asc' };
      return { key: null, direction: 'desc' };
    });
  };

  // Mengembalikan ikon penanda arah urutan pada header kolom
  const renderSortIcon = (key) => {
    if (sortConfig.key !== key) {
      return <span style={{ opacity: 0.35, marginLeft: '4px', fontSize: '0.68rem' }}>↕</span>;
    }
    return (
      <span style={{ color: '#059669', marginLeft: '4px', fontSize: '0.72rem', fontWeight: 900 }}>
        {sortConfig.direction === 'asc' ? '↑' : '↓'}
      </span>
    );
  };

  // Headers untuk Ekspor CSV (menyertakan angka mentah untuk kolom perbandingan dan rasio numerik)
  const csvHeaders = useMemo(() => {
    const base = ['Kode Wilayah', 'Provinsi', 'Gugus Wilayah', 'Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu'];
    const suffix = !isAll ? ` (${activeReligion?.name || 'Agama'})` : '';
    const comparisonCols = [
      `Total Pemeluk${suffix}`,
      `Total Rumah Ibadah${suffix}`,
      'Rasio Pemeluk per Rumah Ibadah (Numerik)',
      'Pemeluk per Rumah Ibadah',
      'Rumah Ibadah per 10.000 Pemeluk'
    ];
    if (!isAll) {
      return [...base, ...comparisonCols, 'Porsi Nasional (%)'];
    }
    return [...base, ...comparisonCols];
  }, [isAll, activeReligion]);

  // Rows untuk Ekspor CSV (baris provinsi terurut + baris agregat Total Nasional di bagian akhir)
  const csvRows = useMemo(() => {
    const rows = sortedRows.map((p) => {
      const base = [
        p.kodeWilayah || '',
        p.provinsi,
        p.wilayah,
        tableMetric === 'rumahIbadah' ? p.islam : p.islam_pemeluk,
        tableMetric === 'rumahIbadah' ? p.kristen : p.kristen_pemeluk,
        tableMetric === 'rumahIbadah' ? p.katolik : p.katolik_pemeluk,
        tableMetric === 'rumahIbadah' ? p.hindu : p.hindu_pemeluk,
        tableMetric === 'rumahIbadah' ? p.buddha : p.buddha_pemeluk,
        tableMetric === 'rumahIbadah' ? p.konghucu : p.konghucu_pemeluk
      ];
      const comparisonVals = [
        p.compTotalPemeluk,
        p.compTotalRumahIbadah,
        p.pemelukPerRumah !== null ? p.pemelukPerRumah : '',
        p.pemelukPerRumahFormatted,
        p.rumahPer10k !== null ? p.rumahPer10k : ''
      ];
      if (!isAll) {
        const share = Number.isFinite(p.porsiNumeric) ? p.porsiNumeric.toFixed(2) : '0.00';
        return [...base, ...comparisonVals, share];
      }
      return [...base, ...comparisonVals];
    });

    // Baris ringkasan Total Nasional pada berkas CSV
    const nat = perbandingan.national;
    const natBase = [
      'NAS',
      isPartialYear ? `Total Nasional (Belum lengkap - ${perbandingan.provinceCount}/34 provinsi)` : 'Total Nasional',
      'Indonesia',
      tableMetric === 'rumahIbadah' ? nationalReligionTotals.islam : nationalReligionTotals.islam_pemeluk,
      tableMetric === 'rumahIbadah' ? nationalReligionTotals.kristen : nationalReligionTotals.kristen_pemeluk,
      tableMetric === 'rumahIbadah' ? nationalReligionTotals.katolik : nationalReligionTotals.katolik_pemeluk,
      tableMetric === 'rumahIbadah' ? nationalReligionTotals.hindu : nationalReligionTotals.hindu_pemeluk,
      tableMetric === 'rumahIbadah' ? nationalReligionTotals.buddha : nationalReligionTotals.buddha_pemeluk,
      tableMetric === 'rumahIbadah' ? nationalReligionTotals.konghucu : nationalReligionTotals.konghucu_pemeluk
    ];
    const natComp = [
      nat.totalPemeluk,
      nat.totalRumahIbadah,
      nat.pemelukPerRumah !== null ? nat.pemelukPerRumah : '',
      nat.pemelukPerRumahFormatted,
      nat.rumahPer10k !== null ? nat.rumahPer10k : ''
    ];
    rows.push(!isAll ? [...natBase, ...natComp, nationalAgamaTotal > 0 ? '100.00' : '0.00'] : [...natBase, ...natComp]);
    return rows;
  }, [sortedRows, perbandingan, isPartialYear, nationalReligionTotals, isAll, tableMetric, nationalAgamaTotal]);

  const handleRowClick = (provName) => {
    if (onSelectProvince) {
      onSelectProvince(provName);
    } else if (onSelectWilayah) {
      onSelectWilayah(provName);
    }
  };

  const ratioTooltipText = 'Rumus: Total Pemeluk ÷ Total Rumah Ibadah (dibulatkan ke bilangan bulat, identik dengan Laporan Admin). Contoh "774 : 1" berarti sekitar 774 pemeluk per 1 unit rumah ibadah.';
  const densityTooltipText = 'Rumus: (Total Rumah Ibadah ÷ Total Pemeluk) × 10.000 (1 angka desimal). Menunjukkan rata-rata ketersediaan rumah ibadah per 10.000 pemeluk.';

  return (
    <div className="card-kemenag" style={{ padding: '26px', marginBottom: '28px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px', marginBottom: '16px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#059669' }} />
            <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
              Tabel Data Persebaran 34 Provinsi di Indonesia
            </h3>
            {isPartialYear && (
              <span
                style={{
                  background: '#fef3c7',
                  color: '#92400e',
                  border: '1px solid #fcd34d',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: '9999px'
                }}
              >
                Belum lengkap ({perbandingan.provinceCount}/34 provinsi)
              </span>
            )}
          </div>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-subtle)', margin: '3px 0 0' }}>
            {isAll
              ? `Distribusi serta perbandingan rumah ibadah dan pemeluk seluruh agama per provinsi (${selectedYear})`
              : `Distribusi serta perbandingan rumah ibadah dan pemeluk ${activeReligion?.name} per provinsi (${selectedYear})`}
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
              style={{ minWidth: '180px', maxWidth: '100%' }}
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
            style={{ width: '175px', maxWidth: '100%' }}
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

      {/* Catatan Tahun Parsial */}
      {isPartialYear && (
        <div
          style={{
            background: '#fffbeb',
            border: '1px solid #fde68a',
            color: '#92400e',
            borderRadius: '8px',
            padding: '10px 14px',
            fontSize: '0.78rem',
            marginBottom: '14px',
            lineHeight: 1.5
          }}
        >
          <strong>Data Tahun {selectedYear} Belum Lengkap:</strong> Baru tercatat {perbandingan.provinceCount} dari 34 provinsi. Rasio perbandingan ditampilkan sebagai &ldquo;-&rdquo; hingga seluruh provinsi terdata lengkap.
        </div>
      )}

      {/* Panel Penjelasan Rumus Rasio (muncul saat ikon (i) diklik) */}
      {showFormulaInfo && (
        <div
          style={{
            background: '#f0fdf4',
            border: '1px solid #bbf7d0',
            color: '#14532d',
            borderRadius: '8px',
            padding: '10px 14px',
            fontSize: '0.78rem',
            marginBottom: '14px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: '12px',
            lineHeight: 1.55
          }}
        >
          <div>
            <div><strong>Pemeluk per Rumah Ibadah:</strong> Total Pemeluk ÷ Total Rumah Ibadah (dibulatkan, format <code>X : 1</code> — identik dengan Laporan Admin).</div>
            <div><strong>Rumah Ibadah per 10.000 Pemeluk:</strong> (Total Rumah Ibadah ÷ Total Pemeluk) × 10.000 (1 angka desimal). Data kosong / pembagi nol ditampilkan &ldquo;-&rdquo;.</div>
          </div>
          <button
            type="button"
            onClick={() => setShowFormulaInfo(false)}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#166534',
              fontWeight: 800,
              cursor: 'pointer',
              fontSize: '0.85rem',
              padding: '0 4px'
            }}
            aria-label="Tutup penjelasan rumus"
          >
            ✕
          </button>
        </div>
      )}

      {/* Table */}
      <div style={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
        <table className="table-kemenag">
          <thead>
            <tr>
              <th style={{ width: '100px' }}>Kode Wilayah</th>
              <th
                className="pt-sortable-th"
                onClick={() => handleSort('provinsi')}
                title="Klik untuk mengurutkan berdasarkan nama provinsi"
              >
                Provinsi{renderSortIcon('provinsi')}
              </th>
              <th>Gugus Wilayah</th>
              <th
                className="pt-sortable-th"
                onClick={() => handleSort('islam')}
                style={selectedAgama === 'islam' ? { background: '#ecfdf5', color: '#065f46', borderBottom: '2.5px solid #059669', fontWeight: 800 } : {}}
              >
                Islam {selectedAgama === 'islam' && '✓'}{renderSortIcon('islam')}
              </th>
              <th
                className="pt-sortable-th"
                onClick={() => handleSort('kristen')}
                style={selectedAgama === 'kristen' ? { background: '#eff6ff', color: '#1e40af', borderBottom: '2.5px solid #2563eb', fontWeight: 800 } : {}}
              >
                Kristen {selectedAgama === 'kristen' && '✓'}{renderSortIcon('kristen')}
              </th>
              <th
                className="pt-sortable-th"
                onClick={() => handleSort('katolik')}
                style={selectedAgama === 'katolik' ? { background: '#f5f3ff', color: '#5b21b6', borderBottom: '2.5px solid #7c3aed', fontWeight: 800 } : {}}
              >
                Katolik {selectedAgama === 'katolik' && '✓'}{renderSortIcon('katolik')}
              </th>
              <th
                className="pt-sortable-th"
                onClick={() => handleSort('hindu')}
                style={selectedAgama === 'hindu' ? { background: '#fffbeb', color: '#92400e', borderBottom: '2.5px solid #d97706', fontWeight: 800 } : {}}
              >
                Hindu {selectedAgama === 'hindu' && '✓'}{renderSortIcon('hindu')}
              </th>
              <th
                className="pt-sortable-th"
                onClick={() => handleSort('buddha')}
                style={selectedAgama === 'buddha' ? { background: '#fefce8', color: '#854d0e', borderBottom: '2.5px solid #ca8a04', fontWeight: 800 } : {}}
              >
                Buddha {selectedAgama === 'buddha' && '✓'}{renderSortIcon('buddha')}
              </th>
              <th
                className="pt-sortable-th"
                onClick={() => handleSort('konghucu')}
                style={selectedAgama === 'konghucu' ? { background: '#fef2f2', color: '#991b1b', borderBottom: '2.5px solid #dc2626', fontWeight: 800 } : {}}
              >
                Konghucu {selectedAgama === 'konghucu' && '✓'}{renderSortIcon('konghucu')}
              </th>
              <th
                className="pt-sortable-th"
                onClick={() => handleSort('totalPemeluk')}
                style={{
                  textAlign: 'right',
                  fontWeight: 800,
                  borderLeft: '1px solid #e2e8f0',
                  background: tableMetric === 'pemeluk' ? '#f0fdf4' : undefined,
                  color: tableMetric === 'pemeluk' ? '#065f46' : undefined
                }}
                title="Klik untuk mengurutkan berdasarkan Total Pemeluk"
              >
                Total Pemeluk{!isAll ? ` (${activeReligion?.name})` : ''}{renderSortIcon('totalPemeluk')}
              </th>
              <th
                className="pt-sortable-th"
                onClick={() => handleSort('totalRumahIbadah')}
                style={{
                  textAlign: 'right',
                  fontWeight: 800,
                  background: tableMetric === 'rumahIbadah' ? '#f0fdf4' : undefined,
                  color: tableMetric === 'rumahIbadah' ? '#065f46' : undefined
                }}
                title="Klik untuk mengurutkan berdasarkan Total Rumah Ibadah"
              >
                Total Rumah Ibadah{!isAll ? ` (${activeReligion?.name})` : ''}{renderSortIcon('totalRumahIbadah')}
              </th>
              <th
                className="pt-sortable-th"
                onClick={() => handleSort('pemelukPerRumah')}
                style={{ textAlign: 'right', fontWeight: 800, minWidth: '175px' }}
                title={ratioTooltipText}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', justifyContent: 'flex-end' }}>
                  <span>Pemeluk per Rumah Ibadah</span>
                  <button
                    type="button"
                    className="pt-info-badge"
                    title={ratioTooltipText}
                    aria-label="Info rumus Pemeluk per Rumah Ibadah"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowFormulaInfo((v) => !v);
                    }}
                  >
                    i
                  </button>
                  {renderSortIcon('pemelukPerRumah')}
                </span>
              </th>
              <th
                className="pt-sortable-th"
                onClick={() => handleSort('rumahPer10k')}
                style={{ textAlign: 'right', fontWeight: 800, minWidth: '185px' }}
                title={densityTooltipText}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', justifyContent: 'flex-end' }}>
                  <span>Rumah Ibadah per 10.000 Pemeluk</span>
                  <button
                    type="button"
                    className="pt-info-badge"
                    title={densityTooltipText}
                    aria-label="Info rumus Rumah Ibadah per 10.000 Pemeluk"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowFormulaInfo((v) => !v);
                    }}
                  >
                    i
                  </button>
                  {renderSortIcon('rumahPer10k')}
                </span>
              </th>
              {!isAll && (
                <th
                  className="pt-sortable-th"
                  onClick={() => handleSort('porsi')}
                  style={{ textAlign: 'right', minWidth: '125px', fontWeight: 800, color: '#0284c7' }}
                >
                  Porsi Nasional (%){renderSortIcon('porsi')}
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {sortedRows.map((row) => {
              const porsiShare = Number.isFinite(row.porsiNumeric)
                ? row.porsiNumeric.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                : '0,00';

              const isHighestRatio = !isPartialYear && perbandingan.maxRatio !== null && row.pemelukPerRumah === perbandingan.maxRatio;
              const isLowestRatio = !isPartialYear && perbandingan.minRatio !== null && row.pemelukPerRumah === perbandingan.minRatio;

              // Persentase skala batang mini terhadap provinsi tertinggi untuk membandingkan skala pemeluk dan rumah ibadah
              const pemelukBarPct = !isPartialYear && perbandingan.maxPemeluk > 0 && row.compTotalPemeluk > 0
                ? Math.max(4, Math.round((row.compTotalPemeluk / perbandingan.maxPemeluk) * 100))
                : 0;
              const rumahBarPct = !isPartialYear && perbandingan.maxRumahIbadah > 0 && row.compTotalRumahIbadah > 0
                ? Math.max(4, Math.round((row.compTotalRumahIbadah / perbandingan.maxRumahIbadah) * 100))
                : 0;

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
                  <td
                    style={{
                      textAlign: 'right',
                      fontWeight: tableMetric === 'pemeluk' ? 800 : 700,
                      color: tableMetric === 'pemeluk' ? '#059669' : '#0f172a',
                      borderLeft: '1px solid #f1f5f9'
                    }}
                  >
                    {formatNumber(row.compTotalPemeluk)}
                  </td>
                  <td
                    style={{
                      textAlign: 'right',
                      fontWeight: tableMetric === 'rumahIbadah' ? 800 : 700,
                      color: tableMetric === 'rumahIbadah' ? '#059669' : '#0f172a'
                    }}
                  >
                    {formatNumber(row.compTotalRumahIbadah)}
                  </td>
                  <td
                    style={{
                      textAlign: 'right',
                      background: isHighestRatio ? '#fffbeb' : (isLowestRatio ? '#f0fdf4' : undefined)
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        {isHighestRatio && (
                          <span className="pt-ratio-pill pt-ratio-pill-high" title="Rasio pemeluk per rumah ibadah tertinggi">
                            Tertinggi
                          </span>
                        )}
                        {isLowestRatio && (
                          <span className="pt-ratio-pill pt-ratio-pill-low" title="Rasio pemeluk per rumah ibadah terendah">
                            Terendah
                          </span>
                        )}
                        <span
                          style={{
                            fontWeight: 800,
                            color: row.pemelukPerRumah !== null
                              ? (isHighestRatio ? '#b45309' : (isLowestRatio ? '#047857' : '#0f172a'))
                              : '#94a3b8'
                          }}
                        >
                          {row.pemelukPerRumahFormatted}
                        </span>
                      </div>
                      {/* Batang mini perbandingan skala relatif pemeluk (hijau) vs rumah ibadah (biru) */}
                      {!isPartialYear && (pemelukBarPct > 0 || rumahBarPct > 0) && (
                        <div
                          className="pt-mini-bar-group"
                          title={`Skala relatif vs provinsi tertinggi — Pemeluk: ${pemelukBarPct}%, Rumah Ibadah: ${rumahBarPct}%`}
                        >
                          <div className="pt-mini-bar-track">
                            <div className="pt-mini-bar-fill-pemeluk" style={{ width: `${pemelukBarPct}%` }} />
                          </div>
                          <div className="pt-mini-bar-track">
                            <div className="pt-mini-bar-fill-rumah" style={{ width: `${rumahBarPct}%` }} />
                          </div>
                        </div>
                      )}
                    </div>
                  </td>
                  <td
                    style={{
                      textAlign: 'right',
                      fontWeight: 700,
                      color: row.rumahPer10k !== null ? '#334155' : '#94a3b8'
                    }}
                  >
                    {row.rumahPer10kFormatted}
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
          {/* Baris Ringkasan Total Nasional */}
          <tfoot>
            <tr className="pt-national-row">
              <td>
                <span className="kode-wilayah-badge" style={{ background: '#073b2a', color: '#ffffff' }}>
                  NAS
                </span>
              </td>
              <td style={{ fontWeight: 800, color: '#0f172a' }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <span>Total Nasional</span>
                  {isPartialYear && (
                    <span style={{ fontSize: '0.66rem', fontWeight: 700, color: '#92400e', background: '#fef3c7', padding: '1px 6px', borderRadius: '9999px' }}>
                      Belum lengkap
                    </span>
                  )}
                </div>
              </td>
              <td style={{ color: '#475569', fontSize: '0.78rem', fontWeight: 600 }}>
                {isPartialYear ? `${perbandingan.provinceCount}/34 Provinsi` : '34 Provinsi'}
              </td>
              <td style={selectedAgama === 'islam' ? { color: '#047857', fontWeight: 800 } : { fontWeight: 700 }}>
                {formatNumber(tableMetric === 'rumahIbadah' ? nationalReligionTotals.islam : nationalReligionTotals.islam_pemeluk)}
              </td>
              <td style={selectedAgama === 'kristen' ? { color: '#1d4ed8', fontWeight: 800 } : { fontWeight: 700 }}>
                {formatNumber(tableMetric === 'rumahIbadah' ? nationalReligionTotals.kristen : nationalReligionTotals.kristen_pemeluk)}
              </td>
              <td style={selectedAgama === 'katolik' ? { color: '#6d28d9', fontWeight: 800 } : { fontWeight: 700 }}>
                {formatNumber(tableMetric === 'rumahIbadah' ? nationalReligionTotals.katolik : nationalReligionTotals.katolik_pemeluk)}
              </td>
              <td style={selectedAgama === 'hindu' ? { color: '#b45309', fontWeight: 800 } : { fontWeight: 700 }}>
                {formatNumber(tableMetric === 'rumahIbadah' ? nationalReligionTotals.hindu : nationalReligionTotals.hindu_pemeluk)}
              </td>
              <td style={selectedAgama === 'buddha' ? { color: '#a16207', fontWeight: 800 } : { fontWeight: 700 }}>
                {formatNumber(tableMetric === 'rumahIbadah' ? nationalReligionTotals.buddha : nationalReligionTotals.buddha_pemeluk)}
              </td>
              <td style={selectedAgama === 'konghucu' ? { color: '#b91c1c', fontWeight: 800 } : { fontWeight: 700 }}>
                {formatNumber(tableMetric === 'rumahIbadah' ? nationalReligionTotals.konghucu : nationalReligionTotals.konghucu_pemeluk)}
              </td>
              <td style={{ textAlign: 'right', fontWeight: 800, color: '#065f46', borderLeft: '1px solid #cbd5e1' }}>
                {formatNumber(perbandingan.national.totalPemeluk)}
              </td>
              <td style={{ textAlign: 'right', fontWeight: 800, color: '#065f46' }}>
                {formatNumber(perbandingan.national.totalRumahIbadah)}
              </td>
              <td style={{ textAlign: 'right', fontWeight: 800, color: perbandingan.national.pemelukPerRumah !== null ? '#073b2a' : '#94a3b8' }}>
                {perbandingan.national.pemelukPerRumahFormatted}
              </td>
              <td style={{ textAlign: 'right', fontWeight: 800, color: perbandingan.national.rumahPer10k !== null ? '#073b2a' : '#94a3b8' }}>
                {perbandingan.national.rumahPer10kFormatted}
              </td>
              {!isAll && (
                <td style={{ textAlign: 'right', fontWeight: 800, color: '#0284c7' }}>
                  {nationalAgamaTotal > 0 ? '100,00%' : '0,00%'}
                </td>
              )}
            </tr>
          </tfoot>
        </table>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '14px', fontSize: '0.74rem', color: '#64748b', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <span>Menampilkan {sortedRows.length} Provinsi Indonesia &bull; Klik baris provinsi untuk memilih wilayah</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ width: '10px', height: '4px', borderRadius: '2px', background: '#059669', display: 'inline-block' }} />
              Skala Pemeluk
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ width: '10px', height: '4px', borderRadius: '2px', background: '#2563eb', display: 'inline-block' }} />
              Skala Rumah Ibadah
            </span>
          </span>
        </div>
        <span>Sumber: Kementerian Agama RI</span>
      </div>
    </div>
  );
};

export default ProvinceTable;
