// File: src/components/admin/AdminFilterBar.jsx
// Fungsi: Pembungkus bilah filter responsif panel admin dengan tata letak grid dan grup input label-kontrol standar.
// Dipakai oleh: AdminDashboardView.jsx, AdminPendudukView.jsx, AdminRumahIbadahView.jsx, AdminReportsView.jsx.
import React from 'react';

// Kontainer kartu bilah filter dengan grid responsif untuk menyusun dropdown dan kontrol aksi.
// Input props: children (daftar kontrol filter), className, actions (elemen aksi samping). Output: kontainer filter bar.
export function AdminFilterBar({
  children,
  className = '',
  actions = null
}) {
  return (
    <div className={`admin-filter-container ${className}`.trim()}>
      <div className="admin-filter-grid">
        {children}
        {actions && (
          <div className="admin-filter-actions-col">
            {actions}
          </div>
        )}
      </div>
    </div>
  );
}

// Pengelompok label di atas kontrol form (input/select) dengan tipografi seragam.
// Input props: label, icon, children (elemen kontrol form), style. Output: elemen grup filter.
export function AdminFilterGroup({
  label = '',
  icon = null,
  children,
  className = '',
  style = {}
}) {
  return (
    <div className={`admin-filter-group ${className}`.trim()} style={style}>
      {label && (
        <label className="admin-filter-label">
          {icon}
          <span>{label}</span>
        </label>
      )}
      {children}
    </div>
  );
}

export default AdminFilterBar;
