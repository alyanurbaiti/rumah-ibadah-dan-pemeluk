// src/services/dataService.js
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

/**
 * Synthesize raw API rows into unifiedReligionData format
 */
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

/**
 * Asynchronously fetch data from API and populate in-memory state
 */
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

/**
 * Explicit helper to broadcast data mutation across tabs (Admin only)
 */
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


/**
 * Format a number using Indonesian locale dot as thousand separator
 * e.g. 250676496 -> "250.676.496"
 */
export const formatNumber = (val) => {
  if (val === null || val === undefined || isNaN(val)) return '0';
  return Math.round(val).toLocaleString('id-ID');
};

/**
 * Format compact number with suffix (Juta / Ribu)
 * e.g. 250676496 -> "250,7 Juta", 78306 -> "78,3 Ribu"
 */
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

/**
 * Format growth percentage
 * e.g. 1.82 -> "+1,82%", -0.45 -> "-0,45%"
 */
export const formatPercent = (val, withSign = true) => {
  if (val === null || val === undefined || isNaN(val)) return '0,0%';
  const num = Number(val);
  const sign = withSign && num > 0 ? '+' : '';
  return `${sign}${num.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 2 })}%`;
};

/**
 * Get all available years dynamically from loaded data (sorted descending)
 */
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

/**
 * Get latest year from data dynamically (e.g. 2026 or 2025)
 */
export const getLatestYear = () => {
  const years = getAvailableYears();
  return years[0] || 2025;
};

/**
 * Get all available provinces sorted alphabetically
 */
export const getProvincesList = () => {
  const provSet = new Set((masterData || []).map((d) => d.provinsi));
  return Array.from(provSet).filter(Boolean).sort();
};

/**
 * Get national summary for a specific year
 * Sums all available provinces and 6 religions
 */
export const getNationalSummary = (year = null) => {
  const targetYear = year !== null && year !== undefined ? Number(year) : getLatestYear();
  const currentRecords = masterData.filter((d) => d.tahun === targetYear);
  const prevYearRecords = masterData.filter((d) => d.tahun === targetYear - 1);
  const baseRecords2021 = masterData.filter((d) => d.tahun === 2021);

  // Total population for national includes all religions (including Lainnya) from pendudukData
  const currentPenduduk = pendudukData.filter((d) => d.tahun === targetYear);
  const prevPenduduk = pendudukData.filter((d) => d.tahun === targetYear - 1);
  const basePenduduk2021 = pendudukData.filter((d) => d.tahun === 2021);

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

/**
 * Get distinct province count for a given year (evaluating both masterData and pendudukData)
 */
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

/**
 * A year is considered partial if its distinct province count is less than 34
 */
export const isYearPartial = (year) => {
  return getYearProvinceCount(year) < 34;
};

/**
 * Get the latest complete year (34 provinces), e.g. 2025.
 * When a subsequent year (e.g. 2026) has all 34 provinces imported, it will automatically become the latest complete year.
 */
export const getLatestCompleteYear = () => {
  const years = getAvailableYears(); // sorted descending
  const completeYear = years.find((y) => !isYearPartial(y));
  return completeYear || 2025;
};

/**
 * Get default display year (latest year with complete data, e.g. 2025)
 */
export const getDefaultYear = () => {
  return getLatestCompleteYear();
};

/**
 * Get detailed summary for a specific religion, year, and optional province
 */
export const getReligionSummary = (agamaId, year = null, provinsi = 'Semua') => {
  const targetYear = year !== null && year !== undefined ? Number(year) : getLatestYear();
  const filterFn = (d, yr) => {
    const matchYear = d.tahun === yr;
    const matchAgama = d.agama === agamaId;
    const matchProv = provinsi === 'Semua' ? true : d.provinsi === provinsi;
    return matchYear && matchAgama && matchProv;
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
        (provinsi === 'Semua' ? true : d.provinsi === provinsi);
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
        (provinsi === 'Semua' ? true : d.provinsi === provinsi);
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
        (provinsi === 'Semua' ? true : d.provinsi === provinsi);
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

/**
 * Get yearly trend for specific religion or national (dynamically covering all recorded years)
 */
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

/**
 * Get multi-religion yearly trends for line comparison charts
 */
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

/**
 * Regional concentration (5 groups: Jawa, Sumatera, Sulawesi & Maluku, Bali, NTB & NTT, Kalimantan & Papua)
 */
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

/**
 * Get provinces table ranking
 */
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

/**
 * Get dynamic religion pie distribution for houses of worship
 */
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

/**
 * Export table data to CSV file with UTF-8 BOM
 */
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

/**
 * Simple Linear Regression (Least Squares) forecasting
 * @param {Array<{tahun: number, nilai: number}>} series - Array of historical points [{tahun, nilai}]
 * @param {number|number[]} tahunTarget - Target year(s) to predict (e.g. [2026, 2027, 2028])
 * @returns {Array<{tahun: number, nilai: number, isPrediction: true}>}
 */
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

/**
 * Generate historical series + linear regression projections
 * Supports:
 * - Nasional (wilayah = 'Semua') or per-agama or per-provinsi or per-gugus wilayah
 * - Metric: 'pemeluk' or 'rumahIbadah'
 * Uses existing getYearlyTrend aggregation.
 */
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

/**
 * Verifikasi dan cetak hasil proyeksi nasional Islam (pemeluk) 2026-2028 ke konsol
 */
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
