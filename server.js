require('dotenv').config();
const { connectDB } = require('./config/db');
const { createApp } = require('./app');
const { seedIfEmpty } = require('./seed/seedData');

const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  try {
    await connectDB();
    console.log('Connected to MongoDB successfully.');
    await seedIfEmpty();

    const app = createApp();
    app.listen(PORT, () => {
      console.log(`Campus Lost & Found Portal running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

startServer();
