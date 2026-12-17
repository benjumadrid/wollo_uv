import jwt from 'jsonwebtoken';
import pool from '../config/db.js';

const JWT_SECRET = process.env.JWT_SECRET || 'wollo-kiot-companion-secret-2026';

let banColsReady = false;
export async function ensureBanColumns() {
  if (banColsReady) return;
  await pool.query(`
    ALTER TABLE students
    ADD COLUMN IF NOT EXISTS is_banned BOOLEAN DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS ban_reason TEXT
  `);
  banColsReady = true;
}

export const signToken = (student) => {
  return jwt.sign(
    {
      id: student.id,
      email: student.email,
      department: student.department,
      role: student.role || 'student'
    },
    JWT_SECRET,
    { expiresIn: '30d' }
  );
};

export const requireAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    await ensureBanColumns();
    const banRes = await pool.query(
      'SELECT is_banned, ban_reason FROM students WHERE id = $1',
      [decoded.id]
    );
    if (banRes.rows[0]?.is_banned) {
      return res.status(403).json({
        error: `Account suspended: ${banRes.rows[0].ban_reason || 'Violated KIOT campus guidelines.'}`
      });
    }
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
  }
};

export const optionalAuth = (req, res, next) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  if (token) {
    try {
      req.user = jwt.verify(token, JWT_SECRET);
    } catch {
      req.user = null;
    }
  }
  next();
};
