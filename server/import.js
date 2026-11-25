// File: server/import.js
// Fungsi: Skrip pemindahan data awal (data seeder) dari file JSON ke tabel MySQL provinsi, rumah_ibadah, dan penduduk.
// Hubungan: Dijalankan via CLI (node server/import.js) saat pertama kali mengisi database dari data mentah server/data/*.json.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Memuat konfigurasi koneksi database dari file .env
dotenv.config({ path: path.join(__dirname, '.env') });

const DB_CONFIG = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'db_rumahibadah',
  port: Number(process.env.DB_PORT) || 3306
};

// Mengelompokkan kode wilayah provinsi ke dalam 5 klaster gugus pulau di Indonesia
// Input: kode (string|number, 2 digit kode provinsi BPS/Kemendagri) | Output: Nama gugus wilayah (string)
function getGugusWilayah(kode) {
  const k = Number(kode);
  if (k >= 31 && k <= 36) return 'Jawa';
  if ((k >= 11 && k <= 19) || k === 21) return 'Sumatera';
  if ((k >= 71 && k <= 76) || k === 81 || k === 82) return 'Sulawesi & Maluku';
  if (k >= 51 && k <= 53) return 'Bali, NTB & NTT';
  if ((k >= 61 && k <= 65) || k === 91 || k === 92) return 'Kalimantan & Papua';
  return null;
}

// Membaca file data JSON, mengosongkan tabel lama, dan menyisipkan data secara batch ke MySQL
// Input: Tidak ada | Output: Promise void (mencatat progres pengunggahan ke konsol)
async function runImport() {
  console.log('Connecting to database:', DB_CONFIG.database);
  const connection = await mysql.createConnection(DB_CONFIG);

  try {
    // 1. Membaca data JSON mentah dari folder server/data
    const rumahIbadahPath = path.join(__dirname, 'data', 'rumahIbadah.json');
    const pendudukPath = path.join(__dirname, 'data', 'penduduk.json');

    const rumahIbadahData = JSON.parse(fs.readFileSync(rumahIbadahPath, 'utf8'));
    const pendudukData = JSON.parse(fs.readFileSync(pendudukPath, 'utf8'));

    console.log(`Loaded ${rumahIbadahData.length} records from rumahIbadah.json`);
    console.log(`Loaded ${pendudukData.length} records from penduduk.json`);

    // 2. Mengosongkan isi tabel lama dengan menonaktifkan sementara pemeriksaan foreign key
    console.log('Clearing existing tables...');
    await connection.query('SET FOREIGN_KEY_CHECKS = 0');
    await connection.query('TRUNCATE TABLE rumah_ibadah');
    await connection.query('TRUNCATE TABLE penduduk');
    await connection.query('TRUNCATE TABLE provinsi');
    await connection.query('SET FOREIGN_KEY_CHECKS = 1');

    // 3. Mengumpulkan daftar kode dan nama provinsi unik dari data rumah ibadah
    const provinceMap = new Map();
    rumahIbadahData.forEach((item) => {
      const code = String(item['Kode Wilayah']).trim();
      const name = String(item['Provinsi']).trim();
      if (code && name && !provinceMap.has(code)) {
        provinceMap.set(code, name);
      }
    });

    // Peta pembantu untuk pencocokan nama provinsi ke kode wilayah
    const nameToCodeMap = new Map();
    for (const [code, name] of provinceMap.entries()) {
      nameToCodeMap.set(name.toLowerCase(), code);
    }

    const provRows = Array.from(provinceMap.entries()).map(([kode, nama]) => [
      kode,
      nama,
      getGugusWilayah(kode)
    ]);

    // Memasukkan data master provinsi ke tabel provinsi
    await connection.query(
      'INSERT INTO provinsi (kode_wilayah, nama, gugus_wilayah) VALUES ?',
      [provRows]
    );
    console.log(`Inserted ${provRows.length} provinces.`);

    // 4. Batch insert data rumah ibadah per kelipatan 500 baris
    const BATCH_SIZE = 500;
    const rumahIbadahRows = rumahIbadahData.map((item) => [
      Number(item['Tahun']),
      String(item['Kode Wilayah']).trim(),
      String(item['Agama']).trim(),
      String(item['Jenis Rumah Ibadah']).trim(),
      Number(item['Jumlah Rumah Ibadah'] || 0)
    ]);

    for (let i = 0; i < rumahIbadahRows.length; i += BATCH_SIZE) {
      const batch = rumahIbadahRows.slice(i, i + BATCH_SIZE);
      await connection.query(
        'INSERT INTO rumah_ibadah (tahun, kode_wilayah, agama, jenis, jumlah) VALUES ?',
        [batch]
      );
    }
    console.log(`Inserted ${rumahIbadahRows.length} rumah_ibadah records.`);

    // 5. Batch insert data penduduk per kelipatan 500 baris dengan pemulihan kode wilayah
    const pendudukRows = pendudukData.map((item) => {
      let code = String(item.kode_wilayah || '').trim();
      if (!provinceMap.has(code)) {
        const found = nameToCodeMap.get(String(item.provinsi || '').toLowerCase().trim());
        if (found) code = found;
      }
      return [
        Number(item.tahun),
        code,
        String(item.agama).trim(),
        Number(item.jumlah_penduduk || 0)
      ];
    });

    for (let i = 0; i < pendudukRows.length; i += BATCH_SIZE) {
      const batch = pendudukRows.slice(i, i + BATCH_SIZE);
      await connection.query(
        'INSERT INTO penduduk (tahun, kode_wilayah, agama, jumlah) VALUES ?',
        [batch]
      );
    }
    console.log(`Inserted ${pendudukRows.length} penduduk records.`);

    console.log('Import completed successfully!');
  } catch (error) {
    console.error('Import failed:', error);
    process.exitCode = 1;
  } finally {
    await connection.end();
  }
}

// Menjalankan skrip impor
runImport();
