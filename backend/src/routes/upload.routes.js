import express from 'express';
import multer from 'multer';
import sharp from 'sharp';
import jwt from 'jsonwebtoken';
import { supabaseAdmin } from '../config/supabase.js';

const router = express.Router();

// ─── Auth middleware ───────────────────────────────────────────
const authMiddleware = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'No token provided' });

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const { data: user, error } = await supabaseAdmin
      .from('users')
      .select('id, username')
      .eq('id', decoded.id)
      .single();

    if (error || !user) return res.status(401).json({ error: 'User not found' });

    req.user = user;
    next();
  } catch (error) {
    res.status(401).json({ error: 'Invalid token' });
  }
};

// ─── Multer config ────────────────────────────────────────────
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime', 'video/ogg'];

const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB — allows short videos
  },
  fileFilter: (req, file, cb) => {
    if (IMAGE_TYPES.includes(file.mimetype) || VIDEO_TYPES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(Object.assign(new Error('Invalid file type. Images (JPEG/PNG/WebP/GIF) and video (MP4/WebM/MOV) only.'), { status: 400 }));
    }
  },
});

// Multer error handler middleware
const handleMulterError = (err, req, res, next) => {
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'File too large. Maximum size is 5MB.' });
  }
  if (err) {
    return res.status(err.status || 400).json({ error: err.message });
  }
  next();
};

/**
 * Upload a buffer to Supabase Storage
 * @param {Buffer} buffer - The file buffer
 * @param {string} path - Storage path e.g. "profiles/user_123.webp"
 * @param {string} bucket - Supabase storage bucket name
 * @returns {string} Public URL
 */
// Make sure the public bucket exists (idempotent, runs once per bucket)
const ensuredBuckets = new Set();
const ensureBucket = async (bucket) => {
  if (ensuredBuckets.has(bucket)) return;
  const { data: existing } = await supabaseAdmin.storage.getBucket(bucket);
  if (!existing) {
    await supabaseAdmin.storage.createBucket(bucket, {
      public: true,
      fileSizeLimit: 5242880,
    });
  }
  ensuredBuckets.add(bucket);
};

const uploadToSupabase = async (buffer, path, bucket = 'media', contentType = 'image/webp') => {
  await ensureBucket(bucket);

  const { error } = await supabaseAdmin.storage
    .from(bucket)
    .upload(path, buffer, {
      contentType,
      upsert: true,
    });

  if (error) throw error;

  const { data: urlData } = supabaseAdmin.storage
    .from(bucket)
    .getPublicUrl(path);

  return urlData.publicUrl;
};

// ─────────────────────────────────────────────
// POST /api/upload
// Upload any image (profile, cover, post)
// ─────────────────────────────────────────────
router.post('/', authMiddleware, upload.single('image'), handleMulterError, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const isVideo = VIDEO_TYPES.includes(req.file.mimetype);
    let url;

    if (isVideo) {
      // Videos are stored as-is (no image processing)
      const ext = req.file.mimetype.split('/')[1] || 'mp4';
      const filePath = `uploads/${req.user.id}_${Date.now()}.${ext}`;
      url = await uploadToSupabase(req.file.buffer, filePath, 'media', req.file.mimetype);
    } else {
      const buffer = await sharp(req.file.buffer)
        .resize(1200, 1200, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 85 })
        .toBuffer();
      const filePath = `uploads/${req.user.id}_${Date.now()}.webp`;
      url = await uploadToSupabase(buffer, filePath, 'media', 'image/webp');
    }

    res.json({ url, type: isVideo ? 'video' : 'image' });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─────────────────────────────────────────────
// POST /api/upload/profile-image
// Upload profile image → saves to Supabase Storage + updates users table
// ─────────────────────────────────────────────
router.post('/profile-image', authMiddleware, upload.single('image'), handleMulterError, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const buffer = await sharp(req.file.buffer)
      .resize(256, 256)
      .webp()
      .toBuffer();

    const filePath = `profiles/${req.user.id}_${Date.now()}.webp`;
    const imageUrl = await uploadToSupabase(buffer, filePath);

    // Update user's profile_image_url in Supabase
    const { error } = await supabaseAdmin
      .from('users')
      .update({ profile_image_url: imageUrl })
      .eq('id', req.user.id);

    if (error) throw error;

    res.json({ imageUrl });
  } catch (error) {
    console.error('Upload profile image error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─────────────────────────────────────────────
// POST /api/upload/post-media
// Upload post media image
// ─────────────────────────────────────────────
router.post('/post-media', authMiddleware, upload.single('image'), handleMulterError, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const buffer = await sharp(req.file.buffer)
      .resize(1080, 1080, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();

    const filePath = `posts/${req.user.id}_${Date.now()}.webp`;
    const imageUrl = await uploadToSupabase(buffer, filePath);

    res.json({ imageUrl });
  } catch (error) {
    console.error('Upload post media error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
