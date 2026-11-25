// src/services/adminService.js
import { refreshData } from './dataService';

const BASE_URL = '/api';

async function fetchJson(endpoint, options = {}) {
  const defaultOptions = {
    credentials: 'include', // Important for httpOnly cookies!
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

export const adminService = {
  // Auth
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

  // Dashboard Stats
  async getDashboardStats(tahun) {
    const query = tahun ? `?tahun=${tahun}` : '';
    return fetchJson(`/admin/dashboard-stats${query}`);
  },

  // Penduduk CRUD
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

  // Rumah Ibadah CRUD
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

  // Import CSV
  async previewCsv(file, targetType) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('targetType', targetType);

    const res = await fetch(`${BASE_URL}/admin/import/preview`, {
      method: 'POST',
      credentials: 'include',
      body: formData
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || 'Gagal memproses pratinjau CSV');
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

  // Master Data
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

  // Users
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

  // Logs
  async getLogs(params = {}) {
    const query = new URLSearchParams(params).toString();
    return fetchJson(`/admin/logs?${query}`);
  },

  // Reports
  async getProvinceReport(tahun) {
    return fetchJson(`/admin/reports/summary-by-province?tahun=${tahun || ''}`);
  },

  async getReligionReport(tahun) {
    return fetchJson(`/admin/reports/summary-by-religion?tahun=${tahun || ''}`);
  },

  // Analytics (Modul Pimpinan/Analis)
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
