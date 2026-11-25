// src/components/admin/AdminFilterBar.jsx
import React from 'react';

/**
 * AdminFilterBar
 * Card wrapper with responsive grid, label-above-control pattern, and 40px inputs/selects.
 */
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

/**
 * AdminFilterGroup
 * Grouping label and input/select together with standard typography.
 */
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
