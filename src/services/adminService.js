// File: src/services/adminService.js
// Fungsi: Layanan klien API untuk seluruh interaksi backend panel admin (autentikasi, CRUD data, impor CSV, master data, users, logs, laporan).
// Hubungan: Dipanggil oleh halaman dan komponen admin di src/pages/admin/* untuk melakukan permintaan HTTP terproteksi dengan kredensial cookie.

import { refreshData } from './dataService';

const BASE_URL = '/api';

// Fungsi pembantu untuk mengeksekusi fetch HTTP dengan kredensial cookie otomatis dan penanganan galat terstandarisasi
// Input: endpoint (string, URL parsial), options (RequestInit opsional) | Output: Promise objek data respons JSON
async function fetchJson(endpoint, options = {}) {
  const defaultOptions = {
    credentials: 'include', // Mengikutsertakan cookie httpOnly saat pemanggilan endpoint admin
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    }
  };

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    ...defaultOptions,
    ...options
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.message || `Request failed with status ${response.status}`);
    error.status = response.status;
    error.code = data.code;
    error.data = data;
    throw error;
  }

  return data;
}

// Objek layanan tunggal (singleton service) yang membungkus seluruh endpoint API administratif
export const adminService = {
  // Autentikasi Pengguna: Login, Logout, Cek Sesi, dan Ganti Kata Sandi
  async login(username, password) {
    return fetchJson('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    });
  },

  async logout() {
    return fetchJson('/auth/logout', { method: 'POST' });
  },

  async getMe() {
    return fetchJson('/auth/me');
  },

  async changePassword(currentPassword, newPassword, confirmPassword) {
    return fetchJson('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword, confirmPassword })
    });
  },

  // Statistik Agregat Dashboard Admin
  async getDashboardStats(tahun) {
    const query = tahun ? `?tahun=${tahun}` : '';
    return fetchJson(`/admin/dashboard-stats${query}`);
  },

  // Operasi CRUD Data Kependudukan
  async getPenduduk(params = {}) {
    const query = new URLSearchParams(params).toString();
    return fetchJson(`/admin/penduduk?${query}`);
  },

  async createPenduduk(payload) {
    const res = await fetchJson('/admin/penduduk', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    refreshData().catch(() => {});
    return res;
  },

  async updatePenduduk(id, payload) {
    const res = await fetchJson(`/admin/penduduk/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
    refreshData().catch(() => {});
    return res;
  },

  async deletePenduduk(id) {
    const res = await fetchJson(`/admin/penduduk/${id}`, { method: 'DELETE' });
    refreshData().catch(() => {});
    return res;
  },

  // Operasi CRUD Data Rumah Ibadah
  async getRumahIbadah(params = {}) {
    const query = new URLSearchParams(params).toString();
    return fetchJson(`/admin/rumah-ibadah?${query}`);
  },

  async createRumahIbadah(payload) {
    const res = await fetchJson('/admin/rumah-ibadah', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    refreshData().catch(() => {});
    return res;
  },

  async updateRumahIbadah(id, payload) {
    const res = await fetchJson(`/admin/rumah-ibadah/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
    refreshData().catch(() => {});
    return res;
  },

  async deleteRumahIbadah(id) {
    const res = await fetchJson(`/admin/rumah-ibadah/${id}`, { method: 'DELETE' });
    refreshData().catch(() => {});
    return res;
  },

  // Alur Impor Berkas CSV (URL Pratinjau Uppy XHRUpload & Komit Batch)
  getImportPreviewUrl(targetType) {
    return `${BASE_URL}/admin/import/preview?targetType=${encodeURIComponent(targetType)}`;
  },

  async previewCsv(file, targetType) {
    const res = await fetch(this.getImportPreviewUrl(targetType), {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': file.type || 'text/csv',
        'X-Filename': encodeURIComponent(file.name || 'upload.csv'),
        'X-Target-Type': targetType
      },
      body: file
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const error = new Error(data.message || 'Gagal memproses pratinjau CSV');
      error.status = res.status;
      throw error;
    }
    return data;
  },

  async commitCsv(targetType, rows, rollbackOnError = false) {
    const res = await fetchJson('/admin/import/commit', {
      method: 'POST',
      body: JSON.stringify({ targetType, rows, rollbackOnError })
    });
    refreshData().catch(() => {});
    return res;
  },

  // Manajemen Master Data (Provinsi, Agama, Jenis Rumah Ibadah, Periode, Sumber Data)
  async getMaster(type, params = {}) {
    const query = new URLSearchParams(params).toString();
    return fetchJson(`/admin/master/${type}?${query}`);
  },

  async createMaster(type, payload) {
    const res = await fetchJson(`/admin/master/${type}`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    refreshData().catch(() => {});
    return res;
  },

  async updateMaster(type, id, payload) {
    const res = await fetchJson(`/admin/master/${type}/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
    refreshData().catch(() => {});
    return res;
  },

  async deleteMaster(type, id) {
    const res = await fetchJson(`/admin/master/${type}/${id}`, { method: 'DELETE' });
    refreshData().catch(() => {});
    return res;
  },

  // Manajemen Akun Pengguna Panel Admin (Administrator dan Analis)
  async getUsers() {
    return fetchJson('/admin/users');
  },

  async createUser(payload) {
    return fetchJson('/admin/users', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async updateUser(id, payload) {
    return fetchJson(`/admin/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
  },

  async resetUserPassword(id, newPassword) {
    return fetchJson(`/admin/users/${id}/reset-password`, {
      method: 'PUT',
      body: JSON.stringify({ newPassword })
    });
  },

  async unlockUser(id) {
    return fetchJson(`/admin/users/${id}/unlock`, { method: 'PUT' });
  },

  async deleteUser(id) {
    return fetchJson(`/admin/users/${id}`, { method: 'DELETE' });
  },

  // Manajemen Riwayat Audit Log Aktivitas
  async getLogs(params = {}) {
    const query = new URLSearchParams(params).toString();
    return fetchJson(`/admin/logs?${query}`);
  },

  // Ekstraksi Rekapitulasi Laporan
  async getProvinceReport(tahun) {
    return fetchJson(`/admin/reports/summary-by-province?tahun=${tahun || ''}`);
  },

  async getReligionReport(tahun) {
    return fetchJson(`/admin/reports/summary-by-religion?tahun=${tahun || ''}`);
  },

  // Analitik Lanjutan Khusus Peran Pimpinan / Analis
  async getAnalyticsMap(params = {}) {
    const query = new URLSearchParams(params).toString();
    return fetchJson(`/admin/analitik/peta?${query}`);
  },

  async getAnalyticsTrends(params = {}) {
    const query = new URLSearchParams(params).toString();
    return fetchJson(`/admin/analitik/tren?${query}`);
  },

  async getAnalyticsRatio(params = {}) {
    const query = new URLSearchParams(params).toString();
    return fetchJson(`/admin/analitik/rasio?${query}`);
  }
};
