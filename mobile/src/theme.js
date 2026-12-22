import { useColorScheme } from 'react-native';

const light = {
  dark: false, ground: '#f4f0e6', paper: '#fffdf8', ink: '#1b1a16', ink2: '#4a463d', ink3: '#6a6457',
  rule: '#ded7c6', field: '#17553a', fieldTint: '#e5efe6', leather: '#b3262c', leatherTint: '#fae9e6',
  teamA: '#1d3a5f', teamB: '#b4690e', onField: '#ffffff',
};
const dark = {
  dark: true, ground: '#0b120e', paper: '#131c16', ink: '#f1eee4', ink2: '#c4c0b2', ink3: '#97937f',
  rule: '#243029', field: '#2f8b5b', fieldTint: '#1a2d22', leather: '#d4474d', leatherTint: '#3a1d20',
  teamA: '#5b94d1', teamB: '#d28a22', onField: '#ffffff',
};

export const useTheme = () => (useColorScheme() === 'dark' ? dark : light);
