-- ╔══════════════════════════════════════════════════════════════╗
-- ║          CreatorKeys — Supabase Database Schema              ║
-- ║  Run this in: Supabase Dashboard → SQL Editor → New Query   ║
-- ╚══════════════════════════════════════════════════════════════╝

-- ─── Enable UUID extension ────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── USERS ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email             TEXT UNIQUE,
  password          TEXT,
  username          TEXT UNIQUE NOT NULL,
  display_name      TEXT,
  bio               TEXT CHECK (char_length(bio) <= 500),
  profile_image_url TEXT,
  cover_image_url   TEXT,
  wallet_address    TEXT UNIQUE,
  google_id         TEXT UNIQUE,
  nonce             TEXT,
  is_creator        BOOLEAN DEFAULT FALSE,
  verified          BOOLEAN DEFAULT FALSE,
  auth_provider     TEXT CHECK (auth_provider IN ('wallet', 'google', 'local')) DEFAULT 'local',
  impression_count  INTEGER DEFAULT 0,
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_wallet ON users(wallet_address);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
CREATE INDEX IF NOT EXISTS idx_users_is_creator ON users(is_creator);
CREATE INDEX IF NOT EXISTS idx_users_impression ON users(impression_count DESC);

-- ─── POSTS ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS posts (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  post_id          INTEGER UNIQUE NOT NULL,
  author           TEXT NOT NULL,         -- wallet address
  content          TEXT NOT NULL,
  media_hash       TEXT DEFAULT '',
  media_urls       TEXT[] DEFAULT '{}',
  is_premium       BOOLEAN DEFAULT FALSE,
  price            TEXT DEFAULT '0',
  impression_count INTEGER DEFAULT 0,
  likes_count      INTEGER DEFAULT 0,
  comments_count   INTEGER DEFAULT 0,
  shares_count     INTEGER DEFAULT 0,
  purchase_count   INTEGER DEFAULT 0,
  tips_received    NUMERIC DEFAULT 0,
  created_at       TIMESTAMPTZ DEFAULT NOW(),
  updated_at       TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_posts_author ON posts(author);
CREATE INDEX IF NOT EXISTS idx_posts_created ON posts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_trending ON posts(likes_count DESC, comments_count DESC);

-- ─── COMMENTS ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS comments (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  post_id    INTEGER NOT NULL REFERENCES posts(post_id) ON DELETE CASCADE,
  author_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content    TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_comments_post ON comments(post_id);

-- ─── POST LIKES ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS post_likes (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  post_id    INTEGER NOT NULL REFERENCES posts(post_id) ON DELETE CASCADE,
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(post_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_likes_post ON post_likes(post_id);

-- ─── IMPRESSIONS ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS impressions (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  post_id    INTEGER NOT NULL REFERENCES posts(post_id) ON DELETE CASCADE,
  viewer     TEXT NOT NULL,   -- wallet address or 'anonymous'
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(post_id, viewer)
);

-- ─── POST PURCHASES ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS post_purchases (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  post_id     INTEGER NOT NULL REFERENCES posts(post_id) ON DELETE CASCADE,
  buyer_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount_paid TEXT DEFAULT '0',
  tx_hash     TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(post_id, buyer_id)
);

-- ─── KEY HOLDINGS ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS key_holdings (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  holder_id   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  creator_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount      INTEGER DEFAULT 0,
  updated_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(holder_id, creator_id)
);

-- ─── EARNINGS ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS earnings (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount     TEXT NOT NULL,
  type       TEXT CHECK (type IN ('tip', 'purchase', 'key_sale', 'key_buy')),
  tx_hash    TEXT,
  from_addr  TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_earnings_user ON earnings(user_id);

-- ════════════════════════════════════════════════════════════════
--  RPC Functions (used by post.service.js for atomic counters)
-- ════════════════════════════════════════════════════════════════

-- Increment post impression count
CREATE OR REPLACE FUNCTION increment_post_impression(p_post_id INTEGER)
RETURNS VOID AS $$
  UPDATE posts SET impression_count = impression_count + 1 WHERE post_id = p_post_id;
$$ LANGUAGE SQL;

-- Increment user impression count
CREATE OR REPLACE FUNCTION increment_user_impression(p_wallet TEXT)
RETURNS VOID AS $$
  UPDATE users SET impression_count = impression_count + 1 WHERE wallet_address = p_wallet;
$$ LANGUAGE SQL;

-- Increment post likes
CREATE OR REPLACE FUNCTION increment_post_likes(p_post_id INTEGER)
RETURNS VOID AS $$
  UPDATE posts SET likes_count = likes_count + 1 WHERE post_id = p_post_id;
$$ LANGUAGE SQL;

-- Decrement post likes (min 0)
CREATE OR REPLACE FUNCTION decrement_post_likes(p_post_id INTEGER)
RETURNS VOID AS $$
  UPDATE posts SET likes_count = GREATEST(0, likes_count - 1) WHERE post_id = p_post_id;
$$ LANGUAGE SQL;

-- Increment post shares
CREATE OR REPLACE FUNCTION increment_post_shares(p_post_id INTEGER)
RETURNS VOID AS $$
  UPDATE posts SET shares_count = shares_count + 1 WHERE post_id = p_post_id;
$$ LANGUAGE SQL;

-- Increment post comments
CREATE OR REPLACE FUNCTION increment_post_comments(p_post_id INTEGER)
RETURNS VOID AS $$
  UPDATE posts SET comments_count = comments_count + 1 WHERE post_id = p_post_id;
$$ LANGUAGE SQL;

-- ════════════════════════════════════════════════════════════════
--  Row Level Security (RLS)
-- ════════════════════════════════════════════════════════════════

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE post_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE impressions ENABLE ROW LEVEL SECURITY;
ALTER TABLE post_purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE key_holdings ENABLE ROW LEVEL SECURITY;
ALTER TABLE earnings ENABLE ROW LEVEL SECURITY;

-- Public can read users (for profiles)
CREATE POLICY "Public read users" ON users FOR SELECT USING (true);
-- Public can read posts
CREATE POLICY "Public read posts" ON posts FOR SELECT USING (true);
-- Public can read comments
CREATE POLICY "Public read comments" ON comments FOR SELECT USING (true);

-- NOTE: All writes go through the service_role key on the backend,
-- which bypasses RLS. These policies protect direct client access.

-- ════════════════════════════════════════════════════════════════
--  Social Upgrade — Follows, Messages (DMs), Premium/Blue Tick
--  (also available standalone in migrations/002_social_upgrade.sql)
-- ════════════════════════════════════════════════════════════════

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

ALTER TABLE users ADD COLUMN IF NOT EXISTS is_premium      BOOLEAN DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS premium_since   TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS premium_tx_hash TEXT;

ALTER TABLE follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- Follows are public (counts shown on profiles); DMs have no public policies —
-- all access goes through the backend service_role key.
CREATE POLICY "Public read follows" ON follows FOR SELECT USING (true);
