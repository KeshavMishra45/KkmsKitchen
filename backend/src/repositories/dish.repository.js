const mongoose = require('mongoose');
const Dish = require('../db/models/dish.model');
const seedDishes = require('../data/seed-dishes');

const discount = (price, mrp) => (mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0);

function normalize(dish) {
  const item = dish.toObject ? dish.toObject() : { ...dish };
  const id = String(item._id);
  delete item._id;
  delete item.seedKey;
  return {
    ...item,
    id,
    discountPercent: discount(item.price, item.mrp),
    savings: Math.max(0, item.mrp - item.price),
  };
}

class DishRepository {
  async seed() {
    const operations = seedDishes.map(({ _id: seedKey, ...dish }) => ({
      updateOne: {
        filter: { seedKey },
        update: { $setOnInsert: { ...dish, seedKey } },
        upsert: true,
      },
    }));
    if (operations.length) await Dish.bulkWrite(operations, { ordered: false });
  }

  async findAll({ includeUnavailable = false } = {}) {
    const query = includeUnavailable ? {} : { isAvailable: true };
    const dishes = await Dish.find(query).sort({ isFeatured: -1, createdAt: -1 }).lean();
    return dishes.map(normalize);
  }

  async create(data) {
    return normalize(await Dish.create(data));
  }

  async update(id, data) {
    if (!mongoose.isValidObjectId(id)) return null;
    const dish = await Dish.findByIdAndUpdate(id, data, { returnDocument: 'after', runValidators: true });
    return dish ? normalize(dish) : null;
  }

  async remove(id) {
    if (!mongoose.isValidObjectId(id)) return false;
    return Boolean(await Dish.findByIdAndDelete(id));
  }
}

module.exports = new DishRepository();
