-- ╔══════════════════════════════════════════════════════════════╗
-- ║   Creator keys (off-chain), post price edit, feed search       ║
-- ║   Run in: Supabase Dashboard → SQL Editor → New Query          ║
-- ╚══════════════════════════════════════════════════════════════╝

-- Key price a creator charges supporters (ETH, as text to avoid float drift)
ALTER TABLE users ADD COLUMN IF NOT EXISTS key_price TEXT DEFAULT '0.001';

-- key_holdings.creator_id already exists; make sure amount defaults sanely
ALTER TABLE key_holdings ALTER COLUMN amount SET DEFAULT 0;

-- Full-text-ish search on post content (trigram for ILIKE speed)
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX IF NOT EXISTS idx_posts_content_trgm ON posts USING gin (content gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_users_username_trgm ON users USING gin (username gin_trgm_ops);
