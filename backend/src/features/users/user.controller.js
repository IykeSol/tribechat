import * as userService from './user.service.js';
import { generateNonce, createSignatureMessage, verifySignature } from '../../utils/signature.js';
import { generateToken } from '../../middleware/auth.js';
import { getCache, setCache } from '../../utils/cache.js';

export const getNonce = async (req, res) => {
  try {
    const { walletAddress } = req.body;
    const nonce = generateNonce();
    
    await setCache(`nonce:${walletAddress.toLowerCase()}`, nonce, 300); // 5 min expiration
    
    res.json({ nonce });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export const authenticate = async (req, res) => {
  try {
    const { walletAddress, signature } = req.body;
    
    const nonce = await getCache(`nonce:${walletAddress.toLowerCase()}`);
    
    if (!nonce) {
      return res.status(400).json({ error: 'Nonce expired or not found' });
    }

    const message = createSignatureMessage(walletAddress, nonce);
    const isValid = verifySignature(message, signature, walletAddress);

    if (!isValid) {
      return res.status(401).json({ error: 'Invalid signature' });
    }

    const token = generateToken(walletAddress);
    
    res.json({ token, walletAddress: walletAddress.toLowerCase() });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export const createProfile = async (req, res) => {
  try {
    const { username, isCreator } = req.body;
    const walletAddress = req.walletAddress;

    const userProfile = await userService.createUserProfile(walletAddress, username, isCreator);
    
    res.status(201).json(userProfile);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

export const getProfile = async (req, res) => {
  try {
    const { address } = req.params;
    const userProfile = await userService.getUserProfile(address);

    if (!userProfile) {
      return res.status(404).json({ error: 'User profile not found' });
    }

    res.json(userProfile);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export const getMyProfile = async (req, res) => {
  try {
    const walletAddress = req.walletAddress;
    const userProfile = await userService.getUserProfile(walletAddress);

    if (!userProfile) {
      return res.status(404).json({ error: 'User profile not found' });
    }

    res.json(userProfile);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export const updateProfile = async (req, res) => {
  try {
    const walletAddress = req.walletAddress;
    const { bio, coverImageUrl } = req.body;

    const updateData = {};
    if (bio !== undefined) updateData.bio = bio;
    if (coverImageUrl !== undefined) updateData.coverImageUrl = coverImageUrl;

    const userProfile = await userService.updateUserProfile(walletAddress, updateData);
    
    res.json(userProfile);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

export const updateUsername = async (req, res) => {
  try {
    const walletAddress = req.walletAddress;
    const { username } = req.body;

    const userProfile = await userService.updateUsername(walletAddress, username);
    
    res.json(userProfile);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

export const checkImpressionEligibility = async (req, res) => {
  try {
    const walletAddress = req.walletAddress;
    const userProfile = await userService.getUserProfile(walletAddress);

    if (!userProfile) {
      return res.status(404).json({ error: 'User profile not found' });
    }

    const minImpressions = parseInt(process.env.MIN_IMPRESSIONS_FOR_KEYS || '5');
    const canIssue = userProfile.impressionCount >= minImpressions;

    res.json({
      canIssue,
      currentImpressions: userProfile.impressionCount,
      requiredImpressions: minImpressions,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
