const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Product = require('../models/Product');
const Bid = require('../models/Bid');
const Winner = require('../models/Winner');
const { protect, authorize } = require('../middleware/auth');

// Apply admin access check to all endpoints here
router.use(protect);
router.use(authorize('admin'));

// @desc    Get dashboard analytics
// @route   GET /api/admin/analytics
// @access  Private (Admin only)
router.get('/analytics', async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const buyerCount = await User.countDocuments({ role: 'buyer' });
    const sellerCount = await User.countDocuments({ role: 'seller' });
    
    const totalProducts = await Product.countDocuments();
    const activeProducts = await Product.countDocuments({ status: 'active' });
    const endedProducts = await Product.countDocuments({ status: 'ended' });

    const totalBids = await Bid.countDocuments();
    
    // Calculate total transactional volume (winning bids from Winner collection)
    const winners = await Winner.find();
    const totalVolume = winners.reduce((acc, curr) => acc + curr.winningBid, 0);

    // Get categories distribution
    const categoriesData = await Product.aggregate([
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 },
        },
      },
    ]);

    res.json({
      success: true,
      analytics: {
        totalUsers,
        buyerCount,
        sellerCount,
        totalProducts,
        activeProducts,
        endedProducts,
        totalBids,
        totalVolume,
        categoriesData,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// @desc    Get all users list
// @route   GET /api/admin/users
// @access  Private (Admin only)
router.get('/users', async (req, res) => {
  try {
    const users = await User.find().sort({ createdAt: -1 });
    res.json({ success: true, count: users.length, users });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// @desc    Update user details (change role)
// @route   PUT /api/admin/users/:id
// @access  Private (Admin only)
router.put('/users/:id', async (req, res) => {
  const { role } = req.body;

  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (role) {
      user.role = role;
      await user.save();
    }

    res.json({ success: true, message: 'User updated successfully', user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// @desc    Delete user account
// @route   DELETE /api/admin/users/:id
// @access  Private (Admin only)
router.delete('/users/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Do not delete currently logged in admin themselves
    if (user._id.toString() === req.user.id) {
      return res.status(400).json({ success: false, message: 'You cannot delete your own admin account' });
    }

    // Remove user products and bids
    await Product.deleteMany({ seller: user._id });
    await Bid.deleteMany({ bidder: user._id });
    await User.findByIdAndDelete(req.params.id);

    res.json({ success: true, message: 'User account and related data deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// @desc    Delete a specific bid & revert product state to previous highest bid
// @route   DELETE /api/admin/bids/:id
// @access  Private (Admin only)
router.delete('/bids/:id', async (req, res) => {
  try {
    const bid = await Bid.findById(req.params.id);
    if (!bid) {
      return res.status(404).json({ success: false, message: 'Bid not found' });
    }

    const productId = bid.product;

    // Delete the bid document
    await Bid.findByIdAndDelete(req.params.id);

    // Retrieve the product
    const product = await Product.findById(productId);
    if (product) {
      // Find remaining bids for this product, sorted descending
      const remainingBids = await Bid.find({ product: productId }).sort({ amount: -1 });

      if (remainingBids.length > 0) {
        // Set product bid to the remaining highest bid
        product.currentBid = remainingBids[0].amount;
        product.currentBidder = remainingBids[0].bidder;
      } else {
        // Reset to starting price
        product.currentBid = product.startingPrice;
        product.currentBidder = null;
      }
      await product.save();
    }

    res.json({
      success: true,
      message: 'Bid deleted successfully and product bidding state updated.',
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
