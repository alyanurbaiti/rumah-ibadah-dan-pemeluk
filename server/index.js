// server/index.js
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

// Load environment variables
dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();
const PORT = process.env.PORT || 3001;

// Disable ETag globally to prevent 304 caching on live polling
app.set('etag', false);

// Middleware
app.use(cors({
  origin: true, // Allow frontend dev server and credentials
  credentials: true
}));
app.use(cookieParser(process.env.COOKIE_SECRET || 'kemenag_cookie_secret_key_2026_secure'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Health check endpoint
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (error) {
    res.status(500).json({ status: 'error', message: error.message });
  }
});

// Auth Routes: /api/auth/*
app.use('/api/auth', authRoutes);

// Public Routes: /api/public/*
app.use('/api/public', publicRoutes);

// Backward Compatibility Aliases for Public Frontend:
app.get('/api/meta', getPublicMeta);
app.get('/api/rumah-ibadah', getPublicRumahIbadah);
app.get('/api/penduduk', getPublicPenduduk);

// Admin Import Routes: /api/admin/import/*
app.use('/api/admin/import', importRoutes);

// Admin Protected Routes: /api/admin/*
app.use('/api/admin', adminRoutes);

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Terjadi kesalahan internal server.'
  });
});

// Global 404 handler for unmatched routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `API endpoint tidak ditemukan: ${req.method} ${req.originalUrl}`
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`Backend server running on http://localhost:${PORT}`);
});
