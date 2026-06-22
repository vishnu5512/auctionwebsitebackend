const Product = require('../models/Product');
const Winner = require('../models/Winner');
const Notification = require('../models/Notification');
const User = require('../models/User');

const startAuctionScheduler = (io) => {
  // Run scheduler check every 10 seconds
  setInterval(async () => {
    try {
      const now = new Date();
      // Find all active products where end date is in the past
      const expiredProducts = await Product.find({
        status: 'active',
        endDate: { $lte: now },
      });

      if (expiredProducts.length > 0) {
        console.log(`Scheduler found ${expiredProducts.length} expired auctions. Processing...`);

        for (const product of expiredProducts) {
          // Mark product status as ended
          product.status = 'ended';
          await product.save();

          console.log(`Auction ended for product: ${product.title} (ID: ${product._id})`);

          if (product.currentBidder) {
            // We have a winner!
            const winnerId = product.currentBidder;
            const winningBidAmount = product.currentBid;

            // Create Winner record
            await Winner.create({
              product: product._id,
              winner: winnerId,
              winningBid: winningBidAmount,
            });

            // Get names for notifications
            const winnerUser = await User.findById(winnerId);
            const sellerUser = await User.findById(product.seller);

            const winnerName = winnerUser ? winnerUser.name : 'Buyer';
            const sellerName = sellerUser ? sellerUser.name : 'Seller';

            // Create Notification for the winner (Buyer)
            const winnerNotif = await Notification.create({
              user: winnerId,
              message: `Congratulations! You won the auction for "${product.title}" with a final bid of $${winningBidAmount.toFixed(2)}.`,
              type: 'won',
            });

            // Create Notification for the seller
            const sellerNotif = await Notification.create({
              user: product.seller,
              message: `Your auction for "${product.title}" has ended. The winner is ${winnerName} with a winning bid of $${winningBidAmount.toFixed(2)}.`,
              type: 'status',
            });

            // Emit live updates if Socket.io server is running
            if (io) {
              // Notify product room
              io.to(`room:${product._id}`).emit('auctionEnded', {
                productId: product._id,
                winner: {
                  id: winnerId,
                  name: winnerName,
                },
                winningBid: winningBidAmount,
              });

              // Notify winner and seller directly
              io.emit(`notification:${winnerId.toString()}`, {
                message: `Congratulations! You won the auction for "${product.title}" with a final bid of $${winningBidAmount.toFixed(2)}.`,
                type: 'won',
                notification: winnerNotif,
              });

              io.emit(`notification:${product.seller.toString()}`, {
                message: `Your auction for "${product.title}" has ended. The winner is ${winnerName} with a winning bid of $${winningBidAmount.toFixed(2)}.`,
                type: 'status',
                notification: sellerNotif,
              });
            }

            console.log(`Awarded winner ${winnerName} for "${product.title}"`);
          } else {
            // No bids were placed
            const sellerNotif = await Notification.create({
              user: product.seller,
              message: `Your auction for "${product.title}" has ended with no bids.`,
              type: 'status',
            });

            if (io) {
              io.to(`room:${product._id}`).emit('auctionEnded', {
                productId: product._id,
                winner: null,
                winningBid: 0,
              });

              io.emit(`notification:${product.seller.toString()}`, {
                message: `Your auction for "${product.title}" has ended with no bids.`,
                type: 'status',
                notification: sellerNotif,
              });
            }

            console.log(`Auction ended with no bids for "${product.title}"`);
          }
        }
      }
    } catch (error) {
      console.error('Error running auction scheduler:', error);
    }
  }, 10000); // 10 seconds check interval
};

module.exports = startAuctionScheduler;
