// File: src/components/admin/AdminFeedbackState.jsx
// Fungsi: Komponen feedback antarmuka admin meliputi status loading skeleton, state kosong (empty state), dan banner error.
// Dipakai oleh: AdminDataTable.jsx, AdminDashboardView.jsx, AdminPendudukView.jsx, AdminRumahIbadahView.jsx.
import React from 'react';
import { AlertCircle, Inbox, RefreshCw } from 'lucide-react';
import AdminButton from './AdminButton';

// Placeholder animasi pulsa untuk kartu, baris tabel, atau teks yang sedang dimuat.
// Input props: type ('text'|'card'|'row'), className, style. Output: elemen div skeleton.
export function AdminSkeleton({
  type = 'text', // 'text' | 'card' | 'row'
  className = '',
  style = {}
}) {
  const typeClass = type === 'card' ? 'admin-skeleton-card' : (type === 'row' ? 'admin-skeleton-table-row' : 'admin-skeleton-text');
  return <div className={`admin-skeleton ${typeClass} ${className}`.trim()} style={style} />;
}

// Menampilkan pesan terpusat ketika hasil filter atau kueri data kosong.
// Input props: icon, title, description, action (tombol aksi opsional). Output: kontainer empty state.
export function AdminEmptyState({
  icon = <Inbox size={28} />,
  title = 'Tidak Ada Data',
  description = 'Tidak ada catatan data yang sesuai dengan kriteria filter saat ini.',
  action = null,
  className = ''
}) {
  return (
    <div className={`admin-empty-state ${className}`.trim()}>
      <div className="admin-empty-icon-box">
        {icon}
      </div>
      <h4 className="admin-empty-title">{title}</h4>
      {description && <p className="admin-empty-desc">{description}</p>}
      {action}
    </div>
  );
}

// Kotak notifikasi kesalahan dengan tombol coba lagi (retry) untuk memicu pemuatan ulang data.
// Input props: title, message, onRetry (fungsi callback retry). Output: elemen banner error.
export function AdminErrorBanner({
  title = 'Terjadi Kesalahan',
  message = 'Gagal memuat data dari server API.',
  onRetry = null,
  className = ''
}) {
  return (
    <div className={`admin-error-banner ${className}`.trim()} role="alert">
      <div className="admin-error-icon">
        <AlertCircle size={20} />
      </div>
      <div className="admin-error-content">
        <div className="admin-error-title">{title}</div>
        <div className="admin-error-desc">{message}</div>
      </div>
      {onRetry && (
        <AdminButton
          variant="secondary"
          size="sm"
          icon={<RefreshCw size={13} />}
          onClick={onRetry}
          style={{ borderColor: '#fecaca', background: '#ffffff', color: '#991b1b' }}
        >
          Coba Lagi
        </AdminButton>
      )}
    </div>
  );
}

export default {
  AdminSkeleton,
  AdminEmptyState,
  AdminErrorBanner
};
