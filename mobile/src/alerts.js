import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { newWickets } from './format';

const KEY = 'kb_wicket_alerts';

// Local notifications work in Expo Go. Alerts while the app is closed need push through a development build.
export const alertsSupported = Platform.OS !== 'web';

if (alertsSupported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

export const wicketText = (b) => ({
  title: `WICKET! ${b.totalRuns}/${b.totalWickets}`,
  body: `${b.batter} ${b.dismissal === 'run out' ? 'run out' : `${b.dismissal}, bowler ${b.bowler}`} (${b.label})`,
});

export function useWicketAlerts(snap) {
  const [enabled, setEnabled] = useState(false);
  const [denied, setDenied] = useState(false);
  const last = useRef(null);

  useEffect(() => { if (alertsSupported) AsyncStorage.getItem(KEY).then((v) => setEnabled(v === '1')).catch(() => {}); }, []);

  async function toggle() {
    if (!alertsSupported) return;
    if (enabled) { setEnabled(false); AsyncStorage.setItem(KEY, '0').catch(() => {}); return; }
    const { status } = await Notifications.requestPermissionsAsync();
    setDenied(status !== 'granted');
    if (status !== 'granted') return;
    setEnabled(true);
    AsyncStorage.setItem(KEY, '1').catch(() => {});
  }

  useEffect(() => {
    if (!snap) return;
    // The first snapshot only sets the baseline, so wickets that already fell never notify.
    if (last.current === null) { last.current = snap.lastSeq; return; }
    const fresh = newWickets(snap.balls, last.current);
    last.current = Math.max(last.current, snap.lastSeq);
    if (enabled && alertsSupported) fresh.slice(-2).forEach((b) => Notifications.scheduleNotificationAsync({ content: wicketText(b), trigger: null }).catch(() => {}));
  }, [snap, enabled]);

  return { enabled, denied, toggle, supported: alertsSupported };
}
