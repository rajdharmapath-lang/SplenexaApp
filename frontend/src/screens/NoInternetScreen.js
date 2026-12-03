import { useState } from 'react';
import { Pressable, StatusBar, StyleSheet, View } from 'react-native';
import Text from '../components/AppText';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AppBackground from '../components/AppBackground';
import { theme } from '../components/GlassCard';
import typography from '../theme/typography';

export default function NoInternetScreen({ onRetry }) {
  const [retrying, setRetrying] = useState(false);
  const [retryMessage, setRetryMessage] = useState('');

  const retryConnection = async () => {
    if (retrying) return;
    setRetrying(true);
    setRetryMessage('');
    try {
      const stillOffline = await onRetry?.();
      if (stillOffline) {
        setRetryMessage('The internet is still unavailable. Check your connection and try again.');
      }
    } catch (error) {
      setRetryMessage(error.message || 'Unable to check your connection. Please try again.');
    } finally {
      setRetrying(false);
    }
  };

  return (
    <AppBackground variant="home" style={StyleSheet.absoluteFill}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.container}>
        <View style={styles.iconCircle}>
          <MaterialCommunityIcons
            name="transmission-tower-off"
            size={76}
            color={theme.navy}
          />
        </View>
        <Text style={styles.title}>No Internet Connection</Text>
        <Text style={styles.message}>
          Please check your internet connection and try again.
        </Text>
        {retryMessage ? (
          <Text accessibilityRole="alert" style={styles.retryMessage}>
            {retryMessage}
          </Text>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: retrying }}
          disabled={retrying}
          onPress={retryConnection}
          style={({ pressed }) => [styles.retryButton, pressed && styles.buttonPressed]}
        >
          <Text style={styles.retryLabel}>{retrying ? 'Checking…' : 'Try Again'}</Text>
        </Pressable>
      </View>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  iconCircle: {
    width: 144,
    height: 144,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 72,
    backgroundColor: 'rgba(255,255,255,0.58)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.9)',
  },
  title: {
    marginTop: 24,
    color: theme.navy,
    fontSize: 25,
    textAlign: 'center',
    fontFamily: typography.fontFamily.bold,
  },
  message: {
    marginTop: 10,
    color: theme.muted,
    fontSize: 16,
    lineHeight: 23,
    textAlign: 'center',
    fontFamily: typography.fontFamily.regular,
  },
  retryMessage: {
    marginTop: 12,
    color: '#A22F3D',
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    fontFamily: typography.fontFamily.semiBold,
  },
  retryButton: {
    minWidth: 170,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 26,
    paddingHorizontal: 24,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.9)',
    backgroundColor: theme.teal,
  },
  buttonPressed: {
    opacity: 0.84,
  },
  retryLabel: {
    color: '#FFFFFF',
    fontSize: 17,
    fontFamily: typography.fontFamily.bold,
  },
});
