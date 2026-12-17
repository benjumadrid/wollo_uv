import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pool from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const initializeDatabase = async () => {
  try {
    const schemaPath = path.join(__dirname, 'schema.sql');
    const sql = fs.readFileSync(schemaPath, 'utf8');
    await pool.query(sql);
    await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS password_hash TEXT;`);
    await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS role VARCHAR(20) DEFAULT 'student';`);
    await pool.query(`ALTER TABLE lost_and_found ADD COLUMN IF NOT EXISTS image_url TEXT;`);
    await pool.query(`ALTER TABLE cafeteria_crowd_reports ADD COLUMN IF NOT EXISTS student_id INT REFERENCES students(id) ON DELETE CASCADE;`);
    await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_students_email_lower ON students (LOWER(email)) WHERE email IS NOT NULL;`);
    console.log('✅ Neon Database tables verified/initialized successfully!');
    return { success: true };
  } catch (error) {
    console.error('❌ Error initializing database tables:', error.message);
    return { success: false, error: error.message };
  }
};

// If run directly: node src/config/initDb.js
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  initializeDatabase().then(() => process.exit(0));
}
