const express = require('express');
const router = express.Router();
const Product = require('../models/Product');
const Bid = require('../models/Bid');
const Notification = require('../models/Notification');
const { protect, authorize } = require('../middleware/auth');

// @desc    Get bid history for a product
// @route   GET /api/bids/:productId
// @access  Public
router.get('/:productId', async (req, res) => {
  try {
    const bids = await Bid.find({ product: req.params.productId })
      .populate('bidder', 'name email')
      .sort({ amount: -1, timestamp: -1 });

    res.json({ success: true, count: bids.length, bids });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// @desc    Place a bid (REST fallback)
// @route   POST /api/bids/:productId
// @access  Private (Buyer only)
router.post('/:productId', protect, authorize('buyer'), async (req, res) => {
  const { amount } = req.body;
  const productId = req.params.productId;

  try {
    if (!amount) {
      return res.status(400).json({ success: false, message: 'Please provide a bid amount' });
    }

    const product = await Product.findById(productId);

    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    // Check if auction has expired
    if (product.status === 'ended' || new Date(product.endDate) <= new Date()) {
      return res.status(400).json({ success: false, message: 'This auction has already ended' });
    }

    // Sellers cannot bid on their own products
    if (product.seller.toString() === req.user.id) {
      return res.status(400).json({ success: false, message: 'Sellers cannot bid on their own products' });
    }

    // Calculate minimum required bid
    let minRequiredBid;
    const hasBids = product.currentBidder !== null;
    if (!hasBids) {
      minRequiredBid = product.startingPrice;
    } else {
      minRequiredBid = product.currentBid + product.bidIncrement;
    }

    if (amount < minRequiredBid) {
      return res.status(400).json({
        success: false,
        message: `Bid must be at least $${minRequiredBid.toFixed(2)} (current bid: $${product.currentBid.toFixed(2)} + increment: $${product.bidIncrement.toFixed(2)})`,
      });
    }

    // Record the previous bidder to notify them of being outbid
    const previousBidder = product.currentBidder;
    const previousBidAmount = product.currentBid;

    // Create the bid
    const newBid = await Bid.create({
      product: productId,
      bidder: req.user.id,
      amount: amount,
    });

    // Update the product
    product.currentBid = amount;
    product.currentBidder = req.user.id;
    await product.save();

    // Notify the Seller
    await Notification.create({
      user: product.seller,
      message: `A new bid of $${amount.toFixed(2)} was placed on your product "${product.title}" by ${req.user.name}.`,
      type: 'bid',
    });

    // Notify the previous bidder that they have been outbid
    if (previousBidder && previousBidder.toString() !== req.user.id) {
      await Notification.create({
        user: previousBidder,
        message: `You have been outbid on "${product.title}". The new highest bid is $${amount.toFixed(2)}.`,
        type: 'outbid',
      });
    }

    res.status(201).json({
      success: true,
      message: 'Bid placed successfully!',
      bid: newBid,
      product: {
        currentBid: product.currentBid,
        currentBidder: product.currentBidder,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
