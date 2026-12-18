import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';

// Grading & Syllabus Controllers
import {
  getScale,
  calculateCourse,
  calculateGpa,
  whatIf
} from '../controllers/gradeController.js';
import {
  getCourses,
  createCourse,
  getCourseDetails,
  addAssessment,
  updateAssessment
} from '../controllers/courseController.js';
import { parseSyllabus } from '../controllers/syllabusController.js';

// Features 1 to 4 Controllers
import {
  getResources,
  uploadResource,
  upvoteResource,
  trackDownload,
  updateResource,
  deleteResource
} from '../controllers/academicVaultController.js';
import {
  register,
  login,
  googleAuth,
  forgotPassword,
  resetPassword,
  getMe,
  updateProfile
} from '../controllers/authController.js';
import { requireAuth, optionalAuth } from '../middleware/authMiddleware.js';
import {
  getLostFoundItems,
  reportItem,
  markItemResolved,
  updateLostFoundItem,
  deleteLostFoundItem
} from '../controllers/lostFoundController.js';
import {
  getTodayMenu,
  getWeeklyMenu,
  getCrowdStatus,
  reportCrowdStatus
} from '../controllers/cafeteriaController.js';
import {
  getTickets,
  createTicket,
  updateTicketStatus
} from '../controllers/dormController.js';

import { testDbConnection } from '../config/db.js';
import { KIOT_CAMPUS_CONFIG } from '../config/kiotCampusConfig.js';

const router = express.Router();

// Setup Multer for syllabus file uploads
const uploadDir = 'uploads/';
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 } // 15MB
});

// Setup Multer for Academic Vault real PDF/document uploads (served statically under /public/uploads/vault)
const vaultUploadDir = path.join('public', 'uploads', 'vault');
if (!fs.existsSync(vaultUploadDir)) {
  fs.mkdirSync(vaultUploadDir, { recursive: true });
}

const vaultStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, vaultUploadDir),
  filename: (req, file, cb) => {
    const safeBase = path
      .basename(file.originalname, path.extname(file.originalname))
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 40);
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e6);
    const ext = path.extname(file.originalname) || '.pdf';
    cb(null, `${safeBase}-${uniqueSuffix}${ext}`);
  }
});

const vaultUpload = multer({
  storage: vaultStorage,
  limits: { fileSize: 35 * 1024 * 1024 } // 35MB
});

// Setup Multer for Lost & Found photo-only uploads (no videos)
const lfUploadDir = path.join('public', 'uploads', 'lost_found');
if (!fs.existsSync(lfUploadDir)) {
  fs.mkdirSync(lfUploadDir, { recursive: true });
}

const lfStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, lfUploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, `lf-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`);
  }
});

const lfUpload = multer({
  storage: lfStorage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only picture files (JPG, PNG, WEBP) are allowed. Videos are not permitted.'));
    }
  }
});

// Database health check
router.get('/db-test', async (req, res) => {
  const result = await testDbConnection();
  if (result.success) {
    return res.json({ status: 'connected', details: result.data });
  } else {
    return res.status(500).json({ status: 'failed', error: result.error });
  }
});

// KIOT Campus Configuration (Dorms, Departments, Hotspots)
router.get('/kiot/config', (req, res) => {
  return res.json(KIOT_CAMPUS_CONFIG);
});

// --- CORE: Wollo Grading & Course Schedule ---
router.get('/grades/scale', getScale);
router.post('/grades/calculate-course', calculateCourse);
router.post('/grades/calculate-gpa', calculateGpa);
router.post('/grades/what-if', whatIf);

router.get('/courses', getCourses);
router.post('/courses', createCourse);
router.get('/courses/:id', getCourseDetails);
router.post('/courses/:courseId/assessments', addAssessment);
router.patch('/assessments/:assessmentId', updateAssessment);

router.post('/syllabus/parse', upload.single('syllabus'), parseSyllabus);

// --- AUTHENTICATION & STUDENT PROFILE ---
router.post('/auth/register', register);
router.post('/auth/login', login);
router.post('/auth/google', googleAuth);
router.post('/auth/forgot-password', forgotPassword);
router.post('/auth/reset-password', resetPassword);
router.get('/auth/me', requireAuth, getMe);
router.patch('/auth/profile', requireAuth, updateProfile);

// --- FEATURE 1: Wollo Academic Vault (Past Exams, Slides, Summaries) ---
const vaultUploadFields = vaultUpload.fields([
  { name: 'file', maxCount: 1 },
  { name: 'images', maxCount: 5 }
]);

router.get('/vault/resources', getResources);
router.post('/vault/resources', optionalAuth, vaultUploadFields, uploadResource);
router.patch('/vault/resources/:id', requireAuth, vaultUploadFields, updateResource);
router.post('/vault/resources/:id/upvote', optionalAuth, upvoteResource);
router.post('/vault/resources/:id/download', trackDownload);
router.delete('/vault/resources/:id', requireAuth, deleteResource);

// --- FEATURE 2: Campus Lost & Found Hub ---
router.get('/lost-found', getLostFoundItems);
const lfUploadFields = lfUpload.fields([
  { name: 'images', maxCount: 5 },
  { name: 'image', maxCount: 1 }
]);

router.post('/lost-found', lfUploadFields, reportItem);
router.patch('/lost-found/:id/resolve', requireAuth, markItemResolved);
router.patch('/lost-found/:id', requireAuth, lfUploadFields, updateLostFoundItem);
router.delete('/lost-found/:id', requireAuth, deleteLostFoundItem);

// --- FEATURE 3: Cafeteria (Gibbi) Meal Board & Crowd Meter ---
router.get('/cafeteria/today', getTodayMenu);
router.get('/cafeteria/week', getWeeklyMenu);
router.get('/cafeteria/crowd', optionalAuth, getCrowdStatus);
router.post('/cafeteria/crowd', optionalAuth, reportCrowdStatus);

// --- FEATURE 4: Dorm Maintenance & Proctor Ticket System ---
router.get('/dorm/tickets', optionalAuth, getTickets);
router.post('/dorm/tickets', optionalAuth, createTicket);
router.patch('/dorm/tickets/:id', requireAuth, updateTicketStatus);

import { submitFeedback, getFeedback } from '../controllers/feedbackController.js';

// --- FEATURE 5: Student Bug Reports & Feedback ---
router.post('/feedback', optionalAuth, submitFeedback);
router.get('/feedback', getFeedback);

// --- App Version & Maintenance Check ---
router.get('/app-version', (req, res) => {
  res.json({
    latestVersion: process.env.LATEST_APP_VERSION || '1.0.0',
    downloadUrl:
      process.env.APP_DOWNLOAD_URL ||
      `${req.protocol}://${req.get('host')}/public/apps/kiot-app.apk`,
    notes: 'New features and improvements for KIOT students.',
    maintenance: process.env.MAINTENANCE_MODE === 'true',
    maintenanceMessage:
      process.env.MAINTENANCE_MESSAGE ||
      'We are doing a big maintenance update. You will get the app back soon!'
  });
});

// --- Student Cloud Sync (Grades across devices) ---
let syncTableReady = false;
async function ensureSyncTable() {
  if (syncTableReady) return;
  const { default: pool } = await import('../config/db.js');
  await pool.query(`
    CREATE TABLE IF NOT EXISTS student_sync_data (
      student_id INT PRIMARY KEY,
      predictor_courses JSONB DEFAULT '[]'::jsonb,
      gpa_courses JSONB DEFAULT '[]'::jsonb,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
  syncTableReady = true;
}

router.get('/student/sync', requireAuth, async (req, res) => {
  try {
    await ensureSyncTable();
    const { default: pool } = await import('../config/db.js');
    const result = await pool.query(
      'SELECT predictor_courses, gpa_courses FROM student_sync_data WHERE student_id = $1',
      [req.user.id]
    );
    if (result.rows.length === 0) {
      return res.json({ predictor_courses: [], gpa_courses: [] });
    }
    return res.json(result.rows[0]);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.put('/student/sync', requireAuth, async (req, res) => {
  try {
    await ensureSyncTable();
    const { default: pool } = await import('../config/db.js');
    const { predictor_courses, gpa_courses } = req.body;
    await pool.query(
      `INSERT INTO student_sync_data (student_id, predictor_courses, gpa_courses, updated_at)
       VALUES ($1, COALESCE($2::jsonb, '[]'::jsonb), COALESCE($3::jsonb, '[]'::jsonb), CURRENT_TIMESTAMP)
       ON CONFLICT (student_id) DO UPDATE SET
         predictor_courses = COALESCE($2::jsonb, student_sync_data.predictor_courses),
         gpa_courses = COALESCE($3::jsonb, student_sync_data.gpa_courses),
         updated_at = CURRENT_TIMESTAMP`,
      [
        req.user.id,
        predictor_courses !== undefined ? JSON.stringify(predictor_courses) : null,
        gpa_courses !== undefined ? JSON.stringify(gpa_courses) : null
      ]
    );
    return res.json({ synced: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
