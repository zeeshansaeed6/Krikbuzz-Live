# Krikbuzz Live

A live cricket match centre: a ball-by-ball scoreboard that reaches every fan within a second, over predictions with a leaderboard, fan chat, and an "Ask the match" assistant that only answers from stored data.

| | |
|---|---|
| **Live site** | https://krikbuzz-live-shkb.onrender.com |
| **Demo video** | [Watch on YouTube](https://youtu.be/_ykp9htRsFc) (4 minutes, with voice and captions) |
| **Demo login (fan)** | `demo.fan@example.com` / `demo@123` |
| **Features** | [Feature status](#feature-status), checked item by item |
| **Run it** | [Run it locally](#run-it-locally): Node 22, four commands |
| **Tests** | [Tests](#tests): 148 server tests, contract tests and a 50-client load test |
| **Known limits** | [Known limits](#known-limits) |
| **Design** | [ARCHITECTURE.md](ARCHITECTURE.md) (diagrams, data model, trade-offs), [WALKTHROUGH.md](WALKTHROUGH.md) (the three walkthrough questions) |

<a href="https://youtu.be/_ykp9htRsFc"><img src="https://img.youtube.com/vi/_ykp9htRsFc/maxresdefault.jpg" alt="Watch the Krikbuzz Live demo video on YouTube" width="640"></a>

![Node 22](https://img.shields.io/badge/Node-22-339933?logo=nodedotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Express 5](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white)
![WebSocket](https://img.shields.io/badge/WebSocket-ws-010101)
![Gemini](https://img.shields.io/badge/LLM-Gemini-8E75B2?logo=googlegemini&logoColor=white)
![Render](https://img.shields.io/badge/Hosted-Render-46E3B7?logo=render&logoColor=black)

| Desktop | Mobile: live | Mobile: predict | Mobile: ask |
|---|---|---|---|
| <img src="docs/images/desktop-live.png" alt="Desktop: scoreboard, chase bar, run progress chart and the predict panel" width="420"> | <img src="docs/images/mobile-live.png" alt="Mobile: scoreboard and the current over" width="160"> | <img src="docs/images/mobile-predict.png" alt="Mobile: three run buckets for the next over, your predictions and the leaderboard" width="160"> | <img src="docs/images/mobile-ask.png" alt="Mobile: an answer from match data and a refusal" width="160"> |

Screenshots of the live site, taken on 2026-12-23 in a fresh browser, before the [seasonal themes](#seasonal-themes) were added.

## Contents

- [Feature status](#feature-status)
- [Seasonal themes](#seasonal-themes)
- [Animations](#animations)
- [Run it locally](#run-it-locally)
- [Environment variables](#environment-variables)
- [API](#api)
- [WebSocket](#websocket)
- [Tests](#tests)
- [Deployment](#deployment)
- [Known limits](#known-limits)
- [AI usage log](#ai-usage-log)
- More: [ARCHITECTURE.md](ARCHITECTURE.md) (diagrams, data model, trade-offs) and [WALKTHROUGH.md](WALKTHROUGH.md) (the three walkthrough questions)

## Feature status

Status is what was checked, not what the code is meant to do. "Untested" means nobody has checked it.

| | Requirement | Status | Note |
|---|---|---|---|
| M1 | Auth and roles | Done | Signup always creates a `fan`. The only admin is created from `ADMIN_EMAIL`/`ADMIN_PASSWORD` on start. Roles are checked on the server (`simulate` is admin only). bcrypt (cost 12), JWT for 7 days, HttpOnly `SameSite=Strict` cookie on the web, Bearer token on mobile. Login and signup are rate limited. Forgot password by email (Resend) was added and tested on the live site by the owner. |
| M2 | Live feed and scoreboard | Done | Every ball is stored with a `seq` that only grows (unique index). The scoreboard maths is one shared file, `server/src/services/score.js`: overs count legal balls only. The demo match bowls a ball every 2.5 s and loops forever. |
| M3 | Realtime | Done | 50-client load test from GitHub Actions, 3 runs of 60 s: 0 missed, 0 duplicates, 0 deliveries over 1 s, slowest 478 ms. From a home connection in India one run had 76 of 1,100 deliveries over 1 s (none missed); see [WALKTHROUGH.md](WALKTHROUGH.md). Reconnect with `since=<seq>` replays every missed ball in order before live ones (tested with 32,000 stored balls). A deploy pauses the match for about 5 s. |
| M4 | Predictions | Done | Buckets `0-5`, `6-10`, `11+`. Locked when the over's first ball is stored. One per fan per over, enforced by a unique index. 10 points for the right bucket, 3 for the next one, scored once. The leaderboard is pushed after each over. |
| M5 | Fan chat | Done | Realtime over the WebSocket. 5 messages per 10 s per user (429). Abuse is blocked with 422: a local word check first, then Gemini as a second opinion (2.5 s timeout); if Gemini fails, the word check decides. |
| M6a | AI commentary per ball | Partial | Every ball gets a line straight away, built from its own data (a template). At the end of each over one Gemini call writes a line for every ball of that over and replaces the template lines, but only while at least one fan is connected and the daily limit allows. Each line is rejected if it holds a number that is not in its ball's data. On live: 10 of 10 overs got AI lines while a fan was connected; with nobody watching, overs keep the template lines. |
| M6b | Ask the match | Done | Gemini only turns the question into a query from a fixed list; code computes the answer from stored balls. Other matches, real players, rules and predictions get a refusal with no numbers. Checked on the live site. |
| M7 | Product quality | Partial | Mobile-first layout with bottom tabs, loading skeletons, empty and error states, a "Reconnecting" banner, a skip link, labelled controls and live regions. Not tested with a real screen reader. |
| G1 | Two instances with Redis | Partial | Built: with `REDIS_URL` every message goes through Redis pub/sub, and a MongoDB lease lets only one instance bowl. Tested on a local machine with two instances and a local Redis. The live site runs one instance without Redis. |
| G2 | AI innings summary | Done | A headline and 3 highlights when an innings ends, every number checked against facts computed from the balls. Written by Gemini only if a fan is connected (own daily cap of 200), otherwise a template. Checked on live: AI while connected, template after disconnecting. |
| Bonus | Wicket push notifications | Done | Web Push with VAPID keys. The owner received a real notification from the live site. |
| Bonus | Offline scorecard (PWA) | Done | Installable PWA. Checked on live: after one visit, reloading with the network cut shows the last score with "You are offline". |
| Bonus | Voice "Ask the match" | Partial | Answers can be read aloud (ElevenLabs), and the server's speech-to-text endpoint was checked on live with recorded audio. The web mic (browser speech recognition) and the mobile mic in Expo Go were not tested with a real voice by me. |
| Extra | Mobile app | Done | `mobile/` is an Expo app (Live, Predict, Chat, Ask). Tested by the owner. |
| Extra | Seasonal themes (web) | Done | Snow in December, New Year on 1 and 2 January; see [Seasonal themes](#seasonal-themes). Checked on the live site in a headless browser: snow on 2026-12-24, New Year with `?date=2027-01-01`, both also with reduced motion on. Not tested on a real phone. |

## Seasonal themes

The web app changes with the date. The mobile app has no seasonal themes.

| When | What you see |
|---|---|
| All of December | Snow falls over the page and a snow pile sits on top of the scoreboard. Move the mouse along the pile and a snowball forms under the cursor. It grows as you push it and falls off when it reaches either end; the pile then builds up again over a few seconds. |
| 1 and 2 January | Confetti rests on top of the scoreboard and more drifts down the page. Moving the mouse through the resting confetti flicks it away; it comes back a few seconds later. On the first view of the day, crackers fire from both bottom corners and a "Happy New Year" greeting with the year appears 1.7 s after the page loads and closes itself at 7.5 s (or with its close button). |
| Rest of the year | The normal site. |

When the crackers and greeting repeat:

- **1 January:** on every page load.
- **2 January:** once per browser. The date is saved in `localStorage`, so they play again only if that storage is cleared. If the browser blocks storage (some private modes), they play on every load.
- A page left open across midnight into 1 January switches theme within 30 seconds and plays them then.

The date comes from the visitor's device, so each fan gets midnight in their own time zone. To preview a theme, add `?date=YYYY-MM-DD` to the address, for example https://krikbuzz-live-shkb.onrender.com/?date=2027-01-01. A date that cannot be read is ignored. How it works: [ARCHITECTURE.md, Seasonal themes](ARCHITECTURE.md#seasonal-themes).

## Animations

The seasonal effects run even when the device asks for reduced motion. Every other animation on the site, such as the rolling score digits, the text effects and the theme switch, is skipped or turned off by that setting.

To see all of them, turn animations on and refresh the page:

- **Windows 11:** Settings > Accessibility > Visual effects > Animation effects
- **Windows 10:** Settings > Ease of Access > Display > Show animations in Windows
- **Mac:** System Settings > Accessibility, then turn off Reduce motion

## Run it locally

Needs Node 22.

```bash
cp .env.example .env          # fill in the values you need
npm run install:all           # server and client dependencies
npm run build                 # builds the client into client/dist
npm start                     # http://localhost:3000
```

- With `MONGODB_URI` empty the server starts a throwaway in-memory MongoDB (refused in production). If you point `.env` at Atlas, use a separate development database, never the production one.
- With `GEMINI_API_KEY` empty every AI feature uses its non-AI fallback, so the app still works.
- Client development: `npm --prefix server run dev` and `npm --prefix client run dev` (Vite proxies `/api` and `/ws` to port 3000).
- Mobile: see [mobile/README.md](mobile/README.md) (set `EXPO_PUBLIC_API_URL` to the server).

## Environment variables

Every variable in [.env.example](.env.example). Only the first group is needed to run.

<details>
<summary>Show all variables</summary>

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | HTTP port |
| `MONGODB_URI` | empty | MongoDB connection string. Empty = in-memory database (local only) |
| `JWT_SECRET` | dev value | Signs login tokens. At least 32 characters in production |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | empty | The one admin account, created or updated on start |
| `GEMINI_API_KEY` | empty | Gemini key. Empty = non-AI fallbacks |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Model for Ask, chat moderation and innings summaries |
| `LLM_DAILY_BUDGET`, `LLM_PER_MIN` | `500`, `12` | Calls per day (from midnight Pacific) and per minute for that model |
| `SUMMARY_LLM_DAILY_BUDGET` | `200` | Summaries' own cap, never more than `LLM_DAILY_BUDGET` minus 300, so Ask and moderation keep at least 300 |
| `GEMINI_COMMENTARY_MODEL` | `gemini-3.1-flash-lite` | Model for over commentary |
| `COMMENTARY_LLM_DAILY_BUDGET`, `COMMENTARY_LLM_PER_MIN` | `500`, `12` | Limits for the commentary model. A 429 on one model never pauses the other |
| `BALL_INTERVAL_MS`, `OVERS_PER_INNINGS` | `2500`, `5` | Speed and length of the demo match |
| `TRUST_CLOUDFLARE_IP` | `true` | Rate limits count by `CF-Connecting-IP`. Set `false` on a host without Cloudflare |
| `APP_URL` | empty | Public address of the site; reset links are built from it, never from the Host header |
| `RESEND_API_KEY`, `MAIL_FROM` | empty | Forgot-password email through Resend, from a sender on a verified domain. Empty = no email |
| `MAIL_DAILY_CAP` | `80` | Emails per UTC day, at most 99 (Resend's free plan allows 100) |
| `BALL_TIMING_LOG` | on in production | One log line per ball: save, broadcast and event-loop timings |
| `REDIS_URL` | empty | Redis pub/sub for several instances. Empty = in-process bus |
| `RUN_SIMULATOR` | `true` | `false` stops an instance from ever bowling |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | empty | Wicket push notifications (`npx web-push generate-vapid-keys`). Empty = alerts button hidden |
| `DNS_SERVERS` | empty | DNS servers for networks that refuse the SRV lookup `mongodb+srv` needs |
| `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`, `ELEVENLABS_MODEL` | key empty | Read answers aloud, and speech to text for the mobile mic |
| `ADMIN_TOTP_SECRET` | empty | Base32 secret: the admin must also give a 6-digit authenticator code |

`NODE_ENV=production` is set by the Dockerfile. The mobile app reads `EXPO_PUBLIC_API_URL`.

</details>

## API

Logged-in calls send `Authorization: Bearer <token>` (mobile) or the HttpOnly `kb_session` cookie set at signup and login (web).

| Call | Returns, and notes |
|---|---|
| `GET /api/health` | `{ "status": "ok" }` |
| `POST /api/auth/signup` `{email,password,name}` | `{ token, user }`. Always a `fan`. Password 8 to 128 characters |
| `POST /api/auth/login` `{email,password}` | `{ token, user }` |
| `GET /api/auth/me`, `POST /api/auth/logout` | The logged-in user; clear the session cookie |
| `POST /api/auth/forgot-password` `{email}` | Always `202` with the same message. 5 per 15 min per client, 3 per hour per email |
| `POST /api/auth/reset-password` `{token,password}` | `{ ok: true }`. Token works once, expires in 15 min. Logs out that account's older logins |
| `GET /api/matches` | `{ matches: [...] }` |
| `GET /api/matches/:id/balls?since=<seq>` | `{ balls: [...] }`: every ball after `seq`, oldest first, streamed from the database |
| `GET /api/matches/:id/scorecard` | The current match run's balls, the derived scorecard and innings summaries |
| `POST /api/matches/:id/predictions` `{innings,over,bucket}` | `bucket` is `0-5`, `6-10` or `11+`. 409 if the over has started or you already predicted it |
| `GET /api/matches/:id/predictions/mine` | The open over and your recent predictions |
| `GET /api/matches/:id/leaderboard` | `{ leaderboard: [...] }` |
| `GET` / `POST /api/matches/:id/chat` `{text}` | Recent messages / post one. 429 over 5 per 10 s, 422 for abuse |
| `POST /api/matches/:id/ask` `{question}` | `{ answer }` from stored data. 10 per minute per client, 200 characters max |
| `POST /api/matches/:id/simulate` | Admin only: bowls one extra ball |
| `GET /api/push/key`, `POST /api/push/subscribe`, `POST /api/push/unsubscribe` | Wicket alerts |
| `POST /api/voice` `{text}`, `POST /api/voice/transcribe` | Spoken answer; speech to text |
| `GET /api/time` | `{ now }`, used by the load test |

## WebSocket

`wss://<host>/ws?matchId=demo&since=<last seq>` (leave out `since` for live only).

| Message | When |
|---|---|
| `{"type":"ball","seq":n,...}` | Every delivery; `seq` only goes up |
| `{"type":"synced","lastSeq":n}` | Replay finished; live balls follow |
| `{"type":"commentary","seq":n,"text":"...","source":"template"\|"ai"}` | Template line right after the ball; AI line at the end of the over |
| `{"type":"leaderboard","leaderboard":[...]}` | After an over is scored |
| `{"type":"chat","message":{...}}` | A new chat message |
| `{"type":"summary","summary":{...}}` | An innings ended |

The server closes sockets with code `1012` when it shuts down; clients come back after a random 250 to 1000 ms with their last `seq`.

## Tests

```bash
npm test                                                          # unit and integration, in-memory MongoDB
REDIS_URL=redis://localhost:6379 npm test                         # also runs the real-Redis test (needs a local Redis)
BASE_URL=https://krikbuzz-live-shkb.onrender.com npm --prefix server run test:contract   # read-only contract tests
BASE_URL=https://krikbuzz-live-shkb.onrender.com npm --prefix server run load -- 50 60    # 50 WebSocket clients, 60 s
```

| Suite | Last result (2026-12-23) |
|---|---|
| Server tests (`npm test`): 148 tests in 21 files under `server/test` | 148 pass, 0 fail, 0 skipped, run locally with `REDIS_URL` set to a local Redis. Without `REDIS_URL`, the real-Redis test in `scale.test.js` is skipped (147 pass, 1 skipped) |
| Contract tests on the live site | 11 pass, 5 skipped (the ones that write data run only with `CONTRACT_WRITES=true`, against a throwaway database) |
| Load test from GitHub Actions, 3 x 60 s | 0 missed, 0 duplicates, 0 over 1 s; median about 280 ms, slowest 478 ms |

No test calls the real Gemini or Resend APIs or sends email.

## Deployment

- One Docker image (`Dockerfile`) serves the API, the WebSocket at `/ws` and the built client, so there is one link.
- Hosted on Render (Starter plan, see `render.yaml`) behind Cloudflare, with MongoDB Atlas. Render deploys every commit on `main`; commits with `[skip render]` in the message do not deploy.
- Secrets are set in the Render dashboard, never in the repo. `render.yaml` lists every key.
- Render and Atlas (Mumbai) are in different regions, which adds about 240 ms to each ball save.
- A deploy runs the old and new server side by side; a lease in MongoDB lets only one bowl, which pauses the match for about 5 s.

## Known limits

- **One instance live.** The live site runs one server without Redis. Two instances with Redis were tested only on a local machine.
- **Deploy pause.** A deploy pauses the match for about 5 s while the new server takes the match clock.
- **Database distance.** Render and Atlas (Mumbai) are in different regions, which adds about 240 ms to each ball save.
- **Scale.** Not load tested beyond 50 clients. [ARCHITECTURE.md](ARCHITECTURE.md#what-breaks-first-at-100000-fans) lists what breaks first at 100,000 fans.
- **AI only when watched.** AI commentary and AI summaries are written only while a fan is connected and the daily limit allows; otherwise balls and innings keep their template text.
- **Ask** covers the current run of the demo match only.
- **Rate limits** are kept in memory per instance, so with N instances a user gets N times the limit.
- **Accessibility and voice.** Not tested with a real screen reader. The web mic and the mobile mic were not tested with a real voice.
- **Snowball by touch.** The snowball is made by moving a mouse along the pile and may not work by touch on phones.
- **Theme preview.** Anyone can preview a seasonal theme with `?date=`. It only changes what that browser shows; nothing is sent to the server.

## AI usage log

**My part**

- I created the GitHub repository and handled my GitHub account.
- I required separate branches, pull requests, and commits under my name only.
- I decided the features and additional ideas, and gave Claude Code the prompts to build them.
- Using ElevenLabs for voice was my idea, and I set up its API key.
- I set up the API keys and secrets.
- I reviewed the code and tested features on the live site.
- I tested the mobile app myself, and it works.

**AI's part**

| Tool | What it did |
|---|---|
| Claude Code (Anthropic) | Wrote the code from my prompts, designed the UI, structured the backend and did the deep testing (unit, integration, contract and load tests, live checks). |
| Claude (chat) | Explained the problem statement, drafted the project rules and prompts, reviewed reports and code, tested the live site, and helped with DNS records. |
| Gemini (inside the product) | `gemini-3.1-flash-lite` writes over commentary. `gemini-3.5-flash-lite` turns Ask questions into a fixed query, gives a second opinion on chat moderation, and writes innings summaries. Its output is never trusted: commentary and summaries are rejected if they contain a number that is not in the data, Ask answers are computed by code, and every feature has a non-AI fallback. |
| ElevenLabs (inside the product) | Reads answers aloud and turns recorded speech into text. Optional; the app works without it. |

AI also helped me understand the project.
