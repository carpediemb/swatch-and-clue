import { Swatch } from './types';

export const ROWS = 12;
export const COLS = 20;
export const ROW_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'] as const;

// Perceptually spaced hue angles (degrees in OKLCH) across 20 columns:
// Crimson -> Coral -> Terracotta -> Amber -> Marigold -> Lemon -> Lime -> Leaf ->
// Emerald -> Pine -> Teal -> Lagoon -> Sky -> Cerulean -> Cobalt -> Indigo ->
// Violet -> Orchid -> Magenta -> Rose
const COL_HUES: number[] = [
  16, 30, 44, 58, 74, 92, 112, 132, 152, 170,
  190, 210, 230, 250, 268, 286, 306, 326, 344, 359,
];

const COL_HUE_FAMILIES: string[] = [
  'Crimson Red',
  'Vermilion',
  'Tangerine',
  'Warm Ochre',
  'Marigold',
  'Sun Yellow',
  'Chartreuse',
  'Fresh Lime',
  'Botanical Green',
  'Mint Emerald',
  'Seafoam Teal',
  'Lagoon Cyan',
  'Sky Blue',
  'Cerulean',
  'Cobalt Blue',
  'Indigo',
  'Royal Violet',
  'Orchid Purple',
  'Berry Magenta',
  'Rose Pink',
];

// 12 rows from sunlit pastel (Row A) through crisp studio saturation (D..H) to rich deep shades (I..L)
const ROW_SPECS: Array<{ L: number; targetC: number; toneLabel: string }> = [
  { L: 0.915, targetC: 0.068, toneLabel: 'Airy Tint' },
  { L: 0.860, targetC: 0.108, toneLabel: 'Soft Pastel' },
  { L: 0.800, targetC: 0.145, toneLabel: 'Light Wash' },
  { L: 0.740, targetC: 0.175, toneLabel: 'Bright Studio' },
  { L: 0.675, targetC: 0.195, toneLabel: 'Crisp Midtone' },
  { L: 0.610, targetC: 0.198, toneLabel: 'Rich Vivid' },
  { L: 0.545, targetC: 0.185, toneLabel: 'Bold Pigment' },
  { L: 0.485, targetC: 0.165, toneLabel: 'Warm Deep' },
  { L: 0.425, targetC: 0.142, toneLabel: 'Studio Dark' },
  { L: 0.365, targetC: 0.118, toneLabel: 'Velvet Shade' },
  { L: 0.305, targetC: 0.095, toneLabel: 'Deep Shadow' },
  { L: 0.245, targetC: 0.072, toneLabel: 'Midnight Ink' },
];

// Exact OKLCH -> Oklab -> linear sRGB conversion (Bjorn Ottosson's specification)
function oklchToLinearRgb(L: number, C: number, hDeg: number): [number, number, number] {
  const hRad = (hDeg * Math.PI) / 180;
  const a = C * Math.cos(hRad);
  const b = C * Math.sin(hRad);

  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.2914855480 * b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const r = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const bl = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;
  return [r, g, bl];
}

function inGamut(rgb: [number, number, number]): boolean {
  return rgb[0] >= 0 && rgb[0] <= 1 && rgb[1] >= 0 && rgb[1] <= 1 && rgb[2] >= 0 && rgb[2] <= 1;
}

function linearToSrgbByte(c: number): number {
  const clamped = Math.max(0, Math.min(1, c));
  const v = clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  return Math.round(Math.max(0, Math.min(1, v)) * 255);
}

function oklchToSafeSrgb(L: number, targetC: number, hDeg: number): {
  r: number;
  g: number;
  b: number;
  hex: string;
  actualC: number;
} {
  let lo = 0;
  let hi = targetC;
  let bestC = targetC;
  let rgb = oklchToLinearRgb(L, targetC, hDeg);

  if (!inGamut(rgb)) {
    // Binary search max in-gamut chroma preserving exact perceived lightness and hue
    for (let i = 0; i < 18; i++) {
      const mid = (lo + hi) * 0.5;
      const test = oklchToLinearRgb(L, mid, hDeg);
      if (inGamut(test)) {
        lo = mid;
        bestC = mid;
        rgb = test;
      } else {
        hi = mid;
      }
    }
    // Pull 3% inside boundary for crisp anti-clipping smoothness
    bestC = lo * 0.97;
    rgb = oklchToLinearRgb(L, bestC, hDeg);
  }

  const r = linearToSrgbByte(rgb[0]);
  const g = linearToSrgbByte(rgb[1]);
  const b = linearToSrgbByte(rgb[2]);
  const hex =
    '#' +
    [r, g, b]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
  return { r, g, b, hex, actualC: bestC };
}

export function coordFor(row: number, col: number): string {
  return `${ROW_LABELS[row]}${String(col + 1).padStart(2, '0')}`;
}

function buildPalette(): Swatch[] {
  const swatches: Swatch[] = [];
  let id = 0;
  for (let row = 0; row < ROWS; row++) {
    const spec = ROW_SPECS[row];
    for (let col = 0; col < COLS; col++) {
      const hue = COL_HUES[col];
      // Slight gentle warm-yellow lightness boost on sunny columns so yellow stays vivid instead of olive
      const yellowBoost = col >= 4 && col <= 6 && row >= 1 && row <= 5 ? 0.045 : 0;
      const L = Math.min(0.95, spec.L + yellowBoost);
      const { r, g, b, hex, actualC } = oklchToSafeSrgb(L, spec.targetC, hue);
      swatches.push({
        id: id++,
        row,
        col,
        coord: coordFor(row, col),
        hex,
        r,
        g,
        b,
        okL: L,
        okC: actualC,
        okH: hue,
        hueFamily: COL_HUE_FAMILIES[col],
        toneLabel: spec.toneLabel,
      });
    }
  }
  return swatches;
}

export const PALETTE: Swatch[] = buildPalette();

const COORD_MAP = new Map<string, Swatch>(PALETTE.map((s) => [s.coord, s]));

export function getSwatch(row: number, col: number): Swatch | undefined {
  if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return undefined;
  return PALETTE[row * COLS + col];
}

export function getSwatchByCoord(coord: string | null | undefined): Swatch | undefined {
  if (!coord) return undefined;
  return COORD_MAP.get(coord.toUpperCase());
}

export function isLightHex(hex: string): boolean {
  const s = getSwatchByCoord(hex);
  if (s) return s.okL > 0.68;
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b > 165;
}

export function chebyshevDistance(coordA: string, coordB: string): number {
  const a = getSwatchByCoord(coordA);
  const b = getSwatchByCoord(coordB);
  if (!a || !b) return 999;
  return Math.max(Math.abs(a.row - b.row), Math.abs(a.col - b.col));
}

export function scorePin(pinCoord: string | null | undefined, targetCoord: string): number {
  if (!pinCoord) return 0;
  const d = chebyshevDistance(pinCoord, targetCoord);
  if (d === 0) return 3;
  if (d === 1) return 2;
  if (d === 2) return 1;
  return 0;
}

export function computeNormalizedGiverScore(inFramePins: number, eligibleGuessers: number): number {
  if (eligibleGuessers <= 0) return 0;
  const maxPossible = 2 * eligibleGuessers;
  return Math.min(4, Math.max(0, Math.round((4 * inFramePins) / maxPossible)));
}

/** Pick 4 visually distinct candidate swatches across 4 hue/lightness quadrants */
export function pickFourCandidates(avoidCoords: Set<string>, seedOffset = 0): string[] {
  const quadrants: Array<{ rMin: number; rMax: number; cMin: number; cMax: number }> = [
    { rMin: 1, rMax: 5, cMin: 0, cMax: 9 },
    { rMin: 1, rMax: 5, cMin: 10, cMax: 19 },
    { rMin: 6, rMax: 10, cMin: 0, cMax: 9 },
    { rMin: 6, rMax: 10, cMin: 10, cMax: 19 },
  ];

  const chosen: string[] = [];
  for (let qi = 0; qi < quadrants.length; qi++) {
    const q = quadrants[qi];
    const pool: Swatch[] = [];
    for (let r = q.rMin; r <= q.rMax; r++) {
      for (let c = q.cMin; c <= q.cMax; c++) {
        const sw = getSwatch(r, c);
        if (sw && !avoidCoords.has(sw.coord)) {
          pool.push(sw);
        }
      }
    }
    const source = pool.length > 0 ? pool : PALETTE;
    const idx = Math.floor(Math.random() * source.length + seedOffset) % source.length;
    chosen.push(source[idx].coord);
  }
  return chosen;
}

/** Generate a realistic studio bot guess around a target swatch */
export function generateBotGuess(
  targetCoord: string,
  pinNumber: 1 | 2,
  avoidCoord?: string | null
): string {
  const target = getSwatchByCoord(targetCoord);
  if (!target) return 'F10';

  // Pin 1 spreads 0..3 cells away; Pin 2 tightens 0..2 cells away
  const maxRadius = pinNumber === 1 ? 3 : 2;
  for (let attempt = 0; attempt < 20; attempt++) {
    // Triangular distribution biased closer to center
    const dr = Math.round((Math.random() - Math.random()) * maxRadius);
    const dc = Math.round((Math.random() - Math.random()) * maxRadius);
    const nr = Math.max(0, Math.min(ROWS - 1, target.row + dr));
    const nc = Math.max(0, Math.min(COLS - 1, target.col + dc));
    const coord = coordFor(nr, nc);
    if (coord !== avoidCoord) return coord;
  }
  const fallbackRow = (target.row + 1) % ROWS;
  return coordFor(fallbackRow, target.col);
}
