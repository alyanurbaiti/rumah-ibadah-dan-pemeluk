// File: server/routes/adminRoutes.js
// Fungsi: Menyediakan seluruh endpoint operasional panel admin (statistik dashboard, CRUD penduduk & rumah ibadah, master data, users, logs, laporan).
// Hubungan: Dipanggil oleh modul-modul admin di frontend via adminService.js; mengimplementasikan otorisasi RBAC (Administrator vs Pimpinan/Analis).

import express from 'express';
import bcrypt from 'bcryptjs';
import pool from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { logActivity } from '../services/logService.js';
import { incrementDataVersion } from '../services/metaService.js';
import analyticsRoutes, { getAgamaCondition } from './analyticsRoutes.js';

const router = express.Router();

// Seluruh rute di bawah /api/admin/* wajib terautentikasi (requireAuth)
router.use(requireAuth);

// Middleware penjaga mutasi global: Melarang metode POST, PUT, DELETE, PATCH untuk peran selain Administrator (HTTP 403 Forbidden)
router.use((req, res, next) => {
  if (['POST', 'PUT', 'DELETE', 'PATCH'].includes(req.method)) {
    if (req.user?.role !== 'admin') {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN',
        message: 'Akses ditolak: Peran Pimpinan/Analis hanya memiliki hak akses baca (read-only). Semua tindakan penambahan, pengubahan, dan penghapusan data dilarang.'
      });
    }
  }
  next();
});

// Modul khusus Administrator: Manajemen pengguna dan log aktivitas terlarang untuk Analis bahkan pada metode GET (HTTP 403)
router.use('/users', requireAdmin);
router.use('/logs', requireAdmin);

// Memasang sub-rute analitik lanjutan (/peta, /tren, /rasio)
router.use('/analitik', analyticsRoutes);

// Alias rute dashboard untuk meneruskan permintaan ke endpoint /dashboard-stats
router.get('/dashboard', async (req, res, next) => {
  req.url = '/dashboard-stats';
  return router.handle(req, res, next);
});

// ==========================================
// 1. DASHBOARD STATS
// ==========================================

// Mengambil ringkasan statistik agregat dashboard panel admin (tahun terpilih, total kumulatif, log aktivitas terbaru, dan distribusi agama)
// Method: GET /api/admin/dashboard-stats | Akses: Terautentikasi (Admin & Analis) | Query: tahun (opsional, default: tahun terbaru)
router.get('/dashboard-stats', async (req, res) => {
  try {
    // 1. Determine available years and target year
    const [yearsRows] = await pool.query(`
      SELECT DISTINCT tahun FROM (
        SELECT tahun FROM master_periode
        UNION
        SELECT tahun FROM penduduk
        UNION
        SELECT tahun FROM rumah_ibadah
      ) t ORDER BY tahun DESC
    `);
    const availableYears = yearsRows.map(y => Number(y.tahun));
    const latestYearInDb = availableYears[0] || 2025;
    const selectedYear = req.query.tahun ? Number(req.query.tahun) : latestYearInDb;

    // 2. Statistics for the selected year (e.g., 2025)
    const [[{ totalPendudukTahun }]] = await pool.query(
      'SELECT COALESCE(SUM(jumlah), 0) AS totalPendudukTahun FROM penduduk WHERE tahun = ?',
      [selectedYear]
    );

    const [[{ totalRumahTahun }]] = await pool.query(
      'SELECT COALESCE(SUM(jumlah), 0) AS totalRumahTahun FROM rumah_ibadah WHERE tahun = ?',
      [selectedYear]
    );

    // 3. All-time cumulative sums & row counts
    const [[{ allTimePenduduk }]] = await pool.query('SELECT COALESCE(SUM(jumlah), 0) AS allTimePenduduk FROM penduduk');
    const [[{ allTimeRumah }]] = await pool.query('SELECT COALESCE(SUM(jumlah), 0) AS allTimeRumah FROM rumah_ibadah');
    const [[{ totalProvinsi }]] = await pool.query('SELECT COUNT(*) AS totalProvinsi FROM provinsi');
    const [[{ countRumahRows }]] = await pool.query('SELECT COUNT(*) AS countRumahRows FROM rumah_ibadah');
    const [[{ countPendudukRows }]] = await pool.query('SELECT COUNT(*) AS countPendudukRows FROM penduduk');

    // 4. Recent activity logs (last 10)
    const [recentLogs] = await pool.query(
      'SELECT id, username, action, entity, deskripsi, created_at FROM activity_logs ORDER BY created_at DESC LIMIT 10'
    );

    // 5. Distribution by religion for the selected year
    const [agamaDist] = await pool.query(
      `SELECT agama, SUM(jumlah) as total 
       FROM penduduk 
       WHERE tahun = ? 
       GROUP BY agama 
       ORDER BY total DESC`,
      [selectedYear]
    );

    // 6. Distribution of house of worship by religion for the selected year
    const [rumahDist] = await pool.query(
      `SELECT agama, SUM(jumlah) as total 
       FROM rumah_ibadah 
       WHERE tahun = ? 
       GROUP BY agama 
       ORDER BY total DESC`,
      [selectedYear]
    );

    res.json({
      success: true,
      stats: {
        selectedYear,
        totalPenduduk: Number(totalPendudukTahun),
        totalRumahIbadah: Number(totalRumahTahun),
        allTimeTotalPenduduk: Number(allTimePenduduk),
        allTimeTotalRumah: Number(allTimeRumah),
        totalProvinsi: Number(totalProvinsi),
        countRumahRows: Number(countRumahRows),
        countPendudukRows: Number(countPendudukRows),
        latestYear: latestYearInDb
      },
      availableYears,
      recentLogs,
      agamaDistribution: agamaDist,
      rumahDistribution: rumahDist
    });
  } catch (err) {
    console.error('Error fetching admin dashboard stats:', err);
    res.status(500).json({ success: false, message: 'Gagal memuat statistik dashboard.' });
  }
});

// ==========================================
// 2. DATA PENDUDUK (CRUD)
// ==========================================

// Mengambil daftar data kependudukan dengan paginasi, pencarian teks, filter tahun, kode wilayah, agama, dan opsi pengurutan kolom
// Method: GET /api/admin/penduduk | Akses: Terautentikasi (Admin & Analis) | Query: page, limit, search, tahun, kode_wilayah, agama, sortBy, sortOrder
router.get('/penduduk', async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(5, parseInt(req.query.limit, 10) || 15));
    const offset = (page - 1) * limit;

    const { search, tahun, kode_wilayah, agama, sortBy = 'p.tahun', sortOrder = 'DESC' } = req.query;

    let whereClause = ' WHERE 1=1';
    const params = [];

    if (search) {
      whereClause += ' AND (pr.nama LIKE ? OR p.kode_wilayah LIKE ? OR p.agama LIKE ?)';
      const s = `%${search.trim()}%`;
      params.push(s, s, s);
    }
    if (tahun) {
      whereClause += ' AND p.tahun = ?';
      params.push(Number(tahun));
    }
    if (kode_wilayah) {
      whereClause += ' AND p.kode_wilayah = ?';
      params.push(String(kode_wilayah));
    }
    if (agama) {
      const cond = getAgamaCondition(agama, 'p');
      whereClause += cond.sql;
      params.push(...cond.params);
    }

    // Safe sorting
    const allowedSortFields = {
      'id': 'p.id',
      'tahun': 'p.tahun',
      'kode_wilayah': 'p.kode_wilayah',
      'provinsi': 'pr.nama',
      'agama': 'p.agama',
      'jumlah': 'p.jumlah'
    };
    const sortField = allowedSortFields[sortBy] || 'p.tahun';
    const order = sortOrder?.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    // Count total
    const countQuery = `
      SELECT COUNT(*) AS total 
      FROM penduduk p
      LEFT JOIN provinsi pr ON p.kode_wilayah = pr.kode_wilayah
      ${whereClause}
    `;
    const [[{ total }]] = await pool.query(countQuery, params);

    // Fetch paginated data
    const dataQuery = `
      SELECT 
        p.id,
        p.tahun,
        p.kode_wilayah,
        COALESCE(pr.nama, 'Tidak Diketahui') AS provinsi,
        pr.gugus_wilayah,
        p.agama,
        p.jumlah
      FROM penduduk p
      LEFT JOIN provinsi pr ON p.kode_wilayah = pr.kode_wilayah
      ${whereClause}
      ORDER BY ${sortField} ${order}, p.kode_wilayah ASC, p.agama ASC
      LIMIT ? OFFSET ?
    `;
    const [rows] = await pool.query(dataQuery, [...params, limit, offset]);

    res.json({
      success: true,
      data: rows,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    });
  } catch (err) {
    console.error('Error fetching penduduk in admin:', err);
    res.status(500).json({ success: false, message: 'Gagal memuat data penduduk.' });
  }
});

// Menambahkan data penduduk baru ke database dengan penolakan terhadap duplikasi entri (tahun, kode wilayah, dan agama yang sama)
// Method: POST /api/admin/penduduk | Akses: Administrator | Dampak: Insert tabel penduduk, sinkronisasi master_periode, versi data++, log aktivitas
router.post('/penduduk', async (req, res) => {
  const connection = await pool.getConnection();
  try {
    const { tahun, kode_wilayah, agama, jumlah } = req.body;

    if (!tahun || !kode_wilayah || !agama || jumlah === undefined || jumlah === null) {
      return res.status(400).json({
        success: false,
        message: 'Tahun, kode wilayah, agama, dan jumlah penduduk wajib diisi.'
      });
    }

    const yr = Number(tahun);
    const kode = String(kode_wilayah).trim();
    const ag = String(agama).trim();
    const jml = parseInt(jumlah, 10);

    if (isNaN(jml) || jml < 0) {
      return res.status(400).json({
        success: false,
        message: 'Jumlah penduduk harus berupa angka bulat positif atau nol.'
      });
    }

    await connection.beginTransaction();

    // Check duplicate
    const [existing] = await connection.query(
      'SELECT id FROM penduduk WHERE tahun = ? AND kode_wilayah = ? AND agama = ?',
      [yr, kode, ag]
    );

    if (existing.length > 0) {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        code: 'DUPLICATE_ENTRY',
        message: `Data ganda ditolak: Data penduduk untuk Tahun ${yr}, Provinsi (${kode}), Agama ${ag} sudah ada dalam sistem.`
      });
    }

    const [result] = await connection.query(
      'INSERT INTO penduduk (tahun, kode_wilayah, agama, jumlah) VALUES (?, ?, ?, ?)',
      [yr, kode, ag, jml]
    );

    const newId = result.insertId;
    const newData = { id: newId, tahun: yr, kode_wilayah: kode, agama: ag, jumlah: jml };

    // Ensure year exists in master_periode
    await connection.query(
      'INSERT IGNORE INTO master_periode (tahun, status, keterangan) VALUES (?, "aktif", ?)',
      [yr, `Periode data statistik tahun ${yr}`]
    );

    // Increment data version in the same transaction
    await incrementDataVersion(connection);

    await connection.commit();

    await logActivity({
      userId: req.user.id,
      username: req.user.username,
      action: 'CREATE',
      entity: 'penduduk',
      entityId: newId,
      deskripsi: `Menambah data penduduk: Tahun ${yr}, Kode ${kode}, Agama ${ag}, Jumlah ${jml.toLocaleString('id-ID')}`,
      nilaiSesudah: newData,
      req
    });

    res.status(201).json({
      success: true,
      message: 'Data penduduk berhasil ditambahkan.',
      data: newData
    });
  } catch (err) {
    await connection.rollback();
    console.error('Error inserting penduduk:', err);
    res.status(500).json({ success: false, message: 'Gagal menambahkan data penduduk.' });
  } finally {
    connection.release();
  }
});

// Memperbarui rekaman data penduduk berdasarkan ID dengan validasi pencegahan duplikasi data ganda di baris lain
// Method: PUT /api/admin/penduduk/:id | Akses: Administrator | Dampak: Update tabel penduduk, sinkronisasi periode, versi data++, log aktivitas
router.put('/penduduk/:id', async (req, res) => {
  const connection = await pool.getConnection();
  try {
    const id = parseInt(req.params.id, 10);
    const { tahun, kode_wilayah, agama, jumlah } = req.body;

    const [oldRows] = await connection.query('SELECT * FROM penduduk WHERE id = ?', [id]);
    if (oldRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Data penduduk tidak ditemukan.' });
    }
    const oldData = oldRows[0];

    const yr = Number(tahun ?? oldData.tahun);
    const kode = String(kode_wilayah ?? oldData.kode_wilayah).trim();
    const ag = String(agama ?? oldData.agama).trim();
    const jml = jumlah !== undefined ? parseInt(jumlah, 10) : oldData.jumlah;

    if (isNaN(jml) || jml < 0) {
      return res.status(400).json({
        success: false,
        message: 'Jumlah penduduk harus berupa angka bulat positif atau nol.'
      });
    }

    await connection.beginTransaction();

    // Check duplicate if key changed
    const [existing] = await connection.query(
      'SELECT id FROM penduduk WHERE tahun = ? AND kode_wilayah = ? AND agama = ? AND id != ?',
      [yr, kode, ag, id]
    );

    if (existing.length > 0) {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        code: 'DUPLICATE_ENTRY',
        message: `Perubahan dibatalkan: Data penduduk untuk Tahun ${yr}, Provinsi (${kode}), Agama ${ag} sudah tercatat di baris lain.`
      });
    }

    await connection.query(
      'UPDATE penduduk SET tahun = ?, kode_wilayah = ?, agama = ?, jumlah = ? WHERE id = ?',
      [yr, kode, ag, jml, id]
    );

    // Ensure year exists in master_periode
    await connection.query(
      'INSERT IGNORE INTO master_periode (tahun, status, keterangan) VALUES (?, "aktif", ?)',
      [yr, `Periode data statistik tahun ${yr}`]
    );

    // Increment data version in the same transaction
    await incrementDataVersion(connection);

    await connection.commit();

    const newData = { id, tahun: yr, kode_wilayah: kode, agama: ag, jumlah: jml };

    await logActivity({
      userId: req.user.id,
      username: req.user.username,
      action: 'UPDATE',
      entity: 'penduduk',
      entityId: id,
      deskripsi: `Memperbarui data penduduk ID #${id} (${ag}, Tahun ${yr})`,
      nilaiSebelum: oldData,
      nilaiSesudah: newData,
      req
    });

    res.json({
      success: true,
      message: 'Data penduduk berhasil diperbarui.',
      data: newData
    });
  } catch (err) {
    await connection.rollback();
    console.error('Error updating penduduk:', err);
    res.status(500).json({ success: false, message: 'Gagal memperbarui data penduduk.' });
  } finally {
    connection.release();
  }
});

// Menghapus rekaman data penduduk berdasarkan ID dari database
// Method: DELETE /api/admin/penduduk/:id | Akses: Administrator | Dampak: Delete baris tabel penduduk, versi data++, pencatatan log aktivitas
router.delete('/penduduk/:id', async (req, res) => {
  const connection = await pool.getConnection();
  try {
    const id = parseInt(req.params.id, 10);

    const [oldRows] = await connection.query('SELECT * FROM penduduk WHERE id = ?', [id]);
    if (oldRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Data tidak ditemukan.' });
    }
    const oldData = oldRows[0];

    await connection.beginTransaction();

    await connection.query('DELETE FROM penduduk WHERE id = ?', [id]);

    // Increment data version in the same transaction
    await incrementDataVersion(connection);

    await connection.commit();

    await logActivity({
      userId: req.user.id,
      username: req.user.username,
      action: 'DELETE',
      entity: 'penduduk',
      entityId: id,
      deskripsi: `Menghapus data penduduk ID #${id} (Tahun ${oldData.tahun}, Kode ${oldData.kode_wilayah}, Agama ${oldData.agama}, Jumlah ${oldData.jumlah})`,
      nilaiSebelum: oldData,
      req
    });

    res.json({
      success: true,
      message: 'Data penduduk berhasil dihapus.'
    });
  } catch (err) {
    await connection.rollback();
    console.error('Error deleting penduduk:', err);
    res.status(500).json({ success: false, message: 'Gagal menghapus data penduduk.' });
  } finally {
    connection.release();
  }
});

// ==========================================
// 3. DATA RUMAH IBADAH (CRUD)
// ==========================================

// Mengambil daftar fasilitas rumah ibadah dengan paginasi, pencarian multi-kolom, filter tahun, kode wilayah, agama, jenis, dan sorting
// Method: GET /api/admin/rumah-ibadah | Akses: Terautentikasi (Admin & Analis) | Query: page, limit, search, tahun, kode_wilayah, agama, jenis, sortBy, sortOrder
router.get('/rumah-ibadah', async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(5, parseInt(req.query.limit, 10) || 15));
    const offset = (page - 1) * limit;

    const { search, tahun, kode_wilayah, agama, jenis, sortBy = 'r.tahun', sortOrder = 'DESC' } = req.query;

    let whereClause = ' WHERE 1=1';
    const params = [];

    if (search) {
      whereClause += ' AND (p.nama LIKE ? OR r.kode_wilayah LIKE ? OR r.agama LIKE ? OR r.jenis LIKE ?)';
      const s = `%${search.trim()}%`;
      params.push(s, s, s, s);
    }
    if (tahun) {
      whereClause += ' AND r.tahun = ?';
      params.push(Number(tahun));
    }
    if (kode_wilayah) {
      whereClause += ' AND r.kode_wilayah = ?';
      params.push(String(kode_wilayah));
    }
    if (agama) {
      const cond = getAgamaCondition(agama, 'r');
      whereClause += cond.sql;
      params.push(...cond.params);
    }
    if (jenis) {
      whereClause += ' AND r.jenis = ?';
      params.push(String(jenis));
    }

    const allowedSortFields = {
      'id': 'r.id',
      'tahun': 'r.tahun',
      'kode_wilayah': 'r.kode_wilayah',
      'provinsi': 'p.nama',
      'agama': 'r.agama',
      'jenis': 'r.jenis',
      'jumlah': 'r.jumlah'
    };
    const sortField = allowedSortFields[sortBy] || 'r.tahun';
    const order = sortOrder?.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    const countQuery = `
      SELECT COUNT(*) AS total 
      FROM rumah_ibadah r
      LEFT JOIN provinsi p ON r.kode_wilayah = p.kode_wilayah
      ${whereClause}
    `;
    const [[{ total }]] = await pool.query(countQuery, params);

    const dataQuery = `
      SELECT 
        r.id,
        r.tahun,
        r.kode_wilayah,
        COALESCE(p.nama, 'Tidak Diketahui') AS provinsi,
        p.gugus_wilayah,
        r.agama,
        r.jenis,
        r.jumlah
      FROM rumah_ibadah r
      LEFT JOIN provinsi p ON r.kode_wilayah = p.kode_wilayah
      ${whereClause}
      ORDER BY ${sortField} ${order}, r.kode_wilayah ASC, r.agama ASC, r.jenis ASC
      LIMIT ? OFFSET ?
    `;
    const [rows] = await pool.query(dataQuery, [...params, limit, offset]);

    res.json({
      success: true,
      data: rows,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    });
  } catch (err) {
    console.error('Error fetching rumah_ibadah in admin:', err);
    res.status(500).json({ success: false, message: 'Gagal memuat data rumah ibadah.' });
  }
});

// Menambahkan data rumah ibadah baru dengan validasi keunikan kombinasi (tahun, kode wilayah, agama, jenis)
// Method: POST /api/admin/rumah-ibadah | Akses: Administrator | Dampak: Insert tabel rumah_ibadah, sinkronisasi periode, versi data++, log aktivitas
router.post('/rumah-ibadah', async (req, res) => {
  const connection = await pool.getConnection();
  try {
    const { tahun, kode_wilayah, agama, jenis, jumlah } = req.body;

    if (!tahun || !kode_wilayah || !agama || !jenis || jumlah === undefined || jumlah === null) {
      return res.status(400).json({
        success: false,
        message: 'Tahun, kode wilayah, agama, jenis, dan jumlah rumah ibadah wajib diisi.'
      });
    }

    const yr = Number(tahun);
    const kode = String(kode_wilayah).trim();
    const ag = String(agama).trim();
    const jns = String(jenis).trim();
    const jml = parseInt(jumlah, 10);

    if (isNaN(jml) || jml < 0) {
      return res.status(400).json({
        success: false,
        message: 'Jumlah rumah ibadah harus berupa angka bulat positif atau nol.'
      });
    }

    await connection.beginTransaction();

    // Duplicate check
    const [existing] = await connection.query(
      'SELECT id FROM rumah_ibadah WHERE tahun = ? AND kode_wilayah = ? AND agama = ? AND jenis = ?',
      [yr, kode, ag, jns]
    );

    if (existing.length > 0) {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        code: 'DUPLICATE_ENTRY',
        message: `Data ganda ditolak: Data rumah ibadah ${jns} (${ag}) untuk Tahun ${yr} di Provinsi (${kode}) sudah ada.`
      });
    }

    const [result] = await connection.query(
      'INSERT INTO rumah_ibadah (tahun, kode_wilayah, agama, jenis, jumlah) VALUES (?, ?, ?, ?, ?)',
      [yr, kode, ag, jns, jml]
    );

    const newId = result.insertId;
    const newData = { id: newId, tahun: yr, kode_wilayah: kode, agama: ag, jenis: jns, jumlah: jml };

    // Ensure year exists in master_periode
    await connection.query(
      'INSERT IGNORE INTO master_periode (tahun, status, keterangan) VALUES (?, "aktif", ?)',
      [yr, `Periode data statistik tahun ${yr}`]
    );

    // Increment data version in the same transaction
    await incrementDataVersion(connection);

    await connection.commit();

    await logActivity({
      userId: req.user.id,
      username: req.user.username,
      action: 'CREATE',
      entity: 'rumah_ibadah',
      entityId: newId,
      deskripsi: `Menambah data rumah ibadah: ${jns} (${ag}), Tahun ${yr}, Kode ${kode}, Jumlah ${jml.toLocaleString('id-ID')}`,
      nilaiSesudah: newData,
      req
    });

    res.status(201).json({
      success: true,
      message: 'Data rumah ibadah berhasil ditambahkan.',
      data: newData
    });
  } catch (err) {
    await connection.rollback();
    console.error('Error inserting rumah_ibadah:', err);
    res.status(500).json({ success: false, message: 'Gagal menambahkan data rumah ibadah.' });
  } finally {
    connection.release();
  }
});

// Memperbarui rekaman data rumah ibadah berdasarkan ID dengan pengecekan bebas duplikasi di baris lain
// Method: PUT /api/admin/rumah-ibadah/:id | Akses: Administrator | Dampak: Update tabel rumah_ibadah, versi data++, pencatatan log aktivitas
router.put('/rumah-ibadah/:id', async (req, res) => {
  const connection = await pool.getConnection();
  try {
    const id = parseInt(req.params.id, 10);
    const { tahun, kode_wilayah, agama, jenis, jumlah } = req.body;

    const [oldRows] = await connection.query('SELECT * FROM rumah_ibadah WHERE id = ?', [id]);
    if (oldRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Data rumah ibadah tidak ditemukan.' });
    }
    const oldData = oldRows[0];

    const yr = Number(tahun ?? oldData.tahun);
    const kode = String(kode_wilayah ?? oldData.kode_wilayah).trim();
    const ag = String(agama ?? oldData.agama).trim();
    const jns = String(jenis ?? oldData.jenis).trim();
    const jml = jumlah !== undefined ? parseInt(jumlah, 10) : oldData.jumlah;

    if (isNaN(jml) || jml < 0) {
      return res.status(400).json({
        success: false,
        message: 'Jumlah harus berupa angka bulat positif atau nol.'
      });
    }

    await connection.beginTransaction();

    // Duplicate check
    const [existing] = await connection.query(
      'SELECT id FROM rumah_ibadah WHERE tahun = ? AND kode_wilayah = ? AND agama = ? AND jenis = ? AND id != ?',
      [yr, kode, ag, jns, id]
    );

    if (existing.length > 0) {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        code: 'DUPLICATE_ENTRY',
        message: `Perubahan ditolak: Data ${jns} (${ag}) untuk Tahun ${yr} di Provinsi (${kode}) sudah ada di baris lain.`
      });
    }

    await connection.query(
      'UPDATE rumah_ibadah SET tahun = ?, kode_wilayah = ?, agama = ?, jenis = ?, jumlah = ? WHERE id = ?',
      [yr, kode, ag, jns, jml, id]
    );

    // Ensure year exists in master_periode
    await connection.query(
      'INSERT IGNORE INTO master_periode (tahun, status, keterangan) VALUES (?, "aktif", ?)',
      [yr, `Periode data statistik tahun ${yr}`]
    );

    // Increment data version in the same transaction
    await incrementDataVersion(connection);

    await connection.commit();

    const newData = { id, tahun: yr, kode_wilayah: kode, agama: ag, jenis: jns, jumlah: jml };

    await logActivity({
      userId: req.user.id,
      username: req.user.username,
      action: 'UPDATE',
      entity: 'rumah_ibadah',
      entityId: id,
      deskripsi: `Memperbarui data rumah ibadah ID #${id} (${jns}, ${ag})`,
      nilaiSebelum: oldData,
      nilaiSesudah: newData,
      req
    });

    res.json({
      success: true,
      message: 'Data rumah ibadah berhasil diperbarui.',
      data: newData
    });
  } catch (err) {
    await connection.rollback();
    console.error('Error updating rumah_ibadah:', err);
    res.status(500).json({ success: false, message: 'Gagal memperbarui data rumah ibadah.' });
  } finally {
    connection.release();
  }
});

// Menghapus data fasilitas rumah ibadah berdasarkan ID dari database
// Method: DELETE /api/admin/rumah-ibadah/:id | Akses: Administrator | Dampak: Delete baris tabel rumah_ibadah, versi data++, pencatatan log aktivitas
router.delete('/rumah-ibadah/:id', async (req, res) => {
  const connection = await pool.getConnection();
  try {
    const id = parseInt(req.params.id, 10);

    const [oldRows] = await connection.query('SELECT * FROM rumah_ibadah WHERE id = ?', [id]);
    if (oldRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Data tidak ditemukan.' });
    }
    const oldData = oldRows[0];

    await connection.beginTransaction();

    await connection.query('DELETE FROM rumah_ibadah WHERE id = ?', [id]);

    // Increment data version in the same transaction
    await incrementDataVersion(connection);

    await connection.commit();

    await logActivity({
      userId: req.user.id,
      username: req.user.username,
      action: 'DELETE',
      entity: 'rumah_ibadah',
      entityId: id,
      deskripsi: `Menghapus data rumah ibadah ID #${id} (${oldData.jenis}, ${oldData.agama}, Tahun ${oldData.tahun}, Jumlah ${oldData.jumlah})`,
      nilaiSebelum: oldData,
      req
    });

    res.json({
      success: true,
      message: 'Data rumah ibadah berhasil dihapus.'
    });
  } catch (err) {
    await connection.rollback();
    console.error('Error deleting rumah_ibadah:', err);
    res.status(500).json({ success: false, message: 'Gagal menghapus data rumah ibadah.' });
  } finally {
    connection.release();
  }
});

// ==========================================
// 4. MASTER DATA (Provinsi, Agama, Jenis, Periode, Sumber Data)
// ==========================================

// Mengambil seluruh master data provinsi terdaftar diurutkan berdasarkan kode wilayah
// Method: GET /api/admin/master/provinsi | Akses: Terautentikasi (Admin & Analis) | Output: Daftar 34 provinsi
router.get('/master/provinsi', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM provinsi ORDER BY kode_wilayah ASC');
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Menambahkan master data provinsi baru (kode wilayah, nama provinsi, gugus kepulauan)
// Method: POST /api/admin/master/provinsi | Akses: Administrator | Dampak: Insert tabel provinsi, versi data++, log aktivitas
router.post('/master/provinsi', async (req, res) => {
  try {
    const { kode_wilayah, nama, gugus_wilayah } = req.body;
    if (!kode_wilayah || !nama) {
      return res.status(400).json({ success: false, message: 'Kode wilayah dan nama provinsi wajib diisi.' });
    }
    const kode = String(kode_wilayah).trim();
    const nm = String(nama).trim();
    const gugus = String(gugus_wilayah || '').trim();

    const [existing] = await pool.query('SELECT kode_wilayah FROM provinsi WHERE kode_wilayah = ?', [kode]);
    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: `Provinsi dengan kode ${kode} sudah ada.` });
    }

    await pool.query('INSERT INTO provinsi (kode_wilayah, nama, gugus_wilayah) VALUES (?, ?, ?)', [kode, nm, gugus]);
    await incrementDataVersion(pool);
    const newData = { kode_wilayah: kode, nama: nm, gugus_wilayah: gugus };

    await logActivity({
      userId: req.user.id,
      username: req.user.username,
      action: 'CREATE',
      entity: 'provinsi',
      entityId: kode,
      deskripsi: `Menambah master provinsi: ${nm} (${kode})`,
      nilaiSesudah: newData,
      req
    });

    res.status(201).json({ success: true, message: 'Master provinsi berhasil ditambahkan.', data: newData });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Memperbarui informasi nama dan gugus kepulauan master provinsi berdasarkan kode wilayah
// Method: PUT /api/admin/master/provinsi/:kode | Akses: Administrator | Dampak: Update tabel provinsi, versi data++, log aktivitas
router.put('/master/provinsi/:kode', async (req, res) => {
  try {
    const kode = req.params.kode;
    const { nama, gugus_wilayah } = req.body;

    const [oldRows] = await pool.query('SELECT * FROM provinsi WHERE kode_wilayah = ?', [kode]);
    if (oldRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Provinsi tidak ditemukan.' });
    }
    const oldData = oldRows[0];

    const nm = nama ? String(nama).trim() : oldData.nama;
    const gugus = gugus_wilayah !== undefined ? String(gugus_wilayah).trim() : oldData.gugus_wilayah;

    await pool.query('UPDATE provinsi SET nama = ?, gugus_wilayah = ? WHERE kode_wilayah = ?', [nm, gugus, kode]);
    await incrementDataVersion(pool);
    const newData = { kode_wilayah: kode, nama: nm, gugus_wilayah: gugus };

    await logActivity({
      userId: req.user.id,
      username: req.user.username,
      action: 'UPDATE',
      entity: 'provinsi',
      entityId: kode,
      deskripsi: `Memperbarui master provinsi: ${nm} (${kode})`,
      nilaiSebelum: oldData,
      nilaiSesudah: newData,
      req
    });

    res.json({ success: true, message: 'Master provinsi berhasil diperbarui.', data: newData });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Menghapus master provinsi jika belum digunakan oleh data kependudukan atau rumah ibadah
// Method: DELETE /api/admin/master/provinsi/:kode | Akses: Administrator | Dampak: Delete tabel provinsi, versi data++, log aktivitas
router.delete('/master/provinsi/:kode', async (req, res) => {
  try {
    const kode = req.params.kode;
    const [oldRows] = await pool.query('SELECT * FROM provinsi WHERE kode_wilayah = ?', [kode]);
    if (oldRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Provinsi tidak ditemukan.' });
    }

    // Check usage
    const [[{ rCount }]] = await pool.query('SELECT COUNT(*) as rCount FROM rumah_ibadah WHERE kode_wilayah = ?', [kode]);
    const [[{ pCount }]] = await pool.query('SELECT COUNT(*) as pCount FROM penduduk WHERE kode_wilayah = ?', [kode]);

    if (rCount > 0 || pCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Tidak dapat menghapus provinsi ${kode} karena masih digunakan oleh ${rCount} data rumah ibadah dan ${pCount} data penduduk.`
      });
    }

    await pool.query('DELETE FROM provinsi WHERE kode_wilayah = ?', [kode]);
    await incrementDataVersion(pool);

    await logActivity({
      userId: req.user.id,
      username: req.user.username,
      action: 'DELETE',
      entity: 'provinsi',
      entityId: kode,
      deskripsi: `Menghapus master provinsi: ${oldRows[0].nama} (${kode})`,
      nilaiSebelum: oldRows[0],
      req
    });

    res.json({ success: true, message: 'Master provinsi berhasil dihapus.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Mengambil seluruh master data agama yang diakui dalam sistem
// Method: GET /api/admin/master/agama | Akses: Terautentikasi (Admin & Analis) | Output: Daftar master agama
router.get('/master/agama', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM master_agama ORDER BY id ASC');
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Menambahkan kategori master agama baru ke dalam database
// Method: POST /api/admin/master/agama | Akses: Administrator | Dampak: Insert tabel master_agama, versi data++, log aktivitas
router.post('/master/agama', async (req, res) => {
  try {
    const { nama, slug, keterangan } = req.body;
    if (!nama || !slug) {
      return res.status(400).json({ success: false, message: 'Nama dan slug agama wajib diisi.' });
    }

    const [resInsert] = await pool.query(
      'INSERT INTO master_agama (nama, slug, keterangan) VALUES (?, ?, ?)',
      [nama.trim(), slug.trim().toLowerCase(), keterangan || null]
    );
    await incrementDataVersion(pool);

    const newData = { id: resInsert.insertId, nama: nama.trim(), slug: slug.trim().toLowerCase(), keterangan };

    await logActivity({
      userId: req.user.id,
      username: req.user.username,
      action: 'CREATE',
      entity: 'master_agama',
      entityId: resInsert.insertId,
      deskripsi: `Menambah master agama: ${nama}`,
      nilaiSesudah: newData,
      req
    });

    res.status(201).json({ success: true, message: 'Master agama berhasil ditambahkan.', data: newData });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Memperbarui nama, slug, dan keterangan master agama berdasarkan ID
// Method: PUT /api/admin/master/agama/:id | Akses: Administrator | Dampak: Update tabel master_agama, versi data++, log aktivitas
router.put('/master/agama/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { nama, slug, keterangan } = req.body;

    const [oldRows] = await pool.query('SELECT * FROM master_agama WHERE id = ?', [id]);
    if (oldRows.length === 0) return res.status(404).json({ success: false, message: 'Data tidak ditemukan.' });

    await pool.query(
      'UPDATE master_agama SET nama = ?, slug = ?, keterangan = ? WHERE id = ?',
      [nama.trim(), slug.trim().toLowerCase(), keterangan || null, id]
    );
    await incrementDataVersion(pool);

    const newData = { id, nama: nama.trim(), slug: slug.trim().toLowerCase(), keterangan };
    await logActivity({
      userId: req.user.id,
      username: req.user.username,
      action: 'UPDATE',
      entity: 'master_agama',
      entityId: id,
      deskripsi: `Memperbarui master agama: ${nama}`,
      nilaiSebelum: oldRows[0],
      nilaiSesudah: newData,
      req
    });

    res.json({ success: true, message: 'Master agama berhasil diperbarui.', data: newData });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Menghapus data master agama berdasarkan ID
// Method: DELETE /api/admin/master/agama/:id | Akses: Administrator | Dampak: Delete tabel master_agama, versi data++, log aktivitas
router.delete('/master/agama/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const [oldRows] = await pool.query('SELECT * FROM master_agama WHERE id = ?', [id]);
    if (oldRows.length === 0) return res.status(404).json({ success: false, message: 'Data tidak ditemukan.' });

    await pool.query('DELETE FROM master_agama WHERE id = ?', [id]);
    await incrementDataVersion(pool);
    await logActivity({
      userId: req.user.id,
      username: req.user.username,
      action: 'DELETE',
      entity: 'master_agama',
      entityId: id,
      deskripsi: `Menghapus master agama: ${oldRows[0].nama}`,
      nilaiSebelum: oldRows[0],
      req
    });

    res.json({ success: true, message: 'Master agama berhasil dihapus.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Mengambil daftar master jenis rumah ibadah dengan filter opsional berdasarkan agama
// Method: GET /api/admin/master/jenis-rumah-ibadah | Akses: Terautentikasi (Admin & Analis) | Query: agama (opsional)
router.get('/master/jenis-rumah-ibadah', async (req, res) => {
  try {
    const { agama } = req.query;
    let query = 'SELECT * FROM master_jenis_rumah_ibadah';
    const params = [];
    if (agama) {
      const cond = getAgamaCondition(agama, '');
      query += cond.sql.replace(/^\s*AND\s*/i, ' WHERE ');
      params.push(...cond.params);
    }
    query += ' ORDER BY agama ASC, jenis ASC';
    const [rows] = await pool.query(query, params);
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Menambahkan klasifikasi jenis rumah ibadah baru untuk agama tertentu
// Method: POST /api/admin/master/jenis-rumah-ibadah | Akses: Administrator | Dampak: Insert master_jenis_rumah_ibadah, versi data++, log aktivitas
router.post('/master/jenis-rumah-ibadah', async (req, res) => {
  try {
    const { agama, jenis, keterangan } = req.body;
    if (!agama || !jenis) {
      return res.status(400).json({ success: false, message: 'Agama dan jenis rumah ibadah wajib diisi.' });
    }

    const [result] = await pool.query(
      'INSERT INTO master_jenis_rumah_ibadah (agama, jenis, keterangan) VALUES (?, ?, ?)',
      [agama.trim(), jenis.trim(), keterangan || null]
    );
    await incrementDataVersion(pool);

    const newData = { id: result.insertId, agama: agama.trim(), jenis: jenis.trim(), keterangan };
    await logActivity({
      userId: req.user.id,
      username: req.user.username,
      action: 'CREATE',
      entity: 'master_jenis',
      entityId: result.insertId,
      deskripsi: `Menambah master jenis rumah ibadah: ${jenis} (${agama})`,
      nilaiSesudah: newData,
      req
    });

    res.status(201).json({ success: true, message: 'Master jenis rumah ibadah berhasil ditambahkan.', data: newData });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: 'Jenis rumah ibadah ini sudah terdaftar untuk agama tersebut.' });
    }
    res.status(500).json({ success: false, message: err.message });
  }
});

// Menghapus klasifikasi jenis rumah ibadah berdasarkan ID
// Method: DELETE /api/admin/master/jenis-rumah-ibadah/:id | Akses: Administrator | Dampak: Delete master_jenis_rumah_ibadah, versi data++, log aktivitas
router.delete('/master/jenis-rumah-ibadah/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const [oldRows] = await pool.query('SELECT * FROM master_jenis_rumah_ibadah WHERE id = ?', [id]);
    if (oldRows.length === 0) return res.status(404).json({ success: false, message: 'Data tidak ditemukan.' });

    await pool.query('DELETE FROM master_jenis_rumah_ibadah WHERE id = ?', [id]);
    await incrementDataVersion(pool);
    await logActivity({
      userId: req.user.id,
      username: req.user.username,
      action: 'DELETE',
      entity: 'master_jenis',
      entityId: id,
      deskripsi: `Menghapus master jenis rumah ibadah: ${oldRows[0].jenis} (${oldRows[0].agama})`,
      nilaiSebelum: oldRows[0],
      req
    });

    res.json({ success: true, message: 'Master jenis rumah ibadah berhasil dihapus.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Mengambil daftar seluruh periode tahun analisis serta otomatis mensinkronkan tahun baru dari data
// Method: GET /api/admin/master/periode | Akses: Terautentikasi (Admin & Analis) | Output: Daftar master periode tahun
router.get('/master/periode', async (req, res) => {
  try {
    // Auto sync any years from data into master_periode
    await pool.query(`
      INSERT IGNORE INTO master_periode (tahun, status, keterangan)
      SELECT DISTINCT tahun, 'aktif', CONCAT('Periode statistik tahun ', tahun)
      FROM (
        SELECT tahun FROM penduduk
        UNION
        SELECT tahun FROM rumah_ibadah
      ) t
      WHERE tahun IS NOT NULL
    `);
    const [rows] = await pool.query('SELECT * FROM master_periode ORDER BY tahun ASC');
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Menambahkan periode tahun analisis statistik baru ke database
// Method: POST /api/admin/master/periode | Akses: Administrator | Dampak: Insert tabel master_periode, versi data++, log aktivitas
router.post('/master/periode', async (req, res) => {
  try {
    const { tahun, status = 'aktif', keterangan } = req.body;
    if (!tahun) return res.status(400).json({ success: false, message: 'Tahun wajib diisi.' });

    const yr = Number(tahun);
    const [result] = await pool.query(
      'INSERT INTO master_periode (tahun, status, keterangan) VALUES (?, ?, ?)',
      [yr, status, keterangan || null]
    );
    await incrementDataVersion(pool);

    const newData = { id: result.insertId, tahun: yr, status, keterangan };
    await logActivity({
      userId: req.user.id,
      username: req.user.username,
      action: 'CREATE',
      entity: 'master_periode',
      entityId: result.insertId,
      deskripsi: `Menambah master periode tahun: ${yr}`,
      nilaiSesudah: newData,
      req
    });

    res.status(201).json({ success: true, message: 'Periode tahun berhasil ditambahkan.', data: newData });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: `Periode tahun ${req.body.tahun} sudah ada.` });
    }
    res.status(500).json({ success: false, message: err.message });
  }
});

// Menghapus master periode tahun berdasarkan ID
// Method: DELETE /api/admin/master/periode/:id | Akses: Administrator | Dampak: Delete tabel master_periode, versi data++, log aktivitas
router.delete('/master/periode/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const [oldRows] = await pool.query('SELECT * FROM master_periode WHERE id = ?', [id]);
    if (oldRows.length === 0) return res.status(404).json({ success: false, message: 'Data tidak ditemukan.' });

    await pool.query('DELETE FROM master_periode WHERE id = ?', [id]);
    await incrementDataVersion(pool);
    await logActivity({
      userId: req.user.id,
      username: req.user.username,
      action: 'DELETE',
      entity: 'master_periode',
      entityId: id,
      deskripsi: `Menghapus master periode tahun: ${oldRows[0].tahun}`,
      nilaiSebelum: oldRows[0],
      req
    });

    res.json({ success: true, message: 'Periode tahun berhasil dihapus.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Mengambil daftar referensi sumber publikasi data resmi
// Method: GET /api/admin/master/sumber-data | Akses: Terautentikasi (Admin & Analis) | Output: Daftar master sumber data
router.get('/master/sumber-data', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM master_sumber_data ORDER BY id ASC');
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Menambahkan informasi referensi sumber publikasi data baru
// Method: POST /api/admin/master/sumber-data | Akses: Administrator | Dampak: Insert tabel master_sumber_data, versi data++, log aktivitas
router.post('/master/sumber-data', async (req, res) => {
  try {
    const { nama, institusi, tahun_rilis, url_dokumen, keterangan } = req.body;
    if (!nama) return res.status(400).json({ success: false, message: 'Nama sumber data wajib diisi.' });

    const [result] = await pool.query(
      'INSERT INTO master_sumber_data (nama, institusi, tahun_rilis, url_dokumen, keterangan) VALUES (?, ?, ?, ?, ?)',
      [nama.trim(), institusi || 'Kementerian Agama RI', tahun_rilis ? Number(tahun_rilis) : null, url_dokumen || null, keterangan || null]
    );
    await incrementDataVersion(pool);

    const newData = { id: result.insertId, nama, institusi, tahun_rilis, url_dokumen, keterangan };
    await logActivity({
      userId: req.user.id,
      username: req.user.username,
      action: 'CREATE',
      entity: 'master_sumber',
      entityId: result.insertId,
      deskripsi: `Menambah master sumber data: ${nama}`,
      nilaiSesudah: newData,
      req
    });

    res.status(201).json({ success: true, message: 'Sumber data berhasil ditambahkan.', data: newData });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Menghapus referensi sumber data berdasarkan ID
// Method: DELETE /api/admin/master/sumber-data/:id | Akses: Administrator | Dampak: Delete tabel master_sumber_data, versi data++, log aktivitas
router.delete('/master/sumber-data/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const [oldRows] = await pool.query('SELECT * FROM master_sumber_data WHERE id = ?', [id]);
    if (oldRows.length === 0) return res.status(404).json({ success: false, message: 'Data tidak ditemukan.' });

    await pool.query('DELETE FROM master_sumber_data WHERE id = ?', [id]);
    await incrementDataVersion(pool);
    await logActivity({
      userId: req.user.id,
      username: req.user.username,
      action: 'DELETE',
      entity: 'master_sumber',
      entityId: id,
      deskripsi: `Menghapus master sumber data: ${oldRows[0].nama}`,
      nilaiSebelum: oldRows[0],
      req
    });

    res.json({ success: true, message: 'Sumber data berhasil dihapus.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ==========================================
// 5. PENGGUNA (USERS)
// ==========================================

// Mengambil daftar seluruh akun pengguna panel admin beserta status penguncian akun
// Method: GET /api/admin/users | Akses: Khusus Administrator | Output: Daftar pengguna (tanpa hash kata sandi)
router.get('/users', async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, username, nama_lengkap, role, failed_attempts, locked_until, created_at, updated_at FROM users ORDER BY id ASC'
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Membuat akun pengguna admin atau analis baru dengan enkripsi kata sandi bcrypt
// Method: POST /api/admin/users | Akses: Khusus Administrator | Dampak: Insert tabel users, pencatatan log aktivitas
router.post('/users', async (req, res) => {
  try {
    const { username, password, nama_lengkap, role = 'admin' } = req.body;
    if (!username || !password || !nama_lengkap) {
      return res.status(400).json({ success: false, message: 'Username, password, dan nama lengkap wajib diisi.' });
    }

    const trimmedUser = String(username).trim();
    if (trimmedUser.length < 3) {
      return res.status(400).json({ success: false, message: 'Username minimal 3 karakter.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ success: false, message: 'Kata sandi minimal 6 karakter.' });
    }

    const [existing] = await pool.query('SELECT id FROM users WHERE username = ?', [trimmedUser]);
    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: `Username "${trimmedUser}" sudah digunakan.` });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      'INSERT INTO users (username, password, nama_lengkap, role) VALUES (?, ?, ?, ?)',
      [trimmedUser, hashedPassword, nama_lengkap.trim(), role]
    );

    const newUser = { id: result.insertId, username: trimmedUser, nama_lengkap: nama_lengkap.trim(), role };
    await logActivity({
      userId: req.user.id,
      username: req.user.username,
      action: 'CREATE',
      entity: 'users',
      entityId: result.insertId,
      deskripsi: `Membuat akun pengguna baru: ${trimmedUser} (Peran: ${role})`,
      nilaiSesudah: newUser,
      req
    });

    res.status(201).json({ success: true, message: 'Pengguna berhasil dibuat.', data: newUser });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Memperbarui nama lengkap dan peran hak akses pengguna berdasarkan ID
// Method: PUT /api/admin/users/:id | Akses: Khusus Administrator | Dampak: Update tabel users, pencatatan log aktivitas
router.put('/users/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { nama_lengkap, role } = req.body;

    const [oldRows] = await pool.query('SELECT id, username, nama_lengkap, role FROM users WHERE id = ?', [id]);
    if (oldRows.length === 0) return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
    const oldData = oldRows[0];

    const nl = nama_lengkap ? String(nama_lengkap).trim() : oldData.nama_lengkap;
    const rl = role || oldData.role;

    await pool.query('UPDATE users SET nama_lengkap = ?, role = ? WHERE id = ?', [nl, rl, id]);
    const newData = { id, username: oldData.username, nama_lengkap: nl, role: rl };

    await logActivity({
      userId: req.user.id,
      username: req.user.username,
      action: 'UPDATE',
      entity: 'users',
      entityId: id,
      deskripsi: `Memperbarui profil pengguna: ${oldData.username}`,
      nilaiSebelum: oldData,
      nilaiSesudah: newData,
      req
    });

    res.json({ success: true, message: 'Data pengguna berhasil diperbarui.', data: newData });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Mereset kata sandi akun pengguna tertentu oleh Administrator
// Method: PUT /api/admin/users/:id/reset-password | Akses: Khusus Administrator | Dampak: Update hash password tabel users, log aktivitas
router.put('/users/:id/reset-password', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { newPassword } = req.body;

    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'Kata sandi baru minimal 6 karakter.' });
    }

    const [rows] = await pool.query('SELECT id, username FROM users WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await pool.query('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, id]);

    await logActivity({
      userId: req.user.id,
      username: req.user.username,
      action: 'UPDATE',
      entity: 'users',
      entityId: id,
      deskripsi: `Admin mereset kata sandi akun "${rows[0].username}"`,
      req
    });

    res.json({ success: true, message: `Kata sandi pengguna ${rows[0].username} berhasil direset.` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Membuka status kunci akun pengguna yang terblokir akibat 5 kali kesalahan kata sandi
// Method: PUT /api/admin/users/:id/unlock | Akses: Khusus Administrator | Dampak: Reset failed_attempts dan locked_until, log aktivitas
router.put('/users/:id/unlock', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const [rows] = await pool.query('SELECT id, username FROM users WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });

    await pool.query('UPDATE users SET failed_attempts = 0, locked_until = NULL WHERE id = ?', [id]);

    await logActivity({
      userId: req.user.id,
      username: req.user.username,
      action: 'UPDATE',
      entity: 'users',
      entityId: id,
      deskripsi: `Admin membuka kunci akun (unlock) pengguna "${rows[0].username}"`,
      req
    });

    res.json({ success: true, message: `Akun "${rows[0].username}" berhasil dibuka kuncinya.` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Menghapus akun pengguna dari sistem (tidak diizinkan menghapus akun sendiri yang sedang aktif)
// Method: DELETE /api/admin/users/:id | Akses: Khusus Administrator | Dampak: Delete baris tabel users, log aktivitas
router.delete('/users/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (id === req.user.id) {
      return res.status(400).json({ success: false, message: 'Anda tidak dapat menghapus akun Anda sendiri yang sedang aktif.' });
    }

    const [rows] = await pool.query('SELECT id, username FROM users WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });

    await pool.query('DELETE FROM users WHERE id = ?', [id]);

    await logActivity({
      userId: req.user.id,
      username: req.user.username,
      action: 'DELETE',
      entity: 'users',
      entityId: id,
      deskripsi: `Menghapus akun pengguna: "${rows[0].username}"`,
      req
    });

    res.json({ success: true, message: `Pengguna "${rows[0].username}" berhasil dihapus.` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ==========================================
// 6. LOG AKTIVITAS
// ==========================================

// Mengambil riwayat audit log aktivitas dengan paginasi, filter jenis aksi, entitas, rentang tanggal, dan pencarian teks
// Method: GET /api/admin/logs | Akses: Khusus Administrator | Query: page, limit, action, entity, search, startDate, endDate
router.get('/logs', async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(5, parseInt(req.query.limit, 10) || 20));
    const offset = (page - 1) * limit;

    const { action, entity, search, startDate, endDate } = req.query;

    let whereClause = ' WHERE 1=1';
    const params = [];

    if (action) {
      whereClause += ' AND action = ?';
      params.push(String(action));
    }
    if (entity) {
      whereClause += ' AND entity = ?';
      params.push(String(entity));
    }
    if (search) {
      whereClause += ' AND (username LIKE ? OR deskripsi LIKE ? OR ip_address LIKE ?)';
      const s = `%${search.trim()}%`;
      params.push(s, s, s);
    }
    if (startDate) {
      whereClause += ' AND created_at >= ?';
      params.push(`${startDate} 00:00:00`);
    }
    if (endDate) {
      whereClause += ' AND created_at <= ?';
      params.push(`${endDate} 23:59:59`);
    }

    const countQuery = `SELECT COUNT(*) AS total FROM activity_logs ${whereClause}`;
    const [[{ total }]] = await pool.query(countQuery, params);

    const dataQuery = `
      SELECT id, user_id, username, action, entity, entity_id, deskripsi, nilai_sebelum, nilai_sesudah, ip_address, created_at
      FROM activity_logs
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?
    `;
    const [rows] = await pool.query(dataQuery, [...params, limit, offset]);

    res.json({
      success: true,
      data: rows,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    });
  } catch (err) {
    console.error('Error fetching activity logs:', err);
    res.status(500).json({ success: false, message: 'Gagal memuat log aktivitas.' });
  }
});

// ==========================================
// 7. LAPORAN (REPORTS)
// ==========================================

// Menghasilkan rekapitulasi data agregat penduduk dan fasilitas rumah ibadah per provinsi untuk keperluan pelaporan
// Method: GET /api/admin/reports/summary-by-province | Akses: Terautentikasi (Admin & Analis) | Query: tahun (default: 2025)
router.get('/reports/summary-by-province', async (req, res) => {
  try {
    const { tahun } = req.query;
    const selectedYear = tahun ? Number(tahun) : 2025;

    const [pendudukStats] = await pool.query(
      `SELECT p.kode_wilayah, pr.nama as provinsi, pr.gugus_wilayah, SUM(p.jumlah) as total_penduduk
       FROM penduduk p
       JOIN provinsi pr ON p.kode_wilayah = pr.kode_wilayah
       WHERE p.tahun = ?
       GROUP BY p.kode_wilayah, pr.nama, pr.gugus_wilayah
       ORDER BY p.kode_wilayah ASC`,
      [selectedYear]
    );

    const [rumahStats] = await pool.query(
      `SELECT r.kode_wilayah, SUM(r.jumlah) as total_rumah_ibadah
       FROM rumah_ibadah r
       WHERE r.tahun = ?
       GROUP BY r.kode_wilayah`,
      [selectedYear]
    );

    const rumahMap = new Map(rumahStats.map(r => [r.kode_wilayah, Number(r.total_rumah_ibadah)]));

    const combined = pendudukStats.map(p => ({
      kode_wilayah: p.kode_wilayah,
      provinsi: p.provinsi,
      gugus_wilayah: p.gugus_wilayah,
      tahun: selectedYear,
      total_penduduk: Number(p.total_penduduk),
      total_rumah_ibadah: rumahMap.get(p.kode_wilayah) || 0
    }));

    res.json({ success: true, tahun: selectedYear, data: combined });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Menghasilkan rekapitulasi data agregat penduduk dan fasilitas rumah ibadah per agama untuk keperluan pelaporan
// Method: GET /api/admin/reports/summary-by-religion | Akses: Terautentikasi (Admin & Analis) | Query: tahun (default: 2025)
router.get('/reports/summary-by-religion', async (req, res) => {
  try {
    const { tahun } = req.query;
    const selectedYear = tahun ? Number(tahun) : 2025;

    const [pendudukByAgama] = await pool.query(
      `SELECT agama, SUM(jumlah) as total_penduduk
       FROM penduduk
       WHERE tahun = ?
       GROUP BY agama
       ORDER BY total_penduduk DESC`,
      [selectedYear]
    );

    const [rumahByAgama] = await pool.query(
      `SELECT agama, SUM(jumlah) as total_rumah_ibadah
       FROM rumah_ibadah
       WHERE tahun = ?
       GROUP BY agama
       ORDER BY total_rumah_ibadah DESC`,
      [selectedYear]
    );

    const rMap = new Map(rumahByAgama.map(r => [r.agama, Number(r.total_rumah_ibadah)]));

    const combined = pendudukByAgama.map(p => ({
      agama: p.agama,
      tahun: selectedYear,
      total_penduduk: Number(p.total_penduduk),
      total_rumah_ibadah: rMap.get(p.agama) || 0
    }));

    res.json({ success: true, tahun: selectedYear, data: combined });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

export default router;
