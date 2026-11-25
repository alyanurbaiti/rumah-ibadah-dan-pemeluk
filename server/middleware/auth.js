// server/middleware/auth.js
import jwt from 'jsonwebtoken';
import pool from '../db.js';

export const JWT_SECRET = process.env.JWT_SECRET || 'kemenag_dashboard_admin_jwt_secret_key_2026_super_secure';

/**
 * Middleware to verify JWT from httpOnly cookie or Authorization header
 */
export async function requireAuth(req, res, next) {
  try {
    let token = null;

    // 1. Check httpOnly cookie
    if (req.cookies && req.cookies.auth_token) {
      token = req.cookies.auth_token;
    } 
    // 2. Check Authorization Bearer header
    else if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Akses ditolak: Silakan login terlebih dahulu untuk mengakses panel admin.'
      });
    }

    // Verify token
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

    // Check user in database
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

    // Check if account is locked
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

/**
 * Middleware to check if user has admin role
 */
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

/**
 * Middleware to check if user has any of allowed roles (e.g. ['admin', 'analis'])
 */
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

/**
 * Middleware allowing GET for read-only roles (analis/admin),
 * but rejecting any mutation (POST/PUT/DELETE) for non-admin roles with 403.
 */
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
    // POST, PUT, DELETE, etc.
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
