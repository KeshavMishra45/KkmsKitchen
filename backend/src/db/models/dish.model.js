const mongoose = require('mongoose');

const dishSchema = new mongoose.Schema(
  {
    seedKey: { type: String, unique: true, sparse: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, default: '', trim: true, maxlength: 240 },
    category: { type: String, required: true, trim: true, maxlength: 40 },
    image: { type: String, default: '' },
    price: { type: Number, required: true, min: 0 },
    mrp: { type: Number, required: true, min: 1 },
    isVeg: { type: Boolean, default: true },
    isAvailable: { type: Boolean, default: true },
    isFeatured: { type: Boolean, default: false },
  },
  { timestamps: true }
);

dishSchema.index({ isAvailable: 1, isFeatured: -1, createdAt: -1 });

module.exports = mongoose.model('Dish', dishSchema);
