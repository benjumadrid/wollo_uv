import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false,
  },
});

export const query = (text, params) => pool.query(text, params);

export const testDbConnection = async () => {
  try {
    const res = await pool.query('SELECT NOW() as current_time, current_database() as database');
    console.log(`✅ Neon Database Connected successfully!`);
    console.log(`   Database: ${res.rows[0].database}`);
    console.log(`   Server Time: ${res.rows[0].current_time}`);
    return { success: true, data: res.rows[0] };
  } catch (error) {
    console.error('❌ Neon Database connection failed:', error.message);
    return { success: false, error: error.message };
  }
};

export default pool;
