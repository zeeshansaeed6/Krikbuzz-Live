import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';

// Starts a throwaway DB and the app on a random port. Returns helpers for tests.
export async function startTestServer() {
  const mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri());
  const server = createApp().listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, path, body, token) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, body: await res.json().catch(() => null) };
  };
  const stop = async () => {
    server.close();
    await mongoose.disconnect();
    await mem.stop();
  };
  return { base, call, stop };
}
