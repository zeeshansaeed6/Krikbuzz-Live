import * as webpush from 'web-push';
import { PushSubscription } from '../models/PushSubscription.js';

// Wicket notifications with Web Push. Off unless the VAPID keys are set (npx web-push generate-vapid-keys).
export function createPush({ publicKey, privateKey, subject, sender = webpush } = {}) {
  const enabled = Boolean(publicKey && privateKey && subject);
  if (enabled) sender.setVapidDetails?.(subject, publicKey, privateKey);

  return {
    enabled,
    publicKey,

    async subscribe(sub) {
      const ok = sub && typeof sub.endpoint === 'string' && /^https:\/\//.test(sub.endpoint) && sub.endpoint.length < 1000 &&
        typeof sub.keys?.p256dh === 'string' && typeof sub.keys?.auth === 'string';
      if (!ok) return false;
      await PushSubscription.updateOne({ endpoint: sub.endpoint }, { $set: { keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } } }, { upsert: true });
      return true;
    },

    unsubscribe: (endpoint) => PushSubscription.deleteOne({ endpoint }),

    // Tell every subscriber about a wicket. Subscriptions the push service says are gone (404/410) are removed.
    async notifyWicket(ball) {
      if (!enabled) return 0;
      const payload = JSON.stringify({
        title: `WICKET! ${ball.totalRuns}/${ball.totalWickets}`,
        body: `${ball.batter} ${ball.dismissal === 'run out' ? 'run out' : `${ball.dismissal}, bowler ${ball.bowler}`} (${ball.label})`,
      });
      let sent = 0;
      for (const s of await PushSubscription.find()) {
        try {
          await sender.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } }, payload, { TTL: 60 });
          sent++;
        } catch (err) {
          if (err.statusCode === 404 || err.statusCode === 410) await PushSubscription.deleteOne({ _id: s._id });
          else console.warn('push failed:', err.statusCode || err.message);
        }
      }
      return sent;
    },
  };
}
