import { StyleSheet, View } from 'react-native';
import Text from './AppText';
import { LinearGradient } from 'expo-linear-gradient';
import GlassCard, { glassCardEffects, theme } from './GlassCard';
import typography from '../theme/typography';

const PASS_MARK = 75;

function SubjectRow({ name, percent }) {
  const isBelowTarget = percent < PASS_MARK;
  const clampedPercent = Math.max(0, Math.min(100, percent));

  return (
    <View style={styles.subjectRow}>
      <Text style={styles.subjectName} numberOfLines={1}>{name}</Text>
      <View
        accessibilityRole="progressbar"
        accessibilityLabel={`${name} performance`}
        accessibilityValue={{ min: 0, max: 100, now: clampedPercent }}
        style={styles.barTrack}
      >
        <LinearGradient
          colors={isBelowTarget ? ['#FFAA14', '#FFD86A'] : ['#00B2D8', '#3FE8C0']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[styles.barFill, { width: `${clampedPercent}%` }]}
        />
      </View>
      <Text style={[styles.subjectPct, { color: isBelowTarget ? '#F2A100' : '#0F9AA8' }]}>
        {percent}%
      </Text>
    </View>
  );
}

export default function SubjectPerformanceCard({ subjects = [] }) {
  return (
    <GlassCard {...glassCardEffects} radius={26} contentStyle={styles.card}>
      {subjects.map((subject, index) => (
        <SubjectRow
          key={`${subject.name}-${index}`}
          name={subject.name}
          percent={subject.percent}
        />
      ))}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  subjectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  subjectName: {
    width: 106,
    fontFamily: typography.fontFamily.bold,
    fontSize: 15,
    color: theme.navy,
  },
  barTrack: {
    flex: 1,
    height: 10,
    borderRadius: 5,
    overflow: 'hidden',
    backgroundColor: 'rgba(150,205,230,0.35)',
    marginHorizontal: 8,
  },
  barFill: {
    height: 10,
    borderRadius: 5,
  },
  subjectPct: {
    width: 52,
    textAlign: 'right',
    fontFamily: typography.fontFamily.semiBold,
    fontSize: 14,
  },
});
