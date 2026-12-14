// File: src/pages/HomePage.jsx
// Fungsi: Halaman beranda utama portal publik dengan banner hero, kartu ringkasan nasional, grid 6 agama resmi, dan fitur unggulan.
// Dipakai oleh: App.jsx.
import React, { useMemo } from 'react';
import { RELIGIONS } from '../data/religionConfig';
import {
  IconChevronRight,
  IconBarChart,
  IconUsers,
  IconLandmark,
  IconCheck,
  IconTrendingUp,
  getReligionIcon
} from '../components/Icons';
import { getReligionImage } from '../utils/religionImages';
import { useData } from '../context/DataContext';
import { formatNumber, formatCompact, getNationalSummary, getProvincesList, getAvailableYears, getDefaultYear } from '../services/dataService';

// Styling and labels per religion
const RELIGION_META = {
  islam: {
    sebutan: 'Masjid & Mushalla',
    color: '#059669',
    bg: '#ecfdf5',
    border: '#a7f3d0'
  },
  kristen: {
    sebutan: 'Gereja Protestan',
    color: '#2563eb',
    bg: '#eff6ff',
    border: '#bfdbfe'
  },
  katolik: {
    sebutan: 'Gereja Katolik',
    color: '#7c3aed',
    bg: '#f5f3ff',
    border: '#ddd6fe'
  },
  hindu: {
    sebutan: 'Pura',
    color: '#ea580c',
    bg: '#fff7ed',
    border: '#fed7aa'
  },
  buddha: {
    sebutan: 'Vihara & Cetiya',
    color: '#0d9488',
    bg: '#f0fdfa',
    border: '#99f6e4'
  },
  konghucu: {
    sebutan: 'Kelenteng & Litang',
    color: '#dc2626',
    bg: '#fef2f2',
    border: '#fecaca'
  }
};

// Menampilkan halaman beranda publik dengan ringkasan statistik nasional dan kartu navigasi 6 agama resmi.
// Input props: navigate (fungsi navigasi halaman router hash). Output: tampilan halaman Beranda.
const HomePage = ({ navigate }) => {
  const { dataVersion, latestYear } = useData();

  const availableYears = useMemo(() => {
    return getAvailableYears().sort((a, b) => b - a);
  }, [dataVersion]);

  // Use latest year with full data (>=34 provinces)
  const defaultYear = useMemo(() => {
    return getDefaultYear() || 2025;
  }, [dataVersion]);

  const summary = useMemo(() => {
    return getNationalSummary(defaultYear);
  }, [defaultYear, dataVersion]);

  const provinces = useMemo(() => {
    return getProvincesList();
  }, [dataVersion]);

  const minYear = 2021;
  const maxYear = defaultYear;

  const handleNav = (path) => {
    if (navigate) {
      navigate(path);
    } else {
      window.location.hash = path;
    }
  };

  return (
    <div className="home-page-container">
      {/* 1. Hero Section */}
      <section className="hero-section-kemenag">
        <div className="hero-glow-bg" />
        <div className="container hero-content">
          <h1 className="hero-main-title">
            Data Rumah Ibadah &amp; Penduduk Bedasarkan Agama di Indonesia
          </h1>

          <p className="hero-sub-title">
            Lihat perkembangan jumlah rumah ibadah dan penduduk berdasarkan 6 agama
            di {provinces.length || 34} provinsi Indonesia dari tahun {minYear}–{maxYear} melalui dashboard interaktif.
          </p>

          <div className="hero-cta-group">
            <button
              onClick={() => handleNav('/dashboard')}
              className="btn-cta-kemenag"
              type="button"
              id="btn-hero-dashboard"
            >
              <IconBarChart size={19} color="#ffffff" />
              <span>Lihat Dashboard</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. 4 Large Stat Cards */}
      <section style={{ padding: '0 0 44px' }}>
        <div className="container">
          <div className="grid-stats-4">
            <div className="stat-card-kemenag">
              <div>
                <div className="stat-card-top-icon" style={{ background: '#ecfdf5', color: '#059669' }}>
                  <IconUsers size={22} />
                </div>
                <div className="stat-number-big">{formatCompact(summary.totalPemeluk)}</div>
                <div className="stat-label-small">Penduduk</div>
              </div>
            </div>

            <div className="stat-card-kemenag">
              <div>
                <div className="stat-card-top-icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
                  <IconLandmark size={22} />
                </div>
                <div className="stat-number-big">{formatNumber(summary.totalRumahIbadah)}</div>
                <div className="stat-label-small">Rumah Ibadah</div>
              </div>
            </div>

            <div className="stat-card-kemenag">
              <div>
                <div className="stat-card-top-icon" style={{ background: '#f5f3ff', color: '#7c3aed' }}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#7c3aed" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="2" y1="12" x2="22" y2="12" />
                    <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                  </svg>
                </div>
                <div className="stat-number-big">{summary.totalAgama || 6} Agama</div>
                <div className="stat-label-small">Resmi</div>
              </div>
            </div>

            <div className="stat-card-kemenag">
              <div>
                <div className="stat-card-top-icon" style={{ background: '#fff7ed', color: '#ea580c' }}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ea580c" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                </div>
                <div className="stat-number-big">{provinces.length || 34} Provinsi</div>
                <div className="stat-label-small">Wilayah Indonesia</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Section Header: Profil Data Agama & Rumah Ibadah */}
      <section style={{ padding: '10px 0 40px' }}>
        <div className="container">
          <div className="section-header-kemenag">
            <div className="section-label-kemenag">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="7" height="7" />
                <rect x="14" y="3" width="7" height="7" />
                <rect x="14" y="14" width="7" height="7" />
                <rect x="3" y="14" width="7" height="7" />
              </svg>
              <span>KLASIFIKASI AGAMA &amp; TEMPAT IBADAH</span>
            </div>
            <h2 className="section-title-kemenag">Pilih Agama</h2>
            <p className="section-subtitle-kemenag">
              Lihat informasi mengenai jumlah pemeluk agama, jenis rumah ibadah, serta persebarannya di Indonesia.
            </p>
          </div>

          {/* 6 Religion Profile Cards (3x2 Grid) */}
          <div className="grid-religion-cards">
            {RELIGIONS.map((rel) => {
              const relData = summary.byAgama?.[rel.id] || { pemeluk: 0, rumahIbadah: 0 };
              const meta = RELIGION_META[rel.id] || {
                sebutan: rel.rumahIbadahName,
                color: rel.color,
                bg: '#f8fafc',
                border: '#e2e8f0'
              };

              const sharePct = summary.totalPemeluk > 0 ? ((relData.pemeluk / summary.totalPemeluk) * 100) : 0;
              const shareText = sharePct < 0.1
                ? '<0,1%'
                : `${sharePct.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;

              const stat = {
                pemeluk: formatCompact(relData.pemeluk),
                fasilitas: `${formatNumber(relData.rumahIbadah)} Unit`,
                sebutan: meta.sebutan,
                color: meta.color,
                bg: meta.bg,
                border: meta.border,
                share: shareText
              };

              return (
                <div
                  key={rel.id}
                  className="card-religion-kemenag"
                  style={{ borderTop: `4px solid ${stat.color}` }}
                >
                  <div>
                    <div className="rel-header-row">
                      <div
                        className="rel-icon-badge"
                        style={{
                          overflow: 'hidden',
                          padding: 0,
                          border: `1.5px solid ${stat.color}35`,
                          boxShadow: '0 2px 6px rgba(0,0,0,0.06)'
                        }}
                      >
                        {getReligionImage(rel.id) ? (
                          <img
                            src={getReligionImage(rel.id)}
                            alt={rel.name}
                            style={{
                              width: '100%',
                              height: '100%',
                              objectFit: 'cover',
                              display: 'block'
                            }}
                          />
                        ) : (
                          getReligionIcon(rel.id, { size: 26, color: stat.color })
                        )}
                      </div>
                      <div>
                        <h3 className="rel-header-title">{rel.name}</h3>
                        <span className="rel-header-sub">{stat.sebutan}</span>
                      </div>
                      <span
                        style={{
                          marginLeft: 'auto',
                          background: stat.bg,
                          color: stat.color,
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          padding: '3px 8px',
                          borderRadius: '6px'
                        }}
                      >
                        {stat.share}
                      </span>
                    </div>

                    <div className="rel-stats-container">
                      <div className="rel-stat-row">
                        <span className="rel-stat-label">Jumlah Pemeluk</span>
                        <span className="rel-stat-val">{stat.pemeluk}</span>
                      </div>

                      <div className="rel-stat-row">
                        <span className="rel-stat-label">Rumah Ibadah</span>
                        <span className="rel-stat-val">{stat.fasilitas}</span>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => handleNav(`/agama/${rel.slug}`)}
                    className="rel-link-detail"
                    style={{ color: stat.color }}
                    type="button"
                  >
                    <span>Lihat Statistik &amp; Tipologi Lengkap</span>
                    <IconChevronRight size={17} color={stat.color} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};

export default HomePage;
