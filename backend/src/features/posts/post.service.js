import { supabaseAdmin } from '../../config/supabase.js';
import { createNotification, authorUserId } from '../../utils/notifications.js';
import { verifyPayment, txAlreadyUsed } from '../../utils/verifyPayment.js';

// ─────────────────────────────────────────────
// Normalize a DB post row to include the camelCase fields the frontend reads,
// plus the author's profile (posts.author is a wallet address, not an FK).
// ─────────────────────────────────────────────
const attachAuthors = async (posts, viewerId = null) => {
  if (!posts || posts.length === 0) return [];

  const authors = [...new Set(posts.map((p) => p.author).filter(Boolean))];
  let byWallet = {};
  if (authors.length > 0) {
    const { data: users } = await supabaseAdmin
      .from('users')
      .select('id, username, display_name, profile_image_url, wallet_address, verified, is_premium, premium_expires')
      .in('wallet_address', authors);
    const now = new Date();
    (users || []).forEach((u) => {
      // Monthly premium: don't show the blue tick once the month has lapsed
      if (u.premium_expires && new Date(u.premium_expires) <= now) u.verified = false;
      byWallet[u.wallet_address] = u;
    });
  }

  // Which of these posts has the viewer already liked?
  let likedSet = new Set();
  if (viewerId) {
    const ids = posts.map((p) => p.post_id);
    const { data: myLikes } = await supabaseAdmin
      .from('post_likes')
      .select('post_id')
      .eq('user_id', viewerId)
      .in('post_id', ids);
    (myLikes || []).forEach((l) => likedSet.add(l.post_id));
  }

  return posts.map((p) => {
    const author = byWallet[p.author] || null;
    return {
      ...p,
      // camelCase aliases expected across the frontend
      postId: p.post_id,
      mediaUrls: p.media_urls || [],
      isPremium: p.is_premium,
      likesCount: p.likes_count,
      commentsCount: p.comments_count,
      sharesCount: p.shares_count,
      impressionCount: p.impression_count,
      createdAt: p.created_at,
      _id: p.id,
      likedByMe: likedSet.has(p.post_id),
      author_profile: author,
      users: author, // keep the old shape some components read
    };
  });
};

// Next post_id (schema requires a unique integer; we auto-assign it now that
// posts are created off-chain)
const nextPostId = async () => {
  const { data } = await supabaseAdmin
    .from('posts')
    .select('post_id')
    .order('post_id', { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data?.post_id || 0) + 1;
};

// ─────────────────────────────────────────────
// Create a post (auto-assigns post_id if not provided)
// ─────────────────────────────────────────────
export const createPost = async (postData) => {
  const payload = { ...postData };

  if (!payload.post_id || Number.isNaN(payload.post_id)) {
    payload.post_id = await nextPostId();
  }

  // Retry once on a post_id collision (concurrent inserts)
  let { data, error } = await supabaseAdmin.from('posts').insert(payload).select().single();
  if (error && error.code === '23505') {
    payload.post_id = await nextPostId();
    ({ data, error } = await supabaseAdmin.from('posts').insert(payload).select().single());
  }

  if (error) throw error;
  const [formatted] = await attachAuthors([data]);
  return formatted;
};

// ─────────────────────────────────────────────
// Update a post (author only) — used to adjust price / premium / content
// ─────────────────────────────────────────────
export const updatePost = async (postId, authorIdentifiers, updates) => {
  const { data: post } = await supabaseAdmin
    .from('posts')
    .select('author')
    .eq('post_id', postId)
    .maybeSingle();

  if (!post) throw new Error('Post not found');

  const ids = authorIdentifiers.filter(Boolean).map((x) => String(x).toLowerCase());
  if (!ids.includes(String(post.author).toLowerCase())) {
    const err = new Error('You can only edit your own posts');
    err.status = 403;
    throw err;
  }

  const { data, error } = await supabaseAdmin
    .from('posts')
    .update(updates)
    .eq('post_id', postId)
    .select()
    .single();

  if (error) throw error;
  const [formatted] = await attachAuthors([data]);
  return formatted;
};

// ─────────────────────────────────────────────
// Get post by postId
// ─────────────────────────────────────────────
export const getPostById = async (postId) => {
  const { data, error } = await supabaseAdmin
    .from('posts')
    .select('*')
    .eq('post_id', postId)
    .single();

  if (error) return null;
  const [formatted] = await attachAuthors([data]);
  return formatted;
};

// ─────────────────────────────────────────────
// Get feed (paginated, newest first)
// ─────────────────────────────────────────────
export const getFeed = async (page = 1, limit = 20, viewerId = null) => {
  const from = (page - 1) * limit;
  const to = from + limit - 1;

  const { data: posts, error, count } = await supabaseAdmin
    .from('posts')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, to);

  if (error) throw error;

  return {
    posts: await attachAuthors(posts, viewerId),
    pagination: {
      currentPage: page,
      totalPages: Math.ceil(count / limit),
      totalPosts: count,
      hasMore: to < count - 1,
    },
  };
};

// ─────────────────────────────────────────────
// Get posts by user — accepts a wallet address OR a user UUID.
// Posts are authored under a wallet address (or the user id when no wallet is
// linked), so we resolve the identifier to every value it could be stored as.
// ─────────────────────────────────────────────
export const getUserPosts = async (identifier, page = 1, limit = 20, viewerId = null) => {
  const from = (page - 1) * limit;
  const to = from + limit - 1;

  const id = String(identifier);
  const isWallet = id.startsWith('0x') && id.length === 42;

  // Look up the user so we can match posts stored under either their wallet or id
  const { data: user } = await supabaseAdmin
    .from('users')
    .select('id, wallet_address')
    .eq(isWallet ? 'wallet_address' : 'id', isWallet ? id.toLowerCase() : id)
    .maybeSingle();

  const authors = new Set([id.toLowerCase()]);
  if (user?.wallet_address) authors.add(user.wallet_address.toLowerCase());
  if (user?.id) authors.add(user.id);

  const { data: posts, error, count } = await supabaseAdmin
    .from('posts')
    .select('*', { count: 'exact' })
    .in('author', [...authors])
    .order('created_at', { ascending: false })
    .range(from, to);

  if (error) throw error;

  return {
    posts: await attachAuthors(posts, viewerId),
    pagination: {
      currentPage: page,
      totalPages: Math.ceil(count / limit),
      totalPosts: count,
      hasMore: to < count - 1,
    },
  };
};

// ─────────────────────────────────────────────
// Record impression (idempotent per viewer)
// ─────────────────────────────────────────────
export const recordImpression = async (postId, viewerAddress) => {
  const viewer = viewerAddress.toLowerCase();

  // Don't count the author viewing their own post
  const { data: post } = await supabaseAdmin
    .from('posts')
    .select('author')
    .eq('post_id', postId)
    .maybeSingle();

  if (!post) return false;
  if (post.author && post.author.toLowerCase() === viewer) return false;

  // Insert-first: the UNIQUE(post_id, viewer) constraint is the source of truth.
  // We only increment when a genuinely NEW row is created — so refreshes,
  // duplicate requests, or a failed insert never inflate the count.
  const { error: insErr } = await supabaseAdmin
    .from('impressions')
    .insert({ post_id: postId, viewer });

  if (insErr) {
    // 23505 = duplicate (already counted); any other error = don't count
    return false;
  }

  // New unique viewer → set the post's count to the authoritative row count
  // (self-heals any inflation from the earlier bug)
  const { count } = await supabaseAdmin
    .from('impressions')
    .select('id', { count: 'exact', head: true })
    .eq('post_id', postId);

  await supabaseAdmin.from('posts').update({ impression_count: count || 0 }).eq('post_id', postId);

  // Bump the author's profile-wide impression tally (best-effort)
  if (post.author) {
    try { await supabaseAdmin.rpc('increment_user_impression', { p_wallet: post.author }); } catch {}
  }

  return true;
};

// ─────────────────────────────────────────────
// Toggle like on a post
// ─────────────────────────────────────────────
export const toggleLike = async (postId, userId) => {
  // Check if like exists
  const { data: existingLike } = await supabaseAdmin
    .from('post_likes')
    .select('id')
    .eq('post_id', postId)
    .eq('user_id', userId)
    .maybeSingle();

  let liked;
  if (existingLike) {
    await supabaseAdmin.from('post_likes').delete().eq('id', existingLike.id);
    try { await supabaseAdmin.rpc('decrement_post_likes', { p_post_id: postId }); } catch {}
    liked = false;
  } else {
    await supabaseAdmin.from('post_likes').insert({ post_id: postId, user_id: userId });
    try { await supabaseAdmin.rpc('increment_post_likes', { p_post_id: postId }); } catch {}
    liked = true;
  }

  // Return the authoritative like count (count rows, don't trust the cached column)
  const { count } = await supabaseAdmin
    .from('post_likes')
    .select('id', { count: 'exact', head: true })
    .eq('post_id', postId);

  // Keep the denormalized column in sync
  await supabaseAdmin.from('posts').update({ likes_count: count || 0 }).eq('post_id', postId);

  if (liked) {
    const recipient = await authorUserId(postId);
    await createNotification({ recipientId: recipient, actorId: userId, type: 'like', postId });
  }

  return { liked, likesCount: count || 0 };
};

// ─────────────────────────────────────────────
// Record a tip (payment already sent on-chain by the client)
// ─────────────────────────────────────────────
export const recordTip = async (postId, fromUser, amount, txHash, message = '') => {
  // Find the post's author (their wallet is the payment recipient)
  const { data: post } = await supabaseAdmin
    .from('posts')
    .select('author')
    .eq('post_id', postId)
    .maybeSingle();

  if (!post) throw new Error('Post not found');

  // One tx can only be redeemed once
  if (await txAlreadyUsed(txHash)) {
    const err = new Error('This transaction has already been used');
    err.status = 400;
    throw err;
  }

  // Verify the payment actually went to the creator for the claimed amount
  const check = await verifyPayment({
    txHash,
    fromWallet: fromUser?.wallet_address,
    toWallet: post.author,
    minEth: amount,
  });
  if (!check.ok) {
    const err = new Error(check.error);
    err.status = 400;
    throw err;
  }

  const { data: creator } = await supabaseAdmin
    .from('users')
    .select('id')
    .eq('wallet_address', post.author)
    .maybeSingle();

  if (creator?.id) {
    const { error: earnErr } = await supabaseAdmin.from('earnings').insert({
      user_id: creator.id,
      amount: check.paidEth || String(amount),
      type: 'tip',
      tx_hash: txHash,
      from_addr: fromUser?.wallet_address || null,
    });
    if (earnErr) throw earnErr;

    await createNotification({
      recipientId: creator.id,
      actorId: fromUser?.id || fromUser?._id,
      type: 'tip',
      postId,
      amount: check.paidEth || String(amount),
    });
  }

  // Bump the post's tip total (best-effort — ignore if the RPC isn't installed)
  try {
    await supabaseAdmin.rpc('increment_post_tips', { p_post_id: postId, p_amount: Number(amount) });
  } catch { /* non-critical */ }

  return { recorded: true };
};

// ─────────────────────────────────────────────
// Record a premium-post purchase (payment already sent on-chain)
// ─────────────────────────────────────────────
export const recordPurchase = async (postId, buyerId, amount, txHash) => {
  // Access-pass gate: the buyer must hold the creator's key before they can
  // buy any of that creator's premium posts.
  const { data: post } = await supabaseAdmin
    .from('posts')
    .select('author')
    .eq('post_id', postId)
    .maybeSingle();

  if (!post) throw new Error('Post not found');

  const { data: creator } = await supabaseAdmin
    .from('users')
    .select('id')
    .eq('wallet_address', post.author)
    .maybeSingle();

  if (creator?.id && creator.id !== buyerId) {
    const { data: holding } = await supabaseAdmin
      .from('key_holdings')
      .select('amount')
      .eq('holder_id', buyerId)
      .eq('creator_id', creator.id)
      .maybeSingle();

    if (!holding || (holding.amount || 0) < 1) {
      const err = new Error("You need this creator's key to buy their premium posts");
      err.status = 403;
      throw err;
    }
  }

  // Verify the on-chain payment (unless it's the author viewing their own post)
  if (creator?.id !== buyerId) {
    if (await txAlreadyUsed(txHash)) {
      const err = new Error('This transaction has already been used');
      err.status = 400;
      throw err;
    }
    const { data: buyer } = await supabaseAdmin
      .from('users').select('wallet_address').eq('id', buyerId).maybeSingle();

    const check = await verifyPayment({
      txHash,
      fromWallet: buyer?.wallet_address,
      toWallet: post.author,
      minEth: amount,
    });
    if (!check.ok) {
      const err = new Error(check.error);
      err.status = 400;
      throw err;
    }
    amount = check.paidEth || amount;
  }

  const { error } = await supabaseAdmin
    .from('post_purchases')
    .insert({
      post_id: postId,
      buyer_id: buyerId,
      amount_paid: String(amount || '0'),
      tx_hash: txHash,
    });

  // 23505 = already purchased → treat as success (idempotent)
  if (error && error.code !== '23505') throw error;

  // Credit the creator's earnings for the post unlock
  if (creator?.id && (!error) && amount && parseFloat(amount) > 0) {
    await supabaseAdmin.from('earnings').insert({
      user_id: creator.id,
      amount: String(amount),
      type: 'purchase',
      tx_hash: txHash,
    });
  }

  await createNotification({
    recipientId: creator?.id,
    actorId: buyerId,
    type: 'purchase',
    postId,
    amount: amount ? String(amount) : null,
  });

  try {
    await supabaseAdmin.rpc('increment_post_purchases', { p_post_id: postId });
  } catch { /* non-critical */ }

  return { purchased: true };
};

// ─────────────────────────────────────────────
// Has this user purchased the post?
// ─────────────────────────────────────────────
export const hasPurchased = async (postId, buyerId) => {
  if (!buyerId) return false;
  const { data } = await supabaseAdmin
    .from('post_purchases')
    .select('id')
    .eq('post_id', postId)
    .eq('buyer_id', buyerId)
    .maybeSingle();
  return !!data;
};

// ─────────────────────────────────────────────
// Share a post
// ─────────────────────────────────────────────
export const sharePost = async (postId, actorId = null) => {
  await supabaseAdmin.rpc('increment_post_shares', { p_post_id: postId });

  const recipient = await authorUserId(postId);
  await createNotification({ recipientId: recipient, actorId, type: 'share', postId });

  const { data, error } = await supabaseAdmin
    .from('posts')
    .select('*')
    .eq('post_id', postId)
    .single();

  if (error) return null;
  return data;
};

// ─────────────────────────────────────────────
// Add comment
// ─────────────────────────────────────────────
export const addComment = async (postId, authorId, content) => {
  const { data: comment, error } = await supabaseAdmin
    .from('comments')
    .insert({ post_id: postId, author_id: authorId, content })
    .select('*, users(id, username, display_name, profile_image_url)')
    .single();

  if (error) throw error;

  // Increment comment count
  await supabaseAdmin.rpc('increment_post_comments', { p_post_id: postId });

  const recipient = await authorUserId(postId);
  await createNotification({ recipientId: recipient, actorId: authorId, type: 'comment', postId });

  return comment;
};

// ─────────────────────────────────────────────
// Get comments for a post
// ─────────────────────────────────────────────
export const getComments = async (postId) => {
  const { data, error } = await supabaseAdmin
    .from('comments')
    .select('id, content, created_at, users(id, username, display_name, profile_image_url)')
    .eq('post_id', postId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
};

// ─────────────────────────────────────────────
// Get trending posts (last 24 hours)
// ─────────────────────────────────────────────
export const getTrendingPosts = async (limit = 10) => {
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  const { data, error } = await supabaseAdmin
    .from('posts')
    .select('*')
    .gte('created_at', oneDayAgo)
    .order('likes_count', { ascending: false })
    .order('comments_count', { ascending: false })
    .order('shares_count', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return attachAuthors(data);
};
