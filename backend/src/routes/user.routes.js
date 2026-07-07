import express from 'express';
import jwt from 'jsonwebtoken';
import { ethers } from 'ethers';
import { supabaseAdmin } from '../config/supabase.js';
import { createNotification } from '../utils/notifications.js';
import { verifyPayment, txAlreadyUsed } from '../utils/verifyPayment.js';

const router = express.Router();

// ─── Auth middleware ───────────────────────────────────────────
const authMiddleware = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'No token provided' });

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const { data: user, error } = await supabaseAdmin
      .from('users')
      .select('*')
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
// POST /api/users/auth/nonce
// Get nonce for wallet authentication
// ─────────────────────────────────────────────
router.post('/auth/nonce', async (req, res) => {
  try {
    const { walletAddress } = req.body;

    if (!walletAddress) {
      return res.status(400).json({ error: 'Wallet address required' });
    }

    const normalizedAddress = walletAddress.toLowerCase();
    const nonce = `${Date.now()}-${Math.random().toString(36).substring(2)}`;

    // Check if user exists
    const { data: existingUser } = await supabaseAdmin
      .from('users')
      .select('id')
      .eq('wallet_address', normalizedAddress)
      .maybeSingle();

    if (!existingUser) {
      // Create new wallet user
      const { error } = await supabaseAdmin.from('users').insert({
        wallet_address: normalizedAddress,
        username: `user_${normalizedAddress.slice(2, 8)}`,
        nonce,
        auth_provider: 'wallet',
      });
      if (error) throw error;
    } else {
      // Update nonce
      const { error } = await supabaseAdmin
        .from('users')
        .update({ nonce })
        .eq('wallet_address', normalizedAddress);
      if (error) throw error;
    }

    res.json({ nonce });
  } catch (error) {
    console.error('Nonce error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─────────────────────────────────────────────
// POST /api/users/auth/verify
// Verify signature and return JWT
// ─────────────────────────────────────────────
router.post('/auth/verify', async (req, res) => {
  try {
    const { walletAddress, signature } = req.body;

    if (!walletAddress || !signature) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const normalizedAddress = walletAddress.toLowerCase();

    const { data: user, error } = await supabaseAdmin
      .from('users')
      .select('id, nonce')
      .eq('wallet_address', normalizedAddress)
      .single();

    if (error || !user || !user.nonce) {
      return res.status(400).json({ error: 'User not found or nonce expired' });
    }

    const message = `Sign this message to authenticate with TribeChat.\n\nWallet: ${walletAddress}\nNonce: ${user.nonce}`;
    const recoveredAddress = ethers.verifyMessage(message, signature);

    if (recoveredAddress.toLowerCase() !== normalizedAddress) {
      return res.status(401).json({ error: 'Invalid signature' });
    }

    // Clear nonce after use
    await supabaseAdmin
      .from('users')
      .update({ nonce: null })
      .eq('wallet_address', normalizedAddress);

    const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRE || '7d',
    });

    res.json({ token });
  } catch (error) {
    console.error('Verification error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─────────────────────────────────────────────
// POST /api/users/profile
// Create user profile
// ─────────────────────────────────────────────
router.post('/profile', authMiddleware, async (req, res) => {
  try {
    const { username, isCreator } = req.body;

    if (!username) {
      return res.status(400).json({ error: 'Username required' });
    }

    const { data: existing } = await supabaseAdmin
      .from('users')
      .select('id')
      .eq('username', username)
      .neq('id', req.user.id)
      .maybeSingle();

    if (existing) {
      return res.status(400).json({ error: 'Username already taken' });
    }

    const { data: user, error } = await supabaseAdmin
      .from('users')
      .update({ username, is_creator: isCreator || false })
      .eq('id', req.user.id)
      .select()
      .single();

    if (error) {
      if (error.code === '23505') {
        return res.status(400).json({ error: 'Username already taken' });
      }
      throw error;
    }

    res.json({ message: 'Profile created', user });
  } catch (error) {
    console.error('Profile creation error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─────────────────────────────────────────────
// GET /api/users/profile/me
// Get current user profile
// ─────────────────────────────────────────────
router.get('/profile/me', authMiddleware, async (req, res) => {
  try {
    // Strip secrets, then return BOTH snake_case (raw columns) and camelCase
    // aliases so every part of the frontend reads the user consistently.
    const { password, nonce, ...u } = req.user;
    const eff = await settlePremium(u);
    res.json({
      ...u,
      verified: eff.verified,
      is_premium: eff.isPremium,
      walletAddress: u.wallet_address,
      displayName: u.display_name,
      profileImageUrl: u.profile_image_url,
      coverImageUrl: u.cover_image_url,
      isCreator: u.is_creator,
      isPremium: eff.isPremium,
      impressionCount: u.impression_count,
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─── Helpers for social features ───────────────────────────────
const PROFILE_FIELDS = 'id, username, display_name, bio, profile_image_url, cover_image_url, wallet_address, is_creator, verified, is_premium, premium_tier, premium_expires, key_price, impression_count, created_at';
const CARD_FIELDS = 'id, username, display_name, profile_image_url, wallet_address, verified, is_premium, bio';

// Tiers: free / premium / plus
const TIER_PRICES = {
  premium: process.env.PREMIUM_PRICE_ETH || '0.01',
  plus: process.env.PREMIUM_PLUS_PRICE_ETH || '0.05',
};
const tierCap = (tier) =>
  tier === 'plus' ? 10000000 : tier === 'premium' ? 1000000 : 1000;

// Monthly premium: lazily expire a lapsed subscription. Writes verified=false
// once the month is up, and returns the effective tier/flags.
const settlePremium = async (user) => {
  if (user && user.is_premium && user.premium_expires && new Date(user.premium_expires) <= new Date()) {
    await supabaseAdmin
      .from('users')
      .update({ verified: false, is_premium: false, premium_tier: null })
      .eq('id', user.id);
    return { verified: false, isPremium: false, tier: 'free', expired: true };
  }
  const tier = user?.is_premium ? (user.premium_tier || 'premium') : 'free';
  return { verified: !!user?.verified, isPremium: !!user?.is_premium, tier, expired: false };
};

// Resolve a user by UUID or wallet address
const resolveUser = async (identifier, fields = PROFILE_FIELDS) => {
  if (identifier.startsWith('0x') && identifier.length === 42) {
    const { data } = await supabaseAdmin
      .from('users')
      .select(fields)
      .eq('wallet_address', identifier.toLowerCase())
      .maybeSingle();
    return data;
  }
  const { data: byWallet } = await supabaseAdmin
    .from('users')
    .select(fields)
    .eq('wallet_address', identifier)
    .maybeSingle();
  if (byWallet) return byWallet;

  const { data } = await supabaseAdmin
    .from('users')
    .select(fields)
    .eq('id', identifier)
    .maybeSingle();
  return data;
};

// Reads the viewer's user id from the token if present (no error when absent)
const getViewerId = (req) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return null;
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    return decoded.id || null;
  } catch {
    return null;
  }
};

// ─────────────────────────────────────────────
// GET /api/users/profile/:address
// Get user profile by wallet address or ID
// (includes followers/following counts + isFollowing for the viewer)
// ─────────────────────────────────────────────
router.get('/profile/:address', async (req, res) => {
  try {
    const user = await resolveUser(req.params.address);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Monthly premium: reflect expiry on the badge
    const eff = await settlePremium(user);
    user.verified = eff.verified;
    user.is_premium = eff.isPremium;

    const [{ count: followersCount }, { count: followingCount }] = await Promise.all([
      supabaseAdmin.from('follows').select('id', { count: 'exact', head: true }).eq('following_id', user.id),
      supabaseAdmin.from('follows').select('id', { count: 'exact', head: true }).eq('follower_id', user.id),
    ]);

    let isFollowing = false;
    const viewerId = getViewerId(req);
    if (viewerId && viewerId !== user.id) {
      const { data: follow } = await supabaseAdmin
        .from('follows')
        .select('id')
        .eq('follower_id', viewerId)
        .eq('following_id', user.id)
        .maybeSingle();
      isFollowing = !!follow;
    }

    res.json({
      ...user,
      followersCount: followersCount || 0,
      followingCount: followingCount || 0,
      isFollowing,
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─────────────────────────────────────────────
// POST /api/users/:id/follow
// Follow a user (id = UUID or wallet address)
// ─────────────────────────────────────────────
router.post('/:id/follow', authMiddleware, async (req, res) => {
  try {
    const target = await resolveUser(req.params.id, 'id, username');
    if (!target) return res.status(404).json({ error: 'User not found' });
    if (target.id === req.user.id) {
      return res.status(400).json({ error: 'You cannot follow yourself' });
    }

    const { error } = await supabaseAdmin
      .from('follows')
      .insert({ follower_id: req.user.id, following_id: target.id });

    // 23505 = unique violation → already following, treat as success
    if (error && error.code !== '23505') throw error;
    if (!error) {
      await createNotification({ recipientId: target.id, actorId: req.user.id, type: 'follow' });
    }

    const { count } = await supabaseAdmin
      .from('follows')
      .select('id', { count: 'exact', head: true })
      .eq('following_id', target.id);

    res.json({ following: true, followersCount: count || 0 });
  } catch (error) {
    console.error('Follow error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─────────────────────────────────────────────
// DELETE /api/users/:id/follow
// Unfollow a user
// ─────────────────────────────────────────────
router.delete('/:id/follow', authMiddleware, async (req, res) => {
  try {
    const target = await resolveUser(req.params.id, 'id, username');
    if (!target) return res.status(404).json({ error: 'User not found' });

    const { error } = await supabaseAdmin
      .from('follows')
      .delete()
      .eq('follower_id', req.user.id)
      .eq('following_id', target.id);

    if (error) throw error;

    const { count } = await supabaseAdmin
      .from('follows')
      .select('id', { count: 'exact', head: true })
      .eq('following_id', target.id);

    res.json({ following: false, followersCount: count || 0 });
  } catch (error) {
    console.error('Unfollow error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─────────────────────────────────────────────
// GET /api/users/:id/followers
// List a user's followers
// ─────────────────────────────────────────────
router.get('/:id/followers', async (req, res) => {
  try {
    const target = await resolveUser(req.params.id, 'id');
    if (!target) return res.status(404).json({ error: 'User not found' });

    const { data, error } = await supabaseAdmin
      .from('follows')
      .select(`created_at, follower:users!follows_follower_id_fkey(${CARD_FIELDS})`)
      .eq('following_id', target.id)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) throw error;

    res.json((data || []).map((f) => f.follower));
  } catch (error) {
    console.error('Get followers error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─────────────────────────────────────────────
// GET /api/users/:id/following
// List who a user follows
// ─────────────────────────────────────────────
router.get('/:id/following', async (req, res) => {
  try {
    const target = await resolveUser(req.params.id, 'id');
    if (!target) return res.status(404).json({ error: 'User not found' });

    const { data, error } = await supabaseAdmin
      .from('follows')
      .select(`created_at, following:users!follows_following_id_fkey(${CARD_FIELDS})`)
      .eq('follower_id', target.id)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) throw error;

    res.json((data || []).map((f) => f.following));
  } catch (error) {
    console.error('Get following error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─────────────────────────────────────────────
// GET /api/users/:id/holdings
// Public: a user's key holdings + purchased posts count
// ─────────────────────────────────────────────
router.get('/:id/holdings', async (req, res) => {
  try {
    const target = await resolveUser(req.params.id, 'id');
    if (!target) return res.status(404).json({ error: 'User not found' });

    const { data: keys } = await supabaseAdmin
      .from('key_holdings')
      .select('*')
      .eq('holder_id', target.id);

    // Attach creator profiles to key holdings (key_holdings.creator_id is a user UUID)
    const keyHoldings = keys || [];
    const creatorIds = [...new Set(keyHoldings.map((k) => k.creator_id).filter(Boolean))];
    let creatorsById = {};
    let creatorWallets = [];
    if (creatorIds.length > 0) {
      const { data: creators } = await supabaseAdmin
        .from('users')
        .select(CARD_FIELDS)
        .in('id', creatorIds);
      (creators || []).forEach((c) => {
        creatorsById[c.id] = c;
        if (c.wallet_address) creatorWallets.push(c.wallet_address);
      });
    }

    // "Unlocked" posts = premium posts this user actually bought
    const { data: purchases } = await supabaseAdmin
      .from('post_purchases')
      .select('id, amount_paid, created_at, posts(post_id, content, price, created_at, author, media_urls)')
      .eq('buyer_id', target.id)
      .order('created_at', { ascending: false });

    const unlockedPosts = (purchases || []).map((p) => ({
      post_id: p.posts?.post_id,
      content: p.posts?.content,
      media_urls: p.posts?.media_urls,
      amount_paid: p.amount_paid,
    }));

    res.json({
      keys: keyHoldings.map((k) => ({ ...k, creator: creatorsById[k.creator_id] || null })),
      posts: unlockedPosts,
    });
  } catch (error) {
    console.error('Get holdings error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/users/suggestions → people to follow (any user, not just creators)
router.get('/suggestions', async (req, res) => {
  try {
    const viewerId = getViewerId(req);

    let query = supabaseAdmin
      .from('users')
      .select(CARD_FIELDS)
      .order('verified', { ascending: false })
      .order('impression_count', { ascending: false })
      .limit(15);
    if (viewerId) query = query.neq('id', viewerId);

    const { data } = await query;
    let users = data || [];

    // Only suggest people the viewer doesn't already follow
    if (viewerId) {
      const { data: follows } = await supabaseAdmin
        .from('follows')
        .select('following_id')
        .eq('follower_id', viewerId);
      const followed = new Set((follows || []).map((f) => f.following_id));
      users = users.filter((u) => !followed.has(u.id));
    }

    res.json(users.slice(0, 5));
  } catch (error) {
    console.error('Suggestions error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─── Creator keys (off-chain) ──────────────────────────────────
const MIN_IMPRESSIONS = parseInt(process.env.MIN_IMPRESSIONS_FOR_KEYS || '5');

// POST /api/users/creator/enable  { keyPrice }
// Become a creator once you have enough impressions, and set your key price.
// Count how many of a creator's keys are held by supporters
const keysSold = async (creatorId) => {
  const { data } = await supabaseAdmin
    .from('key_holdings')
    .select('amount')
    .eq('creator_id', creatorId);
  return (data || []).reduce((sum, r) => sum + (r.amount || 0), 0);
};

router.post('/creator/enable', authMiddleware, async (req, res) => {
  try {
    const { keyPrice, keySupply } = req.body;
    const impressions = req.user.impression_count || 0;
    const eff = await settlePremium(req.user);

    if (!eff.verified && impressions < MIN_IMPRESSIONS) {
      return res.status(403).json({
        error: `You need ${MIN_IMPRESSIONS} impressions to issue keys (you have ${impressions}).`,
      });
    }

    const price = keyPrice && parseFloat(keyPrice) > 0 ? String(keyPrice) : '0.001';

    // Supply cap by tier: free 1,000 / Premium 1,000,000 / Premium Plus 10,000,000
    const cap = tierCap(eff.tier);
    let supply = parseInt(keySupply);
    if (isNaN(supply) || supply <= 0) supply = cap;
    const clamped = supply > cap;
    supply = Math.min(supply, cap);

    const tierLabel = eff.tier === 'plus' ? 'Premium Plus' : eff.tier === 'premium' ? 'Premium' : 'free';

    const { data: user, error } = await supabaseAdmin
      .from('users')
      .update({ is_creator: true, key_price: price, key_supply: supply })
      .eq('id', req.user.id)
      .select('id, is_creator, key_price, key_supply')
      .single();

    if (error) throw error;

    res.json({
      message: clamped
        ? `Keys issued! Capped at ${cap.toLocaleString()} (${tierLabel} limit).`
        : 'Keys issued! Supporters can now buy your keys.',
      cap,
      ...user,
    });
  } catch (error) {
    console.error('Enable creator error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/users/:id/key  → key price, supply, sold, creator status (public)
router.get('/:id/key', async (req, res) => {
  try {
    const creator = await resolveUser(req.params.id, 'id, username, is_creator, key_price, key_supply, wallet_address');
    if (!creator) return res.status(404).json({ error: 'User not found' });

    const sold = await keysSold(creator.id);
    const supply = creator.key_supply || 0;

    res.json({
      creatorId: creator.id,
      username: creator.username,
      isCreator: creator.is_creator,
      keyPrice: creator.key_price || '0.001',
      keySupply: supply,
      keysSold: sold,
      keysRemaining: supply > 0 ? Math.max(0, supply - sold) : null, // null = unlimited
      walletAddress: creator.wallet_address,
    });
  } catch (error) {
    console.error('Get key error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/users/keys/holds/:creatorId → does the viewer hold this creator's key?
router.get('/keys/holds/:creatorId', authMiddleware, async (req, res) => {
  try {
    const creator = await resolveUser(req.params.creatorId, 'id');
    if (!creator) return res.json({ holds: false, amount: 0 });

    const { data } = await supabaseAdmin
      .from('key_holdings')
      .select('amount')
      .eq('holder_id', req.user.id)
      .eq('creator_id', creator.id)
      .maybeSingle();

    const amount = data?.amount || 0;
    res.json({ holds: amount > 0, amount });
  } catch (error) {
    console.error('Holds key error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/users/:id/keys/buy  { txHash, amount }
// Records a key purchase (ETH already sent to the creator client-side).
router.post('/:id/keys/buy', authMiddleware, async (req, res) => {
  try {
    const { txHash, amount = 1, pricePaid } = req.body;
    const creator = await resolveUser(req.params.id, 'id, wallet_address, key_price, key_supply');
    if (!creator) return res.status(404).json({ error: 'Creator not found' });
    if (creator.id === req.user.id) {
      return res.status(400).json({ error: 'You cannot buy your own keys' });
    }

    const qty = Math.max(1, parseInt(amount) || 1);

    // Enforce supply limit (0 = unlimited)
    if (creator.key_supply > 0) {
      const sold = await keysSold(creator.id);
      if (sold + qty > creator.key_supply) {
        return res.status(400).json({ error: 'Sold out — no keys remaining' });
      }
    }

    // Verify the on-chain payment before granting keys
    if (await txAlreadyUsed(txHash)) {
      return res.status(400).json({ error: 'This transaction has already been used' });
    }
    const expected = (parseFloat(creator.key_price || '0.001') * qty).toString();
    const check = await verifyPayment({
      txHash,
      fromWallet: req.user.wallet_address,
      toWallet: creator.wallet_address,
      minEth: expected,
    });
    if (!check.ok) {
      return res.status(400).json({ error: check.error });
    }

    // Upsert the holding (increment amount)
    const { data: existing } = await supabaseAdmin
      .from('key_holdings')
      .select('id, amount')
      .eq('holder_id', req.user.id)
      .eq('creator_id', creator.id)
      .maybeSingle();

    if (existing) {
      await supabaseAdmin
        .from('key_holdings')
        .update({ amount: (existing.amount || 0) + qty })
        .eq('id', existing.id);
    } else {
      await supabaseAdmin.from('key_holdings').insert({
        holder_id: req.user.id,
        creator_id: creator.id,
        amount: qty,
      });
    }

    // Credit the creator with the verified on-chain amount
    const total = check.paidEth || (parseFloat(creator.key_price || '0.001') * qty).toString();
    await supabaseAdmin.from('earnings').insert({
      user_id: creator.id,
      amount: String(total),
      type: 'key_sale',
      tx_hash: txHash,
      from_addr: req.user.wallet_address || null,
    });

    await createNotification({
      recipientId: creator.id,
      actorId: req.user.id,
      type: 'key_sale',
      amount: String(total),
    });

    res.json({ message: 'Key purchased!', holds: true, amount: (existing?.amount || 0) + qty });
  } catch (error) {
    console.error('Buy key error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─── Premium / Blue tick ───────────────────────────────────────
const premiumBenefits = (tier) => ({
  maxKeySupply: tierCap(tier),
  minImpressionsForKeys: tier !== 'free'
    ? 0
    : parseInt(process.env.MIN_IMPRESSIONS_FOR_KEYS || '5'),
  priorityRanking: tier !== 'free',
});

const PLANS = [
  { id: 'premium', name: 'Premium', priceEth: TIER_PRICES.premium, maxKeys: tierCap('premium') },
  { id: 'plus', name: 'Premium Plus', priceEth: TIER_PRICES.plus, maxKeys: tierCap('plus') },
];

// ─────────────────────────────────────────────
// GET /api/users/premium/status
// Current premium status + tier + plans + payment info
// ─────────────────────────────────────────────
router.get('/premium/status', authMiddleware, async (req, res) => {
  try {
    const eff = await settlePremium(req.user);
    const expiresAt = eff.expired ? null : (req.user.premium_expires || null);
    const daysLeft = expiresAt
      ? Math.max(0, Math.ceil((new Date(expiresAt) - new Date()) / 86400000))
      : 0;

    res.json({
      isPremium: eff.isPremium,
      verified: eff.verified,
      tier: eff.tier,
      period: 'monthly',
      expiresAt,
      daysLeft,
      plans: PLANS,
      platformAddress: process.env.PLATFORM_OWNER_ADDRESS || null,
      benefits: premiumBenefits(eff.tier),
    });
  } catch (error) {
    console.error('Premium status error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─────────────────────────────────────────────
// POST /api/users/premium/subscribe
// Verify the payment tx and grant the chosen tier's blue tick
// body: { txHash, tier: 'premium' | 'plus' }
// ─────────────────────────────────────────────
router.post('/premium/subscribe', authMiddleware, async (req, res) => {
  try {
    const { txHash, tier = 'premium' } = req.body;
    if (!txHash) return res.status(400).json({ error: 'txHash required' });

    const plan = tier === 'plus' ? 'plus' : 'premium';
    const priceEth = TIER_PRICES[plan];

    // Monthly plan — renewals allowed. A tx hash can only redeem once.
    const { data: usedTx } = await supabaseAdmin
      .from('users')
      .select('id')
      .eq('premium_tx_hash', txHash)
      .maybeSingle();
    if (usedTx) return res.status(400).json({ error: 'Transaction already used' });

    // Verify payment on-chain when RPC + platform address are configured
    const platformAddress = process.env.PLATFORM_OWNER_ADDRESS;
    if (process.env.RPC_URL && platformAddress) {
      const provider = new ethers.JsonRpcProvider(process.env.RPC_URL);
      const tx = await provider.getTransaction(txHash);

      if (!tx) return res.status(400).json({ error: 'Transaction not found on-chain' });
      if (tx.from.toLowerCase() !== (req.user.wallet_address || '').toLowerCase()) {
        return res.status(400).json({ error: 'Transaction was not sent from your wallet' });
      }
      if (tx.to?.toLowerCase() !== platformAddress.toLowerCase()) {
        return res.status(400).json({ error: 'Payment was not sent to the platform address' });
      }
      if (tx.value < ethers.parseEther(priceEth)) {
        return res.status(400).json({ error: `Payment below the ${plan === 'plus' ? 'Premium Plus' : 'Premium'} price of ${priceEth} ETH` });
      }
    }

    // Monthly: extend from the later of now / current expiry (renew stacks)
    const now = new Date();
    const current = req.user.premium_expires ? new Date(req.user.premium_expires) : null;
    const base = current && current > now ? current : now;
    const newExpiry = new Date(base.getTime() + 30 * 24 * 60 * 60 * 1000);

    const { data: user, error } = await supabaseAdmin
      .from('users')
      .update({
        verified: true,
        is_premium: true,
        premium_tier: plan,
        premium_since: now.toISOString(),
        premium_expires: newExpiry.toISOString(),
        premium_tx_hash: txHash,
      })
      .eq('id', req.user.id)
      .select()
      .single();

    if (error) throw error;

    const { password, nonce, ...safeUser } = user;
    res.json({
      message: `${plan === 'plus' ? 'Premium Plus' : 'Premium'} active! Blue tick valid for 1 month.`,
      user: safeUser,
      tier: plan,
      expiresAt: newExpiry.toISOString(),
      benefits: premiumBenefits(plan),
    });
  } catch (error) {
    console.error('Premium subscribe error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─────────────────────────────────────────────
// PUT /api/users/profile
// Update user profile
// ─────────────────────────────────────────────
router.put('/profile', authMiddleware, async (req, res) => {
  try {
    const { bio, coverImageUrl, walletAddress, displayName, profileImageUrl } = req.body;

    const updates = {};
    if (bio !== undefined) updates.bio = bio;
    if (coverImageUrl) updates.cover_image_url = coverImageUrl;
    if (displayName) updates.display_name = displayName;
    if (profileImageUrl) updates.profile_image_url = profileImageUrl;

    if (walletAddress) {
      const normalizedAddress = walletAddress.toLowerCase();

      const { data: existingWallet } = await supabaseAdmin
        .from('users')
        .select('id')
        .eq('wallet_address', normalizedAddress)
        .neq('id', req.user.id)
        .maybeSingle();

      if (existingWallet) {
        return res.status(400).json({ error: 'Wallet already linked to another account' });
      }

      updates.wallet_address = normalizedAddress;
    }

    const { data: user, error } = await supabaseAdmin
      .from('users')
      .update(updates)
      .eq('id', req.user.id)
      .select()
      .single();

    if (error) throw error;

    res.json(user);
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─────────────────────────────────────────────
// PUT /api/users/profile/username
// Update username
// ─────────────────────────────────────────────
router.put('/profile/username', authMiddleware, async (req, res) => {
  try {
    const { username } = req.body;

    if (!username) {
      return res.status(400).json({ error: 'Username required' });
    }

    const { data: existing } = await supabaseAdmin
      .from('users')
      .select('id')
      .eq('username', username)
      .neq('id', req.user.id)
      .maybeSingle();

    if (existing) {
      return res.status(400).json({ error: 'Username already taken' });
    }

    // Final guard: the DB unique index on lower(username) rejects case-variants
    const { data: user, error } = await supabaseAdmin
      .from('users')
      .update({ username })
      .eq('id', req.user.id)
      .select()
      .single();

    if (error) {
      if (error.code === '23505') {
        return res.status(400).json({ error: 'Username already taken' });
      }
      throw error;
    }

    res.json({ message: 'Username updated', user });
  } catch (error) {
    console.error('Update username error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
