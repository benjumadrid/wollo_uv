import bcrypt from 'bcryptjs';
import pool from '../config/db.js';
import { signToken } from '../middleware/authMiddleware.js';

const sanitizeStudent = (row) => ({
  id: row.id,
  full_name: row.full_name,
  email: row.email,
  role: row.role || 'student',
  campus: row.campus || 'KIOT - Kombolcha',
  department: row.department || 'Information Systems',
  year: row.year !== null && row.year !== undefined ? Number(row.year) : 1,
  semester: Number(row.semester) || 1,
  dorm_block: row.dorm_block || '',
  dorm_room: row.dorm_room || '',
  created_at: row.created_at
});

const normalizeYear = (val, fallback = 1) => {
  if (val === 0 || val === '0') return 0;
  const parsed = Number(val);
  if (Number.isNaN(parsed)) return fallback;
  return Math.min(6, Math.max(0, parsed));
};

// POST /api/auth/register
export const register = async (req, res) => {
  try {
    const {
      fullName,
      email,
      password,
      department = 'Information Systems',
      academicYear = 1,
      semester = 1,
      campus = 'KIOT - Kombolcha'
    } = req.body;

    if (!fullName || !email || !password) {
      return res.status(400).json({ error: 'Full name, email, and password are required.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const existing = await pool.query('SELECT id FROM students WHERE LOWER(email) = $1', [cleanEmail]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);

    const insertRes = await pool.query(
      `INSERT INTO students (full_name, email, password_hash, campus, department, year, semester)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        fullName.trim(),
        cleanEmail,
        passwordHash,
        campus.trim() || 'KIOT - Kombolcha',
        department.trim() || 'Information Systems',
        normalizeYear(academicYear, 1),
        Math.min(2, Math.max(1, Number(semester) || 1))
      ]
    );

    const user = sanitizeStudent(insertRes.rows[0]);
    const token = signToken(user);
    return res.status(201).json({ token, user });
  } catch (error) {
    console.error('Register error:', error);
    return res.status(500).json({ error: 'Could not create account. Please try again.' });
  }
};

// POST /api/auth/login
export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const result = await pool.query('SELECT * FROM students WHERE LOWER(email) = $1', [cleanEmail]);

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const student = result.rows[0];
    if (!student.password_hash) {
      return res.status(401).json({
        error: "This account was created with Google. Please tap 'Continue with Google' below and choose the email you used to create the account to sign in."
      });
    }

    const isMatch = await bcrypt.compare(String(password), student.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const user = sanitizeStudent(student);
    const token = signToken(user);
    return res.json({ token, user });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ error: 'Could not sign in. Please try again.' });
  }
};

// GET /api/auth/me
export const getMe = async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM students WHERE id = $1', [req.user.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Student account not found.' });
    }
    return res.json({ user: sanitizeStudent(result.rows[0]) });
  } catch (error) {
    console.error('GetMe error:', error);
    return res.status(500).json({ error: error.message });
  }
};

// PATCH /api/auth/profile
export const updateProfile = async (req, res) => {
  try {
    const { fullName, department, academicYear, semester, campus, dormBlock, dormRoom } = req.body;

    const currentRes = await pool.query('SELECT * FROM students WHERE id = $1', [req.user.id]);
    if (currentRes.rows.length === 0) {
      return res.status(404).json({ error: 'Student account not found.' });
    }
    const cur = currentRes.rows[0];

    const updated = await pool.query(
      `UPDATE students
       SET full_name = $1,
           department = $2,
           year = $3,
           semester = $4,
           campus = $5,
           dorm_block = $6,
           dorm_room = $7
       WHERE id = $8
       RETURNING *`,
      [
        fullName ? fullName.trim() : cur.full_name,
        department ? department.trim() : cur.department,
        academicYear !== undefined ? normalizeYear(academicYear, cur.year) : cur.year,
        semester !== undefined ? Math.min(2, Math.max(1, Number(semester) || 1)) : cur.semester,
        campus ? campus.trim() : cur.campus,
        dormBlock !== undefined ? dormBlock.trim() : cur.dorm_block,
        dormRoom !== undefined ? dormRoom.trim() : cur.dorm_room,
        req.user.id
      ]
    );

    return res.json({ user: sanitizeStudent(updated.rows[0]) });
  } catch (error) {
    console.error('UpdateProfile error:', error);
    return res.status(500).json({ error: error.message });
  }
};

// POST /api/auth/google (Verify Google accessToken or idToken, login or onboard new KIOT student)
export const googleAuth = async (req, res) => {
  try {
    const { accessToken, idToken, department, academicYear } = req.body;

    if (!accessToken && !idToken) {
      return res.status(400).json({ error: 'Google token is required.' });
    }

    let googleEmail = '';
    let googleName = '';

    if (accessToken) {
      const infoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      if (!infoRes.ok) {
        return res.status(401).json({ error: 'Invalid or expired Google access token.' });
      }
      const info = await infoRes.json();
      googleEmail = (info.email || '').trim().toLowerCase();
      googleName = (info.name || info.given_name || 'KIOT Student').trim();
    } else if (idToken) {
      const infoRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`
      );
      if (!infoRes.ok) {
        return res.status(401).json({ error: 'Invalid or expired Google ID token.' });
      }
      const info = await infoRes.json();
      googleEmail = (info.email || '').trim().toLowerCase();
      googleName = (info.name || info.given_name || 'KIOT Student').trim();
    }

    if (!googleEmail) {
      return res.status(400).json({ error: 'Google account did not provide an email.' });
    }

    const existing = await pool.query('SELECT * FROM students WHERE LOWER(email) = $1', [
      googleEmail
    ]);

    if (existing.rows.length > 0) {
      const user = sanitizeStudent(existing.rows[0]);
      const token = signToken(user);
      return res.json({ token, user, isNewUser: false });
    }

    // New student via Google — require department selection once before creating account
    if (!department) {
      return res.json({
        needsOnboarding: true,
        googleProfile: {
          email: googleEmail,
          fullName: googleName
        }
      });
    }

    const insertRes = await pool.query(
      `INSERT INTO students (full_name, email, campus, department, year, semester)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        googleName,
        googleEmail,
        'KIOT - Kombolcha',
        department.trim(),
        normalizeYear(academicYear, 1),
        1
      ]
    );

    const user = sanitizeStudent(insertRes.rows[0]);
    const token = signToken(user);
    return res.status(201).json({ token, user, isNewUser: true });
  } catch (error) {
    console.error('Google auth error:', error);
    return res.status(500).json({ error: 'Could not complete Google Sign-In.' });
  }
};

// POST /api/auth/forgot-password (Send reset request to admin Telegram bot)
export const forgotPassword = async (req, res) => {
  try {
    const cleanEmail = (req.body?.email || '').trim().toLowerCase();
    if (!cleanEmail) {
      return res.status(400).json({ error: 'Please enter your email address.' });
    }

    const result = await pool.query(
      'SELECT id, full_name, email, department, year, password_hash FROM students WHERE LOWER(email) = $1',
      [cleanEmail]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'No account found with that email address.' });
    }

    const student = result.rows[0];
    if (!student.password_hash) {
      return res.status(400).json({
        error: "This account was created with Google. Please tap 'Continue with Google' below and choose the email you used to create the account to sign in."
      });
    }

    const tgToken = process.env.TELEGRAM_BOT_TOKEN;
    const tgChatId = process.env.TELEGRAM_CHAT_ID;
    if (tgToken && tgChatId) {
      const msg = [
        '🔑 Password Reset Request',
        `Student: ${student.full_name} (${student.department || 'KIOT'} Y${student.year || 1})`,
        `Email: ${student.email}`,
        '',
        'Reply with a temporary password:',
        `/resetpass ${student.email} Temp1234`
      ].join('\n');

      await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: tgChatId, text: msg })
      }).catch(() => {});
    }

    return res.json({
      message: 'Reset request sent! Contact @Benju_Madridsta on Telegram to get your temporary password.'
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    return res.status(500).json({ error: 'Could not send password reset request.' });
  }
};
