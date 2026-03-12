const express = require('express');
const path = require('path');
const multer = require('multer');
const fs = require('fs');
const { auth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

const uploadsDir = path.join(__dirname, '..', 'public', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadsDir);
  },
  filename: function (req, file, cb) {
    const ext = (file.originalname && path.extname(file.originalname)) || '.jpg';
    const safeExt = ext.toLowerCase().match(/\.(jpe?g|png|gif|webp)$/) ? ext : '.jpg';
    const name = Date.now() + '-' + Math.random().toString(36).slice(2, 10) + safeExt;
    cb(null, name);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: function (req, file, cb) {
    const allowed = /^image\/(jpe?g|png|gif|webp|x-png)$/i;
    if (allowed.test(file.mimetype) || file.mimetype === 'image/png') {
      cb(null, true);
    } else {
      cb(new Error('Only images (JPEG, PNG, GIF, WebP) are allowed'));
    }
  },
});

router.post('/', auth, requireAdmin, upload.single('image'), function (req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image file uploaded' });
    }
    const url = '/uploads/' + req.file.filename;
    res.json({ url });
  } catch (err) {
    console.error('Upload handler error:', err);
    res.status(500).json({ error: 'Upload failed' });
  }
});

// Multer and other errors (must be after the route that uses multer)
router.use(function (err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'Image must be under 5MB' });
    }
  }
  if (err) {
    console.error('Upload error:', err);
    return res.status(400).json({ error: err.message || 'Upload failed' });
  }
  next(err);
});

module.exports = router;
