import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Camera,
  Check,
  ClipboardPaste,
  Copy,
  Download,
  History,
  Layers,
  Maximize2,
  Monitor,
  Moon,
  Radio,
  Smartphone,
  Star,
  Sun,
  SunMedium,
  Trash2,
  Video,
} from 'lucide-react';
import { buildKmbUrl, formatPlate, isValidPlate } from './core/plate';
import {
  createCanvasVideoStream,
  exportQrPngBlob,
  getAspectDimensions,
  renderHighContrastQr,
  type AspectRatioMode,
  type QrMatrixInfo,
} from './core/qrRenderer';
import {
  DEFAULT_FAVORITES,
  DEFAULT_SETTINGS,
  loadFavorites,
  loadHistory,
  loadSettings,
  saveFavorites,
  saveHistory,
  saveSettings,
  type AppSettings,
  type PlateRecord,
  type ThemeMode,
} from './core/storage';
import { enableMaxBrightness, readClipboardText, restoreBrightness } from './core/device';
import { FullscreenModal } from './components/FullscreenModal';
import { FloatingQuickSwitcher } from './components/FloatingQuickSwitcher';
import { GuideAndDownloadSection } from './components/GuideAndDownloadSection';

type ActiveTab = 'favorites' | 'history' | 'platforms';

function detectPreferredTheme(): ThemeMode {
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: light)').matches) {
    return 'light';
  }
  return 'dark';
}

export function App() {
  const [plate, setPlate] = useState<string>('AB1234');
  const [favorites, setFavorites] = useState<PlateRecord[]>(DEFAULT_FAVORITES);
  const [history, setHistory] = useState<PlateRecord[]>([]);
  const [settings, setSettings] = useState<AppSettings>(() => ({
    ...DEFAULT_SETTINGS,
    theme: detectPreferredTheme(),
  }));
  const [activeTab, setActiveTab] = useState<ActiveTab>('favorites');
  const [matrixInfo, setMatrixInfo] = useState<QrMatrixInfo | null>(null);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [streamActive, setStreamActive] = useState(false);
  const [recording, setRecording] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);

  const currentTheme: ThemeMode = settings.theme ?? detectPreferredTheme();
  const formattedPlate = useMemo(() => formatPlate(plate), [plate]);
  const targetUrl = useMemo(() => buildKmbUrl(formattedPlate), [formattedPlate]);
  const plateValid = useMemo(() => isValidPlate(formattedPlate), [formattedPlate]);
  const isFavorited = useMemo(
    () => favorites.some((f) => f.plate === formattedPlate),
    [favorites, formattedPlate]
  );

  const showToast = useCallback((msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => {
      setStatusMessage((curr) => (curr === msg ? null : curr));
    }, 2600);
  }, []);

  // Load persisted data on mount
  useEffect(() => {
    let active = true;
    Promise.all([loadFavorites(), loadHistory(), loadSettings()]).then(([favs, hist, cfg]) => {
      if (!active) return;
      setFavorites(favs);
      setHistory(hist);
      setSettings({
        ...cfg,
        theme: cfg.theme ?? detectPreferredTheme(),
      });
      if (favs.length > 0) {
        setPlate(favs[0].plate);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Sync data-theme attribute on <html>
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', currentTheme);
  }, [currentTheme]);

  // Persist settings changes & manage screen brightness
  useEffect(() => {
    saveSettings(settings);
    if (settings.autoMaxBrightness || fullscreenOpen) {
      enableMaxBrightness();
    } else {
      restoreBrightness();
    }
    return () => {
      restoreBrightness();
    };
  }, [settings, fullscreenOpen]);

  // Render high-contrast QR code onto the main canvas
  useEffect(() => {
    if (!canvasRef.current) return;
    const { width, height } = getAspectDimensions(settings.aspectRatio, 720);
    const info = renderHighContrastQr(canvasRef.current, {
      text: targetUrl,
      width,
      height,
      surround: settings.surround,
      plateCaption: formattedPlate,
    });
    setMatrixInfo(info);
  }, [targetUrl, settings.aspectRatio, settings.surround, formattedPlate]);

  const commitToHistory = useCallback((nextPlate: string) => {
    const clean = formatPlate(nextPlate);
    if (!isValidPlate(clean)) return;
    setHistory((prev) => {
      const filtered = prev.filter((item) => item.plate !== clean);
      const updated = [{ plate: clean, updatedAt: Date.now() }, ...filtered].slice(0, 50);
      saveHistory(updated);
      return updated;
    });
  }, []);

  const handlePlateInput = (raw: string) => {
    const clean = formatPlate(raw);
    setPlate(clean);
  };

  const handleSelectPlate = (nextPlate: string) => {
    const clean = formatPlate(nextPlate);
    setPlate(clean);
    commitToHistory(clean);
  };

  const handlePastePlate = async () => {
    try {
      const text = await readClipboardText();
      const clean = formatPlate(text);
      if (!clean) {
        showToast('剪貼簿中沒有可用的車牌文字');
        return;
      }
      setPlate(clean);
      commitToHistory(clean);
      showToast(`已貼上並格式化車牌：${clean}`);
    } catch {
      showToast('無法讀取剪貼簿，請手動貼上');
    }
  };

  const handleToggleFavorite = () => {
    if (!plateValid) {
      showToast('請輸入有效車牌號碼再收藏');
      return;
    }
    setFavorites((prev) => {
      const exists = prev.some((f) => f.plate === formattedPlate);
      const updated = exists
        ? prev.filter((f) => f.plate !== formattedPlate)
        : [{ plate: formattedPlate, updatedAt: Date.now() }, ...prev];
      saveFavorites(updated);
      showToast(exists ? `已從收藏移除 ${formattedPlate}` : `已收藏車牌 ${formattedPlate}`);
      return updated;
    });
  };

  const handleRemoveFavorite = (target: string) => {
    setFavorites((prev) => {
      const updated = prev.filter((f) => f.plate !== target);
      saveFavorites(updated);
      return updated;
    });
  };

  const handleClearHistory = () => {
    setHistory([]);
    saveHistory([]);
    showToast('已清除歷史紀錄');
  };

  const handleCopyUrl = async () => {
    if (!targetUrl) return;
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1600);
      showToast('已複製動態網址');
    } catch {
      showToast('無法複製網址');
    }
  };

  const handleExportPng = async () => {
    if (!targetUrl) return;
    try {
      const blob = await exportQrPngBlob({
        text: targetUrl,
        width: settings.exportWidth,
        height: settings.exportHeight,
        surround: settings.surround,
        plateCaption: formattedPlate,
      });
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = `KMB-QR-${formattedPlate}-${settings.exportWidth}x${settings.exportHeight}.png`;
      a.click();
      URL.revokeObjectURL(objectUrl);
      commitToHistory(formattedPlate);
      showToast(`已匯出 PNG (${settings.exportWidth}×${settings.exportHeight})`);
    } catch {
      showToast('PNG 匯出失敗');
    }
  };

  const handleToggleVirtualStream = () => {
    if (streamActive) {
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
      if (videoPreviewRef.current) {
        videoPreviewRef.current.srcObject = null;
      }
      setStreamActive(false);
      showToast('已停止虛擬視訊串流');
      return;
    }

    if (!canvasRef.current) return;
    const stream = createCanvasVideoStream(canvasRef.current, 30);
    if (!stream) {
      showToast('此瀏覽器不支援 Canvas captureStream()');
      return;
    }
    mediaStreamRef.current = stream;
    setStreamActive(true);
    setTimeout(() => {
      if (videoPreviewRef.current) {
        videoPreviewRef.current.srcObject = stream;
        videoPreviewRef.current.play().catch(() => {});
      }
    }, 30);
    commitToHistory(formattedPlate);
    showToast('虛擬視訊流已啟動 (30fps MediaStream)');
  };

  const handleRecordVideoSample = () => {
    if (!canvasRef.current) return;
    if (recording && recorderRef.current) {
      recorderRef.current.stop();
      setRecording(false);
      return;
    }
    const stream = mediaStreamRef.current ?? createCanvasVideoStream(canvasRef.current, 30);
    if (!stream || typeof MediaRecorder === 'undefined') {
      showToast('此裝置不支援虛擬視訊錄製匯出');
      return;
    }
    const chunks: BlobPart[] = [];
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';
    const recorder = new MediaRecorder(stream, { mimeType });
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `KMB-VirtualCam-${formattedPlate}-${settings.aspectRatio.replace(':', 'x')}.webm`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('已匯出虛擬視訊流畫面 (.webm)');
    };
    recorderRef.current = recorder;
    recorder.start();
    setRecording(true);
    showToast('開始錄製虛擬視訊測試片段 (3 秒自動完成)…');
    window.setTimeout(() => {
      if (recorder.state === 'recording') {
        recorder.stop();
        setRecording(false);
      }
    }, 3000);
  };

  const applyExportPreset = (w: number, h: number) => {
    setSettings((s) => ({ ...s, exportWidth: w, exportHeight: h }));
  };

  const scrollToGuide = () => {
    document.getElementById('guide-and-download')?.scrollIntoView({ behavior: 'smooth' });
  };

  const toggleTheme = () => {
    setSettings((s) => ({
      ...s,
      theme: currentTheme === 'dark' ? 'light' : 'dark',
    }));
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">QR</div>
          <div>
            <h1>KMB QR Virtual Camera</h1>
            <p>跨平台動態 QR Code 生成與虛擬影像測試工具（Web PWA / Android / iOS）</p>
          </div>
        </div>
        <div className="topbar-actions">
          <button type="button" className="pill-btn" onClick={scrollToGuide}>
            <BookOpen size={15} />
            <span>安裝與教學</span>
          </button>
          <button
            type="button"
            className="pill-btn"
            onClick={toggleTheme}
            title="切換深色 / 淺色模式"
          >
            {currentTheme === 'dark' ? <SunMedium size={15} /> : <Moon size={15} />}
            <span>{currentTheme === 'dark' ? '淺色模式' : '深色模式'}</span>
          </button>
          <button
            type="button"
            className={`pill-btn ${settings.autoMaxBrightness ? 'active' : ''}`}
            onClick={() =>
              setSettings((s) => ({ ...s, autoMaxBrightness: !s.autoMaxBrightness }))
            }
          >
            <Sun size={15} />
            <span>{settings.autoMaxBrightness ? '最高亮度 ON' : '自動亮度'}</span>
          </button>
          <button
            type="button"
            className={`pill-btn ${settings.showFloatingWidget ? 'active' : ''}`}
            onClick={() =>
              setSettings((s) => ({ ...s, showFloatingWidget: !s.showFloatingWidget }))
            }
          >
            <Layers size={15} />
            <span>懸浮快切</span>
          </button>
          <button
            type="button"
            className="primary-btn"
            disabled={!targetUrl}
            onClick={() => {
              commitToHistory(formattedPlate);
              setFullscreenOpen(true);
            }}
          >
            <Maximize2 size={15} />
            <span>全螢幕模擬</span>
          </button>
        </div>
      </header>

      <main className="workspace-grid">
        {/* Left column: Input + QR Preview */}
        <section className="card qr-panel">
          <div className="input-section">
            <label htmlFor="plate-input" className="field-label">
              車牌號碼（自動轉大寫並過濾空白）
            </label>
            <div className="plate-input-group">
              <input
                id="plate-input"
                type="text"
                className="plate-input"
                value={plate}
                onChange={(e) => handlePlateInput(e.target.value)}
                onBlur={() => commitToHistory(formattedPlate)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitToHistory(formattedPlate);
                }}
                placeholder="例如 AB1234"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={16}
              />
              <button
                type="button"
                className="icon-btn"
                onClick={handlePastePlate}
                title="一鍵貼上"
              >
                <ClipboardPaste size={18} />
                <span>貼上</span>
              </button>
              <button
                type="button"
                className={`icon-btn ${isFavorited ? 'fav-active' : ''}`}
                onClick={handleToggleFavorite}
                title="加入 / 移除常用收藏"
              >
                <Star size={18} fill={isFavorited ? 'currentColor' : 'none'} />
                <span>{isFavorited ? '已收藏' : '收藏'}</span>
              </button>
            </div>

            <div className="url-preview">
              <code className="url-code">{targetUrl || '請輸入車牌號碼以生成動態網址'}</code>
              <button
                type="button"
                className="copy-mini-btn"
                disabled={!targetUrl}
                onClick={handleCopyUrl}
                title="複製網址"
              >
                {copiedUrl ? <Check size={14} /> : <Copy size={14} />}
              </button>
            </div>
          </div>

          <div className="toolbar-row">
            <div className="segmented">
              {(['16:9', '4:3', '1:1'] as AspectRatioMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={settings.aspectRatio === mode ? 'active' : ''}
                  onClick={() => setSettings((s) => ({ ...s, aspectRatio: mode }))}
                >
                  <Monitor size={13} /> {mode}
                </button>
              ))}
            </div>
            <div className="segmented">
              <button
                type="button"
                className={settings.surround === 'white' ? 'active' : ''}
                onClick={() => setSettings((s) => ({ ...s, surround: 'white' }))}
              >
                純白邊框
              </button>
              <button
                type="button"
                className={settings.surround === 'dark' ? 'active' : ''}
                onClick={() => setSettings((s) => ({ ...s, surround: 'dark' }))}
              >
                暗色遮罩
              </button>
            </div>
          </div>

          <div className="canvas-stage">
            <canvas ref={canvasRef} className="qr-canvas" />
          </div>

          <div className="qr-meta-bar">
            <span>容錯等級：<strong>Level H (30%)</strong></span>
            <span>靜默區白邊：<strong>15% Quiet Zone</strong></span>
            <span>
              矩陣：<strong>{matrixInfo ? `${matrixInfo.moduleCount}×${matrixInfo.moduleCount} (v${matrixInfo.version})` : '—'}</strong>
            </span>
          </div>
        </section>

        {/* Right column: Export, Virtual Stream, Favorites/History/Platform Docs */}
        <section className="side-column">
          <div className="card export-panel">
            <h2 className="section-title">
              <Camera size={17} /> 自定義尺寸匯出 &amp; 虛擬視訊流
            </h2>

            <div className="preset-row">
              <button type="button" onClick={() => applyExportPreset(1920, 1080)}>
                1080p (16:9)
              </button>
              <button type="button" onClick={() => applyExportPreset(1280, 720)}>
                720p (16:9)
              </button>
              <button type="button" onClick={() => applyExportPreset(1440, 1080)}>
                4:3 HD
              </button>
              <button type="button" onClick={() => applyExportPreset(1024, 1024)}>
                1024² (1:1)
              </button>
            </div>

            <div className="dim-inputs">
              <label>
                寬度 (px)
                <input
                  type="number"
                  min={256}
                  max={4096}
                  step={16}
                  value={settings.exportWidth}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      exportWidth: Math.max(256, Math.min(4096, Number(e.target.value) || 1280)),
                    }))
                  }
                />
              </label>
              <label>
                高度 (px)
                <input
                  type="number"
                  min={256}
                  max={4096}
                  step={16}
                  value={settings.exportHeight}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      exportHeight: Math.max(256, Math.min(4096, Number(e.target.value) || 720)),
                    }))
                  }
                />
              </label>
            </div>

            <div className="action-grid">
              <button
                type="button"
                className="primary-btn"
                disabled={!targetUrl}
                onClick={handleExportPng}
              >
                <Download size={16} /> 匯出 PNG
              </button>
              <button
                type="button"
                className={`secondary-btn ${streamActive ? 'live' : ''}`}
                disabled={!targetUrl}
                onClick={handleToggleVirtualStream}
              >
                <Radio size={16} /> {streamActive ? '停止虛擬流' : '啟動虛擬視訊流'}
              </button>
              <button
                type="button"
                className="secondary-btn"
                disabled={!targetUrl}
                onClick={handleRecordVideoSample}
              >
                <Video size={16} /> {recording ? '錄製中…' : '匯出 3s WebM'}
              </button>
            </div>

            {streamActive && (
              <div className="stream-preview-box">
                <div className="stream-badge">LIVE · MediaStream 30 FPS</div>
                <video ref={videoPreviewRef} muted playsInline autoPlay />
              </div>
            )}
          </div>

          <div className="card lists-panel">
            <div className="tab-header">
              <button
                type="button"
                className={activeTab === 'favorites' ? 'active' : ''}
                onClick={() => setActiveTab('favorites')}
              >
                <Star size={14} /> 常用收藏 ({favorites.length})
              </button>
              <button
                type="button"
                className={activeTab === 'history' ? 'active' : ''}
                onClick={() => setActiveTab('history')}
              >
                <History size={14} /> 歷史紀錄 ({history.length})
              </button>
              <button
                type="button"
                className={activeTab === 'platforms' ? 'active' : ''}
                onClick={() => setActiveTab('platforms')}
              >
                <Smartphone size={14} /> 虛擬鏡頭模組
              </button>
            </div>

            {activeTab === 'favorites' && (
              <div className="plate-list">
                {favorites.length === 0 ? (
                  <p className="empty-hint">尚未收藏任何車牌，點擊上方「收藏」即可保存。</p>
                ) : (
                  favorites.map((item) => (
                    <div
                      key={item.plate}
                      className={`plate-row ${item.plate === formattedPlate ? 'selected' : ''}`}
                    >
                      <button
                        type="button"
                        className="plate-row-main"
                        onClick={() => handleSelectPlate(item.plate)}
                      >
                        <strong>{item.plate}</strong>
                        <span>{item.label ?? '常用車牌'}</span>
                      </button>
                      <button
                        type="button"
                        className="row-delete-btn"
                        onClick={() => handleRemoveFavorite(item.plate)}
                        title="移除收藏"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            {activeTab === 'history' && (
              <div className="plate-list">
                {history.length > 0 && (
                  <div className="list-toolbar">
                    <button type="button" className="text-danger-btn" onClick={handleClearHistory}>
                      清除全部紀錄
                    </button>
                  </div>
                )}
                {history.length === 0 ? (
                  <p className="empty-hint">尚無生成紀錄。</p>
                ) : (
                  history.map((item) => (
                    <div
                      key={item.plate}
                      className={`plate-row ${item.plate === formattedPlate ? 'selected' : ''}`}
                    >
                      <button
                        type="button"
                        className="plate-row-main"
                        onClick={() => handleSelectPlate(item.plate)}
                      >
                        <strong>{item.plate}</strong>
                        <span>{new Date(item.updatedAt).toLocaleTimeString()}</span>
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            {activeTab === 'platforms' && (
              <div className="platform-docs">
                <div className="platform-item">
                  <h3>Android 虛擬鏡頭模組 (<code>/android-virtual-cam</code>)</h3>
                  <p>
                    整合 <code>MediaProjection</code> + <code>VirtualDisplay</code> +{' '}
                    <code>ImageReader</code>，透過 <code>adb forward</code> 串流至 Linux{' '}
                    <code>v4l2loopback</code>、Android Emulator 虛擬攝影機或 OBS Virtual Camera。
                  </p>
                </div>
                <div className="platform-item">
                  <h3>iOS / macOS 虛擬鏡頭模組 (<code>/ios-virtual-cam</code>)</h3>
                  <p>
                    採用蘋果官方 <code>CoreMediaIO</code> Camera Extension 與{' '}
                    <code>AVFoundation</code> 測試影像產生器，內附 SwiftUI 懸浮控制面板（In-App
                    Floating Widget）供即時切換車牌參數。
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Guide & Download Section */}
      <GuideAndDownloadSection onInstalledPwa={showToast} />

      <FullscreenModal
        open={fullscreenOpen}
        plate={formattedPlate}
        url={targetUrl}
        aspectRatio={settings.aspectRatio}
        surround={settings.surround}
        favorites={favorites}
        onSelectPlate={handleSelectPlate}
        onChangeAspectRatio={(mode) => setSettings((s) => ({ ...s, aspectRatio: mode }))}
        onClose={() => setFullscreenOpen(false)}
      />

      <FloatingQuickSwitcher
        visible={settings.showFloatingWidget}
        currentPlate={formattedPlate}
        favorites={favorites}
        onSelectPlate={handleSelectPlate}
        onOpenFullscreen={() => setFullscreenOpen(true)}
        onClose={() => setSettings((s) => ({ ...s, showFloatingWidget: false }))}
      />

      {statusMessage && <div className="toast">{statusMessage}</div>}
    </div>
  );
}

export default App;
