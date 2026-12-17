import bcrypt from 'bcryptjs';
import pool from '../config/db.js';

async function run() {
  const hash = await bcrypt.hash('proctor123', 10);
  const existing = await pool.query("SELECT id FROM students WHERE LOWER(email) = 'proctor@kiot.edu.et'");
  if (existing.rows.length > 0) {
    await pool.query(
      "UPDATE students SET role = 'proctor', password_hash = $1 WHERE id = $2",
      [hash, existing.rows[0].id]
    );
  } else {
    await pool.query(
      `INSERT INTO students (full_name, email, password_hash, role, campus, department, year)
       VALUES ('KIOT Proctor', 'proctor@kiot.edu.et', $1, 'proctor', 'KIOT - Kombolcha', 'Dormitory Office', 1)`,
      [hash]
    );
  }
  console.log('✅ Proctor account ready: proctor@kiot.edu.et / proctor123');
  process.exit(0);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
