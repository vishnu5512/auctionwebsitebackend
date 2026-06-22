const express = require('express');
const router = express.Router();
const Winner = require('../models/Winner');
const { protect, authorize } = require('../middleware/auth');

// @desc    Get all recent winners (winner announcement page data)
// @route   GET /api/winners
// @access  Public
router.get('/', async (req, res) => {
  try {
    const winners = await Winner.find()
      .populate('product', 'title description images category startingPrice seller')
      .populate('winner', 'name email')
      .sort({ announcedDate: -1 });

    res.json({ success: true, count: winners.length, winners });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// @desc    Get auctions won by currently logged in buyer
// @route   GET /api/winners/my-wins
// @access  Private (Buyer)
router.get('/my-wins', protect, authorize('buyer', 'admin'), async (req, res) => {
  try {
    const wins = await Winner.find({ winner: req.user.id })
      .populate({
        path: 'product',
        populate: {
          path: 'seller',
          select: 'name email',
        },
      })
      .sort({ announcedDate: -1 });

    res.json({ success: true, wins });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
