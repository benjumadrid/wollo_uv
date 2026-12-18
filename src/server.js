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
    }
  } else {
    console.log(`⚠️ DATABASE_URL is not configured in .env.`);
  }
});
