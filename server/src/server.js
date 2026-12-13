// server.js — entry point of the Bölüşelim API (Bölüşelim API'sinin başlangıç noktası)
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { query, checkConnection } from './db.js';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import groupRoutes from './routes/groupRoutes.js';
import expenseRoutes from './routes/expenseRoutes.js';
import settlementRoutes from './routes/settlementRoutes.js';

// Configuration from environment variables, with defaults (ortam değişkenlerinden ayarlar, varsayılanlarla)
const PORT = process.env.PORT || 3000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

const app = express();

// CORS: only our React app may call the API; credentials: true allows the login cookie later
// (CORS: API'yi sadece bizim React uygulamamız çağırabilir; credentials: true ileride giriş cookie'sine izin verir)
app.use(cors({ origin: CLIENT_ORIGIN, credentials: true }));

// Parse JSON request bodies — must come before the routes
// (JSON gövdelerini çözümler — route'lardan önce gelmeli)
app.use(express.json());

// Read cookies into req.cookies (cookie'leri req.cookies içine okur)
app.use(cookieParser());

// GET /api/health — shows that the API and the database are working
// (API'nin ve veritabanının çalıştığını gösterir)
app.get('/api/health', async (req, res) => {
  const { rows } = await query('SELECT NOW() AS time');
  res.json({ status: 'ok', db: 'connected', time: rows[0].time });
});

// Auth routes: register, login, logout, me (kimlik doğrulama route'ları)
app.use('/api/auth', authRoutes);

// Profile routes: see and change your own name and bank details (profil route'ları: kendi adını ve banka bilgini gör, değiştir)
app.use('/api/users', userRoutes);

// Group routes: create, join, list, see and leave groups (grup route'ları)
app.use('/api/groups', groupRoutes);

// Expense routes of one group (bir grubun harcama route'ları)
app.use('/api/groups/:groupId/expenses', expenseRoutes);

// Settlement of one group: who owes whom (bir grubun hesaplaşması: kim kime borçlu)
app.use('/api/groups/:groupId/settlement', settlementRoutes);

// 404 for any unknown /api path (bilinmeyen her /api adresi için 404)
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Error handler (4 parameters) — registered after all routes
// (Hata yakalayıcı — 4 parametreli, tüm route'lardan sonra)
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Malformed JSON in request body' });
  }
  console.error(err); // details only in the server log (detaylar sadece server logunda)
  res.status(500).json({ error: 'Something went wrong' });
});

// Start: connect to the database first, then listen
// (Başlat: önce veritabanına bağlan, sonra dinlemeye başla)
try {
  await checkConnection();
  app.listen(PORT, () => {
    console.log(`Bölüşelim API on http://localhost:${PORT} (allowed origin: ${CLIENT_ORIGIN})`);
  });
} catch (err) {
  console.error(`Could not connect to PostgreSQL: ${err.message}`);
  console.error('Is the database running? Try: docker compose up -d');
  process.exit(1);
}
