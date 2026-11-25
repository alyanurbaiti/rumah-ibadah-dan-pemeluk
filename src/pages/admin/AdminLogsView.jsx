// File: src/pages/admin/AdminLogsView.jsx
// Fungsi: Modul audit log aktivitas sistem untuk mencatat dan memantau seluruh operasi login, mutasi data, dan import.
// Dipakai oleh: AdminLayout.jsx.
import { useState, useEffect } from 'react';
import { adminService } from '../../services/adminService';
import { 
  Activity, Search, ChevronLeft, ChevronRight, Eye, 
  X, Filter, RotateCcw, Clock, Shield, Globe
} from 'lucide-react';

// Menampilkan daftar log audit sistem terpaginasi dengan filter aksi, entitas target, pencarian deskripsi, dan modal detail payload.
// Input props: -. Output: tampilan tab log aktivitas.
export default function AdminLogsView() {
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [selectedAction, setSelectedAction] = useState('');
  const [selectedEntity, setSelectedEntity] = useState('');

  // Detail Modal
  const [detailLog, setDetailLog] = useState(null);

  const loadLogs = async (targetPage = page) => {
    setIsLoading(true);
    try {
      const res = await adminService.getLogs({
        page: targetPage,
        limit,
        search: search.trim(),
        action: selectedAction,
        entity: selectedEntity
      });

      if (res.success) {
        setLogs(res.data);
        setTotal(res.total);
        setPage(res.page);
        setTotalPages(res.totalPages || 1);
      }
    } catch (err) {
      console.error('Failed to load logs:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadLogs(1);
  }, [selectedAction, selectedEntity, limit]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadLogs(1);
  };

  const handleResetFilters = () => {
    setSearch('');
    setSelectedAction('');
    setSelectedEntity('');
  };

  const formatDateTime = (isoString) => {
    if (!isoString) return '-';
    const date = new Date(isoString);
    return date.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  const getActionBadgeClass = (action) => {
    switch (action) {
      case 'CREATE': return 'badge-create';
      case 'UPDATE': return 'badge-update';
      case 'DELETE': return 'badge-delete';
      case 'LOGIN': return 'badge-login';
      case 'LOGOUT': return 'badge-neutral';
      case 'LOGIN_FAILED':
      case 'ACCOUNT_LOCKED': return 'badge-danger';
      case 'IMPORT_CSV': return 'badge-import';
      case 'CHANGE_PASSWORD': return 'badge-purple';
      default: return 'badge-neutral';
    }
  };

  return (
    <div className="admin-view-content">
      {/* Header */}
      <div className="admin-header-row">
        <div>
          <h2 className="admin-page-heading">Log Audit Aktivitas</h2>
          <p className="admin-page-subheading">
            Rekam jejak setiap aksi login, penambahan, perubahan, dan penghapusan data beserta nilai sebelum dan sesudah
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="admin-filter-bar">
        <form onSubmit={handleSearchSubmit} className="search-box-admin">
          <Search size={16} className="search-icon" />
          <input
            type="text"
            placeholder="Cari user, deskripsi, atau IP..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button type="submit" className="btn-search-admin">Cari</button>
        </form>

        <div className="filter-selects-row">
          <select
            value={selectedAction}
            onChange={(e) => setSelectedAction(e.target.value)}
            className="select-admin"
          >
            <option value="">Semua Aksi</option>
            <option value="LOGIN">LOGIN</option>
            <option value="LOGIN_FAILED">LOGIN_FAILED</option>
            <option value="LOGOUT">LOGOUT</option>
            <option value="CREATE">CREATE (Tambah)</option>
            <option value="UPDATE">UPDATE (Ubah)</option>
            <option value="DELETE">DELETE (Hapus)</option>
            <option value="IMPORT_CSV">IMPORT_CSV</option>
            <option value="CHANGE_PASSWORD">CHANGE_PASSWORD</option>
          </select>

          <select
            value={selectedEntity}
            onChange={(e) => setSelectedEntity(e.target.value)}
            className="select-admin"
          >
            <option value="">Semua Entitas</option>
            <option value="auth">auth</option>
            <option value="penduduk">penduduk</option>
            <option value="rumah_ibadah">rumah_ibadah</option>
            <option value="provinsi">provinsi</option>
            <option value="master_agama">master_agama</option>
            <option value="master_jenis">master_jenis</option>
            <option value="master_periode">master_periode</option>
            <option value="master_sumber">master_sumber</option>
            <option value="users">users</option>
          </select>

          {(search || selectedAction || selectedEntity) && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="btn-admin-secondary btn-icon-text"
            >
              <RotateCcw size={14} /> Reset
            </button>
          )}
        </div>
      </div>

      {/* Table Card */}
      <div className="admin-table-card">
        <div className="table-responsive">
          <table className="admin-data-table">
            <thead>
              <tr>
                <th style={{ width: '60px' }}>ID</th>
                <th style={{ width: '160px' }}>Waktu Audit</th>
                <th>Pengguna</th>
                <th style={{ width: '110px' }}>Aksi</th>
                <th style={{ width: '120px' }}>Entitas</th>
                <th>Deskripsi Aktivitas</th>
                <th style={{ width: '110px' }}>IP Address</th>
                <th style={{ width: '90px', textAlign: 'center' }}>Perubahan</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan="8" className="td-empty">
                    <div className="spinner-green" />
                    <p>Memuat log aktivitas...</p>
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan="8" className="td-empty">
                    <p>Tidak ada log aktivitas yang cocok dengan filter.</p>
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const hasDiff = log.nilai_sebelum || log.nilai_sesudah;

                  return (
                    <tr key={log.id}>
                      <td><span className="id-badge">#{log.id}</span></td>
                      <td>
                        <span className="text-date-small">
                          {formatDateTime(log.created_at)}
                        </span>
                      </td>
                      <td><strong>{log.username}</strong></td>
                      <td>
                        <span className={`badge-action ${getActionBadgeClass(log.action)}`}>
                          {log.action}
                        </span>
                      </td>
                      <td><code>{log.entity}</code></td>
                      <td>{log.deskripsi}</td>
                      <td><span className="ip-badge">{log.ip_address || '-'}</span></td>
                      <td style={{ textAlign: 'center' }}>
                        {hasDiff ? (
                          <button
                            onClick={() => setDetailLog(log)}
                            className="btn-view-diff"
                            title="Lihat Nilai Sebelum & Sesudah"
                          >
                            <Eye size={14} /> Nilai
                          </button>
                        ) : (
                          <span className="text-muted-dash">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer & Pagination */}
        <div className="admin-table-footer">
          <div className="footer-info">
            Menampilkan <strong>{logs.length}</strong> dari <strong>{total.toLocaleString('id-ID')}</strong> entri log aktivitas
          </div>

          <div className="pagination-controls">
            <div className="limit-selector">
              <span>Baris per halaman:</span>
              <select
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value))}
                className="select-limit"
              >
                <option value="20">20</option>
                <option value="50">50</option>
                <option value="100">100</option>
              </select>
            </div>

            <div className="page-buttons">
              <button
                disabled={page <= 1 || isLoading}
                onClick={() => loadLogs(page - 1)}
                className="btn-page"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="page-indicator">
                Halaman <strong>{page}</strong> dari <strong>{totalPages || 1}</strong>
              </span>
              <button
                disabled={page >= totalPages || isLoading}
                onClick={() => loadLogs(page + 1)}
                className="btn-page"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Detail Diff Modal */}
      {detailLog && (
        <div className="admin-modal-overlay" onClick={() => setDetailLog(null)}>
          <div className="admin-modal-container modal-lg" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <div className="modal-title-flex">
                <Activity size={20} color="#059669" />
                <h3>Detail Audit Log #{detailLog.id}</h3>
              </div>
              <button type="button" className="modal-close-btn" onClick={() => setDetailLog(null)}>
                <X size={18} />
              </button>
            </div>

            <div className="modal-body-padding">
              <div className="log-meta-info-grid">
                <div><strong>Aksi:</strong> <span className={`badge-action ${getActionBadgeClass(detailLog.action)}`}>{detailLog.action}</span></div>
                <div><strong>Entitas:</strong> <code>{detailLog.entity}</code></div>
                <div><strong>Pengguna:</strong> {detailLog.username}</div>
                <div><strong>Waktu:</strong> {formatDateTime(detailLog.created_at)}</div>
                <div style={{ gridColumn: 'span 2' }}><strong>Deskripsi:</strong> {detailLog.deskripsi}</div>
                <div><strong>IP Address:</strong> {detailLog.ip_address || '-'}</div>
              </div>

              {/* Side-by-side JSON comparison */}
              <div className="diff-columns-grid">
                <div className="diff-col before">
                  <h4 className="diff-col-title title-before">Nilai Sebelum (Previous)</h4>
                  <pre className="diff-pre">
                    {detailLog.nilai_sebelum
                      ? JSON.stringify(
                          typeof detailLog.nilai_sebelum === 'string'
                            ? JSON.parse(detailLog.nilai_sebelum)
                            : detailLog.nilai_sebelum,
                          null,
                          2
                        )
                      : '— (Tidak ada nilai sebelum / data baru)'}
                  </pre>
                </div>

                <div className="diff-col after">
                  <h4 className="diff-col-title title-after">Nilai Sesudah (New / Result)</h4>
                  <pre className="diff-pre">
                    {detailLog.nilai_sesudah
                      ? JSON.stringify(
                          typeof detailLog.nilai_sesudah === 'string'
                            ? JSON.parse(detailLog.nilai_sesudah)
                            : detailLog.nilai_sesudah,
                          null,
                          2
                        )
                      : '— (Data dihapus / tidak ada nilai sesudah)'}
                  </pre>
                </div>
              </div>
            </div>

            <div className="admin-modal-footer">
              <button type="button" className="btn-admin-secondary" onClick={() => setDetailLog(null)}>
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
