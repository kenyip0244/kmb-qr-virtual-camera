import { useState } from 'react';
import { GripHorizontal, Maximize2, X } from 'lucide-react';
import { formatPlate } from '../core/plate';
import type { PlateRecord } from '../core/storage';

interface FloatingQuickSwitcherProps {
  visible: boolean;
  currentPlate: string;
  favorites: PlateRecord[];
  onSelectPlate: (plate: string) => void;
  onOpenFullscreen: () => void;
  onClose: () => void;
}

export function FloatingQuickSwitcher({
  visible,
  currentPlate,
  favorites,
  onSelectPlate,
  onOpenFullscreen,
  onClose,
}: FloatingQuickSwitcherProps) {
  const [quickInput, setQuickInput] = useState('');
  const [minimized, setMinimized] = useState(false);

  if (!visible) return null;

  const handleApply = () => {
    const formatted = formatPlate(quickInput);
    if (formatted) {
      onSelectPlate(formatted);
      setQuickInput('');
    }
  };

  return (
    <aside className={`floating-widget ${minimized ? 'minimized' : ''}`} aria-label="懸浮車牌快切面板">
      <div className="floating-header">
        <button
          type="button"
          className="floating-drag"
          onClick={() => setMinimized((v) => !v)}
          title="摺疊 / 展開懸浮面板"
        >
          <GripHorizontal size={16} />
          <span>懸浮快切 · {currentPlate || '—'}</span>
        </button>
        <div className="floating-controls">
          <button type="button" onClick={onOpenFullscreen} title="全螢幕掃描模式">
            <Maximize2 size={14} />
          </button>
          <button type="button" onClick={onClose} title="關閉懸浮面板">
            <X size={14} />
          </button>
        </div>
      </div>

      {!minimized && (
        <div className="floating-body">
          <div className="floating-input-row">
            <input
              type="text"
              value={quickInput}
              onChange={(e) => setQuickInput(formatPlate(e.target.value))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleApply();
              }}
              placeholder="輸入車牌 (如 AB1234)"
              maxLength={12}
            />
            <button type="button" onClick={handleApply}>
              套用
            </button>
          </div>
          <div className="floating-chips">
            {favorites.slice(0, 6).map((fav) => (
              <button
                key={fav.plate}
                type="button"
                className={fav.plate === currentPlate ? 'active' : ''}
                onClick={() => onSelectPlate(fav.plate)}
              >
                {fav.plate}
              </button>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
}
