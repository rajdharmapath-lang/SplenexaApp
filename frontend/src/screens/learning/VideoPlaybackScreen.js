import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StatusBar,
  StyleSheet,
  View,
} from 'react-native';
import Text from '../../components/AppText';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import AppBackground from '../../components/AppBackground';
import BottomNav from '../../components/BottomNav';
import GlassCard, { glassCardEffects, theme } from '../../components/GlassCard';
import typography from '../../theme/typography';
import { fetchVideoContent } from '../../services/studyFileService';

function escapeHtmlAttribute(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export default function VideoPlaybackScreen({
  video,
  onBack,
  onNavigate,
  onNotificationPress,
}) {
  const insets = useSafeAreaInsets();
  const [content, setContent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    fetchVideoContent(video.id)
      .then((result) => {
        if (active) setContent(result);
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
  }, [reloadKey, video.id]);

  const playerHtml = useMemo(() => {
    if (!content) return '';
    const url = escapeHtmlAttribute(content.url);
    const mimeType = escapeHtmlAttribute(content.mimeType);
    return `<!doctype html>
      <html><head><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
      <style>html,body{margin:0;width:100%;height:100%;background:#050f26}video{width:100%;height:100%;object-fit:contain;background:#050f26}</style>
      </head><body><video controls autoplay playsinline preload="metadata">
      <source src="${url}" type="${mimeType}">Video playback is not supported on this device.
      </video></body></html>`;
  }, [content]);

  return (
    <AppBackground variant="videoTopic">
      <StatusBar barStyle="dark-content" />
      <View style={[styles.content, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 110 }]}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to videos"
            hitSlop={10}
            onPress={onBack}
            style={styles.backButton}
          >
            <Feather name="chevron-left" size={30} color={theme.navy} />
          </Pressable>
          <Text numberOfLines={2} style={styles.title}>{video.title}</Text>
          <View style={styles.headerSpacer} />
        </View>
        <Text style={styles.subtitle}>{video.doctor?.name || video.subject}</Text>

        <GlassCard {...glassCardEffects} radius={22} style={styles.playerCard}>
          {loading ? (
            <View style={styles.state}>
              <ActivityIndicator color={theme.navy} />
              <Text style={styles.stateMessage}>Preparing secure video…</Text>
            </View>
          ) : loadError ? (
            <View style={styles.state}>
              <Text style={styles.stateTitle}>Unable to play this video</Text>
              <Text style={styles.stateMessage}>{loadError}</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setReloadKey((key) => key + 1)}
                style={styles.retryButton}
              >
                <Text style={styles.retryLabel}>Try again</Text>
              </Pressable>
            </View>
          ) : (
            <WebView
              allowsFullscreenVideo
              allowsInlineMediaPlayback
              mediaPlaybackRequiresUserAction={false}
              originWhitelist={['*']}
              source={{ html: playerHtml }}
              style={styles.webView}
            />
          )}
        </GlassCard>
      </View>
      <BottomNav
        active="videos"
        onNavigate={onNavigate}
        onNotificationPress={onNotificationPress}
      />
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    paddingHorizontal: 18,
  },
  header: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    width: 44,
    height: 48,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    color: theme.navy,
    fontSize: 20,
    textAlign: 'center',
    fontFamily: typography.fontFamily.bold,
  },
  headerSpacer: {
    width: 44,
  },
  subtitle: {
    marginBottom: 14,
    color: theme.muted,
    fontSize: 14,
    textAlign: 'center',
    fontFamily: typography.fontFamily.regular,
  },
  playerCard: {
    flex: 1,
    minHeight: 220,
    overflow: 'hidden',
  },
  webView: {
    flex: 1,
    backgroundColor: '#050f26',
  },
  state: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  stateTitle: {
    color: theme.navy,
    fontSize: 18,
    textAlign: 'center',
    fontFamily: typography.fontFamily.semiBold,
  },
  stateMessage: {
    marginTop: 8,
    color: theme.muted,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    fontFamily: typography.fontFamily.regular,
  },
  retryButton: {
    marginTop: 14,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.65)',
  },
  retryLabel: {
    color: theme.navy,
    fontSize: 14,
    fontFamily: typography.fontFamily.semiBold,
  },
});
