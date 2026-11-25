// File: server/services/metaService.js
// Fungsi: Mengelola dan memperbarui nomor versi data global pada tabel data_meta untuk sinkronisasi antarmuka.
// Hubungan: Dipanggil oleh adminRoutes.js dan importRoutes.js setiap ada mutasi data, serta publicRoutes.js saat polling.

import pool from '../db.js';

// Menaikkan nilai versi data (data_version) pada tabel data_meta secara inkremental (+1)
// Input: client (pool default atau koneksi transaksi aktif) | Output: Objek { versi, updated_at }
export async function incrementDataVersion(client = pool) {
  try {
    // Memperbarui versi data secara atomik menggunakan klausul ON DUPLICATE KEY UPDATE
    await client.query(`
      INSERT INTO data_meta (kunci, versi)
      VALUES ('data_version', 1)
      ON DUPLICATE KEY UPDATE versi = versi + 1, updated_at = CURRENT_TIMESTAMP
    `);
    const [rows] = await client.query(`
      SELECT versi, updated_at FROM data_meta WHERE kunci = 'data_version'
    `);
    return rows[0] || { versi: 1 };
  } catch (error) {
    console.error('Error incrementing data version:', error);
    throw error;
  }
}

// Mengambil nomor versi dan cap waktu pembaruan data global saat ini dari tabel data_meta
// Input: Tidak ada | Output: Objek { versi: number, updated_at: Date }
export async function getDataVersion() {
  try {
    const [rows] = await pool.query(`
      SELECT versi, updated_at FROM data_meta WHERE kunci = 'data_version'
    `);
    if (rows.length === 0) {
      // Inisialisasi awal versi data ke nilai 1 jika baris belum tersedia
      await pool.query(`
        INSERT IGNORE INTO data_meta (kunci, versi) VALUES ('data_version', 1)
      `);
      return { versi: 1, updated_at: new Date() };
    }
    return rows[0];
  } catch (error) {
    console.error('Error getting data version:', error);
    throw error;
  }
}
