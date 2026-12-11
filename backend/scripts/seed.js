require('dotenv').config();
const connectDB = require('../src/db/db');
const dishRepository = require('../src/repositories/dish.repository');

async function seed() {
  try {
    await connectDB();
    await dishRepository.seed();
    console.log('Seed dishes are ready in MongoDB Atlas.');
    process.exit(0);
  } catch (error) {
    console.error('Seed failed:', error.message);
    process.exit(1);
  }
}

seed();
