import pool from '../config/db.js';

let publicLastUpdateId = 0;
let cachedApkFileId = process.env.PUBLIC_APK_FILE_ID || null;

const DOWNLOAD_PAGE_URL = 'https://wollo-uv.onrender.com/download';
const DIRECT_APK_URL =
  'https://expo.dev/artifacts/eas/EeSeZDZvE_--BR8M-q5K0ZLezlyce-xz4VjYg59KhWQ.apk';

async function ensureBotSettingsTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS bot_settings (
      key VARCHAR(100) PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

async function getStoredApkFileId() {
  if (cachedApkFileId) return cachedApkFileId;
  try {
    await ensureBotSettingsTable();
    const res = await pool.query(
      "SELECT value FROM bot_settings WHERE key = 'public_apk_file_id'"
    );
    if (res.rows.length > 0) {
      cachedApkFileId = res.rows[0].value;
    }
  } catch {
    // ignore
  }
  return cachedApkFileId;
}

async function saveApkFileId(fileId) {
  cachedApkFileId = fileId;
  await ensureBotSettingsTable();
  await pool.query(
    `INSERT INTO bot_settings (key, value, updated_at)
     VALUES ('public_apk_file_id', $1, NOW())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
    [fileId]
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
  '👇 <b>Tap below to download the latest KIOT App (.APK):</b>'
].join('\n');

export const startPublicDistributionBot = () => {
  const token = process.env.PUBLIC_BOT_TOKEN;
  const adminChatId = process.env.TELEGRAM_CHAT_ID;
  if (!token) {
    console.log('⚠️ PUBLIC_BOT_TOKEN not set; skipping @KIOTuserAppBot polling.');
    return;
  }

  console.log('🤖 Public distribution bot (@KIOTuserAppBot) polling started.');

  setInterval(async () => {
    try {
      const res = await fetch(
        `https://api.telegram.org/bot${token}/getUpdates?offset=${publicLastUpdateId + 1}&timeout=5`
      );
      if (!res.ok) return;
      const data = await res.json();
      if (!data.ok || !Array.isArray(data.result)) return;

      for (const update of data.result) {
        publicLastUpdateId = Math.max(publicLastUpdateId, update.update_id);
        const msg = update.message;
        if (!msg) continue;

        const chatId = String(msg.chat.id);

        // Allow admin to send KIOT-App.apk directly to @KIOTuserAppBot to cache its file_id
        if (msg.document && adminChatId && chatId === String(adminChatId)) {
          await saveApkFileId(msg.document.file_id);
          await tgCall(token, 'sendMessage', {
            chat_id: chatId,
            text: `✅ Saved ${msg.document.file_name || 'APK'}! Every student who sends /start will now receive this .apk file directly in Telegram.`
          });
          continue;
        }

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

        const fileId = await getStoredApkFileId();
        if (fileId) {
          await tgCall(token, 'sendDocument', {
            chat_id: chatId,
            document: fileId,
            caption: '📱 KIOT App (Latest Android .APK) — Install & enjoy!'
          });
        }
      }
    } catch {
      // Ignore transient network errors
    }
  }, 4000);
};
