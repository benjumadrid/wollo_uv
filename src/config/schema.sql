-- Wollo University Student Database Schema for Neon PostgreSQL
-- Specifically customized for KIOT (Kombolcha Institute of Technology) and Dessie Campus

-- 1. Students Profile
CREATE TABLE IF NOT EXISTS students (
  id SERIAL PRIMARY KEY,
  student_id VARCHAR(50) UNIQUE,
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(100),
  password_hash TEXT,
  campus VARCHAR(50) DEFAULT 'KIOT - Kombolcha', -- 'KIOT - Kombolcha' or 'Dessie'
  department VARCHAR(100), -- e.g. 'Software Engineering', 'Computer Science', 'Mechanical Engineering', etc.
  year INT DEFAULT 1,
  semester INT DEFAULT 1,
  dorm_block VARCHAR(30),
  dorm_room VARCHAR(20),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Courses
CREATE TABLE IF NOT EXISTS courses (
  id SERIAL PRIMARY KEY,
  student_id INT REFERENCES students(id) ON DELETE CASCADE,
  course_code VARCHAR(30) NOT NULL,
  course_title VARCHAR(150) NOT NULL,
  ects NUMERIC(4, 1) DEFAULT 5.0,
  instructor_name VARCHAR(100),
  instructor_email VARCHAR(100),
  continuous_weight NUMERIC(5, 2) DEFAULT 50.0,
  final_weight NUMERIC(5, 2) DEFAULT 50.0,
  final_exam_mark NUMERIC(5, 2),
  total_mark NUMERIC(5, 2),
  letter_grade VARCHAR(5),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Course Assessments (Quizzes, Assignments, Midterms, Labs)
CREATE TABLE IF NOT EXISTS assessments (
  id SERIAL PRIMARY KEY,
  course_id INT REFERENCES courses(id) ON DELETE CASCADE,
  title VARCHAR(150) NOT NULL,
  category VARCHAR(50) DEFAULT 'assignment', -- 'quiz', 'test', 'assignment', 'midterm', 'project', 'lab', 'final'
  max_weight NUMERIC(5, 2) NOT NULL,
  score_obtained NUMERIC(5, 2),
  due_date TIMESTAMP,
  is_completed BOOLEAN DEFAULT FALSE,
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =========================================================================
-- FEATURE 1: WOLLO ACADEMIC VAULT (Past Midterms, Slides, Summaries, Labs)
-- =========================================================================
CREATE TABLE IF NOT EXISTS academic_resources (
  id SERIAL PRIMARY KEY,
  uploader_id INT REFERENCES students(id) ON DELETE SET NULL,
  title VARCHAR(200) NOT NULL,
  course_code VARCHAR(30) NOT NULL,
  course_title VARCHAR(150),
  department VARCHAR(100) NOT NULL,
  academic_year INT NOT NULL, -- 1st, 2nd, 3rd, 4th, 5th year
  semester INT NOT NULL,      -- Semester 1 or 2
  resource_type VARCHAR(50) NOT NULL, -- 'past_midterm', 'past_final', 'lecture_slides', 'lab_manual', 'summary_notes'
  file_url TEXT NOT NULL,
  file_size_kb INT DEFAULT 1024,
  upvotes INT DEFAULT 0,
  downloads INT DEFAULT 0,
  campus VARCHAR(50) DEFAULT 'KIOT - Kombolcha',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =========================================================================
-- FEATURE 2: CAMPUS LOST & FOUND (IDs, ATM Cards, Keys, Calculators)
-- =========================================================================
CREATE TABLE IF NOT EXISTS lost_and_found (
  id SERIAL PRIMARY KEY,
  reporter_id INT REFERENCES students(id) ON DELETE SET NULL,
  item_name VARCHAR(150) NOT NULL,
  category VARCHAR(50) NOT NULL, -- 'id_card', 'atm_card', 'keys', 'electronics', 'books_notes', 'clothing', 'other'
  type VARCHAR(20) NOT NULL,     -- 'lost' or 'found'
  campus VARCHAR(50) DEFAULT 'KIOT - Kombolcha',
  location VARCHAR(150) NOT NULL, -- e.g. 'KIOT Library Ground Floor', 'Block 04 Hall 102', 'Gibbi Cafe'
  description TEXT,
  image_url TEXT,
  contact_info VARCHAR(150) NOT NULL, -- Phone / Telegram username
  is_resolved BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =========================================================================
-- FEATURE 3: CAFETERIA ("GIBBI") MEAL SCHEDULE & FASTING (TSOM) BOARD
-- =========================================================================
CREATE TABLE IF NOT EXISTS cafeteria_menus (
  id SERIAL PRIMARY KEY,
  campus VARCHAR(50) DEFAULT 'KIOT - Kombolcha',
  day_of_week VARCHAR(20) NOT NULL, -- 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'
  meal_type VARCHAR(20) NOT NULL,   -- 'Breakfast', 'Lunch', 'Dinner'
  meal_name VARCHAR(150) NOT NULL,  -- e.g. 'Enjera with Shiro Wot', 'Enjera with Doro/Sega', 'Kinche with Tea'
  is_fasting BOOLEAN DEFAULT TRUE,  -- Fasting / Non-fasting
  fasting_alternative VARCHAR(150), -- e.g. 'Misir Wot / Dinich Wot'
  serving_time VARCHAR(50),         -- e.g. '11:30 AM - 1:30 PM'
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS cafeteria_crowd_reports (
  id SERIAL PRIMARY KEY,
  campus VARCHAR(50) DEFAULT 'KIOT - Kombolcha',
  crowd_level VARCHAR(20) NOT NULL, -- 'light' (short line), 'moderate' (normal line), 'packed' (long line)
  reported_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =========================================================================
-- FEATURE 4: DORMITORY MAINTENANCE & PROCTOR TICKET SYSTEM
-- =========================================================================
CREATE TABLE IF NOT EXISTS dorm_maintenance_tickets (
  id SERIAL PRIMARY KEY,
  student_id INT REFERENCES students(id) ON DELETE CASCADE,
  campus VARCHAR(50) DEFAULT 'KIOT - Kombolcha',
  block_number VARCHAR(30) NOT NULL, -- e.g. 'Block 14 (KIOT)', 'Block 08', 'Girls Dorm Block 02'
  room_number VARCHAR(20) NOT NULL,  -- e.g. 'Room 208'
  issue_type VARCHAR(50) NOT NULL,   -- 'electricity_socket', 'water_plumbing', 'broken_door_lock', 'bed_locker', 'window_glass'
  title VARCHAR(150) NOT NULL,
  description TEXT,
  photo_url TEXT,
  priority VARCHAR(20) DEFAULT 'medium', -- 'low', 'medium', 'high', 'emergency'
  status VARCHAR(30) DEFAULT 'submitted', -- 'submitted', 'assigned', 'in_progress', 'resolved'
  proctor_response TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  resolved_at TIMESTAMP
);
