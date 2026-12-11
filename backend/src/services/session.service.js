const { randomBytes } = require('crypto');
const Session = require('../db/models/session.model');

const ADMIN_TTL = 8 * 60 * 60 * 1000;
const CUSTOMER_TTL = 30 * 24 * 60 * 60 * 1000;

function tokenFromRequest(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return '';
  return header.slice(7).trim();
}

async function createSession(role, userId = null) {
  const token = randomBytes(32).toString('hex');
  const ttl = role === 'admin' ? ADMIN_TTL : CUSTOMER_TTL;
  await Session.create({
    token,
    role,
    userId: role === 'customer' ? userId : null,
    expiresAt: new Date(Date.now() + ttl),
  });
  return token;
}

async function getSession(req, role) {
  const token = tokenFromRequest(req);
  if (!token) return null;
  return Session.findOne({ token, role, expiresAt: { $gt: new Date() } }).lean();
}

async function revokeSession(req) {
  const token = tokenFromRequest(req);
  if (token) await Session.deleteOne({ token });
}

module.exports = { createSession, getSession, revokeSession, tokenFromRequest };
