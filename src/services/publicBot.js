import pool from '../config/db.js';

let publicLastUpdateId = 0;
let cachedApkMsg = null; // { chatId, messageId }
let botStarted = false;
let tablesEnsured = false;

const DOWNLOAD_PAGE_URL = 'https://wollo-uv.onrender.com/download';
const DIRECT_APK_URL =
  'https://expo.dev/artifacts/eas/EeSeZDZvE_--BR8M-q5K0ZLezlyce-xz4VjYg59KhWQ.apk';

async function ensureBotSettingsTable() {
  if (tablesEnsured) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS bot_settings (
      key VARCHAR(100) PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS bot_processed_updates (
      update_id BIGINT PRIMARY KEY,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);
  tablesEnsured = true;
}

async function claimUpdate(updateId) {
  try {
    await ensureBotSettingsTable();
    const res = await pool.query(
      `INSERT INTO bot_processed_updates (update_id)
       VALUES ($1)
       ON CONFLICT (update_id) DO NOTHING
       RETURNING update_id`,
      [updateId]
    );
    return res.rows.length > 0;
  } catch {
    return true;
  }
}

async function getStoredApkMessage() {
  if (cachedApkMsg) return cachedApkMsg;
  try {
    await ensureBotSettingsTable();
    const res = await pool.query(
      "SELECT value FROM bot_settings WHERE key = 'public_apk_msg'"
    );
    if (res.rows.length > 0) {
      cachedApkMsg = JSON.parse(res.rows[0].value);
    }
  } catch {
    // ignore
  }
  return cachedApkMsg;
}

async function saveApkMessage(chatId, messageId) {
  cachedApkMsg = { chatId, messageId };
  await ensureBotSettingsTable();
  await pool.query(
    `INSERT INTO bot_settings (key, value, updated_at)
     VALUES ('public_apk_msg', $1, NOW())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
    [JSON.stringify(cachedApkMsg)]
  );
}

async function tgCall(token, method, body) {
  return fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  }).catch(() => {});
}

const WELCOME_TEXT = [
  '🎓 <b>Welcome to KIOT App — Wollo University (KIOT)</b>',
  '',
  'Everything every Kombolcha Institute of Technology student needs in one free app:',
  '',
  '✨ <b>What KIOT App Does & Why It Matters:</b>',
  '• 📊 <b>Exact Wollo UV Grade Predictor & SGPA:</b> Uses the official KIOT harmonized grading scale so you know the exact final exam marks you need.',
  '• 📚 <b>Academic Vault:</b> Free past midterms, finals, assignments & lecture PDFs organized by department & year.',
  '• 🔍 <b>Lost & Found Campus Hub:</b> Recover lost student IDs, CBE ATM cards & keys fast across KIOT.',
  '• 🌐 <b>Works on ANY Internet:</b> Works on mobile data or Wi-Fi anywhere — not only campus Wi-Fi.',
  '• ⚡ <b>Live Updates:</b> New features and fixes arrive automatically inside the app.',
  '',
  '📝 <b>How to Register & Sign In:</b>',
  '1️⃣ <b>Fastest (Recommended):</b> Tap <b>Continue with Google</b> → pick your Gmail → choose your Department & Year once.',
  '2️⃣ <b>Manual Email + Password:</b> Register with your <b>real email</b> so you can receive a 6-digit reset code if you ever forget your password.',
  '',
  '📲 <b>How to Install on Android:</b>',
  '1️⃣ Tap <b>KIOT-App.apk</b> below → tap <b>Install</b>.',
  '2️⃣ If Google Play Protect says <i>"App blocked to protect your device"</i>, tap <b>More details</b> → tap <b>Install anyway</b>.',
  '',
  '👇 <b>Tap below to download the latest KIOT App (.APK):</b>'
].join('\n');

export const startPublicDistributionBot = () => {
  if (botStarted) return;
  botStarted = true;

  const token = process.env.PUBLIC_BOT_TOKEN;
  const adminChatId = process.env.TELEGRAM_CHAT_ID;
  if (!token) {
    console.log('⚠️ PUBLIC_BOT_TOKEN not set; skipping @KIOTuserAppBot polling.');
    return;
  }

  console.log('🤖 Public distribution bot (@KIOTuserAppBot) polling started.');
  const processedIds = new Set();
  const recentChatReply = new Map();

  const poll = async () => {
    try {
      const res = await fetch(
        `https://api.telegram.org/bot${token}/getUpdates?offset=${publicLastUpdateId + 1}&timeout=20`
      );
      if (res.ok) {
        const data = await res.json();
        if (data.ok && Array.isArray(data.result)) {
          for (const update of data.result) {
            publicLastUpdateId = Math.max(publicLastUpdateId, update.update_id);
            if (processedIds.has(update.update_id)) continue;
            processedIds.add(update.update_id);
            if (processedIds.size > 500) processedIds.clear();

            const msg = update.message;
            if (!msg) continue;

            // Database-level deduplication so overlapping Render instances never reply twice
            const claimed = await claimUpdate(update.update_id);
            if (!claimed) continue;

            const chatId = String(msg.chat.id);

            // Allow admin to send KIOT-App.apk directly to @KIOTuserAppBot to cache its message for copyMessage
            if (msg.document && adminChatId && chatId === String(adminChatId)) {
              await saveApkMessage(chatId, msg.message_id);
              await tgCall(token, 'sendMessage', {
                chat_id: chatId,
                text: `✅ Saved ${msg.document.file_name || 'KIOT-App.apk'}! Every student who sends /start will now receive this .apk file directly in Telegram.`
              });
              continue;
            }

            // Prevent double-tap duplicate replies within 3 seconds
            const now = Date.now();
            const lastReply = recentChatReply.get(chatId) || 0;
            if (now - lastReply < 3000) continue;
            recentChatReply.set(chatId, now);
            if (recentChatReply.size > 500) recentChatReply.clear();

            const replyMarkup = {
              inline_keyboard: [
                [{ text: '⬇ Download KIOT App (.APK)', url: DOWNLOAD_PAGE_URL }],
                [{ text: '📦 Direct .APK File Link', url: DIRECT_APK_URL }],
                [{ text: '💬 Support (@Benju_Madridsta)', url: 'https://t.me/Benju_Madridsta' }]
              ]
            };

            await tgCall(token, 'sendMessage', {
              chat_id: chatId,
              text: WELCOME_TEXT,
              parse_mode: 'HTML',
              reply_markup: replyMarkup
            });

            const apkMsg = await getStoredApkMessage();
            if (apkMsg?.chatId && apkMsg?.messageId) {
              await tgCall(token, 'copyMessage', {
                chat_id: chatId,
                from_chat_id: apkMsg.chatId,
                message_id: apkMsg.messageId,
                caption: '📱 KIOT App (Latest Android .APK) — Tap to install!'
              });
            }
          }
        }
      }
    } catch {
      // Ignore transient network errors
    } finally {
      setTimeout(poll, 250);
    }
  };

  poll();
};
