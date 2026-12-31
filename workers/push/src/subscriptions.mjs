const b64url = /^[A-Za-z0-9_-]+$/;
function validKey(value, bytes) {
  if (typeof value !== 'string' || !b64url.test(value) || value.length % 4 === 1) return false;
  try {
    const decoded = atob(value.replace(/-/g, '+').replace(/_/g, '/'));
    return decoded.length === bytes && (bytes !== 65 || decoded.charCodeAt(0) === 4);
  } catch { return false; }
}

export function allowedEndpoint(value) {
  if(typeof value !== 'string' || value.length>2048) return false;
  try {
    const u=new URL(value), h=u.hostname;
    const hosts=['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com'];
    return u.protocol==='https:' && !u.username && !u.password && !u.hash &&
      (!u.port || u.port==='443') &&
      (hosts.includes(h) || h.endsWith('.notify.windows.com')) &&
      u.pathname.length>1;
  } catch {return false;}
}
export function parseSubscription(value) {
  if (!value || typeof value.endpoint !== 'string' || value.endpoint.length > 2048) return null;
  let url;
  try { url = new URL(value.endpoint); } catch { return null; }
  if (!allowedEndpoint(value.endpoint)) return null;
  if (!validKey(value.keys?.p256dh, 65) || !validKey(value.keys?.auth, 16)) return null;
  if (value.expirationTime != null && (!Number.isSafeInteger(value.expirationTime) || value.expirationTime <= 0)) return null;
  return {endpoint:url.href, p256dh:value.keys.p256dh, auth:value.keys.auth, expiresAt:value.expirationTime ?? null};
}

export async function registerSubscription(db, uid, value, now = Date.now()) {
  const sub = parseSubscription(value);
  if (!sub) return false;
  const result = await db.prepare(`INSERT INTO push_subscriptions
    (endpoint,user_id,p256dh,auth,created_at,updated_at,expires_at)
    VALUES (?,?,?,?,?,?,?)
    ON CONFLICT(endpoint) DO UPDATE SET p256dh=excluded.p256dh,
    auth=excluded.auth,updated_at=excluded.updated_at,expires_at=excluded.expires_at
    WHERE push_subscriptions.user_id=excluded.user_id`)
    .bind(sub.endpoint,uid,sub.p256dh,sub.auth,now,now,sub.expiresAt).run();
  return result.success && result.meta.changes === 1;
}

export async function removeSubscription(db, uid, endpoint) {
  const result = await db.prepare('DELETE FROM push_subscriptions WHERE endpoint=? AND user_id=?')
    .bind(endpoint,uid).run();
  return result.success;
}
