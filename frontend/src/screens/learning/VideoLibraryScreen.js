import { useMemo, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import typography from '../../theme/typography';
import BottomNav from '../../components/BottomNav';
import GlassCard, { glassCardEffects, theme } from '../../components/GlassCard';
import AppBackground from '../../components/AppBackground';
import { getSubjectKey, SUBJECT_CARDS } from '../../data/subjectCards';

const VIDEO_COUNTS = {
  anatomy: 12,
  physiology: 10,
  biochemistry: 8,
  microbiology: 9,
  pathology: 11,
  pharmacology: 14,
  forensicmedicine: 0,
  psm: 0,
  ophthalmology: 0,
  ent: 0,
  internalmedicine: 0,
  surgery: 7,
  obsgyne: 0,
  pediatrics: 0,
  anesthesia: 0,
  dermatology: 0,
  psychiatry: 0,
  orthopedics: 0,
  radiology: 6,
};

const VIDEO_SUBJECT_ORDER = [
  'anatomy',
  'physiology',
  'biochemistry',
  'microbiology',
  'pathology',
  'pharmacology',
  'forensicmedicine',
  'psm',
  'ophthalmology',
  'ent',
  'internalmedicine',
  'surgery',
  'obsgyne',
  'pediatrics',
  'anesthesia',
  'dermatology',
  'psychiatry',
  'orthopedics',
  'radiology',
];

const SUBJECTS = [...SUBJECT_CARDS]
  .sort((left, right) => VIDEO_SUBJECT_ORDER.indexOf(left.key) - VIDEO_SUBJECT_ORDER.indexOf(right.key))
  .map((subject) => ({
    ...subject,
    count: VIDEO_COUNTS[getSubjectKey(subject.key)] ?? 0,
  }));

const SIDE = 20;
const GAP = 10;

function VideoSubjectCard({ subject, width, onPress }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${subject.name}, ${subject.count} videos`}
      onPress={() => onPress?.(subject)}
      style={({ pressed }) => [
        styles.subjectCardPressable,
        { width },
        pressed && styles.cardPressed,
      ]}
    >
      <GlassCard
        {...glassCardEffects}
        style={styles.subjectCard}
        contentStyle={styles.subjectCardContent}
        radius={24}
      >
        <View style={styles.subjectImageTile}>
          <Image
            source={subject.image}
            resizeMode="contain"
            style={styles.subjectImage}
          />
        </View>
        <Text numberOfLines={2} style={styles.subjectName}>
          {subject.name}
        </Text>
        <Text style={styles.videoCount}>{subject.count} Videos</Text>
        <Feather name="chevron-right" size={24} color={theme.muted} style={styles.cardChevron} />
      </GlassCard>
    </Pressable>
  );
}

export default function VideoLibraryScreen({
  onBack,
  onNavigate,
  onNotificationPress,
  onOpenSubject,
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [searchQuery, setSearchQuery] = useState('');
  const cardWidth = (width - SIDE * 2 - GAP) / 2;
  const visibleSubjects = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return query
      ? SUBJECTS.filter((subject) => subject.name.toLowerCase().includes(query))
      : SUBJECTS;
  }, [searchQuery]);

  return (
    <AppBackground variant="videos">
      <StatusBar barStyle="dark-content" />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back to Home"
        hitSlop={12}
        onPress={onBack}
        style={[styles.backButton, { top: insets.top + 20 }]}
      >
        <Feather name="chevron-left" size={34} color={theme.navy} />
      </Pressable>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 28,
            paddingBottom: insets.bottom + 130,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.heading}>Video Library</Text>
        <Text style={styles.subtitle}>Study videos by subject</Text>

        <GlassCard
          {...glassCardEffects}
          radius={26}
          style={styles.searchCard}
          contentStyle={styles.searchBar}
        >
          <Feather name="search" size={24} color="#1E9BD0" />
          <TextInput
            accessibilityLabel="Search subjects or videos"
            autoCapitalize="none"
            onChangeText={setSearchQuery}
            placeholder="Search subjects or videos"
            placeholderTextColor="#4F86B5"
            returnKeyType="search"
            style={styles.searchInput}
            value={searchQuery}
          />
          {searchQuery ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              onPress={() => setSearchQuery('')}
              hitSlop={8}
            >
              <Text style={styles.clearSearch}>×</Text>
            </Pressable>
          ) : null}
        </GlassCard>

        {visibleSubjects.length ? (
          <View style={styles.subjectGrid}>
            {visibleSubjects.map((subject) => (
              <VideoSubjectCard
                key={subject.key}
                subject={subject}
                width={cardWidth}
                onPress={onOpenSubject}
              />
            ))}
          </View>
        ) : (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateTitle}>No subjects found</Text>
            <Text style={styles.emptyStateMessage}>Try a different search.</Text>
          </View>
        )}
      </ScrollView>

      <BottomNav
        active="videos"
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
  backButton: {
    position: 'absolute',
    left: 14,
    zIndex: 5,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: {
    color: theme.navy,
    fontSize: 32,
    lineHeight: 40,
    textAlign: 'center',
    fontFamily: typography.fontFamily.bold,
  },
  subtitle: {
    marginTop: 2,
    color: theme.navy,
    fontSize: 16,
    lineHeight: 22,
    textAlign: 'center',
    fontFamily: typography.fontFamily.regular,
  },
  searchCard: {
    marginTop: 18,
  },
  searchBar: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 0,
    color: theme.navy,
    fontSize: 16,
    fontFamily: typography.fontFamily.regular,
  },
  clearSearch: {
    color: theme.muted,
    fontSize: 25,
    fontFamily: typography.fontFamily.medium,
  },
  subjectGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GAP,
    marginTop: GAP + 2,
  },
  subjectCardPressable: {
    flexShrink: 0,
  },
  cardPressed: {
    opacity: 0.9,
  },
  subjectCard: {
  },
  subjectCardContent: {
    minHeight: 196,
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 10,
  },
  subjectImageTile: {
    width: 108,
    height: 108,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subjectImage: {
    width: 104,
    height: 104,
  },
  subjectName: {
    marginTop: 6,
    color: theme.navy,
    fontSize: 17,
    lineHeight: 20,
    textAlign: 'center',
    fontFamily: typography.fontFamily.bold,
  },
  videoCount: {
    marginTop: 1,
    color: '#3F7FB0',
    fontSize: 14,
    textAlign: 'center',
    fontFamily: typography.fontFamily.regular,
  },
  cardChevron: {
    position: 'absolute',
    right: 12,
    bottom: 12,
  },
  emptyState: {
    minHeight: 140,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyStateTitle: {
    color: theme.navy,
    fontSize: 18,
    fontFamily: typography.fontFamily.semiBold,
  },
  emptyStateMessage: {
    marginTop: 6,
    color: theme.muted,
    fontSize: 15,
    fontFamily: typography.fontFamily.regular,
  },
});
