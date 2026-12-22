import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';

// Same analysis-graphics palette as the web client (client/src/index.css).
const light = {
  dark: false, ground: '#eef2ec', paper: '#fbfcf9', ink: '#101a15', ink2: '#36443b', ink3: '#566359',
  rule: '#d6ddd3', ruleStrong: '#aab6aa', field: '#0b7a6e', fieldTint: '#dcefe9', leather: '#c62828', leatherTint: '#fbe4e2',
  leatherInk: '#c62828', teamA: '#1b64c4', teamB: '#b86a00', crestA: '#1b64c4', crestB: '#8f5400', onField: '#ffffff',
};
const dark = {
  dark: true, ground: '#0a110e', paper: '#101a15', ink: '#e9efe9', ink2: '#bcc8bf', ink3: '#8b9a8f',
  rule: '#1f2d26', ruleStrong: '#34463c', field: '#2fc4ae', fieldTint: '#12302a', leather: '#d9363a', leatherTint: '#3a1d1c',
  leatherInk: '#ff7b78', teamA: '#59a8ff', teamB: '#f5a524', crestA: '#1b64c4', crestB: '#8f5400', onField: '#04211b',
};

// Families loaded in App.js. React Native picks a font by family name, not weight.
export const fonts = { display: 'BigShouldersDisplay_800ExtraBold', sans: 'SchibstedGrotesk_500Medium', sansBold: 'SchibstedGrotesk_700Bold' };

const ThemeContext = createContext({ mode: 'system', setMode: () => {}, scheme: 'light' });
const KEY = 'kb_theme';

// mode is 'system', 'light' or 'dark'; the choice is kept on the device.
export function ThemeProvider({ children }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState('system');
  useEffect(() => { AsyncStorage.getItem(KEY).then((v) => { if (v === 'light' || v === 'dark') setModeState(v); }).catch(() => {}); }, []);
  const setMode = (m) => { setModeState(m); AsyncStorage.setItem(KEY, m).catch(() => {}); };
  const scheme = mode === 'system' ? (system === 'dark' ? 'dark' : 'light') : mode;
  return <ThemeContext.Provider value={{ mode, setMode, scheme }}>{children}</ThemeContext.Provider>;
}

export const useThemeMode = () => useContext(ThemeContext);
export const useTheme = () => (useContext(ThemeContext).scheme === 'dark' ? dark : light);
