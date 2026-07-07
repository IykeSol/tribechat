import express from 'express';
import * as userController from './user.controller.js';
import { authenticateWallet } from '../../middleware/auth.js';
import { validateWalletAddress, validateUsername } from '../../middleware/validation.js';
import { authLimiter } from '../../middleware/rateLimit.js';

const router = express.Router();

// Authentication routes
router.post('/auth/nonce', authLimiter, validateWalletAddress, userController.getNonce);
router.post('/auth/verify', authLimiter, validateWalletAddress, userController.authenticate);

// Profile routes
router.post('/profile', authenticateWallet, validateUsername, userController.createProfile);
router.get('/profile/me', authenticateWallet, userController.getMyProfile);
router.get('/profile/:address', userController.getProfile);
router.put('/profile', authenticateWallet, userController.updateProfile);
router.put('/profile/username', authenticateWallet, validateUsername, userController.updateUsername);

// Impression eligibility
router.get('/eligibility/keys', authenticateWallet, userController.checkImpressionEligibility);

export default router;
