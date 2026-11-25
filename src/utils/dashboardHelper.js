// File: src/utils/dashboardHelper.js
// Fungsi: Utilitas pemrosesan data rumah ibadah dan kependudukan menjadi ringkasan agregat per provinsi.
// Hubungan: Digunakan oleh komponen ringkasan kartu dan grafik pada halaman antarmuka publik maupun admin.

import { getMasterData } from '../services/dataService';

// Mengelompokkan dan menjumlahkan fasilitas rumah ibadah per provinsi untuk satu tahun target tertentu
// Input: dataList (array data opsional), targetYear (number opsional) | Output: Array objek ringkasan provinsi
export const processRumahIbadahData = (dataList = null, targetYear = null) => {
  const activeData = dataList || getMasterData() || [];
  // Jika dataList sudah dalam format unifiedReligionData yang memiliki properti 'pemeluk':
  if (Array.isArray(activeData) && activeData.length > 0 && 'pemeluk' in activeData[0]) {
    const availableYears = Array.from(new Set(activeData.map(d => Number(d.tahun)))).filter(Boolean);
    const yearToUse = targetYear ? Number(targetYear) : (availableYears.length > 0 ? Math.max(...availableYears) : 2025);
    const provMap = {};
    activeData.filter(d => d.tahun === yearToUse).forEach(item => {

      if (!provMap[item.provinsi]) {
        provMap[item.provinsi] = {
          provinsi: item.provinsi,
          tahun: item.tahun,
          totalIslam: 0,
          totalKristen: 0,
          totalKatolik: 0,
          totalHindu: 0,
          totalBuddha: 0,
          totalKhonghucu: 0,
          totalSemua: 0,
        };
      }
      const val = item.rumahIbadah || 0;
      if (item.agama === 'islam') provMap[item.provinsi].totalIslam += val;
      else if (item.agama === 'kristen') provMap[item.provinsi].totalKristen += val;
      else if (item.agama === 'katolik') provMap[item.provinsi].totalKatolik += val;
      else if (item.agama === 'hindu') provMap[item.provinsi].totalHindu += val;
      else if (item.agama === 'buddha') provMap[item.provinsi].totalBuddha += val;
      else if (item.agama === 'konghucu') provMap[item.provinsi].totalKhonghucu += val;
      provMap[item.provinsi].totalSemua += val;
    });
    return Object.values(provMap);
  }

  // Fallback cadangan untuk data format mentah lama
  return (dataList || []).map((item) => {
    const totalIslam =
      (item.masjid_nasional || 0) +
      (item.masjid_negara || 0) +
      (item.masjid_besar || 0) +
      (item.masjid_raya || 0) +
      (item.masjid_agung || 0) +
      (item.masjid_jami || 0) +
      (item.masjid_bersejarah || 0) +
      (item.masjid_tempat_publik || 0);

    const totalKristen = item.gereja_kristen || 0;
    const totalKatolik =
      (item.gereja_katolik_katedral || 0) +
      (item.gereja_katolik_paroki || 0) +
      (item.gereja_katolik_stasi || 0) +
      (item.gereja_katolik_kapel || 0);

    const totalHindu = item.pura || 0;
    const totalBuddha =
      (item.cetiya || 0) +
      (item.maha_vihara_vihara_arama_kuil || 0) +
      (item.kelenteng_buddha || 0);

    const totalKhonghucu =
      (item.xuetang || 0) +
      (item.litang || 0) +
      (item.miao || 0) +
      (item.kelenteng || 0);

    const totalSemua =
      totalIslam + totalKristen + totalKatolik + totalHindu + totalBuddha + totalKhonghucu;

    return {
      provinsi: item.provinsi || item.Provinsi || '',
      tahun: item.tahun || item.Tahun || 2025,
      totalIslam,
      totalKristen,
      totalKatolik,
      totalHindu,
      totalBuddha,
      totalKhonghucu,
      totalSemua,
    };
  });
};
