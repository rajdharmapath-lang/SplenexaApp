import { useCallback, useEffect, useState } from 'react';
import { useFonts } from 'expo-font';
import Constants from 'expo-constants';
import { AppState, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/context/AuthContext';
import AppNavigator from './src/navigation/AppNavigator';
import SplashScreen from './src/screens/auth/SplashScreen';
import AppBackground from './src/components/AppBackground';
import NoInternetScreen from './src/screens/NoInternetScreen';

const CONNECTIVITY_TIMEOUT_MS = 6000;
const CONNECTIVITY_CHECK_INTERVAL_MS = 10000;

let Network = null;
try {
  Network = require('expo-network');
} catch (error) {
  console.warn('Network status is unavailable in this native app build.', error);
}

function isNetworkUnavailable(state) {
  return state.isConnected === false || state.isInternetReachable === false;
}

async function isBackendUnavailable() {
  const apiUrl = Constants.expoConfig?.extra?.apiUrl?.replace(/\/+$/, '');
  if (!apiUrl) {
    throw new Error('Backend URL is not configured for connectivity checks.');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CONNECTIVITY_TIMEOUT_MS);
  try {
    const response = await fetch(`${apiUrl}/api/fee-plans`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    return response.status >= 500;
  } catch {
    return true;
  } finally {
    clearTimeout(timeout);
  }
}

export default function App() {
  const [isOffline, setIsOffline] = useState(false);
  const [fontsLoaded, fontError] = useFonts({
    'Inter-Regular': require('./src/assets/fonts/Inter-Regular.ttf'),
    'Inter-Medium': require('./src/assets/fonts/Inter-Medium.ttf'),
    'Inter-SemiBold': require('./src/assets/fonts/Inter-SemiBold.ttf'),
    'Inter-Bold': require('./src/assets/fonts/Inter-Bold.ttf'),
  });

  const retryNetworkCheck = useCallback(async () => {
    const offline = Network
      ? isNetworkUnavailable(await Network.getNetworkStateAsync())
      : await isBackendUnavailable();
    setIsOffline(offline);
    return offline;
  }, []);

  useEffect(() => {
    let active = true;
    const handleNetworkChange = (state) => {
      if (active) setIsOffline(isNetworkUnavailable(state));
    };
    let subscription = null;
    let interval = null;

    if (Network) {
      try {
        subscription = Network.addNetworkStateListener(handleNetworkChange);
      } catch (error) {
        console.error('Unable to monitor internet connectivity.', error);
      }
      Network.getNetworkStateAsync()
        .then(handleNetworkChange)
        .catch((error) => {
          console.error('Unable to check internet connectivity.', error);
        });
    } else {
      const checkBackend = () => {
        isBackendUnavailable()
          .then((offline) => {
            if (active) setIsOffline(offline);
          })
          .catch((error) => {
            console.error('Unable to check backend connectivity.', error);
          });
      };
      checkBackend();
      interval = setInterval(checkBackend, CONNECTIVITY_CHECK_INTERVAL_MS);
      subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') checkBackend();
      });
    }

    return () => {
      active = false;
      subscription?.remove();
      if (interval) clearInterval(interval);
    };
  }, []);

  if (fontError) {
    throw fontError;
  }

  return (
    <SafeAreaProvider>
      <View style={styles.root}>
        <AppBackground>
          {fontsLoaded ? (
            <AuthProvider>
              <AppNavigator />
            </AuthProvider>
          ) : <SplashScreen />}
        </AppBackground>
        {isOffline ? <NoInternetScreen onRetry={retryNetworkCheck} /> : null}
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});