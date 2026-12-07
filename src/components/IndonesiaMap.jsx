// File: src/components/IndonesiaMap.jsx
// Fungsi: Peta persebaran spasial interaktif Leaflet untuk 34 provinsi dengan indikator lingkaran proporsional.
// Dipakai oleh: HomePage.jsx, DashboardPage.jsx.
import { useState, useMemo, useEffect } from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup, Tooltip, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { PROVINCES_GEO } from '../data/provinceGeo';
import { RELIGIONS } from '../data/religionConfig';
import { formatNumber, formatCompact, getMasterData, getPendudukData } from '../services/dataService';
import { useData } from '../context/DataContext';


// Concentrations per archipelago group
const REGION_CONCENTRATIONS = [
  { name: 'Pulau Jawa', pct: '58,4%', count: '242.580', color: '#2563eb', wilayah: 'Jawa', center: [-7.5, 110.0], zoom: 6 },
  { name: 'Sumatera', pct: '21,2%', count: '88.060', color: '#059669', wilayah: 'Sumatera', center: [0.5, 101.5], zoom: 6 },
  { name: 'Sulawesi & Maluku', pct: '9,8%', count: '40.700', color: '#f59e0b', wilayah: 'Sulawesi & Maluku', center: [-2.5, 124.0], zoom: 6 },
  { name: 'Bali, NTB & NTT', pct: '5,7%', count: '23.700', color: '#7c3aed', wilayah: 'Bali, NTB & NTT', center: [-8.6, 119.5], zoom: 7 },
  { name: 'Kalimantan & Papua', pct: '4,9%', count: '20.339', color: '#dc2626', wilayah: 'Kalimantan & Papua', center: [-1.5, 126.0], zoom: 5 }
];

// Pengontrol transisi kamera peta Leaflet untuk terbang (flyTo) secara halus saat wilayah kepulauan berubah.
// Input props: center ([lat, lon]), zoom (angka tingkat perbesaran). Output: null.
function MapFlyController({ center, zoom }) {
  const map = useMap();

  useEffect(() => {
    // Invalidate map size on initial mount and when layout stabilizes to guarantee tiles render
    map.invalidateSize();
    const t1 = setTimeout(() => map.invalidateSize(), 150);
    const t2 = setTimeout(() => map.invalidateSize(), 500);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [map]);

  useEffect(() => {
    if (center && zoom) {
      map.flyTo(center, zoom, { duration: 1.2 });
    }
  }, [center, zoom, map]);

  return null;
}

// Komponen peta interaktif Indonesia dengan layer CircleMarker proporsional, popup informasi, dan kontrol metrik.
// Input props: selectedAgama, selectedProvince, onSelectProvince, metric, onMetricChange, year. Output: elemen peta Leaflet.
const IndonesiaMap = ({
  selectedAgama = 'all',
  selectedProvince = 'Semua',
  onSelectProvince = null,
  metric = null,
  onMetricChange = null,
  year = null
}) => {
  const [internalMetric, setInternalMetric] = useState('rumahIbadah'); // 'rumahIbadah' | 'penduduk'
  const activeMetric = metric !== null ? metric : internalMetric;
  const { dataVersion, latestYear } = useData();

  const activeYear = year !== null && year !== undefined ? Number(year) : latestYear;

  const [selectedWilayah, setSelectedWilayah] = useState('Semua');
  const [mapTarget, setMapTarget] = useState({ center: [-0.7893, 113.9213], zoom: 5 });

  // Sinkronisasi fokus peta saat filter provinsi dari halaman induk berubah
  useEffect(() => {
    if (!selectedProvince || selectedProvince === 'Semua') {
      setSelectedWilayah('Semua');
      setMapTarget({ center: [-0.7893, 113.9213], zoom: 5 });
      return;
    }
    const provGeo = PROVINCES_GEO.find((p) => p.name === selectedProvince);
    if (provGeo) {
      setSelectedWilayah(provGeo.wilayah);
      setMapTarget({ center: [provGeo.lat, provGeo.lon], zoom: 7 });
    }
  }, [selectedProvince]);

  const handleMetricToggle = (newMetric) => {
    setInternalMetric(newMetric);
    if (onMetricChange) {
      onMetricChange(newMetric);
    }
  };

  // Active religion name helper
  const religionName = useMemo(() => {
    if (selectedAgama === 'all') return 'Nasional';
    const r = RELIGIONS.find((rel) => rel.id === selectedAgama);
    return r ? r.name : selectedAgama;
  }, [selectedAgama]);

  // Calculate live province stats from unified master data and pendudukData
  const provinceStatsMap = useMemo(() => {
    const map = {};

    // Initialize map with all 34 provinces
    PROVINCES_GEO.forEach((prov) => {
      map[prov.name] = {
        totalRumahIbadah: 0,
        totalPemeluk: 0,
        agamaRumahIbadah: 0,
        agamaPemeluk: 0
      };
    });

    const masterData = getMasterData() || [];
    const pendudukData = getPendudukData() || [];

    // Populate total population from penduduk data (including Lainnya)
    pendudukData
      .filter((d) => d.tahun === activeYear)
      .forEach((d) => {
        if (map[d.provinsi]) {
          map[d.provinsi].totalPemeluk += Number(d.jumlah_penduduk !== undefined ? d.jumlah_penduduk : (d.jumlah || 0));
        }
      });

    // Populate rumah ibadah and religion-specific counts from unified data
    masterData
      .filter((d) => d.tahun === activeYear)
      .forEach((d) => {
        if (!map[d.provinsi]) {
          map[d.provinsi] = {
            totalRumahIbadah: 0,
            totalPemeluk: 0,
            agamaRumahIbadah: 0,
            agamaPemeluk: 0
          };
        }
        map[d.provinsi].totalRumahIbadah += d.rumahIbadah;

        if (selectedAgama === 'all') {
          map[d.provinsi].agamaRumahIbadah += d.rumahIbadah;
          map[d.provinsi].agamaPemeluk += d.pemeluk;
        } else if (d.agama === selectedAgama) {
          map[d.provinsi].agamaRumahIbadah += d.rumahIbadah;
          map[d.provinsi].agamaPemeluk += d.pemeluk;
        }
      });

    return map;
  }, [selectedAgama, activeYear, dataVersion]);

  const handleSelectWilayah = (w) => {
    setSelectedWilayah(w);
    if (w === 'Semua') {
      setMapTarget({ center: [-0.7893, 113.9213], zoom: 5 });
      if (onSelectProvince && selectedProvince && selectedProvince !== 'Semua') {
        onSelectProvince('Semua');
      }
    } else {
      const match = REGION_CONCENTRATIONS.find((r) => r.wilayah === w);
      if (match) {
        setMapTarget({ center: match.center, zoom: match.zoom });
      }
    }
  };

  // Calculate styling (radius, color, value) for each province marker
  const getMarkerStyle = (stats, isWilayahMatch) => {
    const isPenduduk = activeMetric === 'penduduk';
    const val = isPenduduk
      ? (selectedAgama === 'all' ? stats.totalPemeluk : stats.agamaPemeluk)
      : (selectedAgama === 'all' ? stats.totalRumahIbadah : stats.agamaRumahIbadah);

    if (!isWilayahMatch) {
      return {
        radius: 6,
        fillColor: '#94a3b8',
        fillOpacity: 0.35,
        color: '#ffffff',
        weight: 1.5,
        val
      };
    }

    if (isPenduduk) {
      // Emerald / Forest green palette for Population
      let radius = 7;
      let fillColor = '#34d399';

      if (val >= 35_000_000) {
        radius = 16.5;
        fillColor = '#064e3b'; // Deep emerald (Jawa Barat, Jawa Timur, Jawa Tengah)
      } else if (val >= 10_000_000) {
        radius = 13.5;
        fillColor = '#059669'; // Rich emerald (Sumut, Banten, DKI Jakarta, dll)
      } else if (val >= 5_000_000) {
        radius = 11;
        fillColor = '#10b981'; // Vivid emerald
      } else if (val >= 2_000_000) {
        radius = 8.5;
        fillColor = '#34d399'; // Medium mint
      } else {
        radius = 7;
        fillColor = '#6ee7b7'; // Light mint
      }

      return {
        radius,
        fillColor,
        fillOpacity: 0.92,
        color: '#ffffff',
        weight: 2.2,
        val
      };
    } else {
      // Royal Blue palette for Rumah Ibadah
      let radius = 7;
      let fillColor = '#60a5fa';

      if (val >= 40_000) {
        radius = 16.5;
        fillColor = '#1d4ed8'; // Deep blue (Jabar, Jatim, Jateng)
      } else if (val >= 15_000) {
        radius = 13.5;
        fillColor = '#2563eb'; // Royal blue (Sumut, Sulsel)
      } else if (val >= 5_000) {
        radius = 11;
        fillColor = '#3b82f6'; // Bright blue
      } else if (val >= 2_000) {
        radius = 8.5;
        fillColor = '#60a5fa'; // Soft blue
      } else {
        radius = 7;
        fillColor = '#93c5fd'; // Light blue
      }

      return {
        radius,
        fillColor,
        fillOpacity: 0.92,
        color: '#ffffff',
        weight: 2.2,
        val
      };
    }
  };

  return (
    <div className="card-kemenag" style={{ padding: '24px', marginBottom: '28px' }}>
      {/* Card Header with Title and Controls */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', marginBottom: '18px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '50%',
                background: activeMetric === 'penduduk' ? '#059669' : '#2563eb',
                display: 'inline-block',
                transition: 'background 200ms ease'
              }}
            />
            <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
              {activeMetric === 'penduduk'
                ? 'Peta Geografis Persebaran Penduduk Indonesia'
                : 'Peta Geografis Persebaran Rumah Ibadah Indonesia'}
            </h3>
          </div>
          <p style={{ margin: '4px 0 0 18px', fontSize: '0.8rem', color: '#64748b' }}>
            {activeMetric === 'penduduk'
              ? (selectedAgama === 'all'
                ? `Visualisasi persebaran jumlah penduduk 34 provinsi di Indonesia (Tahun ${activeYear})`
                : `Visualisasi persebaran penduduk pemeluk ${religionName} di 34 provinsi (Tahun ${activeYear})`)
              : (selectedAgama === 'all'
                ? `Visualisasi fasilitas fisik rumah ibadah resmi di 34 provinsi (Tahun ${activeYear})`
                : `Visualisasi sebaran rumah ibadah ${religionName} di 34 provinsi (Tahun ${activeYear})`)}
          </p>
        </div>

        {/* Right Controls: Metric Toggle Pill & Region Filter Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {/* Metric Toggle Pill */}
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              background: '#f1f5f9',
              borderRadius: '8px',
              padding: '3px',
              border: '1px solid #cbd5e1'
            }}
          >
            <button
              type="button"
              onClick={() => handleMetricToggle('rumahIbadah')}
              style={{
                padding: '6px 14px',
                borderRadius: '6px',
                fontSize: '0.8rem',
                fontWeight: 700,
                border: 'none',
                cursor: 'pointer',
                background: activeMetric === 'rumahIbadah' ? '#073b2a' : 'transparent',
                color: activeMetric === 'rumahIbadah' ? '#ffffff' : '#334155',
                boxShadow: activeMetric === 'rumahIbadah' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                transition: 'all 150ms ease'
              }}
            >
              Rumah Ibadah
            </button>
            <button
              type="button"
              onClick={() => handleMetricToggle('penduduk')}
              style={{
                padding: '6px 14px',
                borderRadius: '6px',
                fontSize: '0.8rem',
                fontWeight: 700,
                border: 'none',
                cursor: 'pointer',
                background: activeMetric === 'penduduk' ? '#073b2a' : 'transparent',
                color: activeMetric === 'penduduk' ? '#ffffff' : '#334155',
                boxShadow: activeMetric === 'penduduk' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                transition: 'all 150ms ease'
              }}
            >
              Penduduk
            </button>
          </div>

          {/* Region Filter Buttons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
            {['Semua', 'Jawa', 'Sumatera', 'Sulawesi & Maluku', 'Bali, NTB & NTT', 'Kalimantan & Papua'].map((w) => (
              <button
                key={w}
                onClick={() => handleSelectWilayah(w)}
                type="button"
                style={{
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  padding: '5px 11px',
                  borderRadius: '6px',
                  border: '1px solid',
                  cursor: 'pointer',
                  transition: 'all 150ms ease',
                  background: selectedWilayah === w ? '#073b2a' : '#ffffff',
                  color: selectedWilayah === w ? '#ffffff' : '#475569',
                  borderColor: selectedWilayah === w ? '#073b2a' : '#cbd5e1'
                }}
              >
                {w}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Map Container with Floating Info Box & Legend */}
      <div style={{ position: 'relative', width: '100%', height: '500px', borderRadius: '14px', overflow: 'hidden', border: '1.5px solid #cbd5e1', boxShadow: 'var(--shadow-sm)' }}>

        {/* Real OpenStreetMap with Leaflet */}
        <MapContainer
          center={[-0.7893, 113.9213]}
          zoom={5}
          scrollWheelZoom={true}
          style={{ width: '100%', height: '100%' }}
        >
          {/* Dynamic Fly Controller */}
          <MapFlyController center={mapTarget.center} zoom={mapTarget.zoom} />

          {/* Official OpenStreetMap Real Tile Layer (Free & Watermark-Free) */}
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            maxZoom={19}
          />

          {/* Province Distribution Markers */}
          {PROVINCES_GEO.map((prov) => {
            const hasProvinceFilter = selectedProvince && selectedProvince !== 'Semua';
            const isMatchWilayah = hasProvinceFilter
              ? prov.name === selectedProvince
              : (selectedWilayah === 'Semua' || selectedWilayah === prov.wilayah);
            const stats = provinceStatsMap[prov.name] || { totalRumahIbadah: 0, totalPemeluk: 0, agamaRumahIbadah: 0, agamaPemeluk: 0 };
            const style = getMarkerStyle(stats, isMatchWilayah);

            const displayPenduduk = selectedAgama === 'all' ? stats.totalPemeluk : stats.agamaPemeluk;
            const displayRumahIbadah = selectedAgama === 'all' ? stats.totalRumahIbadah : stats.agamaRumahIbadah;

            return (
              <CircleMarker
                key={`${prov.id}-${activeMetric}-${isMatchWilayah ? '1' : '0'}`}
                center={[prov.lat, prov.lon]}
                radius={style.radius}
                pathOptions={{
                  color: style.color,
                  fillColor: style.fillColor,
                  fillOpacity: style.fillOpacity,
                  weight: style.weight
                }}
                eventHandlers={{
                  click: () => {
                    if (onSelectProvince) {
                      onSelectProvince(prov.name);
                    }
                  }
                }}
              >
                {/* Hover Tooltip */}
                <Tooltip direction="top" offset={[0, -10]} opacity={1}>
                  <div style={{ padding: '2px 4px', minWidth: '160px' }}>
                    <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#0f172a', marginBottom: '4px' }}>
                      {prov.name}
                    </div>
                    {activeMetric === 'penduduk' ? (
                      <>
                        <div style={{ fontSize: '0.78rem', color: '#047857', fontWeight: 800 }}>
                          👥 {formatNumber(displayPenduduk)} Jiwa Penduduk
                        </div>
                        <div style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '2px' }}>
                          🏛️ {formatNumber(displayRumahIbadah)} Unit Rumah Ibadah
                        </div>
                      </>
                    ) : (
                      <>
                        <div style={{ fontSize: '0.78rem', color: '#2563eb', fontWeight: 800 }}>
                          🏛️ {formatNumber(displayRumahIbadah)} Unit Rumah Ibadah
                        </div>
                        <div style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '2px' }}>
                          👥 {formatNumber(displayPenduduk)} Jiwa Penduduk
                        </div>
                      </>
                    )}
                  </div>
                </Tooltip>

                {/* Click Popup Card */}
                <Popup>
                  <div style={{ minWidth: '220px', padding: '6px' }}>
                    <div style={{ borderBottom: '1px solid #e2e8f0', paddingBottom: '8px', marginBottom: '10px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                        <strong style={{ fontSize: '0.98rem', color: '#073b2a' }}>
                          {prov.name}
                        </strong>
                        <span style={{ fontSize: '0.7rem', background: '#f1f5f9', color: '#475569', padding: '2px 6px', borderRadius: '4px', fontWeight: 600 }}>
                          {prov.wilayah}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '2px' }}>
                        Ibu Kota: {prov.capital}
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.78rem', marginBottom: '12px' }}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '6px 8px',
                          borderRadius: '6px',
                          background: activeMetric === 'penduduk' ? '#ecfdf5' : '#f8fafc',
                          border: activeMetric === 'penduduk' ? '1px solid #a7f3d0' : '1px solid #e2e8f0'
                        }}
                      >
                        <span style={{ color: activeMetric === 'penduduk' ? '#065f46' : '#64748b', fontWeight: activeMetric === 'penduduk' ? 700 : 500 }}>
                          👥 Penduduk:
                        </span>
                        <strong style={{ color: activeMetric === 'penduduk' ? '#047857' : '#0f172a', fontSize: activeMetric === 'penduduk' ? '0.88rem' : '0.8rem' }}>
                          {formatNumber(displayPenduduk)} Jiwa
                        </strong>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '6px 8px',
                          borderRadius: '6px',
                          background: activeMetric === 'rumahIbadah' ? '#eff6ff' : '#f8fafc',
                          border: activeMetric === 'rumahIbadah' ? '1px solid #bfdbfe' : '1px solid #e2e8f0'
                        }}
                      >
                        <span style={{ color: activeMetric === 'rumahIbadah' ? '#1e40af' : '#64748b', fontWeight: activeMetric === 'rumahIbadah' ? 700 : 500 }}>
                          🏛️ Rumah Ibadah:
                        </span>
                        <strong style={{ color: activeMetric === 'rumahIbadah' ? '#1d4ed8' : '#0f172a', fontSize: activeMetric === 'rumahIbadah' ? '0.88rem' : '0.8rem' }}>
                          {formatNumber(displayRumahIbadah)} Unit
                        </strong>
                      </div>
                    </div>

                    <button
                      onClick={() => onSelectProvince && onSelectProvince(prov.name)}
                      type="button"
                      style={{
                        width: '100%',
                        padding: '7px 12px',
                        background: '#073b2a',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '6px',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        transition: 'background 150ms ease'
                      }}
                    >
                      Buka Rincian Provinsi &rarr;
                    </button>
                  </div>
                </Popup>
              </CircleMarker>
            );
          })}
        </MapContainer>


      </div>
    </div>
  );
};

export default IndonesiaMap;
