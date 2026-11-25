// File: server/setup_db.js
// Fungsi: Menjalankan migrasi skema tabel, pembuatan indeks unik pencegah duplikasi, dan penyemaian (seeding) data awal.
// Hubungan: Dijalankan via CLI (node server/setup_db.js) saat inisialisasi basis data atau pembaruan struktur tabel.

import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '.env') });

const DB_CONFIG = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'db_rumahibadah',
  port: Number(process.env.DB_PORT) || 3306
};

// Menjalankan seluruh tahapan migrasi DDL dan inisialisasi master data ke database MySQL
// Input: Tidak ada | Output: Promise void (mencetak laporan status ke konsol)
export async function runMigration() {
  console.log('--- Running Database Migration & Setup ---');
  const conn = await mysql.createConnection(DB_CONFIG);

  try {
    // 1. Pembuatan tabel users untuk otentikasi administrator dan analis
    await conn.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(50) NOT NULL UNIQUE,
        password VARCHAR(255) NOT NULL,
        nama_lengkap VARCHAR(100) NOT NULL,
        role VARCHAR(20) NOT NULL DEFAULT 'admin',
        failed_attempts INT NOT NULL DEFAULT 0,
        locked_until DATETIME NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    console.log('Checked table: users');

    // 1b. Pembuatan tabel data_meta untuk melacak versi data global dan sinkronisasi frontend
    await conn.query(`
      CREATE TABLE IF NOT EXISTS data_meta (
        kunci VARCHAR(50) PRIMARY KEY,
        versi INT NOT NULL DEFAULT 1,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    await conn.query(`
      INSERT IGNORE INTO data_meta (kunci, versi) VALUES ('data_version', 1)
    `);
    console.log('Checked table: data_meta');

    // 1c. Pembuatan tabel role_izin untuk mendefinisikan batas kewenangan RBAC (Administrator vs Pimpinan/Analis)
    await conn.query(`
      CREATE TABLE IF NOT EXISTS role_izin (
        id INT AUTO_INCREMENT PRIMARY KEY,
        role VARCHAR(50) NOT NULL UNIQUE,
        nama_role VARCHAR(100) NOT NULL,
        sesi_menit INT NOT NULL DEFAULT 120,
        izin JSON NOT NULL,
        keterangan TEXT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    await conn.query(`
      INSERT INTO role_izin (role, nama_role, sesi_menit, izin, keterangan)
      VALUES 
      ('admin', 'Administrator', 120, JSON_ARRAY('*'), 'Akses penuh seluruh modul dan fungsi CRUD'),
      ('analis', 'Pimpinan / Analis', 120, JSON_ARRAY('dashboard:read', 'penduduk:read', 'rumah_ibadah:read', 'analitik:read', 'laporan:read'), 'Akses hanya baca ke dashboard, data, analitik, dan laporan')
      ON DUPLICATE KEY UPDATE 
        nama_role = VALUES(nama_role),
        sesi_menit = VALUES(sesi_menit),
        izin = VALUES(izin),
        keterangan = VALUES(keterangan)
    `);
    console.log('Checked table & seeded: role_izin');

    // 2. Pembuatan tabel activity_logs untuk rekam jejak audit administratif
    await conn.query(`
      CREATE TABLE IF NOT EXISTS activity_logs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NULL,
        username VARCHAR(50) NOT NULL,
        action VARCHAR(50) NOT NULL,
        entity VARCHAR(50) NOT NULL,
        entity_id VARCHAR(100) NULL,
        deskripsi TEXT NOT NULL,
        nilai_sebelum JSON NULL,
        nilai_sesudah JSON NULL,
        ip_address VARCHAR(50) NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_action (action),
        INDEX idx_entity (entity),
        INDEX idx_created (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    console.log('Checked table: activity_logs');

    // 3. Pembuatan tabel master_agama
    await conn.query(`
      CREATE TABLE IF NOT EXISTS master_agama (
        id INT AUTO_INCREMENT PRIMARY KEY,
        nama VARCHAR(50) NOT NULL UNIQUE,
        slug VARCHAR(50) NOT NULL UNIQUE,
        keterangan VARCHAR(255) NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 4. Pembuatan tabel master_jenis_rumah_ibadah dengan kunci kombinasi unik agama dan jenis
    await conn.query(`
      CREATE TABLE IF NOT EXISTS master_jenis_rumah_ibadah (
        id INT AUTO_INCREMENT PRIMARY KEY,
        agama VARCHAR(50) NOT NULL,
        jenis VARCHAR(100) NOT NULL,
        keterangan VARCHAR(255) NULL,
        UNIQUE KEY uq_agama_jenis (agama, jenis)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 5. Pembuatan tabel master_periode untuk manajemen status tahun analisis
    await conn.query(`
      CREATE TABLE IF NOT EXISTS master_periode (
        id INT AUTO_INCREMENT PRIMARY KEY,
        tahun SMALLINT NOT NULL UNIQUE,
        status VARCHAR(20) DEFAULT 'aktif',
        keterangan VARCHAR(255) NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 6. Pembuatan tabel master_sumber_data untuk referensi publikasi data
    await conn.query(`
      CREATE TABLE IF NOT EXISTS master_sumber_data (
        id INT AUTO_INCREMENT PRIMARY KEY,
        nama VARCHAR(150) NOT NULL,
        institusi VARCHAR(100) DEFAULT 'Kementerian Agama RI',
        tahun_rilis SMALLINT NULL,
        url_dokumen VARCHAR(255) NULL,
        keterangan TEXT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // Memastikan indeks unik pencegah data ganda (duplikat) terpasang pada tabel penduduk
    const [pendIdx] = await conn.query('SHOW INDEX FROM penduduk WHERE Key_name = "uq_penduduk"');
    if (pendIdx.length === 0) {
      console.log('Adding UNIQUE constraint uq_penduduk (tahun, kode_wilayah, agama)...');
      await conn.query(`
        ALTER TABLE penduduk 
        ADD UNIQUE KEY uq_penduduk (tahun, kode_wilayah, agama)
      `);
    }

    // Memastikan indeks unik pencegah data ganda terpasang pada tabel rumah_ibadah
    const [rumahIdx] = await conn.query('SHOW INDEX FROM rumah_ibadah WHERE Key_name = "uq_rumah_ibadah"');
    if (rumahIdx.length === 0) {
      console.log('Adding UNIQUE constraint uq_rumah_ibadah (tahun, kode_wilayah, agama, jenis)...');
      await conn.query(`
        ALTER TABLE rumah_ibadah 
        ADD UNIQUE KEY uq_rumah_ibadah (tahun, kode_wilayah, agama, jenis)
      `);
    }

    // Penyemaian akun default Administrator jika belum ada pengguna terdaftar
    const [existingUsers] = await conn.query('SELECT * FROM users WHERE username = ?', ['admin']);
    if (existingUsers.length === 0) {
      const defaultPasswordHash = await bcrypt.hash('admin123', 10);
      await conn.query(`
        INSERT INTO users (username, password, nama_lengkap, role)
        VALUES (?, ?, ?, ?)
      `, ['admin', defaultPasswordHash, 'Administrator Kemenag', 'admin']);
      console.log('Seeded default admin user: "admin" / "admin123"');
    }

    // Penyemaian akun default Pimpinan / Analis jika belum ada
    const [existingPimpinan] = await conn.query('SELECT * FROM users WHERE username = ?', ['pimpinan']);
    if (existingPimpinan.length === 0) {
      const pimpinanPasswordHash = await bcrypt.hash('pimpinan123', 10);
      await conn.query(`
        INSERT INTO users (username, password, nama_lengkap, role)
        VALUES (?, ?, ?, ?)
      `, ['pimpinan', pimpinanPasswordHash, 'Pimpinan / Analis Kemenag', 'analis']);
      console.log('Seeded default Pimpinan user: "pimpinan" / "pimpinan123" (role: analis)');
    }

    // Penyemaian master data 6 agama resmi dan kategori Lainnya jika tabel masih kosong
    const [[countAgama]] = await conn.query('SELECT COUNT(*) as count FROM master_agama');
    if (countAgama.count === 0) {
      const agamaList = [
        ['Islam', 'islam', 'Agama Islam di Indonesia'],
        ['Kristen', 'kristen', 'Agama Kristen Protestan di Indonesia'],
        ['Kristen Katolik', 'katolik', 'Agama Kristen Katolik di Indonesia'],
        ['Hindu', 'hindu', 'Agama Hindu di Indonesia'],
        ['Buddha', 'buddha', 'Agama Buddha di Indonesia'],
        ['Konghucu', 'konghucu', 'Agama Konghucu di Indonesia'],
        ['Lainnya', 'lainnya', 'Penghayat Kepercayaan / Lainnya']
      ];
      await conn.query(`
        INSERT INTO master_agama (nama, slug, keterangan) VALUES ?
      `, [agamaList]);
      console.log('Seeded master_agama');
    }

    // Ekstraksi dan penyemaian jenis rumah ibadah unik dari data rumah_ibadah yang ada
    const [[countJenis]] = await conn.query('SELECT COUNT(*) as count FROM master_jenis_rumah_ibadah');
    if (countJenis.count === 0) {
      const [distinctJenis] = await conn.query('SELECT DISTINCT agama, jenis FROM rumah_ibadah ORDER BY agama, jenis');
      if (distinctJenis.length > 0) {
        const rows = distinctJenis.map(r => [r.agama, r.jenis, 'Standar Klasifikasi Kemenag']);
        await conn.query(`
          INSERT IGNORE INTO master_jenis_rumah_ibadah (agama, jenis, keterangan) VALUES ?
        `, [rows]);
        console.log(`Seeded ${distinctJenis.length} master_jenis_rumah_ibadah`);
      }
    }

    // Penyemaian daftar periode tahun default 2021-2030
    const defaultPeriods = [2021, 2022, 2023, 2024, 2025, 2026, 2027, 2028, 2029, 2030];
    const defaultPeriodRows = defaultPeriods.map(y => [y, 'aktif', `Data statistik tahun ${y}`]);
    await conn.query('INSERT IGNORE INTO master_periode (tahun, status, keterangan) VALUES ?', [defaultPeriodRows]);

    // Penyemaian sumber data resmi Kemenag dan Dukcapil
    const [[countSumber]] = await conn.query('SELECT COUNT(*) as count FROM master_sumber_data');
    if (countSumber.count === 0) {
      await conn.query(`
        INSERT INTO master_sumber_data (nama, institusi, tahun_rilis, url_dokumen, keterangan)
        VALUES 
        ('Buku Statistik PPID Kemenag 2021-2025', 'Kementerian Agama RI', 2025, 'https://kemenag.go.id', 'Data resmi statistik rumah ibadah dan penduduk beragama 34 provinsi'),
        ('BPS / Ditjen Dukcapil Kemendagri', 'Ditjen Dukcapil Kemendagri', 2024, 'https://dukcapil.kemendagri.go.id', 'Data agregat pemeluk agama berbasis wilayah semesteran')
      `);
      console.log('Seeded master_sumber_data');
    }

    console.log('--- Migration & Setup Completed Successfully! ---');
  } catch (err) {
    console.error('Migration error:', err);
    throw err;
  } finally {
    await conn.end();
  }
}

// Menjalankan migrasi secara langsung jika file ini dieksekusi melalui baris perintah Node.js
if (process.argv[1] && process.argv[1].endsWith('setup_db.js')) {
  runMigration().then(() => process.exit(0)).catch(() => process.exit(1));
}
