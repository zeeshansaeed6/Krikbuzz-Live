import Constants from 'expo-constants';

// Set EXPO_PUBLIC_API_URL to the deployed server, for example https://krikbuzz.onrender.com.
// Without it, the app talks to port 3000 on the computer that runs `expo start`,
// whose address Expo Go already knows (the phone and the computer must share a network).
const devHost = Constants.expoConfig?.hostUri?.split(':')[0];
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || `http://${devHost || 'localhost'}:3000`).replace(/\/$/, '');
export const WS_URL = API_URL.replace(/^http/, 'ws');
