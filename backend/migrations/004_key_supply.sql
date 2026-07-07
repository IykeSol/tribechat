-- ╔══════════════════════════════════════════════════════════════╗
-- ║   Key supply — how many keys a creator has issued             ║
-- ║   Run in: Supabase Dashboard → SQL Editor → New Query         ║
-- ╚══════════════════════════════════════════════════════════════╝

-- Number of keys a creator has made available (0 = unlimited)
ALTER TABLE users ADD COLUMN IF NOT EXISTS key_supply INTEGER DEFAULT 0;
