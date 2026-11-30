import { useEffect, useMemo, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import typography from '../../theme/typography';
import BottomNav from '../../components/BottomNav';
import GlassCard, { glassCardEffects } from '../../components/GlassCard';
import AppBackground from '../../components/AppBackground';
import QuestionScreen from './QuestionScreen';
import GrandTestResultScreen from './GrandTestResultScreen';
import { fetchQuestionBank } from '../../services/questionBankService';

const SUBJECT_ICONS = {
  anatomy: require('../../assets/images/subjects/icons/anatomy.png'),
  anesthesia: require('../../assets/images/subjects/icons/anesthesia.png'),
  biochemistry: require('../../assets/images/subjects/icons/biochemistry.png'),
  dermatology: require('../../assets/images/subjects/icons/dermatology.png'),
  ent: require('../../assets/images/subjects/icons/ent.png'),
  'forensic-medicine': require('../../assets/images/subjects/icons/forensic-medicine.png'),
  'internal-medicine': require('../../assets/images/subjects/icons/internal-medicine.png'),
  microbiology: require('../../assets/images/subjects/icons/microbiology.png'),
  'obs-gyne': require('../../assets/images/subjects/icons/obs-gyne.png'),
  ophthalmology: require('../../assets/images/subjects/icons/ophthalmology.png'),
  orthopedics: require('../../assets/images/subjects/icons/orthopedics.png'),
  pathology: require('../../assets/images/subjects/icons/pathology.png'),
  pediatrics: require('../../assets/images/subjects/icons/pediatrics.png'),
  pharmacology: require('../../assets/images/subjects/icons/pharmacology.png'),
  physiology: require('../../assets/images/subjects/icons/physiology.png'),
  psm: require('../../assets/images/subjects/icons/psm.png'),
  psychiatry: require('../../assets/images/subjects/icons/psychiatry.png'),
  radiology: require('../../assets/images/subjects/icons/radiology.png'),
  surgery: require('../../assets/images/subjects/icons/surgery.png'),
};

function stripHtml(value) {
  return String(value || '')
    .replace(/<br\s*\/?>|<\/(?:p|div|li|h[1-6])\s*>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function getImageUri(html) {
  const match = /<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/i.exec(String(html || ''));
  return match?.[1] || null;
}

function formatDateTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  const datePart = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
  const timePart = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);
  return `${datePart} · ${timePart}`;
}

function formatDuration(minutes) {
  const totalMinutes = Number(minutes);
  if (!Number.isFinite(totalMinutes) || totalMinutes <= 0) return 'Not set';
  return `${totalMinutes} ${totalMinutes === 1 ? 'Minute' : 'Minutes'}`;
}

function normalizeAssessmentLabel(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function toQuestion(question) {
  const questionHtml = question.questionHtml || '';
  const text = stripHtml(questionHtml) || stripHtml(question.text);
  const options = Array.isArray(question.options) ? question.options.map(stripHtml) : [];
  const answer = question.answer === null || question.answer === undefined || question.answer === ''
    ? null
    : Number(question.answer);
  if (
    !text ||
    options.length < 2 ||
    (answer !== null && (!Number.isInteger(answer) || answer < 0 || answer >= options.length))
  ) {
    throw new Error(`Question ${question.id || ''} is incomplete and could not be opened.`);
  }
  const explanationHtml = question.explanationHtml || '';
  return {
    id: String(question.id),
    subjectName: question.subject,
    text,
    questionHtml,
    image: getImageUri(questionHtml) ? { uri: getImageUri(questionHtml) } : undefined,
    imageAspectRatio: 1.5,
    options,
    answer,
    difficulty: question.difficulty || null,
    tags: Array.isArray(question.tags) ? question.tags.map(String) : [],
    explanation: stripHtml(explanationHtml),
    explanationHtml,
    explanationImage: getImageUri(explanationHtml)
      ? { uri: getImageUri(explanationHtml) }
      : undefined,
  };
}

function SelectionCard({ title, subtitle, icon, count, testDetails, isLocked = false, onPress }) {
  const hasTestDetails = testDetails?.length > 0;
  const scheduleIconNames = {
    calendar: 'calendar-blank-outline',
    clock: 'clock-outline',
    award: 'medal-outline',
    timer: 'timer-outline',
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}${subtitle ? `. ${subtitle}` : ''}${isLocked ? '. Plan required' : ''}${hasTestDetails
        ? `. ${testDetails.map((test) => [
          test.startAt ? `Start ${formatDateTime(test.startAt)}` : null,
          test.endAt ? `End ${formatDateTime(test.endAt)}` : null,
          `${test.totalMarks} marks`,
          `Duration ${test.duration}`,
        ].filter(Boolean).join('. ')).join('. ')}`
        : ''}`}
      onPress={onPress}
      style={styles.cardPressable}
    >
      {({ pressed }) => (
        <GlassCard
          {...glassCardEffects}
          style={[styles.card, pressed && styles.cardPressed]}
          contentStyle={[
            styles.cardContent,
            hasTestDetails && styles.cardContentWithTests,
          ]}
          radius={24}
        >
          <View style={styles.cardMainRow}>
            {hasTestDetails ? (
              <View style={styles.topicIcon}>
                <MaterialCommunityIcons
                  name="clipboard-check-outline"
                  size={30}
                  color="#10166B"
                />
              </View>
            ) : icon ? (
              <Image source={icon} style={styles.itemIcon} accessibilityLabel={`${title} icon`} />
            ) : (
              <View style={styles.topicIcon}>
                <Feather name="folder" size={23} color="#10166B" />
              </View>
            )}
            <View style={styles.cardCopy}>
              <Text numberOfLines={2} style={styles.itemTitle}>{title}</Text>
              {subtitle ? <Text numberOfLines={2} style={styles.itemSubtitle}>{subtitle}</Text> : null}
            </View>
            {!hasTestDetails && Number.isInteger(count) ? <Text style={styles.count}>{count}</Text> : null}
            <LinearGradient
              colors={['#4C6FE8', '#4FE4BA']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.arrowCircle}
            >
              <Feather name={isLocked ? 'lock' : 'arrow-right'} size={20} color="#FFFFFF" />
            </LinearGradient>
          </View>
          {testDetails?.map((test) => (
            <View key={test.id} style={styles.testDetails}>
              {test.startAt ? (
                <>
                  <View style={styles.testDetailsSeparator} />
                  <View style={styles.testScheduleRow}>
                    <MaterialCommunityIcons
                      name={scheduleIconNames.calendar}
                      size={20}
                      color="#10166B"
                    />
                    <Text style={styles.testScheduleLabel}>Start:</Text>
                    <Text numberOfLines={1} style={styles.testScheduleValue}>
                      {formatDateTime(test.startAt)}
                    </Text>
                  </View>
                </>
              ) : null}
              {test.endAt ? (
                <>
                  <View style={styles.testDetailsSeparator} />
                  <View style={styles.testScheduleRow}>
                    <MaterialCommunityIcons
                      name={scheduleIconNames.clock}
                      size={20}
                      color="#10166B"
                    />
                    <Text style={styles.testScheduleLabel}>End:</Text>
                    <Text numberOfLines={1} style={styles.testScheduleValue}>
                      {formatDateTime(test.endAt)}
                    </Text>
                  </View>
                </>
              ) : null}
              <View style={styles.testDetailsSeparator} />
              <View style={styles.testScheduleSummary}>
                <View style={styles.testMarksDetail}>
                  <MaterialCommunityIcons
                    name={scheduleIconNames.award}
                    size={22}
                    color="#10166B"
                  />
                  <Text style={styles.testSummaryText}>{test.totalMarks} marks</Text>
                </View>
                <View style={styles.testDetailsDivider} />
                <View style={styles.testDurationDetail}>
                  <MaterialCommunityIcons
                    name={scheduleIconNames.timer}
                    size={20}
                    color="#10166B"
                  />
                  <Text style={styles.testSummaryText} numberOfLines={1}>
                    Duration: {test.duration}
                  </Text>
                </View>
              </View>
            </View>
          ))}
        </GlassCard>
      )}
    </Pressable>
  );
}

function EmptyState({ title, message, action, onAction }) {
  return (
    <View style={styles.emptyState}>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyMessage}>{message}</Text>
      {action ? (
        <Pressable accessibilityRole="button" onPress={onAction} style={styles.retryButton}>
          <Text style={styles.retryText}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export default function QBankScreen({
  title = 'Q Bank',
  initialProductId,
  userName,
  onBack,
  onNavigate,
  onNotificationPress,
  onRequestUpgrade,
  onOpenQuestionBankTest,
  bookmarkedKeys = [],
  onToggleBookmark,
}) {
  const insets = useSafeAreaInsets();
  const [catalog, setCatalog] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedProductId, setSelectedProductId] = useState(
    initialProductId ? String(initialProductId) : null,
  );
  const [selectedSubjectId, setSelectedSubjectId] = useState(null);
  const [selectedTopic, setSelectedTopic] = useState(null);
  const [activeGroup, setActiveGroup] = useState(null);
  const [resultData, setResultData] = useState(null);

  async function loadCatalog() {
    setLoading(true);
    setLoadError(null);
    try {
      const nextCatalog = await fetchQuestionBank();
      setCatalog(nextCatalog);
      if (initialProductId) {
        const product = nextCatalog.products.find(
          (item) => String(item.id) === String(initialProductId),
        );
        if (product?.hasAccess) setSelectedProductId(String(product.id));
        else if (product) {
          setSelectedProductId(null);
          onRequestUpgrade?.(product.name);
        } else {
          throw new Error('This product is no longer available.');
        }
      }
    } catch {
      setLoadError(new Error('Question Bank content is temporarily unavailable.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCatalog();
  }, [initialProductId]);

  const selectedProduct = catalog?.products.find((product) => String(product.id) === selectedProductId);
  const productSubjects = useMemo(
    () => catalog?.subjects.filter((subject) => String(subject.productId) === selectedProductId) ?? [],
    [catalog, selectedProductId],
  );
  const selectedSubject = productSubjects.find((subject) => String(subject.id) === selectedSubjectId);
  const subjectTopics = selectedSubject && Array.isArray(selectedSubject.topics)
    ? selectedSubject.topics
    : [];
  const hasTopicList = Boolean(selectedProduct?.supportsTopics && subjectTopics.length);

  function questionCount(subject, topic) {
    return catalog.questions.filter((question) =>
      String(question.productId) === String(selectedProduct.id) &&
      question.subject === subject.name &&
      (topic === null ? true : (question.topic || '') === topic) &&
      String(question.status || 'Active').toLowerCase() === 'active',
    ).length;
  }

  function getTestDetails(subject, topic = null) {
    const productTests = (catalog.tests || []).filter(
      (test) => String(test.productId) === String(selectedProduct.id),
    );
    const cardLabel = topic === null ? subject.name : topic;
    const topicLabel = normalizeAssessmentLabel(topic);
    const topicMatches = topic === null
      ? []
      : productTests.filter(
        (test) => normalizeAssessmentLabel(test.topic) === topicLabel,
      );
    const titleMatches = productTests.filter(
      (test) =>
        normalizeAssessmentLabel(test.title) === normalizeAssessmentLabel(cardLabel) &&
        (topic !== null
          ? !test.topic || normalizeAssessmentLabel(test.topic) === topicLabel
          : !test.topic),
    );
    const subjectMatches = productTests.filter(
      (test) => String(test.subjectId) === String(subject.id),
    );
    const linkedTests = topicMatches.length
      ? topicMatches
      : titleMatches.length
        ? titleMatches
      : subjectMatches.length || productTests.length !== 1
        ? subjectMatches
      : productTests;
    return linkedTests
      .filter((test) =>
        topicMatches.includes(test) ||
        titleMatches.includes(test) ||
        normalizeAssessmentLabel(test.topic) === topicLabel,
      )
      .map((test) => {
        const matchingQuestions = catalog.questions.filter((question) =>
          String(question.productId) === String(selectedProduct.id) &&
          question.subject === subject.name &&
          (test.topic ? (question.topic || '') === test.topic : !(question.topic || '')) &&
          String(question.status || 'Active').toLowerCase() === 'active',
        );
        const testQuestions = test.questionSelectionEnabled
          ? matchingQuestions.filter((question) =>
            (test.questionIds || []).some((id) => String(id) === String(question.id)),
          )
          : matchingQuestions;
        const totalQuestions = Number.isFinite(Number(test.totalQuestions))
          ? Number(test.totalQuestions)
          : testQuestions.length;
        const totalMarks = Number.isFinite(Number(test.totalMarks))
          ? Number(test.totalMarks)
          : totalQuestions * (test.marksEnabled
            ? Math.max(0, Number(test.marksPerQuestion) || 0)
            : 0);
        return {
          id: String(test.id),
          startAt: test.startDateTimeEnabled ? test.startAt : null,
          endAt: test.endDateTimeEnabled ? test.endAt : null,
          isScheduled: Boolean(
            (test.startDateTimeEnabled && test.startAt) ||
            (test.endDateTimeEnabled && test.endAt)
          ),
          durationMinutes: test.durationEnabled && Number(test.durationMinutes) > 0
            ? Number(test.durationMinutes)
            : null,
          questionSelectionEnabled: Boolean(test.questionSelectionEnabled),
          questionIds: Array.isArray(test.questionIds) ? test.questionIds : [],
          sourceTest: test,
          totalMarks,
          duration: formatDuration(test.durationEnabled ? test.durationMinutes : null),
        };
      });
  }

  function openQuestionGroup(subject, topic) {
    try {
      const testDetails = getTestDetails(subject, topic);
      const scheduledTests = testDetails.filter((test) => test.isScheduled);
      if (scheduledTests.length) {
        if (scheduledTests.length === 1 && onOpenQuestionBankTest) {
          onOpenQuestionBankTest(scheduledTests[0].sourceTest);
        } else {
          setLoadError(new Error('Open a specific scheduled assessment from Test Series.'));
        }
        return;
      }
      const configuredTest = testDetails.length === 1 ? testDetails[0] : null;
      const matchingQuestions = catalog.questions
        .filter((question) =>
          String(question.productId) === String(selectedProduct.id) &&
          question.subject === subject.name &&
          (topic === null ? true : (question.topic || '') === topic) &&
          String(question.status || 'Active').toLowerCase() === 'active',
        );
      const selectedQuestions = configuredTest?.questionSelectionEnabled
        ? matchingQuestions.filter((question) =>
          configuredTest.questionIds.some((id) => String(id) === String(question.id)),
        )
        : matchingQuestions;
      const questions = selectedQuestions.map(toQuestion);
      if (!questions.length) {
        setLoadError(new Error('No active questions are available in this topic yet.'));
        return;
      }
      setLoadError(null);
      setSelectedTopic(topic);
      setResultData(null);
      setActiveGroup({
        title: [selectedProduct.name, subject.name, topic].filter(Boolean).join(' · '),
        questions,
        reviewEnabled: Boolean(selectedProduct.isReviewEnabled),
        revealAnswersAfterCompletion: !Boolean(selectedProduct.isReviewEnabled),
        durationMinutes: configuredTest?.durationMinutes ?? null,
        allowBookmark:
          String(selectedProduct.accessType || '').toLowerCase() === 'free' &&
          !testDetails.some((test) => test.isScheduled),
      });
    } catch {
      setLoadError(new Error('Questions are temporarily unavailable.'));
    }
  }

  function goBack() {
    if (activeGroup) {
      setActiveGroup(null);
      return;
    }
    if (selectedSubjectId) {
      setSelectedSubjectId(null);
      setSelectedTopic(null);
      return;
    }
    if (selectedProductId) {
      if (initialProductId) {
        onBack?.();
        return;
      }
      setSelectedProductId(null);
      return;
    }
    onBack?.();
  }

  if (activeGroup && resultData) {
    return (
      <GrandTestResultScreen
        result={resultData}
        testTitle={activeGroup.title}
        userName={userName}
        onBack={() => {
          setResultData(null);
          setActiveGroup(null);
        }}
      />
    );
  }

  function openScheduledTest(subject, topic = null) {
    const scheduledTests = getTestDetails(subject, topic)
      .filter((test) => test.isScheduled);
    if (!scheduledTests.length) return false;
    if (scheduledTests.length === 1 && onOpenQuestionBankTest) {
      onOpenQuestionBankTest(scheduledTests[0].sourceTest);
    } else {
      setLoadError(new Error('Open a specific scheduled assessment from Test Series.'));
    }
    return true;
  }

  if (activeGroup) {
    const bookmarkKeyPrefix = `qBank:${activeGroup.title}:`;
    return (
      <QuestionScreen
        title={activeGroup.title}
        onBack={() => setActiveGroup(null)}
        questions={activeGroup.questions}
        reviewEnabled={activeGroup.reviewEnabled}
        revealAnswersImmediately={activeGroup.reviewEnabled}
        revealAnswersAfterCompletion={activeGroup.revealAnswersAfterCompletion}
        onFinish={setResultData}
        durationMinutes={activeGroup.durationMinutes}
        allowBookmark={activeGroup.allowBookmark}
        bookmarkedKeys={bookmarkedKeys}
        bookmarkKeyPrefix={bookmarkKeyPrefix}
        onToggleBookmark={(question, isBookmarked) =>
          onToggleBookmark?.(question, isBookmarked, { screen: 'qBank', title: activeGroup.title })
        }
      />
    );
  }

  const screenTitle = selectedSubject?.name || selectedProduct?.name || title;
  const selectedTopicsVisible = Boolean(selectedSubject && hasTopicList);

  return (
    <AppBackground variant="qbank">
      <StatusBar barStyle="dark-content" />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 10, paddingBottom: insets.bottom + 120 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.pageHeader}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={selectedProductId ? 'Go back' : 'Back to MCQ'}
            hitSlop={10}
            onPress={goBack}
            style={styles.backButton}
          >
            <Text style={styles.backArrow}>‹</Text>
          </Pressable>
          <Text numberOfLines={1} style={styles.heading}>{screenTitle}</Text>
          <View style={styles.headerSpacer} />
        </View>

        {loading ? (
          <EmptyState title="Loading Question Bank" message="Connecting to the shared catalog…" />
        ) : loadError && !catalog ? (
          <EmptyState
            title="Question Bank is temporarily unavailable"
            message="Please check your connection and try again."
            action="Try again"
            onAction={loadCatalog}
          />
        ) : !catalog?.products.length ? (
          <EmptyState title="No products available" message="Active Question Bank products will appear here." />
        ) : loadError ? (
          <EmptyState
            title="Questions are temporarily unavailable"
            message={loadError.message === 'No active questions are available in this topic yet.'
              ? 'No questions are available in this topic yet.'
              : 'Please try again in a moment.'}
            action="Try again"
            onAction={() => selectedSubject && openQuestionGroup(selectedSubject, selectedTopic)}
          />
        ) : (
          <View style={styles.subjectList}>
            {!selectedProduct ? catalog.products.map((product) => (
              <SelectionCard
                key={product.id}
                title={product.name}
                subtitle={product.hasAccess
                  ? product.description || 'Question Bank'
                  : 'Plan required · Tap to view plans'}
                count={product.hasAccess ? catalog.questions.filter((question) =>
                  String(question.productId) === String(product.id) &&
                  String(question.status || 'Active').toLowerCase() === 'active',
                ).length : undefined}
                isLocked={!product.hasAccess}
                onPress={() => {
                  if (product.hasAccess) setSelectedProductId(String(product.id));
                  else onRequestUpgrade?.(product.name);
                }}
              />
            )) : !selectedSubject ? productSubjects.map((subject) => {
              const hasTopics = Boolean(selectedProduct.supportsTopics && subject.topics?.length);
              return (
                <SelectionCard
                  key={subject.id}
                  title={subject.name}
                  icon={SUBJECT_ICONS[subject.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')] || null}
                  count={questionCount(subject, null)}
                  testDetails={hasTopics ? undefined : getTestDetails(subject)}
                  onPress={() => {
                    if (hasTopics) {
                      setSelectedSubjectId(String(subject.id));
                      return;
                    }
                    if (openScheduledTest(subject)) return;
                    setSelectedSubjectId(String(subject.id));
                    openQuestionGroup(subject, null);
                  }}
                />
              );
            }) : selectedTopicsVisible ? subjectTopics.map((topic) => (
              <SelectionCard
                key={topic}
                title={topic}
                count={questionCount(selectedSubject, topic)}
                testDetails={getTestDetails(selectedSubject, topic)}
                onPress={() => {
                  if (!openScheduledTest(selectedSubject, topic)) {
                    openQuestionGroup(selectedSubject, topic);
                  }
                }}
              />
            )) : (
              <SelectionCard
                title={`Practice ${selectedSubject.name}`}
                subtitle="Start practicing questions for this subject."
                count={questionCount(selectedSubject, null)}
                onPress={() => openQuestionGroup(selectedSubject, null)}
              />
            )}
            {selectedProduct && !productSubjects.length ? (
              <EmptyState title="No subjects available" message="Subjects added in Question Bank will appear here." />
            ) : null}
            {loadError ? (
              <Text accessibilityRole="alert" style={styles.inlineError}>
                Questions are temporarily unavailable. Please try again.
              </Text>
            ) : null}
          </View>
        )}
      </ScrollView>

      <BottomNav active="tests" onNavigate={onNavigate} onNotificationPress={onNotificationPress} />
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 24,
    gap: 16,
  },
  pageHeader: {
    minHeight: 78,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    width: 44,
    height: 48,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  backArrow: {
    color: '#100568',
    fontSize: 54,
    lineHeight: 58,
    fontFamily: typography.fontFamily.regular,
  },
  heading: {
    flex: 1,
    color: '#100568',
    fontSize: 24,
    lineHeight: 32,
    textAlign: 'center',
    fontFamily: typography.fontFamily.bold,
  },
  headerSpacer: {
    width: 36,
  },
  subjectList: {
    gap: 12,
  },
  cardPressable: {
    width: '100%',
  },
  card: {
    flex: 1,
  },
  cardPressed: {
    opacity: 0.88,
  },
  cardContent: {
    minHeight: 82,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 18,
  },
  cardContentWithTests: {
    flexDirection: 'column',
    alignItems: 'stretch',
    padding: 18,
  },
  cardMainRow: {
    width: '100%',
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  itemIcon: {
    width: 48,
    height: 48,
    flexShrink: 0,
    borderRadius: 12,
  },
  topicIcon: {
    width: 48,
    height: 48,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: 'rgba(160,215,245,0.35)',
  },
  cardCopy: {
    flex: 1,
    gap: 3,
  },
  itemTitle: {
    color: '#100568',
    fontSize: 16,
    lineHeight: 21,
    fontFamily: typography.fontFamily.bold,
  },
  itemSubtitle: {
    color: '#5778A4',
    fontSize: 13,
    lineHeight: 18,
    fontFamily: typography.fontFamily.regular,
  },
  testDetails: {
    width: '100%',
    marginTop: 8,
  },
  testDetailsSeparator: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 4,
    backgroundColor: 'rgba(255,255,255,0.75)',
  },
  testScheduleRow: {
    minHeight: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  testScheduleLabel: {
    width: 44,
    color: '#5778A4',
    fontSize: 14,
    fontFamily: typography.fontFamily.medium,
  },
  testScheduleValue: {
    flex: 1,
    color: '#100568',
    fontSize: 14,
    fontFamily: typography.fontFamily.medium,
  },
  testScheduleSummary: {
    minHeight: 28,
    flexDirection: 'row',
    alignItems: 'center',
  },
  testMarksDetail: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  testDetailsDivider: {
    width: StyleSheet.hairlineWidth,
    height: 24,
    backgroundColor: 'rgba(16,5,104,0.3)',
  },
  testDurationDetail: {
    flex: 1.35,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 10,
  },
  testSummaryText: {
    color: '#100568',
    fontSize: 13,
    fontFamily: typography.fontFamily.semiBold,
  },
  count: {
    color: '#5778A4',
    fontSize: 14,
    fontFamily: typography.fontFamily.regular,
  },
  arrowCircle: {
    width: 38,
    height: 38,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 19,
  },
  emptyState: {
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 36,
  },
  emptyTitle: {
    color: '#100568',
    fontSize: 18,
    textAlign: 'center',
    fontFamily: typography.fontFamily.bold,
  },
  emptyMessage: {
    color: '#5778A4',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    fontFamily: typography.fontFamily.regular,
  },
  retryButton: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 22,
    backgroundColor: '#10166B',
  },
  retryText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: typography.fontFamily.semiBold,
  },
  inlineError: {
    color: '#B42318',
    fontSize: 14,
    textAlign: 'center',
    fontFamily: typography.fontFamily.medium,
  },
});
