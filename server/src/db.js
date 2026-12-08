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

// Runs several queries as one transaction: either all of them are saved or none of them.
// fn gets its own client; on any error everything is rolled back.
// (Birden fazla sorguyu tek bir transaction olarak çalıştırır: ya hepsi kaydedilir ya hiçbiri.
//  fn kendi client'ını alır; herhangi bir hatada her şey geri alınır.)
export async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release(); // give the connection back to the pool (bağlantıyı havuza geri ver)
  }
}
