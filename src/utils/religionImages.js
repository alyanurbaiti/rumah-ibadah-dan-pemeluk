// File: src/utils/religionImages.js
// Fungsi: Memetakan dan menyediakan aset gambar ilustrasi resmi fasilitas rumah ibadah untuk keenam agama di Indonesia.
// Hubungan: Digunakan oleh ReligionPicker.jsx, ReligionDetailPage.jsx, dan kartu identitas visual agama.

import masjidImg from '../assets/images/masjid.jpg';
import gerejaImg from '../assets/images/gereja.jpg';
import gerejaKatolikImg from '../assets/images/gerejaKatolik.jpg';
import puraImg from '../assets/images/pura.jpg';
import viharaImg from '../assets/images/vihara.jpg';
import kelentengImg from '../assets/images/kelenteng.jpg';

// Peta gambar rumah ibadah berdasarkan pengenal kunci agama
export const RELIGION_IMAGES = {
  islam: masjidImg,
  kristen: gerejaImg,
  katolik: gerejaKatolikImg,
  hindu: puraImg,
  buddha: viharaImg,
  konghucu: kelentengImg
};

// Mengambil URL berkas gambar rumah ibadah berdasarkan ID atau slug agama
// Input: id (string, contoh: 'islam', 'katolik') | Output: URL gambar (string) atau null jika tidak ditemukan
export const getReligionImage = (id) => {
  if (!id) return null;
  const key = id.toLowerCase();
  return RELIGION_IMAGES[key] || null;
};
