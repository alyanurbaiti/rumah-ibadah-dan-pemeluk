// src/components/admin/AdminSectionCard.jsx
import React from 'react';

/**
 * AdminSectionCard
 * White rounded card with a consistent header, title, subtitle, right-side actions, and body.
 */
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
