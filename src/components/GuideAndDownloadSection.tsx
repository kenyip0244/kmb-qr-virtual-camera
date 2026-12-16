import { useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, Download, ExternalLink } from 'lucide-react';

export const GITHUB_LATEST_RELEASE_URL =
  'https://github.com/kenyip0244/kmb-qr-virtual-camera/releases/latest';

export function GuideAndDownloadSection() {
  const [guideOpen, setGuideOpen] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  return (
    <section id="guide-and-download" className="captain-guide-wrap" aria-label="使用教學">
      <button
        type="button"
        className={`guide-toggle-btn ${guideOpen ? 'open' : ''}`}
        onClick={() => setGuideOpen((v) => !v)}
        aria-expanded={guideOpen}
      >
        <span className="guide-toggle-label">
          <BookOpen size={24} />
          <span>📖 唔識用？撳呢度睇教學</span>
        </span>
        {guideOpen ? <ChevronUp size={24} /> : <ChevronDown size={24} />}
      </button>

      {guideOpen && (
        <div className="captain-guide-panel">
          {/* 1. 點樣用？3 步就搞掂 */}
          <div className="captain-card">
            <h3>【點樣用？3 步就搞掂】</h3>
            <ol className="captain-list">
              <li>
                <strong>打車牌：</strong>喺上面個框打入你部車嘅車牌（例如 <code>AB1234</code>，細階會自動變大階）。
              </li>
              <li>
                <strong>出 QR Code：</strong>下面會即刻彈出一個專屬 QR Code。
              </li>
              <li>
                <strong>拎去掃：</strong>撳一下「<strong>放大螢幕</strong>」制（個芒會自動校到最光），直接對準部機掃描就得！
              </li>
            </ol>
            <p className="captain-tip">
              💡 小貼士：成日揸同一部車？撳個「<strong>⭐ 記低車牌</strong>」制，下次一撳就出，唔使次次重新打。
            </p>
          </div>

          {/* 2. 點樣擺落手機桌面 */}
          <div className="captain-card">
            <h3>【點樣擺落手機桌面？（唔使次次搵網址）】</h3>

            <div className="phone-guide-group">
              <h4>🍎 用 iPhone 嘅師兄：</h4>
              <ol className="captain-list">
                <li>用 Safari 打開呢個網頁。</li>
                <li>
                  撳螢幕最下面中間嗰個 <strong>「分享」制（正方形有個向上箭咀 ⬆️）</strong>。
                </li>
                <li>
                  向上拉，撳 <strong>「加入主畫面」</strong> → 右上角撳 <strong>「新增」</strong>，桌面就會多咗個 App 圖示！
                </li>
              </ol>
            </div>

            <div className="phone-guide-group">
              <h4>📱 用 Android 機（三星／小米等）嘅師兄：</h4>
              <ol className="captain-list">
                <li>用 Chrome 打開呢個網頁。</li>
                <li>
                  撳右上角 <strong>「三點」制（⋮）</strong>。
                </li>
                <li>
                  撳 <strong>「加到主畫面」</strong>（或者「安裝應用程式」），桌面就會多咗個圖示，下次一撳即開！
                </li>
              </ol>
            </div>
          </div>

          {/* 3. 進階下載（預設摺疊收起） */}
          <div className="advanced-wrap">
            <button
              type="button"
              className="advanced-toggle-btn"
              onClick={() => setAdvancedOpen((v) => !v)}
              aria-expanded={advancedOpen}
            >
              <span>進階：下載獨立安裝檔</span>
              {advancedOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </button>

            {advancedOpen && (
              <div className="advanced-box">
                <p>畀熟手機嘅師兄用：可以去下面網址下載最新版本獨立安裝檔。</p>
                <a
                  href={GITHUB_LATEST_RELEASE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="advanced-download-link"
                >
                  <Download size={18} />
                  <span>前往下載最新版本安裝檔</span>
                  <ExternalLink size={16} />
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
