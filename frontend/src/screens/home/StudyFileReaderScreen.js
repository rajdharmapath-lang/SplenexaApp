import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StatusBar,
  StyleSheet,
  View,
} from 'react-native';
import Text from '../../components/AppText';
import { Feather } from '@expo/vector-icons';
import { WebView } from 'react-native-webview';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import Constants from 'expo-constants';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import typography from '../../theme/typography';
import AppBackground from '../../components/AppBackground';
import { theme } from '../../components/GlassCard';
import {
  fetchStudyFileContent,
  fetchStudyFileHighlights,
  saveStudyFileHighlight,
} from '../../services/studyFileService';

function getApiUrl() {
  return Constants.expoConfig?.extra?.apiUrl?.replace(/\/+$/, '') || '';
}

function safeJson(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

function createPdfHtml(url, pdfjsUrl, workerUrl) {
  return `<!doctype html>
<html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=3">
<style>
*{box-sizing:border-box}body{margin:0;background:#e8eef5;color:#142c50;font-family:Arial,sans-serif}
#toolbar{position:sticky;top:0;z-index:5;display:flex;align-items:center;justify-content:center;gap:18px;padding:10px;background:#fff;box-shadow:0 1px 5px #7892aa}
button{border:0;border-radius:8px;padding:8px 14px;background:#183c73;color:#fff;font-size:16px}
#page-count{min-width:64px;text-align:center}#page-host{display:flex;justify-content:center;padding:16px 8px 40px}
.page{position:relative;background:#fff;box-shadow:0 2px 12px #9cacba}
canvas{display:block}.textLayer{position:absolute;inset:0;overflow:hidden;opacity:.24;line-height:1;text-align:initial;transform-origin:0 0}
.textLayer span{position:absolute;color:transparent;white-space:pre;cursor:text;transform-origin:0 0}
.textLayer ::selection{background:rgba(255,215,0,.7)}
.mark{position:absolute;background:rgba(255,215,0,.42);pointer-events:none;border-radius:2px}
#error{padding:24px;color:#a22;text-align:center;white-space:pre-wrap}
</style></head><body>
<div id="toolbar"><button id="previous" type="button">‹</button><span id="page-count">Loading…</span><button id="next" type="button">›</button></div>
<div id="page-host"></div><div id="error"></div>
<script type="module">
import * as pdfjsLib from ${safeJson(pdfjsUrl)};
pdfjsLib.GlobalWorkerOptions.workerSrc=${safeJson(workerUrl)};
const sourceUrl=${safeJson(url)};
let documentHandle=null;let currentPage=1;let currentHighlights=[];
let swipeStart=null;
function send(value){window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify(value))}
function drawMarks(){
 const page=document.querySelector('.page');if(!page)return;
 page.querySelectorAll('.mark').forEach(mark=>mark.remove());
 currentHighlights.filter(item=>item.pageNumber===currentPage).forEach(item=>{
  (item.rectangles||[]).forEach(rect=>{
   const mark=document.createElement('div');mark.className='mark';
   mark.style.left=(rect.x*100)+'%';mark.style.top=(rect.y*100)+'%';
   mark.style.width=(rect.width*100)+'%';mark.style.height=(rect.height*100)+'%';
   page.appendChild(mark);
  });
 });
}
window.updateHighlights=function(items){currentHighlights=Array.isArray(items)?items:[];drawMarks()};
window.clearSelection=function(){window.getSelection()?.removeAllRanges()};
async function showPage(number){
 if(!documentHandle)return;
 currentPage=Math.max(1,Math.min(documentHandle.numPages,number));
 document.getElementById('page-count').textContent=currentPage+' / '+documentHandle.numPages;
 const host=document.getElementById('page-host');host.replaceChildren();
 const page=await documentHandle.getPage(currentPage);
 const base=page.getViewport({scale:1});
 const scale=Math.min(1.6,(window.innerWidth-24)/base.width);
 const viewport=page.getViewport({scale});
 const ratio=window.devicePixelRatio||1;
 const wrapper=document.createElement('div');wrapper.className='page';wrapper.style.width=viewport.width+'px';wrapper.style.height=viewport.height+'px';
 const canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width*ratio);canvas.height=Math.ceil(viewport.height*ratio);canvas.style.width=viewport.width+'px';canvas.style.height=viewport.height+'px';wrapper.appendChild(canvas);
 host.appendChild(wrapper);
 await page.render({canvasContext:canvas.getContext('2d'),viewport,transform:ratio!==1?[ratio,0,0,ratio,0,0]:null}).promise;
 const textContent=await page.getTextContent();
 const textLayer=document.createElement('div');textLayer.className='textLayer';textLayer.style.width=viewport.width+'px';textLayer.style.height=viewport.height+'px';wrapper.appendChild(textLayer);
 const layer=new pdfjsLib.TextLayer({textContentSource:textContent,container:textLayer,viewport});await layer.render();
 drawMarks();
}
document.getElementById('previous').onclick=()=>showPage(currentPage-1);
document.getElementById('next').onclick=()=>showPage(currentPage+1);
function reportSelection(){
 const selection=window.getSelection();if(!selection||selection.isCollapsed||!selection.toString().trim())return;
 const range=selection.getRangeAt(0);const page=range.commonAncestorContainer.parentElement?.closest('.page');
 if(!page)return;
 const bounds=page.getBoundingClientRect();
 const rectangles=Array.from(range.getClientRects()).map(rect=>({
  x:Math.max(0,(rect.left-bounds.left)/bounds.width),
  y:Math.max(0,(rect.top-bounds.top)/bounds.height),
  width:Math.min(1,(rect.width)/bounds.width),
  height:Math.min(1,(rect.height)/bounds.height)
 })).filter(rect=>rect.width>0&&rect.height>0);
 if(rectangles.length)send({type:'selection',pageNumber:currentPage,selectedText:selection.toString().trim().slice(0,5000),rectangles});
}
document.addEventListener('mouseup',reportSelection);
document.addEventListener('touchend',reportSelection);
document.addEventListener('touchstart',event=>{
 if(event.touches.length!==1||document.getElementById('toolbar').contains(event.target)){swipeStart=null;return}
 const touch=event.touches[0];swipeStart={x:touch.clientX,y:touch.clientY};
},{passive:true});
document.addEventListener('touchend',event=>{
 if(!swipeStart||event.changedTouches.length!==1){swipeStart=null;return}
 const touch=event.changedTouches[0];const deltaX=touch.clientX-swipeStart.x;const deltaY=touch.clientY-swipeStart.y;swipeStart=null;
 if(Math.abs(deltaX)<60||Math.abs(deltaX)<Math.abs(deltaY)*1.25)return;
 const selection=window.getSelection();if(selection&&!selection.isCollapsed)return;
 showPage(currentPage+(deltaX<0?1:-1));
});
document.addEventListener('touchcancel',()=>{swipeStart=null});
pdfjsLib.getDocument({url:sourceUrl}).promise.then(async value=>{documentHandle=value;await showPage(1)}).catch(error=>{document.getElementById('error').textContent='Unable to display this file: '+error.message;send({type:'error',message:error.message})});
</script></body></html>`;
}

function createImageHtml(url) {
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=3">
<style>*{box-sizing:border-box}body{margin:0;padding:16px;background:#e8eef5;font-family:Arial,sans-serif}#stage{position:relative;width:100%;min-height:240px;background:#fff}img{display:block;width:100%;height:auto;max-height:85vh;object-fit:contain;touch-action:none}#overlay{position:absolute;inset:0;overflow:hidden;touch-action:none}.mark{position:absolute;background:rgba(255,215,0,.42);border:1px solid rgba(180,130,0,.55)}#draft{position:absolute;border:2px solid #e1a900;background:rgba(255,215,0,.2);pointer-events:none}</style>
</head><body><div id="stage"><img id="image" src=${safeJson(url)}><div id="overlay"></div></div>
<script>
let highlights=[];const overlay=document.getElementById('overlay');let origin=null;let draft=null;
function send(value){window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify(value))}
window.updateHighlights=function(items){highlights=Array.isArray(items)?items:[];overlay.querySelectorAll('.mark').forEach(mark=>mark.remove());highlights.filter(item=>item.pageNumber===1).forEach(item=>(item.rectangles||[]).forEach(rect=>{const mark=document.createElement('div');mark.className='mark';mark.style.left=rect.x*100+'%';mark.style.top=rect.y*100+'%';mark.style.width=rect.width*100+'%';mark.style.height=rect.height*100+'%';overlay.appendChild(mark)}))};
overlay.addEventListener('pointerdown',event=>{if(event.target.classList.contains('mark'))return;const box=overlay.getBoundingClientRect();origin={x:(event.clientX-box.left)/box.width,y:(event.clientY-box.top)/box.height};draft=document.createElement('div');draft.id='draft';overlay.appendChild(draft);overlay.setPointerCapture(event.pointerId)});
overlay.addEventListener('pointermove',event=>{if(!origin||!draft)return;const box=overlay.getBoundingClientRect();const x=(event.clientX-box.left)/box.width,y=(event.clientY-box.top)/box.height;draft.style.left=Math.min(x,origin.x)*100+'%';draft.style.top=Math.min(y,origin.y)*100+'%';draft.style.width=Math.abs(x-origin.x)*100+'%';draft.style.height=Math.abs(y-origin.y)*100+'%'});
overlay.addEventListener('pointerup',event=>{if(!origin)return;const box=overlay.getBoundingClientRect();const x=Math.max(0,Math.min(1,(event.clientX-box.left)/box.width)),y=Math.max(0,Math.min(1,(event.clientY-box.top)/box.height));const rect={x:Math.min(x,origin.x),y:Math.min(y,origin.y),width:Math.abs(x-origin.x),height:Math.abs(y-origin.y)};if(rect.width>.01&&rect.height>.01)send({type:'selection',pageNumber:1,selectedText:'',rectangles:[rect]});draft?.remove();draft=null;origin=null});
document.getElementById('image').onerror=()=>send({type:'error',message:'Unable to display this image.'});
</script></body></html>`;
}

export default function StudyFileReaderScreen({ file, onBack }) {
  const insets = useSafeAreaInsets();
  const webViewRef = useRef(null);
  const [content, setContent] = useState(null);
  const [highlights, setHighlights] = useState([]);
  const [pendingSelection, setPendingSelection] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [highlightError, setHighlightError] = useState('');
  const [webViewLoaded, setWebViewLoaded] = useState(false);
  const [savingHighlight, setSavingHighlight] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadMessage, setDownloadMessage] = useState('');
  const [webError, setWebError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    setContent(null);
    setWebViewLoaded(false);
    setHighlights([]);
    setHighlightError('');
    setPendingSelection(null);
    setWebError('');
    setDownloadMessage('');
    Promise.all([
      fetchStudyFileContent(file.id),
      fetchStudyFileHighlights(file.id).catch((error) => {
        if (active) setHighlightError(error.message);
        return [];
      }),
    ])
      .then(([access, savedHighlights]) => {
        if (!active) return;
        if (access.mimeType !== file.mimeType) {
          throw new Error('The stored file type does not match the library record.');
        }
        setContent(access);
        setHighlights(savedHighlights);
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
  }, [file.id, file.mimeType]);

  const source = useMemo(() => {
    if (!content) return null;
    const apiUrl = getApiUrl();
    const html = file.mimeType === 'application/pdf'
      ? createPdfHtml(
        content.url,
        `${apiUrl}/static/pdfjs/pdf.mjs`,
        `${apiUrl}/static/pdfjs/pdf.worker.mjs`,
      )
      : createImageHtml(content.url);
    return { html, baseUrl: apiUrl };
  }, [content, file.mimeType]);

  const updateWebHighlights = useCallback((nextHighlights) => {
    const encoded = safeJson(nextHighlights);
    webViewRef.current?.injectJavaScript(`window.updateHighlights(${encoded});true;`);
  }, []);

  useEffect(() => {
    if (content && webViewLoaded) updateWebHighlights(highlights);
  }, [content, highlights, webViewLoaded, updateWebHighlights]);

  const onWebMessage = (event) => {
    let message;
    try {
      message = JSON.parse(event.nativeEvent.data);
    } catch (error) {
      setWebError(`The file viewer sent an invalid response: ${error.message}`);
      return;
    }
    if (message.type === 'selection' && Array.isArray(message.rectangles)) {
      setPendingSelection(message);
      setHighlightError('');
    } else if (message.type === 'error') {
      setWebError(message.message || 'The file viewer could not display this file.');
    }
  };

  const saveHighlight = async () => {
    if (!pendingSelection || savingHighlight) return;
    setSavingHighlight(true);
    setHighlightError('');
    try {
      const saved = await saveStudyFileHighlight(file.id, pendingSelection);
      setHighlights((items) => [...items, saved]);
      setPendingSelection(null);
      webViewRef.current?.injectJavaScript('window.clearSelection?.();true;');
    } catch (error) {
      setHighlightError(error.message);
    } finally {
      setSavingHighlight(false);
    }
  };

  const downloadFile = async () => {
    if (!file.allowDownload || downloading) return;
    setDownloading(true);
    setDownloadMessage('');
    try {
      const access = await fetchStudyFileContent(file.id, true);
      if (!FileSystem.documentDirectory) throw new Error('File storage is unavailable on this device.');
      const fileName = (access.fileName || file.materialTitle || 'study-file')
        .replace(/[\\/:*?"<>|]/g, '_');
      const targetUri = `${FileSystem.documentDirectory}${Date.now()}-${fileName}`;
      const downloaded = await FileSystem.downloadAsync(access.url, targetUri);
      if (downloaded.status < 200 || downloaded.status >= 300) {
        throw new Error(`The file download failed (HTTP ${downloaded.status}).`);
      }
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(downloaded.uri, {
          mimeType: access.mimeType,
          dialogTitle: 'Save or share study file',
        });
      } else {
        setDownloadMessage('File saved to the app documents folder.');
      }
    } catch (error) {
      setDownloadMessage(error.message);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <AppBackground variant="preview">
      <StatusBar barStyle="dark-content" />
      <View style={[styles.screen, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 8 }]}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to files"
            hitSlop={10}
            onPress={onBack}
            style={styles.headerButton}
          >
            <Feather name="chevron-left" size={30} color={theme.navy} />
          </Pressable>
          <Text numberOfLines={2} style={styles.title}>{file.materialTitle}</Text>
          {file.allowDownload ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Download file"
              disabled={downloading}
              onPress={downloadFile}
              style={styles.headerButton}
            >
              {downloading
                ? <ActivityIndicator size="small" color={theme.navy} />
                : <Feather name="download" size={22} color={theme.navy} />}
            </Pressable>
          ) : <View style={styles.headerButton} />}
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={theme.navy} />
            <Text style={styles.message}>Opening study file…</Text>
          </View>
        ) : loadError ? (
          <View style={styles.center}>
            <Text style={styles.errorTitle}>Unable to open file</Text>
            <Text style={styles.message}>{loadError}</Text>
          </View>
        ) : (
          <View style={styles.viewerWrap}>
            <WebView
              ref={webViewRef}
              originWhitelist={['*']}
              source={source}
              javaScriptEnabled
              domStorageEnabled={false}
              onLoadEnd={() => setWebViewLoaded(true)}
              onMessage={onWebMessage}
              onError={({ nativeEvent }) => setWebError(nativeEvent.description)}
              onHttpError={({ nativeEvent }) => setWebError(`Viewer request failed (HTTP ${nativeEvent.statusCode}).`)}
              style={styles.webView}
            />
            {pendingSelection ? (
              <Pressable
                accessibilityRole="button"
                disabled={savingHighlight}
                onPress={saveHighlight}
                style={styles.highlightButton}
              >
                {savingHighlight
                  ? <ActivityIndicator size="small" color="#fff" />
                  : <Feather name="edit-3" size={17} color="#fff" />}
                <Text style={styles.highlightButtonText}>
                  {savingHighlight ? 'Saving…' : 'Save highlight'}
                </Text>
              </Pressable>
            ) : null}
          </View>
        )}

        {highlightError || webError || downloadMessage ? (
          <Text accessibilityRole="alert" style={styles.notice}>
            {highlightError || webError || downloadMessage}
          </Text>
        ) : null}
      </View>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: 16,
  },
  header: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  headerButton: {
    width: 42,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    color: theme.navy,
    fontSize: 17,
    textAlign: 'center',
    fontFamily: typography.fontFamily.bold,
  },
  viewerWrap: {
    flex: 1,
    overflow: 'hidden',
    borderRadius: 16,
    backgroundColor: '#e8eef5',
  },
  webView: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 10,
  },
  message: {
    color: theme.muted,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    fontFamily: typography.fontFamily.regular,
  },
  errorTitle: {
    color: theme.navy,
    fontSize: 18,
    textAlign: 'center',
    fontFamily: typography.fontFamily.bold,
  },
  highlightButton: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 11,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: theme.navy,
  },
  highlightButtonText: {
    color: '#fff',
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
  },
  notice: {
    paddingTop: 6,
    color: '#9d3030',
    fontSize: 12,
    lineHeight: 17,
    fontFamily: typography.fontFamily.regular,
  },
});
