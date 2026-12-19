import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import http from 'http';
import { fileURLToPath } from 'url';
import apiRoutes from './routes/api.js';
import { testDbConnection } from './config/db.js';
import { initializeDatabase } from './config/initDb.js';
import { initSocket } from './config/socket.js';
import { startTelegramAdminBot } from './services/telegramBot.js';
import { startPublicDistributionBot } from './services/publicBot.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/public', express.static(path.join(__dirname, '../public')));

// Root Status
app.get('/', (req, res) => {
  res.json({
    message: '🎓 Wollo University (KIOT & Dessie) Student Companion API',
    status: 'online',
    campuses: ['KIOT - Kombolcha Institute of Technology', 'Dessie Main Campus'],
    modules: {
      academics: {
        gradingScale: 'GET /api/grades/scale',
        whatIfCalculator: 'POST /api/grades/what-if',
        semesterGpa: 'POST /api/grades/calculate-gpa',
        courses: 'GET /api/courses',
        syllabusAiParser: 'POST /api/syllabus/parse'
      },
      academicVault: {
        listResources: 'GET /api/vault/resources?department=Software%20Engineering&year=3',
        upload: 'POST /api/vault/resources',
        upvote: 'POST /api/vault/resources/:id/upvote'
      },
      lostAndFound: {
        browse: 'GET /api/lost-found?campus=KIOT',
        report: 'POST /api/lost-found',
        resolve: 'PATCH /api/lost-found/:id/resolve'
      },
      cafeteriaGibbi: {
        todayMenu: 'GET /api/cafeteria/today?campus=KIOT',
        weekSchedule: 'GET /api/cafeteria/week',
        crowdLineStatus: 'GET /api/cafeteria/crowd',
        reportLine: 'POST /api/cafeteria/crowd'
      },
      dormMaintenance: {
        myTickets: 'GET /api/dorm/tickets?studentId=1',
        newTicket: 'POST /api/dorm/tickets',
        updateStatus: 'PATCH /api/dorm/tickets/:id'
      }
    }
  });
});

// API Routes
app.use('/api', apiRoutes);

// Public Privacy Policy Page (for Google OAuth Consent Screen)
app.get('/privacy', (req, res) => {
  res.send(`<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width, initial-scale=1.0"/><title>KIOT App Privacy Policy</title></head>
<body style="font-family:sans-serif;max-width:680px;margin:40px auto;padding:0 18px;color:#1e293b;line-height:1.6;">
  <h1 style="color:#046C4E;">KIOT App Privacy Policy</h1>
  <p>KIOT App (for Wollo University — Kombolcha Institute of Technology students) collects only your name, email address, department, and academic year to provide grade predictions, Academic Vault access, and Lost & Found campus services.</p>
  <p>We never sell or share your personal data with third parties. Passwords are encrypted and never visible to anyone.</p>
  <p>Contact: benjaminhabtamu341@gmail.com</p>
</body>
</html>`);
});

// Public Interactive Download Page
app.get('/download', (req, res) => {
  const apkUrl = 'https://expo.dev/artifacts/eas/EeSeZDZvE_--BR8M-q5K0ZLezlyce-xz4VjYg59KhWQ.apk';
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>KIOT App — Free Download for Wollo University Students</title>
  <meta property="og:title" content="KIOT App — Wollo University (KIOT)" />
  <meta property="og:description" content="Grade Predictor & Wollo SGPA, Academic Vault, and Lost & Found Campus Hub — Free for KIOT Students." />
  <meta property="og:image" content="https://wollo-uv.onrender.com/public/kiot-poster.png" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: linear-gradient(160deg, #046C4E 0%, #034D38 100%);
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 20px 16px;
      color: #fff;
    }
    .card {
      max-width: 420px;
      width: 100%;
      background: #fff;
      border-radius: 24px;
      overflow: hidden;
      box-shadow: 0 24px 48px rgba(0,0,0,0.28);
    }
    .poster {
      width: 100%;
      display: block;
    }
    .actions {
      padding: 18px 18px 22px;
      background: #f8fafc;
      text-align: center;
    }
    .btn {
      display: block;
      width: 100%;
      background: #046C4E;
      color: #fff;
      text-decoration: none;
      font-weight: 800;
      font-size: 16px;
      padding: 16px 20px;
      border-radius: 14px;
      box-shadow: 0 8px 20px rgba(4,108,78,0.3);
    }
    .btn:active { transform: scale(0.98); }
    .note {
      margin-top: 10px;
      font-size: 12.5px;
      color: #64748b;
    }
  </style>
</head>
<body>
  <div class="card">
    <img class="poster" src="/public/kiot-poster.png" alt="KIOT App Poster" />
    <div class="actions">
      <a class="btn" href="${apkUrl}">⬇ Download KIOT App Free (.APK)</a>
      <p class="note">Android • Free for Wollo University (KIOT) Students</p>
    </div>
  </div>
</body>
</html>`);
});

const httpServer = http.createServer(app);
initSocket(httpServer);

// Start server
httpServer.listen(PORT, '0.0.0.0', async () => {
  console.log(`=============================================================`);
  console.log(`🚀 Wollo UV (KIOT & Dessie) Backend running on port ${PORT}`);
  console.log(`👉 API Root: http://localhost:${PORT}/`);
  console.log(`=============================================================`);

  if (process.env.DATABASE_URL && !process.env.DATABASE_URL.includes('your_password')) {
    const dbStatus = await testDbConnection();
    if (dbStatus.success) {
      await initializeDatabase();
      startTelegramAdminBot();
      startPublicDistributionBot();
    }
  } else {
    console.log(`⚠️ DATABASE_URL is not configured in .env.`);
  }
});
