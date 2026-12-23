# Walkthrough

Answers to the three questions, plus the other decisions worth explaining.

## 1. How does a reconnecting fan get the balls they missed?

The client remembers the `seq` of the last ball it saw and connects to `/ws?matchId=demo&since=<seq>`. The server does three things, in this order:

1. **Join the room first.** From this moment every new live ball is put in a buffer for this socket instead of being sent.
2. **Replay.** Read every stored ball with `seq > since` from MongoDB and send them in order.
3. **Flush and go live.** Send the buffered balls, skipping any `seq` already sent, then switch the socket to live. There is no `await` between the flush and the switch, so no ball can slip between them.

Why this order: a ball is saved to the database before it is broadcast. If the socket joined the room *after* the database read, a ball saved in between would be in neither. Joining first means a ball is either in the read, in the buffer, or both, and the `seq` check removes the duplicate. `test/realtime.test.js` forces both cases (a ball saved after the read, a ball present in both).

There is no limit on how far back `since` can go. The replay reads from a database cursor and waits for the socket to take what it was given every 200 balls, so one connection gets every missed ball in order without the server holding the history in memory (`test/replay-history.test.js` replays 32,000 stored balls while live balls keep arriving).

Gaps are caught on both sides. If a live ball skips a `seq` for a fan (for example, it was bowled on another instance), the hub sends the missing balls from the database before the next live one. The client also checks the sequence and reloads if it ever sees a gap. Reconnects back off from 1 s to 8 s; when a server is shutting down it closes sockets with code 1012, and the client comes back after a random 250 to 1000 ms.

Dead connections (a phone that lost signal without closing the socket) are found with ping/pong every 25 s. A client that is too slow to read is dropped and catches up by reconnecting.

## 2. How is the AI stopped from inventing stats?

**Commentary** (`services/commentary.js`)
- Every ball gets a template line built from its own fields, sent right after the ball, so the feed never waits for the LLM.
- At the end of each over, if at least one fan is connected, one LLM call gets that over's balls as JSON and must reply with a JSON array, one line per ball. One call per over (about 240 an hour of watched play) fits the free tier; one per ball (1,440 an hour) would not.
- Each line is checked against its own ball before use: every number in it (digits or words like "four", "century") must be one of the numbers in that ball's data. A line with an invented number, more than one line, or more than 200 characters is dropped and that ball keeps its template line. Bad JSON, the wrong number of lines, a timeout (8 s) or a 429 leave the whole over on template lines.
- Lines that pass replace the template lines through a `commentary` message, a few seconds after the over ends.
- Innings summaries follow the same rules: built only from facts computed from the stored balls, every number checked, template if anything fails. The LLM writes one only if a fan is connected when the innings ends, a 503 is retried once, and summaries have their own cap of 200 calls a day inside the Ask model's 500, so Ask and moderation always keep at least 300.
- Commentary runs on its own model (`gemini-3.1-flash-lite`) with its own budget (500 calls a day, 12 a minute). Ask and moderation use another model with a separate budget, so a 429 on one never pauses the other.

**Ask the match** (`services/ask.js`)
- The LLM never answers. It only turns the question into `{type, params}` from a fixed list (top scorer, score, run rate, sixes, extras, one player's figures, and so on).
- That plan is validated: unknown types, bad innings, unknown players and out-of-range overs are rejected, and extra fields are dropped.
- Plain code then reads the balls from MongoDB, computes the numbers with the same scoring functions as the scoreboard, and writes the sentence from a template. Every number in an answer therefore comes from stored data.
- Anything the stored balls cannot answer gets a fixed refusal with no numbers: predictions ("who will win"), other matches and seasons, real players' career figures, cricket rules and history. There is no general cricket knowledge mode, so the LLM never writes an answer in its own words. An unknown player gets "I don't have a player called ...". `test/ai.test.js` checks these refusals with the LLM working, returning a bad plan, and down.
- The question is treated as untrusted text. It is only ever placed inside delimiters in the prompt, its words are never copied into the answer, and a prompt-injection attempt can at worst produce a different valid query.
- If the LLM is down, a keyword parser maps common questions, so Ask still works.

**Moderation** runs a local blocked-word check first (it catches simple obfuscation like `f u c k`). Then the LLM gives a second opinion with a 2.5 s timeout. If the LLM fails, the word check alone decides, so text is never accepted unchecked.

## 3. What breaks first at 100,000 fans?

In rough order:

1. **One Node process holding every socket.** Each ball is sent to 100,000 sockets every 2.5 s. That is about 40,000 writes per second from a single event loop, plus memory per connection and the operating system's file descriptor limit. The first symptom is delivery latency growing past one second.
   *Fix:* run many stateless gateway instances behind a load balancer. Each instance holds a share of the sockets. The simulator (the single writer) publishes each ball to Redis pub/sub and every instance fans it out to its own sockets. This is already built: with `REDIS_URL` set, the hub's one entry point, `broadcast(matchId, message)`, publishes to Redis and every instance delivers to its own sockets (`test/scale.test.js` runs two instances).
2. **Reconnect storms.** After a deploy or a network blip, all fans reconnect at once, and each one calls `/scorecard` and replays from MongoDB. That is a spike of database reads.
   *Fix:* cache the scorecard snapshot for about a second (or serve it through a CDN), cache `/balls` responses, add random jitter to every reconnect (it is already used after a server restart), and keep the recent balls in Redis so replay does not touch MongoDB.
3. **Per-ball database work.** One insert per ball is fine. But leaderboard queries, prediction scoring and the Ask endpoint grow with users.
   *Fix:* keep the leaderboard in a Redis sorted set updated when an over is scored, and cache it.
4. **State kept in one process.** The chat, Ask, login and forgot-password rate limiters are in memory per instance, so a user could get N times the limit across N instances. Move the counters to Redis. (The daily email cap is already counted in MongoDB, so it holds across instances.)
5. **LLM cost and limits.** Chat moderation and Ask each call the LLM per request. Each model already has a daily and a per-minute cap, and the app falls back to its non-AI answers when they are reached, so at 100,000 fans most chat and Ask traffic would get the fallback. At this scale add per-user budgets, cache identical questions, and rely more on the word check.
6. **Checking login tokens.** Every logged-in request reads the account's `tokenVersion` from MongoDB (see Password reset). It is one read by primary key that returns a single number, but it is one more database round trip on every such request. The WebSocket feed needs no login, so it does not pay this; the Predict tab does, with about 3 logged-in requests per fan per over (the open over, the refresh after scoring, the prediction). With 100,000 fans predicting, that is about 300,000 extra reads per over, roughly 20,000 a second, bunched at the start of each over. On today's deployment each read also adds a full Render-to-Atlas round trip (about 240 ms, as the two are in different regions).
   *Fix:* keep `tokenVersion` in Redis or a short in-memory cache and publish an invalidation when someone resets, or keep a small Redis set of accounts that reset recently and check only that.
7. **Payload size.** A ball message is about 600 bytes. Trim field names or send only what changed, and enable WebSocket compression, to cut bandwidth.

## Load test on the live site

`server/scripts/load-test.js` connects 50 clients to the live site for 60 s, checks that every ball reaches every client once and in order, and times each delivery from when the ball was stored.

- **From GitHub Actions** (3 runs, on a runner in Texas): 0 missed, 0 duplicates, 0 deliveries over 1 s. Slowest delivery 478 ms; median about 280 ms, most of it the database save.
- **From a home connection in India** (1 run): none missed, but 76 of 1,100 deliveries took over 1 s, the slowest 4.4 s. The server timings show those balls were saved and sent on time, so the delay was probably on the home network or its path to the site. That is not proven, and the cloud test ran from Texas, not India.

## Password reset

1. `POST /api/auth/forgot-password` answers `202` with the same message for every email, before it looks anything up. The lookup and the email happen afterwards in the background, so neither the answer nor its timing shows whether an account exists. Each client may ask 5 times per 15 minutes and each email 3 times per hour.
2. For a real fan account the server makes 32 random bytes as the token and stores only its SHA-256, with an expiry 15 minutes ahead. A newer request replaces the older token. Admin accounts get no email: their password comes from the server's environment.
3. The email (Resend, from a verified subdomain) links to `APP_URL/reset-password#token=...`. The link is built from `APP_URL`, never from the request's Host header, so a forged header cannot send someone to another site. The token sits after `#`, which browsers never send to a server, so it cannot end up in Render's or Cloudflare's request logs. The page removes it from the address bar once read. Tokens and links are never logged.
4. At most 80 emails go out per UTC day (counted in MongoDB), below Resend's free 100, so one person cannot use up the quota.
5. `POST /api/auth/reset-password` checks the password with signup's rules, then does one atomic update: it matches only an unexpired token hash, sets the new password, removes the token (so it works once) and raises the account's `tokenVersion`.
6. Login tokens carry `tokenVersion`. Every logged-in request reads the account's current value and refuses a token with an older one, so after a reset every earlier login of that account stops working, on every device. Tokens issued before this field existed count as version 0, so nobody else was logged out when it shipped. The cost of that read is in point 6 of the section above.

`test/password-reset.test.js` covers the same answer for real and unknown emails, the answer not waiting for the email, hash-only storage, `APP_URL` over a forged Host header, expiry, reuse, a wrong token, a newer link replacing an older one, only the reset account being logged out, both rate limits, the daily cap, and that no token or link is logged. No real email is sent in tests.

## Other decisions

- **One simulator.** Exactly one process bowls. Instances that run the simulator compete for a lease document in MongoDB; the holder renews it every 2 s and the others wait. A holder that stops renewing for 10 s loses it. The unique `(matchId, seq)` index is the last guard: a second ball with the same `seq` is refused.
- **Deploys pause the match for about 5 s.** Render starts the new server before it stops the old one, and both run the simulator. To make sure only one bowls, the new server takes the lease and then waits 3 s, longer than the old server's 2 s lease check, so the old one has stopped before the new one bowls. The new server then bowls at once. That handover is the pause: 4.95 s between two balls on live (normal spacing is 2.5 s). While both servers run, the old one forwards stored balls to the fans still connected to it. When it gets SIGTERM it hands the lease back and closes its sockets with code 1012; fans reconnect to the new server after 250 to 1000 ms and replay what they missed. Measured from a fan's side during a deploy on live: 5.4 s at the handover, 4.1 s at the old server's shutdown (including the 943 ms reconnect), and no skipped or repeated balls in 359. Before this, a server stopped while holding the lease left nobody bowling for 13.8 s.
- **Why `loop` is stored.** The demo match repeats, so (innings, over) repeats. Predictions and scoring always carry the loop number, which keeps an old prediction from being scored against a new match.
- **Prediction race.** A ball can be stored between "is this over open?" and "save the prediction". The prediction is saved first, then the over is checked again, and the prediction is removed if the over has started.
- **Scoring once.** A prediction is only updated while `scored` is false, so running the scorer twice, or after a restart, cannot double-award points. Overs that never happen (a chase that ended early) are voided with 0 points.
- **Shortcuts.** Rate limiting is in memory per instance; Ask is limited to the current match run; AI commentary and summaries count only the fans connected to the instance that bowls, so during a deploy fans still on the old instance do not count. They are noted in the code with `shortcut:` comments where relevant.
