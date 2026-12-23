# Krikbuzz Live mobile app

An Expo app that shows the same live match as the website. It has four tabs:

- **Home**: the headline, the live score, Log in or Watch as guest, the Wicket alerts switch and shortcuts to the other tabs.
- **Live**: three views. Live has the scoreboard, chase progress, top performers, runs by over, key moments and ball by ball, with a Share button on fours, sixes and wickets. Scorecard has the batting and bowling tables and fall of wickets. Chat is the fan chat. Once the match has a result, a summary card appears at the top of Live.
- **Predict**: sign up, pick the runs in the next over, see your record and the leaderboard.
- **Ask**: questions about this match, answered only from its recorded balls, with a Mic button to speak a question and a Listen button that reads an answer aloud.

The header has a theme button: tap to switch between light and dark, long press to follow the phone's setting again.

It is a plain JavaScript Expo project with its own `package.json`. It has no code shared with the web client. All numbers come from the server's `/api/matches/demo/scorecard` and a WebSocket that says when a ball was bowled.

## Run it in Expo Go

1. Start the server from the repo root: `npm --prefix server start`.
2. Install the app's packages once: `npm --prefix mobile install`.
3. Start Expo: `npm --prefix mobile start`.
4. Install Expo Go on your phone and scan the QR code.

The phone and the computer must be on the same Wi-Fi. The app finds the computer's address from Expo and calls port 3000 there. If the app says it cannot reach the server, allow Node.js through Windows Firewall for private networks.

## Use the deployed server instead

Set the address before starting Expo:

```
EXPO_PUBLIC_API_URL=https://your-app.onrender.com npm --prefix mobile start
```

On Windows PowerShell: `$env:EXPO_PUBLIC_API_URL="https://your-app.onrender.com"; npm --prefix mobile start`.

## Limits

- Wicket alerts are local notifications. They appear while the app is open or running in the background. Alerts with the app fully closed need a development build and push from the server, which Expo Go cannot do. The website has real push.
- Listen needs the server's ElevenLabs key. Without it the button shows "Voice is not set up".
- Mic also needs the Speech to Text permission on that key. Without it the Ask screen shows "Voice input is not enabled for the server key". The phone keyboard's dictation still works.
