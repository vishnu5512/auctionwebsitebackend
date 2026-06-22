const mongoose = require('mongoose');

const BidSchema = new mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true,
  },
  bidder: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  amount: {
    type: Number,
    required: [true, 'Please add a bidding amount'],
    min: [0.01, 'Bid amount must be greater than 0'],
  },
  timestamp: {
    type: Date,
    default: Date.now,
  },
});

// Compound index to quickly fetch bids for a product sorted by amount descending
BidSchema.index({ product: 1, amount: -1 });

module.exports = mongoose.model('Bid', BidSchema);
