// File: server/routes/analyticsRoutes.js
// Fungsi: Menyediakan endpoint analisis lanjutan (visualisasi peta persebaran, tren multi-tahun, dan perbandingan rasio fasilitas).
// Hubungan: Dipanggil oleh AdminDashboardView.jsx dan adminService.js, dipasang di bawah prefiks /api/admin/analitik/*.

import express from 'express';
import pool from '../db.js';

const router = express.Router();

// Menghitung rasio matematis secara aman terhadap pembagian dengan nol atau nilai bukan angka (NaN)
// Input: numerator (pembilang), denominator (penyebut), multiplier (faktor pengali), decimals (desimal) | Output: number atau string '–'
function calculateRatio(numerator, denominator, multiplier = 1, decimals = 2) {
  const num = Number(numerator || 0);
  const den = Number(denominator || 0);
  if (den === 0 || isNaN(den) || isNaN(num)) {
    return '–';
  }
  const ratio = (num / den) * multiplier;
  return Number(ratio.toFixed(decimals));
}

// Membangun klausul kondisi SQL filter agama dengan penanganan normalisasi alias nama agama (Katolik vs Kristen Katolik)
// Input: agama (string, nama agama terpilih), prefix (string, alias tabel SQL) | Output: Objek { sql: string, params: any[] }
export function getAgamaCondition(agama, prefix = 'p') {
  if (!agama || agama === 'Semua') return { sql: '', params: [] };
  const clean = String(agama).trim();
  const lower = clean.toLowerCase();
  const col = prefix ? `${prefix}.agama` : 'agama';

  if (lower === 'katolik' || lower === 'kristen katolik') {
    return {
      sql: ` AND (${col} = 'Kristen Katolik' OR ${col} = 'Katolik')`,
      params: []
    };
  }
  if (lower === 'kristen' || lower === 'protestan' || lower === 'kristen protestan') {
    return {
      sql: ` AND (${col} = 'Kristen' OR ${col} = 'Kristen Protestan')`,
      params: []
    };
  }
  return {
    sql: ` AND ${col} = ?`,
    params: [clean]
  };
}

// Endpoint analitik persebaran spasial per provinsi untuk rendering peta choropleth dan tabel metrik
// Method: GET /api/admin/analitik/peta | Akses: Terautentikasi (Admin & Analis) | Query: tahun, agama, wilayah, metrik
router.get('/peta', async (req, res) => {
  try {
    const { tahun = '2025', agama = 'Semua', wilayah = 'Semua', metrik = 'rumah_ibadah' } = req.query;
    const targetYear = parseInt(tahun, 10) || 2025;

    // Parameter kueri dasar untuk filter tahun
    const pParams = [targetYear];
    const rParams = [targetYear];

    let pAgamaFilter = '';
    let rAgamaFilter = '';

    if (agama && agama !== 'Semua') {
      const pAgamaCond = getAgamaCondition(agama, 'p');
      pAgamaFilter = pAgamaCond.sql;
      pParams.push(...pAgamaCond.params);

      const rAgamaCond = getAgamaCondition(agama, 'r');
      rAgamaFilter = rAgamaCond.sql;
      rParams.push(...rAgamaCond.params);
    }

    let pWilayahFilter = '';
    let rWilayahFilter = '';
    if (wilayah && wilayah !== 'Semua') {
      pWilayahFilter = ' AND pr.gugus_wilayah = ?';
      pParams.push(wilayah);
      rWilayahFilter = ' AND pr.gugus_wilayah = ?';
      rParams.push(wilayah);
    }

    // 1. Mengambil agregasi jumlah penduduk per provinsi (termasuk dan tidak termasuk kategori 'Lainnya')
    const [pendudukRows] = await pool.query(`
      SELECT 
        pr.kode_wilayah,
        pr.nama AS provinsi,
        pr.gugus_wilayah,
        COALESCE(SUM(p.jumlah), 0) AS total_penduduk,
        COALESCE(SUM(CASE WHEN p.agama != 'Lainnya' THEN p.jumlah ELSE 0 END), 0) AS penduduk_tanpa_lainnya
      FROM provinsi pr
      LEFT JOIN penduduk p ON pr.kode_wilayah = p.kode_wilayah AND p.tahun = ? ${pAgamaFilter}
      WHERE 1=1 ${pWilayahFilter}
      GROUP BY pr.kode_wilayah, pr.nama, pr.gugus_wilayah
    `, pParams);

    // 2. Mengambil agregasi jumlah rumah ibadah per provinsi
    const [rumahRows] = await pool.query(`
      SELECT 
        pr.kode_wilayah,
        COALESCE(SUM(r.jumlah), 0) AS total_rumah_ibadah
      FROM provinsi pr
      LEFT JOIN rumah_ibadah r ON pr.kode_wilayah = r.kode_wilayah AND r.tahun = ? ${rAgamaFilter}
      WHERE 1=1 ${rWilayahFilter}
      GROUP BY pr.kode_wilayah
    `, rParams);

    const rumahMap = new Map();
    rumahRows.forEach(r => rumahMap.set(r.kode_wilayah, Number(r.total_rumah_ibadah)));

    let totalNasionalPenduduk = 0;
    let totalNasionalPendudukTanpaLainnya = 0;
    let totalNasionalRumah = 0;

    const provinsiList = pendudukRows.map(p => {
      const totPenduduk = Number(p.total_penduduk || 0);
      const totPendudukRatio = Number(p.penduduk_tanpa_lainnya || 0);
      const totRumah = rumahMap.get(p.kode_wilayah) || 0;

      totalNasionalPenduduk += totPenduduk;
      totalNasionalPendudukTanpaLainnya += totPendudukRatio;
      totalNasionalRumah += totRumah;

      // Rasio rumah ibadah per 10.000 pemeluk (agama 'Lainnya' dikecualikan)
      const rasioRumahPer10k = calculateRatio(totRumah, totPendudukRatio, 10000, 2);

      // Rasio pemeluk per rumah ibadah (agama 'Lainnya' dikecualikan)
      const rasioPemelukPerRumah = calculateRatio(totPendudukRatio, totRumah, 1, 0);

      // Nilai aktif berdasarkan metrik yang dipilih
      let activeValue = totRumah;
      if (metrik === 'pemeluk') activeValue = totPenduduk;
      else if (metrik === 'rasio_10k') activeValue = rasioRumahPer10k;
      else if (metrik === 'rasio_pemeluk') activeValue = rasioPemelukPerRumah;

      return {
        kode_wilayah: p.kode_wilayah,
        provinsi: p.provinsi,
        gugus_wilayah: p.gugus_wilayah,
        total_penduduk: totPenduduk,
        total_rumah_ibadah: totRumah,
        rasio_rumah_per_10k: rasioRumahPer10k,
        rasio_pemeluk_per_rumah: rasioPemelukPerRumah,
        nilai_metrik: activeValue
      };
    });

    // Urutkan provinsi berdasarkan nilai metrik
    provinsiList.sort((a, b) => {
      const valA = typeof a.nilai_metrik === 'number' ? a.nilai_metrik : 0;
      const valB = typeof b.nilai_metrik === 'number' ? b.nilai_metrik : 0;
      return valB - valA;
    });

    res.json({
      success: true,
      tahun: targetYear,
      agama,
      wilayah,
      metrik,
      ringkasan_nasional: {
        total_penduduk: totalNasionalPenduduk,
        total_rumah_ibadah: totalNasionalRumah,
        rasio_rumah_per_10k: calculateRatio(totalNasionalRumah, totalNasionalPendudukTanpaLainnya, 10000, 2),
        rasio_pemeluk_per_rumah: calculateRatio(totalNasionalPendudukTanpaLainnya, totalNasionalRumah, 1, 0)
      },
      data: provinsiList
    });
  } catch (err) {
    console.error('Error in /api/admin/analitik/peta:', err);
    res.status(500).json({ success: false, message: 'Gagal memuat analitik peta persebaran.' });
  }
});

// Endpoint analitik tren tahunan (Year-over-Year) pemeluk agama dan sarana rumah ibadah
// Method: GET /api/admin/analitik/tren | Akses: Terautentikasi (Admin & Analis) | Query: provinsi, agama, start_year, end_year
router.get('/tren', async (req, res) => {
  try {
    const { provinsi = 'Semua', agama = 'Semua', start_year = '2021', end_year = '2025' } = req.query;
    const startYr = parseInt(start_year, 10) || 2021;
    const endYr = parseInt(end_year, 10) || 2025;

    const pParams = [startYr, endYr];
    const rParams = [startYr, endYr];

    let pFilter = '';
    let rFilter = '';

    if (provinsi && provinsi !== 'Semua') {
      pFilter += ' AND (p.kode_wilayah = ? OR pr.nama = ?)';
      pParams.push(provinsi, provinsi);
      rFilter += ' AND (r.kode_wilayah = ? OR pr.nama = ?)';
      rParams.push(provinsi, provinsi);
    }

    if (agama && agama !== 'Semua') {
      const pAgamaCond = getAgamaCondition(agama, 'p');
      pFilter += pAgamaCond.sql;
      pParams.push(...pAgamaCond.params);

      const rAgamaCond = getAgamaCondition(agama, 'r');
      rFilter += rAgamaCond.sql;
      rParams.push(...rAgamaCond.params);
    }

    // Mengambil deret pertumbuhan jumlah penduduk per tahun dalam rentang analisis
    const [pendudukTrend] = await pool.query(`
      SELECT 
        p.tahun,
        COALESCE(SUM(p.jumlah), 0) AS total_pemeluk,
        COALESCE(SUM(CASE WHEN p.agama != 'Lainnya' THEN p.jumlah ELSE 0 END), 0) AS pemeluk_tanpa_lainnya
      FROM penduduk p
      JOIN provinsi pr ON p.kode_wilayah = pr.kode_wilayah
      WHERE p.tahun BETWEEN ? AND ? ${pFilter}
      GROUP BY p.tahun
      ORDER BY p.tahun ASC
    `, pParams);

    // Mengambil deret pertumbuhan fasilitas rumah ibadah per tahun
    const [rumahTrend] = await pool.query(`
      SELECT 
        r.tahun,
        COALESCE(SUM(r.jumlah), 0) AS total_rumah_ibadah
      FROM rumah_ibadah r
      JOIN provinsi pr ON r.kode_wilayah = pr.kode_wilayah
      WHERE r.tahun BETWEEN ? AND ? ${rFilter}
      GROUP BY r.tahun
      ORDER BY r.tahun ASC
    `, rParams);

    const rMap = new Map();
    rumahTrend.forEach(r => rMap.set(r.tahun, Number(r.total_rumah_ibadah)));

    let prevP = 0;
    let prevR = 0;

    const trendData = pendudukTrend.map((row) => {
      const yr = row.tahun;
      const pemeluk = Number(row.total_pemeluk);
      const pemelukRatio = Number(row.pemeluk_tanpa_lainnya);
      const rumah = rMap.get(yr) || 0;

      const yoyPemeluk = prevP > 0 ? Number((((pemeluk - prevP) / prevP) * 100).toFixed(2)) : 0;
      const yoyRumah = prevR > 0 ? Number((((rumah - prevR) / prevR) * 100).toFixed(2)) : 0;

      const rasio10k = calculateRatio(rumah, pemelukRatio, 10000, 2);
      const rasioPemeluk = calculateRatio(pemelukRatio, rumah, 1, 0);

      prevP = pemeluk;
      prevR = rumah;

      return {
        tahun: yr,
        total_pemeluk: pemeluk,
        total_rumah_ibadah: rumah,
        yoy_pemeluk_persen: yoyPemeluk,
        yoy_rumah_persen: yoyRumah,
        rasio_rumah_per_10k: rasio10k,
        rasio_pemeluk_per_rumah: rasioPemeluk
      };
    });

    res.json({
      success: true,
      provinsi,
      agama,
      rentang_tahun: `${startYr}–${endYr}`,
      data: trendData
    });
  } catch (err) {
    console.error('Error in /api/admin/analitik/tren:', err);
    res.status(500).json({ success: false, message: 'Gagal memuat analitik tren.' });
  }
});

// Endpoint perbandingan rasio kecukupan fasilitas rumah ibadah dan pemeluk antar provinsi
// Method: GET /api/admin/analitik/rasio | Akses: Terautentikasi (Admin & Analis) | Query: tahun, agama, wilayah
router.get('/rasio', async (req, res) => {
  try {
    const { tahun = '2025', agama = 'Semua', wilayah = 'Semua' } = req.query;
    const targetYear = parseInt(tahun, 10) || 2025;

    const pParams = [targetYear];
    const rParams = [targetYear];

    let pAgamaFilter = '';
    let rAgamaFilter = '';
    if (agama && agama !== 'Semua') {
      const pAgamaCond = getAgamaCondition(agama, 'p');
      pAgamaFilter = pAgamaCond.sql;
      pParams.push(...pAgamaCond.params);

      const rAgamaCond = getAgamaCondition(agama, 'r');
      rAgamaFilter = rAgamaCond.sql;
      rParams.push(...rAgamaCond.params);
    }

    let pWilayahFilter = '';
    let rWilayahFilter = '';
    if (wilayah && wilayah !== 'Semua') {
      pWilayahFilter = ' AND pr.gugus_wilayah = ?';
      pParams.push(wilayah);
      rWilayahFilter = ' AND pr.gugus_wilayah = ?';
      rParams.push(wilayah);
    }

    // Mengambil data pemeluk per provinsi dengan pengecualian kategori Lainnya pada perhitungan rasio
    const [pRows] = await pool.query(`
      SELECT 
        pr.kode_wilayah,
        pr.nama AS provinsi,
        pr.gugus_wilayah,
        COALESCE(SUM(CASE WHEN p.agama != 'Lainnya' THEN p.jumlah ELSE 0 END), 0) AS pemeluk_ratio,
        COALESCE(SUM(p.jumlah), 0) AS total_pemeluk
      FROM provinsi pr
      LEFT JOIN penduduk p ON pr.kode_wilayah = p.kode_wilayah AND p.tahun = ? ${pAgamaFilter}
      WHERE 1=1 ${pWilayahFilter}
      GROUP BY pr.kode_wilayah, pr.nama, pr.gugus_wilayah
    `, pParams);

    // Mengambil data total rumah ibadah per provinsi
    const [rRows] = await pool.query(`
      SELECT 
        pr.kode_wilayah,
        COALESCE(SUM(r.jumlah), 0) AS total_rumah_ibadah
      FROM provinsi pr
      LEFT JOIN rumah_ibadah r ON pr.kode_wilayah = r.kode_wilayah AND r.tahun = ? ${rAgamaFilter}
      WHERE 1=1 ${rWilayahFilter}
      GROUP BY pr.kode_wilayah
    `, rParams);

    const rMap = new Map();
    rRows.forEach(r => rMap.set(r.kode_wilayah, Number(r.total_rumah_ibadah)));

    let sumP = 0;
    let sumR = 0;

    const ranking = pRows.map(p => {
      const pRatio = Number(p.pemeluk_ratio);
      const pTotal = Number(p.total_pemeluk);
      const rTotal = rMap.get(p.kode_wilayah) || 0;

      sumP += pRatio;
      sumR += rTotal;

      return {
        kode_wilayah: p.kode_wilayah,
        provinsi: p.provinsi,
        gugus_wilayah: p.gugus_wilayah,
        total_pemeluk: pTotal,
        total_rumah_ibadah: rTotal,
        rasio_rumah_per_10k: calculateRatio(rTotal, pRatio, 10000, 2),
        rasio_pemeluk_per_rumah: calculateRatio(pRatio, rTotal, 1, 0)
      };
    });

    // Urutkan berdasarkan rasio fasilitas per 10k pemeluk tertinggi
    ranking.sort((a, b) => {
      const numA = typeof a.rasio_rumah_per_10k === 'number' ? a.rasio_rumah_per_10k : 0;
      const numB = typeof b.rasio_rumah_per_10k === 'number' ? b.rasio_rumah_per_10k : 0;
      return numB - numA;
    });

    res.json({
      success: true,
      tahun: targetYear,
      agama,
      wilayah,
      nasional: {
        total_pemeluk_rasio: sumP,
        total_rumah_ibadah: sumR,
        rasio_rumah_per_10k: calculateRatio(sumR, sumP, 10000, 2),
        rasio_pemeluk_per_rumah: calculateRatio(sumP, sumR, 1, 0)
      },
      data: ranking
    });
  } catch (err) {
    console.error('Error in /api/admin/analitik/rasio:', err);
    res.status(500).json({ success: false, message: 'Gagal memuat analitik rasio.' });
  }
});

export default router;
