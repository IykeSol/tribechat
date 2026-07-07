import express from 'express';
import * as postController from './post.controller.js';
import { authenticateWallet, optionalAuth } from '../../middleware/auth.js';
import { validatePostData } from '../../middleware/validation.js';

const router = express.Router();

// Post CRUD
router.post('/', authenticateWallet, validatePostData, postController.createPost);
router.get('/feed', optionalAuth, postController.getFeed);
router.get('/trending', postController.getTrendingPosts);
router.get('/user/:address', optionalAuth, postController.getUserPosts);
router.put('/:postId', authenticateWallet, postController.updatePost);
router.get('/:postId', postController.getPost);

// Post interactions
router.post('/:postId/impression', optionalAuth, postController.recordImpression);
router.post('/:postId/like', authenticateWallet, postController.likePost);
router.post('/:postId/share', authenticateWallet, postController.sharePost);

// Tips & premium purchases (payment happens on-chain client-side; these record it)
router.post('/:postId/tip', authenticateWallet, postController.tipPost);
router.post('/:postId/purchase', authenticateWallet, postController.purchasePost);
router.get('/:postId/has-purchased', authenticateWallet, postController.checkPurchase);

// Comments
router.post('/:postId/comment', authenticateWallet, postController.addComment);
router.get('/:postId/comments', postController.getComments);

export default router;
