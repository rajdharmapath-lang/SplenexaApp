import { useState } from 'react';
import { Image,
  Modal,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import Text from './AppText';
import MaskedView from '@react-native-masked-view/masked-view';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import GlassCard, { glassCardEffects, theme } from './GlassCard';
import typography from '../theme/typography';

const ICON_SIZE = 34;
const CENTER_ICON_SIZE = 68;

function GradientIcon({ name, size = ICON_SIZE }) {
  return (
    <MaskedView
      style={{ width: size, height: size }}
      maskElement={
        <View style={styles.iconMask}>
          <Ionicons name={name} size={size} color="#000000" />
        </View>
      }
    >
      <LinearGradient colors={theme.accent} style={{ width: size, height: size }} />
    </MaskedView>
  );
}

function MCQIcon({ active }) {
  const Circle = active ? LinearGradient : View;

  return (
    <Circle
      {...(active ? { colors: theme.accent, start: { x: 0, y: 0 }, end: { x: 1, y: 1 } } : {})}
      style={[styles.mcqCircle, active ? styles.mcqCircleActive : styles.mcqCircleInactive]}
    >
      <Text style={[styles.mcqLabel, !active && styles.mcqLabelInactive]}>MCQ</Text>
    </Circle>
  );
}

function Underline({ style }) {
  return (
    <LinearGradient
      colors={theme.accent}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 0 }}
      style={[styles.underline, style]}
    />
  );
}

export default function BottomNav({
  active = 'home',
  onNavigate,
  onTabPress,
}) {
  const insets = useSafeAreaInsets();
  const [aiSearchVisible, setAISearchVisible] = useState(false);
  const activeTests = active === 'tests' || active === 'testSeries';
  const navigate = (tab) => {
    if (onTabPress) {
      onTabPress(tab === 'testSeries' ? 'tests' : tab);
      return;
    }

    onNavigate?.(tab);
  };
  return (
    <>
      <View
        pointerEvents="box-none"
        style={[styles.wrap, { bottom: insets.bottom + 12 }]}
      >
        <GlassCard
          {...glassCardEffects}
          radius={30}
          style={styles.card}
          contentStyle={styles.row}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: active === 'home' }}
            accessibilityLabel="Home"
            onPress={() => navigate('home')}
            style={({ pressed }) => [styles.item, pressed && styles.itemPressed]}
          >
            {active === 'home' ? (
              <GradientIcon name="home" />
            ) : (
              <Ionicons name="home-outline" size={ICON_SIZE} color={theme.teal} />
            )}
            {active === 'home' ? <Underline /> : null}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: active === 'videos' }}
            accessibilityLabel="Videos"
            onPress={() => navigate('videos')}
            style={({ pressed }) => [styles.item, pressed && styles.itemPressed]}
          >
            {active === 'videos' ? (
              <GradientIcon name="play-circle" />
            ) : (
              <Ionicons name="play-circle-outline" size={ICON_SIZE} color={theme.teal} />
            )}
            {active === 'videos' ? <Underline /> : null}
          </Pressable>

          <View style={styles.centerSpace} />

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: activeTests }}
            accessibilityLabel={activeTests ? 'Test Series, selected' : 'Test Series'}
            onPress={() => navigate('testSeries')}
            style={({ pressed }) => [styles.item, pressed && styles.itemPressed]}
          >
            <MCQIcon active={activeTests} />
            {activeTests ? <Underline /> : null}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: active === 'profile' }}
            accessibilityLabel="Profile"
            onPress={() => navigate('profile')}
            style={({ pressed }) => [styles.item, pressed && styles.itemPressed]}
          >
            {active === 'profile' ? (
              <GradientIcon name="person" />
            ) : (
              <Ionicons name="person-outline" size={ICON_SIZE} color={theme.teal} />
            )}
            {active === 'profile' ? <Underline /> : null}
          </Pressable>
        </GlassCard>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="AI Search"
          accessibilityState={{ expanded: aiSearchVisible }}
          onPress={() => setAISearchVisible(true)}
          style={styles.orbOuter}
        >
          <Image
            source={require('../assets/images/ai-button.png')}
            resizeMode="contain"
            style={styles.orbImage}
          />
        </Pressable>
      </View>

      <Modal
        animationType="fade"
        transparent
        visible={aiSearchVisible}
        onRequestClose={() => setAISearchVisible(false)}
        statusBarTranslucent
      >
        <View
          style={[
            styles.modalBackdrop,
            { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20 },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close AI Search popup"
            onPress={() => setAISearchVisible(false)}
            style={StyleSheet.absoluteFill}
          />
          <GlassCard
            {...glassCardEffects}
            radius={30}
            style={styles.modalCard}
            contentStyle={styles.modalContent}
          >
            <View style={styles.modalHeader}>
              <LinearGradient
                colors={theme.accent}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.aiAvatar}
              >
                <Ionicons name="sparkles" size={24} color="#FFFFFF" />
              </LinearGradient>
              <View style={styles.modalHeading}>
                <Text style={styles.modalTitle}>AI Search</Text>
                <Text style={styles.modalSubtitle}>Your study companion is on its way</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close"
                hitSlop={10}
                onPress={() => setAISearchVisible(false)}
                style={styles.closeButton}
              >
                <Feather name="x" size={21} color={theme.navy} />
              </Pressable>
            </View>

            <View style={styles.chatBubble}>
              <Text style={styles.chatMessage}>
                AI Search is coming soon! Get ready to explore your study topics and find helpful answers in a whole new way.
              </Text>
            </View>
            <Text style={styles.modalFootnote}>A smarter way to study is just around the corner.</Text>

            <Pressable
              accessibilityRole="button"
              onPress={() => setAISearchVisible(false)}
              style={({ pressed }) => [styles.modalAction, pressed && styles.modalActionPressed]}
            >
              <LinearGradient
                colors={theme.accent}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.modalActionGradient}
              >
                <Text style={styles.modalActionText}>Sounds exciting</Text>
                <Feather name="arrow-right" size={18} color="#FFFFFF" />
              </LinearGradient>
            </Pressable>
          </GlassCard>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  iconMask: {
    flex: 1,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mcqCircle: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: ICON_SIZE / 2,
  },
  mcqCircleActive: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.8)',
  },
  mcqCircleInactive: {
    borderWidth: 2,
    borderColor: theme.teal,
  },
  mcqLabel: {
    color: theme.navy,
    fontSize: 9,
    lineHeight: 12,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  mcqLabelInactive: {
    color: theme.teal,
  },
  wrap: {
    position: 'absolute',
    left: 12,
    right: 12,
    alignItems: 'center',
  },
  card: {
    width: '100%',
  },
  row: {
    height: 72,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 0,
  },
  item: {
    position: 'relative',
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemPressed: {
    opacity: 0.72,
    transform: [{ scale: 0.94 }],
  },
  underline: {
    position: 'absolute',
    bottom: -3,
    width: 32,
    height: 4,
    borderRadius: 2,
  },
  centerSpace: {
    width: 84,
  },
  orbOuter: {
    position: 'absolute',
    top: -14,
    width: CENTER_ICON_SIZE,
    height: CENTER_ICON_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbImage: {
    width: CENTER_ICON_SIZE,
    height: CENTER_ICON_SIZE,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    backgroundColor: 'rgba(10,18,70,0.5)',
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
  },
  modalContent: {
    padding: 22,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  aiAvatar: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
  },
  modalHeading: {
    flex: 1,
  },
  modalTitle: {
    color: theme.navy,
    fontSize: 22,
    fontFamily: typography.fontFamily.bold,
  },
  modalSubtitle: {
    marginTop: 2,
    color: theme.muted,
    fontSize: 13,
    fontFamily: typography.fontFamily.regular,
  },
  closeButton: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.55)',
  },
  chatBubble: {
    marginTop: 20,
    padding: 16,
    borderRadius: 22,
    borderTopLeftRadius: 6,
    backgroundColor: 'rgba(255,255,255,0.62)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.8)',
  },
  chatMessage: {
    color: theme.navy,
    fontSize: 16,
    lineHeight: 24,
    fontFamily: typography.fontFamily.regular,
  },
  modalFootnote: {
    marginTop: 12,
    color: theme.muted,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    fontFamily: typography.fontFamily.regular,
  },
  modalAction: {
    marginTop: 18,
    borderRadius: 24,
    overflow: 'hidden',
  },
  modalActionPressed: {
    opacity: 0.84,
  },
  modalActionGradient: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  modalActionText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: typography.fontFamily.bold,
  },
});
