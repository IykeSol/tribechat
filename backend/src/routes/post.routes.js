import express from 'express';
import jwt from 'jsonwebtoken';
import Post from '../models/post.model.js';
import Comment from '../models/comment.model.js';
import Tip from '../models/tip.model.js';
import Purchase from '../models/purchase.model.js';
import User from '../models/user.model.js';

const router = express.Router();


// Middleware to verify JWT
const authMiddleware = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    
    if (!token) {
      return res.status(401).json({ error: 'No token provided' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = await User.findById(decoded.id);
    
    if (!req.user) {
      return res.status(401).json({ error: 'User not found' });
    }

    next();
  } catch (error) {
    res.status(401).json({ error: 'Invalid token' });
  }
};

// @route   GET /api/posts/feed
// @desc    Get feed posts
// @access  Public
router.get('/feed', async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    
    const posts = await Post.find()
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    res.json(posts);
  } catch (error) {
    console.error('Get feed error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// @route   GET /api/posts
// @desc    Get all posts
// @access  Public
router.get('/', async (req, res) => {
  try {
    const posts = await Post.find()
      .sort({ createdAt: -1 })
      .limit(50);

    res.json(posts);
  } catch (error) {
    console.error('Get posts error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// @route   GET /api/posts/user/:walletAddress
// @desc    Get user's posts by wallet address
// @access  Public
router.get('/user/:walletAddress', async (req, res) => {
  try {
    const { walletAddress } = req.params;
    
    // Find user first
    const user = await User.findOne({ walletAddress: walletAddress.toLowerCase() });
    
    if (!user) {
      return res.json([]); // Return empty array if user not found
    }

    // Find posts by wallet address (MUST BE LOWERCASE!)
    const posts = await Post.find({ author: walletAddress.toLowerCase() })
      .sort({ createdAt: -1 });

    res.json(posts);
  } catch (error) {
    console.error('Get user posts error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// @route   GET /api/posts/:postId
// @desc    Get single post and increment impression
// @access  Public
router.get('/:postId', async (req, res) => {
  try {
    const post = await Post.findOne({ postId: req.params.postId });

    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    // Increment impression count
    post.impressionCount += 1;
    await post.save();

    res.json(post);
  } catch (error) {
    console.error('Get post error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// @route   POST /api/posts/:postId/like
// @desc    Like/Unlike a post
// @access  Private
router.post('/:postId/like', authMiddleware, async (req, res) => {
  try {
    const post = await Post.findOne({ postId: req.params.postId });

    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    const userId = req.user._id;
    const hasLiked = post.likedBy.includes(userId);

    if (hasLiked) {
      // Unlike
      post.likedBy = post.likedBy.filter(id => id.toString() !== userId.toString());
      post.likesCount = Math.max(0, post.likesCount - 1);
    } else {
      // Like
      post.likedBy.push(userId);
      post.likesCount += 1;
    }

    await post.save();

    res.json({ 
      success: true, 
      liked: !hasLiked,
      likesCount: post.likesCount 
    });
  } catch (error) {
    console.error('Like post error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// @route   GET /api/posts/:postId/comments
// @desc    Get post comments
// @access  Public
router.get('/:postId/comments', async (req, res) => {
  try {
    const comments = await Comment.find({ postId: req.params.postId })
      .populate('author', 'username displayName profileImageUrl')
      .sort({ createdAt: -1 });

    res.json(comments);
  } catch (error) {
    console.error('Get comments error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// @route   POST /api/posts/:postId/comment
// @desc    Comment on a post
// @access  Private
router.post('/:postId/comment', authMiddleware, async (req, res) => {
  try {
    const { content } = req.body;

    if (!content || content.trim() === '') {
      return res.status(400).json({ error: 'Comment content required' });
    }

    const post = await Post.findOne({ postId: req.params.postId });

    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    const comment = await Comment.create({
      postId: req.params.postId,
      author: req.user._id,
      content: content.trim(),
    });

    // Update post comment count
    post.commentsCount += 1;
    await post.save();

    // Populate author before sending
    await comment.populate('author', 'username displayName profileImageUrl');

    res.status(201).json(comment);
  } catch (error) {
    console.error('Comment error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// @route   POST /api/posts/:postId/tip
// @desc    Tip a post creator
// @access  Private
router.post('/:postId/tip', authMiddleware, async (req, res) => {
  try {
    const { amount, transactionHash, message } = req.body;

    if (!amount || !transactionHash) {
      return res.status(400).json({ error: 'Amount and transaction hash required' });
    }

    const post = await Post.findOne({ postId: req.params.postId });

    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    // Find post creator
    const creator = await User.findOne({ 
      $or: [
        { walletAddress: post.author },
        { _id: post.author }
      ]
    });

    if (!creator) {
      return res.status(404).json({ error: 'Creator not found' });
    }

    // Check if already tipped with this transaction
    const existingTip = await Tip.findOne({ transactionHash });
    if (existingTip) {
      return res.status(400).json({ error: 'Transaction already processed' });
    }

    // Create tip record
    const tip = await Tip.create({
      from: req.user._id,
      to: creator._id,
      postId: req.params.postId,
      amount,
      transactionHash,
      message: message || '',
    });

    // Update post tips received
    const tipAmount = parseFloat(amount);
    post.tipsReceived += tipAmount;
    await post.save();

    res.status(201).json({ success: true, tip });
  } catch (error) {
    console.error('Tip error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// @route   POST /api/posts/:postId/purchase
// @desc    Purchase a premium post
// @access  Private
router.post('/:postId/purchase', authMiddleware, async (req, res) => {
  try {
    const { transactionHash } = req.body;

    if (!transactionHash) {
      return res.status(400).json({ error: 'Transaction hash required' });
    }

    const post = await Post.findOne({ postId: req.params.postId });

    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    if (!post.isPremium) {
      return res.status(400).json({ error: 'Post is not premium' });
    }

    // Find post creator
    const creator = await User.findOne({ 
      $or: [
        { walletAddress: post.author },
        { _id: post.author }
      ]
    });

    if (!creator) {
      return res.status(404).json({ error: 'Creator not found' });
    }

    // Check if already purchased
    const existingPurchase = await Purchase.findOne({ 
      buyer: req.user._id,
      postId: req.params.postId 
    });

    if (existingPurchase) {
      return res.status(400).json({ error: 'Already purchased' });
    }

    // Create purchase record
    const purchase = await Purchase.create({
      buyer: req.user._id,
      seller: creator._id,
      postId: req.params.postId,
      amount: post.price,
      transactionHash,
    });

    // Update post purchase count and purchasedBy
    post.purchaseCount += 1;
    post.purchasedBy.push(req.user._id);
    await post.save();

    res.status(201).json({ success: true, purchase, post });
  } catch (error) {
    console.error('Purchase error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// @route   GET /api/posts/:postId/has-purchased
// @desc    Check if user has purchased post
// @access  Private
router.get('/:postId/has-purchased', authMiddleware, async (req, res) => {
  try {
    const purchase = await Purchase.findOne({
      buyer: req.user._id,
      postId: req.params.postId,
    });

    res.json({ hasPurchased: !!purchase });
  } catch (error) {
    console.error('Check purchase error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
