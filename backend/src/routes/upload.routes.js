const express = require('express');
const multer = require('multer');
const mongoose = require('mongoose');
const Image = require('../db/models/image.model');
const { requireAdmin } = require('../middleware/session-auth');

const router = express.Router();
const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024, files: 1 },
  fileFilter(req, file, callback) {
    if (!allowedTypes.has(file.mimetype)) {
      return callback(new Error('Only JPG, PNG, WEBP, GIF or AVIF images are allowed.'));
    }
    callback(null, true);
  },
});

function publicBaseUrl(req) {
  const configured = String(process.env.PUBLIC_API_URL || '').trim().replace(/\/+$/, '');
  if (configured) return configured;
  return `${req.protocol}://${req.get('host')}`;
}

router.post('/', requireAdmin, (req, res) => {
  upload.single('image')(req, res, async (error) => {
    if (error) {
      const message = error.code === 'LIMIT_FILE_SIZE'
        ? 'Image is too large. Please use an image under 4 MB.'
        : error.message || 'Unable to upload this image.';
      return res.status(400).json({ message });
    }
    if (!req.file) return res.status(400).json({ message: 'Choose an image to upload.' });

    try {
      const image = await Image.create({
        filename: req.file.originalname,
        contentType: req.file.mimetype,
        size: req.file.size,
        data: req.file.buffer,
      });
      res.status(201).json({
        id: String(image._id),
        url: `${publicBaseUrl(req)}/api/uploads/${image._id}`,
      });
    } catch (err) {
      res.status(500).json({ message: 'Unable to store the uploaded image.' });
    }
  });
});

router.get('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).end();
  try {
    const image = await Image.findById(req.params.id).select('contentType data');
    if (!image) return res.status(404).end();
    res.set('Content-Type', image.contentType);
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    res.end(image.data);
  } catch (error) {
    res.status(500).end();
  }
});

module.exports = router;

