import React, { useMemo, useState } from 'react';
import { CURATED_CLUES, CuratedClueCard, pickRandomCuratedDeck } from '../shared/curatedClues';
import { chebyshevDistance, getSwatchByCoord, scorePin } from '../shared/palette';
import { studioAudio } from '../shared/audio';
import { GalleryEntry, PinPlacement } from '../shared/types';
import { SwatchBoard } from './SwatchBoard';
import { PrecisionPicker } from './PrecisionPicker';
import { PaletteGallery } from './PaletteGallery';

interface SoloGameProps {
  colorAssist: boolean;
  onExitHome: () => void;
}

const SOLO_ROUNDS = 5;

export const SoloGame: React.FC<SoloGameProps> = ({ colorAssist, onExitHome }) => {
  const [seenIds, setSeenIds] = useState<Set<string>>(() => new Set());
  const [deck, setDeck] = useState<CuratedClueCard[]>(() => {
    // Always start first playthrough with iconic "Matcha" or random fresh deck
    const matcha = CURATED_CLUES[0];
    const rest = pickRandomCuratedDeck(SOLO_ROUNDS - 1, new Set([matcha.id]));
    return [matcha, ...rest];
  });
  const [roundIdx, setRoundIdx] = useState(0);
  const [step, setStep] = useState<'GUESS_1' | 'GUESS_2' | 'REVEAL' | 'GAME_OVER'>('GUESS_1');
  const [selectedCoord, setSelectedCoord] = useState<string | null>('E10');
  const [pin1, setPin1] = useState<string | null>(null);
  const [pin2, setPin2] = useState<string | null>(null);
  const [totalScore, setTotalScore] = useState(0);
  const [gallery, setGallery] = useState<GalleryEntry[]>([]);

  const card = deck[roundIdx];

  const handleSelectCoord = (coord: string) => {
    studioAudio.playTap();
    setSelectedCoord(coord);
  };

  const handleLockPin = (coord: string) => {
    if (step === 'GUESS_1') {
      studioAudio.playLock();
      setPin1(coord);
      setStep('GUESS_2');
      // Keep selection nearby so user can refine easily
      return;
    }
    if (step === 'GUESS_2') {
      if (coord === pin1) return;
      studioAudio.playRevealFrame();
      setPin2(coord);
      const p1Pts = scorePin(pin1, card.coord);
      const p2Pts = scorePin(coord, card.coord);
      const roundTotal = p1Pts + p2Pts;
      setTotalScore((s) => s + roundTotal);
      setTimeout(() => studioAudio.playScorePoints(Math.max(p1Pts, p2Pts)), 220);

      const sw = getSwatchByCoord(card.coord);
      setGallery((prev) => [
        ...prev,
        {
          roundNumber: roundIdx + 1,
          giverName: 'Studio Curator',
          targetCoord: card.coord,
          targetHex: sw?.hex || '#9AD16B',
          clue1: card.clue1,
          clue2: card.clue2,
          promptTag: card.category,
          studioNote: card.studioNote,
          bestGuesser: 'You',
          bestPoints: roundTotal,
        },
      ]);
      setStep('REVEAL');
    }
  };

  const handleNext = () => {
    studioAudio.playCardFlip();
    if (roundIdx + 1 >= deck.length) {
      studioAudio.playVictory();
      setStep('GAME_OVER');
    } else {
      setRoundIdx((i) => i + 1);
      setPin1(null);
      setPin2(null);
      setSelectedCoord('F10');
      setStep('GUESS_1');
    }
  };

  const handlePlayAgain = () => {
    studioAudio.playCardFlip();
    const nextSeen = new Set(seenIds);
    deck.forEach((d) => nextSeen.add(d.id));
    if (nextSeen.size >= CURATED_CLUES.length - SOLO_ROUNDS) {
      nextSeen.clear();
    }
    setSeenIds(nextSeen);
    setDeck(pickRandomCuratedDeck(SOLO_ROUNDS, nextSeen));
    setRoundIdx(0);
    setPin1(null);
    setPin2(null);
    setSelectedCoord('F10');
    setTotalScore(0);
    setGallery([]);
    setStep('GUESS_1');
  };

  const revealedPin1s: PinPlacement[] = useMemo(() => {
    if (!pin1 || step === 'GUESS_1') return [];
    return [
      {
        playerId: 'solo',
        playerName: 'You',
        shape: 'circle',
        accent: '#1F2421',
        coord: pin1,
        pinNumber: 1,
      },
    ];
  }, [pin1, step]);

  const revealedPin2s: PinPlacement[] = useMemo(() => {
    if (!pin2 || step !== 'REVEAL') return [];
    return [
      {
        playerId: 'solo',
        playerName: 'You',
        shape: 'star',
        accent: '#C84B31',
        coord: pin2,
        pinNumber: 2,
      },
    ];
  }, [pin2, step]);

  if (step === 'GAME_OVER') {
    const rank =
      totalScore >= 21
        ? 'Master Colorist'
        : totalScore >= 16
        ? 'Gallery Curator'
        : totalScore >= 10
        ? 'Studio Painter'
        : 'Color Explorer';

    return (
      <div className="end-screen">
        <div className="end-hero-card">
          <div className="kicker">Solo Studio Challenge Complete</div>
          <h2 className="end-title">{rank}</h2>
          <div className="big-score-pill">
            <span>{totalScore}</span>
            <small>/ {SOLO_ROUNDS * 5} pts</small>
          </div>
          <p className="end-sub">
            Every swatch tells a story—play another fresh 5-swatch studio set or host a live room with friends!
          </p>
          <div className="end-actions">
            <button type="button" data-testid="play-again-btn" className="btn btn--primary" onClick={handlePlayAgain}>
              Play Fresh 5-Card Set
            </button>
            <button type="button" className="btn btn--secondary" onClick={onExitHome}>
              Back to Home
            </button>
          </div>
        </div>

        <PaletteGallery entries={gallery} />
      </div>
    );
  }

  const p1Pts = step === 'REVEAL' ? scorePin(pin1, card.coord) : 0;
  const p2Pts = step === 'REVEAL' ? scorePin(pin2, card.coord) : 0;
  const targetSwatch = getSwatchByCoord(card.coord);
  const improved =
    step === 'REVEAL' && pin1 && pin2
      ? chebyshevDistance(pin1, card.coord) - chebyshevDistance(pin2, card.coord)
      : 0;

  return (
    <div className="play-layout">
      {/* Left/Center: Hero Swatch Board */}
      <div className="play-board-col">
        <div className="clue-strip">
          <div className="clue-strip-meta">
            <span className="round-pill">
              Round {roundIdx + 1} / {SOLO_ROUNDS}
            </span>
            <span className="score-badge">Score: {totalScore} pts</span>
          </div>

          <div className="clue-display-row">
            <div className="clue-box">
              <span className="clue-label">Clue 1 (1 word)</span>
              <span className="clue-word">“{card.clue1}”</span>
            </div>
            {step === 'GUESS_2' || step === 'REVEAL' ? (
              <div className="clue-box clue-box--second">
                <span className="clue-label">Clue 2 (Refinement)</span>
                <span className="clue-word">“{card.clue2}”</span>
              </div>
            ) : (
              <div className="clue-box clue-box--locked">
                <span className="clue-label">Clue 2</span>
                <span className="clue-hint">Reveals after Pin 1</span>
              </div>
            )}
          </div>
        </div>

        <SwatchBoard
          selectedCoord={step === 'REVEAL' ? null : selectedCoord}
          onSelectCoord={handleSelectCoord}
          interactive={step === 'GUESS_1' || step === 'GUESS_2'}
          highlightTargetCoord={step === 'REVEAL' ? card.coord : null}
          showScoringFrame={step === 'REVEAL'}
          myPin1Coord={pin1}
          myPin2Coord={pin2}
          pin1s={revealedPin1s}
          pin2s={revealedPin2s}
          colorAssist={colorAssist}
        />
      </div>

      {/* Right Rail: Precision Picker OR Staged Reveal Card */}
      <aside className="play-side-col">
        {step === 'GUESS_1' || step === 'GUESS_2' ? (
          <>
            <div className="phase-instruction-card">
              <div className="kicker">
                {step === 'GUESS_1' ? 'Step 1 of 2 · First Instinct' : 'Step 2 of 2 · Refine Your Guess'}
              </div>
              <p>
                {step === 'GUESS_1'
                  ? `Tap anywhere on the spectrum for “${card.clue1}”, fine-tune in the 3×3 loupe, then lock Pin 1.`
                  : `With “${card.clue2}” added, place Pin 2 on a different swatch to dial it in!`}
              </p>
            </div>

            <PrecisionPicker
              selectedCoord={selectedCoord}
              pinNumber={step === 'GUESS_1' ? 1 : 2}
              forbiddenCoord={step === 'GUESS_2' ? pin1 : null}
              onSelectCoord={handleSelectCoord}
              onLockPin={handleLockPin}
              colorAssist={colorAssist}
            />
          </>
        ) : (
          <div className="reveal-card">
            <div className="kicker">3×3 Scoring Frame Reveal</div>
            <div className="reveal-swatch-banner">
              <div
                className="reveal-swatch-chip"
                style={{ backgroundColor: targetSwatch?.hex || '#9AD16B' }}
              />
              <div>
                <div className="reveal-coord">
                  Secret Swatch: <strong>{card.coord}</strong>
                </div>
                <div className="reveal-note">{card.studioNote}</div>
                {colorAssist && targetSwatch ? (
                  <div className="assist-pill">
                    {targetSwatch.hueFamily} · {targetSwatch.toneLabel}
                  </div>
                ) : null}
              </div>
            </div>

            <div className="reveal-breakdown">
              <div className="reveal-pin-row">
                <span>
                  Pin 1 (<strong>{pin1}</strong>)
                </span>
                <span className={`pts-tag pts-tag--${p1Pts}`}>+{p1Pts} pts</span>
              </div>
              <div className="reveal-pin-row">
                <span>
                  Pin 2 (<strong>{pin2}</strong>)
                </span>
                <span className={`pts-tag pts-tag--${p2Pts}`}>+{p2Pts} pts</span>
              </div>
              <div className="reveal-pin-row reveal-pin-row--total">
                <span>Round Total</span>
                <strong>+{p1Pts + p2Pts} pts</strong>
              </div>
            </div>

            {improved > 0 ? (
              <div className="pivot-callout">
                Sharp adjustment! Your Pin 2 moved <strong>{improved}</strong> cell{improved > 1 ? 's' : ''} closer.
              </div>
            ) : null}

            <button
              type="button"
              data-testid="next-round-btn"
              className="btn btn--primary btn--full"
              onClick={handleNext}
            >
              {roundIdx + 1 >= SOLO_ROUNDS ? 'See Final Palette Gallery' : 'Next Swatch →'}
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
