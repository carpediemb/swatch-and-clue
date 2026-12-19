import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ClientRoomSnapshot, RoomSettings } from '../shared/types';
import { getSwatchByCoord } from '../shared/palette';
import { validateClue } from '../shared/clueValidator';
import { studioAudio } from '../shared/audio';
import { SwatchBoard } from './SwatchBoard';
import { PrecisionPicker } from './PrecisionPicker';
import { PinIcon } from './PinIcon';
import { QrCode } from './QrCode';
import { PaletteGallery } from './PaletteGallery';

interface MultiplayerViewProps {
  roomCode: string;
  initialName: string;
  asHost: boolean;
  colorAssist: boolean;
  onExitHome: () => void;
}

const SESSION_KEY_PREFIX = 'swatch_clue_room_v1_';

export const MultiplayerView: React.FC<MultiplayerViewProps> = ({
  roomCode,
  initialName,
  asHost,
  colorAssist,
  onExitHome,
}) => {
  const [snapshot, setSnapshot] = useState<ClientRoomSnapshot | null>(null);
  const [connStatus, setConnStatus] = useState<'connecting' | 'connected' | 'reconnecting' | 'error'>('connecting');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Interactive local state
  const [selectedCoord, setSelectedCoord] = useState<string | null>('F10');
  const [chosenTarget, setChosenTarget] = useState<string | null>(null);
  const [chosenPrompt, setChosenPrompt] = useState<string | null>(null);
  const [clueInput, setClueInput] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const wsRef = useRef<WebSocket | null>(null);
  const lastPhaseKeyRef = useRef<string>('');
  const reconnectTimerRef = useRef<number | null>(null);

  const sendMsg = (payload: Record<string, unknown>) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  };

  useEffect(() => {
    let disposed = false;
    const storageKey = `${SESSION_KEY_PREFIX}${roomCode.toUpperCase()}`;

    const connect = () => {
      if (disposed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${proto}//${window.location.host}/api/room/${roomCode.toUpperCase()}/ws`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      let pingTimer: number | null = null;

      ws.addEventListener('open', () => {
        if (disposed) return;
        setConnStatus('connected');
        setErrorMsg(null);
        let savedToken: string | null = null;
        try {
          const raw = window.sessionStorage.getItem(storageKey);
          if (raw) savedToken = (JSON.parse(raw) as { token?: string }).token || null;
        } catch {
          savedToken = null;
        }
        ws.send(
          JSON.stringify({
            type: 'join',
            name: initialName,
            token: savedToken,
            asHost,
          })
        );
        pingTimer = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' }));
          }
        }, 22000);
      });

      ws.addEventListener('message', (evt) => {
        if (disposed || typeof evt.data !== 'string') return;
        try {
          const data = JSON.parse(evt.data) as {
            type: string;
            state?: ClientRoomSnapshot;
            playerId?: string;
            token?: string;
            message?: string;
          };
          if (data.type === 'joined' && data.token && data.playerId) {
            try {
              window.sessionStorage.setItem(
                storageKey,
                JSON.stringify({ playerId: data.playerId, token: data.token })
              );
            } catch {
              // ignore storage errors
            }
          } else if (data.type === 'state' && data.state) {
            setSnapshot(data.state);
            setErrorMsg(null);
          } else if (data.type === 'error' && data.message) {
            setErrorMsg(data.message);
          }
        } catch {
          // ignore malformed messages
        }
      });

      ws.addEventListener('close', () => {
        if (pingTimer) window.clearInterval(pingTimer);
        if (disposed) return;
        setConnStatus('reconnecting');
        reconnectTimerRef.current = window.setTimeout(connect, 1800);
      });

      ws.addEventListener('error', () => {
        if (disposed) return;
        setConnStatus('reconnecting');
      });
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, [roomCode, initialName, asHost]);

  // Smooth countdown clock when timed
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 400);
    return () => window.clearInterval(id);
  }, []);

  // Reset local inputs cleanly on phase transitions & play tactile audio cues
  useEffect(() => {
    const r = snapshot?.round;
    const key = r ? `${r.roundId}:${r.phase}` : snapshot?.phase || '';
    if (key && key !== lastPhaseKeyRef.current) {
      lastPhaseKeyRef.current = key;
      setClueInput('');
      setChosenPrompt(null);
      if (r?.phase === 'PICK_CLUE_1' && r.candidates && r.candidates.length > 0) {
        setChosenTarget(r.candidates[0]);
      }
      if (r?.phase === 'GUESS_1') {
        setSelectedCoord('F10');
        studioAudio.playCardFlip();
      } else if (r?.phase === 'REVEAL') {
        studioAudio.playRevealFrame();
      } else if (snapshot?.phase === 'GAME_OVER') {
        studioAudio.playVictory();
      }
    }
  }, [snapshot]);

  const selfPlayer = useMemo(
    () => snapshot?.players.find((p) => p.id === snapshot.selfId) || null,
    [snapshot]
  );

  const inviteUrl = `${window.location.origin}/?room=${roomCode.toUpperCase()}`;

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  if (!snapshot) {
    return (
      <div className="setup-card">
        <div className="kicker">Room {roomCode.toUpperCase()}</div>
        <h2>{connStatus === 'error' ? 'Could Not Reach Room' : 'Connecting to Studio Room…'}</h2>
        {errorMsg ? <div className="field-error">{errorMsg}</div> : null}
        <button type="button" className="btn btn--ghost" onClick={onExitHome}>
          Back to Home
        </button>
      </div>
    );
  }

  const isHost = Boolean(selfPlayer?.isHost);
  const updateSetting = (patch: Partial<RoomSettings>) => {
    sendMsg({ type: 'update_settings', settings: { ...snapshot.settings, ...patch } });
  };

  // 1. LOBBY SCREEN
  if (snapshot.phase === 'LOBBY') {
    const canStart = snapshot.players.length >= 2;
    const estRounds =
      snapshot.players.length === 2
        ? '4 rounds (Duo Gallery Co-op)'
        : snapshot.settings.matchLength === 'classic' && snapshot.players.length <= 5
        ? `${Math.max(4, snapshot.players.length * 2)} rounds`
        : `${Math.max(4, snapshot.players.length)} rounds`;

    return (
      <div className={`lobby-grid ${!isHost ? 'lobby-grid--guest' : ''}`}>
        <div className="lobby-card lobby-card--invite">
          <div className="kicker">Multi-Device Studio Room</div>
          <div className="room-code-row">
            <span className="room-code-label">ROOM CODE</span>
            <span className="room-code-value" data-testid="room-code">
              {snapshot.code}
            </span>
          </div>

          {isHost ? (
            <>
              <div className="qr-wrap">
                <QrCode value={inviteUrl} size={184} />
                <p className="qr-caption">Scan with any phone camera to join instantly — no login needed.</p>
              </div>
              <div className="invite-actions">
                <button
                  type="button"
                  data-testid="copy-invite-btn"
                  className="btn btn--secondary btn--full"
                  onClick={copyInvite}
                >
                  {copied ? '✓ Invite Link Copied!' : 'Copy Invite Link'}
                </button>
              </div>
            </>
          ) : (
            <details className="guest-invite-details">
              <summary className="guest-invite-summary">Invite another friend (QR &amp; Link)</summary>
              <div className="qr-wrap" style={{ marginTop: 10 }}>
                <QrCode value={inviteUrl} size={160} />
              </div>
              <button
                type="button"
                data-testid="copy-invite-btn"
                className="btn btn--secondary btn--full"
                style={{ marginTop: 10 }}
                onClick={copyInvite}
              >
                {copied ? '✓ Invite Link Copied!' : 'Copy Invite Link'}
              </button>
            </details>
          )}
        </div>

        <div className="lobby-card lobby-card--roster">
          <div className="lobby-roster-head">
            <h3>Players ({snapshot.players.length} / 12)</h3>
            <span className="conn-pill">{connStatus === 'connected' ? '● Live Sync' : '○ Reconnecting'}</span>
          </div>

          {!isHost ? (
            <div className="waiting-note waiting-note--top">
              ✓ You’re in Room <strong>{snapshot.code}</strong>! Waiting for the host to start…
            </div>
          ) : null}

          <div className="roster-list">
            {snapshot.players.map((p) => (
              <div key={p.id} className="roster-item">
                <div className="player-inline">
                  <PinIcon shape={p.shape} color={p.accent} size={22} label={p.name} />
                  <strong>{p.name}</strong>
                  {p.id === snapshot.selfId ? <span className="tag-pill">You</span> : null}
                  {p.isHost ? <span className="tag-pill tag-pill--host">Host</span> : null}
                  {p.isBot ? <span className="tag-pill tag-pill--bot">Bot</span> : null}
                </div>
                {isHost && p.isBot ? (
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => sendMsg({ type: 'remove_bot', playerId: p.id })}
                  >
                    Remove
                  </button>
                ) : null}
              </div>
            ))}
          </div>

          {isHost ? (
            <>
              <div className="lobby-settings">
                <div className="kicker">Match Settings · {estRounds}</div>
                <div className="settings-toggles">
                  <button
                    type="button"
                    className={`pill-toggle ${snapshot.settings.matchLength === 'quick' ? 'pill-toggle--on' : ''}`}
                    onClick={() => updateSetting({ matchLength: 'quick' })}
                  >
                    Quick (~5m)
                  </button>
                  <button
                    type="button"
                    className={`pill-toggle ${snapshot.settings.matchLength === 'classic' ? 'pill-toggle--on' : ''}`}
                    onClick={() => updateSetting({ matchLength: 'classic' })}
                  >
                    Classic (~12m)
                  </button>
                  <button
                    type="button"
                    className={`pill-toggle ${snapshot.settings.timed ? 'pill-toggle--on' : ''}`}
                    onClick={() => updateSetting({ timed: !snapshot.settings.timed })}
                  >
                    {snapshot.settings.timed ? '⏱ Timed' : '☕ Untimed'}
                  </button>
                  <button
                    type="button"
                    className={`pill-toggle ${snapshot.settings.clueRules === 'relaxed' ? 'pill-toggle--on' : ''}`}
                    onClick={() =>
                      updateSetting({
                        clueRules: snapshot.settings.clueRules === 'relaxed' ? 'standard' : 'relaxed',
                      })
                    }
                  >
                    {snapshot.settings.clueRules === 'relaxed' ? 'Kids / Relaxed' : 'Standard Clues'}
                  </button>
                  <button
                    type="button"
                    className={`pill-toggle ${snapshot.settings.freshClues ? 'pill-toggle--on' : ''}`}
                    onClick={() => updateSetting({ freshClues: !snapshot.settings.freshClues })}
                  >
                    Fresh Prompts: {snapshot.settings.freshClues ? 'On' : 'Off'}
                  </button>
                </div>
              </div>

              {errorMsg ? <div className="field-error">{errorMsg}</div> : null}

              <div className="lobby-host-actions">
                <button
                  type="button"
                  data-testid="add-bot-btn"
                  className="btn btn--secondary"
                  disabled={snapshot.players.length >= 12}
                  onClick={() => sendMsg({ type: 'add_bot' })}
                >
                  + Add Studio Bot
                </button>
                <button
                  type="button"
                  data-testid="start-game-btn"
                  className="btn btn--primary"
                  disabled={!canStart}
                  onClick={() => sendMsg({ type: 'start_game' })}
                >
                  {canStart ? 'Start Match →' : 'Need 2+ Players'}
                </button>
              </div>
            </>
          ) : null}
        </div>
      </div>
    );
  }

  // 2. GAME OVER SCREEN
  if (snapshot.phase === 'GAME_OVER') {
    const sorted = [...snapshot.players]
      .filter((p) => !p.spectator)
      .sort((a, b) => b.score - a.score);
    const topScore = sorted[0]?.score ?? 0;
    const winners = sorted.filter((p) => p.score === topScore).map((p) => p.name);

    return (
      <div className="end-screen">
        <div className="end-hero-card">
          <div className="kicker">Room {snapshot.code} · Final Exhibition</div>
          <h2 className="end-title">
            {snapshot.isDuoCoop
              ? `Duo Gallery Score: ${snapshot.duoTeamScore} / ${snapshot.duoMaxScore}`
              : winners.length > 1
              ? `Shared Victory: ${winners.join(' & ')}!`
              : `${winners[0]} Wins the Studio!`}
          </h2>

          {!snapshot.isDuoCoop ? (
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
            {isHost ? (
              <button
                type="button"
                data-testid="play-again-btn"
                className="btn btn--primary"
                onClick={() => sendMsg({ type: 'play_again', immediate: true })}
              >
                Play Again (Same Room)
              </button>
            ) : (
              <div className="waiting-note">Waiting for Host to start a rematch in this room…</div>
            )}
            <button type="button" className="btn btn--secondary" onClick={onExitHome}>
              Leave Room
            </button>
          </div>
        </div>

        <PaletteGallery entries={snapshot.gallery} />
      </div>
    );
  }

  // 3. ACTIVE ROUND SCREEN
  const round = snapshot.round!;
  const isGiver = snapshot.selfId === round.giverId;
  const isSpectator = Boolean(selfPlayer?.spectator);
  const secondsLeft =
    round.phaseEndsAt !== null ? Math.max(0, Math.ceil((round.phaseEndsAt - nowMs) / 1000)) : null;

  const clue1Val = validateClue(clueInput, 1, snapshot.settings.clueRules, snapshot.usedClues);
  const clue2Val = validateClue(clueInput, 2, snapshot.settings.clueRules, snapshot.usedClues);
  const targetSwatch = getSwatchByCoord(round.targetCoord);

  const canSelectBoard =
    (isGiver && round.phase === 'PICK_CLUE_1') ||
    (!isGiver && !isSpectator && (round.phase === 'GUESS_1' || round.phase === 'GUESS_2'));

  return (
    <div className="play-layout">
      <div className="play-board-col">
        <div className="clue-strip">
          <div className="clue-strip-meta">
            <span className="round-pill">
              {round.isFinale ? '★ Gallery Spotlight · ' : ''}Round {round.roundNumber}/{round.totalRounds} · Giver:{' '}
              {round.giverName}
            </span>
            <span className="room-mini-tag">Room {snapshot.code}</span>
            {secondsLeft !== null ? (
              <span className={`timer-pill ${secondsLeft <= 5 ? 'timer-pill--urgent' : ''}`}>⏱ {secondsLeft}s</span>
            ) : null}
          </div>

          <div className="clue-display-row">
            <div className="clue-box">
              <span className="clue-label">Clue 1</span>
              <span className="clue-word">{round.clue1 ? `“${round.clue1}”` : 'Choosing swatch…'}</span>
            </div>
            <div className={`clue-box ${round.clue2 ? 'clue-box--second' : 'clue-box--locked'}`}>
              <span className="clue-label">Clue 2</span>
              <span className="clue-word">
                {round.clue2
                  ? `“${round.clue2}”`
                  : round.clue2Skipped
                  ? 'No extra clue'
                  : round.phase === 'CLUE_2'
                  ? 'Writing clue 2…'
                  : 'After Pin 1'}
              </span>
            </div>
          </div>
        </div>

        <SwatchBoard
          selectedCoord={
            isGiver && round.phase === 'PICK_CLUE_1'
              ? chosenTarget
              : !isGiver && (round.phase === 'GUESS_1' || round.phase === 'GUESS_2')
              ? selectedCoord
              : null
          }
          onSelectCoord={(coord) => {
            studioAudio.playTap();
            if (isGiver && round.phase === 'PICK_CLUE_1') {
              if (snapshot.settings.clueRules === 'relaxed' || round.candidates?.includes(coord)) {
                setChosenTarget(coord);
              }
            } else if (!isGiver && !isSpectator) {
              setSelectedCoord(coord);
            }
          }}
          interactive={canSelectBoard}
          highlightTargetCoord={
            isGiver
              ? round.phase === 'PICK_CLUE_1'
                ? chosenTarget
                : round.targetCoord
              : round.phase === 'REVEAL'
              ? round.targetCoord
              : null
          }
          showScoringFrame={round.phase === 'REVEAL'}
          candidateCoords={isGiver && round.phase === 'PICK_CLUE_1' ? round.candidates : null}
          myPin1Coord={!isGiver ? round.myPin1 : null}
          myPin2Coord={!isGiver ? round.myPin2 : null}
          pin1s={round.revealedPin1s}
          pin2s={round.revealedPin2s}
          colorAssist={colorAssist}
        />
      </div>

      <aside className="play-side-col">
        {errorMsg ? <div className="field-error">{errorMsg}</div> : null}

        {/* Phase: PICK_CLUE_1 */}
        {round.phase === 'PICK_CLUE_1' ? (
          isGiver ? (
            <div className="giver-panel">
              <div className="kicker">Your Turn as Cue Giver</div>
              <h3>Pick 1 Swatch &amp; Enter Clue 1</h3>
              <div className="candidate-grid">
                {(round.candidates || []).map((coord, idx) => {
                  const sw = getSwatchByCoord(coord)!;
                  const active = chosenTarget === coord;
                  return (
                    <button
                      key={coord}
                      type="button"
                      className={`candidate-chip ${active ? 'candidate-chip--active' : ''}`}
                      onClick={() => {
                        studioAudio.playTap();
                        setChosenTarget(coord);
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

              {round.promptOptions ? (
                <div className="fresh-prompt-box">
                  <span className="clue-label">Optional Fresh Theme</span>
                  <div className="prompt-chips">
                    {round.promptOptions.map((pr) => (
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

              <input
                type="text"
                data-testid="clue-input"
                className="text-input"
                placeholder="1-word clue (e.g. Matcha)"
                value={clueInput}
                onChange={(e) => setClueInput(e.target.value)}
                onKeyDown={(e) =>
                  e.key === 'Enter' &&
                  clue1Val.valid &&
                  chosenTarget &&
                  sendMsg({ type: 'submit_clue1', targetCoord: chosenTarget, clue1: clue1Val.cleaned, chosenPrompt })
                }
              />
              {clue1Val.hardError ? <div className="field-error">{clue1Val.hardError}</div> : null}
              {clue1Val.warnings.map((w, i) => (
                <div key={i} className="field-warn">
                  {w}
                </div>
              ))}
              <button
                type="button"
                data-testid="submit-clue-btn"
                className="btn btn--primary btn--full"
                disabled={!clue1Val.valid || !chosenTarget}
                onClick={() => {
                  studioAudio.playLock();
                  sendMsg({
                    type: 'submit_clue1',
                    targetCoord: chosenTarget,
                    clue1: clue1Val.cleaned,
                    chosenPrompt,
                  });
                }}
              >
                Send Clue 1
              </button>
            </div>
          ) : (
            <div className="phase-instruction-card">
              <div className="kicker">Stand By</div>
              <h3>{round.giverName} is choosing a secret swatch…</h3>
              <p className="muted-copy">Get ready to spot the shade as soon as Clue 1 drops!</p>
            </div>
          )
        ) : null}

        {/* Phase: GUESS_1 or GUESS_2 */}
        {round.phase === 'GUESS_1' || round.phase === 'GUESS_2' ? (
          isGiver || isSpectator ? (
            <div className="phase-instruction-card">
              <div className="kicker">{isGiver ? 'Watch the Table Guess' : 'Spectating'}</div>
              <h3>
                {round.phase === 'GUESS_1'
                  ? `${round.pin1LockedCount} / ${round.eligibleGuesserCount} Pin 1s Locked`
                  : `${round.pin2LockedCount} / ${round.eligibleGuesserCount} Pin 2s Locked`}
              </h3>
              <p className="muted-copy">
                {isGiver
                  ? `Your secret swatch (${round.targetCoord}) is softly ringed on your board. All pins reveal together!`
                  : 'You’ll automatically join the roster on the next rematch.'}
              </p>
            </div>
          ) : (
            <PrecisionPicker
              selectedCoord={selectedCoord}
              pinNumber={round.phase === 'GUESS_1' ? 1 : 2}
              forbiddenCoord={round.phase === 'GUESS_2' ? round.myPin1 : null}
              lockedCoord={round.phase === 'GUESS_1' ? round.myPin1 : round.myPin2}
              onSelectCoord={(c) => {
                studioAudio.playTap();
                setSelectedCoord(c);
              }}
              onLockPin={(coord) => {
                studioAudio.playLock();
                sendMsg({ type: 'lock_pin', coord });
              }}
              colorAssist={colorAssist}
            />
          )
        ) : null}

        {/* Phase: CLUE_2 */}
        {round.phase === 'CLUE_2' ? (
          isGiver ? (
            <div className="giver-panel">
              <div className="kicker">Pin 1 Revealed!</div>
              <h3>Steer Everyone Closer (Clue 2)</h3>
              <p className="muted-copy">
                Target is <strong>{round.targetCoord}</strong>. Give up to 2 words—or skip and let everyone refine!
              </p>
              <input
                type="text"
                data-testid="clue-input"
                className="text-input"
                placeholder="Up to 2 words (e.g. Ripe peel)"
                value={clueInput}
                onChange={(e) => setClueInput(e.target.value)}
                onKeyDown={(e) =>
                  e.key === 'Enter' &&
                  clue2Val.valid &&
                  sendMsg({ type: 'submit_clue2', clue2: clue2Val.cleaned, skip: false })
                }
              />
              {clue2Val.hardError ? <div className="field-error">{clue2Val.hardError}</div> : null}
              {clue2Val.warnings.map((w, i) => (
                <div key={i} className="field-warn">
                  {w}
                </div>
              ))}
              <button
                type="button"
                data-testid="submit-clue-btn"
                className="btn btn--primary btn--full"
                disabled={!clue2Val.valid}
                onClick={() => {
                  studioAudio.playLock();
                  sendMsg({ type: 'submit_clue2', clue2: clue2Val.cleaned, skip: false });
                }}
              >
                Send Clue 2
              </button>
              <button
                type="button"
                data-testid="skip-clue2-btn"
                className="btn btn--secondary btn--full"
                onClick={() => sendMsg({ type: 'submit_clue2', skip: true })}
              >
                No Extra Clue
              </button>
            </div>
          ) : (
            <div className="phase-instruction-card">
              <div className="kicker">Pin 1s Revealed</div>
              <h3>{round.giverName} is writing Clue 2…</h3>
              <p className="muted-copy">See where everyone landed! You’ll place Pin 2 next.</p>
            </div>
          )
        ) : null}

        {/* Phase: REVEAL */}
        {round.phase === 'REVEAL' ? (
          <div className="reveal-card">
            <div className="kicker">3×3 Frame Reveal</div>
            {round.missedTurnReason ? <div className="field-warn">{round.missedTurnReason}</div> : null}
            <div className="reveal-swatch-banner">
              <div className="reveal-swatch-chip" style={{ backgroundColor: targetSwatch?.hex || '#C84B31' }} />
              <div>
                <div className="reveal-coord">
                  Secret Swatch: <strong>{round.targetCoord}</strong>
                </div>
                <div className="reveal-note">
                  {round.giverFraction}
                  {round.chosenPrompt ? ` · Theme: ${round.chosenPrompt}` : ''}
                </div>
              </div>
            </div>
            {round.biggestMoveText ? <div className="pivot-callout">{round.biggestMoveText}</div> : null}
            <div className="reveal-breakdown">
              {round.scores.map((s) => (
                <div key={s.playerId} className="reveal-pin-row">
                  <span className="player-inline">
                    <PinIcon shape={s.shape} color={s.accent} size={18} label={s.playerName} />
                    {s.playerName} {s.isGiver ? <small>(Giver)</small> : null}
                  </span>
                  <strong>+{s.totalDelta} pts</strong>
                </div>
              ))}
            </div>
            {isHost || isGiver ? (
              <button
                type="button"
                data-testid="next-round-btn"
                className="btn btn--primary btn--full"
                onClick={() => sendMsg({ type: 'next_round' })}
              >
                {round.roundNumber >= round.totalRounds ? 'View Final Exhibition' : 'Next Round →'}
              </button>
            ) : (
              <div className="waiting-note">Waiting for Host or Cue Giver to continue…</div>
            )}
          </div>
        ) : null}

        {/* Compact Live Scoreboard */}
        <div className="scoreboard-mini">
          <div className="kicker">
            {snapshot.isDuoCoop
              ? `Duo Gallery · ${snapshot.duoTeamScore} / ${snapshot.duoMaxScore} pts`
              : 'Live Standings'}
          </div>
          {[...snapshot.players]
            .filter((p) => !p.spectator)
            .sort((a, b) => b.score - a.score)
            .map((p) => (
              <div key={p.id} className="score-mini-row">
                <span className="player-inline">
                  <PinIcon shape={p.shape} color={p.accent} size={16} label={p.name} />
                  <span>{p.name}</span>
                </span>
                <strong>{p.score}</strong>
              </div>
            ))}
        </div>
      </aside>
    </div>
  );
};
