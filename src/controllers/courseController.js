import pool from '../config/db.js';
import { getGradeFromMark } from '../services/wolloGradingService.js';

// Get all courses with their total score
export const getCourses = async (req, res) => {
  try {
    const studentId = req.query.studentId || 1;
    const queryText = `
      SELECT c.*, 
        COALESCE(SUM(a.score_obtained), 0) AS continuous_score_obtained,
        COALESCE(SUM(a.max_weight), 0) AS continuous_weight_recorded
      FROM courses c
      LEFT JOIN assessments a ON c.id = a.course_id
      WHERE c.student_id = $1
      GROUP BY c.id
      ORDER BY c.created_at DESC
    `;
    const result = await pool.query(queryText, [studentId]);
    return res.json(result.rows);
  } catch (error) {
    console.error('Error fetching courses:', error);
    return res.status(500).json({ error: error.message });
  }
};

// Create a new course
export const createCourse = async (req, res) => {
  try {
    const {
      studentId = 1,
      courseCode,
      courseTitle,
      ects = 5.0,
      instructorName,
      instructorEmail,
      continuousWeight = 50.0,
      finalWeight = 50.0
    } = req.body;

    if (!courseCode || !courseTitle) {
      return res.status(400).json({ error: 'courseCode and courseTitle are required' });
    }

    const queryText = `
      INSERT INTO courses (
        student_id, course_code, course_title, ects, 
        instructor_name, instructor_email, continuous_weight, final_weight
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `;
    const values = [
      studentId, courseCode, courseTitle, ects,
      instructorName, instructorEmail, continuousWeight, finalWeight
    ];

    const result = await pool.query(queryText, values);
    return res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error creating course:', error);
    return res.status(500).json({ error: error.message });
  }
};

// Get single course with all assessments
export const getCourseDetails = async (req, res) => {
  try {
    const { id } = req.params;

    const courseRes = await pool.query('SELECT * FROM courses WHERE id = $1', [id]);
    if (courseRes.rows.length === 0) {
      return res.status(404).json({ error: 'Course not found' });
    }

    const course = courseRes.rows[0];
    const assessRes = await pool.query(
      'SELECT * FROM assessments WHERE course_id = $1 ORDER BY due_date ASC, id ASC',
      [id]
    );

    const assessments = assessRes.rows;
    const continuousTotalEarned = assessments.reduce((sum, a) => sum + (Number(a.score_obtained) || 0), 0);
    const finalMark = Number(course.final_exam_mark) || 0;
    const totalMark = continuousTotalEarned + finalMark;
    const gradeInfo = getGradeFromMark(totalMark);

    return res.json({
      course,
      assessments,
      summary: {
        continuousTotalEarned,
        finalExamMark: finalMark,
        totalMark,
        currentGrade: gradeInfo
      }
    });
  } catch (error) {
    console.error('Error fetching course details:', error);
    return res.status(500).json({ error: error.message });
  }
};

// Add assessment to course
export const addAssessment = async (req, res) => {
  try {
    const { courseId } = req.params;
    const { title, category = 'assignment', maxWeight, scoreObtained, dueDate, notes } = req.body;

    if (!title || maxWeight === undefined) {
      return res.status(400).json({ error: 'title and maxWeight are required' });
    }

    const queryText = `
      INSERT INTO assessments (course_id, title, category, max_weight, score_obtained, due_date, notes)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `;
    const values = [courseId, title, category, maxWeight, scoreObtained, dueDate, notes];
    const result = await pool.query(queryText, values);

    return res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error adding assessment:', error);
    return res.status(500).json({ error: error.message });
  }
};

// Update assessment score or status
export const updateAssessment = async (req, res) => {
  try {
    const { assessmentId } = req.params;
    const { scoreObtained, isCompleted } = req.body;

    const queryText = `
      UPDATE assessments
      SET 
        score_obtained = COALESCE($1, score_obtained),
        is_completed = COALESCE($2, is_completed)
      WHERE id = $3
      RETURNING *
    `;
    const result = await pool.query(queryText, [scoreObtained, isCompleted, assessmentId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Assessment not found' });
    }

    return res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating assessment:', error);
    return res.status(500).json({ error: error.message });
  }
};
