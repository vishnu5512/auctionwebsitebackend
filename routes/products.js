const express = require('express');
const router = express.Router();
const Product = require('../models/Product');
const Bid = require('../models/Bid');
const { protect, authorize } = require('../middleware/auth');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Ensure uploads folder exists
const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer storage engine configuration
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

// File validation filter (images only)
const fileFilter = (req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png|webp|gif/;
  const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = allowedTypes.test(file.mimetype);
  
  if (extname && mimetype) {
    return cb(null, true);
  } else {
    cb(new Error('Only image files (jpg, jpeg, png, webp, gif) are allowed!'));
  }
};

const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: fileFilter
});

// @desc    Upload product image
// @route   POST /api/products/upload
// @access  Private (Seller/Admin)
router.post('/upload', protect, authorize('seller', 'admin'), (req, res) => {
  upload.single('image')(req, res, function (err) {
    if (err instanceof multer.MulterError) {
      return res.status(400).json({ success: false, message: `Upload error: ${err.message}` });
    } else if (err) {
      return res.status(400).json({ success: false, message: err.message });
    }

    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please select an image file to upload' });
    }

    // Return the relative static path (Express serves this via path static middleware)
    const fileUrl = `/uploads/${req.file.filename}`;
    res.json({
      success: true,
      message: 'File uploaded successfully!',
      url: fileUrl
    });
  });
});


// @desc    Get all products (with filters & search & sorting)
// @route   GET /api/products
// @access  Public
router.get('/', async (req, res) => {
  try {
    const { search, category, status, minPrice, maxPrice, sort } = req.query;
    let query = {};

    // Filter by active/ended status
    if (status) {
      query.status = status;
    }

    // Filter by category
    if (category && category !== 'All') {
      query.category = category;
    }

    // Text search (case-insensitive text search if search index exists, or standard regex fallback)
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }

    // Price range filters (on currentBid or startingPrice if no bids)
    if (minPrice || maxPrice) {
      query.currentBid = {};
      if (minPrice) query.currentBid.$gte = Number(minPrice);
      if (maxPrice) query.currentBid.$lte = Number(maxPrice);
    }

    // Find query
    let findQuery = Product.find(query).populate('seller', 'name email').populate('currentBidder', 'name email');

    // Sorting
    if (sort) {
      if (sort === 'ending-soon') {
        findQuery = findQuery.sort({ endDate: 1 });
      } else if (sort === 'newest') {
        findQuery = findQuery.sort({ createdAt: -1 });
      } else if (sort === 'price-low') {
        findQuery = findQuery.sort({ currentBid: 1 });
      } else if (sort === 'price-high') {
        findQuery = findQuery.sort({ currentBid: -1 });
      }
    } else {
      findQuery = findQuery.sort({ createdAt: -1 }); // Default to newest
    }

    const products = await findQuery;
    res.json({ success: true, count: products.length, products });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// @desc    Get live active auctions
// @route   GET /api/products/live
// @access  Public
router.get('/live', async (req, res) => {
  try {
    const products = await Product.find({ status: 'active' })
      .populate('seller', 'name email')
      .populate('currentBidder', 'name email')
      .sort({ endDate: 1 })
      .limit(6);
    res.json({ success: true, products });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// @desc    Get featured products
// @route   GET /api/products/featured
// @access  Public
router.get('/featured', async (req, res) => {
  try {
    // For features, we select products with the highest current bids or ending soonest
    const products = await Product.find({ status: 'active' })
      .populate('seller', 'name email')
      .sort({ currentBid: -1 })
      .limit(4);
    res.json({ success: true, products });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// @desc    Get products listed by logged in Seller
// @route   GET /api/products/seller/my-products
// @access  Private (Seller/Admin)
router.get('/seller/my-products', protect, authorize('seller', 'admin'), async (req, res) => {
  try {
    const products = await Product.find({ seller: req.user.id }).sort({ createdAt: -1 });
    
    // We will attach total bids count to each product dynamically
    const productsWithBidsCount = await Promise.all(
      products.map(async (prod) => {
        const bidsCount = await Bid.countDocuments({ product: prod._id });
        return {
          ...prod.toObject(),
          bidsCount,
        };
      })
    );

    res.json({ success: true, products: productsWithBidsCount });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// @desc    Get single product details
// @route   GET /api/products/:id
// @access  Public
router.get('/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id)
      .populate('seller', 'name email')
      .populate('currentBidder', 'name email');

    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    // Fetch bid history for this product
    const bids = await Bid.find({ product: product._id })
      .populate('bidder', 'name email')
      .sort({ amount: -1, timestamp: -1 });

    res.json({ success: true, product, bids });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// @desc    Create new product auction
// @route   POST /api/products
// @access  Private (Seller/Admin)
router.post('/', protect, authorize('seller', 'admin'), async (req, res) => {
  const { title, description, images, category, startingPrice, bidIncrement, endDate } = req.body;

  try {
    if (!title || !description || !category || !startingPrice || !endDate) {
      return res.status(400).json({ success: false, message: 'Please provide all required fields' });
    }

    const product = await Product.create({
      title,
      description,
      images: images || [],
      category,
      startingPrice,
      currentBid: startingPrice, // currentBid is starting price initially
      bidIncrement: bidIncrement || 1,
      endDate: new Date(endDate),
      seller: req.user.id,
    });

    res.status(201).json({ success: true, product });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// @desc    Update product auction
// @route   PUT /api/products/:id
// @access  Private (Seller/Admin)
router.put('/:id', protect, authorize('seller', 'admin'), async (req, res) => {
  try {
    let product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    // Check if user owns product (unless admin)
    if (product.seller.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(401).json({ success: false, message: 'Not authorized to edit this product' });
    }

    // Check if bidding has started. If yes, prevent changes (unless Admin)
    const totalBids = await Bid.countDocuments({ product: product._id });
    if (totalBids > 0 && req.user.role !== 'admin') {
      return res.status(400).json({ success: false, message: 'Cannot edit product because bidding has already started' });
    }

    // Prevent changing seller and bids fields via PUT
    const updatableFields = { ...req.body };
    delete updatableFields.seller;
    delete updatableFields.currentBid;
    delete updatableFields.currentBidder;

    product = await Product.findByIdAndUpdate(req.params.id, updatableFields, {
      new: true,
      runValidators: true,
    });

    res.json({ success: true, product });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// @desc    Delete product auction
// @route   DELETE /api/products/:id
// @access  Private (Seller/Admin)
router.delete('/:id', protect, authorize('seller', 'admin'), async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    // Check if user owns product (unless admin)
    if (product.seller.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(401).json({ success: false, message: 'Not authorized to delete this product' });
    }

    // Optional: Sellers cannot delete if bids already placed, to ensure marketplace trust
    const totalBids = await Bid.countDocuments({ product: product._id });
    if (totalBids > 0 && req.user.role !== 'admin') {
      return res.status(400).json({ success: false, message: 'Sellers cannot delete products with active bids' });
    }

    // Remove the product and related bids
    await Product.findByIdAndDelete(req.params.id);
    await Bid.deleteMany({ product: req.params.id });

    res.json({ success: true, message: 'Product and related bids successfully deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
