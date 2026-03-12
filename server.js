require('dotenv').config();
const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const { MongoClient } = require('mongodb');
const authRoutes = require('./routes/auth');
const newsRoutes = require('./routes/news');
const marketplaceRoutes = require('./routes/marketplace');
const userRoutes = require('./routes/user');
const statsRoutes = require('./routes/stats');
const uploadRoutes = require('./routes/upload');
const cardsRoutes = require('./routes/cards');

const app = express();
const PORT = process.env.PORT || 3000;

// MongoDB – one connection for the whole app. Use krd_db so login, users, balance, cards, news all share the app's DB.
const KRD_DB_NAME = 'krd_db';
let db;
const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;
if (!mongoUri) {
  console.warn('MONGODB_URI (or MONGO_URI) not set. Create .env from .env.example. API will fail until DB is connected.');
}

function getDbNameFromUri(uri) {
  try {
    const u = new URL(uri);
    const path = u.pathname.replace(/^\/|\/$/g, '').split('?')[0];
    return path || KRD_DB_NAME;
  } catch {
    return KRD_DB_NAME;
  }
}

async function connectDB() {
  if (!mongoUri) return;
  try {
    const client = await MongoClient.connect(mongoUri);
    const dbName = getDbNameFromUri(mongoUri);
    db = client.db(dbName);
    app.set('db', db);
    console.log('MongoDB connected, db:', db.databaseName);
    await ensureBalanceField();
  } catch (err) {
    console.error('MongoDB connection error:', err.message);
  }
}

/** Add balance: 0 to any user that doesn't have the field (so DB shows it). */
async function ensureBalanceField() {
  if (!db) return;
  try {
    const result = await db.collection('users').updateMany(
      { balance: { $exists: false } },
      { $set: { balance: 0 } }
    );
    if (result.modifiedCount > 0) {
      console.log('Added balance field to', result.modifiedCount, 'user(s)');
    }
  } catch (err) {
    console.error('ensureBalanceField error:', err.message);
  }
}

app.use(express.json());
app.use(cookieParser());

// Attach db to req for routes that need it
app.use((req, res, next) => {
  req.db = db;
  next();
});

// Debug: which DB we're using (so you can confirm it's krd_db)
app.get('/api/db-info', (req, res) => {
  if (!req.db) return res.status(503).json({ error: 'Database not connected' });
  res.json({ database: req.db.databaseName });
});

app.use('/api/auth', authRoutes);
app.use('/api/news', newsRoutes);
app.use('/api/marketplace', marketplaceRoutes);
app.use('/api/user', userRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/cards', cardsRoutes);

// Explicit HTML routes (before static so they take precedence)
app.get('/terms', (req, res) => res.sendFile(path.join(__dirname, 'public', 'terms.html')));
app.get('/privacy', (req, res) => res.sendFile(path.join(__dirname, 'public', 'privacy.html')));
app.get('/login', (req, res) => res.sendFile(path.join(__dirname, 'public', 'login.html')));
app.get('/register', (req, res) => res.sendFile(path.join(__dirname, 'public', 'register.html')));
app.get('/news', (req, res) => res.sendFile(path.join(__dirname, 'public', 'news.html')));
app.get('/marketplace', (req, res) => res.sendFile(path.join(__dirname, 'public', 'marketplace.html')));
app.get('/profile', (req, res) => res.sendFile(path.join(__dirname, 'public', 'profile.html')));
app.get('/dashboard', (req, res) => res.sendFile(path.join(__dirname, 'public', 'dashboard.html')));
app.get('/download', (req, res) => res.sendFile(path.join(__dirname, 'public', 'download.html')));
app.get('/admin/cards', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin-cards.html')));

app.use(express.static(path.join(__dirname, 'public')));
connectDB().then(() => {
  app.listen(PORT, () => console.log(`KRD Web running at http://localhost:${PORT}`));
});
