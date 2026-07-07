import express from 'express';
import * as marketplaceController from './marketplace.controller.js';

const router = express.Router();

router.get('/trending', marketplaceController.getTrendingCreators);
router.get('/creators', marketplaceController.getAllCreators);
router.get('/search', marketplaceController.searchCreators);

export default router;
