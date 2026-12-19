import React, { useMemo, useState } from 'react';
import {
  ClueRuleMode,
  GalleryEntry,
  PIN_ACCENTS,
  PIN_SHAPES,
  PinPlacement,
  PinShape,
  RoundScoreBreakdown,
} from '../shared/types';
import {
  chebyshevDistance,
  computeNormalizedGiverScore,
  getSwatchByCoord,
  pickFourCandidates,
  scorePin,
} from '../shared/palette';
import { validateClue } from '../shared/clueValidator';
import { pickTwoPrompts } from '../shared/curatedClues';
import { studioAudio } from '../shared/audio';
import { SwatchBoard } from './SwatchBoard';
import { PrecisionPicker } from './PrecisionPicker';
import { PinIcon } from './PinIcon';
import { PaletteGallery } from './PaletteGallery';

interface PassAndPlayGameProps {
  colorAssist: boolean;
  onExitHome: () => void;
}

interface LocalPlayer {
  id: string;
  name: string;
  shape: PinShape;
  accent: string;
  score: number;
}

type LocalStep =
  | 'SETUP'
  | 'HANDOFF'
  | 'PICK_CLUE_1'
  | 'GUESS_1'
  | 'CLUE_2'
  | 'GUESS_2'
  | 'REVEAL'
  | 'GAME_OVER';

export const PassAndPlayGame: React.FC<PassAndPlayGameProps> = ({ colorAssist, onExitHome }) => {
  const [playerNames, setPlayerNames] = useState<string[]>(['Maya', 'Leo', 'Sam']);
  const [clueRules, setClueRules] = useState<ClueRuleMode>('standard');
  const [freshClues, setFreshClues] = useState<boolean>(true);

  const [players, setPlayers] = useState<LocalPlayer[]>([]);
  const [step, setStep] = useState<LocalStep>('SETUP');
  const [pendingNextStep, setPendingNextStep] = useState<LocalStep>('PICK_CLUE_1');
  const [handoffTargetName, setHandoffTargetName] = useState<string>('');
  const [handoffSubtitle, setHandoffSubtitle] = useState<string>('');

  const [roundNum, setRoundNum] = useState(1);
  const [totalRounds, setTotalRounds] = useState(3);
  const [giverIdx, setGiverIdx] = useState(0);
  const [activeGuesserPos, setActiveGuesserPos] = useState(0);

  const [candidates, setCandidates] = useState<string[]>([]);
  const [targetCoord, setTargetCoord] = useState<string | null>(null);
  const [promptOptions, setPromptOptions] = useState<string[] | null>(null);
  const [chosenPrompt, setChosenPrompt] = useState<string | null>(null);
  const [clue1, setClue1] = useState('');
  const [clue2, setClue2] = useState('');
  const [clueInput, setClueInput] = useState('');
  const [selectedCoord, setSelectedCoord] = useState<string | null>('F10');

  const [pin1Map, setPin1Map] = useState<Record<string, string>>({});
  const [pin2Map, setPin2Map] = useState<Record<string, string>>({});
  const [usedClues, setUsedClues] = useState<string[]>([]);
  const [usedTargets, setUsedTargets] = useState<string[]>([]);
  const [scores, setScores] = useState<RoundScoreBreakdown[]>([]);
  const [giverFraction, setGiverFraction] = useState<string>('');
  const [biggestMove, setBiggestMove] = useState<string | null>(null);
  const [gallery, setGallery] = useState<GalleryEntry[]>([]);

  const isDuo = players.length === 2;
  const duoScore = useMemo(() => players.reduce((acc, p) => acc + p.score, 0), [players]);

  const guessers = useMemo(() => players.filter((_, idx) => idx !== giverIdx), [players, giverIdx]);
  const activeGuesser = guessers[activeGuesserPos];
  const giver = players[giverIdx];

  const startLocalMatch = () => {
    const cleaned = playerNames.map((n, i) => n.trim() || `Player ${i + 1}`);
    const roster: LocalPlayer[] = cleaned.map((name, idx) => ({
      id: `lp_${idx}`,
      name,
      shape: PIN_SHAPES[idx % PIN_SHAPES.length],
      accent: PIN_ACCENTS[idx % PIN_ACCENTS.length],
      score: 0,
    }));
    const rounds = roster.length === 2 ? 4 : Math.max(roster.length, 4);
    setPlayers(roster);
    setTotalRounds(rounds);
    setGallery([]);
    setUsedClues([]);
    setUsedTargets([]);
    beginRound(roster, 1, 0, new Set());
  };

  const beginRound = (roster: LocalPlayer[], nextRoundNum: number, nextGiverIdx: number, avoid: Set<string>) => {
    const cands = pickFourCandidates(avoid, nextRoundNum);
    setRoundNum(nextRoundNum);
    setGiverIdx(nextGiverIdx);
    setCandidates(cands);
    setTargetCoord(cands[0]);
    setPromptOptions(freshClues && nextRoundNum % 2 === 0 ? pickTwoPrompts() : null);
    setChosenPrompt(null);
    setClue1('');
    setClue2('');
    setClueInput('');
    setPin1Map({});
    setPin2Map({});
    setScores([]);
    setBiggestMove(null);
    setSelectedCoord('F10');
    setHandoffTargetName(roster[nextGiverIdx].name);
    setHandoffSubtitle('You are the Cue Giver! Tap when nobody else is peeking.');
    setPendingNextStep('PICK_CLUE_1');
    setStep('HANDOFF');
  };

  const submitClue1 = () => {
    if (!targetCoord) return;
    const v = validateClue(clueInput, 1, clueRules, usedClues);
    if (!v.valid) return;
    studioAudio.playLock();
    setClue1(v.cleaned);
    setUsedClues((u) => [...u, v.cleaned]);
    setUsedTargets((t) => [...t, targetCoord]);
    setClueInput('');
    setActiveGuesserPos(0);
    setSelectedCoord('F10');
    const firstGuesser = players.filter((_, idx) => idx !== giverIdx)[0];
    setHandoffTargetName(firstGuesser.name);
    setHandoffSubtitle(`Place your private Pin 1 for “${v.cleaned}”.`);
    setPendingNextStep('GUESS_1');
    setStep('HANDOFF');
  };

  const lockLocalPin = (coord: string) => {
    if (!activeGuesser) return;
    studioAudio.playLock();

    if (step === 'GUESS_1') {
      const nextMap = { ...pin1Map, [activeGuesser.id]: coord };
      setPin1Map(nextMap);
      if (activeGuesserPos + 1 < guessers.length) {
        const nextPos = activeGuesserPos + 1;
        setActiveGuesserPos(nextPos);
        setSelectedCoord('F10');
        setHandoffTargetName(guessers[nextPos].name);
        setHandoffSubtitle(`Place your private Pin 1 for “${clue1}”.`);
        setPendingNextStep('GUESS_1');
        setStep('HANDOFF');
      } else {
        setClueInput('');
        setHandoffTargetName(giver.name);
        setHandoffSubtitle('All Pin 1s are in! Review the board and give Clue 2 (up to 2 words).');
        setPendingNextStep('CLUE_2');
        setStep('HANDOFF');
      }
      return;
    }

    if (step === 'GUESS_2') {
      if (pin1Map[activeGuesser.id] === coord) return;
      const nextMap = { ...pin2Map, [activeGuesser.id]: coord };
      setPin2Map(nextMap);
      if (activeGuesserPos + 1 < guessers.length) {
        const nextPos = activeGuesserPos + 1;
        setActiveGuesserPos(nextPos);
        setSelectedCoord('F10');
        setHandoffTargetName(guessers[nextPos].name);
        setHandoffSubtitle('Place your private Pin 2 on a different swatch.');
        setPendingNextStep('GUESS_2');
        setStep('HANDOFF');
      } else {
        finalizeLocalRound(pin1Map, nextMap);
      }
    }
  };

  const submitClue2 = (skip: boolean) => {
    let cleaned = '';
    if (!skip) {
      const v = validateClue(clueInput, 2, clueRules, usedClues);
      if (!v.valid) return;
      cleaned = v.cleaned;
      setUsedClues((u) => [...u, cleaned]);
    }
    studioAudio.playCardFlip();
    setClue2(cleaned);
    setActiveGuesserPos(0);
    setSelectedCoord('F10');
    setHandoffTargetName(guessers[0].name);
    setHandoffSubtitle(
      cleaned ? `Clue 2 is “${cleaned}” — place your private Pin 2!` : 'No extra clue — place your private Pin 2!'
    );
    setPendingNextStep('GUESS_2');
    setStep('HANDOFF');
  };

  const finalizeLocalRound = (p1s: Record<string, string>, p2s: Record<string, string>) => {
    if (!targetCoord) return;
    studioAudio.playRevealFrame();
    let inFramePins = 0;
    const breakdown: RoundScoreBreakdown[] = [];
    let bestMover: { name: string; delta: number } | null = null;
    let bestGuesserName: string | null = null;
    let bestGuesserPts = -1;

    const updatedPlayers = players.map((p) => ({ ...p }));

    for (const g of guessers) {
      const p1 = p1s[g.id];
      const p2 = p2s[g.id];
      const p1Pts = scorePin(p1, targetCoord);
      const p2Pts = scorePin(p2, targetCoord);
      if (p1 && chebyshevDistance(p1, targetCoord) <= 1) inFramePins++;
      if (p2 && chebyshevDistance(p2, targetCoord) <= 1) inFramePins++;

      const delta = p1Pts + p2Pts;
      const targetP = updatedPlayers.find((x) => x.id === g.id);
      if (targetP) targetP.score += delta;

      const improvedBy = p1 && p2 ? Math.max(0, chebyshevDistance(p1, targetCoord) - chebyshevDistance(p2, targetCoord)) : 0;
      if (improvedBy > 0 && (!bestMover || improvedBy > bestMover.delta)) {
        bestMover = { name: g.name, delta: improvedBy };
      }
      if (delta > bestGuesserPts) {
        bestGuesserPts = delta;
        bestGuesserName = g.name;
      }

      breakdown.push({
        playerId: g.id,
        playerName: g.name,
        shape: g.shape,
        accent: g.accent,
        isGiver: false,
        pin1Coord: p1,
        pin1Pts: p1Pts,
        pin2Coord: p2,
        pin2Pts: p2Pts,
        giverPts: 0,
        totalDelta: delta,
        improvedBy,
      });
    }

    const gPts = isDuo ? 0 : computeNormalizedGiverScore(inFramePins, guessers.length);
    const giverEntry = updatedPlayers[giverIdx];
    if (giverEntry) giverEntry.score += gPts;
    breakdown.unshift({
      playerId: giver.id,
      playerName: giver.name,
      shape: giver.shape,
      accent: giver.accent,
      isGiver: true,
      pin1Pts: 0,
      pin2Pts: 0,
      giverPts: gPts,
      totalDelta: gPts,
    });

    const sw = getSwatchByCoord(targetCoord);
    setPlayers(updatedPlayers);
    setScores(breakdown);
    setGiverFraction(`${inFramePins}/${2 * guessers.length} pins in 3×3 frame`);
    setBiggestMove(
      bestMover
        ? `Biggest pivot: ${bestMover.name} moved ${bestMover.delta} cell${bestMover.delta > 1 ? 's' : ''} closer on Pin 2!`
        : null
    );
    setGallery((prev) => [
      ...prev,
      {
        roundNumber: roundNum,
        giverName: giver.name,
        targetCoord,
        targetHex: sw?.hex || '#C84B31',
        clue1,
        clue2: clue2 || null,
        promptTag: chosenPrompt,
        bestGuesser: bestGuesserPts > 0 ? bestGuesserName : null,
        bestPoints: Math.max(0, bestGuesserPts),
      },
    ]);
    setStep('REVEAL');
  };

  const handleNextRound = () => {
    studioAudio.playCardFlip();
    if (roundNum >= totalRounds) {
      studioAudio.playVictory();
      setStep('GAME_OVER');
    } else {
      beginRound(players, roundNum + 1, (giverIdx + 1) % players.length, new Set(usedTargets));
    }
  };

  const toPins = (map: Record<string, string>, pinNum: 1 | 2): PinPlacement[] =>
    Object.entries(map).flatMap(([pid, coord]) => {
      const pl = players.find((p) => p.id === pid);
      if (!pl) return [];
      return [
        {
          playerId: pid,
          playerName: pl.name,
          shape: pl.shape,
          accent: pl.accent,
          coord,
          pinNumber: pinNum,
        },
      ];
    });

  if (step === 'SETUP') {
    return (
      <div className="setup-card">
        <div className="kicker">Pass &amp; Play · Single Device</div>
        <h2>Gather Around One Screen</h2>
        <p className="muted-copy">
          Privacy curtains protect the secret swatch and private guesses between turns. Untimed and cozy—2 players play{' '}
          <strong>Duo Gallery Co-op</strong> (chase 20 pts together); 3–4 players compete!
        </p>

        <div className="seat-list">
          {playerNames.map((name, idx) => (
            <div key={idx} className="seat-row">
              <PinIcon shape={PIN_SHAPES[idx]} color={PIN_ACCENTS[idx]} size={24} label={name || String(idx + 1)} />
              <input
                type="text"
                className="text-input"
                maxLength={16}
                value={name}
                aria-label={`Player ${idx + 1} name`}
                onChange={(e) => {
                  const copy = [...playerNames];
                  copy[idx] = e.target.value;
                  setPlayerNames(copy);
                }}
              />
              {playerNames.length > 2 ? (
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => setPlayerNames(playerNames.filter((_, i) => i !== idx))}
                >
                  Remove
                </button>
              ) : null}
            </div>
          ))}
        </div>

        {playerNames.length < 4 ? (
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() => setPlayerNames([...playerNames, `Player ${playerNames.length + 1}`])}
          >
            + Add Player (up to 4)
          </button>
        ) : null}

        <div className="settings-toggles">
          <label className="toggle-chip">
            <input
              type="checkbox"
              checked={clueRules === 'relaxed'}
              onChange={(e) => setClueRules(e.target.checked ? 'relaxed' : 'standard')}
            />
            Kids / Relaxed Clue Rules
          </label>
          <label className="toggle-chip">
            <input type="checkbox" checked={freshClues} onChange={(e) => setFreshClues(e.target.checked)} />
            Fresh Clues Optional Prompts
          </label>
        </div>

        <div className="action-row">
          <button type="button" className="btn btn--primary" onClick={startLocalMatch}>
            Start Pass &amp; Play
          </button>
          <button type="button" className="btn btn--ghost" onClick={onExitHome}>
            Back
          </button>
        </div>
      </div>
    );
  }

  if (step === 'HANDOFF') {
    return (
      <div className="handoff-curtain">
        <div className="handoff-card">
          <div className="kicker">Pass the Device</div>
          <h2>Hand to {handoffTargetName}</h2>
          <p>{handoffSubtitle}</p>
          <button
            type="button"
            className="btn btn--primary btn--lg"
            onClick={() => {
              studioAudio.playCardFlip();
              setStep(pendingNextStep);
            }}
          >
            I’m {handoffTargetName} — Tap to Reveal
          </button>
        </div>
      </div>
    );
  }

  if (step === 'GAME_OVER') {
    const sorted = [...players].sort((a, b) => b.score - a.score);
    return (
      <div className="end-screen">
        <div className="end-hero-card">
          <div className="kicker">{isDuo ? 'Duo Gallery Complete' : 'Pass & Play Complete'}</div>
          <h2 className="end-title">
            {isDuo ? `Shared Gallery Score: ${duoScore} / 20` : `${sorted[0].name} Wins the Studio!`}
          </h2>
          {!isDuo ? (
            <div className="podium-list">
              {sorted.map((p, idx) => (
                <div key={p.id} className="podium-row">
                  <span className="podium-rank">#{idx + 1}</span>
                  <PinIcon shape={p.shape} color={p.accent} size={22} label={p.name} />
                  <strong>{p.name}</strong>
                  <span className="podium-pts">{p.score} pts</span>
                </div>
              ))}
            </div>
          ) : null}
          <div className="end-actions">
            <button type="button" data-testid="play-again-btn" className="btn btn--primary" onClick={startLocalMatch}>
              Play Again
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

  const clue1Validation = validateClue(clueInput, 1, clueRules, usedClues);
  const clue2Validation = validateClue(clueInput, 2, clueRules, usedClues);
  const targetSwatch = getSwatchByCoord(targetCoord);

  return (
    <div className="play-layout">
      <div className="play-board-col">
        <div className="clue-strip">
          <div className="clue-strip-meta">
            <span className="round-pill">
              Round {roundNum} / {totalRounds} · Cue Giver: {giver.name}
            </span>
            {isDuo ? <span className="score-badge">Team: {duoScore} / 20</span> : null}
          </div>
          {clue1 ? (
            <div className="clue-display-row">
              <div className="clue-box">
                <span className="clue-label">Clue 1</span>
                <span className="clue-word">“{clue1}”</span>
              </div>
              {clue2 ? (
                <div className="clue-box clue-box--second">
                  <span className="clue-label">Clue 2</span>
                  <span className="clue-word">“{clue2}”</span>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        <SwatchBoard
          selectedCoord={
            step === 'GUESS_1' || step === 'GUESS_2'
              ? selectedCoord
              : step === 'PICK_CLUE_1'
              ? targetCoord
              : null
          }
          onSelectCoord={(coord) => {
            studioAudio.playTap();
            if (step === 'PICK_CLUE_1') {
              if (clueRules === 'relaxed' || candidates.includes(coord)) setTargetCoord(coord);
            } else {
              setSelectedCoord(coord);
            }
          }}
          interactive={step === 'GUESS_1' || step === 'GUESS_2' || step === 'PICK_CLUE_1'}
          highlightTargetCoord={step === 'PICK_CLUE_1' || step === 'CLUE_2' || step === 'REVEAL' ? targetCoord : null}
          showScoringFrame={step === 'REVEAL'}
          candidateCoords={step === 'PICK_CLUE_1' ? candidates : null}
          myPin1Coord={step === 'GUESS_2' && activeGuesser ? pin1Map[activeGuesser.id] : null}
          pin1s={step === 'CLUE_2' || step === 'GUESS_2' || step === 'REVEAL' ? toPins(pin1Map, 1) : []}
          pin2s={step === 'REVEAL' ? toPins(pin2Map, 2) : []}
          colorAssist={colorAssist}
        />
      </div>

      <aside className="play-side-col">
        {step === 'PICK_CLUE_1' ? (
          <div className="giver-panel">
            <div className="kicker">Cue Giver · {giver.name}</div>
            <h3>Pick 1 Secret Swatch &amp; Give Clue 1</h3>
            <p className="muted-copy">Selected swatch is highlighted right on the board so you see its neighbors.</p>

            <div className="candidate-grid">
              {candidates.map((coord, idx) => {
                const sw = getSwatchByCoord(coord)!;
                const active = targetCoord === coord;
                return (
                  <button
                    key={coord}
                    type="button"
                    className={`candidate-chip ${active ? 'candidate-chip--active' : ''}`}
                    onClick={() => {
                      studioAudio.playTap();
                      setTargetCoord(coord);
                    }}
                  >
                    <span className="candidate-swatch" style={{ backgroundColor: sw.hex }} />
                    <span>
                      #{idx + 1} · <strong>{coord}</strong>
                    </span>
                  </button>
                );
              })}
            </div>

            {promptOptions ? (
              <div className="fresh-prompt-box">
                <span className="clue-label">Optional Fresh Clue Theme (secret until reveal)</span>
                <div className="prompt-chips">
                  {promptOptions.map((pr) => (
                    <button
                      key={pr}
                      type="button"
                      className={`prompt-chip ${chosenPrompt === pr ? 'prompt-chip--active' : ''}`}
                      onClick={() => setChosenPrompt(chosenPrompt === pr ? null : pr)}
                    >
                      {pr}
                    </button>
                  ))}
                  <button
                    type="button"
                    className={`prompt-chip ${chosenPrompt === null ? 'prompt-chip--active' : ''}`}
                    onClick={() => setChosenPrompt(null)}
                  >
                    Free Choice
                  </button>
                </div>
              </div>
            ) : null}

            <label className="field-label" htmlFor="pp-clue1">
              Clue 1 (1 evocative word)
            </label>
            <input
              id="pp-clue1"
              data-testid="clue-input"
              type="text"
              className="text-input"
              placeholder="e.g. Matcha, Denim, Terracotta"
              value={clueInput}
              onChange={(e) => setClueInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && clue1Validation.valid && submitClue1()}
            />
            {clue1Validation.hardError ? <div className="field-error">{clue1Validation.hardError}</div> : null}
            {clue1Validation.warnings.map((w, i) => (
              <div key={i} className="field-warn">
                {w}
              </div>
            ))}
            <button
              type="button"
              data-testid="submit-clue-btn"
              className="btn btn--primary btn--full"
              disabled={!clue1Validation.valid || !targetCoord}
              onClick={submitClue1}
            >
              Lock Clue 1
            </button>
          </div>
        ) : null}

        {step === 'GUESS_1' || step === 'GUESS_2' ? (
          <>
            <div className="phase-instruction-card">
              <div className="kicker">
                {activeGuesser?.name} · {step === 'GUESS_1' ? 'Pin 1' : 'Pin 2'}
              </div>
              <p>
                {step === 'GUESS_1'
                  ? `Tap the board and refine in the 3×3 loupe for “${clue1}”.`
                  : 'Place Pin 2 on a different swatch from your Pin 1.'}
              </p>
            </div>
            <PrecisionPicker
              selectedCoord={selectedCoord}
              pinNumber={step === 'GUESS_1' ? 1 : 2}
              forbiddenCoord={step === 'GUESS_2' && activeGuesser ? pin1Map[activeGuesser.id] : null}
              onSelectCoord={(c) => {
                studioAudio.playTap();
                setSelectedCoord(c);
              }}
              onLockPin={lockLocalPin}
              colorAssist={colorAssist}
            />
          </>
        ) : null}

        {step === 'CLUE_2' ? (
          <div className="giver-panel">
            <div className="kicker">Cue Giver · {giver.name}</div>
            <h3>Guide Everyone Closer (Clue 2)</h3>
            <p className="muted-copy">
              Look at the Pin 1 rings on the board relative to your secret swatch (<strong>{targetCoord}</strong>). Give
              up to 2 steering words—or skip!
            </p>
            <input
              type="text"
              data-testid="clue-input"
              className="text-input"
              placeholder="e.g. Sun-faded jeans"
              value={clueInput}
              onChange={(e) => setClueInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && clue2Validation.valid && submitClue2(false)}
            />
            {clue2Validation.hardError ? <div className="field-error">{clue2Validation.hardError}</div> : null}
            {clue2Validation.warnings.map((w, i) => (
              <div key={i} className="field-warn">
                {w}
              </div>
            ))}
            <button
              type="button"
              data-testid="submit-clue-btn"
              className="btn btn--primary btn--full"
              disabled={!clue2Validation.valid}
              onClick={() => submitClue2(false)}
            >
              Send Clue 2
            </button>
            <button
              type="button"
              data-testid="skip-clue2-btn"
              className="btn btn--secondary btn--full"
              onClick={() => submitClue2(true)}
            >
              No Extra Clue (Keep Pin 2 Open)
            </button>
          </div>
        ) : null}

        {step === 'REVEAL' ? (
          <div className="reveal-card">
            <div className="kicker">Round {roundNum} Reveal</div>
            <div className="reveal-swatch-banner">
              <div className="reveal-swatch-chip" style={{ backgroundColor: targetSwatch?.hex || '#C84B31' }} />
              <div>
                <div className="reveal-coord">
                  Target: <strong>{targetCoord}</strong>
                </div>
                <div className="reveal-note">
                  {giverFraction}
                  {chosenPrompt ? ` · Theme: ${chosenPrompt}` : ''}
                </div>
              </div>
            </div>
            {biggestMove ? <div className="pivot-callout">{biggestMove}</div> : null}
            <div className="reveal-breakdown">
              {scores.map((s) => (
                <div key={s.playerId} className="reveal-pin-row">
                  <span className="player-inline">
                    <PinIcon shape={s.shape} color={s.accent} size={18} label={s.playerName} />
                    {s.playerName} {s.isGiver ? <small>(Giver)</small> : null}
                  </span>
                  <strong>+{s.totalDelta} pts</strong>
                </div>
              ))}
            </div>
            <button
              type="button"
              data-testid="next-round-btn"
              className="btn btn--primary btn--full"
              onClick={handleNextRound}
            >
              {roundNum >= totalRounds ? 'Finish & View Gallery' : 'Next Round →'}
            </button>
          </div>
        ) : null}
      </aside>
    </div>
  );
};
