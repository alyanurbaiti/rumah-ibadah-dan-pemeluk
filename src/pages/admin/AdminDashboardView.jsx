// File: src/pages/admin/AdminDashboardView.jsx
// Fungsi: Tampilan beranda dashboard admin dengan bilah filter, kartu stat 4-kolom, grafik tren 5-tahunan, dan peta spasial.
// Dipakai oleh: AdminLayout.jsx.
import { useState, useEffect, useMemo, useCallback } from 'react';
import { adminService } from '../../services/adminService';
import { PROVINCES_GEO } from '../../data/provinceGeo';
import { formatNumber, getAvailableYears, isYearPartial, getYearProvinceCount } from '../../services/dataService';
import { useData } from '../../context/DataContext';
import { MapContainer, TileLayer, CircleMarker, Tooltip, Popup, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

import {
  AdminPageHeader,
  AdminButton,
  AdminFilterBar,
  AdminFilterGroup,
  AdminStatCard,
  AdminSectionCard,
  TrendAreaChart
} from '../../components/admin';

import {
  LayoutDashboard,
  Users,
  Building2,
  MapPin,
  Database,
  RefreshCw,
  Download,
  RotateCcw,
  Activity,
  Clock,
  ArrowUpRight,
  FileSpreadsheet,
  FileText
} from 'lucide-react';

const AGAMA_OPTIONS = ['Semua', 'Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu'];
const TAHUN_OPTIONS = ['2025', '2024', '2023', '2022', '2021'];

const METRIK_PETA_OPTIONS = [
  { id: 'rumah_ibadah', label: 'Total Rumah Ibadah', unit: 'Unit', color: '#2563eb' },
  { id: 'pemeluk', label: 'Total Pemeluk Agama', unit: 'Jiwa', color: '#059669' }
];

// Pengendali Leaflet untuk memastikan ukuran peta sinkron (invalidateSize) dan pemusatan animasi halus
function DashboardMapController({ center, zoom }) {
  const map = useMap();

  useEffect(() => {
    map.invalidateSize();
    const t1 = setTimeout(() => map.invalidateSize(), 200);
    const t2 = setTimeout(() => map.invalidateSize(), 600);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [map]);

  useEffect(() => {
    if (center && zoom) {
      map.setView(center, zoom, { animate: true });
    }
  }, [center, zoom, map]);

  return null;
}

// Menampilkan dashboard metrik utama admin dengan sinkronisasi filter provinsi, agama, tahun, dan metrik peta Leaflet.
// Input props: setActiveTab (fungsi pindah tab), role (peran user: 'admin'|'analis'). Output: tampilan tab dashboard admin.
export default function AdminDashboardView({ setActiveTab, role = 'admin' }) {
  const isAnalis = role === 'analis';

  // Master FilterBar State
  const [selectedProvinsi, setSelectedProvinsi] = useState('Semua');
  const [selectedAgama, setSelectedAgama] = useState('Semua');
  const [selectedTahun, setSelectedTahun] = useState('2025');
  const [selectedMetrikPeta, setSelectedMetrikPeta] = useState('rumah_ibadah');

  // Data States
  const [dashboardStats, setDashboardStats] = useState(null);
  const [trendData, setTrendData] = useState([]);
  const [analyticsMapData, setAnalyticsMapData] = useState(null);
  const [recentLogs, setRecentLogs] = useState([]);
  const [agamaDist, setAgamaDist] = useState([]);
  const [rumahDist, setRumahDist] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const { dataVersion, triggerRefresh } = useData() || {};

  // 34 Provinces list
  const provinceList = useMemo(() => {
    return [...PROVINCES_GEO].map(p => p.name).sort((a, b) => a.localeCompare(b, 'id'));
  }, []);

  // Available years list
  const availableYearsList = useMemo(() => {
    return getAvailableYears();
  }, []);

  // Fetch all dashboard data concurrently
  const loadAllData = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      const [dashRes, trendRes, mapRes] = await Promise.all([
        adminService.getDashboardStats(selectedTahun),
        adminService.getAnalyticsTrends({
          provinsi: selectedProvinsi,
          agama: selectedAgama,
          start_year: 2021,
          end_year: availableYearsList[0] || 2026
        }),
        adminService.getAnalyticsMap({
          tahun: selectedTahun,
          agama: selectedAgama,
          wilayah: 'Semua',
          metrik: selectedMetrikPeta
        })
      ]);

      if (dashRes.success) {
        setDashboardStats(dashRes.stats);
        setRecentLogs(dashRes.recentLogs || []);
        setAgamaDist(dashRes.agamaDistribution || []);
        setRumahDist(dashRes.rumahDistribution || []);
      }

      if (trendRes.success && Array.isArray(trendRes.data)) {
        setTrendData(trendRes.data);
      }

      if (mapRes.success) {
        setAnalyticsMapData(mapRes);
      }
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
      setErrorMsg(err.message || 'Gagal memuat sebagian data dashboard.');
    } finally {
      setIsLoading(false);
    }
  }, [selectedTahun, selectedProvinsi, selectedAgama, selectedMetrikPeta]);

  const handleRefresh = async () => {
    if (triggerRefresh) {
      await triggerRefresh();
    }
    await loadAllData();
  };

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // Derived calculations from trends data
  const trendCalculations = useMemo(() => {
    if (!trendData || trendData.length === 0) {
      return {
        terkiniPemeluk: 0,
        terkiniRumah: 0,
        pertumbuhanPemeluk5Thn: 0,
        pertumbuhanRumah5Thn: 0,
        terkiniRasio10k: '–',
        terkiniPemelukPerRumah: '–'
      };
    }

    // Find the record for the currently selected year or fallback to latest
    const yearMatch = trendData.find(d => String(d.tahun) === String(selectedTahun));
    const activeRecord = yearMatch || trendData[trendData.length - 1];

    const first = trendData[0];
    const latest = trendData[trendData.length - 1];

    const pFirst = Number(first.total_pemeluk) || 0;
    const pLatest = Number(latest.total_pemeluk) || 0;
    const rFirst = Number(first.total_rumah_ibadah) || 0;
    const rLatest = Number(latest.total_rumah_ibadah) || 0;

    const pGrowth = pFirst > 0 ? Number((((pLatest - pFirst) / pFirst) * 100).toFixed(2)) : 0;
    const rGrowth = rFirst > 0 ? Number((((rLatest - rFirst) / rFirst) * 100).toFixed(2)) : 0;

    return {
      terkiniPemeluk: Number(activeRecord.total_pemeluk) || 0,
      terkiniRumah: Number(activeRecord.total_rumah_ibadah) || 0,
      pertumbuhanPemeluk5Thn: pGrowth,
      pertumbuhanRumah5Thn: rGrowth,
      terkiniRasio10k: activeRecord.rasio_rumah_per_10k || '–',
      terkiniPemelukPerRumah: activeRecord.rasio_pemeluk_per_rumah || '–'
    };
  }, [trendData, selectedTahun]);

  // Data points for TrendAreaCharts
  const pendudukTrendPoints = useMemo(() => {
    return trendData.map(d => ({
      year: d.tahun,
      val: Number(d.total_pemeluk) || 0,
      yoy: d.yoy_pemeluk_persen !== undefined ? Number(d.yoy_pemeluk_persen) : null,
      isPartial: isYearPartial(d.tahun),
      provinceCount: getYearProvinceCount(d.tahun)
    }));
  }, [trendData]);

  const fasilitasTrendPoints = useMemo(() => {
    return trendData.map(d => ({
      year: d.tahun,
      val: Number(d.total_rumah_ibadah) || 0,
      yoy: d.yoy_rumah_persen !== undefined ? Number(d.yoy_rumah_persen) : null,
      isPartial: isYearPartial(d.tahun),
      provinceCount: getYearProvinceCount(d.tahun)
    }));
  }, [trendData]);

  // Merge map API data with coordinates from PROVINCES_GEO
  const provincesMapData = useMemo(() => {
    if (!analyticsMapData?.data) return [];
    const geoMap = new Map();
    PROVINCES_GEO.forEach(g => {
      geoMap.set(g.id, g);
      geoMap.set(g.name.toLowerCase(), g);
    });

    return analyticsMapData.data.map(p => {
      const geo = geoMap.get(p.kode_wilayah) || geoMap.get(p.provinsi.toLowerCase()) || { lat: -2.5, lon: 118.0 };
      return {
        ...p,
        lat: geo.lat,
        lon: geo.lon,
        capital: geo.capital || ''
      };
    });
  }, [analyticsMapData]);

  // Center & zoom calculation based on selected province
  const mapCenter = useMemo(() => {
    if (selectedProvinsi !== 'Semua') {
      const geo = PROVINCES_GEO.find(g => g.name.toLowerCase() === selectedProvinsi.toLowerCase());
      if (geo) return [geo.lat, geo.lon];
    }
    return [-0.7893, 118.0];
  }, [selectedProvinsi]);

  const mapZoom = useMemo(() => {
    return selectedProvinsi !== 'Semua' ? 8 : 5;
  }, [selectedProvinsi]);

  // Marker style options for Leaflet
  const getMarkerOptions = (val) => {
    const activeCfg = METRIK_PETA_OPTIONS.find(m => m.id === selectedMetrikPeta) || METRIK_PETA_OPTIONS[0];
    let radius = 8;
    const num = Number(val || 0);

    if (selectedMetrikPeta === 'rumah_ibadah') {
      if (num >= 40000) radius = 18;
      else if (num >= 20000) radius = 14;
      else if (num >= 8000) radius = 11;
      else if (num >= 2000) radius = 8.5;
      else radius = 6.5;
    } else if (selectedMetrikPeta === 'pemeluk') {
      if (num >= 30000000) radius = 19;
      else if (num >= 10000000) radius = 14.5;
      else if (num >= 4000000) radius = 11;
      else if (num >= 1000000) radius = 8.5;
      else radius = 6.5;
    } else {
      if (num >= 30) radius = 16;
      else if (num >= 18) radius = 13;
      else if (num >= 10) radius = 10;
      else radius = 7;
    }

    return {
      radius,
      fillColor: activeCfg.color,
      color: '#ffffff',
      weight: 2,
      opacity: 1,
      fillOpacity: 0.82
    };
  };

  // Export Combined CSV Snapshot
  const handleExportCsv = () => {
    if (!provincesMapData || provincesMapData.length === 0) return;
    const headers = [
      'Provinsi',
      'Kode Wilayah',
      'Tahun',
      'Filter Agama',
      'Total Pemeluk (Jiwa)',
      'Total Fasilitas (Unit)'
    ];
    const rows = provincesMapData.map(p => [
      `"${p.provinsi}"`,
      `"${p.kode_wilayah}"`,
      selectedTahun,
      `"${selectedAgama}"`,
      p.total_penduduk,
      p.total_rumah_ibadah
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `dashboard_kemenag_${selectedProvinsi.replace(/\s+/g, '_')}_${selectedAgama}_${selectedTahun}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Helper formatting for timestamps
  const formatTime = (isoString) => {
    if (!isoString) return '-';
    const date = new Date(isoString);
    return date.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getActionBadgeClass = (action) => {
    switch (action) {
      case 'CREATE': return 'badge-create';
      case 'UPDATE': return 'badge-update';
      case 'DELETE': return 'badge-delete';
      case 'LOGIN': return 'badge-login';
      case 'LOGIN_FAILED':
      case 'ACCOUNT_LOCKED': return 'badge-danger';
      case 'IMPORT_CSV': return 'badge-import';
      default: return 'badge-neutral';
    }
  };

  const maxAgamaCount = Math.max(...agamaDist.map(a => Number(a.total)), 1);
  const maxRumahCount = Math.max(...rumahDist.map(r => Number(r.total)), 1);
  const activeMetrikCfg = METRIK_PETA_OPTIONS.find(m => m.id === selectedMetrikPeta) || METRIK_PETA_OPTIONS[0];

  return (
    <div className="admin-view-content">
      {/* 1. Header Card */}
      <AdminPageHeader
        badgeIcon={<LayoutDashboard size={13} />}
        badgeText="Pusat Eksekutif"
        periodText={`· Periode Aktif ${selectedTahun}`}
        title="Dashboard Eksekutif Kemenag"
        description="Ringkasan terpadu statistik kependudukan beragama, dinamika fasilitas rumah ibadah, tren multi-tahun, serta pemetaan persebaran spasial nasional."
        actions={
          <>
            <AdminButton
              variant="secondary"
              size="md"
              icon={<RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />}
              onClick={handleRefresh}
              disabled={isLoading}
            >
              Segarkan
            </AdminButton>
            <AdminButton
              variant="primary"
              size="md"
              icon={<Download size={14} />}
              onClick={handleExportCsv}
              disabled={isLoading || provincesMapData.length === 0}
            >
              Unduh CSV
            </AdminButton>
          </>
        }
      />

      {/* 2. FilterBar Bersama di Bagian Atas */}
      <AdminFilterBar
        actions={
          <AdminButton
            variant="outline"
            size="md"
            icon={<RotateCcw size={14} />}
            onClick={() => {
              setSelectedProvinsi('Semua');
              setSelectedAgama('Semua');
              setSelectedTahun('2025');
            }}
            title="Kembalikan semua pilihan ke skala nasional, semua agama, dan tahun 2025"
          >
            Reset ke Nasional &amp; Semua Agama
          </AdminButton>
        }
      >
        <AdminFilterGroup label="Provinsi / Wilayah">
          <select
            value={selectedProvinsi}
            onChange={(e) => setSelectedProvinsi(e.target.value)}
            className="admin-filter-control"
          >
            <option value="Semua">Nasional (Semua 34 Provinsi)</option>
            {provinceList.map(prov => (
              <option key={prov} value={prov}>{prov}</option>
            ))}
          </select>
        </AdminFilterGroup>

        <AdminFilterGroup label="Klasifikasi Agama">
          <select
            value={selectedAgama}
            onChange={(e) => setSelectedAgama(e.target.value)}
            className="admin-filter-control"
          >
            {AGAMA_OPTIONS.map(a => (
              <option key={a} value={a}>{a === 'Semua' ? 'Semua Agama Resmi' : a}</option>
            ))}
          </select>
        </AdminFilterGroup>

        <AdminFilterGroup label="Tahun Analisis">
          <select
            value={selectedTahun}
            onChange={(e) => setSelectedTahun(e.target.value)}
            className="admin-filter-control"
          >
            {availableYearsList.map(y => {
              const partial = isYearPartial(y);
              return (
                <option key={y} value={String(y)}>
                  Tahun {y}{partial ? ' (belum lengkap)' : ''}
                </option>
              );
            })}
          </select>
        </AdminFilterGroup>
      </AdminFilterBar>

      {/* 3. URUTAN 1: Kartu Ringkasan yang Sudah Ada (Grid 4 Kolom) */}
      <div className="admin-stats-grid-4">
        {/* Card 1: Total Pemeluk Agama */}
        <AdminStatCard
          title={`Total Pemeluk Agama (${selectedTahun})`}
          value={formatNumber(trendCalculations.terkiniPemeluk || dashboardStats?.totalPenduduk)}
          unit="Jiwa"
          icon={<Users size={20} />}
          iconColor="blue"
          subtext={
            selectedProvinsi === 'Semua'
              ? (selectedAgama === 'Semua'
                ? `Kumulatif 5 thn: ${formatNumber(dashboardStats?.allTimeTotalPenduduk)} jiwa`
                : `Total pemeluk ${selectedAgama} di Indonesia`)
              : `Total pemeluk ${selectedAgama === 'Semua' ? '' : selectedAgama + ' '}di ${selectedProvinsi}`
          }
          trend={trendCalculations.pertumbuhanPemeluk5Thn}
          trendLabel=" (5 Thn)"
        />

        {/* Card 2: Total Rumah Ibadah */}
        <AdminStatCard
          title={`Total Rumah Ibadah (${selectedTahun})`}
          value={formatNumber(trendCalculations.terkiniRumah || dashboardStats?.totalRumahIbadah)}
          unit="Unit"
          icon={<Building2 size={20} />}
          iconColor="green"
          subtext={
            selectedProvinsi === 'Semua'
              ? (selectedAgama === 'Semua'
                ? `Kumulatif 5 thn: ${formatNumber(dashboardStats?.allTimeTotalRumah)} unit`
                : `Total fasilitas ${selectedAgama} di Indonesia`)
              : `Total fasilitas ${selectedAgama === 'Semua' ? '' : selectedAgama + ' '}di ${selectedProvinsi}`
          }
          trend={trendCalculations.pertumbuhanRumah5Thn}
          trendLabel=" (5 Thn)"
        />

        {/* Card 3: Cakupan Wilayah */}
        <AdminStatCard
          title="Cakupan Wilayah Terkelola"
          value={selectedProvinsi === 'Semua' ? '34' : '1'}
          unit={selectedProvinsi === 'Semua' ? 'Provinsi' : 'Provinsi Terpilih'}
          icon={<MapPin size={20} />}
          iconColor="purple"
          subtext={selectedProvinsi === 'Semua' ? '5 Gugus Kepulauan Nusantara' : selectedProvinsi}
          trend={null}
        />

        {/* Card 4: Total Rekaman Data */}
        <AdminStatCard
          title="Total Rekaman Basis Data"
          value={formatNumber((dashboardStats?.countPendudukRows || 0) + (dashboardStats?.countRumahRows || 0))}
          unit="Baris"
          icon={<Database size={20} />}
          iconColor="amber"
          subtext={`${formatNumber(dashboardStats?.countPendudukRows)} penduduk + ${formatNumber(dashboardStats?.countRumahRows)} fasilitas`}
          trend={null}
        />
      </div>

      {/* 4. URUTAN 2: Bagian "Tren" (Dua TrendAreaChart Berdampingan) */}
      <div className="admin-trend-charts-grid">
        {/* Card Tren Penduduk (Hijau) */}
        <TrendAreaChart
          title={
            selectedProvinsi === 'Semua'
              ? 'Pertumbuhan Penduduk Indonesia 2021–2025'
              : `Pertumbuhan Penduduk ${selectedProvinsi} 2021–2025`
          }
          subtitle={
            selectedAgama === 'Semua'
              ? (selectedProvinsi === 'Semua' ? 'Jumlah Penduduk Nasional (Jiwa)' : `Jumlah Penduduk ${selectedProvinsi} (Jiwa)`)
              : `Jumlah Pemeluk ${selectedAgama} (Jiwa)`
          }
          badgeText="5 Tahun Terakhir"
          dataPoints={pendudukTrendPoints}
          unit="Jiwa"
          unitFormat={selectedProvinsi === 'Semua' && selectedAgama === 'Semua' ? 'millions' : 'auto'}
          color="#059669"
          areaColor="#10b981"
          note="* Sumbu Y tidak dimulai dari nol untuk memperjelas dinamika tren"
        />

        {/* Card Tren Fasilitas Rumah Ibadah (Biru) */}
        <TrendAreaChart
          title={
            selectedProvinsi === 'Semua'
              ? 'Pertumbuhan Fasilitas Rumah Ibadah 2021–2025'
              : `Pertumbuhan Fasilitas Rumah Ibadah ${selectedProvinsi} 2021–2025`
          }
          subtitle={
            selectedProvinsi === 'Semua'
              ? 'Jumlah Fasilitas Rumah Ibadah Resmi'
              : `Fasilitas Rumah Ibadah ${selectedProvinsi}`
          }
          badgeText="5 Tahun Terakhir"
          dataPoints={fasilitasTrendPoints}
          unit="Unit"
          unitFormat="thousands"
          color="#2563eb"
          areaColor="#3b82f6"
          note="* Sumbu Y tidak dimulai dari nol untuk memperjelas dinamika tren"
        />
      </div>

      {/* 5. URUTAN 3: Bagian "Peta Persebaran" (Leaflet Map + Kontrol) */}
      <AdminSectionCard
        title={`Peta Persebaran Spasial Indonesia (${selectedTahun})`}
        icon={<MapPin size={18} color="#059669" />}
        subtitle={`Visualisasi pemetaan 34 provinsi dengan indikator proporsional (${activeMetrikCfg.label})`}
        action={
          <div style={{ display: 'inline-flex', background: '#f1f5f9', borderRadius: '8px', padding: '3px', border: '1px solid #cbd5e1' }}>
            {METRIK_PETA_OPTIONS.map(m => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedMetrikPeta(m.id)}
                style={{
                  padding: '5px 12px',
                  borderRadius: '6px',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  border: 'none',
                  cursor: 'pointer',
                  background: selectedMetrikPeta === m.id ? '#073b2a' : 'transparent',
                  color: selectedMetrikPeta === m.id ? '#ffffff' : '#475569',
                  transition: 'all 120ms ease'
                }}
              >
                {m.label}
              </button>
            ))}
          </div>
        }
        noPadding
      >
        <div style={{ height: '420px', width: '100%', position: 'relative' }}>
          <MapContainer
            center={mapCenter}
            zoom={mapZoom}
            minZoom={4}
            maxZoom={8}
            scrollWheelZoom={false}
            style={{ height: '100%', width: '100%', borderRadius: '0 0 14px 14px' }}
          >
            <DashboardMapController center={mapCenter} zoom={mapZoom} />
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
              maxZoom={19}
            />

            {provincesMapData.map((p) => {
              const opts = getMarkerOptions(p.nilai_metrik);
              return (
                <CircleMarker
                  key={`${p.kode_wilayah}-${selectedMetrikPeta}`}
                  center={[p.lat, p.lon]}
                  pathOptions={opts}
                >
                  <Tooltip direction="top" offset={[0, -10]} opacity={0.95}>
                    <div style={{ padding: '3px 6px', fontSize: '0.8rem', fontWeight: 700 }}>
                      {p.provinsi}: {typeof p.nilai_metrik === 'number' ? formatNumber(p.nilai_metrik) : p.nilai_metrik} {activeMetrikCfg.unit}
                    </div>
                  </Tooltip>
                  <Popup>
                    <div style={{ minWidth: '210px', padding: '6px 2px' }}>
                      <h4 style={{ margin: '0 0 6px 0', fontSize: '0.96rem', fontWeight: 800, color: '#0f172a' }}>
                        {p.provinsi}
                      </h4>
                      <p style={{ margin: '0 0 8px 0', fontSize: '0.75rem', color: '#64748b' }}>
                        Gugus: <strong>{p.gugus_wilayah || '-'}</strong> | Kode: <code>{p.kode_wilayah}</code>
                      </p>
                      <hr style={{ border: 'none', borderTop: '1px solid #e2e8f0', margin: '6px 0' }} />
                      <div style={{ fontSize: '0.78rem', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span style={{ color: '#64748b' }}>Rumah Ibadah:</span>
                          <strong style={{ color: '#2563eb' }}>{formatNumber(p.total_rumah_ibadah)} Unit</strong>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span style={{ color: '#64748b' }}>Jumlah Pemeluk:</span>
                          <strong style={{ color: '#059669' }}>{formatNumber(p.total_penduduk)} Jiwa</strong>
                        </div>
                      </div>
                    </div>
                  </Popup>
                </CircleMarker>
              );
            })}
          </MapContainer>
        </div>
      </AdminSectionCard>

      {/* 7. Distribusi Agama & Aktivitas Terakhir */}
      <div className="admin-two-cols-grid" style={{ marginTop: '24px' }}>
        {/* Kolom Kiri: Distribusi Pemeluk & Rumah Ibadah */}
        <div className="admin-panel-card">
          <div className="panel-card-header">
            <h3>Distribusi Pemeluk Agama ({selectedTahun})</h3>
            <span className="panel-badge">Agregat Nasional</span>
          </div>
          <div className="distribution-list">
            {agamaDist.map((item, idx) => {
              const totalP = dashboardStats?.totalPenduduk || 1;
              const pct = totalP > 0 ? ((Number(item.total) / totalP) * 100).toFixed(1) : '0.0';
              const barWidth = Math.max(2, Math.round((Number(item.total) / maxAgamaCount) * 100));
              return (
                <div key={idx} className="dist-item">
                  <div className="dist-info">
                    <span className="dist-name">{item.agama}</span>
                    <span className="dist-val">{formatNumber(item.total)} ({pct}%)</span>
                  </div>
                  <div className="dist-bar-track">
                    <div
                      className={`dist-bar-fill dist-color-${(idx % 6) + 1}`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="panel-card-header" style={{ marginTop: '28px' }}>
            <h3>Distribusi Rumah Ibadah ({selectedTahun})</h3>
            <span className="panel-badge">Agregat Nasional</span>
          </div>
          <div className="distribution-list">
            {rumahDist.map((item, idx) => {
              const totalR = dashboardStats?.totalRumahIbadah || 1;
              const pct = totalR > 0 ? ((Number(item.total) / totalR) * 100).toFixed(1) : '0.0';
              const barWidth = Math.max(2, Math.round((Number(item.total) / maxRumahCount) * 100));
              return (
                <div key={idx} className="dist-item">
                  <div className="dist-info">
                    <span className="dist-name">{item.agama}</span>
                    <span className="dist-val">{formatNumber(item.total)} unit ({pct}%)</span>
                  </div>
                  <div className="dist-bar-track">
                    <div
                      className="dist-bar-fill dist-bar-green"
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Kolom Kanan: Aktivitas Terakhir */}
        <div className="admin-panel-card">
          <div className="panel-card-header">
            <div className="title-with-icon">
              <Activity size={18} color="#059669" />
              <h3>Aktivitas Terakhir</h3>
            </div>
            {!isAnalis && (
              <button
                onClick={() => setActiveTab('logs')}
                className="btn-link-action"
              >
                Lihat Semua Log <ArrowUpRight size={14} />
              </button>
            )}
          </div>

          <div className="activity-stream">
            {recentLogs.length === 0 ? (
              <p className="empty-text">Belum ada aktivitas tercatat.</p>
            ) : (
              recentLogs.map((log) => (
                <div key={log.id} className="activity-stream-item">
                  <div className="activity-badge-col">
                    <span className={`badge-action ${getActionBadgeClass(log.action)}`}>
                      {log.action}
                    </span>
                  </div>
                  <div className="activity-details-col">
                    <p className="activity-desc">{log.deskripsi}</p>
                    <div className="activity-meta">
                      <span className="meta-user">Oleh: <strong>{log.username}</strong></span>
                      <span className="meta-dot">•</span>
                      <span className="meta-time">
                        <Clock size={12} /> {formatTime(log.created_at)}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Quick Action Buttons */}
          <div style={{ marginTop: '24px', paddingTop: '16px', borderTop: '1px solid #e2e8f0' }}>
            <h4 style={{ fontSize: '0.82rem', fontWeight: 800, color: '#475569', marginBottom: '10px' }}>
              {isAnalis ? 'NAVIGASI DATA CEPAT' : 'AKSI PENGELOLAAN CEPAT'}
            </h4>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button onClick={() => setActiveTab('penduduk')} className="btn-quick-action">
                <Users size={15} /> {isAnalis ? 'Data Penduduk' : 'Kelola Penduduk'}
              </button>
              <button onClick={() => setActiveTab('rumah-ibadah')} className="btn-quick-action">
                <Building2 size={15} /> {isAnalis ? 'Data Fasilitas' : 'Kelola Fasilitas'}
              </button>
              {!isAnalis && (
                <button onClick={() => setActiveTab('import')} className="btn-quick-action">
                  <FileSpreadsheet size={15} /> Import CSV
                </button>
              )}
              <button onClick={() => setActiveTab('reports')} className="btn-quick-action">
                <FileText size={15} /> Laporan
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
