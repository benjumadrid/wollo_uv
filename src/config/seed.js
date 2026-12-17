import pool from './db.js';
import { generateAllPdfs } from '../utils/generatePdfSamples.js';

async function seedCompleteData() {
  try {
    console.log('🌱 Seeding realistic Wollo University / KIOT data...');
    generateAllPdfs();

    // 1. Get or update student
    const studentRes = await pool.query(`
      UPDATE students 
      SET 
        department = 'Information Systems',
        dorm_block = 'Block 14 (Senior Boys)',
        dorm_room = 'Room 204'
      WHERE id = 1
      RETURNING *;
    `);
    const studentId = studentRes.rows[0].id;

    // 2. Feature 1: Academic Vault Resources (KIOT past exams & notes)
    await pool.query(`DELETE FROM academic_resources;`);
    await pool.query(`
      INSERT INTO academic_resources (
        uploader_id, title, course_code, course_title, department, academic_year, semester, resource_type, file_url, file_size_kb, upvotes, downloads, campus
      )
      VALUES 
        ($1, '2016 E.C. IS Security Midterm Exam with Solutions', 'InSy3061', 'Information Systems Security', 'Information Systems', 3, 1, 'past_midterm', '/public/pdfs/insy_security_midterm.pdf', 640, 62, 188, 'KIOT - Kombolcha'),
        ($1, 'Systems Analysis & Design - DFD & UML Summary', 'InSy2041', 'Systems Analysis and Design', 'Information Systems', 2, 2, 'summary_notes', '/public/pdfs/insy_sad_summary.pdf', 890, 47, 153, 'KIOT - Kombolcha'),
        ($1, '2015 E.C. Midterm Exam with Solutions', 'SEng3101', 'Mobile Application Development', 'Software Engineering', 3, 1, 'past_midterm', '/public/pdfs/mobile_midterm_2015.pdf', 720, 38, 142, 'KIOT - Kombolcha'),
        ($1, 'Data Structures & Algorithms - Chapter 1-5 Summary', 'CoSc2041', 'Data Structures & Algorithms', 'Computer Science', 2, 1, 'summary_notes', '/public/pdfs/dsa_summary.pdf', 1150, 54, 210, 'KIOT - Kombolcha'),
        ($1, 'Database Systems Final Exam Model Questions', 'CoSc2052', 'Database Systems', 'Computer Science', 2, 2, 'past_final', '/public/pdfs/db_model_questions.pdf', 980, 29, 95, 'KIOT - Kombolcha'),
        ($1, 'Operating Systems Lab Manual (Linux Kernel)', 'CoSc3071', 'Operating Systems', 'Software Engineering', 3, 1, 'lab_manual', '/public/pdfs/os_lab_manual.pdf', 1420, 19, 64, 'KIOT - Kombolcha')
      ON CONFLICT DO NOTHING;
    `, [studentId]);
    console.log('✅ Feature 1 (Academic Vault) seeded with realistic KIOT exams & notes!');

    // 3. Feature 2: Campus Lost & Found
    await pool.query(`
      INSERT INTO lost_and_found (
        reporter_id, item_name, category, type, campus, location, description, contact_info
      )
      VALUES 
        ($1, 'Wollo UV Student ID Card (Abebe B.)', 'id_card', 'found', 'KIOT - Kombolcha', 'KIOT Central Library 1st Floor Study Room', 'ID card belonging to Abebe B., 3rd year Mech Eng. Handed to library reception desk.', 'Telegram: @kiot_student_union'),
        ($1, 'Commercial Bank of Ethiopia (CBE) ATM Card', 'atm_card', 'found', 'KIOT - Kombolcha', 'Near Gibbi Student Cafeteria Gate', 'Blue CBE Birr debit card found on the ground around lunch time.', 'Phone: 0912345678'),
        ($1, 'Casio FX-991ES Plus Scientific Calculator', 'electronics', 'lost', 'KIOT - Kombolcha', 'Block 04 Hall 102', 'Left my silver scientific calculator with red sticker on back after Math exam.', 'Phone: 0923456789')
      ON CONFLICT DO NOTHING;
    `, [studentId]);
    console.log('✅ Feature 2 (Lost & Found) seeded with authentic items!');

    // 4. Feature 3: Cafeteria (Gibbi) Meal Board (Official Wollo University 2017 Menu in Amharic)
    await pool.query(`DELETE FROM cafeteria_menus WHERE campus = 'KIOT - Kombolcha';`);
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
      ON CONFLICT DO NOTHING;
    `);

    // Recent crowd report
    await pool.query(`
      INSERT INTO cafeteria_crowd_reports (campus, crowd_level)
      VALUES ('KIOT - Kombolcha', 'moderate');
    `);
    console.log('✅ Feature 3 (Gibbi Cafeteria Schedule & Crowd Meter) seeded with weekly menu!');

    // 5. Feature 4: Dormitory Maintenance Tickets
    await pool.query(`
      INSERT INTO dorm_maintenance_tickets (
        student_id, campus, block_number, room_number, issue_type, title, description, priority, status
      )
      VALUES 
        ($1, 'KIOT - Kombolcha', 'Block 14', 'Room 204', 'electricity_socket', 'Burnt Power Socket on Left Wall', 'The dual socket near the study desk sparked and smells burnt. Students cannot charge laptops.', 'high', 'in_progress'),
        ($1, 'KIOT - Kombolcha', 'Block 08', 'Room 112', 'water_plumbing', 'Continuous Leaking Water Tap in Washroom', 'Tap valve is loose and water is leaking continuously onto the floor.', 'medium', 'submitted')
      ON CONFLICT DO NOTHING;
    `, [studentId]);
    console.log('✅ Feature 4 (Dormitory Maintenance) seeded with real room tickets!');

    console.log('\n🎉 ALL 4 CORE MODULES SEEDED AND READY IN NEON DB!');
  } catch (error) {
    console.error('Seed error:', error);
  } finally {
    await pool.end();
  }
}

seedCompleteData();
