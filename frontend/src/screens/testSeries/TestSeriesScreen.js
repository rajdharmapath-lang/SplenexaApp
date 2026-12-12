import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  View,
} from 'react-native';
import Text from '../../components/AppText';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import typography from '../../theme/typography';
import GlassCard, { glassCardEffects } from '../../components/GlassCard';
import BottomNav from '../../components/BottomNav';
import AppBackground from '../../components/AppBackground';
import { fetchQuestionBank, fetchQuestionBankProducts } from '../../services/questionBankService';

const NAVY = '#0B0B5C';
const BLUE_TEXT = '#4A5F94';
const MCQ_PRODUCTS_CACHE_MAX_AGE_MS = 60 * 1000;

export default function TestSeriesScreen({
  activeTab = 'testSeries',
  view = 'mcq',
  productCache,
  productCacheVersion = 0,
  onProductsLoaded,
  onBack,
  onNavigate,
  onNotificationPress,
  onOpenProduct,
  onOpenQuestionBankTest,
}) {
  const insets = useSafeAreaInsets();
  const isMcqHome = view === 'mcq';
  const cachedProductCatalog = isMcqHome &&
    productCache?.version === productCacheVersion &&
    Array.isArray(productCache.products)
    ? productCache
    : null;
  const [catalogLoading, setCatalogLoading] = useState(!cachedProductCatalog);
  const [questionBankTests, setQuestionBankTests] = useState([]);
  const [questionBankProducts, setQuestionBankProducts] = useState(
    cachedProductCatalog?.products || [],
  );
  const [questionBankSubjects, setQuestionBankSubjects] = useState([]);
  const [questionBankQuestions, setQuestionBankQuestions] = useState([]);
  const [questionBankError, setQuestionBankError] = useState(null);
  const [catalogReloadKey, setCatalogReloadKey] = useState(0);
  const [availabilityTime, setAvailabilityTime] = useState(() => Date.now());

  useEffect(() => {
    let active = true;
    const cacheAge = cachedProductCatalog
      ? Date.now() - cachedProductCatalog.loadedAt
      : Infinity;
    if (isMcqHome && cacheAge < MCQ_PRODUCTS_CACHE_MAX_AGE_MS) {
      setCatalogLoading(false);
      return () => {
        active = false;
      };
    }

    setCatalogLoading(!cachedProductCatalog);
    setQuestionBankError(null);
    const loadCatalog = isMcqHome
      ? fetchQuestionBankProducts().then((products) => ({ products }))
      : fetchQuestionBank();
    loadCatalog
      .then((catalog) => {
        if (active) {
          setQuestionBankTests(catalog.tests || []);
          setQuestionBankProducts(catalog.products);
          setQuestionBankSubjects(catalog.subjects || []);
          setQuestionBankQuestions(catalog.questions || []);
          if (isMcqHome) {
            onProductsLoaded?.({
              version: productCacheVersion,
              loadedAt: Date.now(),
              products: catalog.products,
            });
          }
        }
      })
      .catch(() => {
        if (active && !cachedProductCatalog) setQuestionBankError(true);
      })
      .finally(() => {
        if (active) setCatalogLoading(false);
      });
    return () => {
      active = false;
    };
  }, [
    catalogReloadKey,
    isMcqHome,
    onProductsLoaded,
    productCache,
    productCacheVersion,
  ]);

  useEffect(() => {
    const intervalId = setInterval(() => setAvailabilityTime(Date.now()), 15000);
    return () => clearInterval(intervalId);
  }, []);

  function getTestAvailability(test) {
    const now = availabilityTime;
    if (test.startDateTimeEnabled && test.startAt && new Date(test.startAt).getTime() > now) {
      return 'Available ' + new Date(test.startAt).toLocaleString();
    }
    if (test.endDateTimeEnabled && test.endAt && new Date(test.endAt).getTime() <= now) {
      return 'This test has ended';
    }
    return '';
  }

  function getTestQuestionCount(test) {
    const subject = questionBankSubjects.find((item) => String(item.id) === String(test.subjectId));
    if (!subject) return 0;
    const questions = questionBankQuestions.filter((question) =>
      String(question.productId) === String(test.productId) &&
      String(question.subject) === String(subject.name) &&
      (test.topic ? String(question.topic || '') === String(test.topic) : !question.topic) &&
      String(question.status || 'Active').toLowerCase() === 'active',
    );
    if (!test.questionSelectionEnabled) return questions.length;
    const selectedIds = new Set((test.questionIds || []).map(String));
    return questions.filter((question) => selectedIds.has(String(question.id))).length;
  }

  return (
    <AppBackground variant="tests">
      <StatusBar barStyle="dark-content" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 48,
            paddingBottom: insets.bottom + 120,
          },
        ]}
      >
        <View style={styles.heading}>
          {onBack ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back to MCQ"
              onPress={onBack}
              hitSlop={10}
              style={styles.backButton}
            >
              <Feather name="arrow-left" size={28} color={NAVY} />
            </Pressable>
          ) : null}
          <Text style={styles.title}>{isMcqHome ? 'MCQ' : 'Test Series'}</Text>
          {onBack ? <View style={styles.backButtonSpacer} /> : null}
        </View>

        {catalogLoading ? (
          <View style={styles.emptyState}>
            <ActivityIndicator size="large" color="#4C6FE8" />
            <Text style={styles.emptyStateMessage}>
              {isMcqHome ? 'Loading MCQ products…' : 'Loading tests…'}
            </Text>
          </View>
        ) : questionBankError ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateTitle}>
              {isMcqHome ? 'MCQ products are temporarily unavailable' : 'Tests are temporarily unavailable'}
            </Text>
            <Text style={styles.emptyStateMessage}>Please try again in a moment.</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => setCatalogReloadKey((key) => key + 1)}
              style={styles.retryButton}
            >
              <Text style={styles.retryButtonText}>Try Again</Text>
            </Pressable>
          </View>
        ) : isMcqHome && questionBankProducts.length ? (
          questionBankProducts.map((product) => {
            const isPaid = String(product.accessType || '').toLowerCase() === 'paid';
            return (
              <Pressable
                key={product.id}
                accessibilityRole="button"
                accessibilityLabel={`${product.name}. ${product.hasAccess
                  ? `${product.description || 'Product'}${isPaid ? '. Paid plan unlocked' : ''}`
                  : 'Upgrade your plan to access this product'}`}
                onPress={() => onOpenProduct?.(product)}
                style={styles.cardGap}
              >
                {({ pressed }) => (
                  <GlassCard
                    {...glassCardEffects}
                    style={pressed && styles.cardPressed}
                    contentStyle={styles.row}
                  >
                    <View style={styles.iconTile}>
                      <MaterialCommunityIcons name="folder-outline" size={27} color={NAVY} />
                    </View>
                    <View style={styles.textWrap}>
                      <Text style={styles.cardTitle} numberOfLines={1}>{product.name}</Text>
                      <Text style={styles.cardSub}>
                        {product.hasAccess
                          ? product.description || 'Tap to browse subjects and questions'
                          : 'Plan required · Tap to view plans'}
                      </Text>
                    </View>
                    <LinearGradient
                      colors={['#4C6FE8', '#2FD9B0']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.arrow}
                    >
                      <Feather
                        name={isPaid ? (product.hasAccess ? 'unlock' : 'lock') : 'arrow-right'}
                        size={19}
                        color="#FFFFFF"
                      />
                    </LinearGradient>
                  </GlassCard>
                )}
              </Pressable>
            );
          })
        ) : isMcqHome ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateTitle}>Coming Soon</Text>
            <Text style={styles.emptyStateMessage}>Paid or free MCQ products will appear here when available.</Text>
          </View>
        ) : questionBankTests.length > 0 ? (
          <View style={styles.customTestsSection}>
            <Text style={styles.customTestsHeading}>Available Tests</Text>
            {questionBankTests.map((test) => {
              const availability = getTestAvailability(test);
              const isUpcoming = Boolean(
                test.startDateTimeEnabled &&
                test.startAt &&
                new Date(test.startAt).getTime() > availabilityTime,
              );
              const product = questionBankProducts.find((item) => String(item.id) === String(test.productId));
              const subtitle = [
                product?.name,
                `${getTestQuestionCount(test)} questions`,
                availability,
              ].filter(Boolean).join(' · ');
              return (
                <Pressable
                  key={test.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${test.title}. ${subtitle}`}
                  accessibilityState={{ disabled: isUpcoming }}
                  disabled={isUpcoming}
                  onPress={() => onOpenQuestionBankTest?.(test)}
                  style={[styles.cardGap, isUpcoming && styles.cardDisabled]}
                >
                  {({ pressed }) => (
                    <GlassCard
                      {...glassCardEffects}
                      style={pressed && styles.cardPressed}
                      contentStyle={styles.row}
                    >
                      <View style={styles.iconTile}>
                        <MaterialCommunityIcons name="clipboard-check-outline" size={27} color={NAVY} />
                      </View>
                      <View style={styles.textWrap}>
                        <Text style={styles.cardTitle} numberOfLines={1}>{test.title}</Text>
                        <Text style={styles.cardSub}>{subtitle}</Text>
                      </View>
                      <LinearGradient
                        colors={['#4C6FE8', '#2FD9B0']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.arrow}
                      >
                        <Feather name="arrow-right" size={19} color="#FFFFFF" />
                      </LinearGradient>
                    </GlassCard>
                  )}
                </Pressable>
              );
            })}
          </View>
        ) : (
          <Text style={styles.customTestsError}>
            {questionBankTests.length > 0
              ? 'No tests are currently available.'
              : 'No tests are available in the database.'}
          </Text>
        )}
      </ScrollView>

      <BottomNav
        active={activeTab}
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
    paddingHorizontal: 20,
  },
  title: {
    flex: 1,
    color: NAVY,
    fontSize: 32,
    lineHeight: 40,
    textAlign: 'center',
    fontFamily: typography.fontFamily.bold,
    marginBottom: 22,
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    width: 40,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButtonSpacer: {
    width: 40,
    height: 44,
  },
  cardGap: {
    marginBottom: 10,
  },
  customTestsSection: {
    marginTop: 16,
  },
  customTestsHeading: {
    color: NAVY,
    fontSize: 20,
    fontFamily: typography.fontFamily.bold,
    marginBottom: 12,
  },
  customTestsError: {
    color: '#A33B3B',
    fontFamily: typography.fontFamily.regular,
    marginTop: 12,
  },
  emptyState: {
    alignItems: 'center',
    marginTop: 56,
    paddingHorizontal: 20,
  },
  emptyStateTitle: {
    color: NAVY,
    fontSize: 24,
    fontFamily: typography.fontFamily.bold,
    textAlign: 'center',
  },
  emptyStateMessage: {
    color: BLUE_TEXT,
    fontSize: 16,
    lineHeight: 23,
    fontFamily: typography.fontFamily.regular,
    marginTop: 8,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 16,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  retryButtonText: {
    color: NAVY,
    fontSize: 15,
    fontFamily: typography.fontFamily.semiBold,
    textDecorationLine: 'underline',
  },
  cardDisabled: {
    opacity: 0.55,
  },
  row: {
    minHeight: 100,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  iconTile: {
    width: 50,
    height: 50,
    borderRadius: 14,
    backgroundColor: 'rgba(160,215,245,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
    marginLeft: 10,
    marginRight: 6,
  },
  cardTitle: {
    color: NAVY,
    fontSize: 18,
    lineHeight: 22,
    fontFamily: typography.fontFamily.bold,
  },
  cardSub: {
    color: BLUE_TEXT,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
    fontFamily: typography.fontFamily.regular,
  },
  arrow: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
