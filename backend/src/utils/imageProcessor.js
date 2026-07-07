import sharp from 'sharp';
import path from 'path';
import fs from 'fs/promises';
import { config } from '../config/env.js';

export const processProfileImage = async (buffer, walletAddress) => {
  const sizes = [
    { name: '64x64', width: 64, height: 64 },
    { name: '128x128', width: 128, height: 128 },
    { name: '256x256', width: 256, height: 256 },
  ];

  const uploadDir = config.uploadDir;
  await fs.mkdir(uploadDir, { recursive: true });

  const processedImages = [];

  for (const size of sizes) {
    const filename = `${walletAddress}-${size.name}-${Date.now()}.webp`;
    const filepath = path.join(uploadDir, filename);

    await sharp(buffer)
      .resize(size.width, size.height, {
        fit: 'cover',
        position: 'center',
      })
      .webp({ quality: 85 })
      .toFile(filepath);

    processedImages.push({
      size: size.name,
      url: `/uploads/${filename}`,
    });
  }

  return processedImages;
};

export const processPostMedia = async (buffer, postId) => {
  const sizes = [
    { name: '128x128', width: 128, height: 128 },
    { name: '512x512', width: 512, height: 512 },
    { name: 'original', width: 1920, height: 1920 },
  ];

  const uploadDir = config.uploadDir;
  await fs.mkdir(uploadDir, { recursive: true });

  const processedImages = [];

  for (const size of sizes) {
    const filename = `post-${postId}-${size.name}-${Date.now()}.webp`;
    const filepath = path.join(uploadDir, filename);

    if (size.name === 'original') {
      await sharp(buffer)
        .resize(size.width, size.height, {
          fit: 'inside',
          withoutEnlargement: true,
        })
        .webp({ quality: 90 })
        .toFile(filepath);
    } else {
      await sharp(buffer)
        .resize(size.width, size.height, {
          fit: 'cover',
          position: 'center',
        })
        .webp({ quality: 85 })
        .toFile(filepath);
    }

    processedImages.push({
      size: size.name,
      url: `/uploads/${filename}`,
    });
  }

  return processedImages;
};

export const validateImageFile = (file) => {
  const allowedTypes = config.allowedFileTypes;
  const maxSize = config.maxFileSize;

  if (!allowedTypes.includes(file.mimetype)) {
    throw new Error('Invalid file type. Only JPEG, PNG, and WebP are allowed.');
  }

  if (file.size > maxSize) {
    throw new Error(`File size exceeds maximum of ${maxSize / 1024 / 1024}MB`);
  }

  return true;
};
