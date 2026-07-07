import * as postService from './post.service.js';

export const createPost = async (req, res) => {
  try {
    const { postId, content, mediaHash, mediaUrls, isPremium, price } = req.body;

    // Author identity: prefer the linked wallet, else fall back to the user id
    // so email/Google accounts (no wallet yet) can still post.
    const author = (req.walletAddress || req.user?.id || '').toString().toLowerCase();
    if (!author) {
      return res.status(401).json({ error: 'Could not identify the author. Please log in again.' });
    }

    const postData = {
      // post_id is auto-assigned by the service when absent
      ...(postId ? { post_id: parseInt(postId) } : {}),
      author,
      content,
      media_hash: mediaHash || '',
      media_urls: mediaUrls || [],
      is_premium: isPremium || false,
      price: price || '0',
    };

    const post = await postService.createPost(postData);
    res.status(201).json(post);
  } catch (error) {
    console.error('Create post error:', error);
    res.status(400).json({ error: error.message });
  }
};

export const updatePost = async (req, res) => {
  try {
    const { postId } = req.params;
    const { content, isPremium, price } = req.body;

    const updates = {};
    if (content !== undefined) updates.content = content;
    if (isPremium !== undefined) updates.is_premium = isPremium;
    if (price !== undefined) updates.price = String(price);

    const authorIds = [req.walletAddress, req.user?.id, req.user?._id];
    const post = await postService.updatePost(parseInt(postId), authorIds, updates);
    res.json(post);
  } catch (error) {
    console.error('Update post error:', error);
    res.status(error.status || 500).json({ error: error.message });
  }
};

export const getPost = async (req, res) => {
  try {
    const { postId } = req.params;
    const post = await postService.getPostById(parseInt(postId));

    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    res.json(post);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export const getFeed = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const result = await postService.getFeed(page, limit, req.user?.id || null);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export const getUserPosts = async (req, res) => {
  try {
    const { address } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const result = await postService.getUserPosts(address, page, limit, req.user?.id || null);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export const recordImpression = async (req, res) => {
  try {
    const { postId } = req.params;
    // Unique per logged-in user; anonymous viewers are keyed by IP
    const viewer = req.user?.id || req.walletAddress || `anon:${req.ip}`;
    const recorded = await postService.recordImpression(parseInt(postId), viewer);
    res.json({ recorded, success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export const likePost = async (req, res) => {
  try {
    const { postId } = req.params;
    const userId = req.user?.id || req.user?._id;

    const result = await postService.toggleLike(parseInt(postId), userId);
    res.json(result);
  } catch (error) {
    console.error('Like error:', error);
    res.status(500).json({ error: error.message });
  }
};

export const sharePost = async (req, res) => {
  try {
    const { postId } = req.params;
    const post = await postService.sharePost(parseInt(postId), req.user?.id || req.user?._id);

    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    res.json(post);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export const addComment = async (req, res) => {
  try {
    const { postId } = req.params;
    const { content } = req.body;

    if (!content || content.trim().length === 0) {
      return res.status(400).json({ error: 'Comment content is required' });
    }

    const authorId = req.user?.id;
    if (!authorId) {
      return res.status(401).json({ error: 'User not found. Please ensure you are logged in correctly.' });
    }

    const comment = await postService.addComment(parseInt(postId), authorId, content.trim());

    res.status(201).json({
      id: comment.id,
      content: comment.content,
      created_at: comment.created_at,
      author: comment.users ? {
        id: comment.users.id,
        username: comment.users.username,
        displayName: comment.users.display_name || comment.users.username,
        profileImageUrl: comment.users.profile_image_url ||
          `https://ui-avatars.com/api/?name=${encodeURIComponent(comment.users.username || 'User')}&background=random`,
      } : {
        username: 'Anonymous',
        displayName: 'Anonymous',
        profileImageUrl: 'https://ui-avatars.com/api/?name=A&background=999',
      },
    });
  } catch (error) {
    console.error('Comment error:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
};

export const getComments = async (req, res) => {
  try {
    const { postId } = req.params;
    const comments = await postService.getComments(parseInt(postId));

    const formatted = comments.map(comment => ({
      id: comment.id,
      content: comment.content,
      created_at: comment.created_at,
      author: comment.users ? {
        id: comment.users.id,
        username: comment.users.username,
        displayName: comment.users.display_name || comment.users.username,
        profileImageUrl: comment.users.profile_image_url ||
          `https://ui-avatars.com/api/?name=${encodeURIComponent(comment.users.username || 'User')}&background=random`,
      } : {
        username: 'Anonymous',
        displayName: 'Anonymous',
        profileImageUrl: 'https://ui-avatars.com/api/?name=A&background=999',
      },
    }));

    res.json(formatted);
  } catch (error) {
    console.error('Get comments error:', error);
    res.status(500).json({ error: error.message });
  }
};

export const tipPost = async (req, res) => {
  try {
    const { postId } = req.params;
    const { amount, transactionHash, message } = req.body;

    if (!amount || parseFloat(amount) <= 0) {
      return res.status(400).json({ error: 'Invalid tip amount' });
    }

    const fromUser = {
      id: req.user?.id || req.user?._id,
      wallet_address: req.walletAddress || req.user?.wallet_address || null,
    };

    await postService.recordTip(parseInt(postId), fromUser, amount, transactionHash, message);

    res.json({ success: true });
  } catch (error) {
    console.error('Tip error:', error);
    res.status(error.status || 500).json({ error: error.message });
  }
};

export const purchasePost = async (req, res) => {
  try {
    const { postId } = req.params;
    const { transactionHash, amount } = req.body;
    const buyerId = req.user?.id || req.user?._id;

    if (!buyerId) {
      return res.status(401).json({ error: 'Please log in to purchase' });
    }

    await postService.recordPurchase(parseInt(postId), buyerId, amount, transactionHash);
    res.json({ success: true, hasPurchased: true });
  } catch (error) {
    console.error('Purchase error:', error);
    res.status(error.status || 500).json({ error: error.message });
  }
};

export const checkPurchase = async (req, res) => {
  try {
    const { postId } = req.params;
    const buyerId = req.user?.id || req.user?._id;
    const purchased = await postService.hasPurchased(parseInt(postId), buyerId);
    res.json({ hasPurchased: purchased });
  } catch (error) {
    console.error('Check purchase error:', error);
    res.status(500).json({ error: error.message });
  }
};

export const getTrendingPosts = async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;
    const posts = await postService.getTrendingPosts(limit);
    res.json(posts);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
