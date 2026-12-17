import pool from '../config/db.js';

async function run() {
  await pool.query("DELETE FROM cafeteria_menus WHERE campus = 'KIOT - Kombolcha'");
  await pool.query(`
    INSERT INTO cafeteria_menus (campus, day_of_week, meal_type, meal_name, is_fasting, fasting_alternative, serving_time)
    VALUES 
      ('KIOT - Kombolcha', 'Monday', 'Breakfast', 'እንጀራ ፍርፍር በዳቦ', true, 'እንጀራ ፍርፍር በዳቦ', '6:30 AM - 8:00 AM'),
      ('KIOT - Kombolcha', 'Monday', 'Lunch', 'እንጀራ በሽሮ', true, 'እንጀራ በሽሮ', '11:45 AM - 1:30 PM'),
      ('KIOT - Kombolcha', 'Monday', 'Dinner', 'ምስር ክክ (1/2 እንጀራና ዳቦ)', true, 'ምስር ክክ (1/2 እንጀራና ዳቦ)', '5:30 PM - 7:00 PM'),

      ('KIOT - Kombolcha', 'Tuesday', 'Breakfast', 'ሩዝ በዳቦ', true, 'ሩዝ በዳቦ', '6:30 AM - 8:00 AM'),
      ('KIOT - Kombolcha', 'Tuesday', 'Lunch', 'እንጀራ በስጋና በምስር ክክ/በድንች', false, 'እንጀራ በምስር ክክ / በድንች', '11:45 AM - 1:30 PM'),
      ('KIOT - Kombolcha', 'Tuesday', 'Dinner', 'ሽሮ (1/2 እንጀራና ዳቦ)', true, 'ሽሮ (1/2 እንጀራና ዳቦ)', '5:30 PM - 7:00 PM'),

      ('KIOT - Kombolcha', 'Wednesday', 'Breakfast', 'ሻይና ዳቦ', true, 'ሻይና ዳቦ', '6:30 AM - 8:00 AM'),
      ('KIOT - Kombolcha', 'Wednesday', 'Lunch', 'እንጀራ በሽሮ', true, 'እንጀራ በሽሮ', '11:45 AM - 1:30 PM'),
      ('KIOT - Kombolcha', 'Wednesday', 'Dinner', 'ምስር ክክ (1/2 እንጀራና ዳቦ)', true, 'ምስር ክክ (1/2 እንጀራና ዳቦ)', '5:30 PM - 7:00 PM'),

      ('KIOT - Kombolcha', 'Thursday', 'Breakfast', 'እንጀራ ፍርፍር በዳቦ', true, 'እንጀራ ፍርፍር በዳቦ', '6:30 AM - 8:00 AM'),
      ('KIOT - Kombolcha', 'Thursday', 'Lunch', 'እንጀራ በምስር ክክ', true, 'እንጀራ በምስር ክክ', '11:45 AM - 1:30 PM'),
      ('KIOT - Kombolcha', 'Thursday', 'Dinner', 'ሽሮ (1/2 እንጀራና ዳቦ)', true, 'ሽሮ (1/2 እንጀራና ዳቦ)', '5:30 PM - 7:00 PM'),

      ('KIOT - Kombolcha', 'Friday', 'Breakfast', 'ሻይና ዳቦ', true, 'ሻይና ዳቦ', '6:30 AM - 8:00 AM'),
      ('KIOT - Kombolcha', 'Friday', 'Lunch', 'እንጀራ በሽሮ', true, 'እንጀራ በሽሮ', '11:45 AM - 1:30 PM'),
      ('KIOT - Kombolcha', 'Friday', 'Dinner', 'አተር ክክ (1/2 እንጀራና ዳቦ)', true, 'አተር ክክ (1/2 እንጀራና ዳቦ)', '5:30 PM - 7:00 PM'),

      ('KIOT - Kombolcha', 'Saturday', 'Breakfast', 'እንጀራ ፍርፍር በዳቦ', true, 'እንጀራ ፍርፍር በዳቦ', '6:30 AM - 8:30 AM'),
      ('KIOT - Kombolcha', 'Saturday', 'Lunch', 'እንጀራ በስጋና በምስር ክክ', false, 'እንጀራ በምስር ክክ', '12:00 PM - 1:30 PM'),
      ('KIOT - Kombolcha', 'Saturday', 'Dinner', 'ሽሮ (1/2 እንጀራና ዳቦ)', true, 'ሽሮ (1/2 እንጀራና ዳቦ)', '5:30 PM - 7:00 PM'),

      ('KIOT - Kombolcha', 'Sunday', 'Breakfast', 'ሻይና ዳቦ', true, 'ሻይና ዳቦ', '7:00 AM - 8:30 AM'),
      ('KIOT - Kombolcha', 'Sunday', 'Lunch', 'እንጀራ በምስር ክክ', true, 'እንጀራ በምስር ክክ', '12:00 PM - 2:00 PM'),
      ('KIOT - Kombolcha', 'Sunday', 'Dinner', 'ሽሮ (1/2 እንጀራና ዳቦ)', true, 'ሽሮ (1/2 እንጀራና ዳቦ)', '5:30 PM - 7:00 PM')
  `);
  const count = await pool.query('SELECT COUNT(*) FROM cafeteria_menus');
  console.log('✅ Amharic Gibbi menu updated! Total rows:', count.rows[0].count);
  process.exit(0);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
