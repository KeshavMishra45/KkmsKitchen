const mongoose = require('mongoose');
const { randomBytes, scryptSync, timingSafeEqual } = require('crypto');
const User = require('../db/models/user.model');
const Dish = require('../db/models/dish.model');

function hashPassword(password, salt) {
  return scryptSync(password, salt, 64).toString('hex');
}

function publicUser(user) {
  if (!user) return null;
  const item = user.toObject ? user.toObject() : user;
  return {
    id: String(item._id),
    name: item.name,
    email: item.email,
    phone: item.phone || '',
    address: item.address || null,
    createdAt: item.createdAt,
  };
}

class UserRepository {
  async create({ name, email, password }) {
    const passwordSalt = randomBytes(16).toString('hex');
    try {
      const user = await User.create({
        name,
        email,
        passwordSalt,
        passwordHash: hashPassword(password, passwordSalt),
      });
      return user;
    } catch (error) {
      if (error.code === 11000) {
        const duplicate = new Error('An account with this email already exists.');
        duplicate.code = 'EMAIL_TAKEN';
        throw duplicate;
      }
      throw error;
    }
  }

  async findById(id) {
    if (!mongoose.isValidObjectId(id)) return null;
    return User.findById(id);
  }

  async findByEmail(email) {
    return User.findOne({ email: String(email).toLowerCase() }).select('+passwordHash +passwordSalt');
  }

  verifyPassword(user, password) {
    if (!user?.passwordHash || !user?.passwordSalt) return false;
    const expected = Buffer.from(user.passwordHash, 'hex');
    const actual = Buffer.from(hashPassword(String(password), user.passwordSalt), 'hex');
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  }

  async updateProfile(id, { name, phone }) {
    if (!mongoose.isValidObjectId(id)) return null;
    return User.findByIdAndUpdate(id, { name, phone }, { returnDocument: 'after', runValidators: true });
  }

  async updateAddress(id, address) {
    if (!mongoose.isValidObjectId(id)) return null;
    return User.findByIdAndUpdate(id, { address }, { returnDocument: 'after', runValidators: true });
  }

  async sanitizeCart(raw) {
    if (!Array.isArray(raw)) return [];
    const quantities = new Map();
    for (const item of raw.slice(0, 50)) {
      if (!item || typeof item !== 'object') continue;
      const id = String(item.id || '');
      const qty = Number(item.qty);
      if (!mongoose.isValidObjectId(id) || !Number.isInteger(qty) || qty < 1) continue;
      quantities.set(id, Math.min((quantities.get(id) || 0) + qty, 20));
    }
    if (!quantities.size) return [];
    const ids = [...quantities.keys()];
    const available = await Dish.find({ _id: { $in: ids }, isAvailable: true }).select('_id').lean();
    const validIds = new Set(available.map((dish) => String(dish._id)));
    return [...quantities.entries()]
      .filter(([id]) => validIds.has(id))
      .map(([id, qty]) => ({ id, qty }));
  }

  async getCart(userId) {
    if (!mongoose.isValidObjectId(userId)) return null;
    const user = await User.findById(userId).select('cart').lean();
    if (!user) return null;
    return this.sanitizeCart(
      (user.cart || []).map((item) => ({ id: String(item.dishId), qty: item.qty }))
    );
  }

  async setCart(userId, items) {
    if (!mongoose.isValidObjectId(userId)) return null;
    const cart = await this.sanitizeCart(items);
    await User.updateOne(
      { _id: userId },
      { $set: { cart: cart.map((item) => ({ dishId: new mongoose.Types.ObjectId(item.id), qty: item.qty })) } }
    );
    return cart;
  }

  toPublic(user) {
    return publicUser(user);
  }
}

module.exports = new UserRepository();
