CREATE TABLE push_deliveries (
 user_id TEXT NOT NULL, reminder_id TEXT NOT NULL, endpoint TEXT NOT NULL,
 delivered_at INTEGER NOT NULL,
 PRIMARY KEY(user_id,reminder_id,endpoint)
);
CREATE INDEX push_deliveries_reminder ON push_deliveries(user_id,reminder_id);
