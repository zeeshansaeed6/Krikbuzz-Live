import { randomUUID } from 'node:crypto';

// A bus carries messages between server instances so every fan gets every message,
// whichever instance their socket is on. The hub only ever talks to this small interface:
//   publish({ matchId, message })   and   subscribe(handler)

// Single instance: delivers straight back to this process.
export function createMemoryBus() {
  const handlers = new Set();
  return {
    publish: (payload) => handlers.forEach((h) => h(payload)),
    subscribe: (h) => handlers.add(h),
    close() {},
  };
}

// Two or more "instances" in one process, for tests: a publish on any reaches all.
export function createLinkedBuses(n = 2) {
  const all = Array.from({ length: n }, () => ({ handlers: new Set() }));
  return all.map((self) => ({
    publish: (payload) => all.forEach((b) => b.handlers.forEach((h) => h(payload))),
    subscribe: (h) => self.handlers.add(h),
    close() {},
  }));
}

// Several instances: Redis pub/sub. Every instance, the publisher included, receives each message
// from Redis and delivers it to its own sockets, so there is exactly one delivery path.
export async function createRedisBus(url, channel = 'krikbuzz:events') {
  const { default: Redis } = await import('ioredis');
  const pub = new Redis(url, { maxRetriesPerRequest: 2 });
  const sub = new Redis(url);
  const handlers = new Set();
  const id = randomUUID().slice(0, 8);
  for (const c of [pub, sub]) c.on('error', (e) => console.error(`[redis ${id}]`, e.message));
  await sub.subscribe(channel);
  sub.on('message', (_ch, text) => {
    let payload;
    try { payload = JSON.parse(text); } catch { return; }
    handlers.forEach((h) => h(payload));
  });
  return {
    publish: (payload) => pub.publish(channel, JSON.stringify(payload)).catch((e) => console.error('redis publish failed:', e.message)),
    subscribe: (h) => handlers.add(h),
    close: () => { pub.disconnect(); sub.disconnect(); },
  };
}

export const createBus = (redisUrl) => (redisUrl ? createRedisBus(redisUrl) : createMemoryBus());
