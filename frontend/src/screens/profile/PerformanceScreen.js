import { useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  View,
} from 'react-native';
import Text from '../../components/AppText';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AppBackground from '../../components/AppBackground';
import BottomNav from '../../components/BottomNav';
import GlassCard, { glassCardEffects, theme } from '../../components/GlassCard';
import SubjectPerformanceCard from '../../components/SubjectPerformanceCard';
import typography from '../../theme/typography';
import { getSubjectKey, SUBJECT_CARDS } from '../../data/subjectCards';

function parsePercent(value) {
  const percent = Number.parseFloat(String(value ?? ''));
  return Number.isFinite(percent) ? Math.max(0, Math.min(100, percent)) : null;
}

function getAttemptSubjects(attempt) {
  const result = attempt.result && typeof attempt.result === 'object' ? attempt.result : {};
  if (Array.isArray(result.subjects) && result.subjects.length) {
    return result.subjects.filter((subject) => subject && typeof subject === 'object');
  }

  const title = String(attempt.title || result.testTitle || '');
  const match = title.match(/^(.+?)\s*[·•]\s*Subject-wise Test$/i);
  if (!match) return [];

  const score = Number(result.score ?? attempt.score);
  const total = Number(result.total ?? attempt.totalMarks ?? attempt.total);
  if (!Number.isFinite(score) || !Number.isFinite(total) || total <= 0) return [];
  return [{ name: match[1], percent: (score / total) * 100 }];
}

function buildSubjectPerformance(attempts) {
  const totals = new Map();

  attempts
    .filter((attempt) => attempt && attempt.status === 'completed')
    .forEach((attempt) => {
      const result = attempt.result && typeof attempt.result === 'object' ? attempt.result : {};
      const score = Number(result.score ?? attempt.score);
      const total = Number(result.total ?? attempt.totalMarks ?? attempt.total);
      const overallPercent = parsePercent(result.percentage ?? attempt.percentage) ??
        (Number.isFinite(score) && Number.isFinite(total) && total > 0
          ? (score / total) * 100
          : null);

      getAttemptSubjects(attempt).forEach((subject) => {
        const name = typeof subject?.name === 'string' ? subject.name.trim() : '';
        const percent = parsePercent(subject.percent) ?? overallPercent;
        if (!name || percent === null) return;

        const key = getSubjectKey(name);
        const catalogSubject = SUBJECT_CARDS.find((item) => item.key === key);
        const current = totals.get(key) || {
          name: catalogSubject?.name || name,
          sum: 0,
          count: 0,
        };
        current.sum += percent;
        current.count += 1;
        totals.set(key, current);
      });
    });

  return [...totals.values()]
    .map(({ name, sum, count }) => ({
      name,
      percent: Math.round((sum / count) * 10) / 10,
    }))
    .sort((left, right) => left.name.localeCompare(right.name));
}

export default function PerformanceScreen({
  attempts = [],
  loading = false,
  loadError = null,
  onBack,
  onNavigate,
  onNotificationPress,
}) {
  const insets = useSafeAreaInsets();
  const subjects = useMemo(() => buildSubjectPerformance(attempts), [attempts]);

  return (
    <AppBackground variant="attempts">
      <StatusBar barStyle="dark-content" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 16,
            paddingBottom: insets.bottom + 120,
          },
        ]}
      >
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to Profile"
            hitSlop={10}
            onPress={onBack}
            style={styles.backButton}
          >
            <Feather name="chevron-left" size={30} color={theme.navy} />
          </Pressable>
          <Text style={styles.title}>Performance</Text>
          <View style={styles.headerSpacer} />
        </View>

        <Text style={styles.sectionTitle}>Subject Performance</Text>
        <Text style={styles.subtitle}>Average scores from your completed assessments</Text>

        {loading ? (
          <View style={styles.state}>
            <ActivityIndicator color={theme.navy} />
            <Text style={styles.stateText}>Loading your performance…</Text>
          </View>
        ) : loadError ? (
          <GlassCard {...glassCardEffects} radius={24} contentStyle={styles.messageCard}>
            <Text style={styles.messageTitle}>Performance unavailable</Text>
            <Text style={styles.stateText}>
              The app couldn’t load your saved assessment results. Please restart the app and try again.
            </Text>
          </GlassCard>
        ) : subjects.length ? (
          <SubjectPerformanceCard subjects={subjects} />
        ) : (
          <GlassCard {...glassCardEffects} radius={24} contentStyle={styles.messageCard}>
            <Feather name="trending-up" size={34} color={theme.teal} />
            <Text style={styles.messageTitle}>No subject performance yet</Text>
            <Text style={styles.stateText}>
              Complete an assessment to see your scores by subject here.
            </Text>
          </GlassCard>
        )}
      </ScrollView>

      <BottomNav
        active="profile"
        onNavigate={onNavigate}
        onNotificationPress={onNotificationPress}
      />
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    paddingHorizontal: 22,
  },
  header: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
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
    fontSize: 28,
    textAlign: 'center',
    fontFamily: typography.fontFamily.bold,
  },
  headerSpacer: {
    width: 44,
  },
  sectionTitle: {
    color: theme.navy,
    fontSize: 20,
    fontFamily: typography.fontFamily.bold,
  },
  subtitle: {
    marginTop: 4,
    marginBottom: 14,
    color: theme.muted,
    fontSize: 14,
    fontFamily: typography.fontFamily.regular,
  },
  state: {
    minHeight: 140,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateText: {
    marginTop: 8,
    color: theme.muted,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    fontFamily: typography.fontFamily.regular,
  },
  messageCard: {
    alignItems: 'center',
    padding: 22,
  },
  messageTitle: {
    marginTop: 10,
    color: theme.navy,
    fontSize: 18,
    textAlign: 'center',
    fontFamily: typography.fontFamily.bold,
  },
});
