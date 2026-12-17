import pool from '../config/db.js';
import { emitLiveUpdate } from '../config/socket.js';

// Get student's tickets or all tickets for proctor/admin
export const getTickets = async (req, res) => {
  try {
    const { studentId, campus = 'KIOT - Kombolcha', status } = req.query;
    const isProctor = req.user?.role === 'proctor' || req.user?.role === 'admin';

    let queryText = `
      SELECT t.*, s.full_name, s.email as student_email, s.student_id as student_code
      FROM dorm_maintenance_tickets t
      LEFT JOIN students s ON t.student_id = s.id
      WHERE 1=1
    `;
    const params = [];
    let paramIndex = 1;

    if (!isProctor && studentId) {
      queryText += ` AND t.student_id = $${paramIndex++}`;
      params.push(studentId);
    }

    if (campus) {
      queryText += ` AND t.campus ILIKE $${paramIndex++}`;
      params.push(`%${campus}%`);
    }

    if (status) {
      queryText += ` AND t.status = $${paramIndex++}`;
      params.push(status);
    }

    queryText += ` ORDER BY t.created_at DESC`;

    const result = await pool.query(queryText, params);
    return res.json(result.rows);
  } catch (error) {
    console.error('Error fetching dorm tickets:', error);
    return res.status(500).json({ error: error.message });
  }
};

// Create a new maintenance ticket
export const createTicket = async (req, res) => {
  try {
    const {
      studentId = 1,
      campus = 'KIOT - Kombolcha',
      blockNumber,
      roomNumber,
      issueType = 'electricity_socket',
      title,
      description,
      photoUrl,
      priority = 'medium'
    } = req.body;

    if (!blockNumber || !roomNumber || !title) {
      return res.status(400).json({ error: 'blockNumber, roomNumber, and title are required' });
    }

    const queryText = `
      INSERT INTO dorm_maintenance_tickets (
        student_id, campus, block_number, room_number, issue_type, title, description, photo_url, priority
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `;
    const values = [
      studentId, campus, blockNumber, roomNumber, issueType, title, description, photoUrl, priority
    ];

    const result = await pool.query(queryText, values);
    emitLiveUpdate('dorm:updated', { studentId });
    return res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error creating dorm ticket:', error);
    return res.status(500).json({ error: error.message });
  }
};

// Update ticket status (proctor / technician response)
export const updateTicketStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, proctorResponse } = req.body;

    if (req.user && req.user.role !== 'proctor' && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Only KIOT Proctors can update dorm repair status.' });
    }

    let queryText = `
      UPDATE dorm_maintenance_tickets
      SET 
        status = COALESCE($1, status),
        proctor_response = COALESCE($2, proctor_response),
        resolved_at = CASE WHEN $1 IN ('fixed', 'resolved') THEN NOW() ELSE resolved_at END
      WHERE id = $3
      RETURNING *
    `;
    const result = await pool.query(queryText, [status, proctorResponse, id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Ticket not found' });
    }

    emitLiveUpdate('dorm:updated', { id: result.rows[0].id });
    return res.json({ message: 'Ticket updated successfully', ticket: result.rows[0] });
  } catch (error) {
    console.error('Error updating ticket status:', error);
    return res.status(500).json({ error: error.message });
  }
};
