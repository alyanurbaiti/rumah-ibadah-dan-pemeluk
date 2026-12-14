// File: server/index.js
// Fungsi: Titik masuk (entry point) utama backend server Express, konfigurasi CORS, cookie, middleware, dan perutean API.
// Hubungan: Memuat konfigurasi database dari db.js dan menghubungkan rute authRoutes, publicRoutes, adminRoutes, serta importRoutes.

import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import cookieParser from 'cookie-parser';

import pool from './db.js';
import authRoutes from './routes/authRoutes.js';
import publicRoutes, { getPublicRumahIbadah, getPublicPenduduk, getPublicMeta } from './routes/publicRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import importRoutes from './routes/importRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Memuat variabel lingkungan dari file .env di direktori server
dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();
const PORT = process.env.PORT || 3001;

// Menonaktifkan ETag secara global untuk mencegah cache 304 pada polling data berkala
app.set('etag', false);

// Konfigurasi middleware Express (CORS dengan kredensial, header kustom unggah CSV, cookie parser, dan parser body JSON/urlencoded)
app.use(cors({
  origin: true, // Mengizinkan origin frontend dev server dan pengiriman kredensial cookie
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Filename', 'X-Target-Type']
}));
app.use(cookieParser(process.env.COOKIE_SECRET || 'kemenag_cookie_secret_key_2026_secure'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Endpoint uji kesehatan server dan verifikasi konektivitas ke database MySQL
// Method: GET /api/health | Akses: Publik | Output: Status JSON konektivitas database
app.get('/api/health', async (req, res) => {
  try {
    // Memastikan koneksi pool database merespons kueri sederhana
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (error) {
    res.status(500).json({ status: 'error', message: error.message });
  }
});

// Pendaftaran kelompok rute autentikasi: /api/auth/* (login, logout, session, password)
app.use('/api/auth', authRoutes);

// Pendaftaran kelompok rute data publik: /api/public/* (rumah-ibadah, penduduk, meta, summary)
app.use('/api/public', publicRoutes);

// Alias rute publik untuk kompatibilitas ke belakang dengan frontend lama tanpa prefiks /api/public
app.get('/api/meta', getPublicMeta);
app.get('/api/rumah-ibadah', getPublicRumahIbadah);
app.get('/api/penduduk', getPublicPenduduk);

// Pendaftaran kelompok rute impor CSV admin: /api/admin/import/*
app.use('/api/admin/import', importRoutes);

// Pendaftaran kelompok rute terlindungi panel admin: /api/admin/* (CRUD, master data, logs, laporan, analitik)
app.use('/api/admin', adminRoutes);

// Middleware penanganan kesalahan (error handler) global untuk menangkap galat tak tertangani
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Terjadi kesalahan internal server.'
  });
});

// Handler fallback 404 untuk permintaan ke endpoint yang tidak terdaftar
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `API endpoint tidak ditemukan: ${req.method} ${req.originalUrl}`
  });
});

// Menjalankan server HTTP Express pada port yang ditentukan
app.listen(PORT, () => {
  console.log(`Backend server running on http://localhost:${PORT}`);
});
