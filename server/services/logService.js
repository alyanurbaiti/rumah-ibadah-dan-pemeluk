// File: server/services/logService.js
// Fungsi: Layanan pencatatan rekam jejak audit (audit log) atas semua aktivitas pengguna ke tabel activity_logs.
// Hubungan: Dipanggil oleh authRoutes.js, adminRoutes.js, dan importRoutes.js pada setiap mutasi data atau percobaan masuk.

import pool from '../db.js';

// Menyimpan baris rekam aktivitas administratif ke tabel activity_logs termasuk nilai sebelum dan sesudah perubahan
// Input: Objek parameter (userId, username, action, entity, entityId, deskripsi, nilaiSebelum, nilaiSesudah, req) | Output: Promise void
export async function logActivity({
  userId = null,
  username = 'Sistem',
  action,
  entity,
  entityId = null,
  deskripsi,
  nilaiSebelum = null,
  nilaiSesudah = null,
  req = null
}) {
  try {
    // Mendeteksi alamat IP pemohon melalui header proxy atau socket koneksi
    let ipAddress = '127.0.0.1';
    if (req) {
      ipAddress =
        req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
        req.socket?.remoteAddress ||
        req.ip ||
        '127.0.0.1';
    }

    // Query penyisipan rekam aktivitas ke tabel activity_logs
    const query = `
      INSERT INTO activity_logs 
      (user_id, username, action, entity, entity_id, deskripsi, nilai_sebelum, nilai_sesudah, ip_address, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
    `;

    const values = [
      userId,
      username,
      action,
      entity,
      entityId !== null ? String(entityId) : null,
      deskripsi,
      nilaiSebelum !== null && nilaiSebelum !== undefined ? JSON.stringify(nilaiSebelum) : null,
      nilaiSesudah !== null && nilaiSesudah !== undefined ? JSON.stringify(nilaiSesudah) : null,
      ipAddress
    ];

    await pool.query(query, values);
  } catch (err) {
    console.error('Failed to write activity log:', err.message);
  }
}
