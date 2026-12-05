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
  onProgress,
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
      <style>
        html,body{margin:0;width:100%;height:100%;background:#050f26}
        body{overflow:hidden;font-family:Arial,sans-serif}
        .player{position:relative;width:100%;height:100%;overflow:hidden;background:#050f26}
        video{display:block;width:100%;height:100%;object-fit:contain;background:#050f26}
        .player-controls{position:absolute;right:0;bottom:0;left:0;z-index:3;display:flex;flex-direction:column;gap:5px;padding:22px 12px 9px;background:linear-gradient(transparent,rgba(0,0,0,.82));color:#fff}
        .timeline{width:100%;height:16px;margin:0;accent-color:#fff;touch-action:pan-x}
        .control-row{display:flex;align-items:center;gap:4px;min-height:28px}
        .control-row button{min-width:24px;height:30px;padding:0;border:0;background:transparent;color:#fff;font:14px Arial,sans-serif;touch-action:manipulation}
        .play-toggle{font-size:18px!important}
        .time-display{font-size:11px;font-variant-numeric:tabular-nums;white-space:nowrap}
        .seek-button{display:grid;place-items:center;min-width:36px!important;height:36px!important;border-radius:18px!important;background:transparent!important;color:#fff}
        .seek-icon{width:24px;height:24px;fill:currentColor}
        .seek-forward{transform:scaleX(-1)}
        .control-spacer{flex:1;min-width:0}
        .speed-toggle{min-width:32px!important;font-weight:600!important}
        .fullscreen-toggle{font-size:18px!important}
        .player.is-fullscreen{position:fixed;inset:0;z-index:9999}
      </style>
      </head><body><div class="player">
        <video id="video-player" autoplay playsinline preload="metadata" controlsList="nodownload" oncontextmenu="return false">
          <source src="${url}" type="${mimeType}">Video playback is not supported on this device.
        </video>
        <div class="player-controls">
          <input class="timeline" id="timeline" type="range" min="0" max="1000" value="0" aria-label="Seek video">
          <div class="control-row">
            <button class="play-toggle" id="play-toggle" type="button" aria-label="Pause video">Ⅱ</button>
            <span class="time-display" id="time-display">0:00 / 0:00</span>
            <button class="seek-button" type="button" data-seek="-10" aria-label="Back 10 seconds">
              <svg class="seek-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5v14L0 12zM23 5v14L11 12z"/></svg>
            </button>
            <button class="seek-button" type="button" data-seek="10" aria-label="Forward 10 seconds">
              <svg class="seek-icon seek-forward" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5v14L0 12zM23 5v14L11 12z"/></svg>
            </button>
            <span class="control-spacer"></span>
            <button id="volume-toggle" type="button" aria-label="Mute video">🔊</button>
            <button class="speed-toggle" id="speed-toggle" type="button" aria-label="Playback speed">1×</button>
            <button class="fullscreen-toggle" id="fullscreen-toggle" type="button" aria-label="Enter fullscreen">⛶</button>
          </div>
        </div>
      </div>
      <script>
        const video = document.getElementById('video-player');
        const player = document.querySelector('.player');
        const timeline = document.getElementById('timeline');
        const timeDisplay = document.getElementById('time-display');
        const playToggle = document.getElementById('play-toggle');
        const volumeToggle = document.getElementById('volume-toggle');
        const speedToggle = document.getElementById('speed-toggle');
        let seeking = false;
        let lastReportedProgressPercent = -1;
        const speeds = [1, 1.25, 1.5, 2];
        let speedIndex = 0;
        const formatTime = (seconds) => {
          if (!Number.isFinite(seconds)) return '0:00';
          const total = Math.max(0, Math.floor(seconds));
          const minutes = Math.floor(total / 60);
          const remainingSeconds = String(total % 60).padStart(2, '0');
          if (minutes < 60) return minutes + ':' + remainingSeconds;
          const hours = Math.floor(minutes / 60);
          return hours + ':' + String(minutes % 60).padStart(2, '0') + ':' + remainingSeconds;
        };
        const updateProgress = () => {
          const duration = video.duration;
          if (!seeking && Number.isFinite(duration) && duration > 0) {
            timeline.value = String((video.currentTime / duration) * 1000);
          }
          timeDisplay.textContent = formatTime(video.currentTime) + ' / ' + formatTime(duration);
        };
        const updatePlayButton = () => {
          playToggle.textContent = video.paused ? '▶' : 'Ⅱ';
          playToggle.setAttribute('aria-label', video.paused ? 'Play video' : 'Pause video');
        };
        const reportProgress = () => {
          if (!Number.isFinite(video.duration) || video.duration <= 0) return;
          const progress = Math.max(0, Math.min(1, video.currentTime / video.duration));
          const progressPercent = Math.round(progress * 100);
          if (progressPercent === lastReportedProgressPercent) return;
          lastReportedProgressPercent = progressPercent;
          if (window.ReactNativeWebView) {
            window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'progress', progress }));
          }
        };
        video.addEventListener('timeupdate', () => {
          updateProgress();
          reportProgress();
        });
        video.addEventListener('loadedmetadata', updateProgress);
        video.addEventListener('durationchange', updateProgress);
        video.addEventListener('play', updatePlayButton);
        video.addEventListener('pause', updatePlayButton);
        timeline.addEventListener('input', () => {
          seeking = true;
          const previewTime = (Number(timeline.value) / 1000) * video.duration;
          timeDisplay.textContent = formatTime(previewTime) + ' / ' + formatTime(video.duration);
        });
        timeline.addEventListener('change', () => {
          if (Number.isFinite(video.duration)) {
            video.currentTime = (Number(timeline.value) / 1000) * video.duration;
          }
          seeking = false;
          updateProgress();
        });
        playToggle.addEventListener('click', () => {
          if (video.paused) video.play();
          else video.pause();
        });
        volumeToggle.addEventListener('click', () => {
          video.muted = !video.muted;
          volumeToggle.textContent = video.muted ? '🔇' : '🔊';
          volumeToggle.setAttribute('aria-label', video.muted ? 'Unmute video' : 'Mute video');
        });
        speedToggle.addEventListener('click', () => {
          speedIndex = (speedIndex + 1) % speeds.length;
          video.playbackRate = speeds[speedIndex];
          speedToggle.textContent = speeds[speedIndex] + '×';
        });
        document.getElementById('fullscreen-toggle').addEventListener('click', () => {
          if (document.fullscreenElement) {
            document.exitFullscreen();
          } else if (video.requestFullscreen) {
            video.requestFullscreen();
          } else {
            player.classList.toggle('is-fullscreen');
          }
        });
        document.querySelectorAll('[data-seek]').forEach((button) => {
          button.addEventListener('click', () => {
            const target = Math.max(0, video.currentTime + Number(button.dataset.seek));
            video.currentTime = Number.isFinite(video.duration) ? Math.min(target, video.duration) : target;
          });
        });
        updateProgress();
        updatePlayButton();
      </script></body></html>`;
  }, [content]);

  const handleWebViewMessage = (event) => {
    let message;
    try {
      message = JSON.parse(event.nativeEvent.data);
    } catch (error) {
      console.error('Video player sent an invalid progress update.', error);
      return;
    }

    if (message?.type !== 'progress') return;
    if (
      typeof message.progress !== 'number' ||
      !Number.isFinite(message.progress) ||
      message.progress < 0 ||
      message.progress > 1
    ) {
      console.error('Video player sent an invalid progress value.');
      return;
    }
    onProgress?.(message.progress);
  };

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

        <GlassCard
          {...glassCardEffects}
          radius={22}
          style={styles.playerCard}
          clipStyle={styles.playerClip}
          contentStyle={styles.playerContent}
        >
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
              onMessage={handleWebViewMessage}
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
  playerClip: {
    flex: 1,
  },
  playerContent: {
    flex: 1,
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
