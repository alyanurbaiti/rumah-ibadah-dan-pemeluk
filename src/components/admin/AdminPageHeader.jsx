// File: src/components/admin/AdminPageHeader.jsx
// Fungsi: Header standar modul panel admin yang memuat badge modul, tag periode waktu, judul utama, deskripsi, dan tombol aksi.
// Dipakai oleh: AdminDashboardView.jsx, AdminPendudukView.jsx, AdminRumahIbadahView.jsx, AdminUsersView.jsx, dll.
import React from 'react';

// Menampilkan banner judul modul halaman admin beserta badge status dan tombol tindakan.
// Input props: badgeIcon, badgeText, periodText, title, description, actions, className. Output: elemen kartu header admin.
export default function AdminPageHeader({
  badgeIcon = null,
  badgeText = 'Modul Analitik',
  periodText = '',
  title = '',
  description = '',
  actions = null,
  className = ''
}) {
  return (
    <div className={`admin-page-header-card ${className}`.trim()}>
      <div className="admin-header-top-row">
        <div className="admin-header-titles-col">
          <div className="admin-badge-meta-row">
            {badgeText && (
              <span className="admin-module-badge">
                {badgeIcon}
                <span>{badgeText}</span>
              </span>
            )}
            {periodText && (
              <span className="admin-period-tag">
                {periodText}
              </span>
            )}
          </div>
          <h1 className="admin-header-main-title">{title}</h1>
          {description && <p className="admin-header-desc">{description}</p>}
        </div>

        {actions && (
          <div className="admin-header-actions-group">
            {actions}
          </div>
        )}
      </div>
    </div>
  );
}
