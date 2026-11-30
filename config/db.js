const mongoose = require('mongoose');

/**
 * Connect to MongoDB using the configured MONGODB_URI.
 * Keeps connection logic isolated for clean server startup and seeding.
 */
async function connectDB(uri = process.env.MONGODB_URI) {
  const targetUri =
    uri || (process.env.NODE_ENV === 'production' ? '' : 'mongodb://127.0.0.1:27017/campus_lost_found');

  if (!targetUri) {
    throw new Error(
      'MONGODB_URI is not set. Add your MongoDB Atlas connection string in Environment Variables.'
    );
  }

  mongoose.set('strictQuery', true);
  const conn = await mongoose.connect(targetUri, {
    serverSelectionTimeoutMS: 5000,
  });
  return conn;
}

module.exports = { connectDB };
