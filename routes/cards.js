const express = require('express');
const { ObjectId } = require('mongodb');
const { auth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

/** List all card types with stock count (available PINs). Public. */
router.get('/', async (req, res) => {
  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database not available' });
  try {
    const types = await db.collection('card_types').find({}).sort({ sortOrder: 1, createdAt: 1 }).toArray();
    const list = await Promise.all(
      types.map(async (t) => {
        const stock = await db.collection('card_pins').countDocuments({
          cardTypeId: t._id,
          usedAt: null,
        });
        return {
          id: t._id.toString(),
          name: t.name,
          priceKrd: typeof t.priceKrd === 'number' ? t.priceKrd : 0,
          stock,
          imageUrl: t.imageUrl || null,
          createdAt: t.createdAt,
        };
      })
    );
    res.json(list);
  } catch (err) {
    console.error('Cards list error:', err);
    res.status(500).json({ error: 'Failed to load cards' });
  }
});

/** Create card type (admin/creator). */
router.post('/', auth, requireAdmin, async (req, res) => {
  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database not available' });
  const { name, priceKrd } = req.body || {};
  if (!name || typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: 'Name required' });
  }
  const price = typeof priceKrd === 'number' && priceKrd >= 0 ? priceKrd : 0;
  const imageUrl = typeof req.body?.imageUrl === 'string' ? req.body.imageUrl.trim() || null : null;
  const doc = {
    name: name.trim(),
    priceKrd: price,
    imageUrl: imageUrl || undefined,
    createdAt: new Date(),
    sortOrder: 0,
  };
  const result = await db.collection('card_types').insertOne(doc);
  res.status(201).json({
    id: result.insertedId.toString(),
    name: doc.name,
    priceKrd: doc.priceKrd,
    stock: 0,
    imageUrl: doc.imageUrl || null,
  });
});

/** Update card type (admin/creator). */
router.patch('/:id', auth, requireAdmin, async (req, res) => {
  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database not available' });
  let id;
  try {
    id = new ObjectId(req.params.id);
  } catch {
    return res.status(400).json({ error: 'Invalid id' });
  }
  const { name, priceKrd, imageUrl } = req.body || {};
  const update = {};
  if (typeof name === 'string' && name.trim()) update.name = name.trim();
  if (typeof priceKrd === 'number' && priceKrd >= 0) update.priceKrd = priceKrd;
  if (typeof imageUrl === 'string') update.imageUrl = imageUrl.trim() || null;
  if (Object.keys(update).length === 0) return res.status(400).json({ error: 'Provide name, priceKrd, or imageUrl' });
  const result = await db.collection('card_types').updateOne({ _id: id }, { $set: update });
  if (result.matchedCount === 0) return res.status(404).json({ error: 'Card type not found' });
  res.json({ ok: true });
});

/** Add one PIN for a card type (admin/creator). */
router.post('/:id/pins', auth, requireAdmin, async (req, res) => {
  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database not available' });
  let id;
  try {
    id = new ObjectId(req.params.id);
  } catch {
    return res.status(400).json({ error: 'Invalid id' });
  }
  const card = await db.collection('card_types').findOne({ _id: id });
  if (!card) return res.status(404).json({ error: 'Card type not found' });
  const pinCode = req.body?.pinCode;
  if (typeof pinCode !== 'string' || !pinCode.trim()) {
    return res.status(400).json({ error: 'pinCode required' });
  }
  await db.collection('card_pins').insertOne({
    cardTypeId: id,
    pinCode: pinCode.trim(),
    usedAt: null,
    createdAt: new Date(),
  });
  res.status(201).json({ ok: true });
});

/** Delete card type and its PINs (admin/creator). Purchases are kept for history. */
router.delete('/:id', auth, requireAdmin, async (req, res) => {
  try {
    const db = req.db;
    if (!db) return res.status(503).json({ error: 'Database not available' });
    let id;
    try {
      id = new ObjectId(req.params.id);
    } catch {
      return res.status(400).json({ error: 'Invalid id' });
    }
    const card = await db.collection('card_types').findOne({ _id: id });
    if (!card) return res.status(404).json({ error: 'Card type not found' });
    await db.collection('card_pins').deleteMany({ cardTypeId: id });
    await db.collection('card_types').deleteOne({ _id: id });
    return res.json({ ok: true });
  } catch (err) {
    console.error('Delete card error:', err);
    return res.status(500).json({ error: err.message || 'Failed to remove card' });
  }
});

/** Buy one card: deduct balance, assign PIN, record purchase (logged-in user). */
router.post('/:id/buy', auth, async (req, res) => {
  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database not available' });
  const userId = req.user.id;
  let cardTypeId;
  try {
    cardTypeId = new ObjectId(req.params.id);
  } catch {
    return res.status(400).json({ error: 'Invalid id' });
  }
  const card = await db.collection('card_types').findOne({ _id: cardTypeId });
  if (!card) return res.status(404).json({ error: 'Card not found' });
  const price = typeof card.priceKrd === 'number' && card.priceKrd >= 0 ? card.priceKrd : 0;

  const user = await db.collection('users').findOne({ _id: new ObjectId(userId) });
  if (!user) return res.status(401).json({ error: 'User not found' });
  const currentBalance = typeof user.balance === 'number' ? Math.max(0, Math.round(user.balance * 1000) / 1000) : 0;
  if (currentBalance < price) return res.status(400).json({ error: 'Insufficient KRD balance' });

  const usedPin = await db.collection('card_pins').findOneAndUpdate(
    { cardTypeId, usedAt: null },
    { $set: { usedAt: new Date() } },
    { returnDocument: 'after' }
  );
  if (!usedPin || !usedPin.pinCode) return res.status(400).json({ error: 'Out of stock' });

  const newBalance = currentBalance - price;
  await db.collection('users').updateOne(
    { _id: new ObjectId(userId) },
    { $set: { balance: newBalance } }
  );
  await db.collection('purchases').insertOne({
    userId,
    cardTypeId: cardTypeId.toString(),
    cardName: card.name,
    pinCode: usedPin.pinCode,
    priceKrd: price,
    createdAt: new Date(),
  });

  res.json({
    pinCode: usedPin.pinCode,
    cardName: card.name,
    balance: newBalance,
  });
});

/** Get purchase history for current user. */
router.get('/purchases', auth, async (req, res) => {
  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database not available' });
  const list = await db.collection('purchases').find({ userId: req.user.id }).sort({ createdAt: -1 }).limit(100).toArray();
  res.json(list.map((p) => ({
    id: p._id.toString(),
    cardName: p.cardName,
    pinCode: p.pinCode,
    priceKrd: p.priceKrd,
    createdAt: p.createdAt,
  })));
});

module.exports = router;
