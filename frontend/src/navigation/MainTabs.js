import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, BackHandler } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import ThemedAlert from '../components/ThemedAlert';
import HomeScreen from '../screens/home/HomeScreen';
import ImageBankScreen from '../screens/home/ImageBankScreen';
import NotificationsScreen from '../screens/home/NotificationsScreen';
import PdfScreen from '../screens/home/pdfscreen';
import GrandTestScreen from '../screens/testSeries/GrandTestScreen';
import ImageBasedTestScreen from '../screens/testSeries/ImageBasedTestScreen';
import QBankScreen, { toQuestion } from '../screens/testSeries/QBankScreen';
import SubjectWiseTestScreen from '../screens/testSeries/SubjectWiseTestScreen';
import TestSeriesScreen from '../screens/testSeries/TestSeriesScreen';
import QuestionScreen from '../screens/testSeries/QuestionScreen';
import GrandTestResultScreen, { AnswerReviewScreen } from '../screens/testSeries/GrandTestResultScreen';
import ImageBasedTestResultScreen from '../screens/testSeries/ImageBasedTestResultScreen';
import VideoLibraryScreen from '../screens/learning/VideoLibraryScreen';
import AnatomyVideoCardScreen from '../screens/learning/video/anatomy/videocard';
import VideoPlaybackScreen from '../screens/learning/VideoPlaybackScreen';
import ProfileScreen from '../screens/profile/ProfileScreen';
import MyAttemptsScreen from '../screens/profile/MyAttemptsScreen';
import PerformanceScreen from '../screens/profile/PerformanceScreen';
import BookmarksScreen from '../screens/profile/BookmarksScreen';
import BookmarkDetailScreen from '../screens/profile/BookmarkDetailScreen';
import PreviewDetailScreen from '../screens/PreviewDetailScreen';
import StudyFileReaderScreen from '../screens/home/StudyFileReaderScreen';
import DailyQuestionScreen from '../screens/home/DailyQuestionScreen';
import CheckoutScreen from '../screens/checkout/CheckoutScreen';
import PaymentSuccessScreen from '../screens/checkout/PaymentSuccessScreen';
import PaymentFailedScreen from '../screens/checkout/PaymentFailedScreen';
import { fetchQuestionBank } from '../services/questionBankService';
import { fetchUserEntitlements } from '../services/paymentService';
import { fetchVideos } from '../services/studyFileService';
import {
  consumeAssessmentReset,
  fetchAssessmentLeaderboard,
  submitAssessmentResult,
} from '../services/authService';

const TEST_LOCKS_STORAGE_KEY = 'splenexa.test-locks.v1';
const TEST_HISTORY_STORAGE_KEY = 'splenexa.test-history.v1';
const BOOKMARKS_INDEX_STORAGE_KEY = 'splenexa.bookmarks.index.v2';
const BOOKMARK_STORAGE_KEY_PREFIX = 'splenexa.bookmark.v2.';
const LEARNING_STREAK_STORAGE_KEY = 'splenexa.learning-streak.v1';
const STREAK_RESET_DATE = '2026-11-07';
const STREAK_RESET_MARKER_KEY = 'splenexa.learning-streak-reset.2026-11-07';
const DAILY_QUESTION_STORAGE_KEY_PREFIX = 'splenexa.daily-question.';
const DAILY_QUESTION_SELECTION_KEY_PREFIX = 'splenexa.daily-question-selection.';
const LAST_WATCHED_VIDEO_STORAGE_KEY = 'splenexa.last-watched-video.v1';
const VIDEO_PROGRESS_STORAGE_KEY = 'splenexa.video-progress.v1';

const TEST_CATEGORIES = {
  grandTest: 'Grand Test',
  imageBasedTest: 'Image Based Test',
  subjectWiseTest: 'Subject-wise Test',
  qBank: 'Q-Bank',
  questionBankTest: 'Question Bank Test',
};

function getBookmarkStorageId(identity) {
  let firstHash = 0x811c9dc5;
  let secondHash = 0x9e3779b9;

  for (let index = 0; index < identity.length; index += 1) {
    const code = identity.charCodeAt(index);
    firstHash = Math.imul(firstHash ^ code, 0x01000193);
    secondHash = Math.imul(secondHash ^ code, 0x85ebca6b);
  }

  return `q.${(firstHash >>> 0).toString(36)}.${(secondHash >>> 0).toString(36)}`;
}

function getLocalDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getCurrentWeekStreakDays(activityDates, today = new Date()) {
  const completedDates = new Set(activityDates);
  const monday = new Date(today);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const todayKey = getLocalDateKey(today);
  const labels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

  return labels.map((label, index) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + index);
    const dateKey = getLocalDateKey(date);
    return {
      label,
      date: date.getDate(),
      completed: completedDates.has(dateKey),
      isToday: dateKey === todayKey,
    };
  });
}

function getCurrentStreakLength(activityDates, today = new Date()) {
  const completedDates = new Set(activityDates);
  const currentDate = new Date(today);
  currentDate.setHours(0, 0, 0, 0);
  if (!completedDates.has(getLocalDateKey(currentDate))) {
    currentDate.setDate(currentDate.getDate() - 1);
  }

  let streakLength = 0;
  while (streakLength < 7 && completedDates.has(getLocalDateKey(currentDate))) {
    streakLength += 1;
    currentDate.setDate(currentDate.getDate() - 1);
  }
  return streakLength;
}

export default function MainTabs({
  userName,
  email,
  phoneNumber,
  userState,
  batchYear,
  onSaveEmail,
  onNotificationPress,
  onSignOut,
}) {
  const [activeScreen, setActiveScreen] = useState('home');
  const [checkoutReturnScreen, setCheckoutReturnScreen] = useState('home');
  const [paymentResult, setPaymentResult] = useState(null);
  const [entitledProductIds, setEntitledProductIds] = useState(() => new Set());
  const [entitlementsLoaded, setEntitlementsLoaded] = useState(false);
  const [entitlementsLoadError, setEntitlementsLoadError] = useState(null);
  const [nextEntitlementExpiry, setNextEntitlementExpiry] = useState(null);
  const [activePlanExpiry, setActivePlanExpiry] = useState(null);
  const [activePlanProducts, setActivePlanProducts] = useState([]);
  const [entitlementRevision, setEntitlementRevision] = useState(0);
  const [mcqProductCache, setMcqProductCache] = useState(null);
  const [previewTitle, setPreviewTitle] = useState('');
  const [previewReturnScreen, setPreviewReturnScreen] = useState('home');
  const [selectedStudyFile, setSelectedStudyFile] = useState(null);
  const [studyFileReturnScreen, setStudyFileReturnScreen] = useState('pdfLibrary');
  const [libraryReturnScreen, setLibraryReturnScreen] = useState('home');
  const [notificationReturnScreen, setNotificationReturnScreen] = useState('home');
  const [videoTopicReturnScreen, setVideoTopicReturnScreen] = useState('videos');
  const [videoPlayerReturnScreen, setVideoPlayerReturnScreen] = useState('videoTopic');
  const [videoSubjectVideos, setVideoSubjectVideos] = useState([]);
  const [videoProgress, setVideoProgress] = useState({});
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [lastWatchedVideo, setLastWatchedVideo] = useState(null);
  const [questionTitle, setQuestionTitle] = useState('');
  const [questionReturnScreen, setQuestionReturnScreen] = useState('testSeries');
  const [questionBackScreen, setQuestionBackScreen] = useState('testSeriesTests');
  const [questionTestKey, setQuestionTestKey] = useState('');
  const [questionConfig, setQuestionConfig] = useState(null);
  const [selectedQBankProductId, setSelectedQBankProductId] = useState(null);
  const [testLocks, setTestLocks] = useState({});
  const [testLocksLoaded, setTestLocksLoaded] = useState(false);
  const [testLocksLoadError, setTestLocksLoadError] = useState(null);
  const [attemptHistory, setAttemptHistory] = useState([]);
  const [attemptHistoryLoaded, setAttemptHistoryLoaded] = useState(false);
  const [attemptHistoryLoadError, setAttemptHistoryLoadError] = useState(null);
  const [bookmarks, setBookmarks] = useState([]);
  const [selectedBookmark, setSelectedBookmark] = useState(null);
  const [activityDates, setActivityDates] = useState([]);
  const [streakLoaded, setStreakLoaded] = useState(false);
  const [streakLoadError, setStreakLoadError] = useState(null);
  const [dailyQuestion, setDailyQuestion] = useState(null);
  const [dailyQuestionReady, setDailyQuestionReady] = useState(false);
  const [dailyQuestionLoadError, setDailyQuestionLoadError] = useState(null);
  const [dailyQuestionAnswer, setDailyQuestionAnswer] = useState(null);
  const [bookmarksLoaded, setBookmarksLoaded] = useState(false);
  const [bookmarksLoadError, setBookmarksLoadError] = useState(null);
  const [questionProgress, setQuestionProgress] = useState({ attempted: 0, total: 0 });
  const [appAlert, setAppAlert] = useState(null);
  const [resultData, setResultData] = useState(null);
  const [resultTestTitle, setResultTestTitle] = useState('Grand Test 4');
  const [answerReviewReturnScreen, setAnswerReviewReturnScreen] = useState('grandTestResult');
  const [resultSubjectName, setResultSubjectName] = useState('Anatomy');
  const [videoSubjectTitle, setVideoSubjectTitle] = useState('Anatomy');
  const attemptHistoryRef = useRef([]);
  const historySaveQueueRef = useRef(Promise.resolve());
  const bookmarksRef = useRef([]);
  const bookmarkSaveQueueRef = useRef(Promise.resolve());
  const activityDatesRef = useRef([]);
  const streakSaveQueueRef = useRef(Promise.resolve());
  const videoProgressRef = useRef({});
  const videoProgressSaveQueueRef = useRef(Promise.resolve());
  const streakLoadPromiseRef = useRef(null);
  const streakLoadFailedRef = useRef(false);
  const attemptLocksMigratedRef = useRef(false);
  const entitledProductIdsRef = useRef(new Set());
  const requestUpgradeRef = useRef(null);

  useEffect(() => {
    let active = true;
    const restoreLastWatchedVideo = async () => {
      try {
        const videoId = await SecureStore.getItemAsync(LAST_WATCHED_VIDEO_STORAGE_KEY);
        if (!active || !videoId) return;
        const videos = await fetchVideos();
        const video = videos.find((item) => String(item.id) === videoId);
        if (!video) {
          await SecureStore.deleteItemAsync(LAST_WATCHED_VIDEO_STORAGE_KEY);
          return;
        }
        if (active) setLastWatchedVideo(video);
      } catch (error) {
        console.error('Unable to load the last watched video.', error);
      }
    };
    restoreLastWatchedVideo();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const restoreVideoProgress = async () => {
      try {
        const storedProgress = await SecureStore.getItemAsync(VIDEO_PROGRESS_STORAGE_KEY);
        if (!storedProgress) return;

        const parsedProgress = JSON.parse(storedProgress);
        if (!parsedProgress || typeof parsedProgress !== 'object' || Array.isArray(parsedProgress)) {
          throw new Error('Saved video progress must be an object.');
        }

        const restoredProgress = {};
        Object.entries(parsedProgress).forEach(([videoId, progress]) => {
          if (!videoId || typeof progress !== 'number' || !Number.isFinite(progress) || progress < 0 || progress > 1) {
            throw new Error('Saved video progress contains an invalid entry.');
          }
          restoredProgress[videoId] = progress;
        });

        if (!active) return;
        const mergedProgress = { ...restoredProgress };
        Object.entries(videoProgressRef.current).forEach(([videoId, progress]) => {
          mergedProgress[videoId] = Math.max(mergedProgress[videoId] || 0, progress);
        });
        videoProgressRef.current = mergedProgress;
        setVideoProgress(mergedProgress);
      } catch (error) {
        console.error('Unable to restore saved video progress.', error);
      }
    };
    restoreVideoProgress();
    return () => {
      active = false;
    };
  }, []);

  const refreshProductAccess = useCallback(async (promptOnRevocation = true) => {
    let activeProductIds = null;
    try {
      const entitlements = await fetchUserEntitlements();
      const productIds = entitlements.flatMap((entitlement) => entitlement.productIds);
      activeProductIds = new Set(productIds);
      const previousProductIds = entitledProductIdsRef.current;
      const accessChanged =
        activeProductIds.size !== previousProductIds.size ||
        [...activeProductIds].some((productId) => !previousProductIds.has(productId));
      const revokedProductId = [...previousProductIds].find((productId) => !activeProductIds.has(productId));
      entitledProductIdsRef.current = activeProductIds;
      if (accessChanged) {
        setEntitledProductIds(activeProductIds);
        setEntitlementRevision((revision) => revision + 1);
      }
      if (promptOnRevocation && revokedProductId && AppState.currentState === 'active') {
        const productNames = {
          'pdf-library': 'PDF Library',
          'image-based-test': 'Image Based Tests',
          'video-library': 'Video Library',
        };
        requestUpgradeRef.current?.(productNames[revokedProductId] || 'this course');
      }
      const activeExpiries = entitlements
        .map((entitlement) => Date.parse(entitlement.validUntil))
        .filter((expiry) => Number.isFinite(expiry) && expiry > Date.now());
      setNextEntitlementExpiry(activeExpiries.length ? Math.min(...activeExpiries) : null);
      const activeEntitlements = entitlements
        .map((entitlement) => ({
          planId: entitlement.planId,
          productIds: entitlement.productIds,
          durationMonths: entitlement.durationMonths,
          startsAt: entitlement.startsAt,
          expiry: Date.parse(entitlement.validUntil),
        }))
        .filter((entitlement) => Number.isFinite(entitlement.expiry) && entitlement.expiry > Date.now());
      const activeProductsById = new Map();
      activeEntitlements.forEach((entitlement) => {
        const durationMonths = Number(entitlement.durationMonths);
        const startsAt = Date.parse(entitlement.startsAt);
        const durationDays = Math.round((entitlement.expiry - startsAt) / 86400000);
        const durationLabel = entitlement.planId &&
          Number.isSafeInteger(durationMonths) &&
          durationMonths > 0
          ? `${durationMonths} month${durationMonths === 1 ? '' : 's'}`
          : Number.isFinite(startsAt) && Number.isSafeInteger(durationDays) && durationDays > 0
            ? `${durationDays} days`
            : '';
        entitlement.productIds.forEach((productId) => {
          const id = String(productId);
          const currentAccess = activeProductsById.get(id);
          if (!currentAccess || entitlement.expiry > currentAccess.expiry) {
            activeProductsById.set(id, { productId: id, durationLabel, expiry: entitlement.expiry });
          }
        });
      });
      setActivePlanProducts([...activeProductsById.values()].map(({ productId, durationLabel }) => ({
        productId,
        durationLabel,
      })));
      const activePlans = activeEntitlements
        .filter((entitlement) => typeof entitlement.planId === 'string' && entitlement.planId)
        .sort((left, right) => right.expiry - left.expiry);
      if (activePlans.length) {
        setActivePlanExpiry(activePlans[0].expiry);
      } else {
        const activeGrants = activeEntitlements.filter((entitlement) => !entitlement.planId);
        const latestGrantExpiry = activeGrants.length
          ? Math.max(...activeGrants.map((grant) => grant.expiry))
          : null;
        setActivePlanExpiry(latestGrantExpiry);
      }
      setEntitlementsLoadError(null);
    } catch (error) {
      console.error('Unable to load product access.', error);
      const accessChanged = entitledProductIdsRef.current.size > 0;
      entitledProductIdsRef.current = new Set();
      setEntitledProductIds(new Set());
      if (accessChanged) setEntitlementRevision((revision) => revision + 1);
      setNextEntitlementExpiry(null);
      setActivePlanExpiry(null);
      setActivePlanProducts([]);
      setEntitlementsLoadError(error);
    } finally {
      setEntitlementsLoaded(true);
    }
    return activeProductIds;
  }, []);

  useEffect(() => {
    refreshProductAccess();
  }, [refreshProductAccess]);

  useEffect(() => {
    if (!Number.isFinite(nextEntitlementExpiry)) return undefined;
    const remaining = Math.max(0, nextEntitlementExpiry - Date.now() + 1000);
    const refreshDelay = Math.min(remaining, 2147483647);
    const timer = setTimeout(refreshProductAccess, refreshDelay);
    return () => clearTimeout(timer);
  }, [nextEntitlementExpiry, refreshProductAccess]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshProductAccess();
    });
    return () => subscription.remove();
  }, [refreshProductAccess]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (AppState.currentState === 'active' && activeScreen !== 'home') {
        refreshProductAccess();
      }
    }, 15000);
    return () => clearInterval(timer);
  }, [activeScreen, refreshProductAccess]);

  useEffect(() => {
    let isMounted = true;
    const dateKey = getLocalDateKey(new Date());
    const selectionKey = `${DAILY_QUESTION_SELECTION_KEY_PREFIX}${dateKey}`;

    Promise.all([fetchQuestionBank(), SecureStore.getItemAsync(selectionKey)])
      .then(async ([catalog, savedQuestionId]) => {
        const questions = [];
        catalog.questions
          .filter((question) => String(question.status || 'Active').toLowerCase() === 'active')
          .forEach((question) => {
            try {
              questions.push(toQuestion(question));
            } catch (error) {
              console.warn(`Skipping incomplete daily question ${question.id || ''}.`, error.message);
            }
          });
        if (!questions.length) {
          if (isMounted) {
            setDailyQuestion(null);
            setDailyQuestionReady(true);
            setDailyQuestionLoadError(null);
          }
          return;
        }
        const selectedQuestion = questions.find(
          (question) => String(question.id) === savedQuestionId,
        );
        const question = selectedQuestion ||
          questions[Math.floor(Math.random() * questions.length)];
        if (!selectedQuestion) {
          await SecureStore.setItemAsync(selectionKey, String(question.id));
        }
        if (isMounted) {
          setDailyQuestion(question);
          setDailyQuestionReady(true);
          setDailyQuestionLoadError(null);
        }
      })
      .catch((error) => {
        console.warn('Unable to load daily question from the database.', error);
        if (isMounted) {
          setDailyQuestionLoadError(error);
          setDailyQuestionReady(true);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!dailyQuestion) return undefined;
    let isMounted = true;
    const answerKey =
      `${DAILY_QUESTION_STORAGE_KEY_PREFIX}${getLocalDateKey(new Date())}.` +
      String(dailyQuestion.id);

    setDailyQuestionAnswer(null);
    SecureStore.getItemAsync(answerKey)
      .then((savedAnswer) => {
        const parsedAnswer = savedAnswer === null ? null : Number(savedAnswer);
        if (
          parsedAnswer !== null &&
          (!Number.isInteger(parsedAnswer) ||
            parsedAnswer < 0 ||
            parsedAnswer >= dailyQuestion.options.length)
        ) {
          throw new Error('Saved daily question answer is invalid.');
        }
        if (isMounted) {
          setDailyQuestionAnswer(parsedAnswer);
        }
      })
      .catch((error) => {
        console.error('Unable to load daily question answer.', error);
      });

    return () => {
      isMounted = false;
    };
  }, [dailyQuestion]);

  useEffect(() => {
    let isMounted = true;

    const loadPromise = Promise.all([
      SecureStore.getItemAsync(LEARNING_STREAK_STORAGE_KEY),
      SecureStore.getItemAsync(STREAK_RESET_MARKER_KEY),
    ])
      .then(async ([storedActivityDates, resetApplied]) => {
        const parsedDates = storedActivityDates ? JSON.parse(storedActivityDates) : [];
        if (
          !Array.isArray(parsedDates) ||
          parsedDates.some(
            (date) => typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date),
          )
        ) {
          throw new Error('Stored learning streak data is invalid.');
        }
        let currentActivityDates = parsedDates;
        if (resetApplied !== '1') {
          currentActivityDates = parsedDates.filter((date) => date !== STREAK_RESET_DATE);
          await SecureStore.setItemAsync(
            LEARNING_STREAK_STORAGE_KEY,
            JSON.stringify(currentActivityDates),
          );
          await SecureStore.setItemAsync(STREAK_RESET_MARKER_KEY, '1');
        }
        if (isMounted) {
          activityDatesRef.current = currentActivityDates;
          setActivityDates(currentActivityDates);
          setStreakLoaded(true);
        }
      })
      .catch((error) => {
        console.error('Unable to load learning streak.', error);
        streakLoadFailedRef.current = true;
        if (isMounted) {
          setStreakLoadError(error);
          setStreakLoaded(true);
        }
      });
    streakLoadPromiseRef.current = loadPromise;

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    SecureStore.getItemAsync(TEST_LOCKS_STORAGE_KEY)
      .then((storedLocks) => {
        if (!isMounted) {
          return;
        }

        const parsedLocks = storedLocks ? JSON.parse(storedLocks) : {};
        if (!parsedLocks || typeof parsedLocks !== 'object' || Array.isArray(parsedLocks)) {
          throw new Error('Stored test lock data is invalid.');
        }
        setTestLocks(parsedLocks);
        setTestLocksLoaded(true);
      })
      .catch((error) => {
        console.error('Unable to load test lock status.', error);
        if (isMounted) {
          setTestLocksLoadError(error);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    SecureStore.getItemAsync(BOOKMARKS_INDEX_STORAGE_KEY)
      .then(async (storedIndex) => {
        const bookmarkKeys = storedIndex ? JSON.parse(storedIndex) : [];
        if (
          !Array.isArray(bookmarkKeys) ||
          bookmarkKeys.some((key) => typeof key !== 'string')
        ) {
          throw new Error('Stored bookmark index is invalid.');
        }

        const storedBookmarks = await Promise.all(
          bookmarkKeys.map(async (key) => {
            const storedBookmark = await SecureStore.getItemAsync(
              `${BOOKMARK_STORAGE_KEY_PREFIX}${key}`,
            );
            if (!storedBookmark) {
              throw new Error(`Saved question bookmark is missing: ${key}`);
            }
            const bookmark = JSON.parse(storedBookmark);
            if (
              !bookmark ||
              bookmark.key !== key ||
              typeof bookmark.identity !== 'string' ||
              typeof bookmark.text !== 'string'
            ) {
              throw new Error(`Saved question bookmark is invalid: ${key}`);
            }
            const titleSubject = bookmark.testTitle?.includes(' · ')
              ? bookmark.testTitle.split(' · ')[0]
              : undefined;
            return {
              ...bookmark,
              subjectName:
                bookmark.subjectName ??
                titleSubject ??
                (bookmark.category === 'Grand Test' ||
                bookmark.category === 'Image Based Test'
                  ? 'All Subjects'
                  : 'General'),
              explanation: bookmark.explanation ?? '',
            };
          }),
        );

        if (isMounted) {
          bookmarksRef.current = storedBookmarks;
          setBookmarks(storedBookmarks);
          setBookmarksLoaded(true);
        }
      })
      .catch((error) => {
        console.error('Unable to load saved question bookmarks.', error);
        if (isMounted) {
          setBookmarksLoadError(error);
          setBookmarksLoaded(true);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    SecureStore.getItemAsync(TEST_HISTORY_STORAGE_KEY)
      .then((storedHistory) => {
        const parsedHistory = storedHistory ? JSON.parse(storedHistory) : [];
        if (!Array.isArray(parsedHistory)) {
          throw new Error('Stored test history is invalid.');
        }
        if (isMounted) {
          attemptHistoryRef.current = parsedHistory;
          setAttemptHistory(parsedHistory);
          setAttemptHistoryLoaded(true);
        }
      })
      .catch((error) => {
        console.error('Unable to load test attempt history.', error);
        if (isMounted) {
          setAttemptHistoryLoadError(error);
          setAttemptHistoryLoaded(true);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (
      !testLocksLoaded ||
      !attemptHistoryLoaded ||
      attemptHistoryLoadError ||
      attemptLocksMigratedRef.current
    ) {
      return;
    }

    attemptLocksMigratedRef.current = true;
    const previousAttempts = Object.entries(testLocks)
      .filter(([, status]) => status === 'submitted' || status === 'canceled')
      .filter(([key]) => !attemptHistoryRef.current.some((attempt) => attempt.key === key))
      .map(([key, status]) => {
        const separatorIndex = key.indexOf(':');
        const screen = key.slice(0, separatorIndex);
        return {
          key,
          title: key.slice(separatorIndex + 1),
          category: TEST_CATEGORIES[screen] ?? 'Test Series',
          status: status === 'submitted' ? 'completed' : 'canceled',
          attempted: 0,
          total: 0,
          startedAt: null,
          updatedAt: null,
        };
      });

    previousAttempts.reduce(
      (pending, attempt) => pending.then(() => saveAttemptHistory(attempt)),
      Promise.resolve(),
    ).catch((error) => {
      showAppAlert(
        'Unable to load previous attempts',
        'Some earlier test activity could not be added to your attempt history.',
      );
      console.error('Unable to migrate previous test attempts.', error);
    });
  }, [attemptHistoryLoadError, attemptHistoryLoaded, testLocks, testLocksLoaded]);

  const saveTestLock = async (key, status) => {
    const updatedLocks = { ...testLocks, [key]: status };
    await SecureStore.setItemAsync(TEST_LOCKS_STORAGE_KEY, JSON.stringify(updatedLocks));
    setTestLocks(updatedLocks);
  };

  const saveAttemptHistory = (entry) => {
    const save = historySaveQueueRef.current.then(async () => {
      const nextHistory = [
        entry,
        ...attemptHistoryRef.current.filter((item) => item.key !== entry.key),
      ].sort(
        (first, second) =>
          (Date.parse(second.updatedAt ?? '') || 0) -
          (Date.parse(first.updatedAt ?? '') || 0),
      );
      await SecureStore.setItemAsync(TEST_HISTORY_STORAGE_KEY, JSON.stringify(nextHistory));
      attemptHistoryRef.current = nextHistory;
      setAttemptHistory(nextHistory);
    });
    historySaveQueueRef.current = save.catch((error) => {
      console.error('Unable to save test attempt history.', error);
    });
    return save;
  };

  const refreshAssessmentLeaderboard = async (assessmentId, testKey, submission) => {
    let response;
    try {
      response = submission
        ? await submitAssessmentResult(
          assessmentId,
          submission.answers,
          submission.timeSpentSeconds,
        )
        : await fetchAssessmentLeaderboard(assessmentId);
    } catch (error) {
      console.error('Unable to update the assessment leaderboard.', error);
      setResultData((current) => current?.assessmentId === assessmentId
        ? {
          ...current,
          leaderboardLoading: false,
          leaderboardError: submission
            ? 'Leaderboard is unavailable. Your result is saved on this device; reopen it to try again.'
            : 'Leaderboard is unavailable. Reopen this result to try again.',
        }
        : current);
      return;
    }

    const leaderboardResult = {
      rank: response.rank,
      leaderboard: response.leaderboard,
      leaderboardLoading: false,
      leaderboardError: null,
    };
    setResultData((current) => current?.assessmentId === assessmentId
      ? { ...current, ...leaderboardResult }
      : current);

    const completedAttempt = attemptHistoryRef.current.find((item) => item.key === testKey);
    if (completedAttempt?.status === 'completed' && completedAttempt.result?.assessmentId === assessmentId) {
      try {
        await saveAttemptHistory({
          ...completedAttempt,
          result: { ...completedAttempt.result, ...leaderboardResult },
          updatedAt: new Date().toISOString(),
        });
      } catch (error) {
        console.error('Unable to save the assessment leaderboard.', error);
      }
    }
  };

  const removeAttemptHistory = (key) => {
    const save = historySaveQueueRef.current.then(async () => {
      const nextHistory = attemptHistoryRef.current.filter((item) => item.key !== key);
      await SecureStore.setItemAsync(TEST_HISTORY_STORAGE_KEY, JSON.stringify(nextHistory));
      attemptHistoryRef.current = nextHistory;
      setAttemptHistory(nextHistory);
    });
    historySaveQueueRef.current = save.catch((error) => {
      console.error('Unable to remove reset assessment history.', error);
    });
    return save;
  };

  const persistBookmarkChange = (bookmark, shouldSave) => {
    if (!bookmarksLoaded || bookmarksLoadError) {
      showAppAlert(
        'Bookmarks unavailable',
        'The app could not load your saved questions. Please restart the app and try again.',
      );
      return;
    }

    const key = getBookmarkStorageId(bookmark.identity);
    const bookmarkStorageKey = `${BOOKMARK_STORAGE_KEY_PREFIX}${key}`;
    const save = bookmarkSaveQueueRef.current.then(async () => {
      const currentBookmarks = bookmarksRef.current;
      const existingBookmark = currentBookmarks.find((item) => item.key === key);
      if (existingBookmark && existingBookmark.identity !== bookmark.identity) {
        throw new Error('Bookmark storage identifier collision.');
      }
      const nextBookmarks = shouldSave
        ? [{ ...bookmark, key, savedAt: new Date().toISOString() },
          ...currentBookmarks.filter((item) => item.key !== key)]
        : currentBookmarks.filter((item) => item.key !== key);
      const nextKeys = nextBookmarks.map((bookmark) => bookmark.key);

      if (shouldSave) {
        await SecureStore.setItemAsync(bookmarkStorageKey, JSON.stringify(nextBookmarks[0]));
        try {
          await SecureStore.setItemAsync(BOOKMARKS_INDEX_STORAGE_KEY, JSON.stringify(nextKeys));
        } catch (error) {
          try {
            await SecureStore.deleteItemAsync(bookmarkStorageKey);
          } catch (cleanupError) {
            console.error('Unable to clean up an unsaved bookmark.', cleanupError);
          }
          throw error;
        }
      } else {
        await SecureStore.setItemAsync(BOOKMARKS_INDEX_STORAGE_KEY, JSON.stringify(nextKeys));
        try {
          await SecureStore.deleteItemAsync(bookmarkStorageKey);
        } catch (error) {
          try {
            await SecureStore.setItemAsync(
              BOOKMARKS_INDEX_STORAGE_KEY,
              JSON.stringify(currentBookmarks.map((item) => item.key)),
            );
          } catch (rollbackError) {
            console.error('Unable to restore bookmark index after removal failure.', rollbackError);
          }
          throw error;
        }
      }

      bookmarksRef.current = nextBookmarks;
      setBookmarks(nextBookmarks);
    });

    bookmarkSaveQueueRef.current = save.catch((error) => {
      console.error('Unable to save question bookmark.', error);
    });
    save.catch(() => {
      showAppAlert(
        'Unable to save bookmark',
        'The app could not update your saved questions. Please try again.',
      );
    });
  };

  const toggleQuestionBookmark = (question, isCurrentlyBookmarked, context = {}) => {
      const screen = context.screen ?? questionReturnScreen;
      const title = context.title ?? questionTitle;
      persistBookmarkChange(
        {
          identity: `${screen}:${title}:${question.id ?? question.text}`,
          testTitle: title,
          category: TEST_CATEGORIES[screen] ?? 'Test Series',
          subjectName:
            question.subjectName ??
            (title.includes(' · ')
              ? title.split(' · ')[0]
              : screen === 'grandTest'
                ? 'All Subjects'
                : 'General'),
          questionId: question.id,
          text: question.text,
          image: question.image,
          imageAspectRatio: question.imageAspectRatio,
          options: question.options,
          answer: question.answer,
          explanation: question.explanation ?? '',
          explanationHtml: question.explanationHtml ?? '',
          explanationImage: question.explanationImage,
          explanationImageAspectRatio: question.explanationImageAspectRatio,
          explanationTable: question.explanationTable,
        },
        !isCurrentlyBookmarked,
      );
  };

  const updateQuestionProgress = useCallback(({ attempted, total }) => {
    setQuestionProgress({ attempted, total });
    const key = questionTestKey || `${questionReturnScreen}:${questionTitle}`;
    const existing = attemptHistoryRef.current.find((item) => item.key === key);
    if (!existing) {
      return;
    }

    saveAttemptHistory({
      ...existing,
      attempted,
      total,
      updatedAt: new Date().toISOString(),
    }).catch((error) => {
      showAppAlert('Unable to save progress', 'Your latest test progress could not be saved.');
      console.error('Unable to save test progress.', error);
    });
  }, [questionReturnScreen, questionTestKey, questionTitle]);

  const showAppAlert = (title, message, actions) => setAppAlert({ title, message, actions });

  const openCheckout = (returnScreen = activeScreen) => {
    setCheckoutReturnScreen(returnScreen);
    setPaymentResult(null);
    setActiveScreen('checkout');
  };

  const requestUpgrade = (productName) => {
    showAppAlert(
      'Upgrade required',
      `Your current plan does not include ${productName}. Choose a plan to unlock it.`,
      [
        {
          label: 'Not now',
          variant: 'secondary',
          onPress: () => setAppAlert(null),
        },
        {
          label: 'View plans',
          variant: 'primary',
          onPress: () => {
            setAppAlert(null);
            openCheckout(activeScreen);
          },
        },
      ],
    );
  };
  requestUpgradeRef.current = requestUpgrade;

  const openProductIfEntitled = async (productId, productName, onAllowed) => {
    const activeProductIds = await refreshProductAccess(false);
    if (!activeProductIds) {
      showAppAlert(
        'Unable to verify access',
        'Your active plan could not be checked. Retry now or view available plans.',
        [
          {
            label: 'Retry',
            variant: 'secondary',
            onPress: () => {
              setAppAlert(null);
              refreshProductAccess();
            },
          },
          {
            label: 'View plans',
            variant: 'primary',
            onPress: () => {
              setAppAlert(null);
              openCheckout(activeScreen);
            },
          },
        ],
      );
      return;
    }
    if (!activeProductIds.has(productId)) {
      requestUpgrade(productName);
      return;
    }
    onAllowed();
  };

  const handlePurchaseComplete = (entitlement) => {
    const purchasedProductIds = Array.isArray(entitlement?.productIds)
      ? entitlement.productIds.filter((productId) => typeof productId === 'string')
      : [];
    if (!purchasedProductIds.length) {
      refreshProductAccess();
      return;
    }
    const updatedProductIds = new Set([
      ...entitledProductIdsRef.current,
      ...purchasedProductIds,
    ]);
    entitledProductIdsRef.current = updatedProductIds;
    setEntitledProductIds(updatedProductIds);
    const purchasedExpiry = Date.parse(entitlement.validUntil || '');
    if (Number.isFinite(purchasedExpiry) && purchasedExpiry > Date.now()) {
      setNextEntitlementExpiry((current) =>
        Number.isFinite(current) ? Math.min(current, purchasedExpiry) : purchasedExpiry,
      );
      if (typeof entitlement.planId === 'string' && entitlement.planId) {
        setActivePlanExpiry((current) =>
          Number.isFinite(current) ? Math.max(current, purchasedExpiry) : purchasedExpiry,
        );
      }
    }
    setEntitlementsLoadError(null);
    setEntitlementsLoaded(true);
    setEntitlementRevision((revision) => revision + 1);
  };

  const recordLearningActivity = () => {
    const save = streakSaveQueueRef.current.then(async () => {
      if (streakLoadPromiseRef.current) {
        await streakLoadPromiseRef.current;
      } else if (!streakLoaded) {
        throw new Error('Learning streak is not available.');
      }
      if (streakLoadFailedRef.current || streakLoadError) {
        throw streakLoadError ?? new Error('Learning streak is not available.');
      }

      const today = getLocalDateKey(new Date());
      const oldestDate = new Date();
      oldestDate.setDate(oldestDate.getDate() - 59);
      const cutoff = getLocalDateKey(oldestDate);
      const nextDates = [...new Set([...activityDatesRef.current, today])]
        .filter((date) => date >= cutoff)
        .sort();
      await SecureStore.setItemAsync(
        LEARNING_STREAK_STORAGE_KEY,
        JSON.stringify(nextDates),
      );
      activityDatesRef.current = nextDates;
      setActivityDates(nextDates);
    });

    streakSaveQueueRef.current = save.catch((error) => {
      console.error('Unable to save learning streak activity.', error);
    });
    save.catch(() => {
      showAppAlert(
        'Unable to update streak',
        'Your learning activity could not be saved. Please try again.',
      );
    });
    return save;
  };

  const openDailyQuestion = async () => {
    if (!dailyQuestionReady || !dailyQuestion) {
      return;
    }

    const answerKey =
      `${DAILY_QUESTION_STORAGE_KEY_PREFIX}${getLocalDateKey(new Date())}.` +
      String(dailyQuestion.id);
    try {
      const savedAnswer = await SecureStore.getItemAsync(answerKey);
      const parsedAnswer = savedAnswer === null ? null : Number(savedAnswer);
      if (
        parsedAnswer !== null &&
        (!Number.isInteger(parsedAnswer) ||
          parsedAnswer < 0 ||
          parsedAnswer >= dailyQuestion.options.length)
      ) {
        throw new Error('Saved daily question answer is invalid.');
      }
      setDailyQuestionAnswer(parsedAnswer);
      setActiveScreen('dailyQuestion');
    } catch (error) {
      console.error('Unable to load daily question answer.', error);
      showAppAlert(
        'Unable to load today’s question',
        'The saved answer could not be loaded. Please try again.',
      );
    }
  };

  const saveDailyQuestionAnswer = (answer) => {
    setDailyQuestionAnswer(answer);
    const answerKey =
      `${DAILY_QUESTION_STORAGE_KEY_PREFIX}${getLocalDateKey(new Date())}.` +
      String(dailyQuestion.id);
    SecureStore.setItemAsync(answerKey, String(answer))
      .catch((error) => {
        console.error('Unable to save daily question answer.', error);
        showAppAlert(
          'Unable to save answer',
          'Your answer was shown, but could not be saved for later.',
        );
      });
    recordLearningActivity();
  };

  const withAppAlert = (screen) => (
    <>
      {screen}
      <ThemedAlert
        visible={appAlert !== null}
        title={appAlert?.title}
        message={appAlert?.message}
        actions={appAlert?.actions || [
          {
            label: 'OK',
            variant: 'primary',
            onPress: () => setAppAlert(null),
          },
        ]}
        onRequestClose={() => setAppAlert(null)}
      />
    </>
  );

  useEffect(() => {
    if (
      activeScreen !== 'grandTest' &&
      activeScreen !== 'imageBasedTest' &&
      activeScreen !== 'subjectWiseTest' &&
      activeScreen !== 'testSeriesTests' &&
      activeScreen !== 'qBank' &&
      activeScreen !== 'imageBank' &&
      activeScreen !== 'pdfLibrary' &&
      activeScreen !== 'videos' &&
      activeScreen !== 'notifications' &&
      activeScreen !== 'checkout' &&
      activeScreen !== 'profile' &&
      activeScreen !== 'attempts' &&
      activeScreen !== 'performance' &&
      activeScreen !== 'bookmarks' &&
      activeScreen !== 'bookmarkDetail' &&
      activeScreen !== 'dailyQuestion' &&
      activeScreen !== 'preview' &&
      activeScreen !== 'studyFile' &&
      activeScreen !== 'question' &&
      activeScreen !== 'grandTestResult' &&
      activeScreen !== 'videoTopic' &&
      activeScreen !== 'videoPlayer' &&
      activeScreen !== 'imageBasedTestResult' &&
      activeScreen !== 'subjectWiseTestResult' &&
      activeScreen !== 'paymentSuccess' &&
      activeScreen !== 'paymentFailed'
    ) {
      return undefined;
    }

    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (activeScreen === 'question') {
        return false;
      }
      setActiveScreen(
        activeScreen === 'checkout' || activeScreen === 'paymentSuccess'
          ? checkoutReturnScreen
          : activeScreen === 'paymentFailed'
            ? 'checkout'
          : activeScreen === 'testSeriesTests'
          ? 'testSeries'
          : activeScreen === 'imageBank' ||
          activeScreen === 'pdfLibrary' ||
          activeScreen === 'videos' ||
          activeScreen === 'qBank'
          ? libraryReturnScreen
          : activeScreen === 'notifications'
            ? notificationReturnScreen
            : activeScreen === 'profile'
              ? 'home'
              : activeScreen === 'attempts'
                ? 'profile'
                : activeScreen === 'performance'
                  ? 'profile'
                : activeScreen === 'bookmarks'
                  ? 'profile'
                : activeScreen === 'bookmarkDetail'
                  ? 'bookmarks'
                : activeScreen === 'dailyQuestion'
                  ? 'home'
                : activeScreen === 'videoTopic'
                  ? videoTopicReturnScreen
                  : activeScreen === 'videoPlayer'
                    ? videoPlayerReturnScreen
                  : activeScreen === 'preview'
                    ? previewReturnScreen
                    : activeScreen === 'studyFile'
                      ? studyFileReturnScreen
                    : activeScreen === 'question'
                      ? questionReturnScreen
                      : activeScreen === 'grandTestResult'
                        ? questionReturnScreen === 'questionBankTest' ? 'testSeriesTests' : 'grandTest'
                        : activeScreen === 'imageBasedTestResult'
                          ? 'imageBasedTest'
                          : activeScreen === 'subjectWiseTestResult'
                            ? 'subjectWiseTest'
                            : 'testSeries',
      );
      return true;
    });
    return () => subscription.remove();
  }, [
    activeScreen,
    checkoutReturnScreen,
    libraryReturnScreen,
    notificationReturnScreen,
    previewReturnScreen,
    studyFileReturnScreen,
    questionReturnScreen,
    videoTopicReturnScreen,
    videoPlayerReturnScreen,
  ]);

  const openPreview = (item, fallbackTitle, returnScreen = activeScreen) => {
    setPreviewTitle(
      typeof item === 'string'
        ? item
        : item?.name || item?.title || fallbackTitle,
    );
    setPreviewReturnScreen(returnScreen);
    setActiveScreen('preview');
  };

  const isProductUnlocked = (productId) =>
    (entitlementsLoaded &&
      !entitlementsLoadError &&
      entitledProductIds.has(productId));

  const openResourceSubject = (subject, productId, productName, onOpen) => {
    const open = () => {
      recordLearningActivity();
      onOpen();
    };
    if (String(subject.accessType || 'Paid').toLowerCase() === 'free') {
      open();
      return;
    }
    openProductIfEntitled(productId, productName, open);
  };

  const openVideo = (video, returnScreen) => {
    openResourceSubject(video, 'video-library', 'Videos', () => {
      setLastWatchedVideo(video);
      setSelectedVideo(video);
      setVideoPlayerReturnScreen(returnScreen);
      setActiveScreen('videoPlayer');
      SecureStore.setItemAsync(LAST_WATCHED_VIDEO_STORAGE_KEY, String(video.id))
        .catch((error) => console.error('Unable to save the last watched video.', error));
    });
  };

  const updateVideoProgress = useCallback((videoId, progress) => {
    if (typeof videoId !== 'string' || !Number.isFinite(progress) || progress < 0 || progress > 1) {
      return;
    }
    const currentProgress = videoProgressRef.current[videoId] || 0;
    if (progress <= currentProgress) return;
    const nextProgress = { ...videoProgressRef.current, [videoId]: progress };
    videoProgressRef.current = nextProgress;
    setVideoProgress(nextProgress);
    videoProgressSaveQueueRef.current = videoProgressSaveQueueRef.current
      .catch(() => undefined)
      .then(() => SecureStore.setItemAsync(VIDEO_PROGRESS_STORAGE_KEY, JSON.stringify(nextProgress)))
      .catch((error) => console.error('Unable to save video progress.', error));
  }, []);

  const signOut = async () => {
    try {
      await SecureStore.deleteItemAsync(LAST_WATCHED_VIDEO_STORAGE_KEY);
      await videoProgressSaveQueueRef.current;
      await SecureStore.deleteItemAsync(VIDEO_PROGRESS_STORAGE_KEY);
      videoProgressRef.current = {};
      setVideoProgress({});
    } catch (error) {
      console.error('Unable to clear saved video state during sign out.', error);
    }
    setLastWatchedVideo(null);
    onSignOut?.();
  };

  const openQuestion = async (title, returnScreen, options = {}) => {
    const isTest = [
      'grandTest',
      'imageBasedTest',
      'subjectWiseTest',
      'questionBankTest',
    ].includes(returnScreen);
    if (isTest && (testLocksLoadError || !testLocksLoaded)) {
      showAppAlert(
        'Test status unavailable',
        'The app could not verify whether this test has already been completed. Please restart the app and try again.',
      );
      return;
    }

    const testKey = options.testKey || `${returnScreen}:${title}`;
    const currentTestLocks = testLocks;
    if (!attemptHistoryLoaded || attemptHistoryLoadError) {
      showAppAlert(
        'Attempt history unavailable',
        'The app could not load your saved test activity. Please restart the app and try again.',
      );
      return;
    }

    if (isTest && currentTestLocks[testKey] && !options.resetAuthorized) {
      showAppAlert(
        currentTestLocks[testKey] === 'submitted' ? 'Test already submitted' : 'Test canceled',
        'This test cannot be attempted again.',
      );
      return;
    }

    if (!Array.isArray(options.questionConfig?.questions) || !options.questionConfig.questions.length) {
      showAppAlert(
        'Test unavailable',
        'This test has no questions in the database yet. Add questions in the admin website and try again.',
      );
      return;
    }

    const now = new Date().toISOString();
    try {
      await saveAttemptHistory({
        key: testKey,
        title,
        category: TEST_CATEGORIES[returnScreen] ?? 'Test Series',
        status: 'in_progress',
        attempted: 0,
        total: 0,
        startedAt: now,
        updatedAt: now,
      });
    } catch (error) {
      console.error('Unable to start test attempt history.', error);
      showAppAlert('Unable to save attempt', 'The app could not save this test to your attempt history.');
      return;
    }

    setQuestionTitle(title);
    setQuestionReturnScreen(returnScreen);
    setQuestionTestKey(testKey);
    setQuestionConfig(options.questionConfig || null);
    setQuestionProgress({ attempted: 0, total: 0 });
    recordLearningActivity();
    setActiveScreen('question');
  };

  const openQuestionBankTest = async (test) => {
    try {
      const catalog = await fetchQuestionBank();
      if (!catalog.tests.some((item) => String(item.id) === String(test.id))) {
        throw new Error('You no longer have access to this assessment.');
      }
      const product = catalog.products.find((item) => String(item.id) === String(test.productId));
      if (!product) {
        throw new Error('The product for this test is no longer available.');
      }
      if (!attemptHistoryLoaded || attemptHistoryLoadError) {
        showAppAlert(
          'Attempt history unavailable',
          'The app could not check for a previous result. Please restart the app and try again.',
        );
        return;
      }

      const testKey = `questionBankTest:${test.id}`;
      const now = Date.now();
      const startTime = test.startDateTimeEnabled ? Date.parse(test.startAt || '') : null;
      const endTime = test.endDateTimeEnabled ? Date.parse(test.endAt || '') : null;
      if (
        (test.startDateTimeEnabled && !Number.isFinite(startTime)) ||
        (test.endDateTimeEnabled && !Number.isFinite(endTime))
      ) {
        throw new Error('This test schedule is invalid. Please contact the administrator.');
      }

      const outsideSchedule =
        (test.startDateTimeEnabled && now < startTime) ||
        (test.endDateTimeEnabled && now >= endTime);
      const isScheduledAssessment = Boolean(
        (test.startDateTimeEnabled && test.startAt) ||
        (test.endDateTimeEnabled && test.endAt)
      );
      const subject = catalog.subjects.find((item) => String(item.id) === String(test.subjectId));
      const availableQuestions = subject
        ? catalog.questions.filter((question) =>
          String(question.productId) === String(test.productId) &&
          String(question.subject) === String(subject.name) &&
          (test.topic ? String(question.topic || '') === String(test.topic) : !question.topic) &&
          String(question.status || 'Active').toLowerCase() === 'active',
        )
        : [];
      const testQuestions = test.questionSelectionEnabled
        ? availableQuestions.filter((question) =>
          (test.questionIds || []).some((id) => String(id) === String(question.id)),
        )
        : availableQuestions;
      let resetAuthorized = false;
      if (!outsideSchedule && isScheduledAssessment && product.hasAccess && testQuestions.length) {
        try {
          resetAuthorized = await consumeAssessmentReset(test.id);
          if (resetAuthorized) {
            await removeAttemptHistory(testKey);
            const updatedLocks = { ...testLocks };
            delete updatedLocks[testKey];
            await SecureStore.setItemAsync(TEST_LOCKS_STORAGE_KEY, JSON.stringify(updatedLocks));
            setTestLocks(updatedLocks);
          }
        } catch (error) {
          console.error('Unable to verify an assessment reset.', error);
          showAppAlert(
            'Assessment reset unavailable',
            'The app could not verify reset access for this assessment. Check your connection and try again.',
          );
          return;
        }
      }

      const previousAttempt = attemptHistoryRef.current.find((attempt) => attempt.key === testKey);
      if (previousAttempt?.status === 'completed') {
        const savedResult = previousAttempt.result;
        if (
          typeof savedResult?.score !== 'number' &&
          typeof previousAttempt.score !== 'number'
        ) {
          throw new Error('The previous result for this test is unavailable.');
        }
        const totalQuestions = Number(previousAttempt.totalQuestions ?? previousAttempt.total ?? test.totalQuestions) || 0;
        const marksPerQuestion = test.marksEnabled ? Number(test.marksPerQuestion) || 0 : 1;
        const previousScore = Number(savedResult?.score ?? previousAttempt.score) || 0;
        const previousTotalMarks = Number(savedResult?.total) ||
          Number(previousAttempt.totalMarks) ||
          totalQuestions * marksPerQuestion;
        const previousSubjectPercent = previousTotalMarks > 0
          ? Math.round(Math.max(0, Math.min(100, (previousScore / previousTotalMarks) * 100)) * 10) / 10
          : null;
        const fallbackResult = {
          testTitle: previousAttempt.title || test.title,
          subtitle: 'Previous attempt result',
          score: previousScore,
          total: previousTotalMarks,
          totalQuestions,
          rank: null,
          accuracy: previousAttempt.accuracy || 'Not recorded',
          percentage: previousAttempt.percentage || 'Not recorded',
          timeSpent: previousAttempt.timeSpent || 'Not recorded',
          correct: previousAttempt.correct ?? 'Not recorded',
          incorrect: previousAttempt.incorrect ?? 'Not recorded',
          unscored: previousAttempt.unscored ?? 'Not recorded',
          unanswered: previousAttempt.unanswered ?? 'Not recorded',
          isEvaluated: true,
          subjects: subject && previousSubjectPercent !== null
            ? [{ name: subject.name, percent: previousSubjectPercent }]
            : [],
          leaderboard: [],
        };
        const savedReviewAnswers = savedResult?.questionReviewAnswers;
        let questionReview = Array.isArray(savedResult?.questionReview)
          ? savedResult.questionReview
          : undefined;
        let questionReviewUnavailable = !questionReview &&
          !Array.isArray(savedReviewAnswers);
        if (!questionReview && Array.isArray(savedReviewAnswers)) {
          const questionsById = new Map(
            catalog.questions.map((question) => [String(question.id), question]),
          );
          questionReview = savedReviewAnswers.flatMap((answer) => {
            const sourceQuestion = questionsById.get(String(answer.id));
            if (!sourceQuestion) return [];
            const question = toQuestion(sourceQuestion);
            const selectedAnswerIndex = Number(answer.selectedAnswerIndex);
            const correctAnswerIndex = Number(answer.correctAnswerIndex);
            if (
              !Number.isInteger(selectedAnswerIndex) ||
              !Number.isInteger(correctAnswerIndex) ||
              selectedAnswerIndex < 0 ||
              selectedAnswerIndex >= question.options.length ||
              correctAnswerIndex < 0 ||
              correctAnswerIndex >= question.options.length
            ) {
              return [];
            }
            return [{
              id: answer.id,
              questionNumber: answer.questionNumber,
              question: question.text,
              selectedAnswer: question.options[selectedAnswerIndex],
              correctAnswer: question.options[correctAnswerIndex],
              isCorrect: selectedAnswerIndex === correctAnswerIndex,
              explanation: question.explanation,
              explanationHtml: question.explanationHtml,
              explanationImage: question.explanationImage,
            }];
          });
          questionReviewUnavailable = questionReview.length !== savedReviewAnswers.length;
        }
        const resultForDisplay = {
          ...fallbackResult,
          ...(savedResult || {}),
          subtitle: 'Previous attempt result',
          rank: savedResult?.rank ?? null,
          correct: savedResult?.correct ?? fallbackResult.correct,
          incorrect: savedResult?.incorrect ?? fallbackResult.incorrect,
          unscored: savedResult?.unscored ?? fallbackResult.unscored,
          unanswered: savedResult?.unanswered ?? fallbackResult.unanswered,
          subjects: Array.isArray(savedResult?.subjects) && savedResult.subjects.length
            ? savedResult.subjects
            : fallbackResult.subjects,
          leaderboard: Array.isArray(savedResult?.leaderboard) ? savedResult.leaderboard : [],
          questionReview,
          questionReviewUnavailable,
          assessmentId: String(test.id),
          isScheduledAssessment: true,
          leaderboardLoading: true,
          leaderboardError: null,
        };
        setQuestionBackScreen(activeScreen);
        setQuestionReturnScreen('questionBankTest');
        setQuestionTestKey(testKey);
        setQuestionTitle(test.title);
        setResultTestTitle(test.title);
        setResultData(resultForDisplay);
        setActiveScreen('grandTestResult');
        void refreshAssessmentLeaderboard(String(test.id), testKey);
        return;
      }

      if (outsideSchedule) {
        showAppAlert(
          'Test unavailable',
          test.startDateTimeEnabled && now < startTime
            ? 'This test is not available yet.'
            : 'This test has ended and has no completed attempt to show.',
        );
        return;
      }

      if (!product.hasAccess) {
        requestUpgrade(product.name);
        return;
      }
      if (!subject) {
        throw new Error('The subject for this test is no longer available.');
      }
      if (!testQuestions.length) {
        throw new Error('This test does not have any active questions yet.');
      }

      setQuestionBackScreen(activeScreen);
      await openQuestion(test.title, 'questionBankTest', {
        testKey,
        resetAuthorized,
        questionConfig: {
          questions: testQuestions.map(toQuestion),
          subjectName: subject.name,
          assessmentId: isScheduledAssessment ? String(test.id) : null,
          reviewEnabled: Boolean(product.isReviewEnabled),
          revealAnswersImmediately: Boolean(product.isReviewEnabled),
          revealAnswersAfterCompletion: !Boolean(product.isReviewEnabled),
          includeQuestionReviewOnFinish: Boolean(
            (test.startDateTimeEnabled && test.startAt) ||
            (test.endDateTimeEnabled && test.endAt)
          ),
          durationMinutes: test.durationEnabled ? test.durationMinutes : null,
          marksPerQuestion: test.marksEnabled ? Number(test.marksPerQuestion) || 0 : 1,
          negativeMarking: test.negativeMarkingEnabled ? Number(test.negativeMarking) || 0 : 0,
        },
      });
    } catch (error) {
      console.error('Unable to open the Question Bank test.', error);
      showAppAlert('Test unavailable', error.message);
    }
  };

  const openLibrary = (screen, returnScreen = activeScreen) => {
    setLibraryReturnScreen(returnScreen);
    setActiveScreen(screen);
  };

  const openQuestionBankProduct = (product) => {
    if (!product.hasAccess) {
      requestUpgrade(product.name);
      return;
    }
    setSelectedQBankProductId(String(product.id));
    setLibraryReturnScreen('testSeries');
    setActiveScreen('qBank');
  };

  const openNotifications = (returnScreen = activeScreen) => {
    setNotificationReturnScreen(returnScreen);
    setActiveScreen('notifications');
  };

  const finishTest = async (evaluatedResult) => {
    const testKey = questionTestKey || `${questionReturnScreen}:${questionTitle}`;
    const existing = attemptHistoryRef.current.find((item) => item.key === testKey);
    const subjectPercent = evaluatedResult.total > 0
      ? Math.round(Math.max(0, Math.min(100, (evaluatedResult.score / evaluatedResult.total) * 100)) * 10) / 10
      : 0;
    const savedResult = {
      testTitle: questionTitle,
      subtitle: evaluatedResult.subtitle,
      score: evaluatedResult.score,
      total: evaluatedResult.total,
      totalQuestions: evaluatedResult.totalQuestions ?? evaluatedResult.total,
      rank: evaluatedResult.rank ?? null,
      accuracy: evaluatedResult.accuracy,
      percentage: evaluatedResult.percentage,
      timeSpent: evaluatedResult.timeSpent,
      correct: evaluatedResult.correct,
      incorrect: evaluatedResult.incorrect,
      unscored: evaluatedResult.unscored,
      unanswered: evaluatedResult.unanswered,
      isEvaluated: true,
      subjects: questionConfig?.subjectName
        ? [{ name: questionConfig.subjectName, percent: subjectPercent }]
        : [],
      leaderboard: [],
      assessmentId: questionConfig?.assessmentId ?? null,
      isScheduledAssessment: Boolean(questionConfig?.assessmentId),
      ...(questionConfig?.includeQuestionReviewOnFinish &&
      Array.isArray(evaluatedResult.questionReview)
        ? {
          questionReviewAnswers: evaluatedResult.questionReview.map((answer) => ({
            id: String(answer.id),
            questionNumber: answer.questionNumber,
            selectedAnswerIndex: answer.selectedAnswerIndex,
            correctAnswerIndex: answer.correctAnswerIndex,
          })),
        }
        : {}),
    };
    const completedAttempt = {
      ...existing,
      key: testKey,
      title: questionTitle,
      category: TEST_CATEGORIES[questionReturnScreen] ?? 'Test Series',
      status: 'completed',
      attempted: (evaluatedResult.totalQuestions ?? evaluatedResult.total) - evaluatedResult.unanswered,
      total: evaluatedResult.totalQuestions ?? evaluatedResult.total,
      score: evaluatedResult.score,
      totalMarks: evaluatedResult.total,
      totalQuestions: evaluatedResult.totalQuestions ?? evaluatedResult.total,
      accuracy: evaluatedResult.accuracy,
      percentage: evaluatedResult.percentage,
      timeSpent: evaluatedResult.timeSpent,
      result: savedResult,
      startedAt: existing?.startedAt ?? new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    let historySaved = false;
    try {
      await saveAttemptHistory(completedAttempt);
      historySaved = true;
      await saveTestLock(testKey, 'submitted');
    } catch (error) {
      if (historySaved) {
        try {
          await saveAttemptHistory({
            ...completedAttempt,
            status: 'in_progress',
            updatedAt: new Date().toISOString(),
          });
        } catch (historyError) {
          console.error('Unable to restore in-progress attempt history.', historyError);
        }
      }
      console.error('Unable to save submitted test status.', error);
      showAppAlert(
        'Unable to submit test',
        'The app could not save this test as completed. Please try submitting again.',
      );
      return;
    }

    setResultTestTitle(questionTitle);
    setResultData({
      ...evaluatedResult,
      ...savedResult,
      questionReview: evaluatedResult.questionReview,
      leaderboardLoading: Boolean(questionConfig?.assessmentId),
      leaderboardError: null,
    });
    if (questionReturnScreen === 'subjectWiseTest') {
      setActiveScreen('subjectWiseTestResult');
      return;
    }
    setActiveScreen(
      questionReturnScreen === 'imageBasedTest' ? 'imageBasedTestResult' : 'grandTestResult',
    );
    if (questionConfig?.assessmentId && evaluatedResult.assessmentSubmission) {
      void refreshAssessmentLeaderboard(
        questionConfig.assessmentId,
        testKey,
        evaluatedResult.assessmentSubmission,
      );
    }
  };

  const cancelTest = async () => {
    const testKey = questionTestKey || `${questionReturnScreen}:${questionTitle}`;
    const existing = attemptHistoryRef.current.find((item) => item.key === testKey);
    const canceledAttempt = {
      ...existing,
      key: testKey,
      title: questionTitle,
      category: TEST_CATEGORIES[questionReturnScreen] ?? 'Test Series',
      status: 'canceled',
      attempted: questionProgress.attempted,
      total: questionProgress.total,
      startedAt: existing?.startedAt ?? new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    let historySaved = false;
    try {
      await saveAttemptHistory(canceledAttempt);
      historySaved = true;
      await saveTestLock(testKey, 'canceled');
    } catch (error) {
      if (historySaved) {
        try {
          await saveAttemptHistory({
            ...canceledAttempt,
            status: 'in_progress',
            updatedAt: new Date().toISOString(),
          });
        } catch (historyError) {
          console.error('Unable to restore in-progress attempt history.', historyError);
        }
      }
      console.error('Unable to save canceled test status.', error);
      showAppAlert(
        'Unable to cancel test',
        'The app could not save the cancellation. Please try again.',
      );
      return;
    }

    if (questionReturnScreen === 'questionBankTest') {
      setSelectedQBankProductId(null);
      setActiveScreen('testSeries');
    } else {
      setNotificationReturnScreen(questionReturnScreen);
      setActiveScreen('notifications');
    }
  };

  const onNavigate = (tab) => {
    if (tab === 'home') {
      setActiveScreen('home');
    } else if (tab === 'testSeries') {
      setSelectedQBankProductId(null);
      setActiveScreen('testSeries');
    } else if (tab === 'videos') {
      openLibrary('videos');
    } else if (tab === 'profile') {
      setActiveScreen(tab);
    } else if (tab === 'notifications') {
      openNotifications();
    }
  };

  const openAnswerReview = (returnScreen) => {
    setAnswerReviewReturnScreen(returnScreen);
    setActiveScreen('answerReview');
  };

  if (activeScreen === 'answerReview') {
    return (
      <AnswerReviewScreen
        questions={resultData?.questionReview}
        unavailable={resultData?.questionReviewUnavailable}
        onBack={() => setActiveScreen(answerReviewReturnScreen)}
      />
    );
  }

  if (activeScreen === 'preview') {
    return withAppAlert(
      <PreviewDetailScreen
        title={previewTitle}
        onBack={() => setActiveScreen(previewReturnScreen)}
      />,
    );
  }

  if (activeScreen === 'studyFile' && selectedStudyFile) {
    return withAppAlert(
      <StudyFileReaderScreen
        file={selectedStudyFile}
        onBack={() => setActiveScreen(studyFileReturnScreen)}
      />,
    );
  }

  if (activeScreen === 'dailyQuestion') {
    if (!dailyQuestion) {
      return withAppAlert(
        <DailyQuestionScreen
          question={null}
          onBack={() => setActiveScreen('home')}
        />,
      );
    }
    return withAppAlert(
      <DailyQuestionScreen
        question={dailyQuestion}
        initialAnswer={dailyQuestionAnswer}
        onAnswer={saveDailyQuestionAnswer}
        onBack={() => setActiveScreen('home')}
      />,
    );
  }

  if (activeScreen === 'question') {
    return withAppAlert(
      <QuestionScreen
        title={questionTitle}
        onBack={() => setActiveScreen(
          questionReturnScreen === 'questionBankTest' ? questionBackScreen : questionReturnScreen,
        )}
        onCancel={cancelTest}
        onProgressChange={updateQuestionProgress}
        bookmarkedKeys={bookmarks.map((bookmark) => bookmark.identity)}
        bookmarkKeyPrefix={`${questionReturnScreen}:${questionTitle}:`}
        onToggleBookmark={toggleQuestionBookmark}
        allowBookmark={Boolean(questionConfig && !questionConfig.assessmentId)}
        questions={questionConfig?.questions}
        reviewEnabled={questionConfig?.reviewEnabled}
        revealAnswersImmediately={questionConfig?.revealAnswersImmediately}
        revealAnswersAfterCompletion={questionConfig?.revealAnswersAfterCompletion}
        includeQuestionReviewOnFinish={questionConfig?.includeQuestionReviewOnFinish}
        durationMinutes={questionConfig?.durationMinutes}
        marksPerQuestion={questionConfig?.marksPerQuestion}
        negativeMarking={questionConfig?.negativeMarking}
        onFinish={
          questionReturnScreen === 'grandTest' ||
          questionReturnScreen === 'imageBasedTest' ||
          questionReturnScreen === 'subjectWiseTest' ||
          questionReturnScreen === 'questionBankTest'
            ? finishTest
            : undefined
        }
      />,
    );
  }

  if (activeScreen === 'grandTestResult') {
    return (
      <GrandTestResultScreen
        result={resultData ?? undefined}
        testTitle={resultTestTitle}
        userName={userName}
        onBack={() => setActiveScreen(
          questionReturnScreen === 'questionBankTest' ? questionBackScreen : 'grandTest',
        )}
        onReviewQuestions={() => openAnswerReview('grandTestResult')}
      />
    );
  }

  if (activeScreen === 'imageBasedTestResult') {
    return (
      <ImageBasedTestResultScreen
        result={resultData ?? undefined}
        testTitle={resultTestTitle}
        userName={userName}
        onBack={() => setActiveScreen('imageBasedTest')}
        onReviewQuestions={() => openAnswerReview('imageBasedTestResult')}
      />
    );
  }

  if (activeScreen === 'subjectWiseTestResult') {
    return (
      <GrandTestResultScreen
        result={resultData ?? undefined}
        variant="subjectWise"
        topicName={resultSubjectName}
        testTitle={resultTestTitle}
        userName={userName}
        onBack={() => setActiveScreen('subjectWiseTest')}
        onReviewQuestions={() => openAnswerReview('subjectWiseTestResult')}
      />
    );
  }

  if (activeScreen === 'grandTest') {
    return withAppAlert(
      <GrandTestScreen
        onBack={() => setActiveScreen('testSeries')}
        onNavigate={onNavigate}
        onNotificationPress={onNotificationPress}
        onOpenTest={openQuestionBankTest}
      />,
    );
  }

  if (activeScreen === 'imageBasedTest') {
    return withAppAlert(
      <ImageBasedTestScreen
        onBack={() => setActiveScreen('testSeries')}
        onNavigate={onNavigate}
        onNotificationPress={onNotificationPress}
        onOpenTest={(test) => openProductIfEntitled(
          'image-based-test',
          'Image Based Tests',
          () => openQuestion(`IBT ${test.id}`, 'imageBasedTest'),
        )}
      />,
    );
  }

  if (activeScreen === 'subjectWiseTest') {
    return withAppAlert(
      <SubjectWiseTestScreen
        onBack={() => setActiveScreen('testSeries')}
        onNavigate={onNavigate}
        onNotificationPress={onNotificationPress}
        onOpenSubject={(subject) => {
          setResultSubjectName(subject.name);
          openQuestion(`${subject.name} · Subject-wise Test`, 'subjectWiseTest');
        }}
      />,
    );
  }

  if (activeScreen === 'qBank') {
    return withAppAlert(
      <QBankScreen
        key={entitlementRevision}
        initialProductId={selectedQBankProductId}
        userName={userName}
        onBack={() => {
          setSelectedQBankProductId(null);
          setActiveScreen(libraryReturnScreen);
        }}
        onNavigate={onNavigate}
        onNotificationPress={onNotificationPress}
        onRequestUpgrade={requestUpgrade}
        onOpenQuestionBankTest={openQuestionBankTest}
        bookmarkedKeys={bookmarks.map((bookmark) => bookmark.identity)}
        onToggleBookmark={toggleQuestionBookmark}
      />,
    );
  }

  if (activeScreen === 'imageBank') {
    return withAppAlert(
      <ImageBankScreen
        onBack={() => setActiveScreen(libraryReturnScreen)}
        onNavigate={onNavigate}
        onNotificationPress={onNotificationPress}
        hasProductAccess={isProductUnlocked('image-based-test')}
        onOpenFile={(file) =>
          openResourceSubject(
            { accessType: file.accessType },
            'image-based-test',
            'Image Bank',
            () => {
              setSelectedStudyFile(file);
              setStudyFileReturnScreen('imageBank');
              setActiveScreen('studyFile');
            },
          )
        }
      />,
    );
  }

  if (activeScreen === 'pdfLibrary') {
    return withAppAlert(
      <PdfScreen
        onBack={() => setActiveScreen(libraryReturnScreen)}
        onNavigate={onNavigate}
        onNotificationPress={onNotificationPress}
        hasProductAccess={isProductUnlocked('pdf-library')}
        onOpenFile={(file) =>
          openResourceSubject(
            { accessType: file.accessType },
            'pdf-library',
            'File Library',
            () => {
              setSelectedStudyFile(file);
              setStudyFileReturnScreen('pdfLibrary');
              setActiveScreen('studyFile');
            },
          )
        }
      />,
    );
  }

  if (activeScreen === 'videos') {
    return withAppAlert(
      <VideoLibraryScreen
        onNavigate={onNavigate}
        onNotificationPress={onNotificationPress}
        onOpenSubject={(subject) => {
          setVideoSubjectTitle(subject.name);
          setVideoSubjectVideos(subject.videos || []);
          setVideoTopicReturnScreen('videos');
          setActiveScreen('videoTopic');
        }}
      />,
    );
  }

  if (activeScreen === 'videoTopic') {
    return withAppAlert(
      <AnatomyVideoCardScreen
        title={videoSubjectTitle}
        videos={videoSubjectVideos.map((video) => ({
          ...video,
          progress: videoProgress[String(video.id)] ?? 0,
        }))}
        onBack={() => setActiveScreen(videoTopicReturnScreen)}
        onNavigate={onNavigate}
        onNotificationPress={onNotificationPress}
        hasProductAccess={isProductUnlocked('video-library')}
        onPlay={(video) => openVideo(video, 'videoTopic')}
      />,
    );
  }

  if (activeScreen === 'videoPlayer' && selectedVideo) {
    return withAppAlert(
      <VideoPlaybackScreen
        video={selectedVideo}
        onBack={() => setActiveScreen(videoPlayerReturnScreen)}
        onProgress={(progress) => updateVideoProgress(String(selectedVideo.id), progress)}
        onNavigate={onNavigate}
        onNotificationPress={onNotificationPress}
      />,
    );
  }

  if (activeScreen === 'notifications') {
    return withAppAlert(
      <NotificationsScreen
        onBack={() => setActiveScreen(notificationReturnScreen)}
        onNavigate={onNavigate}
        onNotificationPress={onNotificationPress}
      />,
    );
  }

  if (activeScreen === 'profile') {
    return (
      <ProfileScreen
        userName={userName}
        email={email}
        phoneNumber={phoneNumber}
        stateName={userState}
        batchYear={batchYear}
        activePlanExpiry={activePlanExpiry}
        activePlanProducts={activePlanProducts}
        entitlementsLoaded={entitlementsLoaded}
        entitlementsLoadError={entitlementsLoadError}
        onNavigate={onNavigate}
        onNotificationPress={() => openNotifications('profile')}
        onOpenAttempts={() => setActiveScreen('attempts')}
        onOpenPerformance={() => setActiveScreen('performance')}
        onOpenAnnotatedFiles={() => openPreview('Annotated Files', 'Annotated Files', 'profile')}
        onOpenBookmarks={() => setActiveScreen('bookmarks')}
        onOpenPlans={() => openCheckout('profile')}
        onSaveEmail={onSaveEmail}
        onSignOut={signOut}
      />
    );
  }

  if (activeScreen === 'attempts') {
    return (
      <MyAttemptsScreen
        attempts={attemptHistory}
        loadError={attemptHistoryLoadError}
        onBack={() => setActiveScreen('profile')}
        onNavigate={onNavigate}
        onNotificationPress={() => openNotifications('attempts')}
      />
    );
  }

  if (activeScreen === 'performance') {
    return (
      <PerformanceScreen
        attempts={attemptHistory}
        loading={!attemptHistoryLoaded}
        loadError={attemptHistoryLoadError}
        onBack={() => setActiveScreen('profile')}
        onNavigate={onNavigate}
        onNotificationPress={() => openNotifications('performance')}
      />
    );
  }

  if (activeScreen === 'bookmarks') {
    return withAppAlert(
      <BookmarksScreen
        bookmarks={bookmarks}
        loadError={bookmarksLoadError}
        onOpen={(key) => {
          const bookmark = bookmarksRef.current.find((item) => item.key === key);
          if (bookmark) {
            setSelectedBookmark(bookmark);
            setActiveScreen('bookmarkDetail');
          }
        }}
        onRemove={(key) => {
          const bookmark = bookmarksRef.current.find((item) => item.key === key);
          if (bookmark) {
            persistBookmarkChange(bookmark, false);
          }
        }}
        onBack={() => setActiveScreen('profile')}
        onNavigate={onNavigate}
        onNotificationPress={() => openNotifications('bookmarks')}
      />,
    );
  }

  if (activeScreen === 'bookmarkDetail' && selectedBookmark) {
    return (
      <BookmarkDetailScreen
        bookmark={selectedBookmark}
        onBack={() => setActiveScreen('bookmarks')}
      />
    );
  }

  if (activeScreen === 'testSeries') {
    return withAppAlert(
      <TestSeriesScreen
        key={entitlementRevision}
        activeTab="testSeries"
        productCache={mcqProductCache}
        productCacheVersion={entitlementRevision}
        onProductsLoaded={setMcqProductCache}
        onNavigate={onNavigate}
        onNotificationPress={onNotificationPress}
        onOpenProduct={openQuestionBankProduct}
      />,
    );
  }

  if (activeScreen === 'testSeriesTests') {
    return withAppAlert(
      <TestSeriesScreen
        key={entitlementRevision}
        activeTab="testSeries"
        view="tests"
        onBack={() => setActiveScreen('testSeries')}
        onNavigate={onNavigate}
        onNotificationPress={onNotificationPress}
        onOpenQuestionBankTest={openQuestionBankTest}
      />,
    );
  }

  if (activeScreen === 'paymentSuccess') {
    return withAppAlert(
      <PaymentSuccessScreen
        planName={paymentResult?.planName}
        durationMonths={paymentResult?.durationMonths}
        onContinue={() => setActiveScreen(checkoutReturnScreen)}
      />,
    );
  }

  if (activeScreen === 'paymentFailed') {
    return withAppAlert(
      <PaymentFailedScreen
        message={paymentResult?.message}
        onRetry={() => setActiveScreen('checkout')}
        onBack={() => setActiveScreen(checkoutReturnScreen)}
      />,
    );
  }

  if (activeScreen === 'checkout') {
    return withAppAlert(
      <CheckoutScreen
        onBack={() => setActiveScreen(checkoutReturnScreen)}
        onPurchaseComplete={handlePurchaseComplete}
        initialSelection={paymentResult?.selection}
        onPaymentSuccess={(result) => {
          setPaymentResult(result);
          setActiveScreen('paymentSuccess');
        }}
        onPaymentFailure={(message, selection) => {
          setPaymentResult({ message, selection });
          setActiveScreen('paymentFailed');
        }}
      />,
    );
  }

  return withAppAlert(
    <HomeScreen
      userName={userName}
      streakDays={getCurrentWeekStreakDays(activityDates)}
      streakCount={getCurrentStreakLength(activityDates)}
      streakCompleted={activityDates.includes(getLocalDateKey(new Date()))}
      streakError={streakLoadError}
      todayQuestion={
        dailyQuestion?.text ||
        (dailyQuestionReady
          ? dailyQuestionLoadError
            ? 'Today’s question is temporarily unavailable.'
            : 'A daily question will appear here soon.'
          : 'Loading today’s question…')
      }
      todayQuestionSubject={dailyQuestion?.subjectName || ''}
      todayQuestionAvailable={Boolean(dailyQuestion)}
      previousVideo={lastWatchedVideo}
      activeTab="home"
      onNavigate={onNavigate}
      onNotificationPress={onNotificationPress}
      onAnswerQuestion={openDailyQuestion}
      onOpenPreviousVideo={(video) => openVideo(video, 'home')}
      onOpenPdf={() => openLibrary('pdfLibrary', 'home')}
      onOpenImageBank={() => openLibrary('imageBank', 'home')}
    />,
  );
}
