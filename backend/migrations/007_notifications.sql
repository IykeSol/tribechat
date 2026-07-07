-- ╔══════════════════════════════════════════════════════════════╗
-- ║   Notifications + case-insensitive unique usernames           ║
-- ║   Run in: Supabase Dashboard → SQL Editor → New Query         ║
-- ╚══════════════════════════════════════════════════════════════╝

CREATE TABLE IF NOT EXISTS notifications (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, -- recipient
  actor_id   UUID REFERENCES users(id) ON DELETE CASCADE,          -- who triggered it
  type       TEXT NOT NULL,   -- like | comment | tip | purchase | key_sale | share | follow
  post_id    INTEGER,
  amount     TEXT,
  is_read    BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user   ON notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_unread ON notifications(user_id, is_read) WHERE is_read = FALSE;

ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Nobody can take another user's username (case-insensitive).
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_lower ON users (lower(username));
