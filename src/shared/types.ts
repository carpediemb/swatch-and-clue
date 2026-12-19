export type GameMode = 'home' | 'solo' | 'passplay' | 'host_lobby' | 'join' | 'multiplayer';

export type MatchLength = 'quick' | 'classic';
export type ClueRuleMode = 'standard' | 'relaxed';

export type PinShape =
  | 'circle'
  | 'diamond'
  | 'triangle'
  | 'star'
  | 'square'
  | 'hex'
  | 'shield'
  | 'heart'
  | 'pentagon'
  | 'ring'
  | 'cross'
  | 'drop';

export const PIN_SHAPES: PinShape[] = [
  'circle',
  'diamond',
  'triangle',
  'star',
  'square',
  'hex',
  'shield',
  'heart',
  'pentagon',
  'ring',
  'cross',
  'drop',
];

export const PIN_ACCENTS: string[] = [
  '#1F2421',
  '#B83B28',
  '#1E5F58',
  '#9A6314',
  '#3D3A7A',
  '#8C2F5B',
  '#2F5D3A',
  '#235789',
  '#7A4419',
  '#4A3B5C',
  '#1F5E7A',
  '#6B3E26',
];

export interface Swatch {
  id: number;
  row: number; // 0..11 (A..L)
  col: number; // 0..19 (01..20)
  coord: string; // e.g. "D14"
  hex: string;
  r: number;
  g: number;
  b: number;
  okL: number;
  okC: number;
  okH: number;
  hueFamily: string;
  toneLabel: string;
}

export interface RoomSettings {
  matchLength: MatchLength;
  clueRules: ClueRuleMode;
  timed: boolean;
  freshClues: boolean;
}

export type RoundPhase =
  | 'LOBBY'
  | 'PICK_CLUE_1'
  | 'GUESS_1'
  | 'CLUE_2'
  | 'GUESS_2'
  | 'REVEAL'
  | 'GAME_OVER';

export interface PlayerInfo {
  id: string;
  name: string;
  shape: PinShape;
  accent: string;
  score: number;
  isHost: boolean;
  isBot: boolean;
  connected: boolean;
  spectator: boolean;
}

export interface PinPlacement {
  playerId: string;
  playerName: string;
  shape: PinShape;
  accent: string;
  coord: string;
  pinNumber: 1 | 2;
}

export interface RoundScoreBreakdown {
  playerId: string;
  playerName: string;
  shape: PinShape;
  accent: string;
  isGiver: boolean;
  pin1Coord?: string;
  pin1Pts: number;
  pin2Coord?: string;
  pin2Pts: number;
  giverPts: number;
  totalDelta: number;
  improvedBy?: number; // cells closer from pin1 to pin2
}

export interface GalleryEntry {
  roundNumber: number;
  giverName: string;
  targetCoord: string;
  targetHex: string;
  clue1: string;
  clue2: string | null;
  promptTag?: string | null;
  studioNote?: string;
  bestGuesser?: string | null;
  bestPoints: number;
  inFrameFraction?: string;
}

export interface RoundSnapshot {
  roundId: number;
  roundNumber: number;
  totalRounds: number;
  isFinale: boolean;
  giverId: string;
  giverName: string;
  phase: RoundPhase;
  phaseEndsAt: number | null; // epoch ms when timed
  candidates: string[] | null; // visible ONLY to Cue Giver during PICK_CLUE_1
  targetCoord: string | null; // visible to Cue Giver (after pick) and everyone at REVEAL
  promptOptions: string[] | null; // visible ONLY to Cue Giver when Fresh Clues triggers
  chosenPrompt: string | null; // revealed at REVEAL (or shown to giver)
  clue1: string | null;
  clue2: string | null;
  clue2Skipped: boolean;
  pin1LockedCount: number;
  pin2LockedCount: number;
  eligibleGuesserCount: number;
  myPin1: string | null;
  myPin2: string | null;
  revealedPin1s: PinPlacement[];
  revealedPin2s: PinPlacement[];
  scores: RoundScoreBreakdown[];
  giverFraction: string | null;
  biggestMoveText: string | null;
  missedTurnReason?: string | null;
}

export interface ClientRoomSnapshot {
  code: string;
  isDuoCoop: boolean;
  duoTeamScore: number;
  duoMaxScore: number;
  settings: RoomSettings;
  phase: RoundPhase;
  players: PlayerInfo[];
  usedClues: string[];
  round: RoundSnapshot | null;
  gallery: GalleryEntry[];
  selfId: string | null;
  serverNow: number;
}
