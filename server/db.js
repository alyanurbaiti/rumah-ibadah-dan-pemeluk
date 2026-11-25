// File: server/db.js
// Fungsi: Menginisialisasi dan mengekspor pool koneksi database MySQL menggunakan pustaka mysql2/promise.
// Hubungan: Digunakan oleh seluruh modul rute, layanan audit log, layanan metadata, dan skrip migrasi backend.

import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Memuat konfigurasi variabel lingkungan database dari .env
dotenv.config({ path: path.join(__dirname, '.env') });

// Inisialisasi pool koneksi database MySQL dengan batas koneksi bersama dan zona waktu Indonesia Barat (+07:00)
export const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'db_rumahibadah',
  port: Number(process.env.DB_PORT) || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  timezone: '+07:00'
});

export default pool;
