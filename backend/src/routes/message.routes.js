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
      .select('id, wallet_address, username, display_name, profile_image_url, verified')
      .eq('id', decoded.id)
      .single();

    if (error || !user) return res.status(401).json({ error: 'User not found' });

    req.user = user;
    next();
  } catch (error) {
    res.status(401).json({ error: 'Invalid token' });
  }
};

const USER_FIELDS = 'id, username, display_name, profile_image_url, wallet_address, verified, is_premium';

// Resolve a user by UUID or wallet address
const resolveUser = async (identifier) => {
  if (identifier.startsWith('0x') && identifier.length === 42) {
    const { data } = await supabaseAdmin
      .from('users')
      .select(USER_FIELDS)
      .eq('wallet_address', identifier.toLowerCase())
      .maybeSingle();
    return data;
  }
  const { data } = await supabaseAdmin
    .from('users')
    .select(USER_FIELDS)
    .eq('id', identifier)
    .maybeSingle();
  return data;
};

// ─────────────────────────────────────────────
// GET /api/messages/conversations
// List my conversations (with other user + unread count)
// ─────────────────────────────────────────────
router.get('/conversations', authMiddleware, async (req, res) => {
  try {
    const myId = req.user.id;

    const { data: conversations, error } = await supabaseAdmin
      .from('conversations')
      .select(`*, user1:users!conversations_user1_id_fkey(${USER_FIELDS}), user2:users!conversations_user2_id_fkey(${USER_FIELDS})`)
      .or(`user1_id.eq.${myId},user2_id.eq.${myId}`)
      .order('last_message_at', { ascending: false });

    if (error) throw error;

    // Unread counts across all my conversations
    const convIds = (conversations || []).map((c) => c.id);
    let unreadByConv = {};
    if (convIds.length > 0) {
      const { data: unread } = await supabaseAdmin
        .from('messages')
        .select('conversation_id')
        .in('conversation_id', convIds)
        .eq('is_read', false)
        .neq('sender_id', myId);

      (unread || []).forEach((m) => {
        unreadByConv[m.conversation_id] = (unreadByConv[m.conversation_id] || 0) + 1;
      });
    }

    const result = (conversations || []).map((c) => ({
      id: c.id,
      lastMessage: c.last_message,
      lastMessageAt: c.last_message_at,
      otherUser: c.user1_id === myId ? c.user2 : c.user1,
      unreadCount: unreadByConv[c.id] || 0,
    }));

    res.json(result);
  } catch (error) {
    console.error('Get conversations error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─────────────────────────────────────────────
// POST /api/messages/conversations
// Get or create a conversation with another user
// body: { userId } — UUID or wallet address
// ─────────────────────────────────────────────
router.post('/conversations', authMiddleware, async (req, res) => {
  try {
    const { userId } = req.body;
    if (!userId) return res.status(400).json({ error: 'userId required' });

    const otherUser = await resolveUser(userId);
    if (!otherUser) return res.status(404).json({ error: 'User not found' });
    if (otherUser.id === req.user.id) {
      return res.status(400).json({ error: 'Cannot message yourself' });
    }

    // Normalize pair ordering so the UNIQUE constraint catches both directions
    const [user1_id, user2_id] = [req.user.id, otherUser.id].sort();

    const { data: existing } = await supabaseAdmin
      .from('conversations')
      .select('id')
      .eq('user1_id', user1_id)
      .eq('user2_id', user2_id)
      .maybeSingle();

    if (existing) {
      return res.json({ id: existing.id, otherUser, isNew: false });
    }

    const { data: conversation, error } = await supabaseAdmin
      .from('conversations')
      .insert({ user1_id, user2_id, last_message: null })
      .select('id')
      .single();

    if (error) throw error;

    res.status(201).json({ id: conversation.id, otherUser, isNew: true });
  } catch (error) {
    console.error('Create conversation error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─────────────────────────────────────────────
// GET /api/messages/conversations/:id/messages
// Get messages in a conversation (marks incoming as read)
// ─────────────────────────────────────────────
router.get('/conversations/:id/messages', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const myId = req.user.id;

    const { data: conversation } = await supabaseAdmin
      .from('conversations')
      .select(`*, user1:users!conversations_user1_id_fkey(${USER_FIELDS}), user2:users!conversations_user2_id_fkey(${USER_FIELDS})`)
      .eq('id', id)
      .maybeSingle();

    if (!conversation) return res.status(404).json({ error: 'Conversation not found' });
    if (conversation.user1_id !== myId && conversation.user2_id !== myId) {
      return res.status(403).json({ error: 'Not your conversation' });
    }

    const limit = Math.min(parseInt(req.query.limit) || 100, 200);

    const { data: messages, error } = await supabaseAdmin
      .from('messages')
      .select('*')
      .eq('conversation_id', id)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) throw error;

    // Mark the other user's messages as read
    await supabaseAdmin
      .from('messages')
      .update({ is_read: true })
      .eq('conversation_id', id)
      .neq('sender_id', myId)
      .eq('is_read', false);

    res.json({
      otherUser: conversation.user1_id === myId ? conversation.user2 : conversation.user1,
      messages: (messages || []).reverse(),
    });
  } catch (error) {
    console.error('Get messages error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─────────────────────────────────────────────
// POST /api/messages/conversations/:id/messages
// Send a message
// ─────────────────────────────────────────────
router.post('/conversations/:id/messages', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { content } = req.body;
    const myId = req.user.id;

    if (!content || !content.trim()) {
      return res.status(400).json({ error: 'Message content required' });
    }

    const { data: conversation } = await supabaseAdmin
      .from('conversations')
      .select('id, user1_id, user2_id')
      .eq('id', id)
      .maybeSingle();

    if (!conversation) return res.status(404).json({ error: 'Conversation not found' });
    if (conversation.user1_id !== myId && conversation.user2_id !== myId) {
      return res.status(403).json({ error: 'Not your conversation' });
    }

    const { data: message, error } = await supabaseAdmin
      .from('messages')
      .insert({
        conversation_id: id,
        sender_id: myId,
        content: content.trim().slice(0, 2000),
      })
      .select('*')
      .single();

    if (error) throw error;

    await supabaseAdmin
      .from('conversations')
      .update({
        last_message: message.content.slice(0, 200),
        last_message_at: message.created_at,
      })
      .eq('id', id);

    res.status(201).json(message);
  } catch (error) {
    console.error('Send message error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─────────────────────────────────────────────
// GET /api/messages/unread
// Total unread message count (for nav badge)
// ─────────────────────────────────────────────
router.get('/unread', authMiddleware, async (req, res) => {
  try {
    const myId = req.user.id;

    const { data: conversations } = await supabaseAdmin
      .from('conversations')
      .select('id')
      .or(`user1_id.eq.${myId},user2_id.eq.${myId}`);

    const convIds = (conversations || []).map((c) => c.id);
    if (convIds.length === 0) return res.json({ count: 0 });

    const { count, error } = await supabaseAdmin
      .from('messages')
      .select('id', { count: 'exact', head: true })
      .in('conversation_id', convIds)
      .eq('is_read', false)
      .neq('sender_id', myId);

    if (error) throw error;

    res.json({ count: count || 0 });
  } catch (error) {
    console.error('Unread count error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
