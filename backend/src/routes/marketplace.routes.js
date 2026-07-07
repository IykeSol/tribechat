import express from 'express';
import jwt from 'jsonwebtoken';
import { supabaseAdmin } from '../config/supabase.js';

const router = express.Router();

// Read the viewer's id from the token if present (never rejects)
const getViewerId = (req) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return null;
    return jwt.verify(token, process.env.JWT_SECRET).id || null;
  } catch {
    return null;
  }
};

// Mark isFollowing on each creator for the viewer
const markFollowing = async (viewerId, creators) => {
  if (!viewerId || !creators?.length) return creators || [];
  const ids = creators.map((c) => c.id);
  const { data: follows } = await supabaseAdmin
    .from('follows')
    .select('following_id')
    .eq('follower_id', viewerId)
    .in('following_id', ids);
  const followed = new Set((follows || []).map((f) => f.following_id));
  return creators.map((c) => ({ ...c, isFollowing: followed.has(c.id) }));
};

// ─────────────────────────────────────────────
// GET /api/marketplace/trending
// Get trending creators
// ─────────────────────────────────────────────
router.get('/trending', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 20;

    const { data: creators, error } = await supabaseAdmin
      .from('users')
      .select('id, username, display_name, bio, profile_image_url, wallet_address, is_creator, verified, impression_count, key_price')
      .eq('is_creator', true)
      .order('verified', { ascending: false })
      .order('impression_count', { ascending: false })
      .limit(limit);

    if (error) throw error;

    res.json(await markFollowing(getViewerId(req), creators));
  } catch (error) {
    console.error('Get trending creators error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─────────────────────────────────────────────
// GET /api/marketplace/creators
// Get all creators with pagination
// ─────────────────────────────────────────────
router.get('/creators', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = 20;
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    const { data: creators, error, count } = await supabaseAdmin
      .from('users')
      .select('id, username, display_name, bio, profile_image_url, wallet_address, is_creator, verified, impression_count, key_price', { count: 'exact' })
      .eq('is_creator', true)
      .order('verified', { ascending: false })
      .order('impression_count', { ascending: false })
      .range(from, to);

    if (error) throw error;

    res.json({
      creators: await markFollowing(getViewerId(req), creators),
      pagination: {
        page,
        limit,
        total: count,
        hasMore: to < count - 1,
      },
    });
  } catch (error) {
    console.error('Get creators error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─────────────────────────────────────────────
// GET /api/marketplace/search
// Search creators
// ─────────────────────────────────────────────
router.get('/search', async (req, res) => {
  try {
    const raw = (req.query.q || '').trim();
    if (!raw) {
      return res.status(400).json({ error: 'Search query required' });
    }

    // Neutralize PostgREST filter-control chars / LIKE wildcards
    const q = raw.replace(/[%_,()*.:\\]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!q) return res.json([]);

    const { data: creators, error } = await supabaseAdmin
      .from('users')
      .select('id, username, display_name, bio, profile_image_url, wallet_address, is_creator, verified, impression_count, key_price')
      .eq('is_creator', true)
      .or(`username.ilike.%${q}%,bio.ilike.%${q}%`)
      .limit(20);

    if (error) throw error;

    res.json(creators);
  } catch (error) {
    console.error('Search creators error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
