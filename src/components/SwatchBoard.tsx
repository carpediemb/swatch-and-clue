import React, { useMemo } from 'react';
import {
  COLS,
  PALETTE,
  ROW_LABELS,
  ROWS,
  chebyshevDistance,
  getSwatchByCoord,
  isLightHex,
} from '../shared/palette';
import { PinPlacement } from '../shared/types';
import { PinIcon } from './PinIcon';

interface SwatchBoardProps {
  selectedCoord: string | null;
  onSelectCoord?: (coord: string) => void;
  interactive?: boolean;
  highlightTargetCoord?: string | null;
  showScoringFrame?: boolean;
  myPin1Coord?: string | null;
  myPin2Coord?: string | null;
  pin1s?: PinPlacement[];
  pin2s?: PinPlacement[];
  candidateCoords?: string[] | null;
  colorAssist?: boolean;
  compact?: boolean;
}

export const SwatchBoard: React.FC<SwatchBoardProps> = ({
  selectedCoord,
  onSelectCoord,
  interactive = true,
  highlightTargetCoord = null,
  showScoringFrame = false,
  myPin1Coord = null,
  myPin2Coord = null,
  pin1s = [],
  pin2s = [],
  candidateCoords = null,
  colorAssist = false,
  compact = false,
}) => {
  const targetSwatch = useMemo(() => getSwatchByCoord(highlightTargetCoord), [highlightTargetCoord]);

  // Group revealed pins by coordinate for clean overlap stacking
  const pinsByCoord = useMemo(() => {
    const map = new Map<string, PinPlacement[]>();
    const add = (p: PinPlacement) => {
      const list = map.get(p.coord) || [];
      list.push(p);
      map.set(p.coord, list);
    };
    pin1s.forEach(add);
    pin2s.forEach(add);
    return map;
  }, [pin1s, pin2s]);

  // Compute clipped 3x3 frame overlay bounds in grid percentages
  const frameBox = useMemo(() => {
    if (!showScoringFrame || !targetSwatch) return null;
    const minR = Math.max(0, targetSwatch.row - 1);
    const maxR = Math.min(ROWS - 1, targetSwatch.row + 1);
    const minC = Math.max(0, targetSwatch.col - 1);
    const maxC = Math.min(COLS - 1, targetSwatch.col + 1);

    const outerMinR = Math.max(0, targetSwatch.row - 2);
    const outerMaxR = Math.min(ROWS - 1, targetSwatch.row + 2);
    const outerMinC = Math.max(0, targetSwatch.col - 2);
    const outerMaxC = Math.min(COLS - 1, targetSwatch.col + 2);

    return {
      innerStyle: {
        left: `${(minC / COLS) * 100}%`,
        top: `${(minR / ROWS) * 100}%`,
        width: `${((maxC - minC + 1) / COLS) * 100}%`,
        height: `${((maxR - minR + 1) / ROWS) * 100}%`,
      },
      outerStyle: {
        left: `${(outerMinC / COLS) * 100}%`,
        top: `${(outerMinR / ROWS) * 100}%`,
        width: `${((outerMaxC - outerMinC + 1) / COLS) * 100}%`,
        height: `${((outerMaxR - outerMinR + 1) / ROWS) * 100}%`,
      },
    };
  }, [showScoringFrame, targetSwatch]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!interactive || !onSelectCoord) return;
    const cur = getSwatchByCoord(selectedCoord) || PALETTE[Math.floor(ROWS / 2) * COLS + Math.floor(COLS / 2)];
    let nr = cur.row;
    let nc = cur.col;
    if (e.key === 'ArrowUp') nr = Math.max(0, cur.row - 1);
    else if (e.key === 'ArrowDown') nr = Math.min(ROWS - 1, cur.row + 1);
    else if (e.key === 'ArrowLeft') nc = Math.max(0, cur.col - 1);
    else if (e.key === 'ArrowRight') nc = Math.min(COLS - 1, cur.col + 1);
    else return;
    e.preventDefault();
    onSelectCoord(`${ROW_LABELS[nr]}${String(nc + 1).padStart(2, '0')}`);
  };

  return (
    <div
      className={`board-shell ${compact ? 'board-shell--compact' : ''}`}
      data-testid="swatch-board"
      onKeyDown={handleKeyDown}
    >
      {/* Column coordinate axis */}
      <div className="board-col-headers" aria-hidden="true">
        <span className="board-corner" />
        {Array.from({ length: COLS }, (_, c) => (
          <span key={c} className="board-axis-label">
            {c + 1}
          </span>
        ))}
      </div>

      <div className="board-body">
        {/* Row coordinate axis */}
        <div className="board-row-headers" aria-hidden="true">
          {ROW_LABELS.map((r) => (
            <span key={r} className="board-axis-label">
              {r}
            </span>
          ))}
        </div>

        {/* 20 x 12 Swatch Field */}
        <div className="board-grid-wrap">
          <div className="board-grid" role="grid" aria-label="20 by 12 Studio Color Swatch Board">
            {PALETTE.map((swatch) => {
              const isSelected = selectedCoord === swatch.coord;
              const isTarget = highlightTargetCoord === swatch.coord;
              const isCandidate = candidateCoords ? candidateCoords.includes(swatch.coord) : false;
              const isMyPin1 = myPin1Coord === swatch.coord;
              const isMyPin2 = myPin2Coord === swatch.coord;
              const cellPins = pinsByCoord.get(swatch.coord) || [];
              const light = isLightHex(swatch.hex);

              let zoneClass = '';
              if (showScoringFrame && highlightTargetCoord) {
                const dist = chebyshevDistance(swatch.coord, highlightTargetCoord);
                if (dist === 0) zoneClass = 'swatch-cell--bullseye';
                else if (dist === 1) zoneClass = 'swatch-cell--inframe';
                else if (dist === 2) zoneClass = 'swatch-cell--outer';
              }

              const titleText = colorAssist
                ? `${swatch.coord} · ${swatch.hueFamily} (${swatch.toneLabel})`
                : swatch.coord;

              const topPin = cellPins[cellPins.length - 1];

              return (
                <button
                  key={swatch.coord}
                  type="button"
                  data-coord={swatch.coord}
                  aria-label={`Swatch ${titleText}`}
                  aria-pressed={isSelected}
                  title={titleText}
                  disabled={!interactive}
                  onClick={() => interactive && onSelectCoord?.(swatch.coord)}
                  className={[
                    'swatch-cell',
                    isSelected ? 'swatch-cell--selected' : '',
                    isTarget ? 'swatch-cell--target' : '',
                    isCandidate ? 'swatch-cell--candidate' : '',
                    light ? 'swatch-cell--light' : 'swatch-cell--dark',
                    zoneClass,
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  style={{ backgroundColor: swatch.hex }}
                >
                  {/* Candidate number dot when Cue Giver chooses from 4 */}
                  {isCandidate && !isTarget ? (
                    <span className="cell-candidate-dot" aria-hidden="true">
                      {(candidateCoords?.indexOf(swatch.coord) ?? 0) + 1}
                    </span>
                  ) : null}

                  {/* Private player pins before reveal */}
                  {!topPin && (isMyPin1 || isMyPin2) ? (
                    <span
                      className={`cell-self-pin ${isMyPin2 ? 'cell-self-pin--two' : 'cell-self-pin--one'}`}
                      aria-hidden="true"
                    >
                      {isMyPin2 ? '2' : '1'}
                    </span>
                  ) : null}

                  {/* Revealed player pins (stacked cleanly if multiple share a tile) */}
                  {topPin ? (
                    <span className="cell-pin-stack" aria-hidden="true">
                      <PinIcon
                        shape={topPin.shape}
                        color={topPin.accent}
                        size={17}
                        label={topPin.playerName}
                        outlineOnly={topPin.pinNumber === 1}
                      />
                      {cellPins.length > 1 ? (
                        <span className="cell-stack-count">+{cellPins.length - 1}</span>
                      ) : null}
                    </span>
                  ) : null}

                  {/* Bullseye star marker on exact target */}
                  {isTarget ? (
                    <span className="cell-target-ring" aria-hidden="true">
                      {showScoringFrame ? '★' : '◎'}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {/* Animated 3x3 Studio Brass Scoring Frame + 5x5 Outer Touching Ring */}
          {frameBox ? (
            <>
              <div className="scoring-outer-ring" style={frameBox.outerStyle} aria-hidden="true">
                <span className="frame-zone-tag frame-zone-tag--outer">1 pt</span>
              </div>
              <div className="scoring-brass-frame" style={frameBox.innerStyle} aria-hidden="true">
                <span className="frame-zone-tag frame-zone-tag--inner">3×3 · 2 pts</span>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
};
