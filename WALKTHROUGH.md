# Walkthrough

Answers to the three walkthrough questions, then the other decisions worth explaining. Diagrams are in [ARCHITECTURE.md](ARCHITECTURE.md).

## Contents

1. [How does a reconnecting fan get the balls they missed?](#1-how-does-a-reconnecting-fan-get-the-balls-they-missed)
2. [How is the AI stopped from inventing stats?](#2-how-is-the-ai-stopped-from-inventing-stats)
3. [What breaks first at 100,000 fans?](#3-what-breaks-first-at-100000-fans)
4. [Password reset](#password-reset)
5. [Deploys and the match clock](#deploys-and-the-match-clock)
6. [Load test on the live site](#load-test-on-the-live-site)
7. [Seasonal themes](#seasonal-themes)
8. [Other decisions](#other-decisions)

## 1. How does a reconnecting fan get the balls they missed?

**Short version.** The client reconnects with the `seq` of the last ball it has. The server joins it to the live room first and holds new balls in a buffer, then streams every stored ball after that `seq` from MongoDB, then sends the buffered balls it has not sent yet, then says `synced`. Every ball arrives once, in order, before live ones, however far back the fan is.

**Detail**

- The client keeps the last `seq` and connects to `/ws?matchId=demo&since=<seq>` (`client/src/hooks/useMatch.js`, `mobile/src/useMatch.js`).
- The server (`server/src/services/hub.js`):
  1. **Joins the room first.** New live balls for this socket go into a buffer instead of being sent.
  2. **Replays from a database cursor** (`ballStream` in `services/matchService.js`), in `seq` order. Every 200 balls it waits until the socket has taken what it was given, so a slow phone never makes the server hold the history in memory.
  3. **Flushes and goes live.** It sends the buffered balls it has not sent, skipping any `seq` already sent, then sends `{"type":"synced"}`. Nothing awaits between the flush and going live. If more than 2,000 live balls piled up, or the buffer has a gap, it reads the database again from the last ball sent and repeats.
- **Why this order:** a ball is saved before it is broadcast. Joining before the read means a ball saved during the read is in the read, the buffer, or both, and the `seq` check drops the copy.
- **Gaps on a live connection:** if a live ball skips a `seq` (for example, it was bowled on another instance), the hub sends the missing balls from the database first. The web client also checks the sequence and reloads the scorecard if it ever sees a gap.
- **Reconnect timing:** 1 s, backing off to 8 s. When a server shuts down it closes sockets with code `1012`, and clients come back after a random 250 to 1000 ms.
- **Dead connections** are found with a ping every 25 s. A client more than 1 MB behind on reading is dropped and catches up by reconnecting.
- **Tests:** `server/test/realtime.test.js` (a ball saved during the read, a ball present in both), `server/test/replay-history.test.js` (32,000 stored balls replayed over one connection while live balls arrive, a paused client, a client leaving mid-replay), `server/test/deploy-overlap.test.js` (a fan whose instance missed balls).

## 2. How is the AI stopped from inventing stats?

**Short version.** The AI is never the source of a number. Commentary and summaries get only facts taken from stored balls, and any line with a number that is not in those facts is thrown away for a template. For Ask, the LLM only picks a query from a fixed list; plain code computes the answer from the database. Anything the data cannot answer gets a refusal with no numbers.

**Commentary** (`server/src/services/commentary.js`, `services/wiring.js`)
- Every ball gets a template line built from its own fields, sent right after the ball. The feed never waits for the LLM.
- At the end of each over, if at least one fan is connected, one call to `gemini-3.1-flash-lite` gets that over's balls as JSON and must reply with a JSON array, one line per ball. One call per over is about 240 calls per hour of watched play; one per ball would be 1,440, more than the free quota.
- Each line is checked against its own ball: every number in it, as digits or as words like "four" or "century", must be one of the numbers in that ball's data. A line that fails, or is longer than 200 characters, is dropped and that ball keeps its template line. Bad JSON, the wrong number of lines, a timeout (8 s) or a 429 leave the whole over on template lines.
- Commentary has its own model and its own limits (500 calls a day, 12 a minute, `server/src/llm/budget.js`), so a 429 on it never stops Ask.

**Innings summaries** (`server/src/services/summary.js`)
- Facts (total, top batter, best bowler, fours, sixes, costliest over) are computed from the stored balls. The reply must be a headline and exactly 3 highlights, and every number must be in the facts; otherwise the template is used.
- Written by the LLM only if a fan is connected when the innings ends. A 503 from Gemini is retried once. Summaries have their own cap of 200 calls a day inside the Ask model's 500, so Ask and moderation always keep at least 300.

**Ask the match** (`server/src/services/ask.js`)
- The LLM never answers. It turns the question into `{type, params}` from a fixed list (score, top scorer, run rate, boundaries, extras, one player, one over, and so on).
- The plan is validated: unknown types, bad innings, unknown players and out-of-range overs are rejected, and extra fields are dropped.
- Code reads the balls, computes the numbers with the same scoring functions as the scoreboard, and fills a sentence template.
- Predictions, other matches and seasons, real players' careers, cricket rules and history get one fixed refusal with no numbers. There is no general-knowledge mode.
- The question is untrusted text, placed only inside delimiters in the prompt and never copied into the answer. If the LLM is down, a keyword parser maps common questions and refuses the rest.
- **Tests:** `server/test/ai.test.js` checks answers against direct calculations, invented numbers being rejected, prompt injection, and the refusals with the LLM working, returning a bad plan, and down.

**Moderation** (`server/src/services/moderation.js`) runs a local blocked-word check first, then Gemini as a second opinion with a 2.5 s timeout. If Gemini fails, the word check decides; text is never accepted unchecked.

## 3. What breaks first at 100,000 fans?

**Short version.** The single Node process holding every WebSocket: each ball is about 40,000 socket writes a second. Next come reconnect storms after a deploy, then the per-request token check and per-over database work, then in-memory rate limits and LLM quota. Redis fan-out across instances is already built. None of this was load tested beyond 50 clients.

| # | What breaks | First fix |
|---|---|---|
| 1 | One process holds every socket (`server/src/services/hub.js`) | More instances; Redis fan-out already works (`services/bus.js`, `test/scale.test.js`) |
| 2 | Reconnect storms hit MongoDB with replays and `/scorecard` loads | Cache the scorecard, keep recent balls in Redis, jitter every reconnect |
| 3 | Every logged-in request reads `tokenVersion` (`middleware/auth.js`): about 20,000 reads a second at the start of each over, calculated | Cache it in Redis with invalidation on reset |
| 4 | Prediction scoring and leaderboard queries per over | Leaderboard in a Redis sorted set |
| 5 | Rate limits are per instance (`services/rateLimit.js`) | Counters in Redis |
| 6 | LLM daily and per-minute caps; past them, fallbacks | Paid quota, per-user budgets, cached Ask answers |
| 7 | Full JSON ball message to every fan | Smaller messages, WebSocket compression |

Reasoning and numbers for each: [ARCHITECTURE.md, What breaks first](ARCHITECTURE.md#what-breaks-first-at-100000-fans).

## Password reset

**Short version.** The same answer for every email, a random one-use token stored only as a hash, valid 15 minutes, and a reset that logs out every older login of that account and nobody else.

1. `POST /api/auth/forgot-password` answers `202` with the same message before it looks anything up. The lookup and the email happen afterwards, so neither the answer nor its timing shows whether an account exists. 5 requests per 15 minutes per client, 3 per hour per email.
2. For a real fan account the server makes 32 random bytes as the token and stores only its SHA-256, expiring in 15 minutes. A newer request replaces the older token. Admin accounts get no email: their password comes from the server's environment.
3. The email (Resend) links to `APP_URL/reset-password#token=...`, built from `APP_URL`, never the Host header. The token sits after `#`, which browsers never send to a server, so it cannot reach request logs. The page removes it from the address bar. Tokens and links are never logged.
4. At most 80 emails per UTC day, counted in MongoDB, below Resend's free 100.
5. `POST /api/auth/reset-password` checks signup's password rules, then one atomic update matches only an unexpired token hash, sets the password, removes the token (so it works once) and raises `tokenVersion`.
6. Login tokens carry `tokenVersion`, and every logged-in request compares it with the database (`server/src/middleware/auth.js`). Tokens from before this field existed count as version 0, so nobody was logged out when it shipped. The cost is one database read per logged-in request; see question 3.

Code: `server/src/routes/auth.js`, `services/mailer.js`, `client/src/components/ResetPassword.jsx`. Tests: `server/test/password-reset.test.js` (no real email is sent).

## Deploys and the match clock

**Short version.** A deploy pauses the match for about 5 s, and no ball is skipped or repeated.

- Render starts the new server before it stops the old one. Only the holder of a lease document in MongoDB bowls (`server/src/services/clock.js`), renewing it every 2 s.
- The new server takes the lease, waits 3 s (longer than the old server's 2 s check), then bowls at once. That wait is the pause: 4.95 s between two stored balls in one live deploy.
- While both run, the old server forwards stored balls to the fans still connected to it.
- On SIGTERM the old server hands the lease back, refuses new sockets and closes open ones with `1012`; fans reconnect to the new server and replay what they missed.
- Measured from a fan's side in one live deploy: 5.4 s gap at the handover, 4.1 s at the shutdown (including a 943 ms reconnect), no skipped or repeated balls in 359. Before this, a server stopped while holding the lease left nobody bowling for 13.8 s.
- A holder that stops renewing for 10 s loses the lease. The unique `(matchId, seq)` index is the last guard against two balls with one `seq`.

## Load test on the live site

`server/scripts/load-test.js` connects 50 clients for 60 s, checks every ball reaches every client once and in order, and times each delivery from when the ball was stored. 10 clients drop and reconnect on purpose.

| Where it ran | Missed | Duplicates | Over 1 s | Slowest |
|---|---|---|---|---|
| GitHub Actions runner in Texas, 3 runs | 0 | 0 | 0 | 478 ms |
| A home connection in India, 1 run | 0 | 0 | 76 of 1,100 | 4.4 s |

The server's own timings for the slow home deliveries showed the balls saved and sent on time, so the delay was probably on the home network or its path to the site. That is not proven, and the cloud test ran from Texas, not India. About 240 ms of every delivery is the database save, because Render and Atlas are in different regions.

## Seasonal themes

**Short version.** The web app shows snow all December and a New Year theme on 1 and 2 January, chosen from the visitor's own date in the browser. The server did not change. Details: [ARCHITECTURE.md, Seasonal themes](ARCHITECTURE.md#seasonal-themes).

**How to demo it** on any day, with a mouse, on a desktop browser. `?date=` changes only the theme, not the match.

1. **Snow:** open https://krikbuzz-live-shkb.onrender.com/?date=2026-12-24. Flakes fall and a pile sits on top of the scoreboard. Drag the mouse along the pile: a snowball forms under the cursor and grows as you push it. Push it to either end and it falls; the pile builds up again over a few seconds.
2. **New Year:** open `?date=2027-01-01`. Crackers fire from both bottom corners, the "Happy New Year 2027" greeting appears and closes itself after a few seconds, and confetti rests on the scoreboard. Move the mouse through the confetti to flick it away. Reload: on 1 January it all plays again.
3. **Once a day:** open `?date=2027-01-02`, then reload. The crackers and greeting play only the first time in that browser; the confetti stays.
4. **Rest of the year:** open `?date=2027-03-01` for the normal site.
5. **Reduced motion:** turn on reduced motion on the device and reload. The seasonal effects still run; the site's other animations stop. The settings are listed in the [README](README.md#animations).

On a phone the scoreboard, and so the pile and the confetti on it, shows on the Live tab; the snowball may not work by touch.

## Other decisions

- **Why `loop` is stored.** The demo match repeats, so `(innings, over)` repeats. Predictions and summaries always carry the loop number, so an old prediction is never scored against a new run of the match.
- **Prediction race.** A ball can be stored between "is this over open?" and "save the prediction". The prediction is saved first, the over is checked again, and the prediction is removed if the over has started. A unique index stops a second prediction for the same over.
- **Scoring once.** A prediction is only updated while `scored` is false, so running the scorer twice, or after a restart, cannot double-award points. Overs that were never bowled (a chase that ended early) score 0.
- **Shortcuts.** Rate limits are in memory per instance; Ask covers the current run of the match only; AI commentary and summaries count only the fans on the instance that bowls, so during a deploy fans still on the old instance do not count.
