import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import Text from './AppText';
import MaskedView from '@react-native-masked-view/masked-view';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import GlassCard, { glassCardEffects, theme } from './GlassCard';
import typography from '../theme/typography';
import { searchMedicalStudyQuestion } from '../services/aiSearchService';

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
  const [aiQuestion, setAIQuestion] = useState('');
  const [aiAnswer, setAIAnswer] = useState(null);
  const [aiSearchError, setAISearchError] = useState('');
  const [aiSearchLoading, setAISearchLoading] = useState(false);
  const activeTests = active === 'tests' || active === 'testSeries';
  const navigate = (tab) => {
    if (onTabPress) {
      onTabPress(tab === 'testSeries' ? 'tests' : tab);
      return;
    }

    onNavigate?.(tab);
  };

  const submitAISearch = async () => {
    const question = aiQuestion.trim();
    if (!question || aiSearchLoading) return;
    setAISearchLoading(true);
    setAISearchError('');
    setAIAnswer(null);
    try {
      setAIAnswer(await searchMedicalStudyQuestion(question));
    } catch (error) {
      setAISearchError(error.message);
    } finally {
      setAISearchLoading(false);
    }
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
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.keyboardAvoiding}
          >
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
                  <Text style={styles.modalSubtitle}>Your medical study companion</Text>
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

              <ScrollView
                style={styles.aiConversation}
                contentContainerStyle={styles.aiConversationContent}
                keyboardShouldPersistTaps="handled"
              >
                {aiAnswer ? (
                  <>
                    <View style={styles.questionBubble}>
                      <Text style={styles.chatMessage}>{aiQuestion.trim()}</Text>
                    </View>
                    <View style={styles.chatBubble}>
                      <Text style={styles.answerLabel}>STUDY ANSWER</Text>
                      <Text style={styles.chatMessage}>{aiAnswer.answer}</Text>
                    </View>
                    <Text style={styles.modalFootnote}>{aiAnswer.disclaimer}</Text>
                  </>
                ) : (
                  <View style={styles.chatBubble}>
                    <Text style={styles.chatMessage}>
                      Ask a medicine or biomedical science question to get an explanation for your studies.
                    </Text>
                  </View>
                )}
                {aiSearchError ? (
                  <Text accessibilityRole="alert" style={styles.errorMessage}>
                    {aiSearchError}
                  </Text>
                ) : null}
              </ScrollView>

              <View style={styles.searchInputWrap}>
                <TextInput
                  accessibilityLabel="Ask a medical study question"
                  editable={!aiSearchLoading}
                  maxLength={1000}
                  multiline
                  onChangeText={setAIQuestion}
                  onSubmitEditing={submitAISearch}
                  placeholder="Search a medical study topic..."
                  placeholderTextColor={theme.muted}
                  returnKeyType="search"
                  style={styles.searchInput}
                  value={aiQuestion}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Search with AI"
                  accessibilityState={{ disabled: aiSearchLoading || !aiQuestion.trim(), busy: aiSearchLoading }}
                  disabled={aiSearchLoading || !aiQuestion.trim()}
                  onPress={submitAISearch}
                  style={({ pressed }) => [
                    styles.searchButton,
                    (aiSearchLoading || !aiQuestion.trim()) && styles.searchButtonDisabled,
                    pressed && styles.modalActionPressed,
                  ]}
                >
                  {aiSearchLoading
                    ? <ActivityIndicator size="small" color="#FFFFFF" />
                    : <Feather name="arrow-up" size={21} color="#FFFFFF" />}
                </Pressable>
              </View>
              <Text style={styles.disclaimerNote}>
                For study only. Verify important details; do not enter patient-identifying information.
              </Text>
            </GlassCard>
          </KeyboardAvoidingView>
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
  keyboardAvoiding: {
    width: '100%',
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
    maxHeight: '90%',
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
  questionBubble: {
    alignSelf: 'flex-end',
    maxWidth: '90%',
    marginTop: 16,
    padding: 14,
    borderRadius: 20,
    borderTopRightRadius: 6,
    backgroundColor: 'rgba(26,168,232,0.14)',
  },
  aiConversation: {
    maxHeight: 320,
    marginTop: 12,
  },
  aiConversationContent: {
    paddingBottom: 2,
  },
  answerLabel: {
    marginBottom: 8,
    color: theme.teal,
    fontSize: 11,
    letterSpacing: 0.8,
    fontFamily: typography.fontFamily.bold,
  },
  chatMessage: {
    color: theme.navy,
    fontSize: 16,
    lineHeight: 24,
    fontFamily: typography.fontFamily.regular,
  },
  errorMessage: {
    marginTop: 12,
    color: '#B42318',
    fontSize: 13,
    lineHeight: 19,
    fontFamily: typography.fontFamily.medium,
  },
  modalFootnote: {
    marginTop: 12,
    color: theme.muted,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    fontFamily: typography.fontFamily.regular,
  },
  searchInputWrap: {
    minHeight: 54,
    maxHeight: 116,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 16,
    paddingLeft: 15,
    paddingRight: 7,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.9)',
    backgroundColor: 'rgba(255,255,255,0.68)',
  },
  searchInput: {
    flex: 1,
    minHeight: 44,
    maxHeight: 104,
    paddingVertical: 11,
    color: theme.navy,
    fontSize: 15,
    lineHeight: 21,
    fontFamily: typography.fontFamily.regular,
  },
  searchButton: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 21,
    backgroundColor: theme.teal,
  },
  searchButtonDisabled: {
    opacity: 0.48,
  },
  disclaimerNote: {
    marginTop: 8,
    color: theme.muted,
    fontSize: 11,
    lineHeight: 16,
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
