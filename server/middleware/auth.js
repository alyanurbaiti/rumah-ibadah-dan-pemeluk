// File: server/middleware/auth.js
// Fungsi: Middleware autentikasi token JWT dan otorisasi kontrol akses berbasis peran (RBAC).
// Hubungan: Melindungi seluruh rute admin di adminRoutes.js, importRoutes.js, dan endpoint profil di authRoutes.js.

import jwt from 'jsonwebtoken';
import pool from '../db.js';

export const JWT_SECRET = process.env.JWT_SECRET || 'kemenag_dashboard_admin_jwt_secret_key_2026_super_secure';

// Memverifikasi keabsahan JWT dari cookie httpOnly atau header Authorization Bearer serta memeriksa status penguncian akun
// Input: req, res, next | Dampak: Mengisi req.user jika valid; mengembalikan HTTP 401 (tidak sah) atau 403 (akun terkunci)
export async function requireAuth(req, res, next) {
  try {
    let token = null;

    // 1. Memeriksa keberadaan cookie otentikasi httpOnly
    if (req.cookies && req.cookies.auth_token) {
      token = req.cookies.auth_token;
    } 
    // 2. Memeriksa alternatif header Authorization Bearer
    else if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Akses ditolak: Silakan login terlebih dahulu untuk mengakses panel admin.'
      });
    }

    // Verifikasi tanda tangan digital token JWT
    let decoded;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch (jwtErr) {
      if (jwtErr.name === 'TokenExpiredError') {
        return res.status(401).json({
          success: false,
          code: 'TOKEN_EXPIRED',
          message: 'Sesi Anda telah berakhir (2 jam). Silakan login kembali.'
        });
      }
      return res.status(401).json({
        success: false,
        message: 'Token otentikasi tidak valid.'
      });
    }

    // Memverifikasi status pengguna dan masa penguncian akun dari database MySQL
    const [rows] = await pool.query(
      'SELECT id, username, nama_lengkap, role, failed_attempts, locked_until FROM users WHERE id = ?',
      [decoded.id]
    );

    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Pengguna tidak ditemukan dalam sistem.'
      });
    }

    const user = rows[0];

    // Memeriksa apakah akun masih dalam status terkunci akibat kegagalan login berulang
    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      const remainingMinutes = Math.ceil((new Date(user.locked_until) - new Date()) / 60000);
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_LOCKED',
        message: `Akun ini terkunci selama ${remainingMinutes} menit lagi karena kegagalan login berulang.`
      });
    }

    req.user = user;
    next();
  } catch (error) {
    console.error('requireAuth middleware error:', error);
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan saat memverifikasi sesi otentikasi.'
    });
  }
}

// Memastikan pengguna yang terautentikasi memiliki peran Administrator (admin)
// Input: req, res, next | Dampak: Mengizinkan request jika role === 'admin', atau mengembalikan HTTP 403 Forbidden
export function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Silakan login terlebih dahulu.'
    });
  }

  if (req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      code: 'FORBIDDEN',
      message: 'Akses ditolak: Hanya peran Administrator yang diizinkan mengakses fitur ini.'
    });
  }

  next();
}

// Middleware pembuat filter otorisasi berdasarkan daftar peran yang diperbolehkan
// Input: allowedRoles (array string, contoh: ['admin', 'analis']) | Output: Fungsi middleware Express
export function requireRole(allowedRoles = ['admin']) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Silakan login terlebih dahulu.'
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN',
        message: 'Akses ditolak: Anda tidak memiliki izin untuk mengakses fitur ini.'
      });
    }

    next();
  };
}

// Mengizinkan metode baca (GET) untuk Analis dan Admin, namun memblokir mutasi (POST/PUT/DELETE) bagi Analis
// Input: req, res, next | Dampak: Mengembalikan HTTP 403 Forbidden jika pengguna non-admin mencoba mutasi data
export function requireReadOnlyOrAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Silakan login terlebih dahulu.'
    });
  }

  if (req.method === 'GET') {
    if (['admin', 'analis', 'pimpinan'].includes(req.user.role)) {
      return next();
    }
  } else {
    // Operasi mutasi data (POST, PUT, DELETE, PATCH) hanya diperuntukkan bagi Administrator
    if (req.user.role === 'admin') {
      return next();
    }
    return res.status(403).json({
      success: false,
      code: 'FORBIDDEN',
      message: 'Akses ditolak: Peran Pimpinan/Analis hanya memiliki hak akses baca (read-only). Semua operasi tambah, ubah, dan hapus data dilarang.'
    });
  }

  return res.status(403).json({
    success: false,
    code: 'FORBIDDEN',
    message: 'Akses ditolak: Izin tidak mencukupi.'
  });
}
