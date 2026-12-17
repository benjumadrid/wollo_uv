import pool from '../config/db.js';
import fs from 'fs';
import path from 'path';
import { emitLiveUpdate } from '../config/socket.js';
import { notifyAdminNewPost } from '../services/telegramBot.js';

const BLOCKED_TERMS_REGEX = /\b(porn|xxx|sex|nude|naked|nsfw|hentai|fuck|shit|bitch|asshole|dick|pussy|cock|whore|slut|bastard|rape|kill\s*yourself)\b/i;

function hasInappropriateContent(...fields) {
  return fields.some((val) => val && BLOCKED_TERMS_REGEX.test(String(val)));
}

// Get resources with smart filtering
export const getResources = async (req, res) => {
  try {
    const {
      department,
      year,
      semester,
      courseCode,
      resourceType,
      search,
      campus = 'KIOT - Kombolcha'
    } = req.query;

    let queryText = `
      SELECT r.*, s.full_name as uploader_name
      FROM academic_resources r
      LEFT JOIN students s ON r.uploader_id = s.id
      WHERE 1=1
    `;
    const params = [];
    let paramIndex = 1;

    if (department) {
      queryText += ` AND r.department ILIKE $${paramIndex++}`;
      params.push(`%${department}%`);
    }

    if (year) {
      queryText += ` AND r.academic_year = $${paramIndex++}`;
      params.push(Number(year));
    }

    if (semester) {
      queryText += ` AND r.semester = $${paramIndex++}`;
      params.push(Number(semester));
    }

    if (courseCode) {
      queryText += ` AND r.course_code ILIKE $${paramIndex++}`;
      params.push(`%${courseCode}%`);
    }

    if (resourceType) {
      if (resourceType === 'other') {
        queryText += ` AND r.resource_type NOT IN ('past_midterm', 'past_final', 'assignment_quiz', 'summary_notes', 'lab_manual')`;
      } else {
        queryText += ` AND r.resource_type = $${paramIndex++}`;
        params.push(resourceType);
      }
    }

    if (search) {
      queryText += ` AND (r.title ILIKE $${paramIndex} OR r.course_code ILIKE $${paramIndex} OR r.course_title ILIKE $${paramIndex} OR r.resource_type ILIKE $${paramIndex})`;
      params.push(`%${search}%`);
      paramIndex++;
    }

    queryText += ` ORDER BY r.upvotes DESC, r.created_at DESC`;

    const result = await pool.query(queryText, params);
    return res.json(result.rows);
  } catch (error) {
    console.error('Error fetching academic resources:', error);
    return res.status(500).json({ error: error.message });
  }
};

// Upload new resource (supports both real PDF file upload via multer and external Drive/Telegram links)
export const uploadResource = async (req, res) => {
  try {
    const {
      uploaderId = 1,
      title,
      courseCode = '',
      courseTitle = '',
      department,
      academicYear,
      semester,
      resourceType = 'past_midterm',
      fileUrl: bodyFileUrl,
      fileSizeKb: bodyFileSizeKb,
      campus = 'KIOT - Kombolcha'
    } = req.body;

    let finalFileUrl = bodyFileUrl ? bodyFileUrl.trim() : '';
    let finalFileSizeKb = Number(bodyFileSizeKb) || 0;

    const uploadedFile = req.file || req.files?.file?.[0];
    const uploadedImages = req.files?.images || [];

    if (uploadedFile) {
      finalFileUrl = `/public/uploads/vault/${uploadedFile.filename}`;
      finalFileSizeKb = Math.max(1, Math.round(uploadedFile.size / 1024));
    } else if (uploadedImages.length > 0) {
      const urls = uploadedImages.map((f) => `/public/uploads/vault/${f.filename}`);
      finalFileUrl = urls.length === 1 ? urls[0] : JSON.stringify(urls);
      finalFileSizeKb = Math.max(
        1,
        Math.round(uploadedImages.reduce((sum, f) => sum + (f.size || 0), 0) / 1024)
      );
    }

    if (!title || !department || !finalFileUrl) {
      return res.status(400).json({
        error: 'title, department, and either a file or link are required'
      });
    }

    if (hasInappropriateContent(title, courseTitle, courseCode, req.file?.originalname)) {
      if (req.file?.path && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(400).json({
        error: 'Your post contains inappropriate or abusive content and cannot be published.'
      });
    }

    const queryText = `
      WITH inserted AS (
        INSERT INTO academic_resources (
          uploader_id, title, course_code, course_title, department,
          academic_year, semester, resource_type, file_url, file_size_kb, campus
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        RETURNING *
      )
      SELECT i.*, s.full_name as uploader_name
      FROM inserted i
      LEFT JOIN students s ON i.uploader_id = s.id
    `;
    const values = [
      req.user?.id || Number(uploaderId) || 1,
      title.trim(),
      courseCode ? courseCode.trim().toUpperCase() : '',
      courseTitle ? courseTitle.trim() : '',
      department.trim(),
      academicYear === 0 || academicYear === '0' ? 0 : Number(academicYear) || 1,
      Number(semester) || 1,
      String(resourceType || 'past_midterm').trim().slice(0, 50) || 'past_midterm',
      finalFileUrl,
      finalFileSizeKb,
      campus
    ];

    const result = await pool.query(queryText, values);
    emitLiveUpdate('vault:updated', { id: result.rows[0].id });
    notifyAdminNewPost({
      section: 'Academic Vault',
      title: `${title} (${department})`,
      description: `${resourceType} • Year ${academicYear} • Sem ${semester}`,
      filePaths: uploadedImages.map((f) => f.path),
      userId: uploaderId
    });
    return res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error uploading academic resource:', error);
    return res.status(500).json({ error: error.message });
  }
};

// Upvote a resource (strictly 1 vote per student)
let upvoteTableReady = false;
export const upvoteResource = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    if (!upvoteTableReady) {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS vault_upvotes (
          id SERIAL PRIMARY KEY,
          resource_id INT NOT NULL,
          user_id INT NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(resource_id, user_id)
        )
      `);
      upvoteTableReady = true;
    }

    if (userId) {
      const voteInsert = await pool.query(
        `INSERT INTO vault_upvotes (resource_id, user_id)
         VALUES ($1, $2)
         ON CONFLICT (resource_id, user_id) DO NOTHING
         RETURNING id`,
        [id, userId]
      );
      if (voteInsert.rows.length === 0) {
        return res.status(409).json({ error: 'You have already voted this material as helpful.' });
      }
    }

    const result = await pool.query(
      'UPDATE academic_resources SET upvotes = upvotes + 1 WHERE id = $1 RETURNING *',
      [id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Resource not found' });
    }
    return res.json(result.rows[0]);
  } catch (error) {
    console.error('Error upvoting resource:', error);
    return res.status(500).json({ error: error.message });
  }
};

// Track download/open count
export const trackDownload = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      'UPDATE academic_resources SET downloads = downloads + 1 WHERE id = $1 RETURNING *',
      [id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Resource not found' });
    }
    return res.json(result.rows[0]);
  } catch (error) {
    console.error('Error tracking download:', error);
    return res.status(500).json({ error: error.message });
  }
};

// Update a resource (owner only, supports replacing file or link)
export const updateResource = async (req, res) => {
  try {
    const { id } = req.params;
    const existingRes = await pool.query('SELECT * FROM academic_resources WHERE id = $1', [id]);
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ error: 'Resource not found' });
    }
    const existing = existingRes.rows[0];

    if (req.user && Number(existing.uploader_id) !== Number(req.user.id)) {
      return res.status(403).json({ error: 'You can only edit resources you uploaded.' });
    }

    const {
      title,
      courseCode,
      department,
      academicYear,
      semester,
      resourceType,
      fileUrl: bodyFileUrl
    } = req.body;

    let finalFileUrl = existing.file_url;
    let finalFileSizeKb = existing.file_size_kb;

    if (req.file) {
      finalFileUrl = `/public/uploads/vault/${req.file.filename}`;
      finalFileSizeKb = Math.max(1, Math.round(req.file.size / 1024));
      if (existing.file_url && existing.file_url.startsWith('/public/uploads/')) {
        const oldPath = path.join(process.cwd(), existing.file_url.replace(/^\//, ''));
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
    } else if (bodyFileUrl && bodyFileUrl.trim() && bodyFileUrl.trim() !== existing.file_url) {
      finalFileUrl = bodyFileUrl.trim();
      finalFileSizeKb = 0;
    }

    const updatedRes = await pool.query(
      `WITH updated AS (
         UPDATE academic_resources
         SET title = $1,
             course_code = $2,
             department = $3,
             academic_year = $4,
             semester = $5,
             resource_type = $6,
             file_url = $7,
             file_size_kb = $8
         WHERE id = $9
         RETURNING *
       )
       SELECT u.*, s.full_name as uploader_name
       FROM updated u
       LEFT JOIN students s ON u.uploader_id = s.id`,
      [
        title ? title.trim() : existing.title,
        courseCode !== undefined ? courseCode.trim().toUpperCase() : existing.course_code,
        department ? department.trim() : existing.department,
        academicYear !== undefined
          ? academicYear === 0 || academicYear === '0'
            ? 0
            : Number(academicYear) || existing.academic_year
          : existing.academic_year,
        semester !== undefined ? Number(semester) || existing.semester : existing.semester,
        resourceType ? String(resourceType).trim().slice(0, 50) : existing.resource_type,
        finalFileUrl,
        finalFileSizeKb,
        id
      ]
    );

    return res.json(updatedRes.rows[0]);
  } catch (error) {
    console.error('Error updating resource:', error);
    return res.status(500).json({ error: error.message });
  }
};

// Delete a resource (owner only)
export const deleteResource = async (req, res) => {
  try {
    const { id } = req.params;
    const existingRes = await pool.query('SELECT * FROM academic_resources WHERE id = $1', [id]);
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ error: 'Resource not found' });
    }
    const existing = existingRes.rows[0];

    if (req.user && Number(existing.uploader_id) !== Number(req.user.id)) {
      return res.status(403).json({ error: 'You can only delete resources you uploaded.' });
    }

    await pool.query('DELETE FROM academic_resources WHERE id = $1', [id]);

    if (existing.file_url && existing.file_url.startsWith('/public/uploads/')) {
      const diskPath = path.join(process.cwd(), existing.file_url.replace(/^\//, ''));
      if (fs.existsSync(diskPath)) {
        fs.unlinkSync(diskPath);
      }
    }

    emitLiveUpdate('vault:updated', { id: existing.id, action: 'deleted' });
    notifyAdminNewPost({
      section: 'Academic Vault (DELETED)',
      title: `${existing.title} (${existing.department})`,
      userId: existing.uploader_id
    });
    return res.json({ deleted: true, id: existing.id });
  } catch (error) {
    console.error('Error deleting resource:', error);
    return res.status(500).json({ error: error.message });
  }
};
