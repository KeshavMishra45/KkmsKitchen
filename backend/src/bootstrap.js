const connectDB = require('./db/db');
const dishRepository = require('./repositories/dish.repository');

let readyPromise = null;

async function initialize() {
  await connectDB();
  await dishRepository.seed();
}

function ensureDatabase() {
  if (!readyPromise) {
    readyPromise = initialize().catch((error) => {
      readyPromise = null;
      throw error;
    });
  }
  return readyPromise;
}

module.exports = { ensureDatabase };
