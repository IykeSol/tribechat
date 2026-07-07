import * as uploadService from './upload.service.js';

export const uploadProfileImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const walletAddress = req.walletAddress;
    const result = await uploadService.uploadProfileImage(req.file, walletAddress);
    
    res.json(result);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

export const uploadPostMedia = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const { postId } = req.body;
    
    if (!postId) {
      return res.status(400).json({ error: 'Post ID is required' });
    }

    const images = await uploadService.uploadPostMedia(req.file, postId);
    
    res.json({ images });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};
