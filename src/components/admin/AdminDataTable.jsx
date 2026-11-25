// File: src/components/admin/AdminDataTable.jsx
// Fungsi: Komponen tabel data panel admin dengan sticky header, baris zebra, perataan kolom, dan status skeleton loading.
// Dipakai oleh: AdminPendudukView.jsx, AdminRumahIbadahView.jsx, AdminUsersView.jsx, AdminLogsView.jsx, AdminMasterDataView.jsx.
import React from 'react';

// Menampilkan tabel data tabular responsif dengan dukungan baris skeleton saat loading.
// Input props: columns (array konfigurasi kolom), data (array rekaman data), isLoading (boolean), emptyMessage, zebra, stickyHeader. Output: kontainer tabel admin.
export default function AdminDataTable({
  columns = [],
  data = [],
  isLoading = false,
  emptyMessage = 'Tidak ada data untuk filter yang dipilih.',
  zebra = false,
  stickyHeader = true,
  className = '',
  rowKey = (item, idx) => item?.id || idx
}) {
  return (
    <div className={`admin-table-container-v2 ${className}`.trim()}>
      <table className={`admin-table-v2 ${stickyHeader ? 'sticky-header' : ''} ${zebra ? 'table-zebra' : ''}`.trim()}>
        <thead>
          <tr>
            {columns.map((col, idx) => {
              const alignClass = col.align === 'right' ? 'align-right' : (col.align === 'center' ? 'align-center' : '');
              return (
                <th
                  key={col.key || idx}
                  className={alignClass}
                  style={col.width ? { width: col.width } : {}}
                >
                  {col.label}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {isLoading ? (
            // Baris placeholder skeleton saat data sedang dimuat
            Array.from({ length: 4 }).map((_, rIdx) => (
              <tr key={`skeleton-${rIdx}`}>
                {columns.map((col, cIdx) => (
                  <td key={`skeleton-cell-${cIdx}`}>
                    <div className="admin-skeleton admin-skeleton-text" style={{ width: col.align === 'right' ? '60%' : '85%', marginLeft: col.align === 'right' ? 'auto' : 0 }} />
                  </td>
                ))}
              </tr>
            ))
          ) : data.length === 0 ? (
            <tr>
              <td colSpan={columns.length} style={{ textAlign: 'center', padding: '36px 16px', color: '#64748b' }}>
                {emptyMessage}
              </td>
            </tr>
          ) : (
            data.map((row, rIdx) => (
              <tr key={rowKey(row, rIdx)}>
                {columns.map((col, cIdx) => {
                  const alignClass = col.align === 'right' ? 'align-right' : (col.align === 'center' ? 'align-center' : '');
                  const cellValue = col.render ? col.render(row[col.key], row, rIdx) : row[col.key];
                  return (
                    <td key={col.key || cIdx} className={alignClass}>
                      {cellValue !== undefined && cellValue !== null ? cellValue : '–'}
                    </td>
                  );
                })}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
