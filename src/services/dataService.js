// File: src/services/dataService.js
// Fungsi: Mengolah data mentah dari API backend menjadi angka siap tampil (total per agama, provinsi, tahun, rasio, tren, proyeksi regresi linear).
// Hubungan: Digunakan oleh DashboardPage.jsx, ReligionDetailPage.jsx, PredictionPage.jsx, dan DataContext.jsx.

import fallbackMasterData from '../data/unifiedReligionData.json';
import { RELIGIONS, WILAYAH_LIST, WILAYAH_MAP, YEARS } from '../data/religionConfig';
import fallbackPendudukData from '../data/penduduk.json';
import { PROVINCES_GEO } from '../data/provinceGeo';

export const PROVINCE_CODE_MAP = PROVINCES_GEO.reduce((acc, p) => {
  acc[p.name] = p.id;
  return acc;
}, {});

// In-memory module state loaded from API (with JSON fallback)
let masterData = fallbackMasterData;
let pendudukData = fallbackPendudukData;
let rumahIbadahData = [];
let isDataLoaded = false;

export const getMasterData = () => masterData;
export const getPendudukData = () => pendudukData;
export const getRumahIbadahData = () => rumahIbadahData;
export const getIsDataLoaded = () => isDataLoaded;

const religionToSlug = {
  'Islam': 'islam',
  'Kristen': 'kristen',
  'Kristen Katolik': 'katolik',
  'Katolik': 'katolik',
  'Hindu': 'hindu',
  'Buddha': 'buddha',
  'Konghucu': 'konghucu',
  'Lainnya': 'lainnya'
};

export const normalizeReligionSlug = (ag) => {
  if (!ag) return '';
  const clean = String(ag).trim();
  if (religionToSlug[clean]) return religionToSlug[clean];
  const lower = clean.toLowerCase();
  for (const [k, v] of Object.entries(religionToSlug)) {
    if (k.toLowerCase() === lower || v.toLowerCase() === lower) return v;
  }
  return '';
};

// Menggabungkan dan mensintesis baris data mentah rumah ibadah dan penduduk dari API ke dalam format data terpadu (unifiedReligionData)
// Input: rumahList (array data rumah ibadah), pendudukList (array data penduduk) | Output: Array objek teragregasi per tahun, provinsi, dan agama
export function buildUnifiedData(rumahList, pendudukList) {
  const pMap = new Map();
  const provWilayahMap = new Map();
  const rGroup = new Map();

  // 1. Process pendudukList
  for (const item of (pendudukList || [])) {
    const yr = Number(item.tahun);
    const prov = String(item.provinsi);
    const ag = String(item.agama);
    const slug = normalizeReligionSlug(ag);
    if (!slug) continue;

    const wilayah = item.gugus_wilayah || item.wilayah;
    if (wilayah && !provWilayahMap.has(prov)) {
      provWilayahMap.set(prov, wilayah);
    }

    const key = `${yr}_${prov}_${slug}`;
    pMap.set(key, (pMap.get(key) || 0) + Number(item.jumlah_penduduk !== undefined ? item.jumlah_penduduk : (item.jumlah || 0)));

    const rawKode = item.kode_wilayah || item.kode;
    const kodeWilayah = rawKode ? String(rawKode) : (PROVINCE_CODE_MAP[prov] || '');

    if (!rGroup.has(key)) {
      rGroup.set(key, {
        tahun: yr,
        provinsi: prov,
        kodeWilayah,
        wilayah: wilayah || '',
        agama: slug,
        pemeluk: 0,
        rumahIbadah: 0,
        tipologi: {}
      });
    }
  }

  // 2. Process rumahList
  for (const item of (rumahList || [])) {
    const yr = Number(item['Tahun'] || item.tahun);
    const prov = String(item['Provinsi'] || item.provinsi);
    const ag = String(item['Agama'] || item.agama);
    const jenis = String(item['Jenis Rumah Ibadah'] || item.jenis);
    const jlh = Number(item['Jumlah Rumah Ibadah'] !== undefined ? item['Jumlah Rumah Ibadah'] : (item.jumlah || 0));
    const wilayah = item.gugus_wilayah || item.wilayah;
    if (wilayah && !provWilayahMap.has(prov)) {
      provWilayahMap.set(prov, wilayah);
    }

    const slug = normalizeReligionSlug(ag);
    if (!slug) continue;

    const rawKode = item['Kode Wilayah'] || item.kode_wilayah || item.kode;
    const kodeWilayah = rawKode ? String(rawKode) : (PROVINCE_CODE_MAP[prov] || '');

    const key = `${yr}_${prov}_${slug}`;
    if (!rGroup.has(key)) {
      rGroup.set(key, {
        tahun: yr,
        provinsi: prov,
        kodeWilayah,
        wilayah: wilayah || '',
        agama: slug,
        pemeluk: 0,
        rumahIbadah: 0,
        tipologi: {}
      });
    }

    const entry = rGroup.get(key);
    entry.rumahIbadah += jlh;
    entry.tipologi[jenis] = (entry.tipologi[jenis] || 0) + jlh;
  }

  const result = [];
  for (const [key, entry] of rGroup.entries()) {
    entry.pemeluk = pMap.get(key) || 0;
    if (!entry.wilayah && provWilayahMap.has(entry.provinsi)) {
      entry.wilayah = provWilayahMap.get(entry.provinsi);
    }
    if (!entry.kodeWilayah) {
      entry.kodeWilayah = PROVINCE_CODE_MAP[entry.provinsi] || '';
    }
    result.push(entry);
  }
  return result;
}

// Mengambil data terbaru secara asinkron dari endpoint API backend dan memperbarui state cache dalam memori
// Output: Promise<{ masterData, pendudukData, rumahIbadahData }>
export const refreshData = async () => {
  try {
    const timestamp = Date.now();
    const [resRumah, resPenduduk] = await Promise.all([
      fetch(`/api/rumah-ibadah?_t=${timestamp}`, { cache: 'no-store' }),
      fetch(`/api/penduduk?_t=${timestamp}`, { cache: 'no-store' })
    ]);

    if (!resRumah.ok) {
      throw new Error(`Gagal mengambil data rumah ibadah (Status: ${resRumah.status})`);
    }
    if (!resPenduduk.ok) {
      throw new Error(`Gagal mengambil data penduduk (Status: ${resPenduduk.status})`);
    }

    const rawRumah = await resRumah.json();
    const rawPenduduk = await resPenduduk.json();

    rumahIbadahData = rawRumah;
    pendudukData = rawPenduduk;
    masterData = buildUnifiedData(rawRumah, rawPenduduk);
    isDataLoaded = true;

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('datarefreshed', { detail: { timestamp } }));
    }

    return { masterData, pendudukData, rumahIbadahData };
  } catch (err) {
    console.error('refreshData error:', err);
    throw err;
  }
};

// Menyiarkan notifikasi mutasi data antar-tab peramban melalui BroadcastChannel dan event localStorage
// Input: version (number|null, versi data baru yang dipicu oleh mutasi admin)
export const notifyDataMutation = (version = null) => {
  if (typeof window === 'undefined') return;
  try {
    if ('BroadcastChannel' in window) {
      const syncChan = new BroadcastChannel('kemenag_sync');
      syncChan.postMessage({ type: 'MUTATION', version, timestamp: Date.now() });
      syncChan.close();
    }
    localStorage.setItem('kemenag_sync_time', String(Date.now()));
  } catch (e) {
    // Ignore storage errors
  }
};

// Menginisialisasi pemuatan data awal aplikasi saat pertama kali dibuka serta memverifikasi kalkulasi proyeksi
// Output: Promise<{ masterData, pendudukData, rumahIbadahData }>
export const initData = async () => {
  try {
    const result = await refreshData();

    // Tahap 1 Verifikasi: Tampilkan hasil proyeksi di konsol
    try {
      verifyIslamForecast();
    } catch (e) {
      console.warn('verifyIslamForecast error:', e);
    }

    return result;
  } catch (err) {
    console.error('initData error:', err);
    throw err;
  }
};


// Memformat angka menjadi format string numerik Indonesia dengan titik sebagai pemisah ribuan (contoh: 250676496 -> "250.676.496")
// Input: val (number) | Output: string angka terformat
export const formatNumber = (val) => {
  if (val === null || val === undefined || isNaN(val)) return '0';
  return Math.round(val).toLocaleString('id-ID');
};

// Memformat angka besar menjadi format ringkas bersufiks (contoh: 250676496 -> "250,7 Juta", 78306 -> "78,3 Ribu")
// Input: val (number) | Output: string singkatan angka
export const formatCompact = (val) => {
  if (val === null || val === undefined || isNaN(val)) return '0';
  const num = Number(val);
  if (num >= 1_000_000_000) {
    return (num / 1_000_000_000).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 2 }) + ' Miliar';
  }
  if (num >= 1_000_000) {
    return (num / 1_000_000).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 2 }) + ' Juta';
  }
  if (num >= 10_000) {
    return (num / 1_000).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' Ribu';
  }
  return formatNumber(num);
};

// Memformat persentase pertumbuhan dengan tanda positif/negatif dan koma desimal Indonesia (contoh: 1.82 -> "+1,82%")
// Input: val (number), withSign (boolean opsional) | Output: string persentase
export const formatPercent = (val, withSign = true) => {
  if (val === null || val === undefined || isNaN(val)) return '0,0%';
  const num = Number(val);
  const sign = withSign && num > 0 ? '+' : '';
  return `${sign}${num.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 2 })}%`;
};

// Mengambil seluruh daftar tahun yang tersedia secara dinamis dari data yang dimuat (diurutkan menurun dari terbaru)
// Output: Array angka tahun (contoh: [2026, 2025, 2024, 2023, 2022, 2021])
export const getAvailableYears = () => {
  const yearsSet = new Set();
  (masterData || []).forEach((d) => {
    if (d.tahun) yearsSet.add(Number(d.tahun));
  });
  (pendudukData || []).forEach((d) => {
    if (d.tahun) yearsSet.add(Number(d.tahun));
  });
  if (yearsSet.size === 0) return [2025, 2024, 2023, 2022, 2021];
  return Array.from(yearsSet).sort((a, b) => b - a);
};

// Mengambil tahun rekaman paling mutakhir dari data secara dinamis
// Output: number tahun terbaru (contoh: 2026 atau 2025)
export const getLatestYear = () => {
  const years = getAvailableYears();
  return years[0] || 2025;
};

// Mengambil seluruh daftar nama provinsi yang tercatat dalam data secara alfabetis
// Output: Array string nama provinsi
export const getProvincesList = () => {
  const provSet = new Set((masterData || []).map((d) => d.provinsi));
  return Array.from(provSet).filter(Boolean).sort();
};

// Menghitung rekapitulasi ringkasan angka nasional atau provinsi terpilih untuk tahun tertentu (total pemeluk, rumah ibadah, breakdown 6 agama, dan pertumbuhan YoY)
// Input: year (number opsional, default: tahun terbaru), provinsi (string opsional, default: 'Semua') | Output: Objek ringkasan agregat
export const getNationalSummary = (year = null, provinsi = 'Semua') => {
  const targetYear = year !== null && year !== undefined ? Number(year) : getLatestYear();
  const isAllLocation = !provinsi || provinsi === 'Semua' || provinsi === 'Semua Provinsi' || provinsi === 'Semua Provinsi (Nasional)';
  const isWilayahGroup = !isAllLocation && WILAYAH_LIST.includes(provinsi);
  const matchLocation = (d) => {
    if (isAllLocation) return true;
    if (isWilayahGroup) {
      return d.wilayah === provinsi || WILAYAH_MAP[d.provinsi] === provinsi;
    }
    return d.provinsi === provinsi || (d.kodeWilayah && String(d.kodeWilayah) === String(provinsi)) || (d.kode_wilayah && String(d.kode_wilayah) === String(provinsi));
  };

  const currentRecords = masterData.filter((d) => d.tahun === targetYear && matchLocation(d));
  const prevYearRecords = masterData.filter((d) => d.tahun === targetYear - 1 && matchLocation(d));
  const baseRecords2021 = masterData.filter((d) => d.tahun === 2021 && matchLocation(d));

  // Total population for national/province includes all religions (including Lainnya) from pendudukData
  const currentPenduduk = pendudukData.filter((d) => d.tahun === targetYear && matchLocation(d));
  const prevPenduduk = pendudukData.filter((d) => d.tahun === targetYear - 1 && matchLocation(d));
  const basePenduduk2021 = pendudukData.filter((d) => d.tahun === 2021 && matchLocation(d));

  const totalPemeluk = Math.max(
    currentPenduduk.reduce((acc, curr) => acc + Number(curr.jumlah_penduduk !== undefined ? curr.jumlah_penduduk : (curr.jumlah || 0)), 0),
    currentRecords.reduce((acc, curr) => acc + (curr.pemeluk || 0), 0)
  );

  const prevPemeluk = Math.max(
    prevPenduduk.reduce((acc, curr) => acc + Number(curr.jumlah_penduduk !== undefined ? curr.jumlah_penduduk : (curr.jumlah || 0)), 0),
    prevYearRecords.reduce((acc, curr) => acc + (curr.pemeluk || 0), 0)
  );

  const basePemeluk2021 = Math.max(
    basePenduduk2021.reduce((acc, curr) => acc + Number(curr.jumlah_penduduk !== undefined ? curr.jumlah_penduduk : (curr.jumlah || 0)), 0),
    baseRecords2021.reduce((acc, curr) => acc + (curr.pemeluk || 0), 0)
  );

  let totalRumahIbadah = 0;
  const byAgama = {};

  RELIGIONS.forEach((rel) => {
    byAgama[rel.id] = {
      id: rel.id,
      name: rel.name,
      rumahIbadahName: rel.rumahIbadahName,
      color: rel.color,
      pemeluk: 0,
      rumahIbadah: 0,
      tipologi: {}
    };
  });

  currentRecords.forEach((r) => {
    totalRumahIbadah += r.rumahIbadah;

    if (byAgama[r.agama]) {
      byAgama[r.agama].pemeluk += r.pemeluk;
      byAgama[r.agama].rumahIbadah += r.rumahIbadah;
      Object.entries(r.tipologi || {}).forEach(([k, v]) => {
        byAgama[r.agama].tipologi[k] = (byAgama[r.agama].tipologi[k] || 0) + v;
      });
    }
  });

  // Previous year totals for YoY
  const prevRumahIbadah = prevYearRecords.reduce((acc, curr) => acc + curr.rumahIbadah, 0);

  // 2021 totals for 5Y growth
  const baseRumahIbadah2021 = baseRecords2021.reduce((acc, curr) => acc + curr.rumahIbadah, 0);

  const yoyPemelukGrowth = prevPemeluk ? ((totalPemeluk - prevPemeluk) / prevPemeluk) * 100 : 0;
  const yoyRumahIbadahGrowth = prevRumahIbadah ? ((totalRumahIbadah - prevRumahIbadah) / prevRumahIbadah) * 100 : 0;

  const fiveYearPemelukGrowth = basePemeluk2021 ? ((totalPemeluk - basePemeluk2021) / basePemeluk2021) * 100 : 0;
  const fiveYearRumahIbadahGrowth = baseRumahIbadah2021 ? ((totalRumahIbadah - baseRumahIbadah2021) / baseRumahIbadah2021) * 100 : 0;

  return {
    year: targetYear,
    totalPemeluk,
    totalRumahIbadah,
    totalAgama: RELIGIONS.length,
    totalProvinsi: getProvincesList().length || 34,
    byAgama,
    yoyPemelukGrowth,
    yoyRumahIbadahGrowth,
    fiveYearPemelukGrowth,
    fiveYearRumahIbadahGrowth
  };
};

// Menghitung jumlah provinsi unik yang telah terdata pada suatu tahun (mengevaluasi data rumah ibadah dan penduduk)
// Input: year (number) | Output: number (jumlah provinsi, maksimal 34)
export const getYearProvinceCount = (year) => {
  const y = Number(year);
  const provSet = new Set();
  (masterData || []).forEach((d) => {
    if (d.tahun === y && d.provinsi) provSet.add(d.provinsi);
  });
  (pendudukData || []).forEach((d) => {
    if (d.tahun === y && d.provinsi) provSet.add(d.provinsi);
  });
  return provSet.size;
};

// Menentukan apakah suatu tahun berstatus data parsial (belum lengkap 34 provinsi)
// Input: year (number) | Output: boolean (true jika jumlah provinsi < 34)
export const isYearPartial = (year) => {
  return getYearProvinceCount(year) < 34;
};

// Mengambil tahun lengkap terakhir yang mencakup seluruh 34 provinsi (misal: 2025; otomatis beralih ke 2026 jika sudah lengkap)
// Output: number tahun lengkap terakhir
export const getLatestCompleteYear = () => {
  const years = getAvailableYears(); // sorted descending
  const completeYear = years.find((y) => !isYearPartial(y));
  return completeYear || 2025;
};

// Mengambil tahun tampilan default untuk antarmuka publik (mengutamakan tahun data lengkap terakhir)
// Output: number tahun default
export const getDefaultYear = () => {
  return getLatestCompleteYear();
};

// Mengambil ringkasan detail fasilitas dan pemeluk untuk agama tertentu, tahun tertentu, dan filter provinsi opsional
// Input: agamaId (string), year (number opsional), provinsi (string opsional) | Output: Objek statistik agama lengkap
export const getReligionSummary = (agamaId, year = null, provinsi = 'Semua') => {
  const targetYear = year !== null && year !== undefined ? Number(year) : getLatestYear();
  const isAllLocation = !provinsi || provinsi === 'Semua' || provinsi === 'Semua Provinsi' || provinsi === 'Semua Provinsi (Nasional)';
  const isWilayahGroup = !isAllLocation && WILAYAH_LIST.includes(provinsi);
  const matchLocation = (d) => {
    if (isAllLocation) return true;
    if (isWilayahGroup) {
      return d.wilayah === provinsi || WILAYAH_MAP[d.provinsi] === provinsi;
    }
    return d.provinsi === provinsi || (d.kodeWilayah && String(d.kodeWilayah) === String(provinsi)) || (d.kode_wilayah && String(d.kode_wilayah) === String(provinsi));
  };

  const filterFn = (d, yr) => {
    const matchYear = d.tahun === yr;
    const matchAgama = d.agama === agamaId;
    return matchYear && matchAgama && matchLocation(d);
  };

  const currentRecords = masterData.filter((d) => filterFn(d, targetYear));
  const prevRecords = masterData.filter((d) => filterFn(d, targetYear - 1));
  const baseRecords2021 = masterData.filter((d) => filterFn(d, 2021));

  let pemeluk = 0;
  let rumahIbadah = 0;
  const tipologi = {};

  currentRecords.forEach((r) => {
    pemeluk += r.pemeluk;
    rumahIbadah += r.rumahIbadah;
    Object.entries(r.tipologi || {}).forEach(([k, v]) => {
      tipologi[k] = (tipologi[k] || 0) + v;
    });
  });

  if (pemeluk === 0 && pendudukData && pendudukData.length > 0) {
    const currentMatches = pendudukData.filter((d) => {
      return d.tahun === targetYear &&
        normalizeReligionSlug(d.agama) === agamaId &&
        matchLocation(d);
    });
    pemeluk = currentMatches.reduce((acc, d) => acc + Number(d.jumlah_penduduk !== undefined ? d.jumlah_penduduk : (d.jumlah || 0)), 0);
  }

  // Calculate "Lainnya" tipologi if sum of tipologi < total rumahIbadah (as per PRD Section 8)
  const sumTipologi = Object.values(tipologi).reduce((a, b) => a + b, 0);
  if (rumahIbadah > sumTipologi) {
    tipologi['Lainnya'] = rumahIbadah - sumTipologi;
  }

  // YoY growth
  let prevPemeluk = prevRecords.reduce((acc, r) => acc + r.pemeluk, 0);
  if (prevPemeluk === 0 && pendudukData && pendudukData.length > 0) {
    const prevMatches = pendudukData.filter((d) => {
      return d.tahun === (targetYear - 1) &&
        normalizeReligionSlug(d.agama) === agamaId &&
        matchLocation(d);
    });
    prevPemeluk = prevMatches.reduce((acc, d) => acc + Number(d.jumlah_penduduk !== undefined ? d.jumlah_penduduk : (d.jumlah || 0)), 0);
  }

  const prevRumahIbadah = prevRecords.reduce((acc, r) => acc + r.rumahIbadah, 0);
  const yoyPemeluk = prevPemeluk ? ((pemeluk - prevPemeluk) / prevPemeluk) * 100 : 0;
  const yoyRumahIbadah = prevRumahIbadah ? ((rumahIbadah - prevRumahIbadah) / prevRumahIbadah) * 100 : 0;

  // 5 Year growth
  let basePemeluk2021 = baseRecords2021.reduce((acc, r) => acc + r.pemeluk, 0);
  if (basePemeluk2021 === 0 && pendudukData && pendudukData.length > 0) {
    const baseMatches = pendudukData.filter((d) => {
      return d.tahun === 2021 &&
        normalizeReligionSlug(d.agama) === agamaId &&
        matchLocation(d);
    });
    basePemeluk2021 = baseMatches.reduce((acc, d) => acc + Number(d.jumlah_penduduk !== undefined ? d.jumlah_penduduk : (d.jumlah || 0)), 0);
  }

  const baseRumahIbadah2021 = baseRecords2021.reduce((acc, r) => acc + r.rumahIbadah, 0);
  const fiveYearPemeluk = basePemeluk2021 ? ((pemeluk - basePemeluk2021) / basePemeluk2021) * 100 : 0;
  const fiveYearRumahIbadah = baseRumahIbadah2021 ? ((rumahIbadah - baseRumahIbadah2021) / baseRumahIbadah2021) * 100 : 0;

  const config = RELIGIONS.find((r) => r.id === agamaId) || RELIGIONS[0];

  return {
    agamaId,
    config,
    year: targetYear,
    provinsi,
    pemeluk,
    rumahIbadah,
    tipologi,
    yoyPemeluk,
    yoyRumahIbadah,
    fiveYearPemeluk,
    fiveYearRumahIbadah
  };
};

// Mengambil deret tren tahunan untuk satu agama tertentu atau agregat nasional di seluruh tahun yang tersedia
// Input: agamaId (string, default: 'all'), provinsi (string, default: 'Semua') | Output: Array tren tahunan ({ tahun, pemeluk, rumahIbadah, ... })
export const getYearlyTrend = (agamaId = 'all', provinsi = 'Semua') => {
  const isWilayahGroup = WILAYAH_LIST.includes(provinsi);
  const matchLocation = (d) => {
    if (!provinsi || provinsi === 'Semua') return true;
    if (isWilayahGroup) {
      return d.wilayah === provinsi || WILAYAH_MAP[d.provinsi] === provinsi;
    }
    return d.provinsi === provinsi;
  };

  const trendYears = getAvailableYears().sort((a, b) => a - b);

  return trendYears.map((yr) => {
    let pemeluk = 0;
    let rumahIbadah = 0;
    const tipologi = {};

    if (agamaId === 'all') {
      // Total national population includes all religions (including Lainnya) from pendudukData
      const pMatches = pendudukData.filter((d) => {
        const matchYear = d.tahun === yr;
        return matchYear && matchLocation(d);
      });
      pemeluk = pMatches.reduce((acc, d) => acc + (d.jumlah_penduduk || 0), 0);

      // Rumah ibadah from masterData
      const rMatches = masterData.filter((d) => {
        const matchYear = d.tahun === yr;
        return matchYear && matchLocation(d);
      });
      rumahIbadah = rMatches.reduce((acc, d) => acc + d.rumahIbadah, 0);

      rMatches.forEach((d) => {
        Object.entries(d.tipologi || {}).forEach(([k, v]) => {
          tipologi[k] = (tipologi[k] || 0) + v;
        });
      });
    } else if (agamaId === 'lainnya') {
      const pMatches = pendudukData.filter((d) => {
        const matchYear = d.tahun === yr;
        const matchAgama = d.agama === 'Lainnya';
        return matchYear && matchAgama && matchLocation(d);
      });
      pemeluk = pMatches.reduce((acc, d) => acc + (d.jumlah_penduduk || 0), 0);
      rumahIbadah = 0;
    } else {
      const matches = masterData.filter((d) => {
        const matchYear = d.tahun === yr;
        const matchAgama = d.agama === agamaId;
        return matchYear && matchAgama && matchLocation(d);
      });
      pemeluk = matches.reduce((acc, d) => acc + d.pemeluk, 0);
      rumahIbadah = matches.reduce((acc, d) => acc + d.rumahIbadah, 0);

      if (pemeluk === 0 && pendudukData && pendudukData.length > 0) {
        const pMatches = pendudukData.filter((d) => {
          const matchYear = d.tahun === yr;
          const matchAgama = religionToSlug[d.agama] === agamaId;
          return matchYear && matchAgama && matchLocation(d);
        });
        pemeluk = pMatches.reduce((acc, d) => acc + (d.jumlah_penduduk || 0), 0);
      }

      matches.forEach((d) => {
        Object.entries(d.tipologi || {}).forEach(([k, v]) => {
          tipologi[k] = (tipologi[k] || 0) + v;
        });
      });
    }

    const provCount = getYearProvinceCount(yr);
    return {
      tahun: yr,
      pemeluk,
      rumahIbadah,
      tipologi,
      provinceCount: provCount,
      isPartial: provCount < 34
    };
  }).map((curr, idx, arr) => {
    const prev = idx > 0 ? arr[idx - 1] : null;
    const yoyGrowthPemeluk = prev && prev.pemeluk ? ((curr.pemeluk - prev.pemeluk) / prev.pemeluk) * 100 : 0;
    const yoyGrowthRumahIbadah = prev && prev.rumahIbadah ? ((curr.rumahIbadah - prev.rumahIbadah) / prev.rumahIbadah) * 100 : 0;

    return {
      ...curr,
      yoyGrowthPemeluk,
      yoyGrowthRumahIbadah
    };
  });
};

// Mengambil deret komparasi multi-agama lintas tahun untuk keperluan grafik garis perbandingan
// Input: provinsi (string, default: 'Semua') | Output: Array data komparasi per tahun
export const getMultiReligionTrends = (provinsi = 'Semua') => {
  const trendYears = getAvailableYears().sort((a, b) => a - b);
  return trendYears.map((yr) => {
    const row = { tahun: yr };
    RELIGIONS.forEach((rel) => {
      const records = masterData.filter(
        (d) => d.tahun === yr && d.agama === rel.id && (provinsi === 'Semua' ? true : d.provinsi === provinsi)
      );
      const p = records.reduce((acc, d) => acc + d.pemeluk, 0);
      const r = records.reduce((acc, d) => acc + d.rumahIbadah, 0);
      row[`${rel.id}_pemeluk`] = p;
      row[`${rel.id}_rumahIbadah`] = r;
    });
    return row;
  });
};

// Menghitung konsentrasi persebaran fasilitas dan pemeluk ke dalam 5 gugus pulau utama Nusantara
// Input: agamaId (string, default: 'all'), year (number opsional) | Output: Objek agregat per wilayah
export const getRegionalBreakdown = (agamaId = 'all', year = null) => {
  const targetYear = year !== null && year !== undefined ? Number(year) : getLatestYear();
  const records = masterData.filter(
    (d) => d.tahun === targetYear && (agamaId === 'all' ? true : d.agama === agamaId)
  );

  const totalRI = records.reduce((acc, d) => acc + d.rumahIbadah, 0);
  const totalP = records.reduce((acc, d) => acc + d.pemeluk, 0);

  const regionData = WILAYAH_LIST.map((w) => {
    const groupRecords = records.filter((d) => d.wilayah === w);
    const rCount = groupRecords.reduce((acc, d) => acc + d.rumahIbadah, 0);
    const pCount = groupRecords.reduce((acc, d) => acc + d.pemeluk, 0);
    const provs = Array.from(new Set(groupRecords.map((d) => d.provinsi))).sort();

    return {
      wilayah: w,
      rumahIbadah: rCount,
      pemeluk: pCount,
      percentage: totalRI ? ((rCount / totalRI) * 100) : 0,
      pemelukPercentage: totalP ? ((pCount / totalP) * 100) : 0,
      provinceCount: provs.length,
      provinces: provs
    };
  });

  return {
    year: targetYear,
    totalRumahIbadah: totalRI,
    totalPemeluk: totalP,
    regions: regionData
  };
};

// Menghasilkan daftar peringkat provinsi untuk tabel data dengan dukungan pencarian, filter gugus wilayah, dan pengurutan kolom
// Input: year, search, filterWilayah, sortByAgama, metric | Output: Array data provinsi terurut
export const getProvincesRanking = (
  year = null,
  search = '',
  filterWilayah = 'Semua',
  sortByAgama = 'all',
  metric = 'rumahIbadah'
) => {
  const targetYear = year !== null && year !== undefined ? Number(year) : getLatestYear();
  const provMap = {};

  // Initialize with all 34 provinces so table structure remains stable across any year
  PROVINCES_GEO.forEach((p) => {
    provMap[p.name] = {
      provinsi: p.name,
      kodeWilayah: p.id,
      wilayah: p.wilayah,
      islam: 0,
      kristen: 0,
      katolik: 0,
      hindu: 0,
      buddha: 0,
      konghucu: 0,
      islam_pemeluk: 0,
      kristen_pemeluk: 0,
      katolik_pemeluk: 0,
      hindu_pemeluk: 0,
      buddha_pemeluk: 0,
      konghucu_pemeluk: 0,
      totalRumahIbadah: 0,
      totalPemeluk: 0
    };
  });

  masterData
    .filter((d) => d.tahun === targetYear)
    .forEach((d) => {
      if (!provMap[d.provinsi]) {
        provMap[d.provinsi] = {
          provinsi: d.provinsi,
          kodeWilayah: d.kodeWilayah || PROVINCE_CODE_MAP[d.provinsi] || '',
          wilayah: d.wilayah || WILAYAH_MAP[d.provinsi] || '',
          islam: 0,
          kristen: 0,
          katolik: 0,
          hindu: 0,
          buddha: 0,
          konghucu: 0,
          islam_pemeluk: 0,
          kristen_pemeluk: 0,
          katolik_pemeluk: 0,
          hindu_pemeluk: 0,
          buddha_pemeluk: 0,
          konghucu_pemeluk: 0,
          totalRumahIbadah: 0,
          totalPemeluk: 0
        };
      }
      provMap[d.provinsi][d.agama] = (provMap[d.provinsi][d.agama] || 0) + (d.rumahIbadah || 0);
      if (provMap[d.provinsi][`${d.agama}_pemeluk`] !== undefined) {
        provMap[d.provinsi][`${d.agama}_pemeluk`] += (d.pemeluk || 0);
      }
      provMap[d.provinsi].totalRumahIbadah += (d.rumahIbadah || 0);
      provMap[d.provinsi].totalPemeluk += (d.pemeluk || 0);
    });

  let list = Object.values(provMap);

  if (filterWilayah && filterWilayah !== 'Semua' && filterWilayah !== 'Semua Provinsi' && filterWilayah !== 'Semua Provinsi (Nasional)') {
    list = list.filter((p) => p.provinsi === filterWilayah || p.wilayah === filterWilayah);
  }

  if (search) {
    const q = search.toLowerCase();
    list = list.filter(
      (p) =>
        p.provinsi.toLowerCase().includes(q) ||
        p.wilayah.toLowerCase().includes(q) ||
        String(p.kodeWilayah || '').toLowerCase().includes(q)
    );
  }

  if (sortByAgama && sortByAgama !== 'all') {
    const key = metric === 'pemeluk' ? `${sortByAgama}_pemeluk` : sortByAgama;
    return list.sort((a, b) => {
      const valA = a[key] || 0;
      const valB = b[key] || 0;
      if (valB !== valA) return valB - valA;
      return (b.totalRumahIbadah - a.totalRumahIbadah) || (b.totalPemeluk - a.totalPemeluk);
    });
  }

  return list.sort((a, b) => {
    if (metric === 'pemeluk') {
      return (b.totalPemeluk - a.totalPemeluk) || (b.totalRumahIbadah - a.totalRumahIbadah);
    }
    return (b.totalRumahIbadah - a.totalRumahIbadah) || (b.totalPemeluk - a.totalPemeluk);
  });
};

// Menghitung perbandingan jumlah pemeluk, jumlah rumah ibadah, rasio pemeluk per rumah ibadah (identik dengan Laporan admin), dan rumah ibadah per 10.000 pemeluk per provinsi
// Input: tahun (number opsional), agama (string opsional, default 'all') | Output: Objek berisi daftar per provinsi, agregat nasional, dan batas rasio tertinggi/terendah
export const getPerbandinganProvinsi = (tahun = null, agama = 'all') => {
  const targetYear = tahun !== null && tahun !== undefined ? Number(tahun) : getLatestCompleteYear();
  const isAllAgama = !agama || agama === 'all' || agama === 'Semua';
  const agamaSlug = isAllAgama ? 'all' : normalizeReligionSlug(agama);
  const provinceCount = getYearProvinceCount(targetYear);
  const isPartial = isYearPartial(targetYear);

  // Fungsi bantu perhitungan rasio agar seragam untuk baris provinsi maupun total nasional
  const hitungRasio = (totalPemeluk, totalRumahIbadah) => {
    if (isPartial || totalPemeluk <= 0 || totalRumahIbadah <= 0) {
      return {
        pemelukPerRumah: null,
        pemelukPerRumahFormatted: '-',
        rumahPer10k: null,
        rumahPer10kFormatted: '-'
      };
    }

    // Rumus identik dengan kolom "Rasio (Jiwa / Unit)" pada Laporan admin (AdminReportsView.jsx)
    const rawRatio = Math.round(totalPemeluk / totalRumahIbadah);
    const pemelukPerRumah = rawRatio > 0 && Number.isFinite(rawRatio) ? rawRatio : null;
    const pemelukPerRumahFormatted = pemelukPerRumah !== null
      ? `${pemelukPerRumah.toLocaleString('id-ID')} : 1`
      : '-';

    const rawPer10k = Number(((totalRumahIbadah / totalPemeluk) * 10000).toFixed(1));
    const rumahPer10k = Number.isFinite(rawPer10k) ? rawPer10k : null;
    const rumahPer10kFormatted = rumahPer10k !== null
      ? rumahPer10k.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
      : '-';

    return {
      pemelukPerRumah,
      pemelukPerRumahFormatted,
      rumahPer10k,
      rumahPer10kFormatted
    };
  };

  const provMap = {};
  PROVINCES_GEO.forEach((p) => {
    provMap[p.name] = {
      kodeWilayah: p.id,
      provinsi: p.name,
      wilayah: p.wilayah,
      masterPemeluk: 0,
      pendudukPemeluk: 0,
      totalRumahIbadah: 0
    };
  });

  // Agregasi dari masterData (selalu mencakup 6 agama resmi dan data rumah ibadah)
  (masterData || [])
    .filter((d) => d.tahun === targetYear && (isAllAgama || d.agama === agamaSlug))
    .forEach((d) => {
      if (!provMap[d.provinsi]) {
        provMap[d.provinsi] = {
          kodeWilayah: d.kodeWilayah || PROVINCE_CODE_MAP[d.provinsi] || '',
          provinsi: d.provinsi,
          wilayah: d.wilayah || WILAYAH_MAP[d.provinsi] || '',
          masterPemeluk: 0,
          pendudukPemeluk: 0,
          totalRumahIbadah: 0
        };
      }
      provMap[d.provinsi].masterPemeluk += Number(d.pemeluk || 0);
      provMap[d.provinsi].totalRumahIbadah += Number(d.rumahIbadah || 0);
    });

  // Agregasi dari pendudukData agar total "Semua Agama" mencakup seluruh kategori penduduk (termasuk Lainnya), identik dengan Laporan admin
  (pendudukData || [])
    .filter((d) => {
      if (Number(d.tahun) !== targetYear) return false;
      if (isAllAgama) return true;
      return normalizeReligionSlug(d.agama) === agamaSlug;
    })
    .forEach((d) => {
      const prov = String(d.provinsi || '');
      if (!prov) return;
      if (!provMap[prov]) {
        const rawKode = d.kode_wilayah || d.kode;
        provMap[prov] = {
          kodeWilayah: rawKode ? String(rawKode) : (PROVINCE_CODE_MAP[prov] || ''),
          provinsi: prov,
          wilayah: d.gugus_wilayah || d.wilayah || WILAYAH_MAP[prov] || '',
          masterPemeluk: 0,
          pendudukPemeluk: 0,
          totalRumahIbadah: 0
        };
      }
      const jlh = Number(d.jumlah_penduduk !== undefined ? d.jumlah_penduduk : (d.jumlah || 0));
      provMap[prov].pendudukPemeluk += Number.isFinite(jlh) ? jlh : 0;
    });

  let nationalPemeluk = 0;
  let nationalRumahIbadah = 0;
  let maxPemeluk = 0;
  let maxRumahIbadah = 0;

  const byProvince = {};
  const items = Object.values(provMap).map((entry) => {
    const totalPemeluk = Math.max(entry.pendudukPemeluk, entry.masterPemeluk);
    const totalRumahIbadah = entry.totalRumahIbadah;
    const rasio = hitungRasio(totalPemeluk, totalRumahIbadah);

    nationalPemeluk += totalPemeluk;
    nationalRumahIbadah += totalRumahIbadah;
    if (totalPemeluk > maxPemeluk) maxPemeluk = totalPemeluk;
    if (totalRumahIbadah > maxRumahIbadah) maxRumahIbadah = totalRumahIbadah;

    const item = {
      kodeWilayah: entry.kodeWilayah,
      provinsi: entry.provinsi,
      wilayah: entry.wilayah,
      totalPemeluk,
      totalRumahIbadah,
      ...rasio
    };
    byProvince[entry.provinsi] = item;
    return item;
  });

  // Menentukan rasio pemeluk per rumah ibadah tertinggi & terendah untuk penyorotan halus di tabel
  const validRatios = items
    .map((item) => item.pemelukPerRumah)
    .filter((v) => v !== null && Number.isFinite(v));

  const maxRatio = !isPartial && validRatios.length >= 2 ? Math.max(...validRatios) : null;
  const minRatio = !isPartial && validRatios.length >= 2 ? Math.min(...validRatios) : null;

  const nationalRatio = hitungRasio(nationalPemeluk, nationalRumahIbadah);

  return {
    year: targetYear,
    agama: agamaSlug,
    isPartial,
    provinceCount,
    maxPemeluk,
    maxRumahIbadah,
    maxRatio: maxRatio !== minRatio ? maxRatio : null,
    minRatio: maxRatio !== minRatio ? minRatio : null,
    items,
    byProvince,
    national: {
      totalPemeluk: nationalPemeluk,
      totalRumahIbadah: nationalRumahIbadah,
      ...nationalRatio
    }
  };
};

// Menghasilkan data distribusi diagram lingkaran (pie) rumah ibadah untuk keenam agama resmi
// Input: year (number opsional) | Output: Array objek segmen diagram ({ id, label, value, color })
export const getReligionPieDistribution = (year = null) => {
  const targetYear = year !== null && year !== undefined ? Number(year) : getLatestYear();
  const summary = getNationalSummary(targetYear);
  return RELIGIONS.map((rel) => {
    const rData = summary.byAgama[rel.id] || { rumahIbadah: 0 };
    return {
      id: rel.id,
      label: rel.name,
      value: rData.rumahIbadah,
      color: rel.color
    };
  });
};

// Mengekspor data tabel menjadi berkas CSV ber-BOM UTF-8 agar kompatibel dengan Microsoft Excel
// Input: filename (string), headers (array), rows (array) | Output: Mengunduh berkas secara otomatis di peramban
export const exportToCsv = (filename, headers, rows) => {
  const csvContent =
    '\uFEFF' +
    [
      headers.join(';'),
      ...rows.map((row) =>
        row
          .map((cell) => {
            const str = String(cell ?? '');
            if (str.includes(';') || str.includes('"') || str.includes('\n')) {
              return `"${str.replace(/"/g, '""')}"`;
            }
            return str;
          })
          .join(';')
      )
    ].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

// Menghitung proyeksi nilai masa depan menggunakan metode regresi linier sederhana (Ordinary Least Squares: y = m*x + c)
// Input: series (array titik data historis [{ tahun, nilai }]), tahunTarget (array tahun proyeksi) | Output: Array titik hasil prediksi
export const forecastLinear = (series, tahunTarget = [2026, 2027, 2028]) => {
  if (!series || !Array.isArray(series) || series.length === 0) return [];
  const targets = Array.isArray(tahunTarget) ? tahunTarget : [tahunTarget];

  // Clean, filter, and sort series by year ascending
  const validSeries = series
    .map((d) => ({ tahun: Number(d.tahun), nilai: Number(d.nilai) }))
    .filter((d) => !isNaN(d.tahun) && !isNaN(d.nilai))
    .sort((a, b) => a.tahun - b.tahun);

  const n = validSeries.length;
  if (n === 0) return [];

  // If only 1 data point, repeat value (non-negative, rounded)
  if (n === 1) {
    const singleVal = Math.max(0, Math.round(validSeries[0].nilai));
    return targets.map((t) => ({
      tahun: Number(t),
      nilai: singleVal,
      isPrediction: true
    }));
  }

  // Ordinary Least Squares (OLS): y = m * x + c
  const sumX = validSeries.reduce((acc, d) => acc + d.tahun, 0);
  const sumY = validSeries.reduce((acc, d) => acc + d.nilai, 0);
  const avgX = sumX / n;
  const avgY = sumY / n;

  let ssXX = 0;
  let ssXY = 0;
  for (const d of validSeries) {
    const dx = d.tahun - avgX;
    const dy = d.nilai - avgY;
    ssXX += dx * dx;
    ssXY += dx * dy;
  }

  const slope = ssXX !== 0 ? ssXY / ssXX : 0;
  const intercept = avgY - slope * avgX;

  return targets.map((t) => {
    const yearNum = Number(t);
    const predictedValue = slope * yearNum + intercept;
    // Nilai dibulatkan dan tidak boleh negatif
    const nilai = Math.max(0, Math.round(predictedValue));
    return {
      tahun: yearNum,
      nilai,
      isPrediction: true
    };
  });
};

// Menghasilkan rangkaian gabungan data historis dan proyeksi masa depan lengkap dengan rata-rata kenaikan nominal dan persentase tahunan
// Input: agamaIdOrOptions, wilayahArg, metricArg, targetYearsArg | Output: Objek deret lengkap historis dan prediksi
export const getForecastSeries = (
  agamaIdOrOptions = 'all',
  wilayahArg = 'Semua',
  metricArg = 'pemeluk',
  targetYearsArg = [2026, 2027, 2028]
) => {
  let agamaId = agamaIdOrOptions;
  let wilayah = wilayahArg;
  let metric = metricArg;
  let targetYears = targetYearsArg;

  if (typeof agamaIdOrOptions === 'object' && agamaIdOrOptions !== null) {
    agamaId = agamaIdOrOptions.agamaId || 'all';
    wilayah = agamaIdOrOptions.wilayah || 'Semua';
    metric = agamaIdOrOptions.metric || 'pemeluk';
    targetYears = agamaIdOrOptions.targetYears || [2026, 2027, 2028];
  }

  // Aggregation via existing getYearlyTrend
  const yearlyTrend = getYearlyTrend(agamaId, wilayah);

  // Deret historis (2021-2025)
  const historicalRaw = yearlyTrend.map((d) => ({
    tahun: d.tahun,
    nilai: d[metric] !== undefined ? d[metric] : 0
  }));

  // Hitung proyeksi menggunakan forecastLinear
  const predictionRaw = forecastLinear(historicalRaw, targetYears);

  // Deret historis dengan kalkulasi pertumbuhan YoY
  const historicalSeries = historicalRaw.map((curr, idx, arr) => {
    const prev = idx > 0 ? arr[idx - 1] : null;
    const change = prev ? curr.nilai - prev.nilai : 0;
    const growthPercent = prev && prev.nilai > 0 ? (change / prev.nilai) * 100 : 0;

    return {
      tahun: curr.tahun,
      nilai: curr.nilai,
      isPrediction: false,
      change,
      growthPercent
    };
  });

  // Deret proyeksi dengan kalkulasi perubahan tiap tahun proyeksi
  const lastHistorical = historicalSeries[historicalSeries.length - 1] || { tahun: getLatestYear(), nilai: 0 };
  const predictionSeries = predictionRaw.map((curr, idx, arr) => {
    const prev = idx > 0 ? arr[idx - 1] : lastHistorical;
    const change = prev ? curr.nilai - prev.nilai : 0;
    const growthPercent = prev && prev.nilai > 0 ? (change / prev.nilai) * 100 : 0;

    // Perubahan akumulatif terhadap titik awal 2025
    const diffFromBase2025 = curr.nilai - lastHistorical.nilai;
    const percentFromBase2025 = lastHistorical.nilai > 0 ? (diffFromBase2025 / lastHistorical.nilai) * 100 : 0;

    return {
      tahun: curr.tahun,
      nilai: curr.nilai,
      isPrediction: true,
      change,
      growthPercent,
      diffFromBase2025,
      percentFromBase2025
    };
  });

  // Gabungan deret historis dan proyeksi
  const fullSeries = [...historicalSeries, ...predictionSeries];

  // Rata-rata persentase pertumbuhan historis tahunan (2021-2025)
  const historicalGrowths = historicalSeries.slice(1).map((d) => d.growthPercent);
  const averageGrowthRate =
    historicalGrowths.length > 0
      ? historicalGrowths.reduce((a, b) => a + b, 0) / historicalGrowths.length
      : 0;

  // Kenaikan rata-rata nominal per tahun (slope OLS data historis)
  let slopeAnnualChange = 0;
  if (historicalRaw.length >= 2) {
    const n = historicalRaw.length;
    const avgX = historicalRaw.reduce((acc, d) => acc + d.tahun, 0) / n;
    const avgY = historicalRaw.reduce((acc, d) => acc + d.nilai, 0) / n;
    let sXX = 0;
    let sXY = 0;
    for (const d of historicalRaw) {
      sXX += (d.tahun - avgX) * (d.tahun - avgX);
      sXY += (d.tahun - avgX) * (d.nilai - avgY);
    }
    slopeAnnualChange = sXX !== 0 ? Math.round(sXY / sXX) : 0;
  }

  const lastPrediction = predictionSeries[predictionSeries.length - 1] || null;

  return {
    agamaId,
    wilayah,
    metric,
    historicalSeries,
    predictionSeries,
    fullSeries,
    stats: {
      base2025Value: lastHistorical.nilai,
      lastPredictionYear: lastPrediction ? lastPrediction.tahun : null,
      lastPredictionValue: lastPrediction ? lastPrediction.nilai : null,
      diffFrom2025: lastPrediction ? lastPrediction.diffFromBase2025 : 0,
      percentFrom2025: lastPrediction ? lastPrediction.percentFromBase2025 : 0,
      averageAnnualChange: slopeAnnualChange,
      averageGrowthRate
    }
  };
};

// Memverifikasi dan mencetak hasil pengujian proyeksi pemeluk Islam nasional periode 2026-2028 ke konsol pengembang
// Output: Objek hasil proyeksi
export const verifyIslamForecast = () => {
  const result = getForecastSeries('islam', 'Semua', 'pemeluk', [2026, 2027, 2028]);
  console.group('🔍 [TAHAP 1 VERIFIKASI] Proyeksi Nasional Islam (Pemeluk) 2026-2028');
  console.log('1. DATA HISTORIS (2021 - 2025):');
  result.historicalSeries.forEach((d) => {
    console.log(`   - Tahun ${d.tahun}: ${formatNumber(d.nilai)} jiwa (${formatCompact(d.nilai)}) [YoY: ${formatPercent(d.growthPercent)}]`);
  });

  console.log('\n2. PARAMETER REGRESI LINEAR (OLS: y = m * x + c):');
  console.log(`   - Kenaikan Rata-rata Tahunan (m / slope): +${formatNumber(result.stats.averageAnnualChange)} jiwa/tahun`);
  console.log(`   - Pertumbuhan Rata-rata Tahunan: ${formatPercent(result.stats.averageGrowthRate)}`);

  console.log('\n3. HASIL PROYEKSI (2026 - 2028):');
  result.predictionSeries.forEach((d) => {
    console.log(`   - Tahun ${d.tahun} (Proyeksi): ${formatNumber(d.nilai)} jiwa (${formatCompact(d.nilai)}) [Pertumbuhan YoY: ${formatPercent(d.growthPercent)}, Selisih vs 2025: +${formatNumber(d.diffFromBase2025)}]`);
  });

  console.log('\n4. RINGKASAN AKHIR HORIZON 2028:');
  console.log(`   - Proyeksi 2028: ${formatNumber(result.stats.lastPredictionValue)} jiwa`);
  console.log(`   - Total Kenaikan vs 2025: +${formatNumber(result.stats.diffFrom2025)} jiwa (+${result.stats.percentFrom2025.toFixed(2)}%)`);
  console.groupEnd();

  return result;
};
