# Krikbuzz Live

A live cricket match centre. A demo match (`demo`) is always being played: one ball about every 2.5 seconds, looping forever. Fans see a scoreboard that is correct to the ball, a ball-by-ball feed with one line of commentary per delivery, over predictions with a leaderboard, live chat, and an "Ask the match" assistant.

Stack: React + Vite + Tailwind (client), Node + Express + `ws` + MongoDB/Mongoose (server), Gemini for the AI parts. In production one Node process serves the API, the WebSocket at `/ws` and the built client, so there is one link.

## Run it

```bash
cp .env.example .env          # edit the values
npm run install:all
npm run build                 # builds the client into client/dist
npm start                     # http://localhost:3000
```

With `MONGODB_URI` empty, the server starts a throwaway in-memory MongoDB (local development only; it is refused in production). If you point a local `.env` at Atlas, use a separate development database (for example `/krikbuzz-dev` in the URI), never the production one. With `GEMINI_API_KEY` empty, every AI feature uses its non-AI fallback, so the app still works.

For client development run `npm --prefix server run dev` and `npm --prefix client run dev` (Vite proxies `/api` and `/ws`).

### Environment variables

| Name | Purpose |
|---|---|
| `PORT` | HTTP port, default 3000 |
| `MONGODB_URI` | MongoDB connection string (required in production) |
| `JWT_SECRET` | Signs login tokens (required in production) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | The one admin account, created or updated on start |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Gemini key, and the model for Ask, chat moderation and innings summaries (default `gemini-3.5-flash-lite`) |
| `GEMINI_COMMENTARY_MODEL` | Model for commentary (default `gemini-3.1-flash-lite`). Every ball goes out with a template line at once. At the end of each over, if at least one fan is connected, one LLM call writes AI lines for the whole over and replaces the template lines. A line with any number that is not in its ball's data is dropped, and that ball keeps its template line |
| `LLM_DAILY_BUDGET`, `LLM_PER_MIN` | Most calls per day (counted from midnight Pacific time) and per minute for the Ask model (defaults 500 and 12) |
| `SUMMARY_LLM_DAILY_BUDGET` | Innings summaries share the Ask model but have their own daily cap (default 200), never more than `LLM_DAILY_BUDGET` minus 300, so Ask and moderation always keep at least 300 calls. A summary is written by the LLM only if a fan is connected when the innings ends; a 503 from Gemini is retried once; otherwise the template is used |
| `COMMENTARY_LLM_DAILY_BUDGET`, `COMMENTARY_LLM_PER_MIN` | The same for the commentary model (defaults 500 and 12). 500 calls is 500 overs, about 2 hours of watched play a day. Each model has its own limits, so when one is used up, or pauses for 30 minutes after a 429 from Google, the other keeps working. Without the LLM, commentary keeps its template lines and Ask uses its keyword parser |
| `BALL_INTERVAL_MS`, `OVERS_PER_INNINGS` | Speed and length of the demo match |
| `ADMIN_TOTP_SECRET` | Optional base32 secret: the admin must then also give a 6-digit authenticator code |
| `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`, `ELEVENLABS_MODEL` | Optional: answers read aloud, and speech input in the mobile app if the key has Speech to Text |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Optional: wicket push notifications (see below) |
| `REDIS_URL`, `RUN_SIMULATOR` | Optional: several instances (see below). `RUN_SIMULATOR=false` keeps an instance from ever bowling |
| `TRUST_CLOUDFLARE_IP` | Rate limits count by `CF-Connecting-IP` (default `true`, for Render behind Cloudflare). Set `false` on a host without Cloudflare |
| `BALL_TIMING_LOG` | One log line per ball with the save, broadcast and event-loop timings. On by default in production |
| `DNS_SERVERS` | Optional comma-separated DNS servers, for networks that refuse the SRV lookup `mongodb+srv` needs |
| `APP_URL`, `RESEND_API_KEY`, `MAIL_FROM`, `MAIL_DAILY_CAP` | Forgot password. Reset emails go through Resend from `MAIL_FROM` (a sender on a domain verified in Resend). Links are built from `APP_URL`, never from the request's Host header. `MAIL_DAILY_CAP` (default 80, at most 99) keeps sending below Resend's free 100 a day. Without the key, sender or URL no email is sent |

## Tests

```bash
npm test                                   # unit and integration tests (in-memory MongoDB)
BASE_URL=https://your-app npm --prefix server run test:contract   # read-only contract tests against any running server; CONTRACT_WRITES=true adds the ones that create accounts, predictions and chat (throwaway database only)
BASE_URL=https://your-app npm --prefix server run load -- 50 40   # 50 WebSocket clients for 40 seconds
```

The load script checks that every client receives every ball with no gap and no duplicate, that delivery takes under one second (measured with a clock offset worked out from `/api/time`), and that 10 clients which drop and reconnect with their last `seq` catch up fully.

## API

Logged-in calls send `Authorization: Bearer <token>` (the mobile app) or the HttpOnly `kb_session` cookie that signup and login set (the web app).

| Call | Notes |
|---|---|
| `GET /api/health` | `{ "status": "ok" }` |
| `POST /api/auth/signup` `{email,password,name}` | Always creates a `fan`. Returns `{token,user}` |
| `POST /api/auth/login` `{email,password}` | Returns `{token,user}` |
| `GET /api/auth/me` | The logged-in user, or 401 |
| `POST /api/auth/logout` | Clears the session cookie |
| `POST /api/auth/forgot-password` `{email}` | Always `202` with the same message, whether or not the account exists; the email is sent in the background. 429 over 5 requests per 15 minutes per client or 3 per hour per email |
| `POST /api/auth/reset-password` `{token,password}` | Sets a new password (same rules as signup). The token works once, expires after 15 minutes, and only its SHA-256 is stored. Every login token issued before the reset stops working; other accounts stay logged in. 400 for a wrong, used or expired token |
| `GET /api/matches` | List of matches |
| `GET /api/matches/:id/balls?since=<seq>` | Every ball after `seq`, oldest first, in one response (no paging). Streamed from a database cursor, so `since=0` on a long history is large (about 12 MB for 31,000 balls). Clients should pass their last `seq`; ours never ask for the whole history |
| `GET /api/matches/:id/scorecard` | Snapshot: the current match run's balls plus derived scorecard |
| `POST /api/matches/:id/predictions` `{innings,over,bucket}` | `bucket` is `0-5`, `6-10` or `11+`. 409 if the over has started or you already predicted it |
| `GET /api/matches/:id/predictions/mine` | The open over and your recent predictions |
| `GET /api/matches/:id/leaderboard` | Points per fan |
| `GET/POST /api/matches/:id/chat` | 429 over 5 messages per 10 s, 422 for abuse |
| `POST /api/matches/:id/ask` `{question}` | `{answer}`, computed from the stored balls only. No login needed. 429 over 10 questions per minute for each client (the account when signed in, else the visitor's address), questions over 200 characters get 400 |
| `POST /api/matches/:id/simulate` | Admin only: bowls one extra ball |
| `GET /api/push/key`, `POST /api/push/subscribe`, `POST /api/push/unsubscribe` | Wicket push notifications; 503 when VAPID keys are not set |
| `POST /api/voice` `{text}` | Spoken audio for an answer (ElevenLabs); 503 when not set up |
| `POST /api/voice/transcribe` (audio body) | Speech to text for the mobile mic; 503 when the key lacks Speech to Text |
| `GET /api/time` | `{now}`: lets the load test work out its clock offset |

### WebSocket

`ws://<host>/ws?matchId=demo&since=<last seq>`

- `{"type":"ball","seq":n,...}`: every delivery; `seq` only goes up.
- `{"type":"commentary","seq":n,"text":"...","source":"template"|"ai"}`: the commentary line for a ball. The template line follows the ball at once; the AI line replaces it when the over ends.
- `{"type":"leaderboard","leaderboard":[...]}`: pushed after an over is scored.
- `{"type":"chat","message":{...}}`: a new chat message.
- `{"type":"summary","summary":{...}}`: the summary of an innings that just ended.
- `{"type":"synced","lastSeq":n}`: replay finished, live balls follow. A connection with `since=<seq>` receives every ball after that `seq`, in order, however far back it is: the server streams from the database and waits for slow clients, and live balls that arrive meanwhile are sent after the replay. (32,000 balls take about 2 s locally.) The server no longer sends `resync`; clients still handle it.

## How it is built

- **Balls** are stored with a `seq` that only grows, across loops and restarts (unique index on `matchId, seq`). The simulator rebuilds its state from stored balls on start, so a restart carries on where it stopped.
- **Scoring maths** lives in one pure file, `server/src/services/score.js`. Overs count legal balls only (wides and no-balls do not). The browser imports the same file, so the server and every client agree.
- **Predictions** lock when the first ball of the over is stored. One per fan per over is enforced by a unique index that includes an internal `loop` number (the demo match repeats). Each over is scored once.
- **AI** is described in [WALKTHROUGH.md](WALKTHROUGH.md).

## Offline scorecard and wicket alerts

The client is an installable PWA. A service worker keeps the last scorecard so the page opens and shows it with no network (live data is never cached). For wicket push notifications run `npx web-push generate-vapid-keys` and set `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` (`mailto:you@example.com`). Without them the "Wicket alerts" button is hidden. A notification is skipped while the app is open and visible.

## Voice

The web Ask tab has a mic button (browser speech recognition, shown only where supported). The mobile app records audio and sends it to `/api/voice/transcribe`. Both can read answers aloud through `/api/voice`. These need `ELEVENLABS_API_KEY`; without it the voice buttons report that voice is not set up.

## Running two instances (Redis)

Set `REDIS_URL` on every instance. `RUN_SIMULATOR=false` is optional: the lease below already lets only one instance bowl. Every outgoing message (balls, commentary, chat, leaderboard) is published to Redis and each instance delivers it to its own sockets, so a fan gets everything whichever instance they are connected to, and reconnect replay works against either instance. Only one instance bowls at a time: it holds a lease document in MongoDB and renews it every 2 seconds. A starting instance takes the lease, so during a deploy (old and new instance running side by side) the old one stops bowling within about 2 seconds, then reads new balls from the database every half second and sends them to the fans still connected to it until it shuts down. On SIGTERM an instance hands the lease over at once (another instance bowls within about 2 seconds), refuses new sockets and closes open ones with code 1012; the web and mobile clients reconnect after a random 250 to 1000 ms with their last seq, so they land on another instance and miss nothing. If the holder dies without a SIGTERM and stops renewing for 10 seconds, another instance takes over. If a fan's feed ever skips a seq, the hub sends the missing balls from the database before the next live one. As a last guard, the unique `(matchId, seq)` index refuses a second ball with the same seq and that instance reloads its state and tries again. Without `REDIS_URL` an in-process bus is used.

## Deploy

One Docker image runs everything. It needs a host that supports WebSockets and a MongoDB database (MongoDB Atlas free tier works). `render.yaml` is included for Render.

On Render: New, Blueprint, pick this repo. `render.yaml` uses the Starter plan, which stays running, and asks for each secret on first deploy. Required: `MONGODB_URI`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `GEMINI_API_KEY`. `JWT_SECRET` is generated. Optional: `ELEVENLABS_API_KEY` (spoken answers, and speech input if the key has Speech to Text), `VAPID_*` (wicket push, make keys with `npx web-push generate-vapid-keys`), `ADMIN_TOTP_SECRET`, and for forgot password `APP_URL`, `RESEND_API_KEY` and `MAIL_FROM` (a sender on a domain verified in Resend). On the free plan the service sleeps after 15 minutes without traffic; if you switch `plan` to `free`, point an uptime monitor at `/api/health` every 5 minutes. Balls continue from the last stored `seq` after any restart. Rate limits count by the visitor's address from `CF-Connecting-IP`, which Cloudflare (in front of Render) sets and overwrites. On a host without Cloudflare set `TRUST_CLOUDFLARE_IP=false`.

## Mobile app

The `mobile/` folder is an Expo app (Home, Live with scorecard and chat, Predict and Ask) for the same match. See [mobile/README.md](mobile/README.md) to run it in Expo Go.
