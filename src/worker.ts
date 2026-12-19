import { DurableObject } from 'cloudflare:workers';
import {
  ClientRoomSnapshot,
  GalleryEntry,
  PIN_ACCENTS,
  PIN_SHAPES,
  PinPlacement,
  PlayerInfo,
  RoomSettings,
  RoundPhase,
  RoundScoreBreakdown,
  RoundSnapshot,
} from './shared/types';
import {
  chebyshevDistance,
  computeNormalizedGiverScore,
  generateBotGuess,
  getSwatchByCoord,
  pickFourCandidates,
  scorePin,
} from './shared/palette';
import { CURATED_CLUES, pickTwoPrompts } from './shared/curatedClues';
import { validateClue } from './shared/clueValidator';

interface Env {
  ASSETS: Fetcher;
  GAME_ROOM: DurableObjectNamespace<GameRoom>;
}

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_PLAYERS = 12;

const BOT_NAMES = ['Studio Bot', 'Sage Bot', 'Ochre Bot', 'Indigo Bot', 'Coral Bot'];

const PHASE_TIMERS_MS = {
  PICK_CLUE_1: 30_000,
  GUESS_1: 25_000,
  CLUE_2: 18_000,
  GUESS_2: 20_000,
};

interface InternalPlayer extends PlayerInfo {
  token: string;
}

interface InternalRound {
  roundId: number;
  roundNumber: number;
  totalRounds: number;
  isFinale: boolean;
  giverId: string;
  phase: RoundPhase;
  phaseEndsAt: number | null;
  candidates: string[];
  targetCoord: string | null;
  promptOptions: string[] | null;
  chosenPrompt: string | null;
  clue1: string | null;
  clue2: string | null;
  clue2Skipped: boolean;
  eligibleGuesserIds: string[];
  pin1ByPlayer: Record<string, string>;
  pin2ByPlayer: Record<string, string>;
  scores: RoundScoreBreakdown[];
  giverFraction: string | null;
  biggestMoveText: string | null;
  missedTurnReason?: string | null;
  scored: boolean;
  studioNote?: string;
}

interface RoomState {
  code: string;
  createdAt: number;
  settings: RoomSettings;
  phase: RoundPhase;
  players: InternalPlayer[];
  usedClues: string[];
  usedTargets: string[];
  usedPrompts: string[];
  giverQueue: string[];
  roundSeq: number;
  currentRound: InternalRound | null;
  gallery: GalleryEntry[];
  isDuoCoop: boolean;
  duoTeamScore: number;
  duoMaxScore: number;
}

interface SocketAttachment {
  playerId: string;
}

function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
  }
  return code;
}

function randomId(prefix: string): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return (
    prefix +
    Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
  );
}

export class GameRoom extends DurableObject<Env> {
  private room: RoomState | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
  }

  private async ensureLoaded(): Promise<RoomState | null> {
    if (this.room) return this.room;
    const stored = await this.ctx.storage.get<RoomState>('room');
    if (stored) {
      this.room = stored;
      this.syncConnectionFlags();
    }
    return this.room;
  }

  private async persist(): Promise<void> {
    if (!this.room) return;
    await this.ctx.storage.put('room', this.room);
  }

  private syncConnectionFlags(): void {
    if (!this.room) return;
    const connectedIds = new Set<string>();
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment() as SocketAttachment | null;
      if (att?.playerId) connectedIds.add(att.playerId);
    }
    for (const p of this.room.players) {
      p.connected = p.isBot ? true : connectedIds.has(p.id);
    }
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname.endsWith('/init') && request.method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as { code?: string };
      const code = (body.code || generateRoomCode()).toUpperCase();
      const existing = await this.ensureLoaded();
      if (!existing) {
        this.room = {
          code,
          createdAt: Date.now(),
          settings: {
            matchLength: 'quick',
            clueRules: 'standard',
            timed: true,
            freshClues: true,
          },
          phase: 'LOBBY',
          players: [],
          usedClues: [],
          usedTargets: [],
          usedPrompts: [],
          giverQueue: [],
          roundSeq: 0,
          currentRound: null,
          gallery: [],
          isDuoCoop: false,
          duoTeamScore: 0,
          duoMaxScore: 20,
        };
        await this.persist();
      }
      return Response.json({ ok: true, code: this.room!.code });
    }

    if (url.pathname.endsWith('/status') && request.method === 'GET') {
      const room = await this.ensureLoaded();
      if (!room) {
        return Response.json({ exists: false, status: 'not_found' }, { status: 404 });
      }
      this.syncConnectionFlags();
      return Response.json({
        exists: true,
        code: room.code,
        phase: room.phase,
        playerCount: room.players.length,
        maxPlayers: MAX_PLAYERS,
        status:
          room.players.length >= MAX_PLAYERS
            ? 'full'
            : room.phase === 'LOBBY'
            ? 'waiting'
            : 'playing',
      });
    }

    if (request.headers.get('Upgrade') === 'websocket') {
      const room = await this.ensureLoaded();
      if (!room) {
        return new Response('Room not found or expired', { status: 404 });
      }
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      this.ctx.acceptWebSocket(server);
      return new Response(null, { status: 101, webSocket: client });
    }

    return new Response('Not found', { status: 404 });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    const room = await this.ensureLoaded();
    if (!room) return;
    if (typeof message !== 'string') return;

    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(message) as Record<string, unknown>;
    } catch {
      return;
    }

    const type = String(msg.type || '');
    if (type === 'ping') {
      ws.send(JSON.stringify({ type: 'pong', now: Date.now() }));
      return;
    }

    if (type === 'join') {
      await this.handleJoin(ws, room, msg);
      return;
    }

    const att = ws.deserializeAttachment() as SocketAttachment | null;
    if (!att?.playerId) {
      this.sendError(ws, 'Please join the room first.');
      return;
    }
    const player = room.players.find((p) => p.id === att.playerId);
    if (!player) {
      this.sendError(ws, 'Player seat not found.');
      return;
    }

    switch (type) {
      case 'update_settings':
        if (player.isHost && room.phase === 'LOBBY') {
          const s = (msg.settings || {}) as Partial<RoomSettings>;
          room.settings = {
            matchLength: s.matchLength === 'classic' ? 'classic' : 'quick',
            clueRules: s.clueRules === 'relaxed' ? 'relaxed' : 'standard',
            timed: typeof s.timed === 'boolean' ? s.timed : room.settings.timed,
            freshClues: typeof s.freshClues === 'boolean' ? s.freshClues : room.settings.freshClues,
          };
          await this.persist();
          this.broadcastSnapshots();
        }
        break;

      case 'add_bot':
        if (player.isHost && room.phase === 'LOBBY' && room.players.length < MAX_PLAYERS) {
          this.addBotPlayer(room);
          await this.persist();
          this.broadcastSnapshots();
        }
        break;

      case 'remove_bot':
        if (player.isHost && room.phase === 'LOBBY') {
          const botId = String(msg.playerId || '');
          const idx = room.players.findIndex((p) => p.id === botId && p.isBot);
          if (idx >= 0) {
            room.players.splice(idx, 1);
            await this.persist();
            this.broadcastSnapshots();
          }
        }
        break;

      case 'start_game':
        if (player.isHost && room.phase === 'LOBBY') {
          if (room.players.length < 2) {
            this.sendError(ws, 'Need at least 2 players (or add a Studio Bot) to start.');
            return;
          }
          await this.startMatch(room);
        }
        break;

      case 'submit_clue1':
        await this.handleSubmitClue1(ws, room, player, msg);
        break;

      case 'lock_pin':
        await this.handleLockPin(ws, room, player, msg);
        break;

      case 'submit_clue2':
        await this.handleSubmitClue2(ws, room, player, msg);
        break;

      case 'next_round':
        await this.handleNextRound(room, player);
        break;

      case 'play_again':
        if (player.isHost && (room.phase === 'GAME_OVER' || room.phase === 'REVEAL')) {
          await this.resetToLobbyOrRematch(room, Boolean(msg.immediate));
        }
        break;

      default:
        break;
    }
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    const room = await this.ensureLoaded();
    if (!room) return;
    this.syncConnectionFlags();
    await this.persist();
    this.broadcastSnapshots();
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.webSocketClose(ws);
  }

  async alarm(): Promise<void> {
    const room = await this.ensureLoaded();
    if (!room || !room.currentRound) return;
    const round = room.currentRound;
    if (!round.phaseEndsAt || Date.now() < round.phaseEndsAt - 200) {
      return;
    }

    if (round.phase === 'PICK_CLUE_1') {
      // Idempotent timeout: missed turn -> award 0 and reveal/advance
      round.missedTurnReason = `${this.getPlayerName(room, round.giverId)} ran out of time for Clue 1.`;
      round.targetCoord = round.targetCoord || round.candidates[0] || 'E08';
      this.scoreAndReveal(room);
      await this.persist();
      this.broadcastSnapshots();
      return;
    }

    if (round.phase === 'GUESS_1') {
      await this.advanceFromGuess1(room);
      return;
    }

    if (round.phase === 'CLUE_2') {
      // Timeout on Clue 2 -> No extra clue, still allow Pin 2!
      round.clue2Skipped = true;
      round.clue2 = null;
      await this.enterGuess2(room);
      return;
    }

    if (round.phase === 'GUESS_2') {
      this.scoreAndReveal(room);
      await this.persist();
      this.broadcastSnapshots();
    }
  }

  private async handleJoin(ws: WebSocket, room: RoomState, msg: Record<string, unknown>): Promise<void> {
    const rawName = String(msg.name || '').trim().slice(0, 18);
    const resumeToken = typeof msg.token === 'string' ? msg.token : null;
    const wantHost = Boolean(msg.asHost);

    // 1. Reconnect by token
    if (resumeToken) {
      const existing = room.players.find((p) => p.token === resumeToken && !p.isBot);
      if (existing) {
        ws.serializeAttachment({ playerId: existing.id } satisfies SocketAttachment);
        this.syncConnectionFlags();
        await this.persist();
        ws.send(
          JSON.stringify({
            type: 'joined',
            playerId: existing.id,
            token: existing.token,
            code: room.code,
          })
        );
        this.broadcastSnapshots();
        return;
      }
    }

    if (room.players.length >= MAX_PLAYERS) {
      this.sendError(ws, 'This room is full (12 players max).');
      return;
    }

    const name = rawName || (wantHost && room.players.length === 0 ? 'Host' : `Player ${room.players.length + 1}`);
    const isHost = room.players.filter((p) => !p.isBot).length === 0;
    const idx = room.players.length;
    const newPlayer: InternalPlayer = {
      id: randomId('p_'),
      token: randomId('t_'),
      name,
      shape: PIN_SHAPES[idx % PIN_SHAPES.length],
      accent: PIN_ACCENTS[idx % PIN_ACCENTS.length],
      score: 0,
      isHost,
      isBot: false,
      connected: true,
      spectator: room.phase !== 'LOBBY',
    };

    room.players.push(newPlayer);
    ws.serializeAttachment({ playerId: newPlayer.id } satisfies SocketAttachment);
    this.syncConnectionFlags();
    await this.persist();

    ws.send(
      JSON.stringify({
        type: 'joined',
        playerId: newPlayer.id,
        token: newPlayer.token,
        code: room.code,
      })
    );
    this.broadcastSnapshots();
  }

  private addBotPlayer(room: RoomState): void {
    const usedNames = new Set(room.players.map((p) => p.name));
    const botName = BOT_NAMES.find((n) => !usedNames.has(n)) || `Bot ${room.players.length + 1}`;
    const idx = room.players.length;
    room.players.push({
      id: randomId('bot_'),
      token: '',
      name: botName,
      shape: PIN_SHAPES[idx % PIN_SHAPES.length],
      accent: PIN_ACCENTS[idx % PIN_ACCENTS.length],
      score: 0,
      isHost: false,
      isBot: true,
      connected: true,
      spectator: false,
    });
  }

  private async startMatch(room: RoomState): Promise<void> {
    const activePlayers = room.players.filter((p) => !p.spectator);
    activePlayers.forEach((p) => {
      p.score = 0;
      p.spectator = false;
    });

    const humanPlayers = activePlayers.filter((p) => !p.isBot);
    room.isDuoCoop = activePlayers.length === 2 && humanPlayers.length === 2;
    room.duoTeamScore = 0;
    room.gallery = [];
    room.usedClues = [];
    room.usedTargets = [];

    // Build fair giver queue: humans take turns; in Duo Co-op 4 rounds (2 each)
    const queue: string[] = [];
    if (room.isDuoCoop) {
      queue.push(humanPlayers[0].id, humanPlayers[1].id, humanPlayers[0].id, humanPlayers[1].id);
      room.duoMaxScore = 20;
    } else {
      const givers = humanPlayers.length > 0 ? humanPlayers : activePlayers;
      const rotations = room.settings.matchLength === 'classic' && givers.length <= 5 ? 2 : 1;
      for (let r = 0; r < rotations; r++) {
        for (const p of givers) {
          queue.push(p.id);
        }
      }
      // Guarantee at least 4 rounds for a satisfying match
      let extraIdx = 0;
      while (queue.length < 4 && givers.length > 0) {
        queue.push(givers[extraIdx % givers.length].id);
        extraIdx++;
      }
      // Cap at 10 rounds max so sessions stay crisp
      if (queue.length > 10) queue.length = 10;
    }

    room.giverQueue = queue;
    await this.beginNextRound(room);
  }

  private async beginNextRound(room: RoomState): Promise<void> {
    const nextIndex = room.gallery.length;
    if (nextIndex >= room.giverQueue.length) {
      room.phase = 'GAME_OVER';
      room.currentRound = null;
      await this.ctx.storage.deleteAlarm();
      await this.persist();
      this.broadcastSnapshots();
      return;
    }

    const giverId = room.giverQueue[nextIndex];
    const giver = room.players.find((p) => p.id === giverId);
    const totalRounds = room.giverQueue.length;
    const roundNumber = nextIndex + 1;
    const roundId = ++room.roundSeq;

    const eligibleGuesserIds = room.players
      .filter((p) => !p.spectator && p.id !== giverId)
      .map((p) => p.id);

    const avoidTargets = new Set(room.usedTargets);
    const candidates = pickFourCandidates(avoidTargets, roundId);
    const showFreshPrompts = room.settings.freshClues && roundNumber % 2 === 0;
    const promptOptions = showFreshPrompts ? pickTwoPrompts(new Set(room.usedPrompts)) : null;

    const endsAt = room.settings.timed ? Date.now() + PHASE_TIMERS_MS.PICK_CLUE_1 : null;

    const round: InternalRound = {
      roundId,
      roundNumber,
      totalRounds,
      isFinale: roundNumber === totalRounds,
      giverId,
      phase: 'PICK_CLUE_1',
      phaseEndsAt: endsAt,
      candidates,
      targetCoord: null,
      promptOptions,
      chosenPrompt: null,
      clue1: null,
      clue2: null,
      clue2Skipped: false,
      eligibleGuesserIds,
      pin1ByPlayer: {},
      pin2ByPlayer: {},
      scores: [],
      giverFraction: null,
      biggestMoveText: null,
      scored: false,
    };

    room.currentRound = round;
    room.phase = 'PICK_CLUE_1';

    // If giver is a bot, auto-pick from curated clues immediately
    if (giver?.isBot) {
      const curated = CURATED_CLUES[roundId % CURATED_CLUES.length];
      round.targetCoord = curated.coord;
      round.clue1 = curated.clue1;
      round.studioNote = curated.studioNote;
      room.usedTargets.push(curated.coord);
      room.usedClues.push(curated.clue1);
      await this.enterGuess1(room);
      return;
    }

    if (endsAt) {
      await this.ctx.storage.setAlarm(endsAt);
    } else {
      await this.ctx.storage.deleteAlarm();
    }

    await this.persist();
    this.broadcastSnapshots();
  }

  private async handleSubmitClue1(
    ws: WebSocket,
    room: RoomState,
    player: InternalPlayer,
    msg: Record<string, unknown>
  ): Promise<void> {
    const round = room.currentRound;
    if (!round || round.phase !== 'PICK_CLUE_1' || round.giverId !== player.id) return;

    const targetCoord = String(msg.targetCoord || '').toUpperCase();
    const validTarget = getSwatchByCoord(targetCoord);
    if (!validTarget) {
      this.sendError(ws, 'Pick a valid color swatch first.');
      return;
    }
    if (room.settings.clueRules === 'standard' && !round.candidates.includes(targetCoord)) {
      this.sendError(ws, 'Choose one of your 4 swatch card colors.');
      return;
    }

    const validation = validateClue(String(msg.clue1 || ''), 1, room.settings.clueRules, room.usedClues);
    if (!validation.valid) {
      this.sendError(ws, validation.hardError || 'Please enter a valid 1-word clue.');
      return;
    }

    const chosenPrompt = typeof msg.chosenPrompt === 'string' && msg.chosenPrompt.trim() ? msg.chosenPrompt.trim() : null;
    round.targetCoord = targetCoord;
    round.clue1 = validation.cleaned;
    round.chosenPrompt = chosenPrompt;
    room.usedTargets.push(targetCoord);
    room.usedClues.push(validation.cleaned);
    if (chosenPrompt) room.usedPrompts.push(chosenPrompt);

    await this.enterGuess1(room);
  }

  private async enterGuess1(room: RoomState): Promise<void> {
    const round = room.currentRound;
    if (!round || !round.targetCoord) return;

    round.phase = 'GUESS_1';
    room.phase = 'GUESS_1';
    round.phaseEndsAt = room.settings.timed ? Date.now() + PHASE_TIMERS_MS.GUESS_1 : null;

    // Auto-place Studio Bot Pin 1s
    for (const gid of round.eligibleGuesserIds) {
      const p = room.players.find((pl) => pl.id === gid);
      if (p?.isBot) {
        round.pin1ByPlayer[gid] = generateBotGuess(round.targetCoord, 1);
      }
    }

    if (this.allEligibleLocked(round, 1)) {
      await this.advanceFromGuess1(room);
      return;
    }

    if (round.phaseEndsAt) {
      await this.ctx.storage.setAlarm(round.phaseEndsAt);
    } else {
      await this.ctx.storage.deleteAlarm();
    }

    await this.persist();
    this.broadcastSnapshots();
  }

  private async handleLockPin(
    ws: WebSocket,
    room: RoomState,
    player: InternalPlayer,
    msg: Record<string, unknown>
  ): Promise<void> {
    const round = room.currentRound;
    if (!round) return;
    if (!round.eligibleGuesserIds.includes(player.id)) return;

    const coord = String(msg.coord || '').toUpperCase();
    if (!getSwatchByCoord(coord)) {
      this.sendError(ws, 'Invalid swatch coordinate.');
      return;
    }

    if (round.phase === 'GUESS_1') {
      if (round.pin1ByPlayer[player.id]) return; // idempotent lock
      round.pin1ByPlayer[player.id] = coord;
      if (this.allEligibleLocked(round, 1)) {
        await this.advanceFromGuess1(room);
      } else {
        await this.persist();
        this.broadcastSnapshots();
      }
      return;
    }

    if (round.phase === 'GUESS_2') {
      if (round.pin2ByPlayer[player.id]) return;
      if (round.pin1ByPlayer[player.id] === coord) {
        this.sendError(ws, 'Place Pin 2 on a different swatch from your Pin 1!');
        return;
      }
      round.pin2ByPlayer[player.id] = coord;
      if (this.allEligibleLocked(round, 2)) {
        this.scoreAndReveal(room);
        await this.ctx.storage.deleteAlarm();
        await this.persist();
        this.broadcastSnapshots();
      } else {
        await this.persist();
        this.broadcastSnapshots();
      }
    }
  }

  private allEligibleLocked(round: InternalRound, pinNum: 1 | 2): boolean {
    const map = pinNum === 1 ? round.pin1ByPlayer : round.pin2ByPlayer;
    return round.eligibleGuesserIds.every((id) => Boolean(map[id]));
  }

  private async advanceFromGuess1(room: RoomState): Promise<void> {
    const round = room.currentRound;
    if (!round) return;

    const giver = room.players.find((p) => p.id === round.giverId);
    round.phase = 'CLUE_2';
    room.phase = 'CLUE_2';
    round.phaseEndsAt = room.settings.timed ? Date.now() + PHASE_TIMERS_MS.CLUE_2 : null;

    if (giver?.isBot) {
      const curated = CURATED_CLUES.find((c) => c.coord === round.targetCoord && c.clue1 === round.clue1);
      round.clue2 = curated ? curated.clue2 : null;
      round.clue2Skipped = !curated;
      await this.enterGuess2(room);
      return;
    }

    if (round.phaseEndsAt) {
      await this.ctx.storage.setAlarm(round.phaseEndsAt);
    } else {
      await this.ctx.storage.deleteAlarm();
    }

    await this.persist();
    this.broadcastSnapshots();
  }

  private async handleSubmitClue2(
    ws: WebSocket,
    room: RoomState,
    player: InternalPlayer,
    msg: Record<string, unknown>
  ): Promise<void> {
    const round = room.currentRound;
    if (!round || round.phase !== 'CLUE_2' || round.giverId !== player.id) return;

    const skip = Boolean(msg.skip);
    if (skip) {
      round.clue2 = null;
      round.clue2Skipped = true;
      await this.enterGuess2(room);
      return;
    }

    const validation = validateClue(String(msg.clue2 || ''), 2, room.settings.clueRules, room.usedClues);
    if (!validation.valid) {
      this.sendError(ws, validation.hardError || 'Enter up to 2 words or tap No Extra Clue.');
      return;
    }

    round.clue2 = validation.cleaned;
    round.clue2Skipped = false;
    room.usedClues.push(validation.cleaned);
    await this.enterGuess2(room);
  }

  private async enterGuess2(room: RoomState): Promise<void> {
    const round = room.currentRound;
    if (!round || !round.targetCoord) return;

    round.phase = 'GUESS_2';
    room.phase = 'GUESS_2';
    round.phaseEndsAt = room.settings.timed ? Date.now() + PHASE_TIMERS_MS.GUESS_2 : null;

    // Auto-place Studio Bot Pin 2s
    for (const gid of round.eligibleGuesserIds) {
      const p = room.players.find((pl) => pl.id === gid);
      if (p?.isBot) {
        round.pin2ByPlayer[gid] = generateBotGuess(round.targetCoord, 2, round.pin1ByPlayer[gid]);
      }
    }

    if (this.allEligibleLocked(round, 2)) {
      this.scoreAndReveal(room);
      await this.ctx.storage.deleteAlarm();
      await this.persist();
      this.broadcastSnapshots();
      return;
    }

    if (round.phaseEndsAt) {
      await this.ctx.storage.setAlarm(round.phaseEndsAt);
    } else {
      await this.ctx.storage.deleteAlarm();
    }

    await this.persist();
    this.broadcastSnapshots();
  }

  private scoreAndReveal(room: RoomState): void {
    const round = room.currentRound;
    if (!round || round.scored || !round.targetCoord) return;

    round.scored = true;
    round.phase = 'REVEAL';
    room.phase = 'REVEAL';
    round.phaseEndsAt = null;

    const targetCoord = round.targetCoord;
    const targetSwatch = getSwatchByCoord(targetCoord);

    let inFramePins = 0;
    const breakdown: RoundScoreBreakdown[] = [];
    let bestMover: { name: string; delta: number } | null = null;
    let bestGuesserName: string | null = null;
    let bestGuesserPts = -1;

    for (const gid of round.eligibleGuesserIds) {
      const p = room.players.find((pl) => pl.id === gid);
      if (!p) continue;
      const p1 = round.pin1ByPlayer[gid];
      const p2 = round.pin2ByPlayer[gid];
      const p1Pts = scorePin(p1, targetCoord);
      const p2Pts = scorePin(p2, targetCoord);
      if (p1 && chebyshevDistance(p1, targetCoord) <= 1) inFramePins++;
      if (p2 && chebyshevDistance(p2, targetCoord) <= 1) inFramePins++;

      const totalDelta = p1Pts + p2Pts;
      p.score += totalDelta;
      if (room.isDuoCoop) {
        room.duoTeamScore += totalDelta;
      }

      let improvedBy = 0;
      if (p1 && p2) {
        const d1 = chebyshevDistance(p1, targetCoord);
        const d2 = chebyshevDistance(p2, targetCoord);
        improvedBy = Math.max(0, d1 - d2);
        if (improvedBy > 0 && (!bestMover || improvedBy > bestMover.delta)) {
          bestMover = { name: p.name, delta: improvedBy };
        }
      }

      if (totalDelta > bestGuesserPts) {
        bestGuesserPts = totalDelta;
        bestGuesserName = p.name;
      }

      breakdown.push({
        playerId: p.id,
        playerName: p.name,
        shape: p.shape,
        accent: p.accent,
        isGiver: false,
        pin1Coord: p1,
        pin1Pts: p1Pts,
        pin2Coord: p2,
        pin2Pts: p2Pts,
        giverPts: 0,
        totalDelta,
        improvedBy,
      });
    }

    const giver = room.players.find((pl) => pl.id === round.giverId);
    const maxPins = 2 * round.eligibleGuesserIds.length;
    const giverPts =
      round.missedTurnReason || room.isDuoCoop
        ? 0
        : computeNormalizedGiverScore(inFramePins, round.eligibleGuesserIds.length);
    if (giver) {
      giver.score += giverPts;
      breakdown.unshift({
        playerId: giver.id,
        playerName: giver.name,
        shape: giver.shape,
        accent: giver.accent,
        isGiver: true,
        pin1Pts: 0,
        pin2Pts: 0,
        giverPts,
        totalDelta: giverPts,
      });
    }

    round.scores = breakdown;
    round.giverFraction = `${inFramePins}/${maxPins} pins in 3×3 frame`;
    round.biggestMoveText = bestMover
      ? `Biggest pivot: ${bestMover.name} moved ${bestMover.delta} cell${bestMover.delta > 1 ? 's' : ''} closer on Pin 2!`
      : null;

    room.gallery.push({
      roundNumber: round.roundNumber,
      giverName: giver?.name || 'Cue Giver',
      targetCoord,
      targetHex: targetSwatch?.hex || '#C84B31',
      clue1: round.clue1 || '(Timed Out)',
      clue2: round.clue2,
      promptTag: round.chosenPrompt,
      studioNote: round.studioNote,
      bestGuesser: bestGuesserPts > 0 ? bestGuesserName : null,
      bestPoints: Math.max(0, bestGuesserPts),
      inFrameFraction: round.giverFraction,
    });
  }

  private async handleNextRound(room: RoomState, player: InternalPlayer): Promise<void> {
    if (room.phase !== 'REVEAL') return;
    if (!player.isHost && room.currentRound?.giverId !== player.id) return;
    await this.beginNextRound(room);
  }

  private async resetToLobbyOrRematch(room: RoomState, immediate: boolean): Promise<void> {
    room.players.forEach((p) => {
      p.score = 0;
      p.spectator = false;
    });
    room.currentRound = null;
    room.gallery = [];
    room.duoTeamScore = 0;
    // Carry recent clues into one rematch for Fresh Clues repeat awareness (cap at 24)
    room.usedClues = room.usedClues.slice(-24);
    await this.ctx.storage.deleteAlarm();
    if (immediate && room.players.length >= 2) {
      await this.startMatch(room);
    } else {
      room.phase = 'LOBBY';
      await this.persist();
      this.broadcastSnapshots();
    }
  }

  private getPlayerName(room: RoomState, playerId: string): string {
    return room.players.find((p) => p.id === playerId)?.name || 'Player';
  }

  private buildSnapshotFor(room: RoomState, viewerId: string | null): ClientRoomSnapshot {
    const r = room.currentRound;
    let roundSnap: RoundSnapshot | null = null;

    if (r) {
      const isGiver = viewerId === r.giverId;
      const isReveal = r.phase === 'REVEAL';
      const showPin1All = r.phase === 'CLUE_2' || r.phase === 'GUESS_2' || r.phase === 'REVEAL';

      const toPins = (map: Record<string, string>, pinNumber: 1 | 2): PinPlacement[] => {
        const out: PinPlacement[] = [];
        for (const [pid, coord] of Object.entries(map)) {
          const pl = room.players.find((x) => x.id === pid);
          if (!pl) continue;
          out.push({
            playerId: pid,
            playerName: pl.name,
            shape: pl.shape,
            accent: pl.accent,
            coord,
            pinNumber,
          });
        }
        return out;
      };

      roundSnap = {
        roundId: r.roundId,
        roundNumber: r.roundNumber,
        totalRounds: r.totalRounds,
        isFinale: r.isFinale,
        giverId: r.giverId,
        giverName: this.getPlayerName(room, r.giverId),
        phase: r.phase,
        phaseEndsAt: r.phaseEndsAt,
        candidates: isGiver && r.phase === 'PICK_CLUE_1' ? r.candidates : null,
        targetCoord: isGiver || isReveal ? r.targetCoord : null,
        promptOptions: isGiver && r.phase === 'PICK_CLUE_1' ? r.promptOptions : null,
        chosenPrompt: isGiver || isReveal ? r.chosenPrompt : null,
        clue1: r.clue1,
        clue2: r.clue2,
        clue2Skipped: r.clue2Skipped,
        pin1LockedCount: Object.keys(r.pin1ByPlayer).length,
        pin2LockedCount: Object.keys(r.pin2ByPlayer).length,
        eligibleGuesserCount: r.eligibleGuesserIds.length,
        myPin1: viewerId ? r.pin1ByPlayer[viewerId] || null : null,
        myPin2: viewerId ? r.pin2ByPlayer[viewerId] || null : null,
        revealedPin1s: showPin1All ? toPins(r.pin1ByPlayer, 1) : [],
        revealedPin2s: isReveal ? toPins(r.pin2ByPlayer, 2) : [],
        scores: isReveal ? r.scores : [],
        giverFraction: isReveal ? r.giverFraction : null,
        biggestMoveText: isReveal ? r.biggestMoveText : null,
        missedTurnReason: isReveal ? r.missedTurnReason : null,
      };
    }

    return {
      code: room.code,
      isDuoCoop: room.isDuoCoop,
      duoTeamScore: room.duoTeamScore,
      duoMaxScore: room.duoMaxScore,
      settings: room.settings,
      phase: room.phase,
      players: room.players.map(({ token: _t, ...pub }) => pub),
      usedClues: room.usedClues.slice(-30),
      round: roundSnap,
      gallery: room.gallery,
      selfId: viewerId,
      serverNow: Date.now(),
    };
  }

  private broadcastSnapshots(): void {
    if (!this.room) return;
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment() as SocketAttachment | null;
      const snap = this.buildSnapshotFor(this.room, att?.playerId || null);
      try {
        ws.send(JSON.stringify({ type: 'state', state: snap }));
      } catch {
        // ignore closed sockets
      }
    }
  }

  private sendError(ws: WebSocket, message: string): void {
    try {
      ws.send(JSON.stringify({ type: 'error', message }));
    } catch {
      // ignore
    }
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // POST /api/rooms -> create new 4-letter room code
    if (url.pathname === '/api/rooms' && request.method === 'POST') {
      const code = generateRoomCode();
      const id = env.GAME_ROOM.idFromName(code);
      const stub = env.GAME_ROOM.get(id);
      const resp = await stub.fetch(
        new Request('https://room.internal/init', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code }),
        })
      );
      const data = (await resp.json()) as { code: string };
      return Response.json({ ok: true, code: data.code });
    }

    // GET /api/rooms/:code -> check room status
    const statusMatch = url.pathname.match(/^\/api\/rooms\/([A-Za-z0-9]{4,6})$/);
    if (statusMatch && request.method === 'GET') {
      const code = statusMatch[1].toUpperCase();
      const id = env.GAME_ROOM.idFromName(code);
      const stub = env.GAME_ROOM.get(id);
      return stub.fetch(new Request('https://room.internal/status', { method: 'GET' }));
    }

    // GET /api/room/:code/ws -> upgrade WebSocket to Durable Object
    const wsMatch = url.pathname.match(/^\/api\/room\/([A-Za-z0-9]{4,6})\/ws$/);
    if (wsMatch) {
      const code = wsMatch[1].toUpperCase();
      const id = env.GAME_ROOM.idFromName(code);
      const stub = env.GAME_ROOM.get(id);
      return stub.fetch(request);
    }

    // Serve static frontend assets
    return env.ASSETS.fetch(request);
  },
};
