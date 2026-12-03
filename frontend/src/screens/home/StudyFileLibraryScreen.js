import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import Text from '../../components/AppText';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Text as SvgText } from 'react-native-svg';
import typography from '../../theme/typography';
import BottomNav from '../../components/BottomNav';
import AppBackground from '../../components/AppBackground';
import GlassCard, { glassCardEffects, theme } from '../../components/GlassCard';
import { getSubjectKey, SUBJECT_CARDS } from '../../data/subjectCards';
import { fetchStudyFiles } from '../../services/studyFileService';

function formatFileSize(fileSize) {
  if (!Number.isFinite(fileSize) || fileSize <= 0) return '';
  return fileSize >= 1024 * 1024
    ? `${(fileSize / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(fileSize / 1024))} KB`;
}

function PdfSubjectIcon() {
  return (
    <Svg width={54} height={60} viewBox="0 0 72 80">
      <Path
        d="M18 5h24l14 14v51H18z M42 5v14h14 M26 34h21 M26 43h21"
        fill="none"
        stroke={theme.navy}
        strokeWidth={3.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <SvgText
        x="37"
        y="62"
        fill={theme.navy}
        fontSize="13"
        fontWeight="700"
        textAnchor="middle"
      >
        PDF
      </SvgText>
    </Svg>
  );
}

export default function StudyFileLibraryScreen({
  areaType,
  title,
  subtitle,
  hasProductAccess = false,
  onBack,
  onNavigate,
  onNotificationPress,
  onOpenSubject,
  onOpenFile,
}) {
  const insets = useSafeAreaInsets();
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    fetchStudyFiles(areaType)
      .then((result) => {
        if (active) setFiles(result);
      })
      .catch((error) => {
        if (active) setLoadError(error.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [areaType, reloadKey]);

  const visibleSubjects = useMemo(() => {
    const query = search.trim().toLowerCase();
    const subjectsByKey = new Map(SUBJECT_CARDS.map(({ key, name }) => [key, name]));
    files.forEach((file) => {
      const key = getSubjectKey(file.subject);
      if (!subjectsByKey.has(key)) subjectsByKey.set(key, file.subject);
    });
    return [...subjectsByKey.values()]
      .filter((subject) => !query || subject.toLowerCase().includes(query))
      .sort((left, right) => left.localeCompare(right));
  }, [files, search]);

  const visibleFiles = useMemo(() => files
    .filter((file) => getSubjectKey(file.subject) === getSubjectKey(selectedSubject))
    .filter((file) => !search.trim() || file.materialTitle.toLowerCase().includes(search.trim().toLowerCase())),
  [files, search, selectedSubject]);

  const openSubject = useCallback((subject) => {
    onOpenSubject?.({ name: subject, accessType: 'Paid' });
    setSelectedSubject(subject);
    setSearch('');
  }, [onOpenSubject]);

  return (
    <AppBackground variant={areaType === 'pdf' ? 'pdf' : 'imageBank'}>
      <StatusBar barStyle="dark-content" />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 130 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={selectedSubject ? 'Back to subjects' : 'Back to Home'}
            hitSlop={10}
            onPress={() => selectedSubject ? setSelectedSubject(null) : onBack?.()}
            style={styles.backButton}
          >
            <Feather name="chevron-left" size={30} color={theme.navy} />
          </Pressable>
          <View style={styles.headingGroup}>
            <Text style={styles.title}>{selectedSubject || title}</Text>
            <Text style={styles.subtitle}>{selectedSubject ? 'Study materials' : subtitle}</Text>
          </View>
          <View style={styles.headerSpacer} />
        </View>

        <GlassCard {...glassCardEffects} radius={18} contentStyle={styles.searchBar}>
          <TextInput
            accessibilityLabel={selectedSubject ? 'Search files' : 'Search subjects'}
            autoCapitalize="none"
            onChangeText={setSearch}
            placeholder={selectedSubject ? 'Search files' : 'Search subjects'}
            placeholderTextColor={theme.muted}
            returnKeyType="search"
            style={styles.searchInput}
            value={search}
          />
        </GlassCard>

        {loading ? (
          <View style={styles.state}>
            <ActivityIndicator color={theme.navy} />
            <Text style={styles.stateText}>Loading study files…</Text>
          </View>
        ) : loadError ? (
          <View style={styles.state}>
            <Text style={styles.stateTitle}>Unable to load files</Text>
            <Text style={styles.stateText}>{loadError}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => setReloadKey((key) => key + 1)}
              style={styles.retryButton}
            >
              <Text style={styles.retryLabel}>Try again</Text>
            </Pressable>
          </View>
        ) : selectedSubject ? (
          visibleFiles.length ? (
            <View style={styles.list}>
              {visibleFiles.map((file) => {
                const fileSize = formatFileSize(file.fileSize);
                const isFree = file.accessType === 'Free';
                const isUnlocked = isFree || hasProductAccess;
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${file.materialTitle}${isFree || hasProductAccess ? '' : ', locked, payment required'}`}
                    key={file.id}
                    onPress={() => onOpenFile?.(file)}
                    style={({ pressed }) => [styles.filePressable, { opacity: pressed ? 0.88 : 1 }]}
                  >
                    <GlassCard {...glassCardEffects} radius={20} contentStyle={styles.fileCard}>
                      <View style={styles.fileIcon}>
                        {file.mimeType === 'application/pdf'
                          ? <Ionicons name="document-text-outline" size={25} color={theme.navy} />
                          : <Feather name="image" size={24} color={theme.navy} />}
                      </View>
                      <View style={styles.fileInfo}>
                        <Text style={styles.fileTitle}>{file.materialTitle}</Text>
                        {file.description ? (
                          <Text numberOfLines={2} style={styles.fileDescription}>{file.description}</Text>
                        ) : null}
                        {file.instructor || fileSize ? (
                          <View style={styles.fileMetaRow}>
                            <View style={styles.instructorCopy}>
                              {file.instructor ? (
                                <>
                                  <Text numberOfLines={1} style={styles.instructorName}>
                                    {file.instructor}
                                  </Text>
                                  <Text style={styles.instructorLabel}>Instructor</Text>
                                </>
                              ) : null}
                            </View>
                            {fileSize ? <Text style={styles.fileMeta}>{fileSize}</Text> : null}
                          </View>
                        ) : null}
                      </View>
                      <View style={styles.fileActions}>
                        <Feather
                          name={isUnlocked ? 'unlock' : 'lock'}
                          size={16}
                          color={isUnlocked ? theme.teal : theme.muted}
                        />
                        <Feather name="chevron-right" size={20} color={theme.muted} />
                      </View>
                    </GlassCard>
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <View style={styles.state}>
              <Text style={styles.stateTitle}>No files found</Text>
              <Text style={styles.stateText}>Try another title or go back to subjects.</Text>
            </View>
          )
        ) : visibleSubjects.length ? (
          <View style={styles.subjectGrid}>
            {visibleSubjects.map((subject) => {
              const subjectKey = getSubjectKey(subject);
              const count = files.filter((file) => getSubjectKey(file.subject) === subjectKey).length;
              const subjectImage = SUBJECT_CARDS.find((card) => card.key === subjectKey)?.image;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${subject}, ${count} files`}
                  key={subject}
                  onPress={() => openSubject(subject)}
                  style={({ pressed }) => [
                    styles.subjectPressable,
                    { opacity: pressed ? 0.9 : 1 },
                  ]}
                >
                  <GlassCard {...glassCardEffects} radius={22} contentStyle={styles.subjectCard}>
                    <View style={styles.subjectVisual}>
                      {areaType === 'image_bank' && subjectImage ? (
                        <Image
                          source={subjectImage}
                          resizeMode="contain"
                          style={styles.subjectImage}
                        />
                      ) : (
                        <View style={styles.subjectIconTile}>
                          {areaType === 'pdf' ? (
                            <PdfSubjectIcon />
                          ) : (
                            <Feather name="image" size={32} color={theme.navy} />
                          )}
                        </View>
                      )}
                    </View>
                    <Text numberOfLines={2} style={styles.subjectName}>{subject}</Text>
                    <Text style={styles.subjectCount}>{count} {count === 1 ? 'file' : 'files'}</Text>
                  </GlassCard>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <View style={styles.state}>
            <Text style={styles.stateTitle}>No files available yet</Text>
            <Text style={styles.stateText}>Published study materials will appear here.</Text>
          </View>
        )}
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
  content: {
    paddingHorizontal: 24,
    gap: 16,
  },
  header: {
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    width: 44,
    height: 48,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  headingGroup: {
    flex: 1,
    alignItems: 'center',
  },
  title: {
    color: theme.navy,
    fontSize: 26,
    textAlign: 'center',
    fontFamily: typography.fontFamily.bold,
  },
  subtitle: {
    marginTop: 2,
    color: theme.muted,
    fontSize: 14,
    fontFamily: typography.fontFamily.regular,
  },
  headerSpacer: {
    width: 44,
  },
  searchBar: {
    minHeight: 50,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  searchInput: {
    color: theme.navy,
    fontSize: 16,
    fontFamily: typography.fontFamily.regular,
  },
  subjectGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  subjectPressable: {
    width: '48%',
    minWidth: '47%',
  },
  subjectCard: {
    minHeight: 190,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
  },
  subjectVisual: {
    width: 108,
    height: 108,
    marginBottom: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subjectIconTile: {
    width: 108,
    height: 108,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  subjectImage: {
    width: 104,
    height: 104,
  },
  subjectName: {
    color: theme.navy,
    fontSize: 16,
    textAlign: 'center',
    fontFamily: typography.fontFamily.bold,
  },
  subjectCount: {
    marginTop: 4,
    color: theme.muted,
    fontSize: 13,
    fontFamily: typography.fontFamily.regular,
  },
  list: {
    gap: 12,
  },
  filePressable: {
    width: '100%',
  },
  fileCard: {
    minHeight: 94,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 12,
  },
  fileIcon: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: 'rgba(170,220,245,0.35)',
  },
  fileInfo: {
    flex: 1,
  },
  fileActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fileTitle: {
    color: theme.navy,
    fontSize: 16,
    fontFamily: typography.fontFamily.bold,
  },
  fileDescription: {
    marginTop: 4,
    color: theme.muted,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: typography.fontFamily.regular,
  },
  fileMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 5,
  },
  instructorCopy: {
    flex: 1,
  },
  instructorName: {
    color: theme.navy,
    fontSize: 13,
    fontFamily: typography.fontFamily.semiBold,
  },
  instructorLabel: {
    marginTop: 1,
    color: theme.muted,
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
  },
  fileMeta: {
    color: theme.muted,
    fontSize: 12,
    fontFamily: typography.fontFamily.regular,
  },
  state: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 36,
    gap: 10,
  },
  stateTitle: {
    color: theme.navy,
    fontSize: 18,
    textAlign: 'center',
    fontFamily: typography.fontFamily.bold,
  },
  stateText: {
    color: theme.muted,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    fontFamily: typography.fontFamily.regular,
  },
  retryButton: {
    marginTop: 8,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 16,
    backgroundColor: theme.navy,
  },
  retryLabel: {
    color: '#fff',
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
  },
});
