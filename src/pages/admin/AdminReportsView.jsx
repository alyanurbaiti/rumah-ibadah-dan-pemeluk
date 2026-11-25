// File: src/pages/admin/AdminReportsView.jsx
// Fungsi: Modul pelaporan analitik cetak dan ekspor ringkasan data menurut rekapitulasi provinsi atau agama.
// Dipakai oleh: AdminLayout.jsx.
import { useState, useEffect } from 'react';
import { adminService } from '../../services/adminService';
import { isYearPartial } from '../../services/dataService';
import { Download, Printer, Filter, FileText, BarChart3, MapPin, Building2, Users } from 'lucide-react';

// Menampilkan lembar laporan komprehensif tahunan dengan dukungan cetak printer (print stylesheet) dan ekspor CSV.
// Input props: -. Output: tampilan tab laporan admin.
export default function AdminReportsView() {
  const [reportType, setReportType] = useState('province'); // 'province' or 'religion'
  const [selectedTahun, setSelectedTahun] = useState('2025');
  const [years, setYears] = useState([2021, 2022, 2023, 2024, 2025]);
  const [reportData, setReportData] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    adminService.getMaster('periode').then(res => {
      if (res.success && res.data.length > 0) {
        const sorted = res.data.map(p => Number(p.tahun)).sort((a, b) => b - a);
        setYears(sorted);
      }
    }).catch(() => {});
  }, []);

  const loadReport = async () => {
    setIsLoading(true);
    try {
      if (reportType === 'province') {
        const res = await adminService.getProvinceReport(selectedTahun);
        if (res.success) setReportData(res.data);
      } else {
        const res = await adminService.getReligionReport(selectedTahun);
        if (res.success) setReportData(res.data);
      }
    } catch (err) {
      console.error('Failed to load report:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, [reportType, selectedTahun]);

  // Export CSV
  const handleExportCSV = () => {
    if (reportData.length === 0) return;

    let headers = [];
    let rows = [];
    let filename = '';

    if (reportType === 'province') {
      headers = ['Kode Wilayah', 'Provinsi', 'Gugus Wilayah', 'Tahun', 'Total Penduduk', 'Total Rumah Ibadah'];
      rows = reportData.map(r => [
        `"${r.kode_wilayah}"`,
        `"${r.provinsi}"`,
        `"${r.gugus_wilayah || ''}"`,
        r.tahun,
        r.total_penduduk,
        r.total_rumah_ibadah
      ]);
      filename = `laporan_kemenag_provinsi_${selectedTahun}.csv`;
    } else {
      headers = ['Agama', 'Tahun', 'Total Pemeluk', 'Total Rumah Ibadah'];
      rows = reportData.map(r => [
        `"${r.agama}"`,
        r.tahun,
        r.total_penduduk,
        r.total_rumah_ibadah
      ]);
      filename = `laporan_kemenag_agama_${selectedTahun}.csv`;
    }

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const totalPendudukAll = reportData.reduce((acc, r) => acc + (Number(r.total_penduduk) || 0), 0);
  const totalRumahAll = reportData.reduce((acc, r) => acc + (Number(r.total_rumah_ibadah) || 0), 0);

  return (
    <div className="admin-view-content">
      {/* Header */}
      <div className="admin-header-row">
        <div>
          <h2 className="admin-page-heading">Laporan Statistik & Ekspor</h2>
          <p className="admin-page-subheading">
            Rekapitulasi agregat statistik rumah ibadah dan pemeluk agama nasional untuk pelaporan resmi
          </p>
          <div className="print-report-meta" style={{ display: 'none' }}>
            Kementerian Agama Republik Indonesia &bull; Laporan Rekapitulasi Data Tahun {selectedTahun} &bull; Dicetak pada: {new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
          </div>
        </div>
        <div className="admin-header-actions">
          <button onClick={handleExportCSV} className="btn-admin-primary btn-icon-text">
            <Download size={15} /> Ekspor Data CSV
          </button>
          <button onClick={() => window.print()} className="btn-admin-secondary btn-icon-text">
            <Printer size={15} /> Cetak Laporan
          </button>
        </div>
      </div>

      {/* Filter Row */}
      <div className="admin-filter-bar">
        <div className="admin-tabs-nav" style={{ marginBottom: 0 }}>
          <button
            className={`tab-btn ${reportType === 'province' ? 'active' : ''}`}
            onClick={() => setReportType('province')}
          >
            <MapPin size={15} /> Rekapitulasi Menurut Provinsi
          </button>
          <button
            className={`tab-btn ${reportType === 'religion' ? 'active' : ''}`}
            onClick={() => setReportType('religion')}
          >
            <BarChart3 size={15} /> Rekapitulasi Menurut Agama
          </button>
        </div>

        <div className="filter-selects-row">
          <label style={{ fontSize: '0.86rem', color: '#475569', fontWeight: 600 }}>Tahun:</label>
          <select
            value={selectedTahun}
            onChange={(e) => setSelectedTahun(e.target.value)}
            className="select-admin"
          >
            {years.map(y => (
              <option key={y} value={y}>{y}{isYearPartial(y) ? ' (belum lengkap)' : ''}</option>
            ))}
          </select>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="admin-stats-grid" style={{ marginBottom: '20px' }}>
        <div className="admin-stat-card">
          <div className="stat-card-top">
            <span className="stat-label">Total Agregat Penduduk</span>
            <div className="stat-icon-wrapper icon-bg-blue">
              <Users size={20} color="#0284c7" />
            </div>
          </div>
          <div className="stat-value">{totalPendudukAll.toLocaleString('id-ID')}</div>
          <div className="stat-footer-text">Tahun {selectedTahun}</div>
        </div>

        <div className="admin-stat-card">
          <div className="stat-card-top">
            <span className="stat-label">Total Agregat Rumah Ibadah</span>
            <div className="stat-icon-wrapper icon-bg-green">
              <Building2 size={20} color="#059669" />
            </div>
          </div>
          <div className="stat-value">{totalRumahAll.toLocaleString('id-ID')}</div>
          <div className="stat-footer-text">Tahun {selectedTahun}</div>
        </div>
      </div>

      {/* Report Table */}
      <div className="admin-table-card">
        <div className="card-header-simple">
          <h4>
            {reportType === 'province'
              ? `Laporan Ringkasan Per Provinsi (Tahun ${selectedTahun})`
              : `Laporan Ringkasan Per Agama (Tahun ${selectedTahun})`}
          </h4>
        </div>
        <div className="table-responsive">
          <table className="admin-data-table">
            <thead>
              {reportType === 'province' ? (
                <tr>
                  <th style={{ width: '80px' }}>Kode</th>
                  <th>Nama Provinsi</th>
                  <th>Gugus Wilayah</th>
                  <th style={{ textAlign: 'right' }}>Total Pemeluk Agama</th>
                  <th style={{ textAlign: 'right' }}>Total Rumah Ibadah</th>
                  <th style={{ textAlign: 'right' }}>Rasio (Jiwa / Unit)</th>
                </tr>
              ) : (
                <tr>
                  <th>Agama</th>
                  <th style={{ textAlign: 'right' }}>Total Pemeluk Agama</th>
                  <th style={{ textAlign: 'right' }}>Persentase Penduduk</th>
                  <th style={{ textAlign: 'right' }}>Total Rumah Ibadah</th>
                  <th style={{ textAlign: 'right' }}>Rasio (Jiwa / Unit)</th>
                </tr>
              )}
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan="6" className="td-empty">
                    <div className="spinner-green" />
                    <p>Menyusun laporan agregat...</p>
                  </td>
                </tr>
              ) : reportType === 'province' ? (
                reportData.map((row) => {
                  const rasio = row.total_rumah_ibadah > 0
                    ? Math.round(row.total_penduduk / row.total_rumah_ibadah)
                    : 0;

                  return (
                    <tr key={row.kode_wilayah}>
                      <td><code>{row.kode_wilayah}</code></td>
                      <td className="font-semibold">{row.provinsi}</td>
                      <td><span className="gugus-tag">{row.gugus_wilayah || '-'}</span></td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>
                        {Number(row.total_penduduk).toLocaleString('id-ID')}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>
                        {Number(row.total_rumah_ibadah).toLocaleString('id-ID')} unit
                      </td>
                      <td style={{ textAlign: 'right', color: '#64748b' }}>
                        {rasio > 0 ? `${rasio.toLocaleString('id-ID')} : 1` : '-'}
                      </td>
                    </tr>
                  );
                })
              ) : (
                reportData.map((row) => {
                  const pct = totalPendudukAll > 0
                    ? ((Number(row.total_penduduk) / totalPendudukAll) * 100).toFixed(2)
                    : 0;
                  const rasio = row.total_rumah_ibadah > 0
                    ? Math.round(row.total_penduduk / row.total_rumah_ibadah)
                    : 0;

                  return (
                    <tr key={row.agama}>
                      <td className="font-semibold">{row.agama}</td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>
                        {Number(row.total_penduduk).toLocaleString('id-ID')}
                      </td>
                      <td style={{ textAlign: 'right' }}>{pct}%</td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>
                        {Number(row.total_rumah_ibadah).toLocaleString('id-ID')} unit
                      </td>
                      <td style={{ textAlign: 'right', color: '#64748b' }}>
                        {rasio > 0 ? `${rasio.toLocaleString('id-ID')} : 1` : '-'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot>
              <tr style={{ background: '#f8fafc', fontWeight: 700 }}>
                <td colSpan={reportType === 'province' ? 3 : 1}>Total Nasional</td>
                <td style={{ textAlign: 'right' }}>{totalPendudukAll.toLocaleString('id-ID')}</td>
                {reportType === 'religion' && <td style={{ textAlign: 'right' }}>100%</td>}
                <td style={{ textAlign: 'right' }}>{totalRumahAll.toLocaleString('id-ID')} unit</td>
                <td style={{ textAlign: 'right' }}>
                  {totalRumahAll > 0 ? `${Math.round(totalPendudukAll / totalRumahAll).toLocaleString('id-ID')} : 1` : '-'}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
