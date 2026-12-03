import { useEffect, useMemo, useState } from 'react';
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
import GlassCard, { glassCardEffects, theme } from '../../components/GlassCard';
import typography from '../../theme/typography';
import { fetchPublishedFeePlans, processFeePlanPayment } from '../../services/paymentService';

function formatRupees(amount) {
  return `₹${Number(amount).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export default function CheckoutScreen({
  onBack,
  onPurchaseComplete,
  onPaymentSuccess,
  onPaymentFailure,
  initialSelection = null,
}) {
  const insets = useSafeAreaInsets();
  const [plans, setPlans] = useState([]);
  const [selectedPrice, setSelectedPrice] = useState(initialSelection);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState('');
  const [purchaseMessage, setPurchaseMessage] = useState('');

  useEffect(() => {
    let active = true;
    fetchPublishedFeePlans()
      .then((loadedPlans) => {
        if (!active) return;
        setPlans(loadedPlans);
        const firstPlan = loadedPlans[0];
        const firstPrice = firstPlan?.pricingOptions?.[0];
        if (!initialSelection && firstPlan && firstPrice) {
          setSelectedPrice({
            feePlanId: firstPlan.id,
            planName: firstPlan.name,
            paymentMode: firstPlan.paymentMode,
            durationMonths: firstPrice.months,
            actualPrice: firstPrice.actualPrice,
            offerPrice: firstPrice.offerPrice,
          });
        }
      })
      .catch((loadError) => {
        console.error('Unable to load fee plans for checkout.', loadError);
        if (active) setError(loadError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const savings = useMemo(
    () => selectedPrice ? Math.max(0, selectedPrice.actualPrice - selectedPrice.offerPrice) : 0,
    [selectedPrice],
  );
  const savingsPercent = selectedPrice?.actualPrice
    ? Math.round((savings / selectedPrice.actualPrice) * 100)
    : 0;
  const paymentModeSupported = selectedPrice?.paymentMode === 'One-time';

  const choosePrice = (plan, option) => {
    setError('');
    setPurchaseMessage('');
    setSelectedPrice({
      feePlanId: plan.id,
      planName: plan.name,
      paymentMode: plan.paymentMode,
      durationMonths: option.months,
      actualPrice: option.actualPrice,
      offerPrice: option.offerPrice,
    });
  };

  const payForSelectedPlan = async () => {
    if (!selectedPrice || paying) return;
    setPaying(true);
    setError('');
    try {
      const result = await processFeePlanPayment(selectedPrice);
      if (result.cancelled) {
        const cancellationMessage = result.reason || 'Payment was cancelled. You can try again when you are ready.';
        if (onPaymentFailure) onPaymentFailure(cancellationMessage, selectedPrice);
        else setError(cancellationMessage);
      } else if (!result.success) {
        const failureMessage = result.reason || 'Payment was not completed.';
        if (onPaymentFailure) onPaymentFailure(failureMessage, selectedPrice);
        else setError(failureMessage);
      } else {
        setError('');
        onPurchaseComplete?.(result.entitlement);
        const purchaseDetails = {
          planName: selectedPrice.planName,
          durationMonths: selectedPrice.durationMonths,
        };
        if (onPaymentSuccess) onPaymentSuccess(purchaseDetails);
        else {
          setPurchaseMessage(
            `${purchaseDetails.planName} (${purchaseDetails.durationMonths} months) is active.`,
          );
        }
      }
    } catch (paymentError) {
      console.error('Fee plan payment failed.', paymentError);
      if (onPaymentFailure) onPaymentFailure(paymentError.message, selectedPrice);
      else setError(paymentError.message);
    } finally {
      setPaying(false);
    }
  };

  return (
    <AppBackground variant="home">
      <StatusBar hidden />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 18, paddingBottom: insets.bottom + 28 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={onBack}
            style={styles.backButton}
          >
            <Feather name="chevron-left" size={26} color={theme.navy} />
          </Pressable>
          <Text style={styles.title}>Checkout</Text>
          <View style={styles.headerSpacer} />
        </View>

        <GlassCard {...glassCardEffects} contentStyle={styles.introCard}>
          <Text style={styles.introTitle}>Choose Your Plan</Text>
          <Text style={styles.introSubtitle}>Select a plan and duration to continue</Text>
        </GlassCard>

        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator size="large" color={theme.blue} />
            <Text style={styles.loadingText}>Loading available plans…</Text>
          </View>
        ) : plans.length ? plans.map((plan) => (
          <GlassCard key={plan.id} {...glassCardEffects} contentStyle={styles.planCard}>
            <View style={styles.planNameWrap}>
              <Text style={styles.planName}>{plan.name}</Text>
              {plan.description ? (
                <Text style={styles.planDescription}>{plan.description}</Text>
              ) : null}
            </View>
            <View style={styles.durationRow}>
              {plan.pricingOptions.map((option) => {
                const isSelected = selectedPrice?.feePlanId === plan.id &&
                  selectedPrice?.durationMonths === option.months;
                const savedAmount = Math.max(0, option.actualPrice - option.offerPrice);
                const savedPercent = option.actualPrice
                  ? Math.round((savedAmount / option.actualPrice) * 100)
                  : 0;
                return (
                  <Pressable
                    key={`${plan.id}-${option.months}`}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: isSelected }}
                    onPress={() => choosePrice(plan, option)}
                    style={[styles.durationOption, isSelected && styles.durationOptionSelected]}
                  >
                    <View style={styles.durationHeading}>
                      <Text style={styles.durationText}>{option.months} Months</Text>
                      <Feather
                        name={isSelected ? 'check-circle' : 'circle'}
                        size={20}
                        color={isSelected ? theme.teal : '#8EA9CB'}
                      />
                    </View>
                    <Text style={styles.actualPrice}>{formatRupees(option.actualPrice)}</Text>
                    <Text style={styles.offerPrice}>{formatRupees(option.offerPrice)}</Text>
                    {savedPercent > 0 ? (
                      <Text style={styles.savingsBadge}>Save {savedPercent}%</Text>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          </GlassCard>
        )) : (
          <GlassCard {...glassCardEffects} contentStyle={styles.messageCard}>
            <Text style={styles.emptyTitle}>No plans available yet</Text>
            <Text style={styles.messageText}>Published fee plans will appear here.</Text>
          </GlassCard>
        )}

        {selectedPrice ? (
          <GlassCard {...glassCardEffects} contentStyle={styles.summaryCard}>
            <Text style={styles.summaryTitle}>Order Summary</Text>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>
                {selectedPrice.planName} ({selectedPrice.durationMonths} Months)
              </Text>
              <Text style={styles.summaryActual}>{formatRupees(selectedPrice.actualPrice)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Discount ({savingsPercent}%)</Text>
              <Text style={styles.summarySavings}>− {formatRupees(savings)}</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryRow}>
              <Text style={styles.totalLabel}>Total Payable</Text>
              <Text style={styles.totalAmount}>{formatRupees(selectedPrice.offerPrice)}</Text>
            </View>
          </GlassCard>
        ) : null}

        {selectedPrice && !paymentModeSupported ? (
          <Text style={styles.errorText}>
            Installments and subscriptions are not available in Razorpay checkout yet.
          </Text>
        ) : null}
        {error ? (
          <Text accessibilityRole="alert" style={styles.errorText}>{error}</Text>
        ) : null}
        {purchaseMessage ? (
          <Text accessibilityRole="alert" style={styles.successText}>{purchaseMessage}</Text>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !selectedPrice || paying || !paymentModeSupported }}
          disabled={!selectedPrice || paying || !paymentModeSupported}
          onPress={payForSelectedPlan}
          style={({ pressed }) => [
            styles.payButton,
            (!selectedPrice || paying || !paymentModeSupported) && styles.payButtonDisabled,
            pressed && styles.payButtonPressed,
          ]}
        >
          <Text style={styles.payButtonText}>{paying ? 'Processing…' : 'Pay Now'}</Text>
          {paying
            ? <ActivityIndicator color="#FFFFFF" />
            : <Feather name="arrow-right" size={23} color="#FFFFFF" />}
        </Pressable>
      </ScrollView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    gap: 14,
  },
  header: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.65)',
  },
  headerSpacer: {
    width: 48,
  },
  title: {
    color: theme.navy,
    fontSize: 28,
    fontFamily: typography.fontFamily.bold,
  },
  introCard: {
    padding: 20,
  },
  introTitle: {
    color: theme.navy,
    fontSize: 22,
    fontFamily: typography.fontFamily.bold,
  },
  introSubtitle: {
    marginTop: 4,
    color: theme.muted,
    fontSize: 15,
    fontFamily: typography.fontFamily.medium,
  },
  loading: {
    minHeight: 150,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    color: theme.muted,
    fontSize: 14,
    fontFamily: typography.fontFamily.medium,
  },
  planCard: {
    padding: 16,
  },
  planNameWrap: {
    marginBottom: 12,
  },
  planName: {
    alignSelf: 'flex-start',
    overflow: 'hidden',
    borderRadius: 18,
    backgroundColor: 'rgba(0,157,197,0.18)',
    color: theme.navy,
    paddingHorizontal: 14,
    paddingVertical: 6,
    fontSize: 20,
    fontFamily: typography.fontFamily.bold,
  },
  planDescription: {
    marginTop: 8,
    color: theme.navy,
    fontSize: 14,
    fontFamily: typography.fontFamily.semiBold,
  },
  durationRow: {
    flexDirection: 'row',
    gap: 8,
  },
  durationOption: {
    flex: 1,
    minHeight: 112,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.85)',
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  durationOptionSelected: {
    borderColor: theme.teal,
    borderWidth: 2,
    backgroundColor: 'rgba(255,255,255,0.55)',
  },
  durationHeading: {
    width: '100%',
    minHeight: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  durationText: {
    color: theme.navy,
    fontSize: 12,
    fontFamily: typography.fontFamily.semiBold,
  },
  actualPrice: {
    marginTop: 6,
    color: theme.muted,
    fontSize: 13,
    textDecorationLine: 'line-through',
    fontFamily: typography.fontFamily.medium,
  },
  offerPrice: {
    color: theme.navy,
    fontSize: 19,
    fontFamily: typography.fontFamily.bold,
  },
  savingsBadge: {
    marginTop: 3,
    color: '#078D7F',
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
  },
  summaryCard: {
    padding: 18,
  },
  summaryTitle: {
    marginBottom: 10,
    color: theme.navy,
    fontSize: 20,
    fontFamily: typography.fontFamily.bold,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 6,
  },
  summaryLabel: {
    flex: 1,
    color: theme.muted,
    fontSize: 14,
    fontFamily: typography.fontFamily.medium,
  },
  summaryActual: {
    color: theme.muted,
    fontSize: 14,
    textDecorationLine: 'line-through',
    fontFamily: typography.fontFamily.semiBold,
  },
  summarySavings: {
    color: '#078D7F',
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
  },
  summaryDivider: {
    height: 1,
    marginTop: 12,
    backgroundColor: 'rgba(87,120,164,0.35)',
  },
  totalLabel: {
    color: theme.navy,
    fontSize: 17,
    fontFamily: typography.fontFamily.bold,
  },
  totalAmount: {
    color: theme.navy,
    fontSize: 25,
    fontFamily: typography.fontFamily.bold,
  },
  messageCard: {
    padding: 20,
  },
  emptyTitle: {
    color: theme.navy,
    fontSize: 18,
    fontFamily: typography.fontFamily.bold,
  },
  messageText: {
    marginTop: 5,
    color: theme.muted,
    fontSize: 14,
    fontFamily: typography.fontFamily.regular,
  },
  errorText: {
    color: '#A22F3D',
    textAlign: 'center',
    fontSize: 13,
    fontFamily: typography.fontFamily.semiBold,
  },
  successText: {
    color: '#078D7F',
    textAlign: 'center',
    fontSize: 13,
    fontFamily: typography.fontFamily.semiBold,
  },
  payButton: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.95)',
    borderRadius: 32,
    backgroundColor: theme.teal,
  },
  payButtonDisabled: {
    opacity: 0.65,
  },
  payButtonPressed: {
    opacity: 0.85,
  },
  payButtonText: {
    color: '#FFFFFF',
    fontSize: 21,
    fontFamily: typography.fontFamily.bold,
  },
});
