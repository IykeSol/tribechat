-- ╔══════════════════════════════════════════════════════════════╗
-- ║   Social Upgrade — Follows, Messages (DMs), Premium/Blue Tick ║
-- ║   Run this in: Supabase Dashboard → SQL Editor → New Query    ║
-- ╚══════════════════════════════════════════════════════════════╝

-- ─── FOLLOWS ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS follows (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  follower_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  following_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at   TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(follower_id, following_id),
  CHECK (follower_id <> following_id)
);

CREATE INDEX IF NOT EXISTS idx_follows_follower  ON follows(follower_id);
CREATE INDEX IF NOT EXISTS idx_follows_following ON follows(following_id);

-- ─── CONVERSATIONS (DMs) ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS conversations (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user1_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user2_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  last_message    TEXT,
  last_message_at TIMESTAMPTZ DEFAULT NOW(),
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user1_id, user2_id),
  CHECK (user1_id <> user2_id)
);

CREATE INDEX IF NOT EXISTS idx_conversations_user1 ON conversations(user1_id);
CREATE INDEX IF NOT EXISTS idx_conversations_user2 ON conversations(user2_id);
CREATE INDEX IF NOT EXISTS idx_conversations_last  ON conversations(last_message_at DESC);

-- ─── MESSAGES ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS messages (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content         TEXT NOT NULL CHECK (char_length(content) <= 2000),
  is_read         BOOLEAN DEFAULT FALSE,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id, created_at);
CREATE INDEX IF NOT EXISTS idx_messages_unread ON messages(conversation_id, is_read) WHERE is_read = FALSE;

-- ─── PREMIUM / BLUE TICK columns on users ─────────────────────
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_premium      BOOLEAN DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS premium_since   TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS premium_tx_hash TEXT;

-- ─── Counter helpers for tips & purchases (best-effort, non-critical) ──
CREATE OR REPLACE FUNCTION increment_post_purchases(p_post_id INTEGER)
RETURNS VOID AS $$
  UPDATE posts SET purchase_count = COALESCE(purchase_count,0) + 1 WHERE post_id = p_post_id;
$$ LANGUAGE SQL;

CREATE OR REPLACE FUNCTION increment_post_tips(p_post_id INTEGER, p_amount NUMERIC)
RETURNS VOID AS $$
  UPDATE posts SET tips_received = COALESCE(tips_received,0) + p_amount WHERE post_id = p_post_id;
$$ LANGUAGE SQL;
