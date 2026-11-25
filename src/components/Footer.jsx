// File: src/components/Footer.jsx
// Fungsi: Menampilkan footer publik dengan navigasi tautan, identitas kementerian, dan tahun data aktif.
// Dipakai oleh: App.jsx.
import React from 'react';
import { useData } from '../context/DataContext';
import { getDefaultYear } from '../services/dataService';

// Komponen footer informasi institusi, kontak, tautan cepat, dan penanda hak cipta data kementerian.
// Input props: navigate (fungsi navigasi router hash). Output: elemen footer website.
const Footer = ({ navigate }) => {
  const { defaultYear: ctxDefaultYear } = useData();
  const displayYear = ctxDefaultYear || getDefaultYear() || 2025;

  // Fungsi untuk menangani navigasi ketika link pada Footer diklik.
  // Event default dicegah agar halaman tidak melakukan reload.
  const handleNav = (e, path) => {
    e.preventDefault();

    // Jika fungsi navigate tersedia, digunakan untuk berpindah halaman.
    if (navigate) {
      navigate(path);
    } else {
      // Jika navigate tidak tersedia, perpindahan halaman dilakukan
      // menggunakan hash pada URL.
      window.location.hash = path;
    }
  };

  // Mengembalikan tampilan Footer yang akan ditampilkan pada halaman.
  return (
    <footer className="footer-kemenag">
      <div className="container">

        {/* Bagian atas Footer yang digunakan untuk menyusun
            informasi dalam bentuk grid. */}
        <div className="footer-top-grid">

          {/* Col 1: Brand & Credibility
              Bagian ini menampilkan identitas atau nama platform
              beserta deskripsi singkat mengenai dashboard. */}
          <div className="footer-brand-col">

            {/* Baris yang berisi ikon/logo dan nama platform. */}
            <div className="footer-brand-row">

              {/* Kotak yang berisi ikon rumah sebagai representasi
                  rumah ibadah. */}
              <div className="footer-emblem-box">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#073b2a" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                  <polyline points="9 22 9 12 15 12 15 22" />
                  <path d="M12 2v4" />
                </svg>
              </div>

              {/* Menampilkan nama atau judul utama platform. */}
              <div>
                <div className="footer-org-title">
                  Data Rumah Ibadah dan Penduduk Berdasarkan Agama
                </div>
              </div>
            </div>

            {/* Deskripsi singkat mengenai isi dan cakupan data
                yang disajikan oleh platform. */}
            <p className="footer-desc-text">
              Platform yang menyajikan data rumah ibadah dan jumlah pemeluk 6 agama di 34 provinsi Indonesia
            </p>
          </div>
        </div>

        {/* Bagian bawah Footer yang berisi informasi hak cipta
            dan status tahun data yang digunakan. */}
        <div className="footer-copyright-line">

          {/* Informasi hak cipta dan pihak yang tercantum
              sebagai sumber/instansi pada Footer. */}
          <div>
            &copy; 2025 Kementerian Agama Republik Indonesia
          </div>

          {/* Bagian yang menunjukkan tahun data terkini dan akses admin. */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <a
              href="#/admin"
              onClick={(e) => handleNav(e, '/admin')}
              style={{ fontSize: '0.82rem', color: '#64748b', textDecoration: 'none', fontWeight: 600 }}
            >
              Portal Admin
            </a>

            {/* Titik indikator berwarna hijau sebagai penanda
                status data terkini. */}
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10b981' }} />

            {/* Teks yang menunjukkan tahun data terbaru. */}
            <span style={{ fontWeight: 600, color: '#059669' }}>Data Terkini: {displayYear}</span>
          </div>

        </div>
      </div>
    </footer>
  );
};

// Mengekspor komponen Footer agar dapat digunakan
// pada komponen atau file React lainnya.
export default Footer;