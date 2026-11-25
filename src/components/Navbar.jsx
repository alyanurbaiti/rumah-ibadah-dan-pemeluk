// File: src/components/Navbar.jsx
// Fungsi: Komponen navigasi bar atas publik dengan logo Kementerian Agama, navigasi tautan, dan penanda rute aktif.
// Dipakai oleh: App.jsx.
import { IconTrendingUp } from './Icons';

// Menampilkan bilah navigasi utama website publik dengan menu Beranda, Dashboard, Prediksi, dan tombol Login Admin.
// Input props: currentPath (string path URL aktif), navigate (fungsi navigasi router hash). Output: elemen header navigasi.
const Navbar = ({ currentPath = '/', navigate }) => {
  const handleNav = (e, path) => {
    e.preventDefault();
    if (navigate) {
      navigate(path);
    } else {
      window.location.hash = path;
    }
  };

  const isHome = currentPath === '/' || currentPath === '';
  const isDashboardOrDetail = currentPath.startsWith('/dashboard') || currentPath.startsWith('/agama');
  const isPrediction = currentPath.startsWith('/prediksi');

  return (
    <header className="navbar-kemenag">
      <div className="container navbar-inner-kemenag">
        {/* Brand Logo & Title */}
        <a href="#/" onClick={(e) => handleNav(e, '/')} className="brand-kemenag">
          <div className="brand-icon-box">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#073b2a" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              <polyline points="9 22 9 12 15 12 15 22" />
              <path d="M12 2v4" />
            </svg>
          </div>
          <div className="brand-titles">
            <span className="brand-title-main">
              Dashboard Rumah Ibadah & Pemeluk Agama di Indonesia
            </span>
            <span className="brand-subtitle-tag">
            </span>
          </div>
        </a>

        {/* Desktop Nav Right */}
        <nav className="nav-actions-kemenag">
          <a
            href="#/"
            onClick={(e) => handleNav(e, '/')}
            className={`nav-item-link ${isHome ? 'active-home' : ''}`}
          >
            Beranda
          </a>

          {isDashboardOrDetail ? (
            <a
              href="#/dashboard"
              onClick={(e) => handleNav(e, '/dashboard')}
              className="btn-dashboard-active"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#073b2a" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="20" x2="18" y2="10" />
                <line x1="12" y1="20" x2="12" y2="4" />
                <line x1="6" y1="20" x2="6" y2="14" />
              </svg>
              <span>Dashboard</span>
            </a>
          ) : (
            <a
              href="#/dashboard"
              onClick={(e) => handleNav(e, '/dashboard')}
              className="nav-item-link"
            >
              Dashboard
            </a>
          )}

          {isPrediction ? (
            <a
              href="#/prediksi"
              onClick={(e) => handleNav(e, '/prediksi')}
              className="btn-dashboard-active"
            >
              <IconTrendingUp size={15} color="#073b2a" />
              <span>Prediksi</span>
            </a>
          ) : (
            <a
              href="#/prediksi"
              onClick={(e) => handleNav(e, '/prediksi')}
              className="nav-item-link"
            >
              <IconTrendingUp size={15} color="currentColor" />
              <span>Prediksi</span>
            </a>
          )}

          <a
            href="#/admin"
            onClick={(e) => handleNav(e, '/admin')}
            className="btn-portal-admin"
            title="Masuk ke Panel Admin"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
            <span>Login</span>
          </a>
        </nav>
      </div>
    </header>

  );
};

export default Navbar;

