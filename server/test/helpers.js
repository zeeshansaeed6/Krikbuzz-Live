import http from 'node:http';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import WebSocket from 'ws';
import { createApp } from '../src/app.js';
import { createHub } from '../src/services/hub.js';
import { createSimulator, mulberry32 } from '../src/services/simulator.js';
import { wireBallEvents } from '../src/services/wiring.js';

// Starts a throwaway DB, the simulator (timer off, tests call bowl() themselves),
// the hub and the app on a random port. Returns helpers for tests.
export async function startTestServer({ hubOptions, llm, chatLimit, askLimit, authLimit = { max: 10_000, windowMs: 60_000 }, commentaryLlm, summaryLlm, push, mailer, appUrl, resetLimits } = {}) {
  const mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri());
  const simulator = createSimulator({ rng: mulberry32(7), oversPerInnings: 5 });
  const hub = createHub(hubOptions);
  const wiring = wireBallEvents({ simulator, hub, llm, commentaryLlm, summaryLlm, push });
  const server = http.createServer(createApp({ simulator, hub, llm, chatLimit, askLimit, authLimit, push, mailer, appUrl, resetLimits }));
  hub.attach(server);
  await new Promise((r) => server.listen(0, r));
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}`;

  const call = async (method, path, body, token) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, body: await res.json().catch(() => null) };
  };

  // Open a WebSocket and collect messages. `until(n)` resolves once n messages of type "ball" arrived.
  const openSocket = (query) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?${query}`);
    const messages = [];
    const waiters = [];
    ws.on('message', (d) => {
      messages.push(JSON.parse(d));
      waiters.forEach((w) => w());
    });
    const waitFor = (predicate, ms = 3000) =>
      new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('timed out waiting; got ' + JSON.stringify(messages.map((m) => m.type + (m.seq ?? ''))))), ms);
        const check = () => predicate(messages) && (clearTimeout(timer), resolve(messages));
        waiters.push(check);
        check();
      });
    const opened = new Promise((r) => ws.on('open', r));
    return { ws, messages, waitFor, opened, balls: () => messages.filter((m) => m.type === 'ball') };
  };

  const stop = async () => {
    hub.close();
    server.close();
    await mongoose.disconnect();
    await mem.stop();
  };
  return { base, call, stop, simulator, hub, openSocket, idle: wiring.idle };
}
