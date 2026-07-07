import express from 'express';
import multer from 'multer';
import * as uploadController from './upload.controller.js';
import { authenticateWallet } from '../../middleware/auth.js';
import { uploadLimiter } from '../../middleware/rateLimit.js';
import { config } from '../../config/env.js';

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: config.maxFileSize,
  },
  fileFilter: (req, file, cb) => {
    if (config.allowedFileTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JPEG, PNG, and WebP are allowed.'));
    }
  },
});

router.post('/profile-image', authenticateWallet, uploadLimiter, upload.single('image'), uploadController.uploadProfileImage);
router.post('/post-media', authenticateWallet, uploadLimiter, upload.single('image'), uploadController.uploadPostMedia);

export default router;
