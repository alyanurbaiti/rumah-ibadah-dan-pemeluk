// src/components/admin/AdminPageHeader.jsx
import React from 'react';

/**
 * AdminPageHeader
 * Standardized module header with pill badge, period tag, title, description, and action buttons.
 */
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
