const express = require('express');
const repository = require('../repositories/dish.repository');
const { requireAdmin } = require('../middleware/session-auth');

const router = express.Router();

function validateImage(value) {
  const image = String(value || '').trim();
  if (!image) return '';
  if (!/^https?:\/\/[^\s]+$/i.test(image) || image.length > 2048) {
    throw new Error('Use a valid image URL returned by the upload endpoint.');
  }
  return image;
}

function validateDish(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return 'Dish details are required.';
  const name = String(body.name || '').trim();
  const category = String(body.category || '').trim();
  if (body.price === undefined || body.price === null || body.price === '' || body.mrp === undefined || body.mrp === null || body.mrp === '') {
    return 'Both showcase and selling prices are required.';
  }
  const price = Number(body.price);
  const mrp = Number(body.mrp);
  if (!name || !category) return 'Dish name and category are required.';
  if (name.length > 80 || category.length > 40) return 'Dish name or category is too long.';
  if (!Number.isFinite(price) || !Number.isFinite(mrp) || !Number.isInteger(price) || !Number.isInteger(mrp) || price < 0 || mrp <= 0) {
    return 'Enter valid whole-number prices. Showcase price must be greater than zero.';
  }
  if (price > mrp) return 'Selling price cannot be higher than the showcase price.';
  return null;
}

function dishData(body) {
  return {
    name: String(body.name).trim(),
    description: String(body.description || '').trim(),
    category: String(body.category).trim(),
    image: validateImage(body.image),
    price: Number(body.price),
    mrp: Number(body.mrp),
    isVeg: body.isVeg !== false && body.isVeg !== 'false',
    isAvailable: body.isAvailable !== false && body.isAvailable !== 'false',
    isFeatured: body.isFeatured === true || body.isFeatured === 'true',
  };
}

router.get('/', async (req, res) => {
  try {
    res.json(await repository.findAll());
  } catch (error) {
    res.status(500).json({ message: 'Unable to load dishes.' });
  }
});

router.get('/admin/all', requireAdmin, async (req, res) => {
  try {
    res.json(await repository.findAll({ includeUnavailable: true }));
  } catch (error) {
    res.status(500).json({ message: 'Unable to load dishes.' });
  }
});

router.post('/', requireAdmin, async (req, res) => {
  const error = validateDish(req.body);
  if (error) return res.status(400).json({ message: error });
  try {
    res.status(201).json(await repository.create(dishData(req.body)));
  } catch (err) {
    if (err.message?.startsWith('Use a valid image URL')) return res.status(400).json({ message: err.message });
    res.status(500).json({ message: 'Unable to create dish.' });
  }
});

router.put('/:id', requireAdmin, async (req, res) => {
  const error = validateDish(req.body);
  if (error) return res.status(400).json({ message: error });
  try {
    const dish = await repository.update(req.params.id, dishData(req.body));
    if (!dish) return res.status(404).json({ message: 'Dish not found.' });
    res.json(dish);
  } catch (err) {
    if (err.message?.startsWith('Use a valid image URL')) return res.status(400).json({ message: err.message });
    res.status(500).json({ message: 'Unable to update dish.' });
  }
});

router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    const deleted = await repository.remove(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Dish not found.' });
    res.json({ message: 'Dish deleted.' });
  } catch (error) {
    res.status(500).json({ message: 'Unable to delete dish.' });
  }
});

module.exports = router;
