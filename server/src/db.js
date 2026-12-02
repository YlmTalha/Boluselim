// db.js — the single place that talks to PostgreSQL
// (PostgreSQL ile konuşan tek yer)
import pg from 'pg';

// A pool keeps a few open connections and reuses them for every query,
// instead of opening a new connection for each request (which is slow).
// (Havuz birkaç bağlantıyı açık tutar ve her sorguda tekrar kullanır;
//  her istekte yeni bağlantı açmak yavaş olurdu.)
export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 3000, // fail fast when the database is not running (veritabanı kapalıysa hemen hata ver)
});

// Runs one SQL query. Values are passed separately ($1, $2, ...) and never
// glued into the SQL string, so user input cannot change the query (SQL injection).
// (Tek bir SQL sorgusu çalıştırır. Değerler $1, $2 ile ayrı gönderilir, SQL metnine
//  eklenmez; böylece kullanıcının girdiği veri sorguyu değiştiremez — SQL injection koruması.)
export function query(text, values = []) {
  return pool.query(text, values);
}

// Used at startup: throws if the database cannot be reached
// (Server açılırken kullanılır: veritabanına ulaşılamazsa hata fırlatır)
export async function checkConnection() {
  const result = await query('SELECT NOW() AS now');
  return result.rows[0].now;
}
