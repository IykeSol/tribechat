import { ethers } from 'ethers';

export const validateWalletAddress = (req, res, next) => {
  const { walletAddress } = req.body;

  if (!walletAddress || !ethers.isAddress(walletAddress)) {
    return res.status(400).json({ error: 'Invalid wallet address' });
  }

  req.body.walletAddress = walletAddress.toLowerCase();
  next();
};

export const validatePostData = (req, res, next) => {
  const { content } = req.body;

  if (!content || content.trim().length === 0) {
    return res.status(400).json({ error: 'Post content is required' });
  }

  if (content.length > 2000) {
    return res.status(400).json({ error: 'Post content exceeds maximum length of 2000 characters' });
  }

  next();
};

export const validateUsername = (req, res, next) => {
  const { username } = req.body;

  if (!username || username.trim().length < 3 || username.length > 30) {
    return res.status(400).json({ error: 'Username must be between 3 and 30 characters' });
  }

  // Only alphanumeric and underscore
  const usernameRegex = /^[a-zA-Z0-9_]+$/;
  if (!usernameRegex.test(username)) {
    return res.status(400).json({ error: 'Username can only contain letters, numbers, and underscores' });
  }

  next();
};
