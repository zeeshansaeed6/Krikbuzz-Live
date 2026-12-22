# Walkthrough

Answers to the three questions, plus the other decisions worth explaining.

## 1. How does a reconnecting fan get the balls they missed?

The client remembers the `seq` of the last ball it saw and connects to `/ws?matchId=demo&since=<seq>`. The server does three things, in this order:

1. **Join the room first.** From this moment every new live ball is put in a buffer for this socket instead of being sent.
2. **Replay.** Read every stored ball with `seq > since` from MongoDB and send them in order.
3. **Flush and go live.** Send the buffered balls, skipping any `seq` already sent, then switch the socket to live. There is no `await` between the flush and the switch, so no ball can slip between them.

Why this order: a ball is saved to the database before it is broadcast. If the socket joined the room *after* the database read, a ball saved in between would be in neither. Joining first means a ball is either in the read, in the buffer, or both, and the `seq` check removes the duplicate. `test/realtime.test.js` forces both cases (a ball saved after the read, a ball present in both).

The client also checks the sequence: if a live ball ever arrives with a gap, it reloads the scorecard and reconnects. A client more than 20,000 balls behind gets `resync` and reloads the snapshot instead of a huge replay. Reconnects back off from 1 s to 8 s.

Dead connections (a phone that lost signal without closing the socket) are found with ping/pong every 25 s. A client that is too slow to read is dropped and catches up by reconnecting.

## 2. How is the AI stopped from inventing stats?

**Commentary** (`services/commentary.js`)
- The prompt contains only that one ball's data as JSON.
- The reply is checked before use: every number in it (digits or words like "four", "century") must be one of the numbers in the ball data. A line with an invented number, more than one line, or more than 200 characters is thrown away and a template line built from the ball's own fields is used.
- It is sent as a separate `commentary` message after the ball, so the feed never waits for the LLM. If the LLM is slow (4 s timeout), rate limited or failing, the template is used.
- The free LLM tier allows far fewer calls than one per ball. A budget (default 8 per minute) is spent first on wickets and boundaries; ordinary balls leave 40% in reserve for them and otherwise get a template line.

**Ask the match** (`services/ask.js`)
- The LLM never answers. It only turns the question into `{type, params}` from a fixed list (top scorer, score, run rate, sixes, extras, one player's figures, and so on).
- That plan is validated: unknown types, bad innings, unknown players and out-of-range overs are rejected, and extra fields are dropped.
- Plain code then reads the balls from MongoDB, computes the numbers with the same scoring functions as the scoreboard, and writes the sentence from a template. Every number in an answer therefore comes from stored data.
- Anything outside the list (predictions, other matches, opinions) gets a fixed refusal with no numbers. An unknown player gets "I don't have a player called ...".
- The question is treated as untrusted text. It is only ever placed inside delimiters in the prompt, its words are never copied into the answer, and a prompt-injection attempt can at worst produce a different valid query.
- If the LLM is down, a keyword parser maps common questions, so Ask still works.

**Moderation** runs a local blocked-word check first (it catches simple obfuscation like `f u c k`). Then the LLM gives a second opinion with a 2.5 s timeout. If the LLM fails, the word check alone decides, so text is never accepted unchecked.

## 3. What breaks first at 100,000 fans?

In rough order:

1. **One Node process holding every socket.** Each ball is sent to 100,000 sockets every 2.5 s. That is about 40,000 writes per second from a single event loop, plus memory per connection and the operating system's file descriptor limit. The first symptom is delivery latency growing past one second.
   *Fix:* run many stateless gateway instances behind a load balancer. Each instance holds a share of the sockets. The simulator (the single writer) publishes each ball to Redis pub/sub and every instance fans it out to its own sockets. The hub already has one entry point, `broadcast(matchId, message)`, so this is a small change.
2. **Reconnect storms.** After a deploy or a network blip, all fans reconnect at once, and each one calls `/scorecard` and replays from MongoDB. That is a spike of database reads.
   *Fix:* cache the scorecard snapshot for about a second (or serve it through a CDN), cache `/balls` responses, add random jitter to reconnect delays, and keep the recent balls in Redis so replay does not touch MongoDB.
3. **Per-ball database work.** One insert per ball is fine. But leaderboard queries, prediction scoring and the Ask endpoint grow with users.
   *Fix:* keep the leaderboard in a Redis sorted set updated when an over is scored, and cache it.
4. **State kept in one process.** The chat and Ask rate limiters are in memory per instance, so a user could get N times the limit across N instances. Move the counters to Redis.
5. **LLM cost and limits.** Chat moderation and Ask each call the LLM per request. At this scale add per-user and global budgets, cache identical questions, and rely more on the word check.
6. **Payload size.** A ball message is about 600 bytes. Trim field names or send only what changed, and enable WebSocket compression, to cut bandwidth.

## Other decisions

- **One simulator.** Exactly one process writes balls. With several instances, only one runs the simulator (a flag or a lock).
- **Why `loop` is stored.** The demo match repeats, so (innings, over) repeats. Predictions and scoring always carry the loop number, which keeps an old prediction from being scored against a new match.
- **Prediction race.** A ball can be stored between "is this over open?" and "save the prediction". The prediction is saved first, then the over is checked again, and the prediction is removed if the over has started.
- **Scoring once.** A prediction is only updated while `scored` is false, so running the scorer twice, or after a restart, cannot double-award points. Overs that never happen (a chase that ended early) are voided with 0 points.
- **Shortcuts.** Rate limiting is in memory per instance; `/balls` is capped at 5,000 balls per request; Ask is limited to the current match run. They are noted in the code with `shortcut:` comments where relevant.
