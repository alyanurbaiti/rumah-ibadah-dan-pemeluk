// File: src/components/admin/AdminButton.jsx
// Fungsi: Komponen tombol standar panel admin dengan varian warna, ukuran, status loading, dan ikon.
// Dipakai oleh: AdminDashboardView.jsx, AdminPageHeader.jsx, AdminFeedbackState.jsx, AdminImportCsvView.jsx.
import React from 'react';
import { Loader2 } from 'lucide-react';

// Komponen tombol standar panel admin dengan transisi halus tanpa efek getar (jitter) saat hover.
// Input props: children, variant ('primary'|'secondary'|'outline'|'ghost'|'danger'), size ('sm'|'md'|'lg'), icon, loading, disabled, onClick. Output: elemen button.
export default function AdminButton({
  children,
  variant = 'primary', // 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger'
  size = 'md',        // 'sm' | 'md' | 'lg'
  icon = null,
  iconPosition = 'left',
  loading = false,
  disabled = false,
  type = 'button',
  onClick,
  className = '',
  title = '',
  ...props
}) {
  const variantClass = `admin-btn-${variant}`;
  const sizeClass = `admin-btn-${size}`;
  const disabledState = disabled || loading;

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabledState}
      title={title}
      className={`admin-btn ${variantClass} ${sizeClass} ${disabledState ? 'btn-disabled' : ''} ${className}`.trim()}
      {...props}
    >
      {loading ? (
        <Loader2 size={size === 'sm' ? 13 : 15} className="animate-spin" />
      ) : (
        icon && iconPosition === 'left' && icon
      )}
      <span>{children}</span>
      {!loading && icon && iconPosition === 'right' && icon}
    </button>
  );
}
