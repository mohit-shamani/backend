const mongoose = require('mongoose');
const env = require('./env');

/**
 * MongoDB connection configuration
 * Includes retry logic for production stability
 */
const connectDB = async () => {
  const maxRetries = env.isProduction ? 5 : 1;
  let retries = 0;

  while (retries < maxRetries) {
    try {
      const conn = await mongoose.connect(env.mongodbUri, {
        // Connection options for stability
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
      });

      console.log(`✅ MongoDB Connected: ${conn.connection.host}`);

      // Connection event handlers
      mongoose.connection.on('error', (err) => {
        console.error('❌ MongoDB connection error:', err);
      });

      mongoose.connection.on('disconnected', () => {
        console.warn('⚠️  MongoDB disconnected');
      });

      mongoose.connection.on('reconnected', () => {
        console.log('🔄 MongoDB reconnected');
      });

      return conn;
    } catch (error) {
      retries += 1;
      console.error(`❌ MongoDB connection attempt ${retries} failed:`, error.message);

      if (retries >= maxRetries) {
        console.error('❌ Max retries reached. Exiting...');
        process.exit(1);
      }

      // Wait before retrying (exponential backoff)
      const waitTime = Math.min(1000 * Math.pow(2, retries), 10000);
      console.log(`⏳ Retrying in ${waitTime / 1000} seconds...`);
      await new Promise((resolve) => setTimeout(resolve, waitTime));
    }
  }
};

/**
 * Gracefully close database connection
 */
const closeDB = async () => {
  try {
    await mongoose.connection.close();
    console.log('✅ MongoDB connection closed');
  } catch (error) {
    console.error('❌ Error closing MongoDB connection:', error);
    throw error;
  }
};

module.exports = { connectDB, closeDB };
