const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { ObjectId } = require('mongodb');
const { JWT_SECRET } = require('../middleware/auth');

const router = express.Router();
const COOKIE_OPTS = {
  httpOnly: true,
  maxAge: 7 * 24 * 60 * 60 * 1000,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
};

router.post('/register', async (req, res) => {
  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database not available' });
  if (!JWT_SECRET) return res.status(503).json({ error: 'Server misconfiguration' });

  const { email, password, username } = req.body || {};
  if (!email || !password || !username) {
    return res.status(400).json({ error: 'Email, password and username required' });
  }
  if (typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  const users = db.collection('users');
  const existing = await users.findOne({ email: email.trim().toLowerCase() });
  if (existing) return res.status(400).json({ error: 'Email already registered' });

  const passwordHash = await bcrypt.hash(password, 10);
  const now = new Date();
  const emailLower = email.trim().toLowerCase();
  const usernameTrim = (username || '').trim();
  // Same user shape as the app so one account works in app and on website.
  const doc = {
    email: emailLower,
    username: usernameTrim,
    passwordHash,
    role: 'user',
    balance: 0,
    miningStartedAt: null,
    'mining.active': false,
    'mining.startTime': null,
    referredBy: null,
    referralCount: 0,
    createdAt: now,
    updatedAt: now,
  };
  const result = await users.insertOne(doc);
  const uid = result.insertedId;
  const id = uid.toString();
  const referralCode = (id.length >= 8 ? id.substring(0, 8) : id).toLowerCase();
  await users.updateOne({ _id: uid }, { $set: { referralCode } });
  const token = jwt.sign({ id, email: doc.email, role: doc.role }, JWT_SECRET, { expiresIn: '7d' });
  res.cookie('token', token, COOKIE_OPTS);
  res.status(201).json({
    token,
    user: { id, email: doc.email, username: doc.username, role: doc.role, balance: 0 },
  });
});

router.post('/login', async (req, res) => {
  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database not available' });
  if (!JWT_SECRET) return res.status(503).json({ error: 'Server misconfiguration' });

  const { email, password } = req.body || {};
  const login = (email || '').trim();
  if (!login || !password) {
    return res.status(400).json({ error: 'Email/username and password required' });
  }

  const users = db.collection('users');
  const emailLower = login.toLowerCase();
  // Find by email (app and web) or by username (app users often use username only)
  let user = await users.findOne({ email: emailLower });
  if (!user && login) {
    const byUsername = await users.findOne({
      username: { $regex: new RegExp('^' + login.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i') },
    });
    user = byUsername;
  }
  if (!user) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  const hash = user.passwordHash ?? user.password;
  if (!hash || typeof hash !== 'string') {
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  const isBcrypt = hash.startsWith('$2');
  let ok = false;
  if (isBcrypt) {
    ok = await bcrypt.compare(password, hash);
  } else {
    ok = password === hash;
  }
  if (!ok) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  // Migrate: if app stored plain password, save bcrypt so future logins are secure
  if (!isBcrypt && !user.passwordHash) {
    const passwordHash = await bcrypt.hash(password, 10);
    await users.updateOne(
      { _id: user._id },
      { $set: { passwordHash }, $unset: { password: '' } }
    ).catch(() => {});
  }

  const id = user._id.toString();
  const balance = typeof user.balance === 'number' ? Math.max(0, Math.round(user.balance * 1000) / 1000) : 0;
  const role = user.role || 'user';
  const userEmail = user.email || user.username || '';
  const token = jwt.sign({ id, email: userEmail, role }, JWT_SECRET, { expiresIn: '7d' });
  res.cookie('token', token, COOKIE_OPTS);
  res.json({
    token,
    user: { id, email: userEmail, username: user.username, role, balance },
  });
});

router.post('/logout', (req, res) => {
  res.clearCookie('token');
  res.json({ ok: true });
});

router.get('/me', async (req, res) => {
  if (!JWT_SECRET) return res.status(503).json({ error: 'Server misconfiguration' });
  const token = req.cookies?.token || req.headers?.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Not authenticated' });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const db = req.db;
    if (!db) return res.status(503).json({ error: 'Database not available' });
    const userId = payload.id || payload.userId;
    if (!userId) return res.status(401).json({ error: 'Invalid token' });
    const user = await db.collection('users').findOne({ _id: new ObjectId(userId) });
    if (!user) return res.status(401).json({ error: 'User not found' });
    const balance = typeof user.balance === 'number' ? Math.max(0, Math.round(user.balance * 1000) / 1000) : 0;
    res.json({
      user: {
        id: user._id.toString(),
        email: user.email,
        username: user.username,
        role: user.role,
        balance,
      },
    });
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
});

module.exports = router;
