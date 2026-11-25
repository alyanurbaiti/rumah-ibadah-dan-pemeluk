// server/routes/importRoutes.js
import express from 'express';
import multer from 'multer';
import pool from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { logActivity } from '../services/logService.js';
import { incrementDataVersion } from '../services/metaService.js';

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

router.use(requireAuth);
router.use(requireAdmin);

/**
 * Helper to parse CSV string into array of objects handling commas or semicolons and quotes
 */
function parseCSV(buffer) {
  const content = buffer.toString('utf-8').replace(/^\uFEFF/, ''); // Strip BOM
  const lines = content.split(/\r?\n/).filter(line => line.trim().length > 0);
  if (lines.length === 0) return { headers: [], rows: [] };

  // Detect delimiter (, or ;)
  const headerLine = lines[0];
  const commaCount = (headerLine.match(/,/g) || []).length;
  const semiCount = (headerLine.match(/;/g) || []).length;
  const delimiter = semiCount > commaCount ? ';' : ',';

  function splitLine(line) {
    const result = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === delimiter && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    result.push(current.trim());
    return result;
  }

  const rawHeaders = splitLine(lines[0]).map(h => h.replace(/^["']|["']$/g, '').trim().toLowerCase());
  const rows = [];

  for (let i = 1; i < lines.length; i++) {
    const rawValues = splitLine(lines[i]).map(v => v.replace(/^["']|["']$/g, '').trim());
    if (rawValues.every(v => v === '')) continue; // Skip empty row
    const rowObj = {};
    rawHeaders.forEach((header, index) => {
      rowObj[header] = rawValues[index] !== undefined ? rawValues[index] : '';
    });
    rows.push({ rowNumber: i + 1, data: rowObj });
  }

  return { headers: rawHeaders, rows };
}

/**
 * POST /api/admin/import/preview
 */
router.post('/preview', upload.single('file'), async (req, res) => {
  try {
    const { targetType } = req.body; // 'penduduk' or 'rumah_ibadah'

    if (!targetType || !['penduduk', 'rumah_ibadah'].includes(targetType)) {
      return res.status(400).json({
        success: false,
        message: 'Tipe data target harus ditentukan ("penduduk" atau "rumah_ibadah").'
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'File CSV wajib diunggah.'
      });
    }

    const { rows } = parseCSV(req.file.buffer);

    if (rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'File CSV kosong atau tidak memiliki baris data.'
      });
    }

    // Cache master provinces and religions for fast validation
    const [provinces] = await pool.query('SELECT kode_wilayah, nama FROM provinsi');
    const provByCode = new Map(provinces.map(p => [String(p.kode_wilayah), p.nama]));
    const provByName = new Map(provinces.map(p => [p.nama.toLowerCase().trim(), p.kode_wilayah]));

    const [agamas] = await pool.query('SELECT nama FROM master_agama');
    const validAgamas = new Set(agamas.map(a => a.nama.toLowerCase().trim()));

    // Existing records in DB for duplicate checking
    let existingSet = new Set();
    if (targetType === 'penduduk') {
      const [existing] = await pool.query('SELECT CONCAT(tahun, "_", kode_wilayah, "_", LOWER(agama)) as k FROM penduduk');
      existingSet = new Set(existing.map(e => e.k));
    } else {
      const [existing] = await pool.query('SELECT CONCAT(tahun, "_", kode_wilayah, "_", LOWER(agama), "_", LOWER(jenis)) as k FROM rumah_ibadah');
      existingSet = new Set(existing.map(e => e.k));
    }

    const seenInFile = new Set();
    const evaluatedRows = [];

    for (const r of rows) {
      const d = r.data;
      const errors = [];

      // 1. Tahun
      const rawTahun = d.tahun || d['tahun data'] || d['periode'];
      const yr = Number(rawTahun);
      if (!rawTahun || isNaN(yr) || yr < 1990 || yr > 2050) {
        errors.push(`Tahun tidak valid: "${rawTahun || ''}" (harus angka antara 1990-2050)`);
      }

      // 2. Kode Wilayah / Provinsi
      let rawKode = String(d.kode_wilayah || d['kode wilayah'] || d.kode || '').trim();
      const rawProv = String(d.provinsi || d['nama provinsi'] || '').trim();

      if (!rawKode && rawProv) {
        const matched = provByName.get(rawProv.toLowerCase());
        if (matched) {
          rawKode = matched;
        }
      }

      if (!rawKode) {
        errors.push('Kode wilayah atau nama provinsi tidak ditemukan');
      } else if (!provByCode.has(rawKode)) {
        errors.push(`Kode wilayah "${rawKode}" tidak terdaftar di master provinsi`);
      }

      const provName = provByCode.get(rawKode) || rawProv || 'Tidak Diketahui';

      // 3. Agama
      const rawAgama = String(d.agama || '').trim();
      if (!rawAgama) {
        errors.push('Kolom agama wajib diisi');
      } else if (validAgamas.size > 0 && !validAgamas.has(rawAgama.toLowerCase())) {
        errors.push(`Agama "${rawAgama}" tidak dikenali dalam master data agama`);
      }

      // 4. Jenis Rumah Ibadah (only for rumah_ibadah)
      let rawJenis = '';
      if (targetType === 'rumah_ibadah') {
        rawJenis = String(d.jenis || d['jenis rumah ibadah'] || d['jenis_rumah_ibadah'] || '').trim();
        if (!rawJenis) {
          errors.push('Kolom jenis rumah ibadah wajib diisi');
        }
      }

      // 5. Jumlah
      const rawJumlah = d.jumlah !== undefined ? d.jumlah : (d.jumlah_penduduk || d.jumlah_rumah_ibadah || d['jumlah']);
      const jml = parseInt(rawJumlah, 10);
      if (rawJumlah === undefined || rawJumlah === '' || isNaN(jml) || jml < 0) {
        errors.push(`Jumlah tidak valid: "${rawJumlah || ''}" (harus angka positif atau 0)`);
      }

      // 6. Duplicate checking
      let uniqueKey = '';
      if (targetType === 'penduduk') {
        uniqueKey = `${yr}_${rawKode}_${rawAgama.toLowerCase()}`;
      } else {
        uniqueKey = `${yr}_${rawKode}_${rawAgama.toLowerCase()}_${rawJenis.toLowerCase()}`;
      }

      if (errors.length === 0) {
        if (existingSet.has(uniqueKey)) {
          errors.push('Data sudah ada dalam database (duplikat ditolak)');
        } else if (seenInFile.has(uniqueKey)) {
          errors.push('Data duplikat terdeteksi berulang di dalam file CSV ini');
        } else {
          seenInFile.add(uniqueKey);
        }
      }

      evaluatedRows.push({
        rowNumber: r.rowNumber,
        tahun: yr || rawTahun,
        kode_wilayah: rawKode,
        provinsi: provName,
        agama: rawAgama,
        ...(targetType === 'rumah_ibadah' ? { jenis: rawJenis } : {}),
        jumlah: isNaN(jml) ? rawJumlah : jml,
        isValid: errors.length === 0,
        errors
      });
    }

    const validCount = evaluatedRows.filter(r => r.isValid).length;
    const invalidCount = evaluatedRows.length - validCount;

    res.json({
      success: true,
      fileName: req.file.originalname,
      targetType,
      totalRows: evaluatedRows.length,
      validCount,
      invalidCount,
      rows: evaluatedRows
    });
  } catch (err) {
    console.error('Import preview error:', err);
    res.status(500).json({ success: false, message: 'Gagal memproses pratinjau CSV: ' + err.message });
  }
});

/**
 * POST /api/admin/import/commit
 */
router.post('/commit', async (req, res) => {
  const connection = await pool.getConnection();
  try {
    const { targetType, rows, rollbackOnError = false } = req.body;

    if (!targetType || !Array.isArray(rows) || rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Data baris import tidak valid.'
      });
    }

    const validRows = rows.filter(r => r.isValid);
    const invalidRows = rows.filter(r => !r.isValid);

    if (rollbackOnError && invalidRows.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Import dibatalkan (Rollback batch): Terdapat ${invalidRows.length} baris bermasalah dan opsi batalkan semua aktif.`
      });
    }

    if (validRows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Tidak ada baris valid yang dapat disimpan.'
      });
    }

    await connection.beginTransaction();

    const BATCH_SIZE = 500;

    if (targetType === 'penduduk') {
      const insertRows = validRows.map(r => [
        Number(r.tahun),
        String(r.kode_wilayah),
        String(r.agama),
        Number(r.jumlah)
      ]);

      for (let i = 0; i < insertRows.length; i += BATCH_SIZE) {
        const batch = insertRows.slice(i, i + BATCH_SIZE);
        await connection.query(
          'INSERT INTO penduduk (tahun, kode_wilayah, agama, jumlah) VALUES ?',
          [batch]
        );
      }
    } else {
      const insertRows = validRows.map(r => [
        Number(r.tahun),
        String(r.kode_wilayah),
        String(r.agama),
        String(r.jenis),
        Number(r.jumlah)
      ]);

      for (let i = 0; i < insertRows.length; i += BATCH_SIZE) {
        const batch = insertRows.slice(i, i + BATCH_SIZE);
        await connection.query(
          'INSERT INTO rumah_ibadah (tahun, kode_wilayah, agama, jenis, jumlah) VALUES ?',
          [batch]
        );
      }
    }

    // Auto-register distinct imported years into master_periode
    const importedYears = [...new Set(validRows.map(r => Number(r.tahun)).filter(y => !isNaN(y)))];
    for (const yr of importedYears) {
      await connection.query(
        'INSERT IGNORE INTO master_periode (tahun, status, keterangan) VALUES (?, "aktif", ?)',
        [yr, `Periode data statistik tahun ${yr}`]
      );
    }

    // Increment data version in the same transaction
    await incrementDataVersion(connection);

    await connection.commit();

    await logActivity({
      userId: req.user.id,
      username: req.user.username,
      action: 'IMPORT_CSV',
      entity: targetType,
      deskripsi: `Import CSV berhasil: ${validRows.length} baris tersimpan, ${invalidRows.length} baris salah dilewati`,
      nilaiSesudah: {
        targetType,
        totalImported: validRows.length,
        skippedErrors: invalidRows.length
      },
      req
    });

    res.json({
      success: true,
      message: `Import CSV berhasil: ${validRows.length} baris berhasil disimpan ke database. ${invalidRows.length > 0 ? `${invalidRows.length} baris tidak valid dilewati.` : ''}`,
      totalImported: validRows.length,
      skippedErrors: invalidRows.length
    });
  } catch (err) {
    await connection.rollback();
    console.error('Import commit error:', err);
    res.status(500).json({
      success: false,
      message: 'Gagal mengeksekusi import data ke database: ' + err.message
    });
  } finally {
    connection.release();
  }
});

export default router;
