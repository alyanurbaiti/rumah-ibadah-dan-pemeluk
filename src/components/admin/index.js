// File: src/components/admin/index.js
// Fungsi: Berkas barrel ekspor untuk seluruh komponen antarmuka admin agar mudah diimpor dari satu pintu.
// Dipakai oleh: AdminDashboardView.jsx, AdminPendudukView.jsx, AdminRumahIbadahView.jsx, AdminImportCsvView.jsx, dll.
export { default as AdminPageHeader } from './AdminPageHeader.jsx';
export { default as AdminButton } from './AdminButton.jsx';
export { default as AdminFilterBar, AdminFilterGroup } from './AdminFilterBar.jsx';
export { default as AdminStatCard } from './AdminStatCard.jsx';
export { default as AdminSectionCard } from './AdminSectionCard.jsx';
export { default as AdminDataTable } from './AdminDataTable.jsx';
export { default as AdminProvinceChip, PROVINCE_PALETTE } from './AdminProvinceChip.jsx';
export { default as AdminDualAxisChart } from './AdminDualAxisChart.jsx';
export { default as TrendAreaChart } from './TrendAreaChart.jsx';
export { AdminSkeleton, AdminEmptyState, AdminErrorBanner } from './AdminFeedbackState.jsx';
