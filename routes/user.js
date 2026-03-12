const express = require('express');
const { ObjectId } = require('mongodb');
const { auth } = require('../middleware/auth');

const router = express.Router();

function getTierFromUser(user) {
  const n = user.tier ?? user.rankTier ?? user.currentTier ?? user.rankLevel ?? user.level;
  if (n == null) return null;
  const num = typeof n === 'number' ? n : parseInt(n, 10);
  return Number.isFinite(num) ? num : null;
}
function getScoreFromUser(user) {
  const stats = user.stats || user.profile || {};
  const n = user.score ?? user.points ?? user.totalScore ?? user.totalPoints ?? user.triviaScore ?? user.rankScore ?? user.xp
    ?? stats.score ?? stats.points ?? stats.totalScore ?? stats.totalPoints ?? stats.triviaScore;
  if (n == null) return null;
  const num = typeof n === 'number' ? n : parseInt(n, 10);
  return Number.isFinite(num) ? num : null;
}
function getRankNameFromUser(user) {
  const s = user.rank ?? user.rankName ?? (user.rankTierName && String(user.rankTierName));
  return typeof s === 'string' && s.trim() ? s.trim() : null;
}
function getOrderFromUser(user) {
  const n = user.order ?? user.rankOrder ?? user.tierOrder;
  if (n == null) return null;
  const num = typeof n === 'number' ? n : parseInt(n, 10);
  return Number.isFinite(num) ? num : null;
}

async function findRankFromTiers(tiersColl, user) {
  const userTier = getTierFromUser(user);
  const userScore = getScoreFromUser(user);
  const userRankStr = getRankNameFromUser(user);
  const userOrder = getOrderFromUser(user);

  if (user.rankId != null) {
    try {
      const rankId = user.rankId instanceof ObjectId ? user.rankId : new ObjectId(user.rankId);
      const doc = await tiersColl.findOne({ _id: rankId });
      if (doc) return doc;
    } catch (_) {}
  }
  if (userTier != null) {
    const doc = await tiersColl.findOne({ $or: [{ tier: userTier }, { tier: String(userTier) }] });
    if (doc) return doc;
  }
  if (userScore != null) {
    const doc = await tiersColl.findOne(
      { minScore: { $lte: userScore } },
      { sort: { minScore: -1 }, limit: 1 }
    );
    if (doc) return doc;
  }
  if (userRankStr) {
    const doc = await tiersColl.findOne({ name: new RegExp('^' + userRankStr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i') });
    if (doc) return doc;
  }
  if (userOrder != null) {
    const doc = await tiersColl.findOne({ order: userOrder });
    if (doc) return doc;
  }
  return null;
}

// Get current user profile (rank from rank_tiers)
router.get('/profile', auth, async (req, res) => {
  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database not available' });
  const user = await db.collection('users').findOne({ _id: new ObjectId(req.user.id) });
  if (!user) return res.status(404).json({ error: 'User not found' });
  const balance = typeof user.balance === 'number' ? Math.max(0, Math.round(user.balance * 1000) / 1000) : 0;

  const tiersColl = db.collection('rank_tiers');
  let tierDoc = await findRankFromTiers(tiersColl, user);
  if (!tierDoc) {
    let altDoc = await db.collection('stats').findOne({ userId: req.user.id });
    if (!altDoc) try { altDoc = await db.collection('stats').findOne({ _id: new ObjectId(req.user.id) }); } catch (_) {}
    if (!altDoc) altDoc = await db.collection('stats').findOne({ _id: req.user.id });
    if (altDoc) tierDoc = await findRankFromTiers(tiersColl, altDoc);
  }
  if (!tierDoc) {
    tierDoc = await tiersColl.findOne({}, { sort: { order: 1 } });
  }
  const rankName = tierDoc ? tierDoc.name : null;
  const rankDescription = tierDoc ? (tierDoc.description || null) : null;
  const rankColor = tierDoc ? (tierDoc.color || null) : null;

  res.json({
    id: user._id.toString(),
    email: user.email,
    username: user.username,
    role: user.role,
    rank: rankName,
    rankDescription,
    rankColor,
    balance,
    createdAt: user.createdAt,
  });
});

router.get('/rank-tiers', auth, async (req, res) => {
  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database not available' });
  const list = await db.collection('rank_tiers').find({}).sort({ order: 1 }).toArray();
  res.json(list.map((t) => ({ tier: t.tier, name: t.name, order: t.order, minScore: t.minScore })));
});

router.patch('/profile', auth, async (req, res) => {
  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database not available' });
  const tier = req.body != null && typeof req.body.tier === 'number' ? req.body.tier : null;
  if (tier == null) return res.status(400).json({ error: 'tier (number) required' });
  const tierDoc = await db.collection('rank_tiers').findOne({ tier });
  if (!tierDoc) return res.status(400).json({ error: 'Invalid tier' });
  await db.collection('users').updateOne(
    { _id: new ObjectId(req.user.id) },
    { $set: { tier } }
  );
  res.json({ ok: true, rank: tierDoc.name });
});

module.exports = router;
