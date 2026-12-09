import 'dotenv/config';
import { neon } from '@neondatabase/serverless';

async function testConnection() {
  try {
    const sql = neon(process.env.DATABASE_URL!);

    const result = await sql`
      SELECT
        current_database() AS database,
        current_user AS username,
        version() AS postgres_version
    `;

    console.log('KONEKSI NEON BERHASIL!');
    console.log('Database:', result[0].database);
    console.log('User:', result[0].username);
    console.log('PostgreSQL:', result[0].postgres_version);
  } catch (error) {
    console.error('KONEKSI NEON GAGAL:', error);
    process.exitCode = 1;
  }
}

testConnection();
