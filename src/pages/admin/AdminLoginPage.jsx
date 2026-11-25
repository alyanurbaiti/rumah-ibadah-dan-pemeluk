// File: src/pages/admin/AdminLoginPage.jsx
// Fungsi: Halaman autentikasi login administrator dengan validasi kredensial, proteksi brute-force, dan toggle visibilitas kata sandi.
// Dipakai oleh: AdminPage.jsx.
import { useState } from 'react';
import { adminService } from '../../services/adminService';
import { Lock, User, AlertCircle, ArrowLeft, ShieldCheck, Eye, EyeOff } from 'lucide-react';

// Menampilkan form login panel admin dengan penanganan status loading, error autentikasi, dan akun terkunci.
// Input props: onLoginSuccess (callback login berhasil), navigate. Output: halaman form login.
export default function AdminLoginPage({ onLoginSuccess, navigate }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isLocked, setIsLocked] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setErrorMsg('Harap isi username dan kata sandi.');
      return;
    }

    setIsLoading(true);
    setErrorMsg('');

    try {
      const res = await adminService.login(username.trim(), password);
      if (res.success) {
        onLoginSuccess(res.user);
      }
    } catch (err) {
      console.error('Login error:', err);
      setErrorMsg(err.message || 'Gagal masuk ke sistem.');
      if (err.code === 'ACCOUNT_LOCKED' || err.status === 403) {
        setIsLocked(true);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="admin-login-wrapper">
      <div className="admin-login-card">
        {/* Header / Logo */}
        <div className="admin-login-header">
          <div className="admin-logo-badge">
            <ShieldCheck size={28} color="#059669" />
          </div>
          <h1 className="admin-login-title">Portal Admin</h1>
          <p className="admin-login-subtitle">
            Dashboard Rumah Ibadah & Pemeluk Agama di Indonesia
          </p>
        </div>

        {/* Error Alert */}
        {errorMsg && (
          <div className={`admin-login-alert ${isLocked ? 'alert-danger-locked' : 'alert-danger'}`}>
            <AlertCircle size={20} className="alert-icon" />
            <div className="alert-content">
              <strong>{isLocked ? 'Akun Terkunci (15 Menit)' : 'Gagal Masuk'}</strong>
              <p>{errorMsg}</p>
            </div>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="admin-login-form">
          <div className="form-group-admin">
            <label htmlFor="username">Username</label>
            <div className="input-with-icon">
              <User size={18} className="input-icon" />
              <input
                id="username"
                type="text"
                autoComplete="username"
                placeholder="Masukkan username admin"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={isLoading}
                required
              />
            </div>
          </div>

          <div className="form-group-admin">
            <label htmlFor="password">Kata Sandi</label>
            <div className="input-with-icon">
              <Lock size={18} className="input-icon" />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Masukkan kata sandi"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLoading}
                required
              />
              <button
                type="button"
                className="toggle-password-btn"
                onClick={() => setShowPassword(!showPassword)}
                tabIndex="-1"
                aria-label="Tampilkan kata sandi"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="btn-admin-primary btn-block"
            disabled={isLoading}
          >
            {isLoading ? (
              <span className="btn-loading-flex">
                <span className="spinner-sm" /> Memverifikasi...
              </span>
            ) : (
              'Masuk ke Panel Admin'
            )}
          </button>
        </form>

        {/* Footer info */}
        <div className="admin-login-footer">
          <div className="security-notice">
            <Lock size={13} />
            <span>Sesi JWT aman berlaku 2 jam • Kunci 15 menit jika 5x gagal</span>
          </div>
          <button
            type="button"
            className="btn-back-public"
            onClick={() => navigate('/')}
          >
            <ArrowLeft size={15} /> Kembali ke Website Publik
          </button>
        </div>
      </div>
    </div>
  );
}
