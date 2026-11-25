// File: src/pages/admin/AdminPage.jsx
// Fungsi: Komponen gerbang (gatekeeper) rute panel admin yang memeriksa status sesi login aktif sebelum merender layout.
// Dipakai oleh: App.jsx.
import { useState, useEffect } from 'react';
import { adminService } from '../../services/adminService';
import AdminLoginPage from './AdminLoginPage';
import AdminLayout from './AdminLayout';

// Memeriksa token sesi autentikasi dan merender AdminLoginPage jika belum login, atau AdminLayout jika sudah terverifikasi.
// Input props: navigate. Output: elemen halaman admin atau login.
export default function AdminPage({ navigate }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  // Check current auth session on mount
  useEffect(() => {
    let isMounted = true;
    async function checkAuth() {
      try {
        const res = await adminService.getMe();
        if (isMounted && res.success && res.user) {
          setCurrentUser(res.user);
        }
      } catch (e) {
        // Not logged in or expired session
        if (isMounted) {
          setCurrentUser(null);
        }
      } finally {
        if (isMounted) {
          setIsCheckingAuth(false);
        }
      }
    }

    checkAuth();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleLoginSuccess = (user) => {
    setCurrentUser(user);
  };

  const handleLogout = async () => {
    try {
      await adminService.logout();
    } catch (e) {
      console.error('Logout error:', e);
    } finally {
      setCurrentUser(null);
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="admin-loading-screen">
        <div className="spinner-green" />
        <p>Memeriksa sesi login admin...</p>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <AdminLoginPage
        onLoginSuccess={handleLoginSuccess}
        navigate={navigate}
      />
    );
  }

  return (
    <AdminLayout
      user={currentUser}
      onLogout={handleLogout}
      navigate={navigate}
    />
  );
}
