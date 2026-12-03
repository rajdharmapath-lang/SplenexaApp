import { Pressable, StatusBar, StyleSheet, View } from 'react-native';
import Text from '../../components/AppText';
import { Feather } from '@expo/vector-icons';
import AppBackground from '../../components/AppBackground';
import { theme } from '../../components/GlassCard';
import typography from '../../theme/typography';

export default function PaymentOutcomeScreen({
  success,
  planName,
  durationMonths,
  message,
  onPrimaryAction,
  onSecondaryAction,
}) {
  const title = success ? 'Payment Successful' : 'Payment Failed';
  const details = success
    ? `${planName || 'Your plan'}${durationMonths ? ` (${durationMonths} months)` : ''} is now active.`
    : message || 'We could not complete your payment. Please try again.';

  return (
    <AppBackground variant={success ? 'paymentSuccess' : 'paymentFailed'}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.container}>
        <View style={[styles.iconCircle, success ? styles.successCircle : styles.failureCircle]}>
          <Feather
            name={success ? 'check' : 'x'}
            size={56}
            color={success ? '#168653' : '#B42332'}
          />
        </View>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.message}>{details}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={onPrimaryAction}
          style={({ pressed }) => [styles.primaryButton, pressed && styles.buttonPressed]}
        >
          <Text style={styles.primaryLabel}>{success ? 'Continue' : 'Try Payment Again'}</Text>
        </Pressable>
        {onSecondaryAction ? (
          <Pressable
            accessibilityRole="button"
            onPress={onSecondaryAction}
            style={({ pressed }) => [styles.secondaryButton, pressed && styles.buttonPressed]}
          >
            <Text style={styles.secondaryLabel}>Back to App</Text>
          </Pressable>
        ) : null}
      </View>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 30,
  },
  iconCircle: {
    width: 116,
    height: 116,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 58,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.95)',
  },
  successCircle: {
    backgroundColor: 'rgba(221,248,232,0.9)',
  },
  failureCircle: {
    backgroundColor: 'rgba(255,229,231,0.9)',
  },
  title: {
    marginTop: 24,
    color: theme.navy,
    fontSize: 27,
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
  primaryButton: {
    width: '100%',
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 28,
    paddingHorizontal: 18,
    borderRadius: 30,
    backgroundColor: theme.teal,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.9)',
  },
  primaryLabel: {
    color: '#FFFFFF',
    fontSize: 17,
    fontFamily: typography.fontFamily.bold,
  },
  secondaryButton: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    paddingHorizontal: 20,
  },
  secondaryLabel: {
    color: theme.navy,
    fontSize: 15,
    fontFamily: typography.fontFamily.semiBold,
  },
  buttonPressed: {
    opacity: 0.82,
  },
});
