const jwt = require('jsonwebtoken');
const { ObjectId } = require('mongodb');
const JWT_SECRET = process.env.JWT_SECRET || (process.env.NODE_ENV === 'production' ? null : 'krd-dev-secret-change-in-production');

function auth(req, res, next) {
  if (!JWT_SECRET) {
    return res.status(503).json({ error: 'Server misconfiguration: JWT_SECRET required in production' });
  }
  const token = req.cookies?.token || req.headers?.authorization?.replace('Bearer ', '');
  if (!token) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    // App tokens use userId; website uses id. Support both so one account works everywhere.
    req.user = {
      id: payload.id || payload.userId,
      email: payload.email,
      role: payload.role,
    };
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

/** Checks admin/creator using the user's current role in the database (not the JWT).
 *  So if you change a user to admin in MongoDB, it works without re-login. */
async function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database not available' });
  try {
    const user = await db.collection('users').findOne({ _id: new ObjectId(req.user.id) });
    if (!user) return res.status(401).json({ error: 'User not found' });
    const role = user.role || 'user';
    if (role !== 'admin' && role !== 'creator') {
      return res.status(403).json({ error: 'Admin or creator required' });
    }
    req.user.role = role; // keep in sync for later use
    next();
  } catch (err) {
    console.error('requireAdmin error:', err);
    return res.status(500).json({ error: 'Permission check failed' });
  }
}

/** Only role === 'admin' (no creator). Use for news publish/edit/delete. */
async function requireAdminOnly(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database not available' });
  try {
    const user = await db.collection('users').findOne({ _id: new ObjectId(req.user.id) });
    if (!user) return res.status(401).json({ error: 'User not found' });
    const role = user.role || 'user';
    if (role !== 'admin') {
      return res.status(403).json({ error: 'Admin only' });
    }
    req.user.role = role;
    next();
  } catch (err) {
    console.error('requireAdminOnly error:', err);
    return res.status(500).json({ error: 'Permission check failed' });
  }
}

module.exports = { auth, requireAdmin, requireAdminOnly, JWT_SECRET };
