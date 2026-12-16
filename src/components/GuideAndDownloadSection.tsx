import { useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Download,
  ExternalLink,
  Globe,
  Layers,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  WifiOff,
} from 'lucide-react';

export const GITHUB_REPO_URL = 'https://github.com/kenyip0244/kmb-qr-virtual-camera';
export const GITHUB_LATEST_RELEASE_URL = `${GITHUB_REPO_URL}/releases/latest`;
export const GITHUB_ACTIONS_URL = `${GITHUB_REPO_URL}/actions`;

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface GuideAndDownloadSectionProps {
  onInstalledPwa?: (msg: string) => void;
}

export function GuideAndDownloadSection({ onInstalledPwa }: GuideAndDownloadSectionProps) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallPwaClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        onInstalledPwa?.('已開始安裝 PWA 網頁版應用程式');
        setDeferredPrompt(null);
      }
      return;
    }
    onInstalledPwa?.('請依照下方 iOS Safari 或 Android Chrome 步驟加至主畫面');
  };

  return (
    <section id="guide-and-download" className="guide-section" aria-label="關於與教學">
      <div className="guide-header">
        <div className="guide-badge">
          <BookOpen size={15} />
          <span>Guide &amp; Download · 關於、安裝教學與一鍵下載</span>
        </div>
        <h2>功能介紹、雙平台安裝與使用指南</h2>
        <p>
          支援免安裝 Web PWA 離線使用，亦可直接下載最新雲端自動編譯的 Android <code>.apk</code> 與無簽名 iOS{' '}
          <code>.ipa</code> 測試套件。
        </p>
      </div>

      {/* A. 功能介紹 */}
      <div className="guide-block">
        <h3 className="guide-subtitle">
          <Sparkles size={18} /> A. 功能介紹
        </h3>
        <div className="feature-grid">
          <article className="feature-card">
            <div className="feature-icon">
              <QrCode size={20} />
            </div>
            <h4>即時動態生成</h4>
            <p>
              輸入九巴車牌（自動轉大寫並過濾空白），即時生成對應{' '}
              <code>https://www.kmb.hk/?action=vc&amp;vid=&#123;車牌&#125;</code> 的高對比度 QR Code。
            </p>
          </article>

          <article className="feature-card">
            <div className="feature-icon">
              <Layers size={20} />
            </div>
            <h4>高辨識度渲染</h4>
            <p>
              採用 Level H 高容錯率，內建標準 <strong>15% 靜默區白邊（Quiet Zone）</strong> 與全螢幕高亮顯示模式，確保實體鏡頭或虛擬攝影機快速對焦掃描。
            </p>
          </article>

          <article className="feature-card">
            <div className="feature-icon">
              <WifiOff size={20} />
            </div>
            <h4>離線與收藏支援</h4>
            <p>
              支援常用車牌本機收藏、歷史紀錄快速切換及 PWA Service Worker 離線快取使用，無網路環境亦可正常生成。
            </p>
          </article>
        </div>
      </div>

      {/* B. 雙平台下載與安裝教學 */}
      <div className="guide-block">
        <h3 className="guide-subtitle">
          <Download size={18} /> B. 雙平台下載與安裝教學
        </h3>

        <div className="download-grid">
          {/* 1. Web PWA */}
          <article className="download-card">
            <div className="download-card-head">
              <span className="platform-pill web">
                <Globe size={15} /> Web PWA
              </span>
              <h4>🌐 網頁版（免安裝 / 加至主畫面）</h4>
            </div>

            <button type="button" className="download-btn web-btn" onClick={handleInstallPwaClick}>
              <Globe size={16} />
              <span>{deferredPrompt ? '一鍵安裝 PWA 應用程式' : 'PWA 加至主畫面教學'}</span>
            </button>

            <ul className="install-steps">
              <li>
                <strong>iOS (Safari)：</strong>點擊瀏覽器底部「分享」圖示 → 選擇「<strong>加入主畫面</strong>」即可當作獨立全螢幕 App 使用。
              </li>
              <li>
                <strong>Android (Chrome)：</strong>點擊右上角選單 <code>⋮</code> → 選擇「<strong>安裝應用程式</strong>」或「<strong>加到主畫面</strong>」。
              </li>
            </ul>
          </article>

          {/* 2. Android APK */}
          <article className="download-card">
            <div className="download-card-head">
              <span className="platform-pill android">
                <Smartphone size={15} /> Android
              </span>
              <h4>🤖 Android 應用程式（.apk）</h4>
            </div>

            <a
              href={GITHUB_LATEST_RELEASE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="download-btn android-btn"
            >
              <Download size={16} />
              <span>下載 Android APK</span>
              <ExternalLink size={14} />
            </a>

            <div className="sub-link-row">
              <a href={GITHUB_ACTIONS_URL} target="_blank" rel="noopener noreferrer">
                查看 GitHub Actions 最新編譯產物 →
              </a>
            </div>

            <ol className="install-steps numbered">
              <li>前往 Release 頁面下載最新 <code>.apk</code> 檔案（若由 Actions 下載請先解壓縮）。</li>
              <li>在手機檔案管理員點擊該 <code>.apk</code> 檔案開始安裝。</li>
              <li>如系統提示「<strong>允許安裝未知來源應用程式</strong>」，開啟授權後即可完成安裝。</li>
            </ol>
          </article>

          {/* 3. iOS IPA */}
          <article className="download-card">
            <div className="download-card-head">
              <span className="platform-pill ios">
                <ShieldCheck size={15} /> iOS Unsigned
              </span>
              <h4>🍎 iOS 應用程式（無簽名 .ipa）</h4>
            </div>

            <a
              href={GITHUB_LATEST_RELEASE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="download-btn ios-btn"
            >
              <Download size={16} />
              <span>下載 iOS IPA</span>
              <ExternalLink size={14} />
            </a>

            <div className="sub-link-row">
              <a href={GITHUB_ACTIONS_URL} target="_blank" rel="noopener noreferrer">
                查看 GitHub Actions 最新編譯產物 →
              </a>
            </div>

            <ul className="install-steps">
              <li>
                <strong>方法一（TrollStore 巨魔商店，推薦）：</strong>下載 <code>.ipa</code> 後，點擊「分享」選擇用 <strong>TrollStore</strong> 開啟即可永久安裝，無需每 7 日重簽。
              </li>
              <li>
                <strong>方法二（Sideloadly / AltStore 電腦簽名）：</strong>使用電腦連接 iPhone，透過 Sideloadly 匯入 <code>.ipa</code> 並輸入 Apple ID 簽名安裝（安裝後請至手機「<strong>設定 → 一般 → VPN與裝置管理</strong>」信任開發者憑證）。
              </li>
            </ul>
          </article>
        </div>
      </div>

      {/* C. 使用方法教學（3 步上手） */}
      <div className="guide-block">
        <h3 className="guide-subtitle">
          <CheckCircle2 size={18} /> C. 使用方法教學（3 步上手）
        </h3>
        <div className="steps-grid">
          <div className="step-card">
            <span className="step-number">1</span>
            <div>
              <h4>輸入車牌</h4>
              <p>
                在上方輸入框鍵入巴士車牌號碼（例如 <code>AB1234</code>，系統會自動將英文字母轉為大寫並過濾空白，亦支援一鍵貼上）。
              </p>
            </div>
          </div>

          <div className="step-card">
            <span className="step-number">2</span>
            <div>
              <h4>調整顯示模式</h4>
              <p>
                點擊「<strong>全螢幕模擬</strong>」放大 QR Code 並自動調高螢幕亮度，或切換 <strong>16:9 / 4:3</strong> 模擬預覽框；常用車牌可點擊「<strong>收藏</strong>」方便下次一鍵切換。
              </p>
            </div>
          </div>

          <div className="step-card">
            <span className="step-number">3</span>
            <div>
              <h4>掃描使用</h4>
              <p>
                將生成的 QR Code 畫面對準掃描鏡頭，或啟動「虛擬視訊流」輸出至虛擬影像測試源即可完成讀取。
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
