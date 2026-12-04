// initDb.js — creates the tables by running sql/schema.sql (npm run db:init)
// (sql/schema.sql dosyasını çalıştırarak tabloları oluşturur — npm run db:init)
import { readFile } from 'node:fs/promises';
import { pool } from '../src/db.js';

// Path of schema.sql relative to this file (bu dosyaya göre schema.sql'in yolu)
const schemaUrl = new URL('../sql/schema.sql', import.meta.url);

try {
  const sql = await readFile(schemaUrl, 'utf8');
  await pool.query(sql); // the file holds several statements; pg runs them in order (dosyada birden fazla komut var; sırayla çalışır)
  const { rows } = await pool.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name"
  );
  console.log(`Database ready — ${rows.length} tables: ${rows.map((r) => r.table_name).join(', ')}`);
} catch (err) {
  console.error('Could not create the tables:', err.message);
  process.exitCode = 1; // a failed script ends with a non-zero code (başarısız script sıfırdan farklı kodla biter)
} finally {
  await pool.end(); // close the connections so the script can exit (bağlantıları kapat ki script bitebilsin)
}
