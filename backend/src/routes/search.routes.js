import express from 'express';
import jwt from 'jsonwebtoken';
import { supabaseAdmin } from '../config/supabase.js';

const router = express.Router();

const getViewerId = (req) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return null;
    return jwt.verify(token, process.env.JWT_SECRET).id || null;
  } catch {
    return null;
  }
};

// ─────────────────────────────────────────────
// GET /api/search?q=...
// Searches users (username / display name) AND post content.
// ─────────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const raw = (req.query.q || '').trim();
    if (!raw) return res.json({ users: [], posts: [] });

    // Strip PostgREST filter-control chars and LIKE wildcards to avoid
    // filter injection into the .or() / .ilike() below.
    const q = raw.replace(/[%_,()*.:\\]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!q) return res.json({ users: [], posts: [] });

    const like = `%${q}%`;

    // Users
    let { data: users } = await supabaseAdmin
      .from('users')
      .select('id, username, display_name, profile_image_url, wallet_address, verified, is_premium, bio')
      .or(`username.ilike.${like},display_name.ilike.${like}`)
      .limit(20);
    users = users || [];

    // Tag follow state for the viewer
    const viewerId = getViewerId(req);
    if (viewerId && users.length) {
      const { data: follows } = await supabaseAdmin
        .from('follows')
        .select('following_id')
        .eq('follower_id', viewerId)
        .in('following_id', users.map((u) => u.id));
      const followed = new Set((follows || []).map((f) => f.following_id));
      users = users.map((u) => ({ ...u, isFollowing: followed.has(u.id) }));
    }

    // Posts (by content)
    const { data: rawPosts } = await supabaseAdmin
      .from('posts')
      .select('*')
      .ilike('content', like)
      .order('created_at', { ascending: false })
      .limit(20);

    // Attach author profiles (posts.author is a wallet address)
    const posts = rawPosts || [];
    const authors = [...new Set(posts.map((p) => p.author).filter(Boolean))];
    let byWallet = {};
    if (authors.length > 0) {
      const { data: authorUsers } = await supabaseAdmin
        .from('users')
        .select('id, username, display_name, profile_image_url, wallet_address, verified')
        .in('wallet_address', authors);
      (authorUsers || []).forEach((u) => { byWallet[u.wallet_address] = u; });
    }

    const formattedPosts = posts.map((p) => ({
      ...p,
      postId: p.post_id,
      _id: p.id,
      mediaUrls: p.media_urls || [],
      isPremium: p.is_premium,
      likesCount: p.likes_count,
      commentsCount: p.comments_count,
      impressionCount: p.impression_count,
      createdAt: p.created_at,
      users: byWallet[p.author] || null,
      author_profile: byWallet[p.author] || null,
    }));

    res.json({ users, posts: formattedPosts });
  } catch (error) {
    console.error('Search error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
