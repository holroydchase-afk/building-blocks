import { useState } from 'react';
import { useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '@holroyd/building-blocks/native';
import App from './App';

/** Holds the Easy view switch and hands it to the theme, so every screen follows it. */
export default function Root() {
  const [easyView, setEasyView] = useState(false);
  const dark = useColorScheme() === 'dark';
  return (
    <SafeAreaProvider>
      <ThemeProvider easyView={easyView} dark={dark}>
        <App easyView={easyView} onToggleEasyView={() => setEasyView((on) => !on)} />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
