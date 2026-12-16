import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ClipboardPaste,
  Maximize2,
  Moon,
  Star,
  SunMedium,
  Trash2,
} from 'lucide-react';
import { buildKmbUrl, formatPlate, isValidPlate } from './core/plate';
import {
  getAspectDimensions,
  renderHighContrastQr,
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
import { GuideAndDownloadSection } from './components/GuideAndDownloadSection';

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
    aspectRatio: '1:1',
    surround: 'white',
    theme: detectPreferredTheme(),
  }));
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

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

  useEffect(() => {
    let active = true;
    Promise.all([loadFavorites(), loadHistory(), loadSettings()]).then(([favs, hist, cfg]) => {
      if (!active) return;
      setFavorites(favs);
      setHistory(hist);
      setSettings({
        ...cfg,
        aspectRatio: '1:1',
        surround: 'white',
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

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', currentTheme);
  }, [currentTheme]);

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

  useEffect(() => {
    if (!canvasRef.current) return;
    const { width, height } = getAspectDimensions('1:1', 720);
    renderHighContrastQr(canvasRef.current, {
      text: targetUrl,
      width,
      height,
      surround: 'white',
    });
  }, [targetUrl]);

  const commitToHistory = useCallback((nextPlate: string) => {
    const clean = formatPlate(nextPlate);
    if (!isValidPlate(clean)) return;
    setHistory((prev) => {
      const filtered = prev.filter((item) => item.plate !== clean);
      const updated = [{ plate: clean, updatedAt: Date.now() }, ...filtered].slice(0, 12);
      saveHistory(updated);
      return updated;
    });
  }, []);

  const handlePlateInput = (raw: string) => {
    setPlate(formatPlate(raw));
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
        showToast('剪貼簿無車牌文字');
        return;
      }
      setPlate(clean);
      commitToHistory(clean);
      showToast(`已貼上車牌：${clean}`);
    } catch {
      showToast('請長按輸入框手動貼上');
    }
  };

  const handleToggleFavorite = () => {
    if (!plateValid) {
      showToast('請先輸入正確車牌號碼');
      return;
    }
    setFavorites((prev) => {
      const exists = prev.some((f) => f.plate === formattedPlate);
      const updated = exists
        ? prev.filter((f) => f.plate !== formattedPlate)
        : [{ plate: formattedPlate, updatedAt: Date.now() }, ...prev];
      saveFavorites(updated);
      showToast(exists ? `已取消記低 ${formattedPlate}` : `已記低車牌 ${formattedPlate}`);
      return updated;
    });
  };

  const handleRemoveFavorite = (target: string) => {
    setFavorites((prev) => {
      const updated = prev.filter((f) => f.plate !== target);
      saveFavorites(updated);
      showToast(`已刪除 ${target}`);
      return updated;
    });
  };

  const toggleTheme = () => {
    setSettings((s) => ({
      ...s,
      theme: currentTheme === 'dark' ? 'light' : 'dark',
    }));
  };

  return (
    <div className="captain-shell">
      <header className="captain-topbar">
        <div className="brand">
          <div className="brand-mark">QR</div>
          <div>
            <h1>九巴車牌 QR Code</h1>
            <p>打車牌即出碼，一撳放大掃描</p>
          </div>
        </div>
        <button
          type="button"
          className="theme-btn"
          onClick={toggleTheme}
          title="切換深淺色畫面"
        >
          {currentTheme === 'dark' ? <SunMedium size={20} /> : <Moon size={20} />}
          <span>{currentTheme === 'dark' ? '轉淺色' : '轉深色'}</span>
        </button>
      </header>

      <main className="captain-main">
        {/* 1. 大車牌輸入框 */}
        <section className="main-card" aria-label="輸入車牌與 QR Code">
          <label htmlFor="plate-input" className="big-label">
            1. 打入車牌號碼（細階自動變大階）
          </label>

          <input
            id="plate-input"
            type="text"
            className="big-plate-input"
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

          <div className="big-btn-row">
            <button
              type="button"
              className={`big-secondary-btn ${isFavorited ? 'fav-active' : ''}`}
              onClick={handleToggleFavorite}
            >
              <Star size={20} fill={isFavorited ? 'currentColor' : 'none'} />
              <span>{isFavorited ? '⭐ 已記低車牌' : '⭐ 記低車牌'}</span>
            </button>
            <button
              type="button"
              className="big-secondary-btn"
              onClick={handlePastePlate}
            >
              <ClipboardPaste size={20} />
              <span>貼上車牌</span>
            </button>
          </div>

          {/* 2. 大 QR Code 顯示區 */}
          <div className="qr-display-box">
            <canvas ref={canvasRef} className="big-qr-canvas" />
            {formattedPlate ? (
              <div className="plate-caption-badge">{formattedPlate}</div>
            ) : (
              <p className="empty-plate-note">請先喺上面輸入車牌號碼</p>
            )}
          </div>

          {/* 3. 一鍵放大螢幕主按鈕 */}
          <button
            type="button"
            className="big-primary-btn"
            disabled={!targetUrl}
            onClick={() => {
              commitToHistory(formattedPlate);
              setFullscreenOpen(true);
            }}
          >
            <Maximize2 size={22} />
            <span>放大螢幕（自動校到最光）</span>
          </button>
        </section>

        {/* 常用已記低車牌（一撳即轉） */}
        {favorites.length > 0 && (
          <section className="main-card saved-card" aria-label="已記低常用車牌">
            <h2 className="saved-title">⭐ 已記低嘅常用車牌（一撳即轉）</h2>
            <div className="saved-plate-grid">
              {favorites.map((item) => (
                <div
                  key={item.plate}
                  className={`saved-plate-chip ${item.plate === formattedPlate ? 'active' : ''}`}
                >
                  <button
                    type="button"
                    className="saved-plate-select"
                    onClick={() => handleSelectPlate(item.plate)}
                  >
                    {item.plate}
                  </button>
                  <button
                    type="button"
                    className="saved-plate-del"
                    onClick={() => handleRemoveFavorite(item.plate)}
                    aria-label={`刪除 ${item.plate}`}
                    title="刪除"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 最近用過嘅車牌（簡潔顯示） */}
        {history.length > 0 && (
          <section className="main-card recent-card" aria-label="最近用過車牌">
            <h2 className="saved-title">🕒 最近用過嘅車牌</h2>
            <div className="recent-chip-row">
              {history.slice(0, 6).map((item) => (
                <button
                  key={item.plate}
                  type="button"
                  className={`recent-chip ${item.plate === formattedPlate ? 'active' : ''}`}
                  onClick={() => handleSelectPlate(item.plate)}
                >
                  {item.plate}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* 收起式大字體教學按鈕 */}
        <GuideAndDownloadSection />
      </main>

      <FullscreenModal
        open={fullscreenOpen}
        plate={formattedPlate}
        url={targetUrl}
        aspectRatio="1:1"
        surround="white"
        favorites={favorites}
        onSelectPlate={handleSelectPlate}
        onClose={() => setFullscreenOpen(false)}
      />

      {statusMessage && <div className="toast">{statusMessage}</div>}
    </div>
  );
}

export default App;
