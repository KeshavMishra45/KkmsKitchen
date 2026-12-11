require('dotenv').config();
const app = require('./src/app');
const { ensureDatabase } = require('./src/bootstrap');

const PORT = process.env.PORT || 5050;

async function start() {
  try {
    await ensureDatabase();
    const server = app.listen(PORT, () => {
      console.log(`KKM's Kitchen API running at http://localhost:${PORT}`);
    });
    server.on('error', (error) => {
      console.error('Server error:', error.message);
      process.exit(1);
    });
  } catch (error) {
    console.error('\nKKM\'s Kitchen could not start:', error.message);
    console.error('Make sure MONGODB_URI in backend/.env is a valid MongoDB Atlas connection string.');
    process.exit(1);
  }
}

start();
