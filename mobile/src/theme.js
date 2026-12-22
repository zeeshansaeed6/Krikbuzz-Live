import { useColorScheme } from 'react-native';

const light = {
  ground: '#f2f4f1', paper: '#ffffff', ink: '#17201b', ink2: '#445049', ink3: '#66746d',
  rule: '#dde2dd', field: '#1b5e3b', fieldTint: '#e7f0ea', leather: '#b3262c', leatherTint: '#fbeaea',
  teamA: '#1f5f8b', teamB: '#b4690e', onField: '#ffffff',
};
const dark = {
  ground: '#0e1411', paper: '#161e19', ink: '#e8eee9', ink2: '#b6c2ba', ink3: '#8b9a90',
  rule: '#26322b', field: '#349160', fieldTint: '#1c3225', leather: '#d4474d', leatherTint: '#3a1d20',
  teamA: '#3f8fc4', teamB: '#d28a22', onField: '#ffffff',
};

export const useTheme = () => (useColorScheme() === 'dark' ? dark : light);
