-- Isolated push prototype. Apply only to a dedicated D1 database.
PRAGMA foreign_keys = ON;

CREATE TABLE push_subscriptions (
  endpoint TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  expires_at INTEGER,
  CHECK(length(endpoint) BETWEEN 1 AND 2048),
  CHECK(length(user_id) BETWEEN 1 AND 128),
  CHECK(length(p256dh) BETWEEN 1 AND 256),
  CHECK(length(auth) BETWEEN 1 AND 128)
);
CREATE INDEX push_subscriptions_user ON push_subscriptions(user_id);

CREATE TABLE push_reminders (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('agenda','habit','summary')),
  due_at INTEGER NOT NULL,
  payload TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','claimed','sent','failed','cancelled')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 3),
  lease_until INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE(user_id, kind, id)
);
CREATE INDEX push_reminders_due ON push_reminders(state,due_at);
