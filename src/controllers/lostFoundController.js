import pool from '../config/db.js';
import fs from 'fs';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { emitLiveUpdate } from '../config/socket.js';
import { notifyAdminNewPost } from '../services/telegramBot.js';

const BLOCKED_TERMS_REGEX = /\b(porn|xxx|sex|nude|naked|nsfw|hentai|fuck|shit|bitch|asshole|dick|pussy|cock|whore|slut|bastard|rape|kill\s*yourself)\b/i;

function hasInappropriateContent(...fields) {
  return fields.some((val) => val && BLOCKED_TERMS_REGEX.test(String(val)));
}

const isImageSafeWithGemini = async (filePath, mimeType) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return { safe: true, skipped: true };
  }
  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
    const imgBytes = fs.readFileSync(filePath).toString('base64');
    const result = await model.generateContent([
      {
        inlineData: {
          data: imgBytes,
          mimeType: mimeType || 'image/jpeg'
        }
      },
      'Is this image safe for a university Lost & Found board? Reply ONLY with "SAFE" if it is a normal photo of an item/object/ID/place, or "UNSAFE" if it contains any nudity, sexual content, violence, gore, or abusive imagery.'
    ]);
    const text = (result.response?.text() || '').trim().toUpperCase();
    if (text.includes('UNSAFE')) {
      return { safe: false };
    }
    return { safe: true };
  } catch (err) {
    console.log('Gemini safety check note:', err.message);
    return { safe: true };
  }
};

// Get Lost & Found items with filtering
export const getLostFoundItems = async (req, res) => {
  try {
    const { category, type, campus = 'KIOT - Kombolcha', search, status } = req.query;

    let queryText = `
      SELECT lf.*, s.full_name as reporter_name
      FROM lost_and_found lf
      LEFT JOIN students s ON lf.reporter_id = s.id
      WHERE 1=1
    `;
    const params = [];
    let paramIndex = 1;

    if (category) {
      queryText += ` AND lf.category = $${paramIndex++}`;
      params.push(category);
    }

    if (type) {
      queryText += ` AND lf.type = $${paramIndex++}`;
      params.push(type);
    }

    if (status !== 'all') {
      queryText += ` AND lf.is_resolved = false`;
    }

    if (campus) {
      queryText += ` AND lf.campus ILIKE $${paramIndex++}`;
      params.push(`%${campus}%`);
    }

    if (search) {
      queryText += ` AND (lf.item_name ILIKE $${paramIndex} OR lf.description ILIKE $${paramIndex} OR lf.location ILIKE $${paramIndex})`;
      params.push(`%${search}%`);
      paramIndex++;
    }

    queryText += ` ORDER BY lf.created_at DESC`;

    const result = await pool.query(queryText, params);
    return res.json(result.rows);
  } catch (error) {
    console.error('Error fetching lost & found items:', error);
    return res.status(500).json({ error: error.message });
  }
};

// Report a lost or found item
export const reportItem = async (req, res) => {
  try {
    const {
      reporterId = 1,
      itemName,
      category = 'other',
      type = 'found', // 'lost' or 'found'
      campus = 'KIOT - Kombolcha',
      location,
      description,
      imageUrl,
      contactInfo
    } = req.body;

    if (!itemName || !location || !contactInfo) {
      if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'itemName, location, and contactInfo are required' });
    }

    if (hasInappropriateContent(itemName, description, location, contactInfo, req.file?.originalname)) {
      if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      return res.status(400).json({
        error: 'Your post contains inappropriate or abusive content and cannot be published.'
      });
    }

    const uploadedFiles = [
      ...(req.files?.images || []),
      ...(req.files?.image || []),
      ...(req.file ? [req.file] : [])
    ];

    let finalImageUrl = imageUrl || null;
    if (uploadedFiles.length > 0) {
      for (const f of uploadedFiles) {
        const safety = await isImageSafeWithGemini(f.path, f.mimetype);
        if (!safety.safe) {
          uploadedFiles.forEach((file) => {
            if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
          });
          return res.status(400).json({
            error: 'This image violates campus safety guidelines (sexual/abusive content) and cannot be attached.'
          });
        }
      }
      const urls = uploadedFiles.map((f) => `/public/uploads/lost_found/${f.filename}`);
      finalImageUrl = urls.length === 1 ? urls[0] : JSON.stringify(urls);
    }

    const queryText = `
      INSERT INTO lost_and_found (
        reporter_id, item_name, category, type, campus, location, description, image_url, contact_info
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `;
    const values = [
      reporterId, itemName, category, type, campus, location, description, finalImageUrl, contactInfo
    ];

    const result = await pool.query(queryText, values);
    emitLiveUpdate('lostfound:updated', { id: result.rows[0].id });
    notifyAdminNewPost({
      section: `Lost & Found (${type.toUpperCase()})`,
      title: `${itemName} — ${location}`,
      description: description || '',
      filePaths: uploadedFiles.map((f) => f.path),
      userId: reporterId
    });
    return res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error reporting lost/found item:', error);
    return res.status(500).json({ error: error.message });
  }
};

// Mark item as resolved / reclaimed
export const markItemResolved = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      'UPDATE lost_and_found SET is_resolved = true WHERE id = $1 RETURNING *',
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Item not found' });
    }

    emitLiveUpdate('lostfound:updated', { id });
    return res.json({ message: 'Item marked as resolved!', item: result.rows[0] });
  } catch (error) {
    console.error('Error resolving item:', error);
    return res.status(500).json({ error: error.message });
  }
};

// Update a lost/found item
export const updateLostFoundItem = async (req, res) => {
  try {
    const { id } = req.params;
    const { type, category, item_name, description, location, contact_info, remove_image, existing_images } = req.body;

    if (hasInappropriateContent(item_name, description, location, contact_info, req.file?.originalname)) {
      if (req.file?.path && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(400).json({
        error: 'Your post contains inappropriate or abusive content and cannot be published.'
      });
    }

    const existingRes = await pool.query('SELECT * FROM lost_and_found WHERE id = $1', [id]);
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ error: 'Item not found' });
    }
    if (req.user && Number(existingRes.rows[0].reporter_id) !== Number(req.user.id)) {
      return res.status(403).json({ error: 'You can only delete your own post.' });
    }
    const existing = existingRes.rows[0];
    if (req.user && Number(existing.reporter_id) !== Number(req.user.id)) {
      return res.status(403).json({ error: 'You can only edit your own post.' });
    }

    const uploadedFiles = [
      ...(req.files?.images || []),
      ...(req.files?.image || []),
      ...(req.file ? [req.file] : [])
    ];

    let nextImageUrl = existing.image_url;
    if (uploadedFiles.length > 0 || existing_images !== undefined) {
      let kept = [];
      if (existing_images) {
        try {
          const parsed = JSON.parse(existing_images);
          if (Array.isArray(parsed)) kept = parsed;
        } catch {
          kept = [];
        }
      }
      const added = uploadedFiles.map((f) => `/public/uploads/lost_found/${f.filename}`);
      const combined = [...kept, ...added].slice(0, 5);
      nextImageUrl = combined.length === 0 ? null : combined.length === 1 ? combined[0] : JSON.stringify(combined);
    } else if (remove_image === 'true' || remove_image === true) {
      nextImageUrl = null;
    }

    const result = await pool.query(
      `UPDATE lost_and_found
       SET type = COALESCE($1, type),
           category = COALESCE($2, category),
           item_name = COALESCE($3, item_name),
           description = COALESCE($4, description),
           location = COALESCE($5, location),
           contact_info = COALESCE($6, contact_info),
           image_url = $7
       WHERE id = $8
       RETURNING *`,
      [
        type ?? existing.type,
        category ?? existing.category,
        item_name?.trim() || existing.item_name,
        description !== undefined ? description.trim() : existing.description,
        location?.trim() || existing.location,
        contact_info !== undefined ? contact_info.trim() : existing.contact_info,
        nextImageUrl,
        id
      ]
    );

    emitLiveUpdate('lostfound:updated', { id: result.rows[0].id, action: 'updated' });
    notifyAdminNewPost({
      section: `Lost & Found (UPDATED)`,
      title: `${result.rows[0].item_name} — ${result.rows[0].location}`,
      description: result.rows[0].description || '',
      filePaths: uploadedFiles.map((f) => f.path),
      userId: result.rows[0].reporter_id
    });
    return res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating lost/found item:', error);
    return res.status(500).json({ error: error.message });
  }
};

// Delete a lost/found item
export const deleteLostFoundItem = async (req, res) => {
  try {
    const { id } = req.params;
    const existingRes = await pool.query('SELECT * FROM lost_and_found WHERE id = $1', [id]);
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ error: 'Item not found' });
    }
    if (req.user && Number(existingRes.rows[0].reporter_id) !== Number(req.user.id)) {
      return res.status(403).json({ error: 'You can only delete your own post.' });
    }

    await pool.query('DELETE FROM lost_and_found WHERE id = $1', [id]);
    emitLiveUpdate('lostfound:updated', { id: Number(id), action: 'deleted' });
    notifyAdminNewPost({
      section: 'Lost & Found (DELETED)',
      title: `${existingRes.rows[0].item_name} — ${existingRes.rows[0].location}`,
      userId: existingRes.rows[0].reporter_id
    });
    return res.json({ deleted: true, id: Number(id) });
  } catch (error) {
    console.error('Error deleting lost/found item:', error);
    return res.status(500).json({ error: error.message });
  }
};
