const { getSession } = require('../services/session.service');

async function requireAdmin(req, res, next) {
  try {
    const session = await getSession(req, 'admin');
    if (!session) return res.status(401).json({ message: 'Admin authentication required.' });
    next();
  } catch (error) {
    res.status(500).json({ message: 'Unable to verify your admin session.' });
  }
}

async function requireUser(req, res, next) {
  try {
    const session = await getSession(req, 'customer');
    if (!session?.userId) return res.status(401).json({ message: 'Please sign in to continue.' });
    req.userId = String(session.userId);
    next();
  } catch (error) {
    res.status(500).json({ message: 'Unable to verify your session.' });
  }
}

module.exports = { requireAdmin, requireUser };
