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
