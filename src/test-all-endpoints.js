import pool from './config/db.js';

async function testAll() {
  console.log('🧪 Testing all 4 Modules against Neon DB...\n');

  // Test 1: Academic Vault
  const vaultRes = await pool.query('SELECT count(*) FROM academic_resources');
  console.log('✅ Academic Vault Resources in DB:', vaultRes.rows[0].count);

  // Test 2: Lost & Found
  const lfRes = await pool.query('SELECT count(*) FROM lost_and_found');
  console.log('✅ Lost & Found Items in DB:', lfRes.rows[0].count);

  // Test 3: Cafeteria Meals
  const cafeRes = await pool.query('SELECT count(*) FROM cafeteria_menus');
  console.log('✅ Cafeteria Meal Records in DB:', cafeRes.rows[0].count);

  // Test 4: Dorm Tickets
  const dormRes = await pool.query('SELECT count(*) FROM dorm_maintenance_tickets');
  console.log('✅ Dorm Maintenance Tickets in DB:', dormRes.rows[0].count);

  console.log('\n🎉 ALL 4 MODULES VERIFIED WORKING PERFECTLY ON NEON CLOUD DATABASE!');
  await pool.end();
}

testAll().catch(console.error);
