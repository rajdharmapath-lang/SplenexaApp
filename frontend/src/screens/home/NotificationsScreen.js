import { Pressable, ScrollView, StatusBar, StyleSheet, View } from 'react-native';
import Text from '../../components/AppText';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import typography from '../../theme/typography';
import BottomNav from '../../components/BottomNav';
import AppBackground from '../../components/AppBackground';
import { theme } from '../../components/GlassCard';

export default function NotificationsScreen({
  onBack,
  onNavigate,
  onNotificationPress,
}) {
  const insets = useSafeAreaInsets();

  return (
    <AppBackground variant="notifications">
      <StatusBar barStyle="dark-content" />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 16,
            paddingBottom: insets.bottom + 120,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to Home"
            hitSlop={10}
            onPress={onBack}
            style={styles.backButton}
          >
            <Feather name="chevron-left" size={32} color={theme.navy} />
          </Pressable>
          <Text style={styles.title}>Notifications</Text>
          <View style={styles.headerSpacer} />
        </View>

        <View style={styles.emptyState}>
          <View style={styles.emptyIcon}>
            <Feather name="bell" size={30} color="#1A8FE8" />
          </View>
          <Text style={styles.emptyTitle}>You&apos;re all caught up</Text>
          <Text style={styles.emptyMessage}>
            New announcements and updates will appear here.
          </Text>
        </View>
      </ScrollView>

      <BottomNav
        active="notifications"
        onNavigate={onNavigate}
        onNotificationPress={onNotificationPress}
      />
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  background: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 22,
  },
  header: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  backButton: {
    width: 44,
    height: 48,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    color: theme.navy,
    fontSize: 30,
    lineHeight: 38,
    textAlign: 'center',
    fontFamily: typography.fontFamily.bold,
  },
  headerSpacer: {
    width: 44,
  },
  emptyState: {
    flexGrow: 1,
    minHeight: 280,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    marginTop: 14,
  },
  emptyIcon: {
    width: 68,
    height: 68,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 34,
    backgroundColor: 'rgba(150,210,245,0.40)',
  },
  emptyTitle: {
    marginTop: 18,
    color: theme.navy,
    fontSize: 18,
    lineHeight: 24,
    fontFamily: typography.fontFamily.bold,
    textAlign: 'center',
  },
  emptyMessage: {
    maxWidth: 260,
    marginTop: 6,
    color: theme.muted,
    fontSize: 14,
    lineHeight: 20,
    fontFamily: typography.fontFamily.regular,
    textAlign: 'center',
  },
});
