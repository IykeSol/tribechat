import { supabaseAdmin } from '../config/supabase.js';

/**
 * Create a notification. Best-effort — never throws into the caller.
 * @param {object} p
 * @param {string} p.recipientId  who receives it (content owner)
 * @param {string} p.actorId      who triggered it
 * @param {string} p.type         like | comment | tip | purchase | key_sale | share | follow
 * @param {number} [p.postId]
 * @param {string} [p.amount]
 */
export const createNotification = async ({ recipientId, actorId, type, postId = null, amount = null }) => {
  if (!recipientId || !type) return;
  if (recipientId === actorId) return; // don't notify yourself
  try {
    await supabaseAdmin.from('notifications').insert({
      user_id: recipientId,
      actor_id: actorId || null,
      type,
      post_id: postId,
      amount,
    });
  } catch {
    // notifications are non-critical
  }
};

// Resolve a post's author wallet address to a user id (recipient)
export const authorUserId = async (postId) => {
  const { data: post } = await supabaseAdmin
    .from('posts')
    .select('author')
    .eq('post_id', postId)
    .maybeSingle();
  if (!post?.author) return null;
  const { data: user } = await supabaseAdmin
    .from('users')
    .select('id')
    .eq('wallet_address', post.author)
    .maybeSingle();
  return user?.id || null;
};
