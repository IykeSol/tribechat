-- ╔══════════════════════════════════════════════════════════════╗
-- ║   Premium tiers — Premium vs Premium Plus                     ║
-- ║   Run in: Supabase Dashboard → SQL Editor → New Query         ║
-- ╚══════════════════════════════════════════════════════════════╝

-- Which paid tier the user is on: 'premium' or 'plus' (NULL = free)
ALTER TABLE users ADD COLUMN IF NOT EXISTS premium_tier TEXT;
