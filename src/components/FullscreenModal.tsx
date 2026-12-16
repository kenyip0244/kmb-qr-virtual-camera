import { useEffect, useRef, useState } from 'react';
import { Minimize2, Sun, Monitor } from 'lucide-react';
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
  onChangeAspectRatio: (mode: AspectRatioMode) => void;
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
  onChangeAspectRatio,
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
      plateCaption: plate,
    });
  }, [open, url, aspectRatio, surround, plate]);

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
      aria-label="全螢幕 QR 模擬顯示模式"
    >
      <div className="fullscreen-stage">
        <canvas ref={canvasRef} className="fullscreen-canvas" />
      </div>

      {showHud && (
        <div className="fullscreen-hud" onClick={(e) => e.stopPropagation()}>
          <div className="hud-top">
            <span className="hud-badge">
              <Sun size={14} /> MAX 亮度 · ECC-H · 15% 靜默區
            </span>
            <div className="hud-actions">
              {(['16:9', '4:3', '1:1'] as AspectRatioMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={`hud-chip ${aspectRatio === mode ? 'active' : ''}`}
                  onClick={() => onChangeAspectRatio(mode)}
                >
                  <Monitor size={12} /> {mode}
                </button>
              ))}
              <button type="button" className="hud-close" onClick={onClose}>
                <Minimize2 size={16} /> 退出全螢幕
              </button>
            </div>
          </div>

          <div className="hud-bottom">
            <div className="hud-plate-info">
              <strong>{plate || '未輸入車牌'}</strong>
              <span>{url}</span>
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
