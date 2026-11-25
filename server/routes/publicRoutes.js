// File: server/routes/publicRoutes.js
// Fungsi: Menyediakan rute API publik untuk membaca data rumah ibadah, penduduk, ringkasan nasional, dan versi data.
// Hubungan: Digunakan oleh antarmuka website publik (dataService.js) dan penyedia konteks DataContext.jsx.

import express from 'express';
import pool from '../db.js';
import { getDataVersion } from '../services/metaService.js';

const router = express.Router();

// Mengatur header HTTP agar peramban tidak menyimpan cache respons data publik
// Input: res (objek Express Response)
function setNoCache(res) {
  res.set({
    'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
    'Pragma': 'no-cache',
    'Expires': '0'
  });
}

// Handler publik untuk mengambil metadata nomor versi data terkini (data_version)
// Method: GET /api/public/meta | Akses: Publik | Output: { success, versi, updatedAt }
export async function getPublicMeta(req, res) {
  try {
    setNoCache(res);
    const meta = await getDataVersion();
    res.json({
      success: true,
      versi: Number(meta.versi) || 1,
      updatedAt: meta.updated_at
    });
  } catch (error) {
    console.error('Error fetching public meta:', error);
    res.status(500).json({
      success: false,
      error: 'Gagal mengambil metadata versi',
      message: error.message
    });
  }
}

// Handler publik untuk mengambil daftar data rumah ibadah yang digabungkan dengan informasi provinsi
// Method: GET /api/public/rumah-ibadah | Akses: Publik | Query: tahun, kode_wilayah, agama
export async function getPublicRumahIbadah(req, res) {
  try {
    setNoCache(res);
    const { tahun, kode_wilayah, agama } = req.query;
    // Kueri penggabungan tabel rumah_ibadah dengan tabel provinsi
    let query = `
      SELECT 
        r.id AS "id",
        r.tahun AS "Tahun",
        r.kode_wilayah AS "Kode Wilayah",
        p.nama AS "Provinsi",
        p.gugus_wilayah AS "gugus_wilayah",
        r.jenis AS "Jenis Rumah Ibadah",
        r.jumlah AS "Jumlah Rumah Ibadah",
        r.agama AS "Agama"
      FROM rumah_ibadah r
      JOIN provinsi p ON r.kode_wilayah = p.kode_wilayah
      WHERE 1=1
    `;
    const params = [];

    if (tahun) {
      query += ' AND r.tahun = ?';
      params.push(Number(tahun));
    }
    if (kode_wilayah) {
      query += ' AND r.kode_wilayah = ?';
      params.push(String(kode_wilayah));
    }
    if (agama) {
      query += ' AND r.agama = ?';
      params.push(String(agama));
    }

    query += ' ORDER BY r.tahun DESC, r.kode_wilayah ASC, r.agama ASC, r.jenis ASC';

    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching public rumah_ibadah:', error);
    res.status(500).json({
      error: 'Gagal mengambil data rumah ibadah dari database',
      message: error.message
    });
  }
}

// Handler publik untuk mengambil data kependudukan per agama yang digabungkan dengan master provinsi
// Method: GET /api/public/penduduk | Akses: Publik | Query: tahun, kode_wilayah, agama
export async function getPublicPenduduk(req, res) {
  try {
    setNoCache(res);
    const { tahun, kode_wilayah, agama } = req.query;
    // Kueri penggabungan tabel penduduk dengan tabel provinsi
    let query = `
      SELECT 
        p.id AS "id",
        p.tahun AS "tahun",
        p.kode_wilayah AS "kode_wilayah",
        pr.nama AS "provinsi",
        pr.gugus_wilayah AS "gugus_wilayah",
        p.agama AS "agama",
        p.jumlah AS "jumlah_penduduk"
      FROM penduduk p
      JOIN provinsi pr ON p.kode_wilayah = pr.kode_wilayah
      WHERE 1=1
    `;
    const params = [];

    if (tahun) {
      query += ' AND p.tahun = ?';
      params.push(Number(tahun));
    }
    if (kode_wilayah) {
      query += ' AND p.kode_wilayah = ?';
      params.push(String(kode_wilayah));
    }
    if (agama) {
      query += ' AND p.agama = ?';
      params.push(String(agama));
    }

    query += ' ORDER BY p.tahun DESC, p.kode_wilayah ASC, p.agama ASC';

    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching public penduduk:', error);
    res.status(500).json({
      error: 'Gagal mengambil data penduduk dari database',
      message: error.message
    });
  }
}

// Endpoint publik untuk rekapitulasi ringkasan angka nasional (total rumah ibadah, penduduk, provinsi, dan tahun aktif)
// Method: GET /api/public/summary | Akses: Publik | Output: { totalRumahIbadah, totalPenduduk, totalProvinsi, periodeTahun }
router.get('/summary', async (req, res) => {
  try {
    setNoCache(res);
    // Menghitung agregat seluruh data kependudukan dan fasilitas rumah ibadah di basis data
    const [[{ totalRumahIbadah }]] = await pool.query('SELECT COALESCE(SUM(jumlah), 0) AS totalRumahIbadah FROM rumah_ibadah');
    const [[{ totalPenduduk }]] = await pool.query('SELECT COALESCE(SUM(jumlah), 0) AS totalPenduduk FROM penduduk');
    const [[{ totalProvinsi }]] = await pool.query('SELECT COUNT(*) AS totalProvinsi FROM provinsi');
    const [years] = await pool.query(`
      SELECT DISTINCT tahun FROM (
        SELECT tahun FROM master_periode
        UNION
        SELECT tahun FROM penduduk
        UNION
        SELECT tahun FROM rumah_ibadah
      ) t ORDER BY tahun ASC
    `);

    res.json({
      totalRumahIbadah: Number(totalRumahIbadah),
      totalPenduduk: Number(totalPenduduk),
      totalProvinsi: Number(totalProvinsi),
      periodeTahun: years.map(y => y.tahun)
    });
  } catch (error) {
    console.error('Error fetching public summary:', error);
    res.status(500).json({ error: error.message });
  }
});

// Pendaftaran rute-rute publik
router.get('/meta', getPublicMeta);
router.get('/rumah-ibadah', getPublicRumahIbadah);
router.get('/penduduk', getPublicPenduduk);

export default router;
