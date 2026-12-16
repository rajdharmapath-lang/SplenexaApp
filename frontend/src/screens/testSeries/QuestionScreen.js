import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import Text from '../../components/AppText';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import GlassCard, { glassCardEffects, theme } from '../../components/GlassCard';
import ThemedAlert from '../../components/ThemedAlert';
import AppBackground from '../../components/AppBackground';
import RichExplanation from '../../components/RichExplanation';
import typography from '../../theme/typography';

const OPTION_LABELS = ['A', 'B', 'C', 'D'];
const QUESTION_TIME_SECONDS = 60 * 60;

function getOptionAccessibilityText(value) {
  return String(value || '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`;
}

function formatTimeSpent(totalSeconds) {
  const elapsed = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(elapsed / 3600);
  const minutes = Math.floor((elapsed % 3600) / 60);
  const seconds = elapsed % 60;
  if (hours) return `${hours}h ${minutes}m ${seconds}s`;
  if (minutes) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}

function AnswerOption({ label, text, state, onPress, isAssessment }) {
  const isCorrect = state === 'correct';
  const isIncorrect = state === 'incorrect';
  const isSelected = state === 'selected' || state === 'selected-after-completion' || isCorrect;
  const accessibilityText = getOptionAccessibilityText(text);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Option ${label}: ${accessibilityText}`}
      accessibilityState={{ selected: state !== 'default' }}
      onPress={onPress}
      style={styles.optionPressable}
    >
      {isAssessment ? (
        <View
          style={[
            styles.assessmentOptionCard,
            state === 'selected' && styles.assessmentOptionSelected,
            state === 'selected-after-completion' && styles.assessmentOptionSelectedAfterCompletion,
            isCorrect && styles.assessmentOptionCorrect,
            isIncorrect && styles.assessmentOptionIncorrect,
          ]}
        >
          <View
            style={[
              styles.assessmentOptionLetter,
              isSelected && styles.assessmentOptionLetterSelected,
              state === 'selected-after-completion' && styles.assessmentOptionLetterAfterCompletion,
            ]}
          >
            <Text style={styles.assessmentOptionLetterText}>{label}</Text>
          </View>
          <View style={styles.optionRichContent}>
            <RichExplanation
              html={text}
              fallback={accessibilityText}
              textStyle={styles.assessmentOptionText}
              inlineBlocks
            />
          </View>
          {isCorrect || isIncorrect ? (
            <View style={[styles.resultIndicator, isIncorrect && styles.resultIndicatorIncorrect]}>
              <Feather name={isCorrect ? 'check' : 'x'} size={17} color="#FFFFFF" />
            </View>
          ) : null}
        </View>
      ) : (
        <GlassCard
          {...glassCardEffects}
          radius={24}
          style={styles.optionGlass}
          contentStyle={[
            styles.optionCard,
            isCorrect && styles.optionCorrect,
            isIncorrect && styles.optionIncorrect,
          ]}
        >
          {isCorrect ? (
            <LinearGradient
              pointerEvents="none"
              colors={theme.accent}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={StyleSheet.absoluteFill}
            />
          ) : null}
          <View style={[styles.optionLetter, isCorrect && styles.optionLetterCorrect]}>
            <Text style={[styles.optionLetterText, isCorrect && styles.optionTextCorrect]}>
              {label}
            </Text>
          </View>
          <View style={styles.optionRichContent}>
            <RichExplanation
              html={text}
              fallback={accessibilityText}
              textStyle={[styles.optionText, isCorrect && styles.optionTextCorrect]}
              inlineBlocks
            />
          </View>
          {isCorrect || isIncorrect ? (
            <View style={[styles.resultIndicator, isIncorrect && styles.resultIndicatorIncorrect]}>
              <Feather name={isCorrect ? 'check' : 'x'} size={17} color="#FFFFFF" />
            </View>
          ) : isSelected ? (
            <View style={styles.radioOn}>
              <View style={styles.radioDot} />
            </View>
          ) : (
            <View style={styles.radio} />
          )}
        </GlassCard>
      )}
    </Pressable>
  );
}

function ExplanationTable({ table }) {
  return (
    <View style={styles.table}>
      <View style={[styles.tableRow, styles.tableHeader]}>
        {table.headers.map((header) => (
          <Text key={header} style={[styles.tableCell, styles.tableHeaderText]}>
            {header}
          </Text>
        ))}
      </View>
      {table.rows.map((row, rowIndex) => (
        <View
          key={`${row[0]}-${rowIndex}`}
          style={[styles.tableRow, rowIndex === table.rows.length - 1 && styles.tableLastRow]}
        >
          {row.map((cell, cellIndex) => (
            <Text key={`${cell}-${cellIndex}`} style={styles.tableCell}>
              {cell}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

export default function QuestionScreen({
  title = 'Practice Test',
  onBack,
  onFinish,
  onCancel,
  onProgressChange,
  bookmarkedKeys = [],
  bookmarkKeyPrefix = '',
  onToggleBookmark,
  allowBookmark = false,
  questions = [],
  reviewEnabled = true,
  revealAnswersImmediately = false,
  revealAnswersAfterCompletion = false,
  includeQuestionReviewOnFinish = false,
  durationMinutes,
  marksPerQuestion = 1,
  negativeMarking = 0,
}) {
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const timeLimitSeconds = durationMinutes === undefined
    ? QUESTION_TIME_SECONDS
    : Number(durationMinutes) > 0
      ? Number(durationMinutes) * 60
      : null;
  const isConfiguredTimeLimit = durationMinutes !== undefined && timeLimitSeconds !== null;
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState(() => Array(questions.length).fill(null));
  const [timeRemaining, setTimeRemaining] = useState(timeLimitSeconds || 0);
  const [activePanel, setActivePanel] = useState(null);
  const [attemptView, setAttemptView] = useState('grid');
  const [confirmation, setConfirmation] = useState(null);
  const startedAtRef = useRef(Date.now());
  const autoSubmittedRef = useRef(false);
  const question = questions[questionIndex];
  const isAssessment = Boolean(onFinish);
  const isBookmarked = Boolean(question && bookmarkedKeys.includes(
    `${bookmarkKeyPrefix}${question.id ?? question.text}`,
  ));
  const progress = questions.length ? (questionIndex + 1) / questions.length : 0;
  const isLastQuestion = questionIndex === questions.length - 1;
  const selectedOption = answers[questionIndex] ?? null;
  const attemptedCount = useMemo(
    () => answers.reduce((count, answer) => count + (answer !== null ? 1 : 0), 0),
    [answers],
  );
  const unansweredCount = questions.length - attemptedCount;
  const submitted = Boolean(question) && selectedOption !== null &&
    (onFinish
      ? revealAnswersImmediately
      : reviewEnabled || attemptedCount === questions.length);
  const attemptProgress = questions.length ? attemptedCount / questions.length : 0;
  const attemptCellSize = Math.max(
    30,
    Math.min(60, (Math.min(screenWidth * 0.84, 620) - 90) / 6),
  );
  const imageAspectRatio = question?.imageAspectRatio || 1.5;
  const imageWidth = Math.min(screenWidth - 44 - 20, 420 * imageAspectRatio);
  const imageHeight = imageWidth / imageAspectRatio;

  useEffect(() => {
    onProgressChange?.({ attempted: attemptedCount, total: questions.length });
  }, [attemptedCount, onProgressChange, questions.length]);

  useEffect(() => {
    if (!timeLimitSeconds) return undefined;
    const updateTimeRemaining = () => {
      const elapsedSeconds = Math.floor((Date.now() - startedAtRef.current) / 1000);
      setTimeRemaining(Math.max(timeLimitSeconds - elapsedSeconds, 0));
    };
    updateTimeRemaining();
    const timer = setInterval(() => {
      updateTimeRemaining();
    }, 1000);
    return () => clearInterval(timer);
  }, [timeLimitSeconds]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setActivePanel('menu');
      return true;
    });
    return () => subscription.remove();
  }, []);

  function changeQuestion(nextIndex) {
    setQuestionIndex(nextIndex);
  }

  function finishTest() {
    const correct = answers.reduce(
      (count, answer, index) =>
        count + (answer !== null && Number.isInteger(questions[index].answer) && answer === questions[index].answer ? 1 : 0),
      0,
    );
    const attempted = answers.filter((answer) => answer !== null).length;
    const scoredAttempted = answers.reduce(
      (count, answer, index) =>
        count + (answer !== null && Number.isInteger(questions[index].answer) ? 1 : 0),
      0,
    );
    const incorrect = scoredAttempted - correct;
    const unscored = attempted - scoredAttempted;
    const unanswered = questions.length - attempted;
    const pointsPerQuestion = Math.max(0, Number(marksPerQuestion) || 0);
    const penaltyPerIncorrect = Math.max(0, Number(negativeMarking) || 0);
    const score = correct * pointsPerQuestion - incorrect * penaltyPerIncorrect;
    const totalMarks = questions.filter((item) => Number.isInteger(item.answer)).length * pointsPerQuestion;
    const accuracy = scoredAttempted ? (correct / scoredAttempted) * 100 : 0;
    const percentage = totalMarks ? (score / totalMarks) * 100 : 0;
    const elapsedSeconds = Math.floor((Date.now() - startedAtRef.current) / 1000);
    const timeSpentSeconds = isConfiguredTimeLimit
      ? Math.min(elapsedSeconds, timeLimitSeconds)
      : elapsedSeconds;

    setActivePanel(null);
    onFinish?.({
      testTitle: title,
      subtitle: 'Your test results',
      score,
      total: totalMarks,
      totalQuestions: questions.length,
      rank: null,
      accuracy: `${accuracy.toFixed(1)}%`,
      percentage: `${percentage.toFixed(1)}%`,
      timeSpent: formatTimeSpent(timeSpentSeconds),
      correct,
      incorrect,
      unscored,
      unanswered,
      isEvaluated: true,
      subjects: [],
      leaderboard: [],
      ...(revealAnswersAfterCompletion || includeQuestionReviewOnFinish
        ? {
          questionReview: answers.flatMap((answer, index) => {
            const reviewedQuestion = questions[index];
            if (answer === null || !Number.isInteger(reviewedQuestion.answer)) {
              return [];
            }
            return [{
              id: reviewedQuestion.id ?? index,
              questionNumber: index + 1,
              question: reviewedQuestion.text,
              selectedAnswerIndex: answer,
              correctAnswerIndex: reviewedQuestion.answer,
              selectedAnswer: reviewedQuestion.options[answer],
              correctAnswer: reviewedQuestion.options[reviewedQuestion.answer],
              isCorrect: answer === reviewedQuestion.answer,
              explanation: reviewedQuestion.explanation,
              explanationHtml: reviewedQuestion.explanationHtml,
              explanationImage: reviewedQuestion.explanationImage,
            }];
          }),
        }
        : {}),
      ...(includeQuestionReviewOnFinish
        ? {
          assessmentSubmission: {
            answers: questions.map((item, index) => ({
              questionId: String(item.id),
              selectedAnswerIndex: answers[index],
            })),
            timeSpentSeconds,
          },
        }
        : {}),
    });
  }

  function requestSubmit() {
    setActivePanel(null);
    if (!onFinish) {
      return;
    }

    setConfirmation({
      title: unansweredCount ? 'Unanswered questions' : 'Submit assessment?',
      message: unansweredCount
        ? `You have ${unansweredCount} unanswered question${unansweredCount === 1 ? '' : 's'}. Would you like to answer them before submitting, or submit the assessment anyway?`
        : 'You have answered all questions. Are you sure you want to submit?',
      actions: [
        {
          label: unansweredCount ? 'Answer questions' : 'Continue test',
          variant: 'secondary',
          onPress: () => {
            const firstUnanswered = answers.findIndex((answer) => answer === null);
            if (firstUnanswered >= 0) changeQuestion(firstUnanswered);
          },
        },
        { label: unansweredCount ? 'Submit anyway' : 'Submit', variant: 'primary', onPress: finishTest },
      ],
    });
  }

  useEffect(() => {
    if (questions.length && isConfiguredTimeLimit && timeRemaining === 0 && onFinish && !autoSubmittedRef.current) {
      autoSubmittedRef.current = true;
      finishTest();
    }
  }, [isConfiguredTimeLimit, onFinish, questions.length, timeRemaining]);

  function requestCancel() {
    setActivePanel(null);
    const isTest = Boolean(onCancel);
    setConfirmation({
      title: isTest ? 'Cancel test?' : 'Leave practice?',
      message: isTest
        ? 'Are you sure you want to cancel this assessment? Once canceled, you will not be able to take it again.'
        : 'Leave this practice screen?',
      actions: [
        { label: isTest ? 'Keep testing' : 'Stay here', variant: 'secondary' },
        {
          label: isTest ? 'Cancel assessment' : 'Leave',
          variant: 'destructive',
          onPress: () => {
            onCancel?.();
            if (!onCancel) {
              onBack?.();
            }
          },
        },
      ],
    });
  }

  if (!question) {
    return (
      <AppBackground variant={isAssessment ? 'assessment' : 'testQuestion'}>
        <StatusBar barStyle="dark-content" backgroundColor={isAssessment ? '#F7F7F9' : undefined} />
        <View style={[styles.emptyState, { paddingTop: insets.top + 48 }]}>
          <Text style={styles.emptyTitle}>Questions unavailable</Text>
          <Text style={styles.emptyMessage}>
            This test does not have questions from the database yet.
          </Text>
          <Pressable accessibilityRole="button" onPress={onBack} style={styles.emptyButton}>
            <Text style={styles.emptyButtonText}>Go back</Text>
          </Pressable>
        </View>
      </AppBackground>
    );
  }

  return (
    <AppBackground variant={isAssessment ? 'assessment' : 'testQuestion'}>
      <StatusBar barStyle="dark-content" backgroundColor={isAssessment ? '#F7F7F9' : undefined} />
      <View style={[styles.screenContent, { paddingTop: insets.top + (isAssessment ? 8 : 48) }]}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isAssessment ? 'Cancel assessment' : 'Open test actions'}
            onPress={() => {
              if (isAssessment) requestCancel();
              else setActivePanel('menu');
            }}
            hitSlop={10}
            style={[styles.headerButton, isAssessment && styles.assessmentHeaderButton]}
          >
            <Feather
              name={isAssessment ? 'chevron-left' : 'menu'}
              size={isAssessment ? 30 : 22}
              color={isAssessment ? '#777777' : '#10166B'}
            />
          </Pressable>
          <Text
            numberOfLines={1}
            style={[styles.headerTitle, isAssessment && styles.assessmentHeaderTitle]}
          >
            {title}
          </Text>
          {isAssessment ? (
            <View style={styles.assessmentHeaderActions}>
              {allowBookmark ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={isBookmarked ? 'Remove bookmark' : 'Bookmark question'}
                  accessibilityState={{ selected: isBookmarked }}
                  onPress={() => onToggleBookmark?.(question, isBookmarked)}
                  style={[styles.headerButton, styles.assessmentHeaderButton]}
                >
                  <Feather
                    name="bookmark"
                    size={21}
                    color={isBookmarked ? '#00AFC4' : '#555555'}
                    fill={isBookmarked ? '#00AFC4' : 'transparent'}
                  />
                </Pressable>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Assessment actions"
                onPress={() => setActivePanel('menu')}
                style={[styles.headerButton, styles.assessmentHeaderButton]}
              >
                <Feather name="more-vertical" size={24} color="#555555" />
              </Pressable>
            </View>
          ) : allowBookmark ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isBookmarked ? 'Remove bookmark' : 'Bookmark question'}
              accessibilityState={{ selected: isBookmarked }}
              onPress={() => onToggleBookmark?.(question, isBookmarked)}
              style={styles.headerButton}
            >
              <Feather
                name="bookmark"
                size={22}
                color={isBookmarked ? '#00AFC4' : '#10166B'}
                fill={isBookmarked ? '#00AFC4' : 'transparent'}
              />
            </Pressable>
          ) : <View style={styles.headerButton} />}
        </View>

        {isAssessment ? (
          <View style={styles.assessmentProgress}>
            <View
              accessibilityRole="progressbar"
              accessibilityValue={{ min: 0, max: questions.length, now: questionIndex + 1 }}
            >
            <Text style={styles.assessmentProgressLabel}>
              Question {questionIndex + 1} of {questions.length}
            </Text>
            </View>
            {timeLimitSeconds ? (
              <>
                <View style={styles.assessmentProgressDivider} />
                <View style={styles.assessmentTimer}>
                  <Feather name="clock" size={25} color="#555555" />
                  <View>
                    <Text style={styles.assessmentTimerLabel}>Time Left</Text>
                    <Text style={styles.assessmentTimerText}>{formatTime(timeRemaining)}</Text>
                  </View>
                </View>
              </>
            ) : null}
          </View>
        ) : (
          <GlassCard
            {...glassCardEffects}
            radius={24}
            style={styles.progressCard}
            contentStyle={styles.progressCardContent}
          >
            <View style={styles.progressTopRow}>
              <Text style={styles.progressLabel}>Test progress</Text>
              {timeLimitSeconds ? (
                <View style={styles.timer}>
                  <Feather name="clock" size={21} color={theme.blue} />
                  <Text style={styles.timerText}>{formatTime(timeRemaining)}</Text>
                </View>
              ) : null}
            </View>
            <View
              accessibilityRole="progressbar"
              accessibilityValue={{ min: 0, max: questions.length, now: questionIndex + 1 }}
              style={styles.progressTrack}
            >
              <LinearGradient
                colors={theme.accent}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={[styles.progressFill, { width: `${progress * 100}%` }]}
              />
            </View>
          </GlassCard>
        )}

        <ScrollView
          style={styles.questionScroll}
          contentContainerStyle={[
            styles.questionContent,
            { paddingBottom: 20 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {isAssessment ? (
            <View style={styles.assessmentQuestionCard}>
              <RichExplanation
                html={question.questionHtml}
                fallback={question.text}
                textStyle={styles.assessmentQuestionText}
                inlineBlocks
              />
            </View>
          ) : (
            <GlassCard
              {...glassCardEffects}
              radius={28}
              style={styles.questionCard}
              contentStyle={styles.questionCardContent}
            >
              <RichExplanation
                html={question.questionHtml}
                fallback={question.text}
                textStyle={styles.questionText}
                inlineBlocks
              />
              {question.difficulty || question.tags?.length ? (
                <Text style={styles.questionMetadata}>
                  {[question.difficulty, ...(question.tags || [])].filter(Boolean).join(' · ')}
                </Text>
              ) : null}
            </GlassCard>
          )}
          {question.image ? (
            isAssessment ? (
              <View style={styles.assessmentImageFrame}>
                <Image
                  source={question.image}
                  resizeMode="contain"
                  style={[styles.questionImage, { width: imageWidth, height: imageHeight }]}
                  accessibilityLabel={`Question ${question.id} medical image`}
                />
              </View>
            ) : (
              <GlassCard
                {...glassCardEffects}
                radius={20}
                style={styles.imageFrame}
                contentStyle={styles.imageFrameContent}
              >
                <Image
                  source={question.image}
                  resizeMode="contain"
                  style={[
                    styles.questionImage,
                    { width: imageWidth, height: imageHeight },
                  ]}
                  accessibilityLabel={`Question ${question.id} medical image`}
                />
              </GlassCard>
            )
          ) : null}

          {!isAssessment ? <Text style={styles.sectionHeading}>Choose the correct answer</Text> : null}
          <View style={styles.options}>
            {question.options.map((option, index) => {
              let state = selectedOption === index ? 'selected' : 'default';
              if (
                selectedOption === index &&
                isAssessment &&
                revealAnswersAfterCompletion &&
                !revealAnswersImmediately
              ) {
                state = 'selected-after-completion';
              }
              if (submitted && Number.isInteger(question.answer)) {
                if (index === question.answer) {
                  state = 'correct';
                } else if (selectedOption === index) {
                  state = 'incorrect';
                }
              }

              return (
                <AnswerOption
                  key={`${question.id}-${index}`}
                  label={OPTION_LABELS[index]}
                  text={option}
                  state={state}
                  isAssessment={isAssessment}
                  onPress={() => {
                    setAnswers((currentAnswers) => {
                      const nextAnswers = [...currentAnswers];
                      nextAnswers[questionIndex] = index;
                      return nextAnswers;
                    });
                  }}
                />
              );
            })}
          </View>

          {submitted ? (
            <GlassCard
              {...glassCardEffects}
              radius={24}
              contentStyle={styles.answerFeedbackCard}
            >
              <View
                accessibilityLiveRegion="polite"
                style={Number.isInteger(question.answer)
                  ? [
                    styles.answerFeedback,
                    selectedOption === question.answer
                      ? styles.correctFeedback
                      : styles.incorrectFeedback,
                  ]
                  : [styles.answerFeedback, styles.unscoredFeedback]}
              >
                {Number.isInteger(question.answer) && selectedOption === question.answer ? (
                  <LinearGradient
                    pointerEvents="none"
                    colors={theme.accent}
                    start={{ x: 0, y: 0.5 }}
                    end={{ x: 1, y: 0.5 }}
                    style={StyleSheet.absoluteFill}
                  />
                ) : null}
                <Text
                  style={[
                    styles.feedbackIcon,
                    Number.isInteger(question.answer) && selectedOption === question.answer && styles.feedbackTextCorrect,
                  ]}
                >
                  {!Number.isInteger(question.answer)
                    ? 'i'
                    : selectedOption === question.answer ? '✓' : '×'}
                </Text>
                <Text
                  style={[
                    styles.feedbackText,
                    Number.isInteger(question.answer) && selectedOption === question.answer && styles.feedbackTextCorrect,
                  ]}
                >
                  {!Number.isInteger(question.answer)
                    ? 'No correct answer is marked for this question.'
                    : selectedOption === question.answer
                      ? 'Your answer is correct.'
                      : `Incorrect. Correct answer: ${OPTION_LABELS[question.answer]}.`}
                </Text>
              </View>
            </GlassCard>
          ) : null}

          {submitted && (
            question.explanation ||
            question.explanationHtml ||
            question.explanationImage ||
            question.explanationTable
          ) ? (
            <GlassCard
              {...glassCardEffects}
              radius={28}
              contentStyle={styles.explanationCard}
            >
              <View style={styles.explanationHeadingRow}>
                <Text style={styles.explanationCheck}>✓</Text>
                <Text style={styles.explanationHeading}>Justification</Text>
              </View>
              <RichExplanation
                html={question.explanationHtml}
                fallback={question.explanation}
                textStyle={styles.justificationText}
              />
              {question.explanationImage ? (
                <GlassCard
                  {...glassCardEffects}
                  radius={20}
                  style={styles.explanationImageFrame}
                  contentStyle={styles.explanationImageFrameContent}
                >
                  <Image
                    source={question.explanationImage}
                    resizeMode="contain"
                    style={[
                      styles.explanationImage,
                      {
                        aspectRatio:
                          question.explanationImageAspectRatio ??
                          question.imageAspectRatio ??
                          1.5,
                      },
                    ]}
                    accessibilityLabel="Explanation medical image"
                  />
                </GlassCard>
              ) : null}
              {question.explanationTable ? (
                <ExplanationTable table={question.explanationTable} />
              ) : null}
            </GlassCard>
          ) : null}
        </ScrollView>
      </View>
      {!isAssessment ? <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open test actions"
        accessibilityState={{ expanded: activePanel !== null }}
        onPress={() => setActivePanel('menu')}
        style={[styles.attemptFab, { bottom: Math.max(insets.bottom, 12) + 72 }]}
      >
        <LinearGradient
          pointerEvents="none"
          colors={theme.accent}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={styles.attemptFabGradient}
        />
        <Feather name="menu" size={26} color="#FFFFFF" />
      </Pressable> : null}
      <Modal
        animationType="fade"
        transparent
        visible={activePanel !== null}
        onRequestClose={() => setActivePanel(null)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close test actions"
            onPress={() => setActivePanel(null)}
            style={StyleSheet.absoluteFill}
          />
          {activePanel === 'menu' ? (
            <GlassCard
              {...glassCardEffects}
              radius={20}
              style={[styles.actionMenu, { bottom: Math.max(insets.bottom, 12) + 136 }]}
              contentStyle={styles.actionMenuContent}
            >
              <Pressable
                accessibilityRole="button"
                onPress={() => setActivePanel('attempts')}
                style={styles.actionMenuItem}
              >
                <Feather name="grid" size={19} color="#10166B" />
                <Text style={styles.actionMenuText}>Attempt</Text>
              </Pressable>
              {onFinish ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={requestSubmit}
                  style={styles.actionMenuItem}
                >
                  <Feather name="check-circle" size={19} color="#10166B" />
                  <Text style={styles.actionMenuText}>Submit</Text>
                </Pressable>
              ) : null}
              <Pressable
                accessibilityRole="button"
                onPress={requestCancel}
                style={styles.actionMenuItem}
              >
                <Feather name="x-circle" size={19} color="#D62839" />
                <Text style={[styles.actionMenuText, styles.cancelMenuText]}>Cancel</Text>
              </Pressable>
            </GlassCard>
          ) : activePanel === 'attempts' ? (
            <View
              style={[
                styles.attemptPanel,
                {
                  paddingTop: insets.top,
                  paddingBottom: Math.max(insets.bottom, 12),
                },
              ]}
            >
              <View style={styles.attemptTabs}>
                {['grid', 'list'].map((view) => {
                  const isSelected = attemptView === view;
                  return (
                    <Pressable
                      key={view}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: isSelected }}
                      onPress={() => setAttemptView(view)}
                      style={[styles.attemptTab, isSelected && styles.attemptTabSelected]}
                    >
                      <Text style={[styles.attemptTabText, isSelected && styles.attemptTabTextSelected]}>
                        {view === 'grid' ? 'Grid View' : 'List View'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <ScrollView
                style={styles.attemptPanelScroll}
                contentContainerStyle={styles.attemptPanelContent}
                showsVerticalScrollIndicator={false}
              >
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setActivePanel(null);
                    setConfirmation({
                      title: 'Assessment instructions',
                      message: 'Select a question number to go to it. Blue questions are answered; outlined questions are unanswered.',
                      actions: [{ label: 'Got it', variant: 'primary' }],
                    });
                  }}
                  style={styles.instructionsRow}
                >
                  <Feather name="info" size={28} color="#111111" />
                  <Text style={styles.instructionsText}>View Instructions</Text>
                </Pressable>

                <View style={styles.questionLegend}>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendDot, styles.legendDotAttempted]} />
                    <Text style={styles.legendText}>Attempted</Text>
                  </View>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendDot, styles.legendDotUnattempted]} />
                    <Text style={styles.legendText}>Unattempted</Text>
                  </View>
                </View>

                <View style={styles.attemptSectionHeader}>
                  <Text style={styles.attemptSectionTitle}>Test</Text>
                  <Feather name="chevron-up" size={24} color="#89939A" />
                </View>
                <View style={styles.attemptProgressTrack}>
                  <View style={[styles.attemptProgressFill, { width: `${attemptProgress * 100}%` }]} />
                </View>
                <View style={styles.attemptTotals}>
                  <View style={styles.attemptTotalItem}>
                    <View style={[styles.legendDot, styles.legendDotAttempted]} />
                    <Text style={styles.attemptTotalText}>{attemptedCount} Attempted</Text>
                  </View>
                  <View style={styles.attemptTotalItem}>
                    <View style={[styles.legendDot, styles.legendDotUnattempted]} />
                    <Text style={styles.attemptTotalText}>{unansweredCount} Unattempted</Text>
                  </View>
                </View>

                {attemptView === 'grid' ? (
                  <View style={styles.questionGrid}>
                    {questions.map((item, index) => {
                      const isAttempted = answers[index] !== null;
                      const isCurrent = index === questionIndex;
                      return (
                        <Pressable
                          key={item.id}
                          accessibilityRole="button"
                          accessibilityLabel={`Go to question ${index + 1}${isAttempted ? ', attempted' : ', unattempted'}`}
                          onPress={() => {
                            changeQuestion(index);
                            setActivePanel(null);
                          }}
                          style={[
                            styles.questionGridItemPressable,
                            {
                              width: attemptCellSize,
                              height: attemptCellSize,
                              borderRadius: attemptCellSize / 2,
                            },
                            isAttempted && styles.questionGridItemAttempted,
                            isCurrent && styles.questionGridItemCurrent,
                          ]}
                        >
                          <Text
                            style={[
                              styles.questionGridNumber,
                              isAttempted && styles.questionGridNumberAttempted,
                            ]}
                          >
                            {index + 1}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : (
                  <View style={styles.questionList}>
                    {questions.map((item, index) => {
                      const isAttempted = answers[index] !== null;
                      return (
                        <Pressable
                          key={item.id}
                          accessibilityRole="button"
                          accessibilityLabel={`Go to question ${index + 1}${isAttempted ? ', attempted' : ', unattempted'}`}
                          onPress={() => {
                            changeQuestion(index);
                            setActivePanel(null);
                          }}
                          style={[
                            styles.questionListItem,
                            index === questionIndex && styles.questionListItemCurrent,
                          ]}
                        >
                          <View
                            style={[
                              styles.questionListNumber,
                              isAttempted && styles.questionListNumberAttempted,
                            ]}
                          >
                            <Text
                              style={[
                                styles.questionGridNumber,
                                isAttempted && styles.questionGridNumberAttempted,
                              ]}
                            >
                              {index + 1}
                            </Text>
                          </View>
                          <View style={styles.questionListCopy}>
                            <Text style={styles.questionListTitle}>Question {index + 1}</Text>
                            <Text numberOfLines={1} style={styles.questionListPrompt}>{item.text}</Text>
                          </View>
                          <Text style={styles.questionListStatus}>
                            {isAttempted ? 'Attempted' : 'Unattempted'}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              </ScrollView>

              <Pressable
                accessibilityRole="button"
                onPress={onFinish ? requestSubmit : () => setActivePanel(null)}
                style={styles.attemptSubmitButton}
              >
                <Text style={styles.attemptSubmitText}>{onFinish ? 'SUBMIT TEST' : 'CLOSE'}</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </Modal>
      <ThemedAlert
        visible={confirmation !== null}
        title={confirmation?.title}
        message={confirmation?.message}
        contentPadding={22}
        actions={confirmation?.actions.map((action) => ({
          ...action,
          onPress: () => {
            setConfirmation(null);
            action.onPress?.();
          },
        }))}
        onRequestClose={() => setConfirmation(null)}
      />
      <View style={[
        styles.footer,
        isAssessment && styles.assessmentFooter,
        { paddingBottom: Math.max(insets.bottom, 12) },
      ]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous question"
          accessibilityState={{ disabled: questionIndex === 0 }}
          disabled={questionIndex === 0}
          onPress={() => changeQuestion(questionIndex - 1)}
          style={[
            styles.footerButton,
            isAssessment && styles.assessmentFooterButton,
            questionIndex === 0 && (isAssessment ? styles.assessmentPreviousDisabled : styles.navigationDisabled),
          ]}
        >
          <Feather name="arrow-left" size={20} color={isAssessment ? '#555555' : '#10166B'} />
          <Text style={[styles.footerPreviousText, isAssessment && styles.assessmentFooterText]}>Previous</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            isLastQuestion && onFinish
              ? selectedOption !== null ? 'Finish test' : 'Open test actions'
              : isLastQuestion
                ? 'Restart questions'
                : 'Next question'
          }
          onPress={() => {
            if (isLastQuestion && onFinish) {
              if (selectedOption !== null) {
                finishTest();
              } else {
                setActivePanel('menu');
              }
              return;
            }
            changeQuestion((questionIndex + 1) % questions.length);
          }}
          style={[styles.footerNextButton, isAssessment && styles.assessmentFooterNextButton]}
        >
          {!isAssessment ? <LinearGradient
            pointerEvents="none"
            colors={theme.accent}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={styles.footerNextGradient}
          /> : null}
          <Text style={[styles.footerNextText, isAssessment && styles.assessmentFooterText]}>
            {isLastQuestion
              ? onFinish
                ? selectedOption !== null ? 'Finish Test' : 'Test options'
                : 'Restart'
              : 'Next'}
          </Text>
          <Feather name="arrow-right" size={20} color={isAssessment ? '#555555' : '#FFFFFF'} />
        </Pressable>
      </View>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  screenContent: {
    flex: 1,
    paddingHorizontal: 22,
  },
  header: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 0,
  },
  headerButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.85)',
    backgroundColor: 'rgba(255,255,255,0.60)',
  },
  headerTitle: {
    flex: 1,
    marginHorizontal: 12,
    color: '#10166B',
    fontSize: 18,
    textAlign: 'center',
    fontFamily: typography.fontFamily.semiBold,
  },
  assessmentHeaderButton: {
    width: 36,
    borderWidth: 0,
    backgroundColor: 'transparent',
  },
  assessmentHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  assessmentHeaderTitle: {
    color: '#414141',
    fontSize: 22,
    fontFamily: typography.fontFamily.bold,
  },
  assessmentProgress: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingHorizontal: 16,
    borderRadius: 28,
    backgroundColor: '#E5E5E7',
  },
  assessmentProgressLabel: {
    color: '#444444',
    fontSize: 16,
    fontFamily: typography.fontFamily.bold,
  },
  assessmentProgressDivider: {
    width: 2,
    height: 38,
    marginHorizontal: 12,
    backgroundColor: '#666666',
  },
  assessmentTimer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  assessmentTimerLabel: {
    color: '#555555',
    fontSize: 10,
    lineHeight: 13,
    fontFamily: typography.fontFamily.semiBold,
  },
  assessmentTimerText: {
    color: '#3F3F3F',
    fontSize: 15,
    lineHeight: 18,
    fontVariant: ['tabular-nums'],
    fontFamily: typography.fontFamily.bold,
  },
  progressCard: {
    marginHorizontal: 0,
    marginTop: 12,
  },
  progressCardContent: {
    padding: 18,
  },
  progressTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  progressLabel: {
    color: '#10166B',
    fontSize: 16,
    fontFamily: typography.fontFamily.semiBold,
  },
  timer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  timerText: {
    color: '#10166B',
    fontSize: 16,
    fontVariant: ['tabular-nums'],
    fontFamily: typography.fontFamily.semiBold,
  },
  progressTrack: {
    height: 8,
    overflow: 'hidden',
    borderRadius: 4,
    backgroundColor: 'rgba(16,22,107,0.12)',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  questionScroll: {
    flex: 1,
    marginTop: 12,
  },
  questionContent: {
    paddingHorizontal: 0,
    paddingBottom: 20,
    gap: 14,
  },
  questionCard: {
    width: '100%',
  },
  questionCardContent: {
    padding: 18,
  },
  assessmentQuestionCard: {
    width: '100%',
    paddingTop: 18,
    paddingBottom: 4,
  },
  assessmentQuestionText: {
    width: '100%',
    color: '#424242',
    fontSize: 20,
    lineHeight: 27,
    fontFamily: typography.fontFamily.bold,
    textAlign: 'left',
  },
  justificationText: {
    width: '100%',
    textAlign: 'left',
  },
  assessmentImageFrame: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  questionText: {
    color: '#100568',
    fontSize: 21,
    lineHeight: 29,
    fontFamily: typography.fontFamily.semiBold,
    marginTop: 0,
  },
  questionMetadata: {
    color: theme.muted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 10,
    fontFamily: typography.fontFamily.medium,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  emptyTitle: {
    color: '#100568',
    fontSize: 22,
    textAlign: 'center',
    fontFamily: typography.fontFamily.bold,
  },
  emptyMessage: {
    color: theme.muted,
    fontSize: 15,
    lineHeight: 22,
    marginTop: 10,
    textAlign: 'center',
    fontFamily: typography.fontFamily.regular,
  },
  emptyButton: {
    marginTop: 20,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 22,
    backgroundColor: '#10166B',
  },
  emptyButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: typography.fontFamily.semiBold,
  },
  imageFrame: {
    width: '100%',
  },
  imageFrameContent: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
  },
  questionImage: {
    borderRadius: 18,
  },
  sectionHeading: {
    marginTop: 2,
    color: '#100568',
    fontSize: 18,
    fontFamily: typography.fontFamily.semiBold,
  },
  options: {
    gap: 10,
  },
  optionPressable: {
    width: '100%',
  },
  optionGlass: {
    width: '100%',
  },
  assessmentOptionCard: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 22,
    borderBottomWidth: 1,
    borderBottomColor: '#A8A8A8',
    backgroundColor: '#FFFFFF',
    shadowColor: '#777777',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 2,
    elevation: 1,
  },
  assessmentOptionSelected: {
    borderWidth: 1,
    borderColor: '#A3A3A3',
  },
  assessmentOptionSelectedAfterCompletion: {
    borderWidth: 1,
    borderColor: '#7AB895',
    backgroundColor: '#E7F5ED',
  },
  assessmentOptionCorrect: {
    backgroundColor: '#E7F5ED',
    borderBottomColor: '#7AB895',
  },
  assessmentOptionIncorrect: {
    backgroundColor: '#FCECED',
    borderBottomColor: '#D68A8E',
  },
  assessmentOptionLetter: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 17,
    backgroundColor: '#D8D8D8',
  },
  assessmentOptionLetterSelected: {
    backgroundColor: '#C4C4C4',
  },
  assessmentOptionLetterAfterCompletion: {
    backgroundColor: '#A8D8B8',
  },
  assessmentOptionLetterText: {
    color: '#363636',
    fontSize: 16,
    fontFamily: typography.fontFamily.bold,
  },
  assessmentOptionText: {
    flex: 1,
    color: '#454545',
    fontSize: 17,
    lineHeight: 23,
    fontFamily: typography.fontFamily.semiBold,
  },
  optionCard: {
    position: 'relative',
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  optionRichContent: {
    flex: 1,
    minWidth: 0,
  },
  optionCorrect: {
    backgroundColor: 'transparent',
  },
  optionIncorrect: {
    backgroundColor: 'rgba(229,72,77,0.14)',
  },
  optionLetter: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 19,
    backgroundColor: 'rgba(160,210,245,0.45)',
  },
  optionLetterText: {
    color: '#100568',
    fontSize: 17,
    fontFamily: typography.fontFamily.bold,
  },
  optionLetterCorrect: {
    backgroundColor: 'rgba(255,255,255,0.24)',
  },
  optionTextCorrect: {
    color: '#FFFFFF',
  },
  optionText: {
    flex: 1,
    color: '#100568',
    fontSize: 17,
    lineHeight: 24,
    fontFamily: typography.fontFamily.semiBold,
  },
  radio: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: '#8FA6D6',
  },
  radioOn: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    backgroundColor: 'rgba(255,255,255,0.65)',
    shadowColor: '#0AA',
    shadowOpacity: 0.35,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
  },
  radioDot: {
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: '#0FB5B0',
  },
  resultIndicator: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: '#13A98B',
  },
  resultIndicatorIncorrect: {
    backgroundColor: '#E5484D',
  },
  answerFeedback: {
    position: 'relative',
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  correctFeedback: {
    backgroundColor: 'transparent',
  },
  incorrectFeedback: {
    backgroundColor: 'rgba(228,123,138,0.18)',
  },
  unscoredFeedback: {
    backgroundColor: 'rgba(18,169,201,0.12)',
  },
  feedbackIcon: {
    color: '#087B65',
    fontSize: 22,
    fontFamily: typography.fontFamily.bold,
  },
  answerFeedbackCard: {
    paddingHorizontal: 16,
  },
  feedbackText: {
    flex: 1,
    color: '#100568',
    fontSize: 15,
    fontFamily: typography.fontFamily.semiBold,
  },
  feedbackTextCorrect: {
    color: '#FFFFFF',
  },
  explanationCard: {
    padding: 18,
  },
  explanationHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  explanationCheck: {
    color: '#078769',
    fontSize: 21,
    fontFamily: typography.fontFamily.bold,
  },
  explanationHeading: {
    color: '#100568',
    fontSize: 18,
    fontFamily: typography.fontFamily.bold,
  },
  explanationText: {
    color: '#25316F',
    fontSize: 15,
    lineHeight: 23,
    fontFamily: typography.fontFamily.regular,
  },
  explanationImageFrame: {
    marginTop: 14,
  },
  explanationImageFrameContent: {
    alignItems: 'center',
    padding: 8,
  },
  explanationImage: {
    width: '100%',
    maxHeight: 320,
  },
  table: {
    marginTop: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(16,22,107,0.16)',
    borderRadius: 14,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(16,22,107,0.12)',
    backgroundColor: 'rgba(255,255,255,0.48)',
  },
  tableHeader: {
    backgroundColor: 'rgba(0,201,232,0.16)',
  },
  tableLastRow: {
    borderBottomWidth: 0,
  },
  tableCell: {
    flex: 1,
    paddingHorizontal: 10,
    paddingVertical: 10,
    color: '#100568',
    fontSize: 13,
    lineHeight: 18,
    fontFamily: typography.fontFamily.regular,
  },
  tableHeaderText: {
    fontFamily: typography.fontFamily.semiBold,
  },
  footer: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 22,
    paddingTop: 8,
    backgroundColor: 'rgba(190,240,247,0.35)',
  },
  assessmentFooter: {
    paddingTop: 8,
    backgroundColor: 'transparent',
  },
  footerButton: {
    flex: 1,
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 30,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.95)',
    backgroundColor: 'rgba(255,255,255,0.58)',
  },
  footerNextButton: {
    position: 'relative',
    overflow: 'hidden',
    flex: 1,
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 30,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.95)',
    backgroundColor: 'transparent',
    shadowColor: '#005B78',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 4,
  },
  footerNextGradient: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 30,
  },
  assessmentFooterButton: {
    height: 46,
    borderWidth: 0,
    borderBottomWidth: 1,
    borderBottomColor: '#A6A6A6',
    borderRadius: 26,
    backgroundColor: '#DADADA',
    shadowOpacity: 0,
    elevation: 0,
  },
  assessmentPreviousDisabled: {
    opacity: 1,
    backgroundColor: '#DADADA',
  },
  assessmentFooterNextButton: {
    height: 46,
    borderWidth: 0,
    borderBottomWidth: 1,
    borderBottomColor: '#A6A6A6',
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    shadowColor: '#777777',
    shadowOpacity: 0.12,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  assessmentFooterText: {
    color: '#454545',
    fontSize: 16,
    fontFamily: typography.fontFamily.medium,
  },
  navigationDisabled: {
    opacity: 0.42,
  },
  attemptFab: {
    position: 'absolute',
    right: 22,
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 28,
    backgroundColor: 'transparent',
    elevation: 6,
    shadowColor: '#10166B',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
  },
  attemptFabGradient: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 28,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(10,18,70,0.48)',
  },
  actionMenu: {
    position: 'absolute',
    right: 22,
    width: 190,
  },
  actionMenuContent: {
    padding: 8,
  },
  actionMenuItem: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  actionMenuText: {
    color: '#10166B',
    fontSize: 16,
    fontFamily: typography.fontFamily.semiBold,
  },
  cancelMenuText: {
    color: '#D62839',
  },
  attemptPanel: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    width: '84%',
    maxWidth: 620,
    paddingHorizontal: 20,
    backgroundColor: '#FFFFFF',
    elevation: 18,
    shadowColor: '#000000',
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: -4, height: 0 },
  },
  attemptTabs: {
    height: 64,
    flexDirection: 'row',
    marginHorizontal: -20,
    borderBottomWidth: 1,
    borderBottomColor: '#D5DBDF',
  },
  attemptTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 4,
    borderBottomColor: 'transparent',
  },
  attemptTabSelected: {
    borderBottomColor: '#262626',
  },
  attemptTabText: {
    color: '#8B969B',
    fontSize: 16,
    fontFamily: typography.fontFamily.semiBold,
  },
  attemptTabTextSelected: {
    color: '#282828',
  },
  attemptPanelScroll: {
    flex: 1,
  },
  attemptPanelContent: {
    paddingBottom: 20,
  },
  instructionsRow: {
    minHeight: 92,
    alignItems: 'center',
    flexDirection: 'row',
    gap: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#D5DBDF',
  },
  instructionsText: {
    color: '#292929',
    fontSize: 19,
    fontFamily: typography.fontFamily.medium,
  },
  attemptSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 44,
    marginBottom: 12,
  },
  attemptSectionTitle: {
    color: '#292929',
    fontSize: 20,
    fontFamily: typography.fontFamily.bold,
  },
  attemptProgressTrack: {
    height: 6,
    overflow: 'hidden',
    borderRadius: 3,
    backgroundColor: '#E2E6E8',
  },
  attemptProgressFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: '#4C8BF5',
  },
  attemptTotals: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 22,
    marginTop: 24,
  },
  attemptTotalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  attemptTotalText: {
    color: '#3E4549',
    fontSize: 13,
    fontFamily: typography.fontFamily.medium,
  },
  questionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 22,
  },
  questionLegend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 22,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  legendDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  legendDotAttempted: {
    backgroundColor: '#4C8BF5',
  },
  legendDotUnattempted: {
    backgroundColor: '#929CA1',
  },
  legendText: {
    color: '#3E4549',
    fontSize: 13,
    fontFamily: typography.fontFamily.medium,
  },
  questionGridItemPressable: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#89959A',
    backgroundColor: '#FFFFFF',
  },
  questionGridItemAttempted: {
    borderColor: '#4C8BF5',
    backgroundColor: '#4C8BF5',
  },
  questionGridItemCurrent: {
    borderWidth: 2,
    borderColor: '#202020',
  },
  questionGridNumber: {
    color: '#333333',
    fontSize: 14,
    fontFamily: typography.fontFamily.semiBold,
  },
  questionGridNumberAttempted: {
    color: '#FFFFFF',
    fontFamily: typography.fontFamily.bold,
  },
  questionList: {
    gap: 8,
    marginTop: 22,
  },
  questionListItem: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#E0E5E7',
    borderRadius: 12,
  },
  questionListItemCurrent: {
    borderColor: '#4C8BF5',
  },
  questionListNumber: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#929CA1',
    borderRadius: 19,
  },
  questionListNumberAttempted: {
    borderColor: '#4C8BF5',
    backgroundColor: '#4C8BF5',
  },
  questionListCopy: {
    flex: 1,
    minWidth: 0,
  },
  questionListTitle: {
    color: '#292929',
    fontSize: 14,
    fontFamily: typography.fontFamily.semiBold,
  },
  questionListPrompt: {
    color: '#6B7478',
    fontSize: 12,
    fontFamily: typography.fontFamily.regular,
  },
  questionListStatus: {
    color: '#6B7478',
    fontSize: 10,
    fontFamily: typography.fontFamily.medium,
  },
  attemptSubmitButton: {
    minHeight: 64,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    borderRadius: 14,
    backgroundColor: '#88A6B0',
  },
  attemptSubmitText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontFamily: typography.fontFamily.bold,
  },
  footerPreviousText: {
    color: '#100568',
    fontSize: 16,
    fontFamily: typography.fontFamily.semiBold,
  },
  footerNextText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: typography.fontFamily.bold,
  },
});
