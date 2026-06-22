const mongoose = require('mongoose');

const WinnerSchema = new mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true,
    unique: true, // One winner per product
  },
  winner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  winningBid: {
    type: Number,
    required: true,
  },
  announcedDate: {
    type: Date,
    default: Date.now,
  },
  notified: {
    type: Boolean,
    default: false,
  },
});

module.exports = mongoose.model('Winner', WinnerSchema);
