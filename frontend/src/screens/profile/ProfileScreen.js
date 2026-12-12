import { useState } from 'react';
import {
  Alert,
  Keyboard,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BottomNav from '../../components/BottomNav';
import GlassCard, { glassCardEffects, theme } from '../../components/GlassCard';
import typography from '../../theme/typography';
import AppBackground from '../../components/AppBackground';
import Text from '../../components/AppText';
import { fetchQuestionBankProductNames } from '../../services/questionBankService';
import { fetchPrivacyPolicyUrl } from '../../services/appConfigService';

const BUILT_IN_PRODUCT_NAMES = {
  'pdf-library': 'PDF',
  'video-library': 'Video',
  'image-based-test': 'Image Bank',
};

function InfoLine({ icon, label, value }) {
  if (!value) {
    return null;
  }

  return (
    <View style={styles.infoLine}>
      <View style={styles.infoIcon}>{icon}</View>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoColon}>:</Text>
      <Text style={styles.infoValue} numberOfLines={1}>{value}</Text>
    </View>
  );
}

function MenuRow({ icon, title, subtitle, onPress }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${subtitle}`}
      onPress={onPress}
      style={({ pressed }) => [styles.menuPressable, pressed && styles.pressed]}
    >
      <GlassCard {...glassCardEffects} radius={24} contentStyle={styles.menuRow}>
        <View style={styles.menuIcon}>{icon}</View>
        <View style={styles.menuCopy}>
          <Text style={styles.menuTitle}>{title}</Text>
          <Text style={styles.menuSubtitle} numberOfLines={1}>{subtitle}</Text>
        </View>
        <LinearGradient
          colors={['#4C6FE8', '#2FD9D0']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.menuArrow}
        >
          <Feather name="arrow-right" size={22} color="#FFFFFF" />
        </LinearGradient>
      </GlassCard>
    </Pressable>
  );
}

function EmailLine({ email, onPress }) {
  return (
    <View style={styles.infoLine}>
      <View style={styles.infoIcon}><Feather name="mail" size={16} color={theme.teal} /></View>
      <Text style={styles.infoLabel}>Email</Text>
      <Text style={styles.infoColon}>:</Text>
      <Text style={styles.emailValue} numberOfLines={1}>{email || 'Not provided'}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={email ? 'Edit email address' : 'Add email address'}
        hitSlop={8}
        onPress={onPress}
      >
        <Text style={styles.emailAction}>{email ? 'Edit' : 'Add'}</Text>
      </Pressable>
    </View>
  );
}

function formatPlanExpiry(timestamp) {
  return new Date(timestamp).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function ProfileScreen({
  userName = '',
  email = '',
  phoneNumber = '',
  stateName = '',
  batchYear = '',
  activePlanExpiry = null,
  activePlanProducts = [],
  entitlementsLoaded = false,
  entitlementsLoadError = null,
  onNavigate,
  onNotificationPress,
  onOpenAttempts,
  onOpenPerformance,
  onOpenAnnotatedFiles,
  onOpenBookmarks,
  onOpenPlans,
  onSaveEmail,
  onSignOut,
}) {
  const insets = useSafeAreaInsets();
  const [emailModalVisible, setEmailModalVisible] = useState(false);
  const [emailDraft, setEmailDraft] = useState(email);
  const [emailError, setEmailError] = useState('');
  const [isSavingEmail, setIsSavingEmail] = useState(false);
  const [accessDetailsExpanded, setAccessDetailsExpanded] = useState(false);
  const [accessProducts, setAccessProducts] = useState([]);
  const [accessProductsLoaded, setAccessProductsLoaded] = useState(false);
  const [accessProductsLoading, setAccessProductsLoading] = useState(false);
  const [accessProductsError, setAccessProductsError] = useState('');
  const displayName = userName.trim() || 'Student';
  const initial = displayName.charAt(0).toUpperCase();
  const hasActivePlan = Number.isFinite(activePlanExpiry) && activePlanExpiry > Date.now();
  const planStatusMessage = entitlementsLoadError
    ? 'Plan status unavailable'
    : !entitlementsLoaded
      ? 'Checking active plan...'
      : 'No plan currently active';

  async function loadAccessProducts() {
    if (!activePlanProducts.length) {
      setAccessProductsLoaded(true);
      setAccessProducts([]);
      return;
    }

    setAccessProductsLoading(true);
    setAccessProductsError('');
    try {
      const needsCatalogLookup = activePlanProducts.some(
        (product) => !BUILT_IN_PRODUCT_NAMES[product.productId],
      );
      const catalogProducts = needsCatalogLookup ? await fetchQuestionBankProductNames() : [];
      const productNamesById = new Map(
        catalogProducts.map((product) => [product.id, product.name]),
      );
      setAccessProducts(activePlanProducts.map((product) => ({
        id: product.productId,
        name: BUILT_IN_PRODUCT_NAMES[product.productId] ||
          productNamesById.get(product.productId) ||
          'Product name unavailable',
        durationLabel: product.durationLabel,
      })));
      setAccessProductsLoaded(true);
    } catch (error) {
      console.error('Unable to load product names for profile access details.', error);
      setAccessProductsError('Unable to load product names. Tap the card to retry.');
    } finally {
      setAccessProductsLoading(false);
    }
  }

  function toggleAccessDetails() {
    if (accessDetailsExpanded) {
      if (accessProductsError && !accessProductsLoading) {
        loadAccessProducts();
        return;
      }
      setAccessDetailsExpanded(false);
      return;
    }
    setAccessDetailsExpanded(true);
    if (!accessProductsLoaded && !accessProductsLoading) loadAccessProducts();
  }

  function openEmailEditor() {
    setEmailDraft(email);
    setEmailError('');
    setEmailModalVisible(true);
  }

  async function saveEmail() {
    const normalizedEmail = emailDraft.trim().toLowerCase();
    if (normalizedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setEmailError('Enter a valid email address or leave it blank.');
      return;
    }

    Keyboard.dismiss();
    setIsSavingEmail(true);
    setEmailError('');
    try {
      await onSaveEmail(normalizedEmail);
      setEmailModalVisible(false);
    } catch (error) {
      setEmailError(error.message || 'Unable to save email address.');
    } finally {
      setIsSavingEmail(false);
    }
  }

  async function openPrivacyPolicy() {
    try {
      const privacyPolicyUrl = await fetchPrivacyPolicyUrl();
      await Linking.openURL(privacyPolicyUrl);
    } catch (error) {
      console.error('Unable to open the Privacy Policy.', error);
      Alert.alert(
        'Privacy Policy unavailable',
        error.message || 'Unable to open the Privacy Policy. Please try again later.',
      );
    }
  }

  return (
    <AppBackground variant="profile">
      <View pointerEvents="none" style={[styles.glow, styles.glowTop]} />
      <View pointerEvents="none" style={[styles.glow, styles.glowBottom]} />
      <StatusBar barStyle="dark-content" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 16,
            paddingBottom: insets.bottom + 126,
          },
        ]}
      >
        <View style={styles.header}>
          <View style={styles.headerSpacer} />
          <Text style={styles.headerTitle}>Profile</Text>
          <View style={styles.headerSpacer} />
        </View>

        <GlassCard {...glassCardEffects} radius={28} contentStyle={styles.profileCard}>
          <LinearGradient
            colors={['#2F80ED', '#38D9E8', '#5EF2C3']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.avatar}
          >
            <Text style={styles.avatarText}>{initial}</Text>
          </LinearGradient>

          <View style={styles.profileInfo}>
            <Text style={styles.name} numberOfLines={1}>{displayName}</Text>
            <Text style={styles.role}>Doctor</Text>
            <InfoLine
              icon={<Feather name="map-pin" size={17} color={theme.teal} />}
              label="State"
              value={stateName}
            />
            <InfoLine
              icon={<MaterialCommunityIcons name="school-outline" size={19} color={theme.teal} />}
              label="Batch year"
              value={batchYear}
            />
            <InfoLine
              icon={<Feather name="phone" size={16} color={theme.teal} />}
              label="Phone"
              value={phoneNumber}
            />
            <EmailLine email={email} onPress={openEmailEditor} />
          </View>
        </GlassCard>

        {entitlementsLoaded && !entitlementsLoadError ? (
          hasActivePlan ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Prime Member, valid till ${formatPlanExpiry(activePlanExpiry)}. ${accessDetailsExpanded ? 'Hide' : 'Show'} products you can access.`}
              accessibilityState={{ expanded: accessDetailsExpanded }}
              onPress={toggleAccessDetails}
              style={({ pressed }) => [styles.activePlanCard, pressed && styles.pressed]}
            >
              <View style={styles.activePlanTitleRow}>
                <MaterialCommunityIcons name="crown" size={28} color={theme.teal} />
                <Text numberOfLines={1} style={styles.activePlanName}>Prime Member</Text>
                <Feather
                  name={accessDetailsExpanded ? 'chevron-down' : 'chevron-right'}
                  size={22}
                  color={theme.teal}
                />
              </View>
              <Text style={styles.activePlanValidity}>
                Valid till {formatPlanExpiry(activePlanExpiry)}
              </Text>
              {accessDetailsExpanded ? (
                <View style={styles.accessDetails}>
                  <Text style={styles.accessDetailsTitle}>Products you can access</Text>
                  {accessProductsLoading ? (
                    <Text style={styles.accessProductText}>Loading product details…</Text>
                  ) : accessProductsError ? (
                    <Text style={styles.accessProductsError}>{accessProductsError}</Text>
                  ) : accessProducts.length ? (
                    <View style={styles.accessProductList}>
                      {accessProducts.map((product) => (
                        <View key={product.id} style={styles.accessProductChip}>
                          <Text style={styles.accessProductText}>{product.name}</Text>
                          {product.durationLabel ? (
                            <Text style={styles.accessProductDuration}>{product.durationLabel}</Text>
                          ) : null}
                        </View>
                      ))}
                    </View>
                  ) : (
                    <Text style={styles.accessProductText}>No product details are available.</Text>
                  )}
                </View>
              ) : null}
            </Pressable>
          ) : (
            <View style={[styles.activePlanCard, styles.noActivePlanCard]}>
              <View style={styles.noActivePlanHeader}>
                <View style={[styles.activePlanTitleRow, styles.noActivePlanTitleRow]}>
                  <MaterialCommunityIcons name="crown" size={24} color={theme.muted} />
                  <Text
                    numberOfLines={1}
                    style={[styles.activePlanName, styles.noActivePlanName]}
                  >
                    No Active Plan
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Go Prime and explore available plans"
                  onPress={onOpenPlans}
                  style={({ pressed }) => [
                    styles.goPrimePressable,
                    pressed && styles.pressed,
                  ]}
                >
                  <LinearGradient
                    colors={theme.accent}
                    start={{ x: 0, y: 0.5 }}
                    end={{ x: 1, y: 0.5 }}
                    style={styles.goPrimeButton}
                  >
                    <Text style={styles.goPrimeLabel}>Go Prime</Text>
                    <Feather name="arrow-right" size={16} color="#FFFFFF" />
                  </LinearGradient>
                </Pressable>
              </View>
              <Text style={styles.noActivePlanDescription}>
                Explore durations and offer prices.
              </Text>
            </View>
          )
        ) : (
          <View style={styles.planStatus}>
            <Feather
              name={entitlementsLoadError ? 'alert-circle' : 'info'}
              size={16}
              color={entitlementsLoadError ? '#C0445A' : theme.muted}
            />
            <Text style={styles.planStatusText}>{planStatusMessage}</Text>
          </View>
        )}

        <Text style={styles.sectionTitle}>Study Activity</Text>
        <View style={styles.menuList}>
          <MenuRow
            icon={<MaterialCommunityIcons name="clipboard-check-outline" size={25} color={theme.teal} />}
            title="My Attempts"
            subtitle="Review your recent test activity"
            onPress={onOpenAttempts}
          />
          <MenuRow
            icon={<Feather name="trending-up" size={24} color={theme.teal} />}
            title="Performance"
            subtitle="View your learning performance"
            onPress={onOpenPerformance}
          />
          <MenuRow
            icon={<Feather name="file-text" size={24} color={theme.teal} />}
            title="Annotated Files"
            subtitle="Open your saved notes and annotations"
            onPress={onOpenAnnotatedFiles}
          />
          <MenuRow
            icon={<Feather name="bookmark" size={24} color={theme.teal} />}
            title="Bookmarks"
            subtitle="Open your saved questions"
            onPress={onOpenBookmarks}
          />
          <MenuRow
            icon={<Feather name="bell" size={24} color={theme.teal} />}
            title="Notification Settings"
            subtitle="Manage your notifications and updates"
            onPress={onNotificationPress}
          />
          <MenuRow
            icon={<Feather name="shield" size={24} color={theme.teal} />}
            title="Privacy Policy"
            subtitle="Read how we protect your data"
            onPress={openPrivacyPolicy}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Log out"
          onPress={onSignOut}
          style={({ pressed }) => [styles.signOutPressable, pressed && styles.pressed]}
        >
          <GlassCard {...glassCardEffects} radius={24} contentStyle={styles.signOutRow}>
            <Feather name="log-out" size={22} color="#C0445A" />
            <Text style={styles.signOutText}>Log Out</Text>
          </GlassCard>
        </Pressable>
      </ScrollView>

      <BottomNav
        active="profile"
        onNavigate={onNavigate}
        onNotificationPress={onNotificationPress}
      />

      <Modal
        animationType="fade"
        onRequestClose={() => setEmailModalVisible(false)}
        transparent
        visible={emailModalVisible}
      >
        <View style={styles.emailModalRoot}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close email editor"
            onPress={() => setEmailModalVisible(false)}
            style={styles.emailModalBackdrop}
          />
          <GlassCard {...glassCardEffects} radius={26} contentStyle={styles.emailModal}>
            <Text style={styles.emailModalTitle}>Email address</Text>
            <Text style={styles.emailModalSubtitle}>Optional. This email is not verified.</Text>
            <TextInput
              accessibilityLabel="Email address"
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              maxLength={254}
              onChangeText={setEmailDraft}
              placeholder="name@example.com"
              placeholderTextColor="#7A829B"
              style={styles.emailInput}
              textContentType="emailAddress"
              value={emailDraft}
            />
            {emailError ? <Text style={styles.emailError}>{emailError}</Text> : null}
            <View style={styles.emailModalActions}>
              <Pressable
                accessibilityRole="button"
                disabled={isSavingEmail}
                onPress={() => setEmailModalVisible(false)}
                style={styles.emailCancelButton}
              >
                <Text style={styles.emailCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: isSavingEmail }}
                disabled={isSavingEmail}
                onPress={saveEmail}
                style={[styles.emailSaveButton, isSavingEmail && styles.emailSaveButtonDisabled]}
              >
                <Text style={styles.emailSaveText}>{isSavingEmail ? 'Saving...' : 'Save'}</Text>
              </Pressable>
            </View>
          </GlassCard>
        </View>
      </Modal>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  glow: {
    position: 'absolute',
    borderRadius: 999,
  },
  glowTop: {
    width: 280,
    height: 280,
    top: -80,
    right: -80,
    backgroundColor: 'rgba(120,210,255,0.28)',
  },
  glowBottom: {
    width: 300,
    height: 300,
    bottom: -100,
    left: -100,
    backgroundColor: 'rgba(170,255,220,0.3)',
  },
  content: {
    paddingHorizontal: 22,
  },
  header: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  headerSpacer: {
    width: 40,
    height: 40,
  },
  headerTitle: {
    fontFamily: typography.fontFamily.bold,
    fontSize: 30,
    lineHeight: 38,
    color: theme.navy,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 18,
  },
  avatar: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2F80ED',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 42,
    fontFamily: typography.fontFamily.semiBold,
  },
  profileInfo: {
    flex: 1,
    minWidth: 0,
    marginLeft: 16,
  },
  planStatus: {
    minHeight: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 9,
    marginBottom: -10,
    paddingHorizontal: 4,
  },
  activePlanCard: {
    minHeight: 104,
    justifyContent: 'center',
    marginTop: 14,
    marginBottom: 4,
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: 'rgba(0,157,197,0.32)',
    backgroundColor: '#D8F8FF',
  },
  noActivePlanCard: {
    alignItems: 'flex-start',
  },
  noActivePlanHeader: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  noActivePlanTitleRow: {
    flex: 1,
    minWidth: 0,
    gap: 10,
  },
  noActivePlanName: {
    minWidth: 0,
    fontSize: 17,
    lineHeight: 22,
  },
  activePlanTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  activePlanName: {
    flex: 1,
    color: theme.navy,
    fontSize: 20,
    lineHeight: 26,
    fontFamily: typography.fontFamily.bold,
  },
  noActivePlanDescription: {
    marginTop: 7,
    marginLeft: 34,
    color: theme.muted,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: typography.fontFamily.medium,
  },
  goPrimePressable: {
    borderRadius: 22,
    overflow: 'hidden',
  },
  goPrimeButton: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
  },
  goPrimeLabel: {
    color: '#FFFFFF',
    fontSize: 13,
    fontFamily: typography.fontFamily.semiBold,
  },
  activePlanValidity: {
    marginTop: 8,
    marginLeft: 40,
    color: theme.muted,
    fontSize: 16,
    lineHeight: 22,
    fontFamily: typography.fontFamily.medium,
  },
  accessDetails: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,157,197,0.24)',
  },
  accessDetailsTitle: {
    marginBottom: 8,
    color: theme.navy,
    fontSize: 14,
    fontFamily: typography.fontFamily.semiBold,
  },
  accessProductList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  accessProductChip: {
    minWidth: 74,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.7)',
  },
  accessProductText: {
    color: theme.navy,
    fontSize: 13,
    fontFamily: typography.fontFamily.medium,
  },
  accessProductDuration: {
    marginTop: 2,
    color: theme.muted,
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
  },
  planStatusText: {
    color: theme.muted,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: typography.fontFamily.medium,
  },
  name: {
    fontSize: 21,
    fontFamily: typography.fontFamily.bold,
    color: theme.navy,
  },
  role: {
    fontSize: 15,
    lineHeight: 21,
    fontFamily: typography.fontFamily.medium,
    color: theme.muted,
    marginBottom: 7,
  },
  infoLine: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },
  infoIcon: {
    width: 24,
    alignItems: 'flex-start',
  },
  infoLabel: {
    width: 78,
    fontSize: 13,
    fontFamily: typography.fontFamily.regular,
    color: theme.muted,
  },
  infoColon: {
    fontSize: 13,
    color: theme.muted,
    marginRight: 6,
  },
  infoValue: {
    flex: 1,
    minWidth: 0,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: typography.fontFamily.semiBold,
    color: theme.navy,
  },
  emailValue: {
    flex: 1,
    minWidth: 0,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: typography.fontFamily.semiBold,
    color: theme.navy,
  },
  emailAction: {
    color: theme.teal,
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    marginLeft: 6,
  },
  emailModalRoot: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  emailModalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(16, 5, 40, 0.42)',
  },
  emailModal: {
    padding: 22,
  },
  emailModalTitle: {
    color: theme.navy,
    fontSize: 20,
    fontFamily: typography.fontFamily.bold,
  },
  emailModalSubtitle: {
    color: theme.muted,
    fontSize: 13,
    fontFamily: typography.fontFamily.regular,
    marginTop: 6,
  },
  emailInput: {
    borderColor: 'rgba(16, 5, 104, 0.18)',
    borderRadius: 14,
    borderWidth: 1,
    color: theme.navy,
    fontSize: 15,
    marginTop: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  emailError: {
    color: '#C0445A',
    fontSize: 12,
    fontFamily: typography.fontFamily.medium,
    marginTop: 8,
  },
  emailModalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 20,
    gap: 10,
  },
  emailCancelButton: {
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  emailCancelText: {
    color: theme.navy,
    fontSize: 14,
    fontFamily: typography.fontFamily.semiBold,
  },
  emailSaveButton: {
    backgroundColor: theme.teal,
    borderRadius: 14,
    paddingHorizontal: 22,
    paddingVertical: 12,
  },
  emailSaveButtonDisabled: {
    opacity: 0.6,
  },
  emailSaveText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
  },
  sectionTitle: {
    marginTop: 20,
    marginBottom: 10,
    fontSize: 20,
    lineHeight: 26,
    fontFamily: typography.fontFamily.bold,
    color: theme.navy,
  },
  menuList: {
    gap: 10,
  },
  menuPressable: {
    width: '100%',
  },
  pressed: {
    opacity: 0.86,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 12,
  },
  menuIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.48)',
  },
  menuCopy: {
    flex: 1,
    minWidth: 0,
    marginHorizontal: 12,
  },
  menuTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontFamily: typography.fontFamily.bold,
    color: theme.navy,
  },
  menuSubtitle: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: typography.fontFamily.regular,
    color: '#3D5A9E',
    marginTop: 2,
  },
  menuArrow: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signOutPressable: {
    marginTop: 10,
    marginBottom: 8,
  },
  signOutRow: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  signOutText: {
    color: '#C0445A',
    fontSize: 15,
    fontFamily: typography.fontFamily.bold,
  },
});
