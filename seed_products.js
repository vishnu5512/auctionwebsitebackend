const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const Product = require('./models/Product');
const User = require('./models/User');

const seedData = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('MongoDB connected for seeding');

    // Make sure uploads directory exists
    const uploadsDir = path.join(__dirname, 'uploads');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir);
    }

    // Find a seller to own the products
    const seller = await User.findOne({ role: 'seller' });
    if (!seller) {
      console.log('No seller found. Please create a seller first.');
      process.exit(1);
    }

    // Source images paths
    const artifactsDir = 'C:\\Users\\User\\.gemini\\antigravity-ide\\brain\\a5fe5855-a681-43d8-a620-b581963fc31c';
    const images = [
      { name: 'rolex_daytona_1782107696574.png', url: '/uploads/rolex.png' },
      { name: 'roman_coin_1782107707733.png', url: '/uploads/coin.png' },
      { name: 'oil_painting_1782107717766.png', url: '/uploads/painting.png' },
      { name: 'victorian_desk_1782107730494.png', url: '/uploads/desk.png' },
      { name: 'first_edition_book_1782107746189.png', url: '/uploads/book.png' },
      { name: 'vintage_camera_1782107772142.png', url: '/uploads/camera.png' },
    ];

    for (const img of images) {
      const src = path.join(artifactsDir, img.name);
      const dest = path.join(uploadsDir, path.basename(img.url));
      if (fs.existsSync(src)) {
        fs.copyFileSync(src, dest);
      } else {
        console.log(`Source image not found: ${src}`);
      }
    }

    const endDate = new Date();
    endDate.setDate(endDate.getDate() + 7); // 7 days from now

    const products = [
      {
        title: '1960s Vintage Rolex Daytona',
        description: 'A highly detailed, professional product photography shot of a 1960s Vintage Rolex Daytona watch on a dark background. Excellent condition.',
        category: 'Watches',
        startingPrice: 5000,
        bidIncrement: 100,
        currentBid: 5000,
        endDate: endDate,
        seller: seller._id,
        images: [images[0].url]
      },
      {
        title: 'Rare Ancient Roman Gold Coin',
        description: 'A high-resolution macro shot of a rare ancient Roman gold coin, well lit, showing intricate details. Authenticated and graded.',
        category: 'Coins',
        startingPrice: 1200,
        bidIncrement: 50,
        currentBid: 1200,
        endDate: endDate,
        seller: seller._id,
        images: [images[1].url]
      },
      {
        title: 'Original Abstract Oil Painting',
        description: 'A beautiful, vibrant original abstract oil painting on canvas, displayed on an easel. Painted by a local artist.',
        category: 'Art',
        startingPrice: 800,
        bidIncrement: 25,
        currentBid: 800,
        endDate: endDate,
        seller: seller._id,
        images: [images[2].url]
      },
      {
        title: 'Antique Victorian Mahogany Desk',
        description: 'A polished Antique Victorian Mahogany Desk in a well-lit studio setting. Perfect for a classic study or office.',
        category: 'Furniture',
        startingPrice: 2500,
        bidIncrement: 50,
        currentBid: 2500,
        endDate: endDate,
        seller: seller._id,
        images: [images[3].url]
      },
      {
        title: 'First Edition Fantasy Novel',
        description: 'A pristine First Edition classic fantasy novel book with a beautiful cover, standing on a wooden table. Highly sought after by collectors.',
        category: 'Books',
        startingPrice: 400,
        bidIncrement: 10,
        currentBid: 400,
        endDate: endDate,
        seller: seller._id,
        images: [images[4].url]
      },
      {
        title: 'Vintage Leica Camera',
        description: 'A high-quality photo of a vintage Leica camera on a wooden desk. Fully functional and comes with original leather case.',
        category: 'Cameras',
        startingPrice: 1500,
        bidIncrement: 50,
        currentBid: 1500,
        endDate: endDate,
        seller: seller._id,
        images: [images[5].url]
      }
    ];

    await Product.insertMany(products);
    console.log('Successfully seeded 6 products');

    process.exit(0);
  } catch (error) {
    console.error('Error seeding data:', error);
    process.exit(1);
  }
};

seedData();
