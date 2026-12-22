# Krikbuzz Live mobile app

An Expo app that shows the same live match as the website. It has four tabs: Home (a hero with a glass live-score card, Log in and Watch as guest), Live (scoreboard, chase progress, key moments, ball by ball), Predict (sign up, pick the runs in the next over, leaderboard) and Ask (match questions and general cricket questions).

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

## Not included

Chat and wicket push alerts are on the website only. Read-aloud answers need the browser, so the app shows answers as text.
