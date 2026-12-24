# Architecture

How Krikbuzz Live is put together, what it stores, the trade-offs, and what breaks first at 100,000 fans. For the three walkthrough questions in short form see [WALKTHROUGH.md](WALKTHROUGH.md).

## Contents

- [System overview](#system-overview)
- [How a ball reaches fans](#how-a-ball-reaches-fans)
- [Reconnect with since=seq](#reconnect-with-sinceseq)
- [Data model](#data-model)
- [Seasonal themes](#seasonal-themes)
- [Trade-offs](#trade-offs)
- [What breaks first at 100,000 fans](#what-breaks-first-at-100000-fans)

## System overview

```mermaid
flowchart LR
  subgraph Clients
    Web["Web app<br/>React + Vite PWA<br/>service worker"]
    Mobile["Mobile app<br/>Expo"]
  end
  CF["Cloudflare"]
  subgraph Render["Render web service (one Docker image)"]
    API["Express API<br/>/api/*"]
    Hub["WebSocket hub<br/>/ws"]
    Sim["Simulator + match clock<br/>(MongoDB lease)"]
    Jobs["Background jobs<br/>commentary, scoring,<br/>summaries, push"]
    Static["Built client files"]
  end
  DB[("MongoDB Atlas")]
  Redis[("Redis pub/sub<br/>optional, not used live")]
  Gemini["Gemini<br/>2 models"]
  Eleven["ElevenLabs<br/>voice"]
  Resend["Resend<br/>email"]
  Push["Browser push services"]

  Web --> CF
  Mobile --> CF
  CF --> API
  CF --> Hub
  CF --> Static
  API --> DB
  Hub --> DB
  Sim --> DB
  Sim --> Jobs
  Sim --> Hub
  Jobs --> DB
  Jobs --> Hub
  Jobs --> Gemini
  Jobs --> Push
  API --> Gemini
  API --> Eleven
  API --> Resend
  Hub -.-> Redis
```

- One Node process (`server/src/index.js`) serves the API, the WebSocket and the built client.
- The simulator (`services/simulator.js`) bowls one ball every 2.5 s. Only the instance holding the match-clock lease bowls (`services/clock.js`).
- `services/wiring.js` connects each ball to everything that reacts to it. The broadcast runs straight away; every other job runs in the background.
- The hub sends through a bus (`services/bus.js`): in-process by default, Redis when `REDIS_URL` is set.

## How a ball reaches fans

```mermaid
sequenceDiagram
  participant S as Simulator
  participant DB as MongoDB
  participant W as wiring.js
  participant H as Hub (via bus)
  participant F as Fans
  participant G as Gemini

  S->>DB: insert ball with next seq (unique index)
  S->>W: "ball" event (only after the save)
  W->>H: broadcast {type:"ball", seq, ...}
  H->>F: ball, to every socket of the match
  W->>DB: save template commentary line
  W->>F: {type:"commentary", source:"template"}
  opt last ball of the over, and at least one fan connected
    W->>G: one call with the whole over as JSON
    G-->>W: JSON array, one line per ball
    W->>W: drop any line with a number not in its ball
    W->>DB: save the lines that passed
    W->>F: {type:"commentary", source:"ai"} per line
  end
  opt wicket
    W->>F: web push notification
  end
  opt over finished
    W->>DB: score pending predictions (once)
    W->>F: {type:"leaderboard"}
  end
  opt innings finished
    W->>F: {type:"summary"} (AI only if a fan is connected)
  end
```

A ball is broadcast only after it is stored, so anything a fan has seen can be replayed. Nothing after the broadcast can delay the next ball.

## Reconnect with since=seq

```mermaid
sequenceDiagram
  participant C as Client
  participant H as Hub
  participant DB as MongoDB

  C->>H: /ws?matchId=demo&since=N
  H->>H: join the room first, hold new live balls in a buffer
  H->>DB: cursor over balls with seq > N, in order
  loop every stored ball
    DB-->>H: ball
    H->>C: ball (waits for the socket to drain every 200 balls)
  end
  H->>H: buffer complete and gap-free?
  alt yes
    H->>C: buffered balls not sent yet
    H->>C: {type:"synced", lastSeq}
    Note over C,H: live from here
  else buffer overflowed (over 2,000) or has a gap
    H->>DB: read again from the last ball sent, then repeat the check
  end
```

- Code: `server/src/services/hub.js` (`replay`, `streamStored`), `services/matchService.js` (`ballStream`).
- Joining before reading means a ball saved during the read is in the read, the buffer, or both; the `seq` check drops the copy.
- A live fan whose feed skips a `seq` is put through the same replay before the next live ball.
- Clients: `client/src/hooks/useMatch.js` and `mobile/src/useMatch.js` keep the last `seq`, ignore duplicates, and reconnect after 1 s backing off to 8 s, or after a random 250 to 1000 ms when the server closes with `1012`.

## Data model

```mermaid
erDiagram
  USER ||--o{ PREDICTION : makes
  USER ||--o{ CHAT_MESSAGE : writes
  BALL }o..o{ PREDICTION : "scored by matchId, loop, innings, over"
  BALL }o..|| INNINGS_SUMMARY : "one per matchId, loop, innings"

  USER {
    ObjectId _id
    string email "unique, lowercase"
    string passwordHash "bcrypt"
    string name
    string role "fan or admin"
    number tokenVersion "default 0"
    string resetTokenHash "sha256, sparse index"
    date resetExpiresAt
    date createdAt
    date updatedAt
  }
  BALL {
    string matchId
    number seq "unique with matchId"
    number loop
    number innings
    number over
    number ball
    boolean legal
    number batRuns
    number extraRuns
    string extraType
    number runs
    boolean wicket
    string dismissal
    string batter
    string bowler
    number totalRuns
    number totalWickets
    number totalLegalBalls
    boolean inningsEnd
    string commentary
    date createdAt
  }
  PREDICTION {
    ObjectId userId
    string matchId
    number loop
    number innings
    number over
    string bucket "0-5, 6-10, 11+"
    boolean scored
    number points
    number actualRuns
    date createdAt
  }
  CHAT_MESSAGE {
    string matchId
    ObjectId userId
    string name
    string text
    date createdAt
  }
  INNINGS_SUMMARY {
    string matchId
    number loop
    number innings
    string headline
    string_array highlights "exactly 3"
    string source "ai or template"
    date createdAt
  }
  PUSH_SUBSCRIPTION {
    string endpoint "unique"
    string keys_p256dh
    string keys_auth
    date createdAt
  }
  LEASE {
    string _id "matchId"
    string holder
    date renewedAt
  }
  MAIL_DAY {
    string _id "UTC date"
    number sent
  }
```

| Collection | Indexes (from `server/src/models` and the services) | Why |
|---|---|---|
| `balls` | `{matchId, seq}` unique; `{matchId, loop, innings, over}` | `seq` can never repeat, even if two instances bowl at once; scoring and summaries read one over or innings |
| `predictions` | `{userId, matchId, loop, innings, over}` unique; `{matchId, scored, loop, innings, over}`; `{matchId, userId}` | The database itself refuses a second prediction for the same over; the scorer finds unscored ones; "my predictions" |
| `users` | `email` unique; `resetTokenHash` sparse | Login by email; reset lookup by token hash |
| `chatmessages` | `{matchId, createdAt: -1}` | Recent messages first |
| `inningssummaries` | `{matchId, loop, innings}` unique | One summary per innings, even if the job runs twice |
| `pushsubscriptions` | `endpoint` unique | One row per browser |
| `leases` (`services/clock.js`) | `_id` = match id | Which instance runs the match clock |
| `maildays` (`services/mailer.js`) | `_id` = UTC date | Email count for the daily cap, shared by every instance |

Notes:
- Each ball stores the innings totals after it, so any client can draw the scoreboard "correct to the ball" from one message. The scorecard itself is always recomputed from the balls by `server/src/services/score.js`, the same file the browser imports.
- `loop` counts the replays of the demo match. Predictions and summaries always carry it, so an old prediction is never scored against a new run of the match.
- Push subscriptions are not linked to a user: alerts belong to the browser, not the account.

## Seasonal themes

Snow in December and a New Year theme on 1 and 2 January, in the web client only.

| File | Part |
|---|---|
| `client/src/App.jsx` | Reads the date, picks the theme, and mounts the effects around the scoreboard |
| `client/src/components/Snow.jsx` | `Snow`: falling flakes on a full-page canvas. `SnowCap`: the snow pile (an SVG path on top of the scoreboard) and the snowball (its own canvas) |
| `client/src/components/NewYear.jsx` | Confetti, crackers and the greeting |
| `client/src/index.css` | `.snowbox` (the box around the scoreboard) and `.snowcap` (the pile's shape and colours) |

**How the date picks the theme.** `readDay` in `App.jsx` uses `?date=YYYY-MM-DD` from the address if it is a valid date, read as local midnight, and otherwise today's date on the visitor's device. Month 12 gives `snow`, 1 or 2 January gives `newyear`, any other day gives nothing. Outside those dates the effect components are not mounted, so no animation runs.

**Midnight.** `App.jsx` reads the date again every 30 seconds. When the day changes, the theme is picked again. `NewYear` is keyed by the day, so it starts fresh and a page left open into 1 January plays the crackers and greeting.

**Once a day.** On 1 January the crackers and greeting play on every load. On 2 January they play once per browser: `NewYear.jsx` stores the date under the `localStorage` key `newyear-seen`. If storage is blocked they play every time.

**Drawing.** Each effect draws on a canvas in a `requestAnimationFrame` loop. Movement follows elapsed time, so the speed is the same on slow and fast devices, and each step is capped at 66 ms so nothing jumps after a hidden tab is shown again. The pile's path is rewritten only when it changes, the snowball canvas is left alone when there is no ball, and screens under 640 px or devices with 4 or fewer CPU cores get fewer confetti pieces and sparks. These two files do not check reduced motion; every other animation does.

**Why the server did not change.** The theme depends only on the visitor's date and is drawn entirely in the browser. There is no API call, no stored data and no setting: the server only serves the built client files, as before. Using the device's date also means each fan gets midnight in their own time zone.

## Trade-offs

| Choice | Why | What it costs |
|---|---|---|
| Save each ball before broadcasting it | Every ball a fan has seen exists in the database, so replay is always complete | Each delivery waits for a database write: about 240 ms on live, because Render and Atlas (Mumbai) are in different regions |
| One Node process serves API, WebSocket and client | One link, one deploy, nothing to keep in sync | A single process holds every socket; scaling out needs Redis and more instances (built, not run live) |
| Match clock as a lease document in MongoDB | Only one instance bowls, with no extra infrastructure | A deploy pauses the match for about 5 s while the new server takes over |
| AI commentary as one call per over, only while a fan is connected | Fits the free Gemini quota: about 240 calls per hour of watched play instead of 1,440 | The AI line arrives a few seconds after the over ends; with nobody watching, or the day's limit used, balls keep their template line |
| Ask: the LLM only picks a query from a fixed list; code computes the answer | No number in an answer can be invented | Only the listed kinds of question work; everything else gets a refusal |
| Template first, AI second, everywhere | The app works with no AI key, during quota limits and when Gemini is down | Plainer text when the AI is unavailable |
| Separate Gemini models and budgets for commentary and for Ask/moderation/summaries | A 429 or a used-up day on one never stops the other | Two sets of limits to watch |
| Rate limits in memory | Simple and fast | Per instance: with N instances a user gets N times the limit |
| Every logged-in request reads the user's `tokenVersion` | A password reset logs that account out everywhere at once, and nobody else | One extra database read per logged-in request |
| Reset token after `#` in the link | Browsers never send it to a server, so it cannot appear in request logs | The reset page needs JavaScript to read it |
| Seasonal theme from the visitor's own date | No server, database or deploy change, and midnight comes in each fan's own time zone | A wrong device clock shows the wrong theme, and anyone can preview a theme with `?date=` |
| Read-only contract tests by default | Running them against the live site cannot create accounts, predictions or chat | The writing tests need a separate throwaway database |

## What breaks first at 100,000 fans

In rough order. None of this was load tested beyond 50 clients.

1. **One process holding every socket.** Each ball goes to 100,000 sockets every 2.5 s, about 40,000 writes a second from one event loop, plus memory and file descriptors per connection. First symptom: delivery slower than 1 s.
   *Fix:* many WebSocket instances behind a load balancer. With `REDIS_URL` set, the hub already publishes through Redis and every instance delivers to its own sockets (`server/test/scale.test.js` runs two instances).
2. **Reconnect storms.** After a deploy or a network blip every fan reconnects at once and replays from MongoDB; web clients that see a gap also fetch `/scorecard`.
   *Fix:* cache the scorecard for about a second or serve it through a CDN, keep recent balls in Redis for replay, and add random jitter to every reconnect (it is already used for the `1012` restart case).
3. **Checking login tokens.** Every logged-in request reads `tokenVersion` from MongoDB. The WebSocket needs no login, but the Predict tab makes about 3 logged-in requests per fan per over, so 100,000 fans predicting is about 300,000 extra reads per over, roughly 20,000 a second, bunched at the start of each over. On today's deployment each read also adds a Render-to-Atlas round trip of about 240 ms. These figures are calculated, not measured.
   *Fix:* cache `tokenVersion` in Redis or memory and publish an invalidation on reset, or keep a small Redis set of accounts that reset recently.
4. **Per-over database work.** Prediction scoring and leaderboard queries grow with the number of fans.
   *Fix:* keep the leaderboard in a Redis sorted set updated when an over is scored.
5. **State kept per process.** Chat, Ask, login and forgot-password rate limits live in memory per instance. (The daily email cap is already in MongoDB.)
   *Fix:* move the counters to Redis.
6. **LLM limits.** Each model has a daily and a per-minute cap; past them the app uses its non-AI fallbacks, so at this scale most chat moderation and Ask traffic would get the fallback.
   *Fix:* paid quota, per-user budgets, caching identical Ask questions.
7. **Payload size.** A ball message is a full JSON object for every fan.
   *Fix:* shorter field names or deltas, and WebSocket compression.
