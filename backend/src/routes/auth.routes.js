const express = require('express');
const { timingSafeEqual } = require('crypto');
const { createSession, revokeSession } = require('../services/session.service');
const { requireAdmin } = require('../middleware/session-auth');

const router = express.Router();

function safeEqual(first, second) {
  const a = Buffer.from(String(first));
  const b = Buffer.from(String(second));
  return a.length === b.length && timingSafeEqual(a, b);
}

router.post('/login', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const adminEmail = String(process.env.ADMIN_EMAIL || 'admin@restaurant.com').trim().toLowerCase();
  const adminPassword = String(process.env.ADMIN_PASSWORD || 'admin123');

  if (!safeEqual(email, adminEmail) || !safeEqual(password, adminPassword)) {
    return res.status(401).json({ message: 'Invalid email or password.' });
  }

  try {
    const token = await createSession('admin');
    res.json({ email: adminEmail, token });
  } catch (error) {
    res.status(500).json({ message: 'Unable to sign in right now.' });
  }
});

router.post('/logout', async (req, res) => {
  try {
    await revokeSession(req);
    res.json({ message: 'Logged out.' });
  } catch (error) {
    res.status(500).json({ message: 'Unable to log out.' });
  }
});

router.get('/session', requireAdmin, (req, res) => {
  res.json({ authenticated: true, email: process.env.ADMIN_EMAIL || 'admin@restaurant.com' });
});

module.exports = router;
