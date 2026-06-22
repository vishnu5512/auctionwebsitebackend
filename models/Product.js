const mongoose = require('mongoose');

const ProductSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Please add a product title'],
    trim: true,
    maxlength: [100, 'Title cannot be more than 100 characters'],
  },
  description: {
    type: String,
    required: [true, 'Please add a description'],
    maxlength: [1000, 'Description cannot be more than 1000 characters'],
  },
  images: {
    type: [String],
    default: [],
  },
  category: {
    type: String,
    required: [true, 'Please add a category'],
    trim: true,
  },
  startingPrice: {
    type: Number,
    required: [true, 'Please add a starting price'],
    min: [0, 'Starting price must be non-negative'],
  },
  bidIncrement: {
    type: Number,
    required: [true, 'Please add a bid increment'],
    min: [0.01, 'Bid increment must be at least 0.01'],
    default: 1,
  },
  currentBid: {
    type: Number,
    default: function () {
      return this.startingPrice;
    },
  },
  currentBidder: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  endDate: {
    type: Date,
    required: [true, 'Please add an auction end date and time'],
  },
  status: {
    type: String,
    enum: ['active', 'ended'],
    default: 'active',
  },
  seller: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

// Index fields for fast search/filter
ProductSchema.index({ title: 'text', description: 'text', category: 1, status: 1 });

module.exports = mongoose.model('Product', ProductSchema);
