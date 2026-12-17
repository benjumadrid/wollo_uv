import pool from '../config/db.js';

let tableReady = false;
async function ensureFeedbackTable() {
  if (tableReady) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS feedback (
      id SERIAL PRIMARY KEY,
      user_id INTEGER,
      user_name VARCHAR(150),
      user_email VARCHAR(150),
      category VARCHAR(40) NOT NULL DEFAULT 'Bug',
      screen VARCHAR(60) DEFAULT 'General',
      title VARCHAR(200) NOT NULL,
      description TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
  tableReady = true;
}

export const submitFeedback = async (req, res) => {
  try {
    await ensureFeedbackTable();
    const { category = 'Bug', screen = 'General', title, description } = req.body;

    if (!title || !title.trim() || !description || !description.trim()) {
      return res.status(400).json({ error: 'Title and description are required.' });
    }

    const userId = req.user?.id || null;
    const userName = req.user?.full_name || req.user?.name || 'KIOT Student';
    const userEmail = req.user?.email || '';

    const result = await pool.query(
      `INSERT INTO feedback (user_id, user_name, user_email, category, screen, title, description)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [userId, userName, userEmail, category, screen, title.trim(), description.trim()]
    );

    const tgToken = process.env.TELEGRAM_BOT_TOKEN;
    const tgChatId = process.env.TELEGRAM_CHAT_ID;
    if (tgToken && tgChatId) {
      const icon = category === 'Bug' ? '🐛' : category === 'Feature Idea' ? '💡' : '💬';
      const text = [
        `${icon} *New KIOT ${category}*`,
        `*Section:* ${screen}`,
        `*Title:* ${title.trim()}`,
        `*From:* ${userName}${userEmail ? ` (${userEmail})` : ''}`,
        '',
        description.trim()
      ].join('\n');

      fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: tgChatId,
          text,
          parse_mode: 'Markdown'
        })
      }).catch((e) => console.error('Telegram notify error:', e.message));
    }

    res.status(201).json({
      message: 'Feedback submitted successfully.',
      feedback: result.rows[0]
    });
  } catch (err) {
    console.error('submitFeedback error:', err);
    res.status(500).json({ error: 'Failed to submit feedback.' });
  }
};

export const getFeedback = async (req, res) => {
  try {
    await ensureFeedbackTable();
    const result = await pool.query(
      `SELECT * FROM feedback ORDER BY created_at DESC LIMIT 100`
    );
    res.json({ feedback: result.rows });
  } catch (err) {
    console.error('getFeedback error:', err);
    res.status(500).json({ error: 'Failed to load feedback.' });
  }
};
