const express = require('express');
const { ObjectId } = require('mongodb');
const { auth, requireAdminOnly } = require('../middleware/auth');

const router = express.Router();

// List all news (public) – newest first
router.get('/', async (req, res) => {
  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database not available' });
  const list = await db.collection('news').find({}).sort({ createdAt: -1 }).limit(100).toArray();
  res.json(list.map((n) => ({
    id: n._id.toString(),
    title: n.title,
    content: n.content,
    imageUrl: n.imageUrl || null,
    createdAt: n.createdAt,
    authorId: n.authorId,
  })));
});

// Create news (admin only)
router.post('/', auth, requireAdminOnly, async (req, res) => {
  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database not available' });
  const { title, content, imageUrl } = req.body || {};
  if (!title || typeof title !== 'string' || !title.trim()) {
    return res.status(400).json({ error: 'Title required' });
  }
  if (!content || typeof content !== 'string' || !content.trim()) {
    return res.status(400).json({ error: 'Content required' });
  }
  const doc = {
    title: title.trim(),
    content: content.trim(),
    imageUrl: typeof imageUrl === 'string' ? imageUrl.trim() || null : null,
    authorId: req.user.id,
    createdAt: new Date(),
  };
  const result = await db.collection('news').insertOne(doc);
  res.status(201).json({
    id: result.insertedId.toString(),
    title: doc.title,
    content: doc.content,
    imageUrl: doc.imageUrl,
    createdAt: doc.createdAt,
  });
});

// Update news (admin only)
router.patch('/:id', auth, requireAdminOnly, async (req, res) => {
  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database not available' });
  let id;
  try {
    id = new ObjectId(req.params.id);
  } catch {
    return res.status(400).json({ error: 'Invalid id' });
  }
  const { title, content, imageUrl } = req.body || {};
  const update = {};
  if (typeof title === 'string' && title.trim()) update.title = title.trim();
  if (typeof content === 'string') update.content = content.trim();
  if (req.body && 'imageUrl' in req.body) update.imageUrl = (typeof imageUrl === 'string' && imageUrl.trim()) ? imageUrl.trim() : null;
  if (Object.keys(update).length === 0) return res.status(400).json({ error: 'Provide title, content, or imageUrl' });
  const result = await db.collection('news').updateOne({ _id: id }, { $set: update });
  if (result.matchedCount === 0) return res.status(404).json({ error: 'Not found' });
  res.json({ ok: true });
});

// Delete news (admin only)
router.delete('/:id', auth, requireAdminOnly, async (req, res) => {
  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database not available' });
  let id;
  try {
    id = new ObjectId(req.params.id);
  } catch {
    return res.status(400).json({ error: 'Invalid id' });
  }
  const result = await db.collection('news').deleteOne({ _id: id });
  if (result.deletedCount === 0) return res.status(404).json({ error: 'Not found' });
  res.json({ ok: true });
});

module.exports = router;
