const mongoose = require('mongoose');
const path = require('path');
// Load environment variables from backend/.env
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const User = require('../models/User');
const Product = require('../models/Product');
const Bid = require('../models/Bid');
const Winner = require('../models/Winner');
const Notification = require('../models/Notification');

const connectDB = require('../config/db');

const seedData = async () => {
  try {
    await connectDB();

    console.log('Clearing existing database collections...');
    await User.deleteMany();
    await Product.deleteMany();
    await Bid.deleteMany();
    await Winner.deleteMany();
    await Notification.deleteMany();

    console.log('Seeding users...');
    // Note: User pre('save') hashes the password automatically
    const admin = await User.create({
      name: 'System Admin',
      email: 'admin@auction.com',
      password: 'admin123',
      role: 'admin',
    });

    const seller = await User.create({
      name: 'John the Seller',
      email: 'seller@auction.com',
      password: 'seller123',
      role: 'seller',
    });

    const buyer1 = await User.create({
      name: 'Alice the Buyer',
      email: 'buyer@auction.com',
      password: 'buyer123',
      role: 'buyer',
    });

    const buyer2 = await User.create({
      name: 'Bob the Bidder',
      email: 'buyer2@auction.com',
      password: 'buyer123',
      role: 'buyer',
    });

    console.log('Users created successfully:');
    console.log(`- Admin: admin@auction.com / admin123`);
    console.log(`- Seller: seller@auction.com / seller123`);
    console.log(`- Buyer 1: buyer@auction.com / buyer123`);
    console.log(`- Buyer 2: buyer2@auction.com / buyer123`);

    console.log('Seeding products...');
    
    // Future dates
    const inFiveMinutes = new Date(Date.now() + 5 * 60 * 1000);
    const inTwoHours = new Date(Date.now() + 2 * 60 * 60 * 1000);
    const inThreeDays = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    // Past dates
    const oneHourAgo = new Date(Date.now() - 1 * 60 * 60 * 1000);
    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);

    // Product 1: Leica Camera (Live, expires in 2 hours)
    const product1 = await Product.create({
      title: 'Vintage Leica M6 Camera (Black)',
      description: 'Stunning condition black paint Leica M6 rangefinder film camera body. Serial number 24xxxxx. Original box, strap, and body cap included. Light meter is fully operational and rangefinder patch is bright and aligned.',
      images: [
        'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1495707902641-75cac588d2e9?auto=format&fit=crop&w=800&q=80'
      ],
      category: 'Electronics',
      startingPrice: 2000,
      currentBid: 2000,
      bidIncrement: 50,
      endDate: inTwoHours,
      seller: seller._id,
      status: 'active',
    });

    // Product 2: Pokémon Card (Live, expires in 5 minutes - for close look countdown)
    const product2 = await Product.create({
      title: '1999 Pokémon Base Set Charizard Holo PSA 8',
      description: 'Iconic holographic Charizard card from the original 1999 Base Set. Graded PSA 8 Near Mint-Mint. Excellent centering, minimal edge wear. Ships securely in custom PSA slab protective sleeve.',
      images: [
        'https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?auto=format&fit=crop&w=800&q=80'
      ],
      category: 'Collectibles',
      startingPrice: 500,
      currentBid: 550,
      bidIncrement: 25,
      currentBidder: buyer1._id,
      endDate: inFiveMinutes,
      seller: seller._id,
      status: 'active',
    });

    // Bid history for Charizard Card
    await Bid.create({
      product: product2._id,
      bidder: buyer1._id,
      amount: 550,
      timestamp: new Date(Date.now() - 2 * 60 * 1000),
    });

    // Product 3: Painting (Live, expires in 3 days)
    const product3 = await Product.create({
      title: 'Original Abstract Oil Painting "Nebula"',
      description: 'Unique abstract painting, hand-painted on premium stretched cotton canvas. Features deep blue, gold leaf, and vibrant pink oil strokes. Measures 30x40 inches. Signed by the local artist on back.',
      images: [
        'https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?auto=format&fit=crop&w=800&q=80'
      ],
      category: 'Art',
      startingPrice: 150,
      currentBid: 170,
      bidIncrement: 10,
      currentBidder: buyer2._id,
      endDate: inThreeDays,
      seller: seller._id,
      status: 'active',
    });

    // Bids for painting
    await Bid.create({
      product: product3._id,
      bidder: buyer1._id,
      amount: 160,
      timestamp: new Date(Date.now() - 10 * 60 * 1000),
    });
    await Bid.create({
      product: product3._id,
      bidder: buyer2._id,
      amount: 170,
      timestamp: new Date(Date.now() - 5 * 60 * 1000),
    });

    // Product 4: Air Jordan Shoes (Expired 1 hour ago, Winner decided)
    const product4 = await Product.create({
      title: 'Autographed Air Jordan 1 Retro High OG',
      description: '2020 Release Air Jordan 1 Retro High Chicago colorway, signed by Michael Jordan on the outer side panel. Includes a Certificate of Authenticity (COA) from Upper Deck. Size US 10. Brand new condition.',
      images: [
        'https://images.unsplash.com/photo-1556906781-9a412961c28c?auto=format&fit=crop&w=800&q=80'
      ],
      category: 'Fashion',
      startingPrice: 300,
      currentBid: 450,
      bidIncrement: 20,
      currentBidder: buyer1._id,
      endDate: oneHourAgo,
      seller: seller._id,
      status: 'ended',
    });

    // Bid history for Shoes
    await Bid.create({
      product: product4._id,
      bidder: buyer2._id,
      amount: 320,
      timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000),
    });
    await Bid.create({
      product: product4._id,
      bidder: buyer1._id,
      amount: 450,
      timestamp: new Date(Date.now() - 3 * 60 * 60 * 1000),
    });

    // Create Winner record for Jordan Shoes
    await Winner.create({
      product: product4._id,
      winner: buyer1._id,
      winningBid: 450,
      announcedDate: oneHourAgo,
      notified: true,
    });

    // Create notifications for Jordan Shoes
    await Notification.create({
      user: buyer1._id,
      message: `Congratulations! You won the auction for "Autographed Air Jordan 1 Retro High OG" with a final bid of $450.00.`,
      type: 'won',
      createdAt: oneHourAgo,
    });

    await Notification.create({
      user: seller._id,
      message: `Your auction for "Autographed Air Jordan 1 Retro High OG" has ended. The winner is Alice the Buyer with a winning bid of $450.00.`,
      type: 'status',
      createdAt: oneHourAgo,
    });

    // Product 5: MacBook Pro (Expired 2 days ago, ended with no bids)
    const product5 = await Product.create({
      title: 'MacBook Pro 16" M1 Max (64GB RAM, 2TB SSD)',
      description: 'Used MacBook Pro 16-inch with Apple M1 Max chip (10-core CPU, 32-core GPU), 64GB Unified RAM, 2TB superfast SSD storage. Battery health is at 92% with only 120 cycles. Mint cosmetic condition.',
      images: [
        'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=800&q=80'
      ],
      category: 'Electronics',
      startingPrice: 1800,
      currentBid: 1800,
      bidIncrement: 50,
      currentBidder: null,
      endDate: twoDaysAgo,
      seller: seller._id,
      status: 'ended',
    });

    const product6 = await Product.create({
      title: 'Rolex Submariner Date 126610LN',
      description: 'Rolex Submariner Date reference 126610LN with black dial and black ceramic bezel. 41mm case size. Brand new condition, fully stickered. Complete set with box, papers, and warranty card dated 2024.',
      images: [
        'https://images.unsplash.com/photo-1547996160-81dfa63595aa?auto=format&fit=crop&w=800&q=80'
      ],
      category: 'Collectibles',
      startingPrice: 12000,
      currentBid: 12000,
      bidIncrement: 250,
      endDate: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000),
      seller: seller._id,
      status: 'active',
    });

    const product7 = await Product.create({
      title: 'Classic Leather Motorcycle Jacket',
      description: 'Handmade full-grain cowhide leather jacket in classic cafe racer style. YKK heavy-duty zippers, quilted satin lining, and armor pockets. Highly durable and windproof design.',
      images: [
        'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=800&q=80'
      ],
      category: 'Fashion',
      startingPrice: 450,
      currentBid: 450,
      bidIncrement: 25,
      endDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
      seller: seller._id,
      status: 'active',
    });

    await Notification.create({
      user: seller._id,
      message: `Your auction for "MacBook Pro 16\\" M1 Max (64GB RAM, 2TB SSD)" has ended with no bids.`,
      type: 'status',
      createdAt: twoDaysAgo,
    });

    console.log('Seeded database successfully with mock products, bids, and winners!');
    mongoose.connection.close();
    console.log('Database connection closed.');
  } catch (error) {
    console.error('Seeding database failed:', error);
    process.exit(1);
  }
};

seedData();
