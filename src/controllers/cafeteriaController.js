import pool from '../config/db.js';
import { emitLiveUpdate } from '../config/socket.js';

// Get today's menu for the campus
export const getTodayMenu = async (req, res) => {
  try {
    const { campus = 'KIOT - Kombolcha' } = req.query;

    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const todayName = days[new Date().getDay()];

    const queryText = `
      SELECT * FROM cafeteria_menus
      WHERE campus ILIKE $1 AND day_of_week = $2
      ORDER BY 
        CASE 
          WHEN meal_type = 'Breakfast' THEN 1
          WHEN meal_type = 'Lunch' THEN 2
          WHEN meal_type = 'Dinner' THEN 3
          ELSE 4
        END
    `;
    const result = await pool.query(queryText, [`%${campus}%`, todayName]);

    return res.json({
      day: todayName,
      campus,
      meals: result.rows
    });
  } catch (error) {
    console.error('Error fetching today menu:', error);
    return res.status(500).json({ error: error.message });
  }
};

// Get full week menu schedule
export const getWeeklyMenu = async (req, res) => {
  try {
    const { campus = 'KIOT - Kombolcha' } = req.query;
    const queryText = `
      SELECT * FROM cafeteria_menus
      WHERE campus ILIKE $1
      ORDER BY day_of_week, 
        CASE 
          WHEN meal_type = 'Breakfast' THEN 1
          WHEN meal_type = 'Lunch' THEN 2
          WHEN meal_type = 'Dinner' THEN 3
        END
    `;
    const result = await pool.query(queryText, [`%${campus}%`]);
    return res.json(result.rows);
  } catch (error) {
    console.error('Error fetching weekly menu:', error);
    return res.status(500).json({ error: error.message });
  }
};

// Get current crowd status of the cafeteria line
export const getCrowdStatus = async (req, res) => {
  try {
    const { campus = 'KIOT - Kombolcha' } = req.query;

    // Get reports from the last 1 hour (up to 20) for majority vote
    const queryText = `
      SELECT crowd_level, reported_at
      FROM cafeteria_crowd_reports
      WHERE campus ILIKE $1 AND reported_at >= NOW() - INTERVAL '1 hour'
      ORDER BY reported_at DESC
      LIMIT 20
    `;
    const result = await pool.query(queryText, [`%${campus}%`]);

    if (result.rows.length === 0) {
      return res.json({
        campus,
        status: 'moderate',
        label: 'መደበኛ / ያልታወቀ ሰልፍ',
        votes: { light: 0, moderate: 0, packed: 0 },
        recentReportsCount: 0,
        lastReported: null
      });
    }

    const votes = { light: 0, moderate: 0, packed: 0 };
    for (const row of result.rows) {
      if (votes[row.crowd_level] !== undefined) {
        votes[row.crowd_level] += 1;
      }
    }

    // Majority winner (tie-breaker: most recent report)
    const latest = result.rows[0];
    let winner = latest.crowd_level;
    let maxVotes = votes[winner] || 0;
    for (const key of ['light', 'moderate', 'packed']) {
      if (votes[key] > maxVotes) {
        maxVotes = votes[key];
        winner = key;
      }
    }

    let label = 'አጭር ሰልፍ (< 2 ደቂቃ)';
    if (winner === 'moderate') label = 'መካከለኛ ሰልፍ (2 - 5 ደቂቃ)';
    if (winner === 'packed') label = 'ረጅም ሰልፍ (5 - 10 ደቂቃ)';

    let myVote = null;
    if (req.user?.id) {
      const myRes = await pool.query(
        `SELECT crowd_level FROM cafeteria_crowd_reports
         WHERE campus ILIKE $1 AND student_id = $2 AND reported_at >= NOW() - INTERVAL '1 hour'
         ORDER BY reported_at DESC LIMIT 1`,
        [`%${campus}%`, req.user.id]
      );
      if (myRes.rows.length > 0) {
        myVote = myRes.rows[0].crowd_level;
      }
    }

    return res.json({
      campus,
      status: winner,
      label,
      votes,
      myVote,
      recentReportsCount: result.rows.length,
      lastReported: latest.reported_at
    });
  } catch (error) {
    console.error('Error fetching crowd status:', error);
    return res.status(500).json({ error: error.message });
  }
};

// Report crowd status (1 vote per student per hour)
export const reportCrowdStatus = async (req, res) => {
  try {
    const { campus = 'KIOT - Kombolcha', crowdLevel } = req.body;
    const studentId = req.user?.id || null;

    if (!crowdLevel || !['light', 'moderate', 'packed'].includes(crowdLevel)) {
      return res.status(400).json({ error: 'crowdLevel must be "light", "moderate", or "packed"' });
    }

    if (studentId) {
      const existing = await pool.query(
        `SELECT id, crowd_level FROM cafeteria_crowd_reports
         WHERE campus ILIKE $1 AND student_id = $2 AND reported_at >= NOW() - INTERVAL '1 hour'
         ORDER BY reported_at DESC LIMIT 1`,
        [`%${campus}%`, studentId]
      );

      if (existing.rows.length > 0) {
        if (existing.rows[0].crowd_level === crowdLevel) {
          return res.status(200).json({
            alreadyVoted: true,
            myVote: crowdLevel,
            message: 'You already voted in this hour (1 vote per student).'
          });
        }
        const updated = await pool.query(
          `UPDATE cafeteria_crowd_reports
           SET crowd_level = $1, reported_at = NOW()
           WHERE id = $2
           RETURNING *`,
          [crowdLevel, existing.rows[0].id]
        );
        emitLiveUpdate('gibbi:crowd_updated', { campus });
        return res.status(200).json({
          updated: true,
          myVote: crowdLevel,
          message: 'Your Gibbi line vote was updated!',
          report: updated.rows[0]
        });
      }
    }

    const queryText = `
      INSERT INTO cafeteria_crowd_reports (campus, crowd_level, student_id)
      VALUES ($1, $2, $3)
      RETURNING *
    `;
    const result = await pool.query(queryText, [campus, crowdLevel, studentId]);
    emitLiveUpdate('gibbi:crowd_updated', { campus });

    return res.status(201).json({
      myVote: crowdLevel,
      message: 'Thanks for updating the Gibbi line status!',
      report: result.rows[0]
    });
  } catch (error) {
    console.error('Error reporting crowd status:', error);
    return res.status(500).json({ error: error.message });
  }
};
