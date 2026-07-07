-- ╔══════════════════════════════════════════════════════════════╗
-- ║   Monthly Premium (blue tick) — expiry date                   ║
-- ║   Run in: Supabase Dashboard → SQL Editor → New Query         ║
-- ╚══════════════════════════════════════════════════════════════╝

-- When the current blue-tick subscription runs out (monthly)
ALTER TABLE users ADD COLUMN IF NOT EXISTS premium_expires TIMESTAMPTZ;
