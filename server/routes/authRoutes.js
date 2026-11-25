// File: server/routes/authRoutes.js
// Fungsi: Menangani alur autentikasi pengguna (login, logout, verifikasi sesi aktif, dan pembaruan kata sandi).
// Hubungan: Dipanggil oleh adminService.js pada frontend, menggunakan middleware requireAuth dan layanan logActivity.

import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../db.js';
import { requireAuth, JWT_SECRET } from '../middleware/auth.js';
import { logActivity } from '../services/logService.js';

const router = express.Router();

// Konfigurasi opsi cookie HTTP-only dengan durasi masa berlaku 2 jam
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  maxAge: 2 * 60 * 60 * 1000 // Masa berlaku 2 jam sesuai ketentuan sesi
};

// Endpoint autentikasi login pengguna dengan proteksi brute force (penguncian akun setelah 5 kali gagal)
// Method: POST /api/auth/login | Akses: Publik | Input: { username, password } | Output: Token JWT & cookie sesi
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

    // Mengambil data kredensial dan status penguncian pengguna dari database
    const [rows] = await pool.query(
      'SELECT id, username, password, nama_lengkap, role, failed_attempts, locked_until FROM users WHERE username = ?',
      [trimmedUsername]
    );

    if (rows.length === 0) {
      // Mencatat percobaan login gagal jika akun tidak terdaftar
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

    // Memeriksa apakah akun masih dalam masa penguncian 15 menit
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

    // Memverifikasi kecocokan kata sandi dengan hash bcrypt
    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      const newFailedAttempts = (user.failed_attempts || 0) + 1;
      let isNowLocked = false;

      if (newFailedAttempts >= 5) {
        // Mengunci akun selama 15 menit jika mencapai 5 kali kegagalan berturut-turut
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

    // Mereset penghitung kegagalan jika kata sandi cocok
    await pool.query(
      'UPDATE users SET failed_attempts = 0, locked_until = NULL WHERE id = ?',
      [user.id]
    );

    // Pembuatan payload dan penandatanganan token JWT (masa aktif 2 jam)
    const tokenPayload = {
      id: user.id,
      username: user.username,
      nama_lengkap: user.nama_lengkap,
      role: user.role
    };

    const token = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: '2h' });

    // Menyimpan token ke dalam cookie httpOnly
    res.cookie('auth_token', token, COOKIE_OPTIONS);

    // Mencatat rekam keberhasilan login ke log aktivitas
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

// Endpoint untuk mengeluarkan pengguna dari sistem dan menghapus cookie otentikasi
// Method: POST /api/auth/logout | Akses: Publik / Sesi aktif | Output: Konfirmasi logout berhasil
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
        // Abaikan galat verifikasi token saat logout jika token sudah kedaluwarsa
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

// Endpoint verifikasi sesi aktif untuk mengambil data identitas dan peran pengguna saat ini
// Method: GET /api/auth/me | Akses: Terautentikasi (requireAuth) | Output: Profil pengguna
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

// Endpoint pengubahan kata sandi mandiri oleh pengguna yang sedang aktif masuk
// Method: POST /api/auth/change-password | Akses: Terautentikasi (requireAuth) | Input: { currentPassword, newPassword, confirmPassword }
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

    // Memverifikasi kecocokan kata sandi lama dari tabel users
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

    // Meng-enkripsi kata sandi baru dengan salt rounds 10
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
