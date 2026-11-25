// File: src/components/admin/AdminSectionCard.jsx
// Fungsi: Kartu bagian (section) serbaguna di halaman admin dengan header judul, ikon, subjudul, dan aksi samping.
// Dipakai oleh: AdminDashboardView.jsx, AdminPendudukView.jsx, AdminRumahIbadahView.jsx, AdminReportsView.jsx.
import React from 'react';

// Kontainer kartu putih dengan header terstruktur dan badan konten dinamis.
// Input props: title, icon, subtitle, action (elemen kontrol samping), children, className, noPadding. Output: kartu section admin.
export default function AdminSectionCard({
  title = '',
  icon = null,
  subtitle = '',
  action = null,
  children,
  className = '',
  noPadding = false
}) {
  return (
    <div className={`admin-section-card ${className}`.trim()}>
      {(title || action) && (
        <div className="admin-section-header">
          <div className="admin-section-titles">
            {title && (
              <h3 className="admin-section-title">
                {icon}
                <span>{title}</span>
              </h3>
            )}
            {subtitle && <p className="admin-section-subtitle">{subtitle}</p>}
          </div>

          {action && (
            <div className="admin-section-action">
              {action}
            </div>
          )}
        </div>
      )}

      <div className={`admin-section-body ${noPadding ? 'no-padding' : ''}`.trim()}>
        {children}
      </div>
    </div>
  );
}
