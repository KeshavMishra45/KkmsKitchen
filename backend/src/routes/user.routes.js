const express = require('express');
const userRepository = require('../repositories/user.repository');
const { createSession, revokeSession } = require('../services/session.service');
const { requireUser } = require('../middleware/session-auth');

const router = express.Router();
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

router.post('/signup', async (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  if (name.length < 2 || name.length > 60) {
    return res.status(400).json({ message: 'Enter your name (2–60 characters).' });
  }
  if (!emailPattern.test(email) || email.length > 120) {
    return res.status(400).json({ message: 'Enter a valid email address.' });
  }
  if (password.length < 6 || password.length > 100) {
    return res.status(400).json({ message: 'Password must be between 6 and 100 characters.' });
  }

  try {
    const user = await userRepository.create({ name, email, password });
    const token = await createSession('customer', user._id);
    res.status(201).json({
      authenticated: true,
      token,
      user: userRepository.toPublic(user),
      cart: [],
    });
  } catch (error) {
    if (error.code === 'EMAIL_TAKEN') return res.status(409).json({ message: error.message });
    res.status(500).json({ message: 'Unable to create your account right now.' });
  }
});

router.post('/login', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!email || !password) return res.status(400).json({ message: 'Enter your email and password.' });

  try {
    const user = await userRepository.findByEmail(email);
    if (!user || !userRepository.verifyPassword(user, password)) {
      return res.status(401).json({ message: 'Email or password is incorrect.' });
    }
    const token = await createSession('customer', user._id);
    res.json({
      authenticated: true,
      token,
      user: userRepository.toPublic(user),
      cart: await userRepository.getCart(user._id),
    });
  } catch (error) {
    res.status(500).json({ message: 'Unable to sign in right now.' });
  }
});

router.post('/logout', async (req, res) => {
  try {
    await revokeSession(req);
    res.json({ message: 'Signed out.' });
  } catch (error) {
    res.status(500).json({ message: 'Unable to sign out.' });
  }
});

router.get('/session', requireUser, async (req, res) => {
  try {
    const user = await userRepository.findById(req.userId);
    if (!user) return res.status(401).json({ message: 'Please sign in to continue.' });
    res.json({
      authenticated: true,
      user: userRepository.toPublic(user),
      cart: await userRepository.getCart(req.userId),
    });
  } catch (error) {
    res.status(500).json({ message: 'Unable to load your account.' });
  }
});

router.put('/profile', requireUser, async (req, res) => {
  const name = String(req.body.name || '').trim();
  const phone = String(req.body.phone || '').trim();
  if (name.length < 2 || name.length > 60) {
    return res.status(400).json({ message: 'Enter your name (2–60 characters).' });
  }
  const digits = phone.replace(/\D/g, '');
  if (phone && (digits.length < 10 || digits.length > 15)) {
    return res.status(400).json({ message: 'Enter a valid phone number.' });
  }

  try {
    const user = await userRepository.updateProfile(req.userId, { name, phone });
    if (!user) return res.status(401).json({ message: 'Please sign in to continue.' });
    res.json({ user: userRepository.toPublic(user) });
  } catch (error) {
    res.status(500).json({ message: 'Unable to update your profile.' });
  }
});

router.put('/address', requireUser, async (req, res) => {
  const address = {
    label: String(req.body.label || 'Home').trim().slice(0, 20) || 'Home',
    line1: String(req.body.line1 || '').trim(),
    line2: String(req.body.line2 || '').trim(),
    city: String(req.body.city || '').trim(),
    state: String(req.body.state || '').trim(),
    pincode: String(req.body.pincode || '').trim(),
  };

  if (address.line1.length < 5 || address.line1.length > 120) {
    return res.status(400).json({ message: 'Enter your street address (at least 5 characters).' });
  }
  if (address.line2.length > 120) {
    return res.status(400).json({ message: 'Address line 2 is too long.' });
  }
  if (address.city.length < 2 || address.city.length > 60 || address.state.length < 2 || address.state.length > 60) {
    return res.status(400).json({ message: 'Enter a valid city and state.' });
  }
  if (!/^\d{6}$/.test(address.pincode)) {
    return res.status(400).json({ message: 'Enter a valid 6-digit pincode.' });
  }

  try {
    const user = await userRepository.updateAddress(req.userId, address);
    if (!user) return res.status(401).json({ message: 'Please sign in to continue.' });
    res.json({ user: userRepository.toPublic(user) });
  } catch (error) {
    res.status(500).json({ message: 'Unable to save your address.' });
  }
});

router.get('/cart', requireUser, async (req, res) => {
  try {
    const cart = await userRepository.getCart(req.userId);
    if (cart === null) return res.status(401).json({ message: 'Please sign in to continue.' });
    res.json({ cart });
  } catch (error) {
    res.status(500).json({ message: 'Unable to load your cart.' });
  }
});

router.put('/cart', requireUser, async (req, res) => {
  try {
    const cart = await userRepository.setCart(req.userId, req.body.items);
    if (cart === null) return res.status(401).json({ message: 'Please sign in to continue.' });
    res.json({ cart });
  } catch (error) {
    res.status(500).json({ message: 'Unable to save your cart.' });
  }
});

module.exports = router;
