// File: src/pages/admin/AdminMasterDataView.jsx
// Fungsi: Modul pengelolaan data master referensi sistem (provinsi, agama, jenis fasilitas, periode tahun, dan sumber data).
// Dipakai oleh: AdminLayout.jsx.
import { useState, useEffect } from 'react';
import { adminService } from '../../services/adminService';
import { 
  Plus, Edit2, Trash2, X, AlertCircle, CheckCircle2, 
  MapPin, Heart, Building, Calendar, Bookmark
} from 'lucide-react';

// Menampilkan antarmuka manajemen tabel master referensi dengan sub-tab terpisah untuk tiap entitas master.
// Input props: -. Output: tampilan tab master data.
export default function AdminMasterDataView() {
  const [activeSubTab, setActiveSubTab] = useState('provinsi'); // 'provinsi', 'agama', 'jenis', 'periode', 'sumber'
  const [dataList, setDataList] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [notice, setNotice] = useState(null);

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('create');
  const [selectedItem, setSelectedItem] = useState(null);
  const [deleteItem, setDeleteItem] = useState(null);

  // Form states
  const [formFields, setFormFields] = useState({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Agamas reference for jenis modal
  const [agamasList, setAgamasList] = useState([]);

  const showNotice = (type, message) => {
    setNotice({ type, message });
    setTimeout(() => setNotice(null), 4000);
  };

  const getEndpoint = (tab) => {
    switch (tab) {
      case 'provinsi': return 'provinsi';
      case 'agama': return 'agama';
      case 'jenis': return 'jenis-rumah-ibadah';
      case 'periode': return 'periode';
      case 'sumber': return 'sumber-data';
      default: return 'provinsi';
    }
  };

  const loadData = async (tab = activeSubTab) => {
    setIsLoading(true);
    try {
      const endpoint = getEndpoint(tab);
      const res = await adminService.getMaster(endpoint);
      if (res.success) {
        setDataList(res.data);
      }
    } catch (err) {
      showNotice('danger', err.message || 'Gagal memuat master data.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData(activeSubTab);
    if (activeSubTab === 'jenis') {
      adminService.getMaster('agama').then(res => {
        if (res.success) setAgamasList(res.data);
      }).catch(() => {});
    }
  }, [activeSubTab]);

  const handleOpenCreate = () => {
    setModalMode('create');
    setSelectedItem(null);
    setFormError('');

    if (activeSubTab === 'provinsi') {
      setFormFields({ kode_wilayah: '', nama: '', gugus_wilayah: 'Jawa' });
    } else if (activeSubTab === 'agama') {
      setFormFields({ nama: '', slug: '', keterangan: '' });
    } else if (activeSubTab === 'jenis') {
      setFormFields({ agama: agamasList[0]?.nama || 'Islam', jenis: '', keterangan: '' });
    } else if (activeSubTab === 'periode') {
      setFormFields({ tahun: '2026', status: 'aktif', keterangan: '' });
    } else if (activeSubTab === 'sumber') {
      setFormFields({ nama: '', institusi: 'Kementerian Agama RI', tahun_rilis: '2025', url_dokumen: '', keterangan: '' });
    }

    setIsModalOpen(true);
  };

  const handleOpenEdit = (item) => {
    setModalMode('edit');
    setSelectedItem(item);
    setFormError('');
    setFormFields({ ...item });
    setIsModalOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setIsSubmitting(true);

    try {
      const endpoint = getEndpoint(activeSubTab);

      if (modalMode === 'create') {
        const res = await adminService.createMaster(endpoint, formFields);
        if (res.success) {
          showNotice('success', 'Master data berhasil ditambahkan.');
          setIsModalOpen(false);
          loadData();
        }
      } else {
        const idKey = activeSubTab === 'provinsi' ? selectedItem.kode_wilayah : selectedItem.id;
        const res = await adminService.updateMaster(endpoint, idKey, formFields);
        if (res.success) {
          showNotice('success', 'Master data berhasil diperbarui.');
          setIsModalOpen(false);
          loadData();
        }
      }
    } catch (err) {
      setFormError(err.message || 'Gagal menyimpan master data.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteItem) return;
    setIsSubmitting(true);
    try {
      const endpoint = getEndpoint(activeSubTab);
      const idKey = activeSubTab === 'provinsi' ? deleteItem.kode_wilayah : deleteItem.id;
      const res = await adminService.deleteMaster(endpoint, idKey);
      if (res.success) {
        showNotice('success', 'Master data berhasil dihapus.');
        setDeleteItem(null);
        loadData();
      }
    } catch (err) {
      showNotice('danger', err.message || 'Gagal menghapus data.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="admin-view-content">
      {/* Header */}
      <div className="admin-header-row">
        <div>
          <h2 className="admin-page-heading">Master Data Referensi</h2>
          <p className="admin-page-subheading">
            Kelola standar referensi provinsi, agama, jenis rumah ibadah, periode tahun, dan sumber data
          </p>
        </div>
        <button onClick={handleOpenCreate} className="btn-admin-primary btn-icon-text">
          <Plus size={16} /> Tambah Data {activeSubTab.toUpperCase()}
        </button>
      </div>

      {notice && (
        <div className={`admin-alert alert-${notice.type}`}>
          {notice.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{notice.message}</span>
        </div>
      )}

      {/* Sub Tabs */}
      <div className="admin-tabs-nav">
        <button
          className={`tab-btn ${activeSubTab === 'provinsi' ? 'active' : ''}`}
          onClick={() => setActiveSubTab('provinsi')}
        >
          <MapPin size={15} /> 1. Master Provinsi
        </button>
        <button
          className={`tab-btn ${activeSubTab === 'agama' ? 'active' : ''}`}
          onClick={() => setActiveSubTab('agama')}
        >
          <Heart size={15} /> 2. Master Agama
        </button>
        <button
          className={`tab-btn ${activeSubTab === 'jenis' ? 'active' : ''}`}
          onClick={() => setActiveSubTab('jenis')}
        >
          <Building size={15} /> 3. Jenis Rumah Ibadah
        </button>
        <button
          className={`tab-btn ${activeSubTab === 'periode' ? 'active' : ''}`}
          onClick={() => setActiveSubTab('periode')}
        >
          <Calendar size={15} /> 4. Periode Tahun
        </button>
        <button
          className={`tab-btn ${activeSubTab === 'sumber' ? 'active' : ''}`}
          onClick={() => setActiveSubTab('sumber')}
        >
          <Bookmark size={15} /> 5. Sumber Data
        </button>
      </div>

      {/* Master Data Table */}
      <div className="admin-table-card">
        <div className="table-responsive">
          <table className="admin-data-table">
            {activeSubTab === 'provinsi' && (
              <>
                <thead>
                  <tr>
                    <th style={{ width: '120px' }}>Kode Wilayah</th>
                    <th>Nama Provinsi</th>
                    <th>Gugus Wilayah</th>
                    <th style={{ width: '100px', textAlign: 'center' }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {dataList.map((row) => (
                    <tr key={row.kode_wilayah}>
                      <td><code>{row.kode_wilayah}</code></td>
                      <td className="font-semibold">{row.nama}</td>
                      <td><span className="gugus-tag">{row.gugus_wilayah || '-'}</span></td>
                      <td>
                        <div className="actions-cell">
                          <button onClick={() => handleOpenEdit(row)} className="btn-action-icon edit"><Edit2 size={14} /></button>
                          <button onClick={() => setDeleteItem(row)} className="btn-action-icon delete"><Trash2 size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </>
            )}

            {activeSubTab === 'agama' && (
              <>
                <thead>
                  <tr>
                    <th style={{ width: '80px' }}>ID</th>
                    <th>Nama Agama</th>
                    <th>Slug URL</th>
                    <th>Keterangan</th>
                    <th style={{ width: '100px', textAlign: 'center' }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {dataList.map((row) => (
                    <tr key={row.id}>
                      <td><span className="id-badge">#{row.id}</span></td>
                      <td className="font-semibold">{row.nama}</td>
                      <td><code>{row.slug}</code></td>
                      <td>{row.keterangan || '-'}</td>
                      <td>
                        <div className="actions-cell">
                          <button onClick={() => handleOpenEdit(row)} className="btn-action-icon edit"><Edit2 size={14} /></button>
                          <button onClick={() => setDeleteItem(row)} className="btn-action-icon delete"><Trash2 size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </>
            )}

            {activeSubTab === 'jenis' && (
              <>
                <thead>
                  <tr>
                    <th style={{ width: '80px' }}>ID</th>
                    <th>Agama</th>
                    <th>Jenis Rumah Ibadah</th>
                    <th>Keterangan</th>
                    <th style={{ width: '100px', textAlign: 'center' }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {dataList.map((row) => (
                    <tr key={row.id}>
                      <td><span className="id-badge">#{row.id}</span></td>
                      <td><span className="agama-pill">{row.agama}</span></td>
                      <td className="font-semibold">{row.jenis}</td>
                      <td>{row.keterangan || '-'}</td>
                      <td>
                        <div className="actions-cell">
                          <button onClick={() => setDeleteItem(row)} className="btn-action-icon delete"><Trash2 size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </>
            )}

            {activeSubTab === 'periode' && (
              <>
                <thead>
                  <tr>
                    <th style={{ width: '80px' }}>ID</th>
                    <th>Tahun Periode</th>
                    <th>Status</th>
                    <th>Keterangan</th>
                    <th style={{ width: '100px', textAlign: 'center' }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {dataList.map((row) => (
                    <tr key={row.id}>
                      <td><span className="id-badge">#{row.id}</span></td>
                      <td className="font-semibold">{row.tahun}</td>
                      <td><span className="badge-status-valid">{row.status}</span></td>
                      <td>{row.keterangan || '-'}</td>
                      <td>
                        <div className="actions-cell">
                          <button onClick={() => setDeleteItem(row)} className="btn-action-icon delete"><Trash2 size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </>
            )}

            {activeSubTab === 'sumber' && (
              <>
                <thead>
                  <tr>
                    <th style={{ width: '80px' }}>ID</th>
                    <th>Nama Sumber Data</th>
                    <th>Institusi Penerbit</th>
                    <th>Tahun Rilis</th>
                    <th>Keterangan</th>
                    <th style={{ width: '100px', textAlign: 'center' }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {dataList.map((row) => (
                    <tr key={row.id}>
                      <td><span className="id-badge">#{row.id}</span></td>
                      <td className="font-semibold">{row.nama}</td>
                      <td>{row.institusi}</td>
                      <td>{row.tahun_rilis || '-'}</td>
                      <td>{row.keterangan || '-'}</td>
                      <td>
                        <div className="actions-cell">
                          <button onClick={() => setDeleteItem(row)} className="btn-action-icon delete"><Trash2 size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </>
            )}
          </table>
        </div>
      </div>

      {/* Modal Form */}
      {isModalOpen && (
        <div className="admin-modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="admin-modal-container" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3>{modalMode === 'create' ? 'Tambah Master Data' : 'Ubah Master Data'}</h3>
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
              {activeSubTab === 'provinsi' && (
                <>
                  <div className="form-group-admin">
                    <label>Kode Wilayah (2 Digit)</label>
                    <input
                      type="text"
                      maxLength="2"
                      value={formFields.kode_wilayah || ''}
                      onChange={(e) => setFormFields({ ...formFields, kode_wilayah: e.target.value })}
                      disabled={modalMode === 'edit' || isSubmitting}
                      required
                    />
                  </div>
                  <div className="form-group-admin">
                    <label>Nama Provinsi</label>
                    <input
                      type="text"
                      value={formFields.nama || ''}
                      onChange={(e) => setFormFields({ ...formFields, nama: e.target.value })}
                      disabled={isSubmitting}
                      required
                    />
                  </div>
                  <div className="form-group-admin">
                    <label>Gugus Wilayah</label>
                    <select
                      value={formFields.gugus_wilayah || 'Jawa'}
                      onChange={(e) => setFormFields({ ...formFields, gugus_wilayah: e.target.value })}
                      disabled={isSubmitting}
                    >
                      <option value="Sumatera">Sumatera</option>
                      <option value="Jawa">Jawa</option>
                      <option value="Bali, NTB & NTT">Bali, NTB & NTT</option>
                      <option value="Kalimantan & Papua">Kalimantan & Papua</option>
                      <option value="Sulawesi & Maluku">Sulawesi & Maluku</option>
                    </select>
                  </div>
                </>
              )}

              {activeSubTab === 'agama' && (
                <>
                  <div className="form-group-admin">
                    <label>Nama Agama</label>
                    <input
                      type="text"
                      value={formFields.nama || ''}
                      onChange={(e) => setFormFields({ ...formFields, nama: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group-admin">
                    <label>Slug URL (huruf kecil tanpa spasi)</label>
                    <input
                      type="text"
                      value={formFields.slug || ''}
                      onChange={(e) => setFormFields({ ...formFields, slug: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group-admin">
                    <label>Keterangan</label>
                    <input
                      type="text"
                      value={formFields.keterangan || ''}
                      onChange={(e) => setFormFields({ ...formFields, keterangan: e.target.value })}
                    />
                  </div>
                </>
              )}

              {activeSubTab === 'jenis' && (
                <>
                  <div className="form-group-admin">
                    <label>Agama</label>
                    <select
                      value={formFields.agama || ''}
                      onChange={(e) => setFormFields({ ...formFields, agama: e.target.value })}
                      required
                    >
                      {agamasList.map(a => (
                        <option key={a.id || a.nama} value={a.nama}>{a.nama}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group-admin">
                    <label>Nama Jenis Rumah Ibadah</label>
                    <input
                      type="text"
                      placeholder="Contoh: Musholla, Kapel, Cetiya"
                      value={formFields.jenis || ''}
                      onChange={(e) => setFormFields({ ...formFields, jenis: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group-admin">
                    <label>Keterangan</label>
                    <input
                      type="text"
                      value={formFields.keterangan || ''}
                      onChange={(e) => setFormFields({ ...formFields, keterangan: e.target.value })}
                    />
                  </div>
                </>
              )}

              {activeSubTab === 'periode' && (
                <>
                  <div className="form-group-admin">
                    <label>Tahun</label>
                    <input
                      type="number"
                      min="2000"
                      max="2050"
                      value={formFields.tahun || ''}
                      onChange={(e) => setFormFields({ ...formFields, tahun: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group-admin">
                    <label>Keterangan</label>
                    <input
                      type="text"
                      value={formFields.keterangan || ''}
                      onChange={(e) => setFormFields({ ...formFields, keterangan: e.target.value })}
                    />
                  </div>
                </>
              )}

              {activeSubTab === 'sumber' && (
                <>
                  <div className="form-group-admin">
                    <label>Nama Sumber Data / Judul Publikasi</label>
                    <input
                      type="text"
                      value={formFields.nama || ''}
                      onChange={(e) => setFormFields({ ...formFields, nama: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group-admin">
                    <label>Institusi Penerbit</label>
                    <input
                      type="text"
                      value={formFields.institusi || ''}
                      onChange={(e) => setFormFields({ ...formFields, institusi: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group-admin">
                    <label>Tahun Rilis</label>
                    <input
                      type="number"
                      value={formFields.tahun_rilis || ''}
                      onChange={(e) => setFormFields({ ...formFields, tahun_rilis: e.target.value })}
                    />
                  </div>
                  <div className="form-group-admin">
                    <label>Keterangan</label>
                    <textarea
                      rows="2"
                      value={formFields.keterangan || ''}
                      onChange={(e) => setFormFields({ ...formFields, keterangan: e.target.value })}
                    />
                  </div>
                </>
              )}

              <div className="admin-modal-footer">
                <button
                  type="button"
                  className="btn-admin-secondary"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isSubmitting}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn-admin-primary"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deleteItem && (
        <div className="admin-modal-overlay" onClick={() => setDeleteItem(null)}>
          <div className="admin-modal-container modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header header-danger">
              <div className="modal-title-flex">
                <AlertCircle size={20} color="#dc2626" />
                <h3>Hapus Master Data</h3>
              </div>
              <button type="button" className="modal-close-btn" onClick={() => setDeleteItem(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-body-padding">
              <p>Apakah Anda yakin ingin menghapus referensi ini?</p>
              <p className="danger-subtext">Penghapusan master data akan gagal jika masih dirujuk oleh tabel data utama.</p>
            </div>
            <div className="admin-modal-footer">
              <button type="button" className="btn-admin-secondary" onClick={() => setDeleteItem(null)}>Batal</button>
              <button type="button" className="btn-admin-danger" onClick={handleDelete}>Hapus</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
