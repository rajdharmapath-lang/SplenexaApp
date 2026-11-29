import {
  Image,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import typography from '../../theme/typography';
import BottomNav from '../../components/BottomNav';
import AppBackground from '../../components/AppBackground';
import GlassCard, { glassCardEffects, theme } from '../../components/GlassCard';

const SUBJECTS = [
  { key: 'anatomy', title: 'Anatomy', image: require('../../assets/images/subjects/Anatomy.png') },
  { key: 'physiology', title: 'Physiology', image: require('../../assets/images/subjects/Physiology.png') },
  { key: 'biochemistry', title: 'Biochemistry', image: require('../../assets/images/subjects/Biochemistry.png') },
  { key: 'radiology', title: 'Radiology', image: require('../../assets/images/subjects/Radiology.png') },
  { key: 'pharmacology', title: 'Pharmacology', image: require('../../assets/images/subjects/Pharmacology.png') },
  { key: 'pathology', title: 'Pathology', image: require('../../assets/images/subjects/Pathology.png') },
  { key: 'microbiology', title: 'Microbiology', image: require('../../assets/images/subjects/Microbiology.png') },
  { key: 'surgery', title: 'Surgery', image: require('../../assets/images/subjects/Surgery.png') },
  { key: 'psm', title: 'PSM', image: require('../../assets/images/subjects/PSM.png') },
  { key: 'internal-medicine', title: 'Internal Medicine', image: require('../../assets/images/subjects/Internal Medicine.png') },
  { key: 'obs-gyne', title: 'Obs-Gyne', image: require('../../assets/images/subjects/Obs-Gyne.png') },
  { key: 'ophthalmology', title: 'Ophthalmology', image: require('../../assets/images/subjects/Ophthalmology.png') },
  { key: 'orthopedics', title: 'Orthopedics', image: require('../../assets/images/subjects/Orthopedics.png') },
  { key: 'pediatrics', title: 'Pediatrics', image: require('../../assets/images/subjects/Pediatrics.png') },
  { key: 'forensic-medicine', title: 'Forensic Medicine', image: require('../../assets/images/subjects/Forensic Medicine.png') },
  { key: 'ent', title: 'ENT', image: require('../../assets/images/subjects/ENT.png') },
  { key: 'psychiatry', title: 'Psychiatry', image: require('../../assets/images/subjects/Psychiatry.png') },
  { key: 'anesthesia', title: 'Anesthesia', image: require('../../assets/images/subjects/Anesthesia.png') },
  { key: 'dermatology', title: 'Dermatology', image: require('../../assets/images/subjects/Dermatology.png') },
];

const SIDE = 22;
const GAP = 12;

function SubjectCard({ item, width, hasProductAccess, onPress }) {
  const isPaid = String(item.accessType || 'Paid').toLowerCase() !== 'free';
  const isLocked = isPaid && !hasProductAccess;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.title}${isPaid ? `, ${isLocked ? 'locked' : 'unlocked'}` : ''}`}
      onPress={() => onPress?.(item)}
      style={({ pressed }) => [styles.subjectCardPressable, { width, opacity: pressed ? 0.9 : 1 }]}
    >
      <GlassCard
        {...glassCardEffects}
        radius={26}
        style={styles.subjectCard}
        contentStyle={{ height: width }}
      >
        <Image source={item.image} resizeMode="contain" style={styles.subjectImage} />
        {isPaid ? (
          <View style={styles.accessStatus}>
            <Feather
              name={isLocked ? 'lock' : 'unlock'}
              size={15}
              color={isLocked ? theme.muted : theme.teal}
            />
          </View>
        ) : null}
        <Text style={styles.subjectLabel} numberOfLines={1}>
          {item.title}
        </Text>
      </GlassCard>
    </Pressable>
  );
}

export default function ImageBankScreen({
  onBack,
  onNavigate,
  onNotificationPress,
  hasProductAccess = false,
  onOpenSubject,
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const cardWidth = (width - SIDE * 2 - GAP) / 2;

  return (
    <AppBackground variant="imageBank">
      <StatusBar barStyle="dark-content" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 16,
            paddingBottom: insets.bottom + 130,
          },
        ]}
      >
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            hitSlop={10}
            onPress={onBack}
            style={styles.backButton}
          >
            <Feather name="chevron-left" size={30} color={theme.navy} />
          </Pressable>
          <Text style={styles.title}>Image Bank</Text>
          <View style={styles.headerSpacer} />
        </View>

        <View style={styles.grid}>
          {SUBJECTS.map((item) => (
            <SubjectCard
              key={item.key}
              item={item}
              width={cardWidth}
              hasProductAccess={hasProductAccess}
              onPress={onOpenSubject}
            />
          ))}
        </View>
      </ScrollView>

      <BottomNav
        active="home"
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
    paddingHorizontal: SIDE,
  },
  header: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 22,
  },
  backButton: {
    width: 44,
    height: 48,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  headerSpacer: {
    width: 44,
  },
  title: {
    flex: 1,
    marginBottom: 0,
    color: theme.navy,
    fontSize: 32,
    textAlign: 'center',
    fontFamily: typography.fontFamily.bold,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GAP,
  },
  subjectCardPressable: {
    flexShrink: 0,
  },
  subjectCard: {
    flex: 1,
  },
  subjectImage: {
    position: 'absolute',
    top: 9.2,
    left: 9.2,
    right: 9.2,
    bottom: 43.7,
    width: undefined,
    height: undefined,
  },
  accessStatus: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.78)',
  },
  subjectLabel: {
    position: 'absolute',
    left: 8,
    right: 8,
    bottom: 10,
    color: theme.navy,
    fontSize: 17,
    textAlign: 'center',
    fontFamily: typography.fontFamily.bold,
  },
});
