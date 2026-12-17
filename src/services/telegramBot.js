import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import pool from '../config/db.js';
import { ensureBanColumns } from '../middleware/authMiddleware.js';
import { emitLiveUpdate } from '../config/socket.js';

let lastUpdateId = 0;

async function sendTgReply(token, chatId, text) {
  await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text })
  }).catch(() => {});
}

export async function notifyAdminNewPost({ section, title, description, filePaths = [], userId }) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const adminChatId = String(process.env.TELEGRAM_CHAT_ID || '');
  if (!token || !adminChatId) return;

  try {
    let who = 'Unknown Student';
    if (userId) {
      const r = await pool.query(
        'SELECT full_name, email, department, year FROM students WHERE id = $1',
        [userId]
      );
      if (r.rows[0]) {
        const u = r.rows[0];
        who = `${u.full_name} (${u.department || 'KIOT'} Y${u.year || 1})\nEmail: ${u.email}`;
      }
    }
    const lines = [`📢 New ${section} Post`, `Title: ${title}`];
    if (description) lines.push(`Details: ${description}`);
    lines.push(`By: ${who}`);
    const msg = lines.join('\n');

    await sendTgReply(token, adminChatId, msg);

    for (const filePath of filePaths.slice(0, 5)) {
      if (!filePath || !fs.existsSync(filePath)) continue;
      const ext = path.extname(filePath).toLowerCase();
      if (!['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext)) continue;
      const form = new FormData();
      form.append('chat_id', adminChatId);
      form.append('photo', new Blob([fs.readFileSync(filePath)]), path.basename(filePath));
      await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
        method: 'POST',
        body: form
      }).catch(() => {});
    }
  } catch {
    // ignore notification errors
  }
}

export function startTelegramAdminBot() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const adminChatId = String(process.env.TELEGRAM_CHAT_ID || '');
  if (!token || !adminChatId) return;

  setInterval(async () => {
    try {
      const res = await fetch(
        `https://api.telegram.org/bot${token}/getUpdates?offset=${lastUpdateId + 1}&timeout=0`
      );
      const data = await res.json();
      if (!data?.ok || !Array.isArray(data.result)) return;

      for (const update of data.result) {
        lastUpdateId = Math.max(lastUpdateId, update.update_id);
        const msg = update.message;
        if (!msg || String(msg.chat?.id) !== adminChatId || !msg.text) continue;

        const text = msg.text.trim();
        if (text.startsWith('/resetpass ')) {
          const parts = text.slice(11).trim().split(/\s+/);
          const email = parts[0]?.toLowerCase();
          const newPass = parts.slice(1).join(' ');
          if (!email || !newPass || newPass.length < 6) {
            await sendTgReply(token, adminChatId, 'Usage: /resetpass student@gmail.com newpass123 (min 6 chars)');
            continue;
          }
          const salt = await bcrypt.genSalt(10);
          const hash = await bcrypt.hash(newPass, salt);
          const r = await pool.query(
            'UPDATE students SET password_hash = $1 WHERE LOWER(email) = $2 RETURNING full_name, email',
            [hash, email]
          );
          if (r.rows.length === 0) {
            await sendTgReply(token, adminChatId, `No student found with email: ${email}`);
          } else {
            await sendTgReply(
              token,
              adminChatId,
              `🔑 Password reset for ${r.rows[0].full_name} (${r.rows[0].email})!\nTemporary password: ${newPass}`
            );
          }
          continue;
        }
        if (text.startsWith('/ban ')) {
          const parts = text.slice(5).trim().split(/\s+/);
          const email = parts[0]?.toLowerCase();
          const reason = parts.slice(1).join(' ') || 'Violated KIOT campus guidelines';
          if (!email) {
            await sendTgReply(token, adminChatId, 'Usage: /ban student@gmail.com Reason');
            continue;
          }
          await ensureBanColumns();
          const r = await pool.query(
            'UPDATE students SET is_banned = TRUE, ban_reason = $1 WHERE LOWER(email) = $2 RETURNING id, full_name, email',
            [reason, email]
          );
          if (r.rows.length === 0) {
            await sendTgReply(token, adminChatId, `No student found with email: ${email}`);
          } else {
            const bannedUser = r.rows[0];
            await pool.query('DELETE FROM academic_resources WHERE uploader_id = $1', [bannedUser.id]);
            await pool.query('DELETE FROM lost_and_found WHERE reporter_id = $1', [bannedUser.id]);
            emitLiveUpdate('vault:updated', { action: 'deleted' });
            emitLiveUpdate('lostfound:updated', { action: 'deleted' });
            emitLiveUpdate('account:banned', { email: bannedUser.email, reason });
            await sendTgReply(
              token,
              adminChatId,
              `🚫 Banned ${bannedUser.full_name} (${bannedUser.email}) & deleted all their Vault/Lost & Found posts.\nReason: ${reason}`
            );
          }
        } else if (text.startsWith('/unban ')) {
          const email = text.slice(7).trim().toLowerCase();
          if (!email) {
            await sendTgReply(token, adminChatId, 'Usage: /unban student@gmail.com');
            continue;
          }
          await ensureBanColumns();
          const r = await pool.query(
            'UPDATE students SET is_banned = FALSE, ban_reason = NULL WHERE LOWER(email) = $1 RETURNING full_name, email',
            [email]
          );
          if (r.rows.length === 0) {
            await sendTgReply(token, adminChatId, `No student found with email: ${email}`);
          } else {
            await sendTgReply(token, adminChatId, `✅ Unbanned ${r.rows[0].full_name} (${r.rows[0].email})`);
          }
        } else if (text.startsWith('/find ')) {
          const q = text.slice(6).trim();
          if (!q) {
            await sendTgReply(token, adminChatId, 'Usage: /find Sizana');
            continue;
          }
          await ensureBanColumns();
          const r = await pool.query(
            `SELECT full_name, email, department, year, is_banned
             FROM students
             WHERE full_name ILIKE $1 OR email ILIKE $1
             ORDER BY id DESC LIMIT 10`,
            [`%${q}%`]
          );
          if (r.rows.length === 0) {
            await sendTgReply(token, adminChatId, `No students matched "${q}".`);
          } else {
            const list = r.rows
              .map(
                (u, i) =>
                  `${i + 1}. ${u.full_name} (${u.department || 'KIOT'} Y${u.year || 1})\n   Email: ${u.email}\n   Status: ${u.is_banned ? '🚫 BANNED' : '✅ Active'}`
              )
              .join('\n\n');
            await sendTgReply(token, adminChatId, list);
          }
        }
      }
    } catch {
      // ignore transient polling errors
    }
  }, 5000);
}
