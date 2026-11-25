// src/components/admin/AdminProvinceChip.jsx
import React from 'react';
import { X } from 'lucide-react';

export const PROVINCE_PALETTE = [
  { bg: '#059669', light: '#ecfdf5', border: '#a7f3d0', text: '#065f46' }, // Emerald
  { bg: '#2563eb', light: '#eff6ff', border: '#bfdbfe', text: '#1e40af' }, // Blue
  { bg: '#7c3aed', light: '#f5f3ff', border: '#ddd6fe', text: '#5b21b6' }, // Purple
  { bg: '#ea580c', light: '#fff7ed', border: '#fed7aa', text: '#9a3412' }, // Orange
  { bg: '#e11d48', light: '#fff1f2', border: '#fecdd3', text: '#9f1239' }  // Rose
];

/**
 * AdminProvinceChip
 * Tag for selected province with dot indicator and remove button.
 */
export default function AdminProvinceChip({
  province = '',
  index = 0,
  onRemove = null,
  removable = true,
  colorConfig = null,
  className = ''
}) {
  const color = colorConfig || PROVINCE_PALETTE[index % PROVINCE_PALETTE.length];

  return (
    <span
      className={`admin-province-chip ${className}`.trim()}
      style={{
        backgroundColor: color.light,
        borderColor: color.border,
        color: color.text
      }}
    >
      <span
        className="admin-province-chip-dot"
        style={{ backgroundColor: color.bg }}
      />
      <span>{province}</span>
      {removable && onRemove && (
        <button
          type="button"
          onClick={() => onRemove(province)}
          className="admin-province-chip-remove"
          title={`Hapus ${province}`}
          aria-label={`Hapus ${province}`}
        >
          <X size={13} />
        </button>
      )}
    </span>
  );
}
