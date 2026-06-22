const Product = require('../models/Product');
const Bid = require('../models/Bid');
const User = require('../models/User');
const Notification = require('../models/Notification');

const registerBidSocket = (io) => {
  io.on('connection', (socket) => {
    console.log(`Socket Client Connected: ${socket.id}`);

    // Join room for specific product bidding page
    socket.on('joinRoom', ({ productId }) => {
      socket.join(`room:${productId}`);
      console.log(`Socket client ${socket.id} joined room:${productId}`);
    });

    // Leave room
    socket.on('leaveRoom', ({ productId }) => {
      socket.leave(`room:${productId}`);
      console.log(`Socket client ${socket.id} left room:${productId}`);
    });

    // Handle real-time bidding action
    socket.on('placeBid', async ({ productId, bidderId, amount }, callback) => {
      try {
        const product = await Product.findById(productId);
        if (!product) {
          return callback({ success: false, message: 'Product not found' });
        }

        // Check if active
        if (product.status === 'ended' || new Date(product.endDate) <= new Date()) {
          return callback({ success: false, message: 'This auction has already ended' });
        }

        // Check bidder exists and is buyer
        const bidder = await User.findById(bidderId);
        if (!bidder) {
          return callback({ success: false, message: 'Bidder not found' });
        }
        if (bidder.role !== 'buyer' && bidder.role !== 'admin') {
          return callback({ success: false, message: 'Only buyers can place bids' });
        }

        // Sellers cannot bid on their own products
        if (product.seller.toString() === bidderId) {
          return callback({ success: false, message: 'Sellers cannot bid on their own products' });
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
          return callback({
            success: false,
            message: `Bid must be at least $${minRequiredBid.toFixed(2)} (current bid: $${product.currentBid.toFixed(2)} + increment: $${product.bidIncrement.toFixed(2)})`,
          });
        }

        const previousBidder = product.currentBidder;
        const previousBidAmount = product.currentBid;

        // Create the Bid
        const newBid = await Bid.create({
          product: productId,
          bidder: bidderId,
          amount: amount,
        });

        // Update the Product
        product.currentBid = amount;
        product.currentBidder = bidderId;
        await product.save();

        // Get populated bidder info
        const populatedBid = await Bid.findById(newBid._id).populate('bidder', 'name email');

        // Fetch full updated bid history
        const updatedBids = await Bid.find({ product: productId })
          .populate('bidder', 'name email')
          .sort({ amount: -1, timestamp: -1 });

        // Broadcast to all clients in the product room
        io.to(`room:${productId}`).emit('bidUpdate', {
          currentBid: amount,
          currentBidder: {
            id: bidder._id,
            name: bidder.name,
            email: bidder.email,
          },
          bids: updatedBids,
        });

        // Create notification for seller
        await Notification.create({
          user: product.seller,
          message: `A new live bid of $${amount.toFixed(2)} was placed on your product "${product.title}" by ${bidder.name}.`,
          type: 'bid',
        });

        // If there was a previous bidder, notify them that they have been outbid
        if (previousBidder && previousBidder.toString() !== bidderId) {
          const notification = await Notification.create({
            user: previousBidder,
            message: `You have been outbid on "${product.title}". The new highest bid is $${amount.toFixed(2)}.`,
            type: 'outbid',
          });

          // Also emit a notification event to the specific outbid user if online
          io.emit(`notification:${previousBidder.toString()}`, {
            message: `You have been outbid on "${product.title}". The new highest bid is $${amount.toFixed(2)}.`,
            type: 'outbid',
            notification,
          });
        }

        // Return successful callback
        callback({
          success: true,
          message: 'Bid placed successfully!',
          currentBid: amount,
        });
      } catch (err) {
        console.error('Error placing bid via sockets:', err);
        callback({ success: false, message: 'Internal server error' });
      }
    });

    socket.on('disconnect', () => {
      console.log(`Socket Client Disconnected: ${socket.id}`);
    });
  });
};

module.exports = registerBidSocket;
