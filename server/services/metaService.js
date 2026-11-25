// server/services/metaService.js
import pool from '../db.js';

/**
 * Increment the data_version in data_meta table.
 * Can be executed on an existing connection (for transactions) or the default pool.
 */
export async function incrementDataVersion(client = pool) {
  try {
    await client.query(`
      INSERT INTO data_meta (kunci, versi)
      VALUES ('data_version', 1)
      ON DUPLICATE KEY UPDATE versi = versi + 1, updated_at = CURRENT_TIMESTAMP
    `);
    const [rows] = await client.query(`
      SELECT versi, updated_at FROM data_meta WHERE kunci = 'data_version'
    `);
    return rows[0] || { versi: 1 };
  } catch (error) {
    console.error('Error incrementing data version:', error);
    throw error;
  }
}

/**
 * Get current data version metadata
 */
export async function getDataVersion() {
  try {
    const [rows] = await pool.query(`
      SELECT versi, updated_at FROM data_meta WHERE kunci = 'data_version'
    `);
    if (rows.length === 0) {
      await pool.query(`
        INSERT IGNORE INTO data_meta (kunci, versi) VALUES ('data_version', 1)
      `);
      return { versi: 1, updated_at: new Date() };
    }
    return rows[0];
  } catch (error) {
    console.error('Error getting data version:', error);
    throw error;
  }
}

