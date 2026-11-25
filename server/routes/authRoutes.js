// server/routes/authRoutes.js
import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../db.js';
import { requireAuth, JWT_SECRET } from '../middleware/auth.js';
import { logActivity } from '../services/logService.js';

const router = express.Router();

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  maxAge: 2 * 60 * 60 * 1000 // 2 jam sesuai PRD
};

/**
 * POST /api/auth/login
 */
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: 'Username dan kata sandi wajib diisi.'
      });
    }

    const trimmedUsername = String(username).trim();

    // Query user
    const [rows] = await pool.query(
      'SELECT id, username, password, nama_lengkap, role, failed_attempts, locked_until FROM users WHERE username = ?',
      [trimmedUsername]
    );

    if (rows.length === 0) {
      // Record failed attempt
      await logActivity({
        username: trimmedUsername,
        action: 'LOGIN_FAILED',
        entity: 'auth',
        deskripsi: `Percobaan login gagal: Username "${trimmedUsername}" tidak terdaftar.`,
        req
      });

      return res.status(401).json({
        success: false,
        message: 'Username atau kata sandi tidak cocok.'
      });
    }

    const user = rows[0];

    // Check account lockout (15 minutes)
    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      const remainingMinutes = Math.max(
        1,
        Math.ceil((new Date(user.locked_until).getTime() - Date.now()) / (60 * 1000))
      );

      await logActivity({
        userId: user.id,
        username: user.username,
        action: 'LOGIN_LOCKED',
        entity: 'auth',
        deskripsi: `Percobaan login pada akun yang sedang terkunci (${remainingMinutes} menit tersisa).`,
        req
      });

      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_LOCKED',
        message: `Akun Anda terkunci karena 5 kali percobaan gagal berturut-turut. Silakan tunggu ${remainingMinutes} menit lagi.`
      });
    }

    // Verify password with bcrypt
    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      const newFailedAttempts = (user.failed_attempts || 0) + 1;
      let isNowLocked = false;

      if (newFailedAttempts >= 5) {
        // Lock for 15 minutes
        await pool.query(
          'UPDATE users SET failed_attempts = ?, locked_until = DATE_ADD(NOW(), INTERVAL 15 MINUTE) WHERE id = ?',
          [newFailedAttempts, user.id]
        );
        isNowLocked = true;

        await logActivity({
          userId: user.id,
          username: user.username,
          action: 'ACCOUNT_LOCKED',
          entity: 'auth',
          deskripsi: `Akun terkunci otomatis selama 15 menit setelah 5 kali gagal login.`,
          req
        });

        return res.status(403).json({
          success: false,
          code: 'ACCOUNT_LOCKED',
          message: 'Akun Anda terkunci selama 15 menit setelah 5 kali kesalahan kata sandi berturut-turut.'
        });
      } else {
        await pool.query(
          'UPDATE users SET failed_attempts = ? WHERE id = ?',
          [newFailedAttempts, user.id]
        );

        const remainingAttempts = 5 - newFailedAttempts;

        await logActivity({
          userId: user.id,
          username: user.username,
          action: 'LOGIN_FAILED',
          entity: 'auth',
          deskripsi: `Kata sandi salah (Percobaan ke-${newFailedAttempts} dari 5).`,
          req
        });

        return res.status(401).json({
          success: false,
          message: `Username atau kata sandi salah. Sisa kesempatan: ${remainingAttempts} kali sebelum akun terkunci 15 menit.`
        });
      }
    }

    // Password valid: reset failed attempts & locked_until
    await pool.query(
      'UPDATE users SET failed_attempts = 0, locked_until = NULL WHERE id = ?',
      [user.id]
    );

    // Generate JWT (2 hours validity)
    const tokenPayload = {
      id: user.id,
      username: user.username,
      nama_lengkap: user.nama_lengkap,
      role: user.role
    };

    const token = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: '2h' });

    // Set cookie httpOnly
    res.cookie('auth_token', token, COOKIE_OPTIONS);

    // Log successful login
    await logActivity({
      userId: user.id,
      username: user.username,
      action: 'LOGIN',
      entity: 'auth',
      deskripsi: `Pengguna "${user.username}" berhasil masuk ke sistem.`,
      req
    });

    return res.json({
      success: true,
      message: 'Login berhasil.',
      token,
      user: {
        id: user.id,
        username: user.username,
        nama_lengkap: user.nama_lengkap,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan internal pada server saat proses login.'
    });
  }
});

/**
 * POST /api/auth/logout
 */
router.post('/logout', async (req, res) => {
  try {
    let token = req.cookies?.auth_token;
    let username = 'Pengguna';
    let userId = null;

    if (token) {
      try {
        const decoded = jwt.verify(token, JWT_SECRET);
        username = decoded.username;
        userId = decoded.id;
      } catch (e) {
        // Token might be expired, which is fine on logout
      }
    }

    res.clearCookie('auth_token', {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production'
    });

    if (userId) {
      await logActivity({
        userId,
        username,
        action: 'LOGOUT',
        entity: 'auth',
        deskripsi: `Pengguna "${username}" telah keluar (logout).`,
        req
      });
    }

    return res.json({
      success: true,
      message: 'Logout berhasil.'
    });
  } catch (error) {
    console.error('Logout error:', error);
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan saat logout.'
    });
  }
});

/**
 * GET /api/auth/me
 */
router.get('/me', requireAuth, async (req, res) => {
  return res.json({
    success: true,
    user: {
      id: req.user.id,
      username: req.user.username,
      nama_lengkap: req.user.nama_lengkap,
      role: req.user.role
    }
  });
});

/**
 * POST /api/auth/change-password
 */
router.post('/change-password', requireAuth, async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Kata sandi saat ini dan kata sandi baru wajib diisi.'
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Kata sandi baru minimal harus 6 karakter.'
      });
    }

    if (confirmPassword && newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Konfirmasi kata sandi tidak cocok.'
      });
    }

    // Verify current password from database
    const [rows] = await pool.query('SELECT password FROM users WHERE id = ?', [req.user.id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
    }

    const isMatch = await bcrypt.compare(currentPassword, rows[0].password);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Kata sandi saat ini yang Anda masukkan salah.'
      });
    }

    // Hash new password
    const hashedNew = await bcrypt.hash(newPassword, 10);
    await pool.query('UPDATE users SET password = ? WHERE id = ?', [hashedNew, req.user.id]);

    await logActivity({
      userId: req.user.id,
      username: req.user.username,
      action: 'CHANGE_PASSWORD',
      entity: 'auth',
      entityId: req.user.id,
      deskripsi: `Pengguna "${req.user.username}" berhasil mengubah kata sandi.`,
      req
    });

    return res.json({
      success: true,
      message: 'Kata sandi berhasil diperbarui.'
    });
  } catch (error) {
    console.error('Change password error:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal memperbarui kata sandi.'
    });
  }
});

export default router;
