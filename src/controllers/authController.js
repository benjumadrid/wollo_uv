import bcrypt from 'bcryptjs';
import nodemailer from 'nodemailer';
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

const ensureResetColumns = async () => {
  await pool.query(`
    ALTER TABLE students
    ADD COLUMN IF NOT EXISTS reset_code VARCHAR(10),
    ADD COLUMN IF NOT EXISTS reset_expires TIMESTAMP;
  `);
};

// POST /api/auth/forgot-password (Send 6-digit OTP to the student's real email inbox)
export const forgotPassword = async (req, res) => {
  try {
    const cleanEmail = (req.body?.email || '').trim().toLowerCase();
    if (!cleanEmail) {
      return res.status(400).json({ error: 'Please enter your email address.' });
    }

    await ensureResetColumns();

    const result = await pool.query(
      'SELECT id, full_name, email, password_hash FROM students WHERE LOWER(email) = $1',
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

    const emailUser = process.env.EMAIL_USER;
    const emailPass = process.env.EMAIL_PASS;
    if (!emailUser || !emailPass) {
      return res.status(503).json({
        error: 'Email reset service is not configured yet on the server (missing EMAIL_USER / EMAIL_PASS).'
      });
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));
    await pool.query(
      `UPDATE students
       SET reset_code = $1, reset_expires = NOW() + INTERVAL '10 minutes'
       WHERE id = $2`,
      [code, student.id]
    );

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: emailUser, pass: emailPass }
    });

    await transporter.sendMail({
      from: `"KIOT App" <${emailUser}>`,
      to: student.email,
      subject: 'KIOT App — Password Reset Code',
      text: `Hi ${student.full_name || 'Student'},\n\nYour KIOT App password reset code is: ${code}\n\nThis code expires in 10 minutes. If you did not request this, you can safely ignore this email.`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 20px;">
          <h2 style="color: #046C4E; margin-bottom: 8px;">KIOT App Password Reset</h2>
          <p style="color: #334155;">Hi <strong>${student.full_name || 'Student'}</strong>,</p>
          <p style="color: #334155;">Use this 6-digit verification code to reset your password:</p>
          <div style="background: #ECFDF5; border: 1px solid #046C4E; border-radius: 10px; padding: 16px; text-align: center; margin: 18px 0;">
            <span style="font-size: 28px; font-weight: 800; letter-spacing: 6px; color: #046C4E;">${code}</span>
          </div>
          <p style="color: #64748B; font-size: 13px;">This code expires in 10 minutes. Nobody else can see or use this code.</p>
        </div>
      `
    });

    return res.json({
      message: `A 6-digit verification code was sent to ${student.email}. Check your inbox (and Spam folder).`
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    return res.status(500).json({ error: 'Could not send reset code. Please try again.' });
  }
};

// POST /api/auth/reset-password (Verify 6-digit email OTP and set new password)
export const resetPassword = async (req, res) => {
  try {
    const cleanEmail = (req.body?.email || '').trim().toLowerCase();
    const code = String(req.body?.code || '').trim();
    const newPassword = String(req.body?.newPassword || '');

    if (!cleanEmail || !code || !newPassword) {
      return res.status(400).json({ error: 'Email, 6-digit code, and new password are required.' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters.' });
    }

    await ensureResetColumns();

    const result = await pool.query(
      `SELECT id, reset_code, reset_expires
       FROM students
       WHERE LOWER(email) = $1`,
      [cleanEmail]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'No account found with that email.' });
    }

    const student = result.rows[0];
    if (!student.reset_code || student.reset_code !== code) {
      return res.status(400).json({ error: 'Invalid verification code.' });
    }
    if (!student.reset_expires || new Date(student.reset_expires) < new Date()) {
      return res.status(400).json({ error: 'Verification code has expired. Please request a new one.' });
    }

    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(newPassword, salt);
    await pool.query(
      `UPDATE students
       SET password_hash = $1, reset_code = NULL, reset_expires = NULL
       WHERE id = $2`,
      [hash, student.id]
    );

    return res.json({ message: 'Password updated! You can now sign in with your new password.' });
  } catch (error) {
    console.error('Reset password error:', error);
    return res.status(500).json({ error: 'Could not reset password.' });
  }
};
