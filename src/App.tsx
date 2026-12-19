import React, { useEffect, useState } from 'react';
import { GameMode } from './shared/types';
import { studioAudio } from './shared/audio';
import { PALETTE } from './shared/palette';
import { SoloGame } from './components/SoloGame';
import { PassAndPlayGame } from './components/PassAndPlayGame';
import { MultiplayerView } from './components/MultiplayerView';
import { HowToPlayModal } from './components/HowToPlayModal';

function getRoomParamFromUrl(): string {
  if (typeof window === 'undefined') return '';
  const params = new URLSearchParams(window.location.search);
  return (params.get('room') || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

// Curated decorative studio swatch ribbon from our real OKLCH palette
const HERO_RIBBON_COORDS = ['E01', 'E03', 'C06', 'C08', 'E09', 'C11', 'E13', 'G15', 'E17', 'C20'];

export default function App() {
  const initialRoomParam = getRoomParamFromUrl();
  const [mode, setMode] = useState<GameMode>(initialRoomParam ? 'join' : 'home');
  const [muted, setMuted] = useState<boolean>(() => studioAudio.isMuted());
  const [colorAssist, setColorAssist] = useState<boolean>(false);
  const [rulesOpen, setRulesOpen] = useState<boolean>(false);

  // Multiplayer room launch state
  const [activeRoomCode, setActiveRoomCode] = useState<string>(initialRoomParam);
  const [joinCodeInput, setJoinCodeInput] = useState<string>(initialRoomParam);
  const [playerNameInput, setPlayerNameInput] = useState<string>('');
  const [asHost, setAsHost] = useState<boolean>(false);
  const [hostBusy, setHostBusy] = useState<boolean>(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  useEffect(() => {
    const onPopState = () => {
      const param = getRoomParamFromUrl();
      if (param) {
        setJoinCodeInput(param);
        setMode('join');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const exitHome = () => {
    setMode('home');
    setJoinError(null);
    if (window.location.search) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };

  const handleHostRoom = async () => {
    setHostBusy(true);
    setJoinError(null);
    studioAudio.playCardFlip();
    try {
      const resp = await fetch('/api/rooms', { method: 'POST' });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = (await resp.json()) as { code: string };
      setActiveRoomCode(data.code);
      setAsHost(true);
      setPlayerNameInput((prev) => prev.trim() || 'Host');
      setMode('multiplayer');
    } catch {
      setJoinError('Could not create a live room right now. Please try again.');
    } finally {
      setHostBusy(false);
    }
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinError(null);
    const code = joinCodeInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    const name = playerNameInput.trim();
    if (code.length < 4) {
      setJoinError('Enter a 4-letter Room Code (e.g., K7MP).');
      return;
    }
    if (!name) {
      setJoinError('Enter your display name so the table knows your pins!');
      return;
    }
    try {
      const check = await fetch(`/api/rooms/${code}`);
      if (check.status === 404) {
        setJoinError(`Room "${code}" was not found or has expired.`);
        return;
      }
      if (check.ok) {
        const status = (await check.json()) as { status?: string };
        if (status.status === 'full') {
          setJoinError(`Room "${code}" is full (12 players max).`);
          return;
        }
      }
    } catch {
      // Allow WebSocket connection attempt even if preflight hiccups
    }
    studioAudio.playLock();
    setActiveRoomCode(code);
    setAsHost(false);
    setMode('multiplayer');
  };

  return (
    <div className="app-shell">
      {/* Studio Top Bar */}
      <header className="studio-header">
        <button type="button" className="brand-btn" onClick={exitHome}>
          <span className="brand-swatches" aria-hidden="true">
            <span style={{ background: '#C84B31' }} />
            <span style={{ background: '#EEC94C' }} />
            <span style={{ background: '#246A62' }} />
            <span style={{ background: '#4364DA' }} />
          </span>
          <span className="brand-title">Swatch &amp; Clue</span>
        </button>

        <div className="header-controls">
          <button
            type="button"
            data-testid="assist-toggle-btn"
            className={`header-pill ${colorAssist ? 'header-pill--active' : ''}`}
            onClick={() => setColorAssist((a) => !a)}
            title="Show hue family and lightness labels in the picker"
          >
            {colorAssist ? '✦ Assist On' : 'Assist'}
          </button>
          <button
            type="button"
            data-testid="mute-toggle-btn"
            className="header-pill"
            onClick={() => setMuted(studioAudio.toggleMute())}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
          >
            {muted ? '🔇 Muted' : '🔊 Sound'}
          </button>
          <button
            type="button"
            data-testid="how-to-play-btn"
            className="header-pill"
            onClick={() => setRulesOpen(true)}
          >
            ? Rules
          </button>
        </div>
      </header>

      <main className="studio-main">
        {mode === 'home' ? (
          <div className="home-wrap">
            <section className="hero-panel">
              <div className="swatch-ribbon" aria-hidden="true">
                {HERO_RIBBON_COORDS.map((coord) => {
                  const sw = PALETTE.find((s) => s.coord === coord);
                  return (
                    <span
                      key={coord}
                      className="ribbon-chip"
                      style={{ backgroundColor: sw?.hex || '#C84B31' }}
                    />
                  );
                })}
              </div>
              <div className="kicker">Tactile Studio Color-Clue Party Game</div>
              <h1 className="hero-title">One word. 240 shades. How close can you get?</h1>
              <p className="hero-sub">
                Say <em>“Matcha”</em> and watch everyone argue over the exact green. Built with a perceptually balanced
                OKLCH spectrum board and a 3×3 precision loupe for effortless play on phones and big screens.
              </p>

              {joinError ? <div className="field-error">{joinError}</div> : null}

              <div className="mode-grid">
                <button
                  type="button"
                  data-testid="play-solo-btn"
                  className="mode-card mode-card--featured"
                  onClick={() => {
                    studioAudio.playCardFlip();
                    setMode('solo');
                  }}
                >
                  <span className="mode-badge">Instant Play · 1 Player</span>
                  <strong>Try Solo Challenge</strong>
                  <span>Jump straight into 5 curated studio clues—no setup needed.</span>
                </button>

                <button
                  type="button"
                  data-testid="host-game-btn"
                  className="mode-card mode-card--host"
                  disabled={hostBusy}
                  onClick={handleHostRoom}
                >
                  <span className="mode-badge">2–12 Players · QR + Code</span>
                  <strong>{hostBusy ? 'Creating Room…' : 'Host Live Room'}</strong>
                  <span>Open a live game-night room with a scannable QR code &amp; optional Studio Bots.</span>
                </button>

                <button
                  type="button"
                  data-testid="open-join-btn"
                  className="mode-card"
                  onClick={() => {
                    studioAudio.playTap();
                    setJoinError(null);
                    setMode('join');
                  }}
                >
                  <span className="mode-badge">Phone / Second Device</span>
                  <strong>Join a Room</strong>
                  <span>Enter a 4-letter Room Code to play from your phone with zero login.</span>
                </button>

                <button
                  type="button"
                  data-testid="pass-play-btn"
                  className="mode-card"
                  onClick={() => {
                    studioAudio.playTap();
                    setMode('passplay');
                  }}
                >
                  <span className="mode-badge">2–4 Players · Single Device</span>
                  <strong>Pass &amp; Play</strong>
                  <span>Cozy couch play on one tablet or laptop with built-in privacy handoffs.</span>
                </button>
              </div>
            </section>

            <section className="quick-how-strip">
              <div className="how-chip">
                <strong>1. Clue 1 (1 Word)</strong>
                <span>Cue Giver picks a secret swatch and gives one evocative word.</span>
              </div>
              <div className="how-chip">
                <strong>2. Pin &amp; Refine</strong>
                <span>Tap the board + 3×3 loupe to lock Pin 1, read Clue 2, and lock Pin 2.</span>
              </div>
              <div className="how-chip">
                <strong>3. 3×3 Brass Frame</strong>
                <span>Exact = 3 pts · Inside 3×3 = 2 pts · Outer Edge = 1 pt.</span>
              </div>
            </section>
          </div>
        ) : null}

        {mode === 'join' ? (
          <div className="setup-card setup-card--narrow">
            <div className="kicker">Join Studio Room</div>
            <h2>Jump Into the Game</h2>
            <p className="muted-copy">Enter the 4-letter room code shown on the host screen and pick your name.</p>
            <form onSubmit={handleJoinSubmit} className="join-form">
              <label className="field-label" htmlFor="join-code-input">
                Room Code
              </label>
              <input
                id="join-code-input"
                data-testid="join-code-input"
                type="text"
                className="text-input text-input--code"
                placeholder="K7MP"
                maxLength={6}
                autoCapitalize="characters"
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              />

              <label className="field-label" htmlFor="player-name-input">
                Your Name
              </label>
              <input
                id="player-name-input"
                data-testid="player-name-input"
                type="text"
                className="text-input"
                placeholder="e.g. Maya"
                maxLength={18}
                value={playerNameInput}
                onChange={(e) => setPlayerNameInput(e.target.value)}
              />

              {joinError ? <div className="field-error">{joinError}</div> : null}

              <button type="submit" data-testid="join-submit-btn" className="btn btn--primary btn--full">
                Join Room →
              </button>
              <button type="button" className="btn btn--ghost btn--full" onClick={exitHome}>
                Back to Home
              </button>
            </form>
          </div>
        ) : null}

        {mode === 'solo' ? <SoloGame colorAssist={colorAssist} onExitHome={exitHome} /> : null}
        {mode === 'passplay' ? <PassAndPlayGame colorAssist={colorAssist} onExitHome={exitHome} /> : null}
        {mode === 'multiplayer' ? (
          <MultiplayerView
            roomCode={activeRoomCode}
            initialName={playerNameInput || (asHost ? 'Host' : 'Player')}
            asHost={asHost}
            colorAssist={colorAssist}
            onExitHome={exitHome}
          />
        ) : null}
      </main>

      <HowToPlayModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
}
