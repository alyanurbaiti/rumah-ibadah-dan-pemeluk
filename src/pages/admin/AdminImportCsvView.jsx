// File: src/pages/admin/AdminImportCsvView.jsx
// Fungsi: Modul import massal data penduduk dan rumah ibadah via Uppy Dashboard dengan validasi skema dan pratinjau sebelum commit.
// Dipakai oleh: AdminLayout.jsx.
import { useState, useRef, useEffect } from 'react';
import Uppy from '@uppy/core';
import Dashboard from '@uppy/dashboard';
import XHRUpload from '@uppy/xhr-upload';
import '@uppy/core/css/style.min.css';
import '@uppy/dashboard/css/style.min.css';
import { adminService } from '../../services/adminService';
import {
  CheckCircle2, XCircle, Download, Info, Check, AlertCircle
} from 'lucide-react';

const MAX_CSV_SIZE_BYTES = 5 * 1024 * 1024; // Batas maksimum berkas CSV: 5 MB

// Konfigurasi teks antarmuka dan pesan kesalahan Uppy dalam bahasa Indonesia baku
const UPPY_CORE_LOCALE_ID = {
  strings: {
    addBulkFilesFailed: {
      0: 'Gagal menambahkan %{smart_count} berkas karena kesalahan internal',
      1: 'Gagal menambahkan %{smart_count} berkas karena kesalahan internal'
    },
    youCanOnlyUploadX: {
      0: 'Anda hanya dapat mengunggah %{smart_count} berkas sekaligus',
      1: 'Anda hanya dapat mengunggah %{smart_count} berkas sekaligus'
    },
    youHaveToAtLeastSelectX: {
      0: 'Anda harus memilih minimal %{smart_count} berkas',
      1: 'Anda harus memilih minimal %{smart_count} berkas'
    },
    aggregateExceedsSize: 'Total ukuran berkas (%{size}) melebihi batas maksimum %{sizeAllowed}',
    exceedsSize: 'Berkas "%{file}" melebihi ukuran maksimum %{size}',
    inferiorSize: 'Berkas ini kosong atau lebih kecil dari batas minimum %{size}',
    youCanOnlyUploadFileTypes: 'Format tidak didukung. Hanya berkas berikut yang diizinkan: %{types}',
    noMoreFilesAllowed: 'Tidak dapat menambahkan lebih dari 1 berkas',
    noDuplicates: 'Berkas "%{fileName}" sudah dipilih sebelumnya',
    failedToUpload: 'Gagal mengunggah %{file}',
    noInternetConnection: 'Tidak ada koneksi internet',
    connectedToInternet: 'Terhubung kembali ke internet',
    cancel: 'Batal',
    dialogConfirm: 'OK',
    loading: 'Memuat...',
    pleaseWait: 'Mohon tunggu',
    unnamed: 'Tanpa nama'
  }
};

const UPPY_DASHBOARD_LOCALE_ID = {
  strings: {
    dashboardTitle: 'Unggah Berkas CSV',
    dropPasteFiles: 'Seret & lepaskan berkas CSV di sini atau %{browseFiles}',
    dropHint: 'Lepaskan berkas CSV di sini',
    browseFiles: 'pilih dari komputer',
    addMore: 'Tambah lagi',
    addMoreFiles: 'Tambah berkas lain',
    addingMoreFiles: 'Menambahkan berkas',
    removeFile: 'Hapus berkas',
    editFile: 'Ubah berkas',
    cancel: 'Batal',
    back: 'Kembali',
    save: 'Simpan',
    done: 'Selesai',
    retry: 'Coba Lagi',
    pause: 'Jeda',
    resume: 'Lanjutkan',
    upload: 'Periksa & Tampilkan Pratinjau',
    uploading: 'Mengunggah & Memeriksa',
    complete: 'Selesai',
    uploadComplete: 'Unggahan selesai',
    uploadFailed: 'Unggahan gagal',
    uploadPaused: 'Unggahan dijeda',
    retryUpload: 'Coba unggah ulang',
    cancelUpload: 'Batalkan unggahan',
    pauseUpload: 'Jeda unggahan',
    resumeUpload: 'Lanjutkan unggahan',
    error: 'Terjadi kesalahan',
    showErrorDetails: 'Lihat detail kesalahan',
    xFilesSelected: {
      0: '%{smart_count} berkas dipilih',
      1: '%{smart_count} berkas dipilih'
    },
    uploadingXFiles: {
      0: 'Mengunggah %{smart_count} berkas',
      1: 'Mengunggah %{smart_count} berkas'
    },
    processingXFiles: {
      0: 'Memproses %{smart_count} berkas',
      1: 'Memproses %{smart_count} berkas'
    },
    filesUploadedOfTotal: {
      0: '%{complete} dari %{smart_count} berkas terunggah',
      1: '%{complete} dari %{smart_count} berkas terunggah'
    },
    dataUploadedOfTotal: '%{complete} dari %{total}',
    dataUploadedOfUnknown: '%{complete} dari tidak diketahui',
    xTimeLeft: 'Sisa %{time}',
    uploadXFiles: {
      0: 'Periksa & Tampilkan Pratinjau (%{smart_count} berkas)',
      1: 'Periksa & Tampilkan Pratinjau (%{smart_count} berkas)'
    },
    uploadXNewFiles: {
      0: 'Periksa & Tampilkan Pratinjau (+%{smart_count} berkas)',
      1: 'Periksa & Tampilkan Pratinjau (+%{smart_count} berkas)'
    }
  }
};

// Menangani alur import berkas CSV menggunakan Uppy Dashboard (drag & drop, progress bar, pratinjau validasi, rollback, dan commit ke DB).
// Input props: -. Output: tampilan antarmuka import CSV.
export default function AdminImportCsvView() {
  const [targetType, setTargetType] = useState('penduduk'); // 'penduduk' atau 'rumah_ibadah'
  const [isUploading, setIsUploading] = useState(false);
  const [previewResult, setPreviewResult] = useState(null);
  const [rollbackOnError, setRollbackOnError] = useState(false);
  const [isCommitting, setIsCommitting] = useState(false);
  const [commitResult, setCommitResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const uppyContainerRef = useRef(null);
  const uppyRef = useRef(null);
  const targetTypeRef = useRef(targetType);

  useEffect(() => {
    targetTypeRef.current = targetType;
  }, [targetType]);

  // Menginisialisasi instance Uppy Dashboard & XHRUpload saat area unggah aktif
  useEffect(() => {
    if (previewResult || commitResult || !uppyContainerRef.current) {
      return undefined;
    }

    const uppy = new Uppy({
      id: `csv-import-${targetType}`,
      autoProceed: false,
      allowMultipleUploadBatches: true,
      locale: UPPY_CORE_LOCALE_ID,
      restrictions: {
        maxNumberOfFiles: 1,
        maxFileSize: MAX_CSV_SIZE_BYTES,
        minFileSize: 1,
        allowedFileTypes: ['.csv', 'text/csv']
      }
    });

    uppy.use(Dashboard, {
      target: uppyContainerRef.current,
      inline: true,
      width: '100%',
      height: 320,
      proudlyDisplayPoweredByUppy: false,
      showProgressDetails: true,
      hideRetryButton: false,
      hideCancelButton: false,
      note: 'Hanya 1 berkas .csv, mendukung pemisah koma (,) atau titik-koma (;), encoding UTF-8, maksimal 5 MB',
      locale: UPPY_DASHBOARD_LOCALE_ID
    });

    uppy.use(XHRUpload, {
      endpoint: () => adminService.getImportPreviewUrl(targetTypeRef.current),
      method: 'POST',
      formData: false,
      withCredentials: true,
      shouldRetry: (xhr) => xhr && xhr.status >= 500,
      headers: (file) => ({
        'Content-Type': file.type || 'text/csv',
        'X-Filename': encodeURIComponent(file.name || 'upload.csv'),
        'X-Target-Type': targetTypeRef.current
      })
    });

    uppy.on('file-added', () => {
      setErrorMsg('');
    });

    uppy.on('restriction-failed', (_file, error) => {
      setErrorMsg(error?.message || 'Berkas tidak memenuhi persyaratan unggah CSV (maksimal 1 file .csv, 5 MB).');
    });

    uppy.on('upload', () => {
      setIsUploading(true);
      setErrorMsg('');
    });

    uppy.on('upload-success', (_file, response) => {
      setIsUploading(false);
      const body = response?.body;
      if (body && body.success) {
        setErrorMsg('');
        setPreviewResult(body);
      } else {
        setErrorMsg(body?.message || 'Respons pratinjau CSV tidak valid.');
      }
    });

    uppy.on('upload-error', (_file, error, response) => {
      setIsUploading(false);
      const xhr = response || error?.request;
      const status = xhr?.status;
      let serverMsg = '';
      if (xhr?.responseText) {
        try {
          const parsed = JSON.parse(xhr.responseText);
          serverMsg = parsed.message || '';
        } catch {
          serverMsg = '';
        }
      }

      if (status === 401) {
        setErrorMsg(serverMsg || 'Sesi login Anda telah berakhir. Silakan login kembali sebagai Administrator.');
      } else if (status === 403) {
        setErrorMsg(serverMsg || 'Akses ditolak: Anda tidak memiliki izin untuk mengimpor data CSV.');
      } else if (status === 413) {
        setErrorMsg(serverMsg || 'Ukuran file CSV melebihi batas maksimum 5 MB.');
      } else if (status === 415) {
        setErrorMsg(serverMsg || 'Tipe berkas tidak didukung. Harap unggah berkas CSV (.csv).');
      } else if (!status || status === 0) {
        setErrorMsg('Gagal terhubung ke server. Periksa koneksi jaringan atau status server API.');
      } else {
        setErrorMsg(serverMsg || error?.message || 'Gagal memproses pratinjau file CSV.');
      }
    });

    uppy.on('cancel-all', () => {
      setIsUploading(false);
    });

    uppyRef.current = uppy;

    return () => {
      uppy.destroy();
      uppyRef.current = null;
    };
  }, [targetType, previewResult, commitResult]);

  // Reset Uppy dan seluruh state pratinjau/konfirmasi
  const handleReset = () => {
    if (uppyRef.current) {
      uppyRef.current.cancelAll();
    }
    setIsUploading(false);
    setPreviewResult(null);
    setCommitResult(null);
    setRollbackOnError(false);
    setErrorMsg('');
  };

  // Switch target
  const handleTargetChange = (type) => {
    setTargetType(type);
    handleReset();
  };

  // Commit Import
  const handleCommit = async () => {
    if (!previewResult || !previewResult.rows || previewResult.rows.length === 0) return;

    setIsCommitting(true);
    setErrorMsg('');
    try {
      const res = await adminService.commitCsv(targetType, previewResult.rows, rollbackOnError);
      if (res.success) {
        if (uppyRef.current) {
          uppyRef.current.cancelAll();
        }
        setCommitResult(res);
      }
    } catch (err) {
      if (err.status === 401) {
        setErrorMsg(err.message || 'Sesi login Anda telah berakhir. Silakan login kembali.');
      } else if (err.status === 403) {
        setErrorMsg(err.message || 'Akses ditolak: Anda tidak memiliki izin menyimpan data impor.');
      } else {
        setErrorMsg(err.message || 'Terjadi kesalahan saat menyimpan data import.');
      }
    } finally {
      setIsCommitting(false);
    }
  };

  // Download Sample Template
  const handleDownloadSample = () => {
    let csvContent = '';
    let fileName = '';

    if (targetType === 'penduduk') {
      csvContent = 'tahun,kode_wilayah,provinsi,agama,jumlah\n2025,31,DKI Jakarta,Islam,9200000\n2025,31,DKI Jakarta,Kristen,950000\n2026,32,Jawa Barat,Islam,45000000\n2026,51,Bali,Hindu,3700000\n';
      fileName = 'template_import_penduduk.csv';
    } else {
      csvContent = 'tahun,kode_wilayah,provinsi,agama,jenis,jumlah\n2025,31,DKI Jakarta,Islam,Masjid,3400\n2025,31,DKI Jakarta,Kristen,Gereja Kristen,1200\n2026,51,Bali,Hindu,Pura,4800\n2026,32,Jawa Barat,Buddha,Vihara,280\n';
      fileName = 'template_import_rumah_ibadah.csv';
    }

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="admin-view-content">
      {/* Header */}
      <div className="admin-header-row">
        <div>
          <h2 className="admin-page-heading">Import Data (CSV)</h2>
          <p className="admin-page-subheading">
            Unggah data massal dengan pratinjau, validasi kesalahan per baris, dan proteksi rollback batch
          </p>
        </div>
        <button onClick={handleDownloadSample} className="btn-admin-secondary btn-icon-text">
          <Download size={15} /> Unduh Format Template CSV
        </button>
      </div>

      {/* Target Selector Tabs */}
      <div className="admin-tabs-nav">
        <button
          className={`tab-btn ${targetType === 'penduduk' ? 'active' : ''}`}
          onClick={() => handleTargetChange('penduduk')}
          disabled={isUploading || isCommitting}
        >
          Data Penduduk Menurut Agama
        </button>
        <button
          className={`tab-btn ${targetType === 'rumah_ibadah' ? 'active' : ''}`}
          onClick={() => handleTargetChange('rumah_ibadah')}
          disabled={isUploading || isCommitting}
        >
          Data Fasilitas Rumah Ibadah
        </button>
      </div>

      {/* Upload Box Card dengan Uppy Dashboard */}
      {!previewResult && !commitResult && (
        <div className="admin-panel-card">
          <div style={{ marginBottom: '12px', fontSize: '0.88rem', color: '#475569' }}>
            Target Impor Aktif: <strong>{targetType === 'penduduk' ? 'Data Penduduk Menurut Agama' : 'Data Fasilitas Rumah Ibadah'}</strong>
          </div>

          <div ref={uppyContainerRef} />

          {errorMsg && (
            <div className="admin-alert alert-danger" style={{ marginTop: '16px' }}>
              <AlertCircle size={18} />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Guide Card */}
          <div className="import-guide-box">
            <div className="guide-header">
              <Info size={16} color="#0284c7" />
              <strong>Aturan Format CSV:</strong>
            </div>
            <ul className="guide-list">
              <li>
                <strong>Kolom Wajib Penduduk:</strong> <code>tahun</code>, <code>kode_wilayah</code> (atau <code>provinsi</code>), <code>agama</code>, <code>jumlah</code>.
              </li>
              <li>
                <strong>Kolom Wajib Rumah Ibadah:</strong> <code>tahun</code>, <code>kode_wilayah</code>, <code>provinsi</code>, <code>agama</code>, <code>jenis</code>, <code>jumlah</code>.
              </li>
              <li>
                <strong>Pemeriksaan Otomatis:</strong> Setiap baris diverifikasi terhadap master provinsi dan master agama, nilai jumlah numerik, dan duplikasi data.
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* Preview Result Card */}
      {previewResult && !commitResult && (
        <div className="preview-container">
          {/* Summary Badges */}
          <div className="preview-summary-grid">
            <div className="preview-stat-box box-total">
              <span className="p-label">Total Baris CSV</span>
              <span className="p-num">{previewResult.totalRows}</span>
            </div>
            <div className="preview-stat-box box-valid">
              <span className="p-label">Baris Valid (Siap Disimpan)</span>
              <span className="p-num">{previewResult.validCount}</span>
            </div>
            <div className="preview-stat-box box-invalid">
              <span className="p-label">Baris Bermasalah (Akan Dilewati)</span>
              <span className="p-num">{previewResult.invalidCount}</span>
            </div>
          </div>

          {errorMsg && (
            <div className="admin-alert alert-danger" style={{ marginBottom: '16px' }}>
              <AlertCircle size={18} />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Commit Options and Actions */}
          <div className="preview-controls-bar">
            <div className="rollback-toggle-box">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={rollbackOnError}
                  onChange={(e) => setRollbackOnError(e.target.checked)}
                />
                <span>
                  <strong>Rollback Batch:</strong> Batalkan seluruh proses jika ditemukan minimal 1 baris salah. (Bila tidak dicentang, hanya baris valid yang disimpan).
                </span>
              </label>
            </div>

            <div className="preview-actions-btns">
              <button
                type="button"
                onClick={handleReset}
                className="btn-admin-secondary"
                disabled={isCommitting}
              >
                Ganti File
              </button>
              <button
                type="button"
                onClick={handleCommit}
                className="btn-admin-primary btn-icon-text"
                disabled={isCommitting || (rollbackOnError && previewResult.invalidCount > 0) || previewResult.validCount === 0}
              >
                {isCommitting ? (
                  <>
                    <span className="spinner-sm" /> Menyimpan ke Database...
                  </>
                ) : (
                  <>
                    <Check size={16} /> Simpan {previewResult.validCount} Baris Valid
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Per-Row Preview Table */}
          <div className="admin-table-card">
            <div className="card-header-simple">
              <h4>Laporan Validasi Per Baris</h4>
              <span className="sub-hint">Maksimal 100 baris pertama ditampilkan pada pratinjau</span>
            </div>
            <div className="table-responsive">
              <table className="admin-data-table table-preview">
                <thead>
                  <tr>
                    <th style={{ width: '60px' }}>Baris</th>
                    <th style={{ width: '90px' }}>Status</th>
                    <th style={{ width: '80px' }}>Tahun</th>
                    <th style={{ width: '70px' }}>Kode</th>
                    <th>Provinsi</th>
                    <th>Agama</th>
                    {targetType === 'rumah_ibadah' && <th>Jenis Rumah Ibadah</th>}
                    <th style={{ textAlign: 'right' }}>Jumlah</th>
                    <th>Keterangan / Laporan Kesalahan</th>
                  </tr>
                </thead>
                <tbody>
                  {previewResult.rows.slice(0, 100).map((r) => (
                    <tr key={r.rowNumber} className={r.isValid ? 'row-valid' : 'row-invalid'}>
                      <td><strong>#{r.rowNumber}</strong></td>
                      <td>
                        {r.isValid ? (
                          <span className="badge-status-valid">
                            <CheckCircle2 size={13} /> Valid
                          </span>
                        ) : (
                          <span className="badge-status-invalid">
                            <XCircle size={13} /> Gagal
                          </span>
                        )}
                      </td>
                      <td>{r.tahun}</td>
                      <td><code>{r.kode_wilayah || '-'}</code></td>
                      <td>{r.provinsi || '-'}</td>
                      <td>{r.agama || '-'}</td>
                      {targetType === 'rumah_ibadah' && <td>{r.jenis || '-'}</td>}
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>
                        {isNaN(r.jumlah) ? r.jumlah : Number(r.jumlah).toLocaleString('id-ID')}
                      </td>
                      <td>
                        {r.isValid ? (
                          <span className="text-valid-hint">Data valid, siap diimpor</span>
                        ) : (
                          <ul className="row-errors-list">
                            {r.errors.map((err, i) => (
                              <li key={i}>{err}</li>
                            ))}
                          </ul>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Commit Result Success Card */}
      {commitResult && (
        <div className="admin-panel-card success-result-card">
          <div className="success-icon-wrap">
            <CheckCircle2 size={54} color="#059669" />
          </div>
          <h3 className="success-title">Import Data Selesai Dilakukan!</h3>
          <p className="success-desc">{commitResult.message}</p>

          <div className="success-metrics-grid">
            <div className="s-metric">
              <span className="s-val text-green">{commitResult.totalImported}</span>
              <span className="s-lbl">Baris Berhasil Disimpan</span>
            </div>
            <div className="s-metric">
              <span className="s-val text-amber">{commitResult.skippedErrors}</span>
              <span className="s-lbl">Baris Bermasalah Dilewati</span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', marginTop: '24px' }}>
            <button onClick={handleReset} className="btn-admin-primary">
              Import File CSV Lainnya
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
