const express = require('express');
const { ObjectId } = require('mongodb');
const { auth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// List all marketplace items (public)
router.get('/', async (req, res) => {
  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database not available' });
  const list = await db.collection('marketplace').find({}).sort({ createdAt: -1 }).toArray();
  res.json(list.map((m) => ({
    id: m._id.toString(),
    title: m.title,
    description: m.description,
    imageUrl: m.imageUrl || null,
    price: m.price,
    createdAt: m.createdAt,
  })));
});

// Add item (admin/creator)
router.post('/', auth, requireAdmin, async (req, res) => {
  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database not available' });
  const { title, description, imageUrl, price } = req.body || {};
  if (!title) return res.status(400).json({ error: 'Title required' });
  const doc = {
    title: String(title),
    description: String(description || ''),
    imageUrl: imageUrl ? String(imageUrl) : null,
    price: price != null ? Number(price) : 0,
    createdAt: new Date(),
  };
  const result = await db.collection('marketplace').insertOne(doc);
  res.status(201).json({ id: result.insertedId.toString(), ...doc });
});

// Remove item (admin/creator)
router.delete('/:id', auth, requireAdmin, async (req, res) => {
  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database not available' });
  let id;
  try {
    id = new ObjectId(req.params.id);
  } catch {
    return res.status(400).json({ error: 'Invalid id' });
  }
  const result = await db.collection('marketplace').deleteOne({ _id: id });
  if (result.deletedCount === 0) return res.status(404).json({ error: 'Not found' });
  res.json({ ok: true });
});

module.exports = router;
