import { useCallback, useEffect, useState } from 'react';
import { useFonts } from 'expo-font';
import Constants from 'expo-constants';
import { AppState, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/context/AuthContext';
import AppNavigator from './src/navigation/AppNavigator';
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
  return state?.isConnected === false || state?.isInternetReachable === false;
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
  const [, fontError] = useFonts({
    'Inter-Regular': require('./src/assets/fonts/Inter-Regular.ttf'),
    'Inter-Medium': require('./src/assets/fonts/Inter-Medium.ttf'),
    'Inter-SemiBold': require('./src/assets/fonts/Inter-SemiBold.ttf'),
    'Inter-Bold': require('./src/assets/fonts/Inter-Bold.ttf'),
  });

  const checkConnectivity = useCallback(async (networkState) => {
    const state = networkState || (Network ? await Network.getNetworkStateAsync() : null);
    return isNetworkUnavailable(state) || await isBackendUnavailable();
  }, []);

  const retryNetworkCheck = useCallback(async () => {
    const offline = await checkConnectivity();
    setIsOffline(offline);
    return offline;
  }, [checkConnectivity]);

  useEffect(() => {
    let active = true;
    let checkVersion = 0;
    const check = async (state) => {
      const currentVersion = ++checkVersion;
      try {
        const offline = isNetworkUnavailable(state) ||
          await checkConnectivity(state);
        if (active && currentVersion === checkVersion) setIsOffline(offline);
      } catch (error) {
        console.error('Unable to check internet connectivity.', error);
      }
    };
    const handleNetworkChange = (state) => {
      if (isNetworkUnavailable(state)) {
        checkVersion += 1;
        if (active) setIsOffline(true);
      } else {
        check(state);
      }
    };
    let networkSubscription = null;

    if (Network) {
      try {
        networkSubscription = Network.addNetworkStateListener(handleNetworkChange);
      } catch (error) {
        console.error('Unable to monitor internet connectivity.', error);
      }
    }
    check();
    const interval = setInterval(() => check(), CONNECTIVITY_CHECK_INTERVAL_MS);
    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });

    return () => {
      active = false;
      checkVersion += 1;
      networkSubscription?.remove();
      appStateSubscription.remove();
      clearInterval(interval);
    };
  }, [checkConnectivity]);

  if (fontError) {
    throw fontError;
  }

  return (
    <SafeAreaProvider>
      <View style={styles.root}>
        <AppBackground>
          <AuthProvider>
            <AppNavigator />
          </AuthProvider>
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