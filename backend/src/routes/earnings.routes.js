import express from 'express';
import jwt from 'jsonwebtoken';
import { supabaseAdmin } from '../config/supabase.js';

const router = express.Router();

// ─── Auth middleware ───────────────────────────────────────────
const authMiddleware = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'No token provided' });

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const { data: user, error } = await supabaseAdmin
      .from('users')
      .select('id, wallet_address, username')
      .eq('id', decoded.id)
      .single();

    if (error || !user) return res.status(401).json({ error: 'User not found' });

    req.user = user;
    next();
  } catch (error) {
    res.status(401).json({ error: 'Invalid token' });
  }
};

// ─────────────────────────────────────────────
// GET /api/earnings/me
// Get my earnings (integrates with smart contract)
// ─────────────────────────────────────────────
router.get('/me', authMiddleware, async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('earnings')
      .select('amount')
      .eq('user_id', req.user.id);

    if (error) throw error;

    const total = (data || []).reduce((sum, r) => sum + parseFloat(r.amount || '0'), 0);

    res.json({
      earnings: total.toString(),
      earningsWei: total.toString(), // amounts are stored in ETH already
    });
  } catch (error) {
    console.error('Get earnings error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─────────────────────────────────────────────
// GET /api/earnings/me/history
// Get earnings history from smart contract events
// ─────────────────────────────────────────────
router.get('/me/history', authMiddleware, async (req, res) => {
  try {
    // Fetch from 'earnings' table if you store on-chain events off-chain
    const { data, error } = await supabaseAdmin
      .from('earnings')
      .select('*')
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;

    const labels = { tip: 'Tip received', purchase: 'Post unlock', key_sale: 'Key sold', key_buy: 'Key purchase' };

    // Map DB rows to the shape the Dashboard expects
    res.json((data || []).map((r) => ({
      source: labels[r.type] || r.type || 'Earning',
      type: r.type,
      amount: r.amount,
      timestamp: r.created_at,
      from: r.from_addr,
      txHash: r.tx_hash,
    })));
  } catch (error) {
    console.error('Get earnings history error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─────────────────────────────────────────────
// GET /api/earnings/keys/holdings
// Get my key holdings
// ─────────────────────────────────────────────
router.get('/keys/holdings', authMiddleware, async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('key_holdings')
      .select('*')
      .eq('holder_id', req.user.id);

    if (error) throw error;

    res.json(data || []);
  } catch (error) {
    console.error('Get key holdings error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─────────────────────────────────────────────
// GET /api/earnings/posts/holdings
// Get my post holdings
// ─────────────────────────────────────────────
router.get('/posts/holdings', authMiddleware, async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('post_purchases')
      .select('*, posts(*)')
      .eq('buyer_id', req.user.id);

    if (error) throw error;

    res.json(data || []);
  } catch (error) {
    console.error('Get post holdings error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─────────────────────────────────────────────
// GET /api/earnings/access/:postId/:postAuthor
// Check post access
// ─────────────────────────────────────────────
router.get('/access/:postId/:postAuthor', authMiddleware, async (req, res) => {
  try {
    const { postId } = req.params;

    // Check if user has purchased this post
    const { data, error } = await supabaseAdmin
      .from('post_purchases')
      .select('id')
      .eq('post_id', postId)
      .eq('buyer_id', req.user.id)
      .maybeSingle();

    if (error) throw error;

    res.json({ hasAccess: !!data });
  } catch (error) {
    console.error('Check access error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
