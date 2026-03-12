const express = require('express');
const router = express.Router();

/**
 * GET /api/stats
 * Returns live stats for the social proof strip:
 * - totalUsers: count from users collection
 * - totalKrdEarned: sum of all user balances in krd_db (live from database)
 */
router.get('/', async (req, res) => {
  const db = req.db;
  if (!db) {
    return res.status(503).json({ error: 'Database not available' });
  }
  try {
    const totalUsers = await db.collection('users').countDocuments();

    const totalKrdEarnedResult = await db.collection('users').aggregate([
      { $group: { _id: null, total: { $sum: { $ifNull: ['$balance', 0] } } } },
    ]).toArray();
    const totalKrdEarned = totalKrdEarnedResult[0] && typeof totalKrdEarnedResult[0].total === 'number'
      ? Math.round(totalKrdEarnedResult[0].total * 1000) / 1000
      : 0;

    res.json({ totalUsers, totalKrdEarned });
  } catch (err) {
    console.error('Stats error:', err);
    res.status(500).json({ error: 'Failed to load stats' });
  }
});

module.exports = router;
