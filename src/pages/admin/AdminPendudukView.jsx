// File: src/pages/admin/AdminPendudukView.jsx
// Fungsi: Modul CRUD pengelolaan data penduduk berdasarkan agama dengan pencarian, filter tahun/wilayah, dan paginasi.
// Dipakai oleh: AdminLayout.jsx.
import { useState, useEffect, useMemo } from 'react';
import { adminService } from '../../services/adminService';
import { isYearPartial } from '../../services/dataService';
import { 
  Search, Plus, Filter, Edit2, Trash2, ChevronLeft, ChevronRight, 
  X, AlertCircle, CheckCircle2, RotateCcw
} from 'lucide-react';

// Menampilkan tabel data populasi pemeluk agama beserta modal tambah/edit/hapus dan paginasi server.
// Input props: isReadOnly (boolean: mode baca saja untuk analis). Output: tampilan tab manajemen penduduk.
export default function AdminPendudukView({ isReadOnly = false }) {
  const [data, setData] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [selectedTahun, setSelectedTahun] = useState('');
  const [selectedKodeWilayah, setSelectedKodeWilayah] = useState('');
  const [selectedAgama, setSelectedAgama] = useState('');

  // Dropdown reference data
  const [provinces, setProvinces] = useState([]);
  const [agamas, setAgamas] = useState([]);
  const [years, setYears] = useState([2021, 2022, 2023, 2024, 2025]);

  // Selectable years for Add/Edit (including 2025 and future years)
  const formYearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const maxSelectYear = Math.max(2035, currentYear + 5);
    const set = new Set([
      ...years.map(Number),
      2021, 2022, 2023, 2024, 2025, 2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035
    ]);
    for (let y = 2025; y <= maxSelectYear; y++) {
      set.add(y);
    }
    return Array.from(set).filter(y => !isNaN(y) && y >= 2000).sort((a, b) => a - b);
  }, [years]);

  // Modals state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('create'); // 'create' or 'edit'
  const [editItem, setEditItem] = useState(null);

  // Form fields
  const [formTahun, setFormTahun] = useState('2025');
  const [isManualTahun, setIsManualTahun] = useState(false);
  const [formKodeWilayah, setFormKodeWilayah] = useState('');
  const [formAgama, setFormAgama] = useState('');
  const [formJumlah, setFormJumlah] = useState('');
  const [formError, setFormError] = useState('');
  const [formSubmitting, setFormSubmitting] = useState(false);

  // Delete modal
  const [deleteItem, setDeleteItem] = useState(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);

  // Notification Banner
  const [notice, setNotice] = useState(null);

  const showNotice = (type, message) => {
    setNotice({ type, message });
    setTimeout(() => setNotice(null), 4000);
  };

  // Load master reference options once
  useEffect(() => {
    async function loadMasters() {
      try {
        const [provRes, agRes, perRes] = await Promise.all([
          adminService.getMaster('provinsi'),
          adminService.getMaster('agama'),
          adminService.getMaster('periode')
        ]);
        if (provRes.success) setProvinces(provRes.data);
        if (agRes.success) setAgamas(agRes.data);
        if (perRes.success && perRes.data.length > 0) {
          const dbYears = perRes.data.map(p => Number(p.tahun));
          setYears(prev => Array.from(new Set([...prev, ...dbYears])).sort((a, b) => a - b));
        }
      } catch (e) {
        console.error('Failed to load masters for penduduk view:', e);
      }
    }
    loadMasters();
  }, []);

  // Fetch paginated data
  const loadData = async (targetPage = page) => {
    setIsLoading(true);
    try {
      const res = await adminService.getPenduduk({
        page: targetPage,
        limit,
        search: search.trim(),
        tahun: selectedTahun,
        kode_wilayah: selectedKodeWilayah,
        agama: selectedAgama
      });

      if (res.success) {
        setData(res.data);
        setTotal(res.total);
        setPage(res.page);
        setTotalPages(res.totalPages || 1);
      }
    } catch (err) {
      console.error('Failed to fetch penduduk data:', err);
      showNotice('danger', err.message || 'Gagal memuat data penduduk.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData(1);
  }, [selectedTahun, selectedKodeWilayah, selectedAgama, limit]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadData(1);
  };

  const handleResetFilters = () => {
    setSearch('');
    setSelectedTahun('');
    setSelectedKodeWilayah('');
    setSelectedAgama('');
  };

  // Open Create Modal
  const handleOpenCreate = () => {
    setModalMode('create');
    setEditItem(null);
    const defaultTahun = years.includes(2025) ? '2025' : (String(years[years.length - 1]) || '2025');
    setFormTahun(defaultTahun);
    setIsManualTahun(false);
    setFormKodeWilayah(provinces[0]?.kode_wilayah || '11');
    setFormAgama(agamas[0]?.nama || 'Islam');
    setFormJumlah('');
    setFormError('');
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (item) => {
    setModalMode('edit');
    setEditItem(item);
    const itemYear = String(item.tahun);
    setFormTahun(itemYear);
    setIsManualTahun(!formYearOptions.includes(Number(itemYear)));
    setFormKodeWilayah(item.kode_wilayah);
    setFormAgama(item.agama);
    setFormJumlah(String(item.jumlah));
    setFormError('');
    setIsModalOpen(true);
  };

  // Save Add/Edit
  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formTahun || !formKodeWilayah || !formAgama || formJumlah === '') {
      setFormError('Semua kolom wajib diisi.');
      return;
    }

    const jml = parseInt(formJumlah, 10);
    if (isNaN(jml) || jml < 0) {
      setFormError('Jumlah penduduk harus berupa angka bulat positif.');
      return;
    }

    setFormSubmitting(true);
    try {
      const payload = {
        tahun: Number(formTahun),
        kode_wilayah: formKodeWilayah,
        agama: formAgama,
        jumlah: jml
      };

      if (modalMode === 'create') {
        const res = await adminService.createPenduduk(payload);
        if (res.success) {
          showNotice('success', `Data penduduk tahun ${payload.tahun} berhasil ditambahkan.`);
          setYears(prev => Array.from(new Set([...prev, payload.tahun])).sort((a, b) => a - b));
          setIsModalOpen(false);
          loadData(1);
        }
      } else {
        const res = await adminService.updatePenduduk(editItem.id, payload);
        if (res.success) {
          showNotice('success', `Data penduduk ID #${editItem.id} berhasil diperbarui.`);
          setYears(prev => Array.from(new Set([...prev, payload.tahun])).sort((a, b) => a - b));
          setIsModalOpen(false);
          loadData(page);
        }
      }
    } catch (err) {
      setFormError(err.message || 'Terjadi kesalahan saat menyimpan data.');
    } finally {
      setFormSubmitting(false);
    }
  };

  // Delete Action
  const handleDelete = async () => {
    if (!deleteItem) return;
    setDeleteSubmitting(true);
    try {
      const res = await adminService.deletePenduduk(deleteItem.id);
      if (res.success) {
        showNotice('success', `Data penduduk ID #${deleteItem.id} berhasil dihapus.`);
        setDeleteItem(null);
        loadData(page);
      }
    } catch (err) {
      showNotice('danger', err.message || 'Gagal menghapus data.');
    } finally {
      setDeleteSubmitting(false);
    }
  };

  return (
    <div className="admin-view-content">
      {/* Page Title & Add Button */}
      <div className="admin-header-row">
        <div>
          <h2 className="admin-page-heading">Data Penduduk Menurut Agama</h2>
          <p className="admin-page-subheading">
            Kelola statistik pemeluk agama berdasarkan tahun dan provinsi
          </p>
        </div>
        {!isReadOnly && (
          <button onClick={handleOpenCreate} className="btn-admin-primary btn-icon-text">
            <Plus size={16} /> Tambah Data Penduduk
          </button>
        )}
      </div>

      {/* Notice alert banner */}
      {notice && (
        <div className={`admin-alert alert-${notice.type}`}>
          {notice.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{notice.message}</span>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="admin-filter-bar">
        <form onSubmit={handleSearchSubmit} className="search-box-admin">
          <Search size={16} className="search-icon" />
          <input
            type="text"
            placeholder="Cari provinsi, kode, atau agama..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button type="submit" className="btn-search-admin">Cari</button>
        </form>

        <div className="filter-selects-row">
          <select
            value={selectedTahun}
            onChange={(e) => setSelectedTahun(e.target.value)}
            className="select-admin"
          >
            <option value="">Semua Tahun</option>
            {years.map(y => (
              <option key={y} value={y}>{y}{isYearPartial(y) ? ' (belum lengkap)' : ''}</option>
            ))}
          </select>

          <select
            value={selectedKodeWilayah}
            onChange={(e) => setSelectedKodeWilayah(e.target.value)}
            className="select-admin"
          >
            <option value="">Semua Provinsi</option>
            {provinces.map(p => (
              <option key={p.kode_wilayah} value={p.kode_wilayah}>
                {p.kode_wilayah} - {p.nama}
              </option>
            ))}
          </select>

          <select
            value={selectedAgama}
            onChange={(e) => setSelectedAgama(e.target.value)}
            className="select-admin"
          >
            <option value="">Semua Agama</option>
            {agamas.map(a => (
              <option key={a.id || a.nama} value={a.nama}>{a.nama}</option>
            ))}
          </select>

          {(search || selectedTahun || selectedKodeWilayah || selectedAgama) && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="btn-admin-secondary btn-icon-text"
              title="Reset Filter"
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
                <th style={{ width: '80px' }}>Tahun</th>
                <th style={{ width: '70px' }}>Kode</th>
                <th>Provinsi</th>
                <th>Gugus Wilayah</th>
                <th>Agama</th>
                <th style={{ textAlign: 'right' }}>Jumlah Penduduk</th>
                {!isReadOnly && <th style={{ width: '110px', textAlign: 'center' }}>Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={isReadOnly ? 7 : 8} className="td-empty">
                    <div className="spinner-green" />
                    <p>Memuat data...</p>
                  </td>
                </tr>
              ) : data.length === 0 ? (
                <tr>
                  <td colSpan={isReadOnly ? 7 : 8} className="td-empty">
                    <p>Tidak ada data penduduk yang sesuai dengan kriteria pencarian.</p>
                  </td>
                </tr>
              ) : (
                data.map((row) => (
                  <tr key={row.id}>
                    <td><span className="id-badge">#{row.id}</span></td>
                    <td><strong>{row.tahun}</strong></td>
                    <td><code>{row.kode_wilayah}</code></td>
                    <td className="font-semibold">{row.provinsi}</td>
                    <td><span className="gugus-tag">{row.gugus_wilayah || '-'}</span></td>
                    <td><span className="agama-pill">{row.agama}</span></td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>
                      {Number(row.jumlah).toLocaleString('id-ID')}
                    </td>
                    {!isReadOnly && (
                      <td>
                        <div className="actions-cell">
                          <button
                            onClick={() => handleOpenEdit(row)}
                            className="btn-action-icon edit"
                            title="Ubah Data"
                          >
                            <Edit2 size={15} />
                          </button>
                          <button
                            onClick={() => setDeleteItem(row)}
                            className="btn-action-icon delete"
                            title="Hapus Data"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footer with Pagination */}
        <div className="admin-table-footer">
          <div className="footer-info">
            Menampilkan <strong>{data.length}</strong> dari <strong>{total.toLocaleString('id-ID')}</strong> rekaman data
          </div>

          <div className="pagination-controls">
            <div className="limit-selector">
              <span>Baris per halaman:</span>
              <select
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value))}
                className="select-limit"
              >
                <option value="15">15</option>
                <option value="25">25</option>
                <option value="50">50</option>
              </select>
            </div>

            <div className="page-buttons">
              <button
                disabled={page <= 1 || isLoading}
                onClick={() => loadData(page - 1)}
                className="btn-page"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="page-indicator">
                Halaman <strong>{page}</strong> dari <strong>{totalPages || 1}</strong>
              </span>
              <button
                disabled={page >= totalPages || isLoading}
                onClick={() => loadData(page + 1)}
                className="btn-page"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="admin-modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="admin-modal-container" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3>{modalMode === 'create' ? 'Tambah Data Penduduk' : `Ubah Data Penduduk ID #${editItem?.id}`}</h3>
              <button type="button" className="modal-close-btn" onClick={() => setIsModalOpen(false)}>
                <X size={18} />
              </button>
            </div>

            {formError && (
              <div className="admin-alert alert-danger" style={{ margin: '16px 20px 0' }}>
                <AlertCircle size={18} />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleFormSubmit} className="admin-modal-form">
              <div className="form-group-admin">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label style={{ margin: 0 }}>Tahun Periode *</label>
                  <button
                    type="button"
                    onClick={() => setIsManualTahun(!isManualTahun)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#059669',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      padding: '2px 4px',
                      textDecoration: 'underline'
                    }}
                  >
                    {isManualTahun ? '← Pilih dari Daftar Tahun' : '✎ Ketik Tahun Manual'}
                  </button>
                </div>
                {isManualTahun ? (
                  <input
                    type="number"
                    min="2000"
                    max="2050"
                    placeholder="Contoh: 2025, 2026, 2027..."
                    value={formTahun}
                    onChange={(e) => setFormTahun(e.target.value)}
                    disabled={formSubmitting}
                    required
                  />
                ) : (
                  <select
                    value={formTahun}
                    onChange={(e) => {
                      if (e.target.value === '__custom__') {
                        setIsManualTahun(true);
                        setFormTahun('');
                      } else {
                        setFormTahun(e.target.value);
                      }
                    }}
                    disabled={formSubmitting}
                    required
                  >
                    <option value="" disabled>-- Pilih Tahun Periode --</option>
                    {formYearOptions.map(y => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                    <option value="__custom__">+ Ketik Tahun Lainnya...</option>
                  </select>
                )}
                <span style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '4px', display: 'block' }}>
                  Tersedia opsi tahun 2025 dan seterusnya untuk penambahan data baru.
                </span>
              </div>

              <div className="form-group-admin">
                <label>Provinsi</label>
                <select
                  value={formKodeWilayah}
                  onChange={(e) => setFormKodeWilayah(e.target.value)}
                  disabled={formSubmitting}
                  required
                >
                  {provinces.map(p => (
                    <option key={p.kode_wilayah} value={p.kode_wilayah}>
                      {p.kode_wilayah} - {p.nama}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group-admin">
                <label>Agama</label>
                <select
                  value={formAgama}
                  onChange={(e) => setFormAgama(e.target.value)}
                  disabled={formSubmitting}
                  required
                >
                  {agamas.map(a => (
                    <option key={a.id || a.nama} value={a.nama}>{a.nama}</option>
                  ))}
                </select>
              </div>

              <div className="form-group-admin">
                <label>Jumlah Pemeluk (Jiwa)</label>
                <input
                  type="number"
                  min="0"
                  placeholder="Contoh: 154200"
                  value={formJumlah}
                  onChange={(e) => setFormJumlah(e.target.value)}
                  disabled={formSubmitting}
                  required
                />
                <span className="field-hint">
                  Sistem otomatis menolak data ganda jika kombinasi Tahun, Provinsi, dan Agama sudah ada.
                </span>
              </div>

              <div className="admin-modal-footer">
                <button
                  type="button"
                  className="btn-admin-secondary"
                  onClick={() => setIsModalOpen(false)}
                  disabled={formSubmitting}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn-admin-primary"
                  disabled={formSubmitting}
                >
                  {formSubmitting ? 'Menyimpan...' : 'Simpan Data'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteItem && (
        <div className="admin-modal-overlay" onClick={() => setDeleteItem(null)}>
          <div className="admin-modal-container modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header header-danger">
              <div className="modal-title-flex">
                <AlertCircle size={20} color="#dc2626" />
                <h3>Konfirmasi Hapus Data</h3>
              </div>
              <button type="button" className="modal-close-btn" onClick={() => setDeleteItem(null)}>
                <X size={18} />
              </button>
            </div>

            <div className="modal-body-padding">
              <p>Apakah Anda yakin ingin menghapus data penduduk berikut?</p>
              <div className="delete-summary-box">
                <div><strong>ID:</strong> #{deleteItem.id}</div>
                <div><strong>Tahun:</strong> {deleteItem.tahun}</div>
                <div><strong>Provinsi:</strong> {deleteItem.provinsi} ({deleteItem.kode_wilayah})</div>
                <div><strong>Agama:</strong> {deleteItem.agama}</div>
                <div><strong>Jumlah:</strong> {Number(deleteItem.jumlah).toLocaleString('id-ID')} jiwa</div>
              </div>
              <p className="danger-subtext">Tindakan ini tidak dapat dibatalkan dan akan dicatat pada Log Aktivitas.</p>
            </div>

            <div className="admin-modal-footer">
              <button
                type="button"
                className="btn-admin-secondary"
                onClick={() => setDeleteItem(null)}
                disabled={deleteSubmitting}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn-admin-danger"
                onClick={handleDelete}
                disabled={deleteSubmitting}
              >
                {deleteSubmitting ? 'Menghapus...' : 'Ya, Hapus Data'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
