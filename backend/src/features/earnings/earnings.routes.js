import express from 'express';
import * as earningsController from './earnings.controller.js';
import { authenticateWallet } from '../../middleware/auth.js';

const router = express.Router();

router.get('/me', authenticateWallet, earningsController.getMyEarnings);
router.get('/me/history', authenticateWallet, earningsController.getMyEarningsHistory);
router.get('/keys/holdings', authenticateWallet, earningsController.getMyKeyHoldings);
router.get('/posts/holdings', authenticateWallet, earningsController.getMyPostHoldings);
router.get('/access/:postId/:postAuthor', authenticateWallet, earningsController.checkPostAccess);

export default router;
