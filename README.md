# Krikbuzz Live

A live cricket match centre: real-time scoreboard, ball-by-ball feed, over predictions, fan chat and an "Ask the match" assistant.

Stack: React + Vite + Tailwind (client), Node + Express + ws + MongoDB (server), Gemini for AI.

## Run locally

```bash
cp .env.example .env        # then edit values
npm run install:all
npm run build               # builds the client
npm start                   # http://localhost:3000
```

`GET /api/health` returns `{ "status": "ok" }`.

More docs arrive with each feature.

## Realtime

Connect to `ws://<host>/ws?matchId=demo&since=<last seq>`.

- Every ball arrives as `{"type":"ball","seq":n,...}`; `seq` only goes up.
- With `since`, the server first sends every stored ball after that seq (in order), then a `{"type":"synced"}` message, then live balls. A ball is never sent twice and none is skipped.
- Without `since` you only get live balls.
- A `{"type":"resync"}` message means you were too far behind: reload `GET /api/matches/demo/scorecard`.

## Deploy

One Docker image runs everything (API, `/ws` and the built client), so there is a single live link. It needs a host that supports WebSockets and a MongoDB database (MongoDB Atlas free tier works).

Set these environment variables on the host: `MONGODB_URI`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `GEMINI_API_KEY`. `render.yaml` is included for Render.

Free hosts put idle services to sleep. Point an uptime monitor at `/api/health` every 5 minutes so the demo match keeps running; balls continue from the last stored `seq` after any restart.
