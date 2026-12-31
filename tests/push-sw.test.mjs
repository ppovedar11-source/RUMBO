import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
const source = await readFile(new URL('../docs/sw.js', import.meta.url), 'utf8');
function harness() {
  const handlers = {}, notifications = [], opened = [];
  const self = {
    location: { origin: 'https://example.test' },
    registration: { scope: 'https://example.test/', showNotification: async (...args) => notifications.push(args) },
    clients: { matchAll: async () => [], openWindow: async url => opened.push(url) },
    addEventListener: (name, fn) => { handlers[name] = fn; }
  };
  runInNewContext(source, { self, URL });
  async function fire(name, event) {
    let promise;
    handlers[name]({ ...event, waitUntil: p => { promise = p; } });
    await promise;
  }
  return { fire, notifications, opened };
}
test('rejects external destinations and keeps safe tag', async () => {
  const h = harness();
  await h.fire('push', { data: { json: () => ({ url: 'https://evil.test/', id: 'abc' }) } });
  assert.equal(h.notifications[0][1].data.url, 'https://example.test/#hoy');
  assert.equal(h.notifications[0][1].tag, 'rumbo-abc');
});
test('malformed payload falls back to generic notification', async () => {
  const h = harness();
  await h.fire('push', { data: { json: () => { throw Error('bad'); } } });
  assert.equal(h.notifications[0][0], 'Rumbo');
});
test('same-origin deep link opens on click', async () => {
  const h = harness();
  await h.fire('push', { data: { json: () => ({ url: '/#habitos' }) } });
  const options = h.notifications[0][1];
  assert.equal(options.data.url, 'https://example.test/#habitos');
  await h.fire('notificationclick', { notification: { data: options.data, close() {} } });
  assert.deepEqual(h.opened, ['https://example.test/#habitos']);
});
test('invalid identifiers do not become tags', async () => {
  const h = harness();
  await h.fire('push', { data: { json: () => ({ id: 'bad tag!' }) } });
  assert.equal(h.notifications[0][1].tag, undefined);
});
