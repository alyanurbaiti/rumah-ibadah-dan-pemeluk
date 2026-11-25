// src/components/admin/AdminFeedbackState.jsx
import React from 'react';
import { AlertCircle, Inbox, RefreshCw } from 'lucide-react';
import AdminButton from './AdminButton';

/**
 * AdminSkeleton
 * Pulsing placeholder for cards, tables, and texts.
 */
export function AdminSkeleton({
  type = 'text', // 'text' | 'card' | 'row'
  className = '',
  style = {}
}) {
  const typeClass = type === 'card' ? 'admin-skeleton-card' : (type === 'row' ? 'admin-skeleton-table-row' : 'admin-skeleton-text');
  return <div className={`admin-skeleton ${typeClass} ${className}`.trim()} style={style} />;
}

/**
 * AdminEmptyState
 * Centered state when queries or filters yield zero results.
 */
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

/**
 * AdminErrorBanner
 * Error notification box with retry button.
 */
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
