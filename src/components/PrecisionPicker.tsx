import React from 'react';
import { COLS, ROWS, getSwatch, getSwatchByCoord, isLightHex } from '../shared/palette';

interface PrecisionPickerProps {
  selectedCoord: string | null;
  pinNumber: 1 | 2;
  instruction?: string;
  forbiddenCoord?: string | null;
  onSelectCoord: (coord: string) => void;
  onLockPin: (coord: string) => void;
  lockedCoord?: string | null;
  colorAssist?: boolean;
  disabled?: boolean;
}

export const PrecisionPicker: React.FC<PrecisionPickerProps> = ({
  selectedCoord,
  pinNumber,
  instruction,
  forbiddenCoord = null,
  onSelectCoord,
  onLockPin,
  lockedCoord = null,
  colorAssist = false,
  disabled = false,
}) => {
  const center = getSwatchByCoord(selectedCoord) || getSwatch(5, 9)!;
  const isForbidden = Boolean(selectedCoord && forbiddenCoord && selectedCoord === forbiddenCoord);
  const canLock = Boolean(selectedCoord) && !isForbidden && !lockedCoord && !disabled;

  const nudge = (dr: number, dc: number) => {
    const nr = Math.max(0, Math.min(ROWS - 1, center.row + dr));
    const nc = Math.max(0, Math.min(COLS - 1, center.col + dc));
    const next = getSwatch(nr, nc);
    if (next) onSelectCoord(next.coord);
  };

  // Build 3x3 neighborhood centered on current swatch
  const cells: Array<{ r: number; c: number }> = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      cells.push({ r: center.row + dr, c: center.col + dc });
    }
  }

  const defaultHint =
    pinNumber === 1
      ? 'Tap the board or a zoomed swatch below, then lock Pin 1.'
      : forbiddenCoord
      ? `Choose a different square from your Pin 1 (${forbiddenCoord}) to lock Pin 2.`
      : 'Choose a different square from your Pin 1 to lock Pin 2.';

  return (
    <div className="precision-card" data-testid="precision-picker">
      <div className="precision-header">
        <div className="precision-title-group">
          <div className="precision-kicker">
            3×3 Precision Loupe · Pin {pinNumber} of 2
          </div>
          <div className="precision-selected-meta">
            <span
              className="swatch-dot-chip"
              style={{ backgroundColor: center.hex }}
              aria-hidden="true"
            />
            <strong>{selectedCoord || 'Tap board'}</strong>
            {colorAssist && selectedCoord ? (
              <span className="assist-pill">
                {center.hueFamily} · {center.toneLabel}
              </span>
            ) : null}
          </div>
        </div>

        {/* Compact Nudge Pad for 1-cell fine control */}
        <div className="nudge-pad" role="group" aria-label="Fine nudge swatch selection">
          <button
            type="button"
            className="nudge-btn"
            aria-label="Nudge left"
            onClick={() => nudge(0, -1)}
            disabled={center.col === 0 || Boolean(lockedCoord)}
          >
            ←
          </button>
          <button
            type="button"
            className="nudge-btn"
            aria-label="Nudge up"
            onClick={() => nudge(-1, 0)}
            disabled={center.row === 0 || Boolean(lockedCoord)}
          >
            ↑
          </button>
          <button
            type="button"
            className="nudge-btn"
            aria-label="Nudge down"
            onClick={() => nudge(1, 0)}
            disabled={center.row === ROWS - 1 || Boolean(lockedCoord)}
          >
            ↓
          </button>
          <button
            type="button"
            className="nudge-btn"
            aria-label="Nudge right"
            onClick={() => nudge(0, 1)}
            disabled={center.col === COLS - 1 || Boolean(lockedCoord)}
          >
            →
          </button>
        </div>
      </div>

      <p className="precision-hint">{instruction || defaultHint}</p>

      {/* 3x3 Large >=46px Tappable Swatch Grid */}
      <div className="precision-grid" role="group" aria-label="Zoomed 3 by 3 swatch picker">
        {cells.map(({ r, c }, idx) => {
          const sw = getSwatch(r, c);
          if (!sw) {
            return <div key={idx} className="precision-cell precision-cell--edge" aria-hidden="true" />;
          }
          const isCurrent = selectedCoord === sw.coord;
          const isPin1Here = forbiddenCoord === sw.coord;
          const light = isLightHex(sw.hex);
          return (
            <button
              key={sw.coord}
              type="button"
              disabled={Boolean(lockedCoord)}
              onClick={() => onSelectCoord(sw.coord)}
              className={[
                'precision-cell',
                isCurrent ? 'precision-cell--active' : '',
                isPin1Here ? 'precision-cell--forbidden' : '',
                light ? 'precision-cell--light' : 'precision-cell--dark',
              ]
                .filter(Boolean)
                .join(' ')}
              style={{ backgroundColor: sw.hex }}
              aria-label={
                isPin1Here
                  ? `Swatch ${sw.coord} (your Pin 1 — pick a different square for Pin 2)`
                  : `Select swatch ${sw.coord}`
              }
            >
              <span className="precision-coord">{sw.coord}</span>
              {isPin1Here ? <span className="precision-pin1-tag">Your Pin 1</span> : null}
            </button>
          );
        })}
      </div>

      {/* Explicit Lock Button */}
      {lockedCoord ? (
        <div className="locked-banner" role="status">
          ✓ Pin {pinNumber} locked at <strong>{lockedCoord}</strong> — waiting for the table…
        </div>
      ) : (
        <>
          {isForbidden ? (
            <div className="picker-warning" role="alert">
              Your Pin 2 must be on a different square from your Pin 1 ({forbiddenCoord}). Tap any neighbor above!
            </div>
          ) : null}
          <button
            type="button"
            data-testid="lock-pin-btn"
            className="btn btn--primary btn--full"
            disabled={!canLock}
            onClick={() => selectedCoord && onLockPin(selectedCoord)}
          >
            {isForbidden
              ? `Pick a different tile from ${forbiddenCoord}`
              : selectedCoord
              ? `Lock Pin ${pinNumber} · ${selectedCoord}`
              : `Tap board to place Pin ${pinNumber}`}
          </button>
        </>
      )}
    </div>
  );
};
