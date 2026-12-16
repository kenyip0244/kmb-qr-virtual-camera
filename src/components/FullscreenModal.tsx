import { useEffect, useRef, useState } from 'react';
import { Minimize2, Sun } from 'lucide-react';
import {
  getAspectDimensions,
  renderHighContrastQr,
  type AspectRatioMode,
  type SurroundMode,
} from '../core/qrRenderer';
import type { PlateRecord } from '../core/storage';

interface FullscreenModalProps {
  open: boolean;
  plate: string;
  url: string;
  aspectRatio: AspectRatioMode;
  surround: SurroundMode;
  favorites: PlateRecord[];
  onSelectPlate: (plate: string) => void;
  onClose: () => void;
}

export function FullscreenModal({
  open,
  plate,
  url,
  aspectRatio,
  surround,
  favorites,
  onSelectPlate,
  onClose,
}: FullscreenModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [showHud, setShowHud] = useState(true);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    const { width, height } = getAspectDimensions(aspectRatio, 1080);
    renderHighContrastQr(canvasRef.current, {
      text: url,
      width,
      height,
      surround,
    });
  }, [open, url, aspectRatio, surround]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className={`fullscreen-overlay ${surround === 'white' ? 'surround-white' : 'surround-dark'}`}
      onClick={() => setShowHud((v) => !v)}
      role="dialog"
      aria-modal="true"
      aria-label="放大螢幕掃描模式"
    >
      <div className="fullscreen-stage">
        <canvas ref={canvasRef} className="fullscreen-canvas" />
      </div>

      {showHud && (
        <div className="fullscreen-hud" onClick={(e) => e.stopPropagation()}>
          <div className="hud-top">
            <span className="hud-badge">
              <Sun size={18} /> 螢幕已校到最光（輕撳畫面可隱藏按鈕）
            </span>
            <button type="button" className="hud-close" onClick={onClose}>
              <Minimize2 size={18} /> 關閉放大
            </button>
          </div>

          <div className="hud-bottom">
            <div className="hud-plate-info">
              <strong>車牌：{plate || '未輸入'}</strong>
            </div>
            {favorites.length > 0 && (
              <div className="hud-quick-list">
                {favorites.slice(0, 6).map((item) => (
                  <button
                    key={item.plate}
                    type="button"
                    className={`hud-plate-btn ${item.plate === plate ? 'active' : ''}`}
                    onClick={() => onSelectPlate(item.plate)}
                  >
                    {item.plate}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
