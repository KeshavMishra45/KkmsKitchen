const app = require('../src/app');
const { ensureDatabase } = require('../src/bootstrap');

module.exports = async (req, res) => {
  try {
    await ensureDatabase();
    return app(req, res);
  } catch (error) {
    console.error('Database initialization failed:', error.message);
    res.status(500).json({ message: 'The API could not connect to MongoDB Atlas.' });
  }
};
