import { ClueRuleMode } from './types';

const BANNED_COLOR_WORDS = new Set([
  'red',
  'reds',
  'blue',
  'blues',
  'green',
  'greens',
  'yellow',
  'yellows',
  'orange',
  'oranges',
  'purple',
  'purples',
  'violet',
  'pink',
  'pinks',
  'brown',
  'browns',
  'black',
  'white',
  'gray',
  'grey',
  'light',
  'lighter',
  'dark',
  'darker',
  'pale',
  'paler',
  'bright',
  'brighter',
  'pastel',
  'neon',
  'color',
  'colour',
  'hue',
  'shade',
  'tint',
]);

// Matches coordinate references like D14, A1, L20, "row D", "col 5", "column 12"
const COORD_LEAK_RE =
  /(?:\b[a-l]\s*0?[1-9]\b|\b[a-l]\s*1[0-9]\b|\b[a-l]\s*20\b|\brow\s+[a-l]\b|\bcol(?:umn)?\s+\d{1,2}\b)/i;

export interface ClueValidationResult {
  valid: boolean;
  hardError: string | null;
  warnings: string[];
  cleaned: string;
  wordCount: number;
}

/**
 * Tokenization rule: hyphenated compounds ("sun-faded") count as 1 word.
 * Hard-stops: empty text, >40 chars, coordinate leaks, or exceeding word limit in Standard mode.
 * Soft warnings: basic color words or exact repeat from earlier in the match.
 */
export function validateClue(
  rawInput: string,
  maxWords: 1 | 2,
  rules: ClueRuleMode,
  usedClues: string[]
): ClueValidationResult {
  const cleaned = rawInput.trim().replace(/\s+/g, ' ');
  if (!cleaned) {
    return { valid: false, hardError: null, warnings: [], cleaned: '', wordCount: 0 };
  }

  if (cleaned.length > 40) {
    return {
      valid: false,
      hardError: 'Keep clues under 40 characters.',
      warnings: [],
      cleaned,
      wordCount: cleaned.split(' ').length,
    };
  }

  if (COORD_LEAK_RE.test(cleaned)) {
    return {
      valid: false,
      hardError: 'No board coordinates (like D14 or row D) allowed in clues!',
      warnings: [],
      cleaned,
      wordCount: cleaned.split(' ').length,
    };
  }

  const tokens = cleaned.split(' ').filter(Boolean);
  const wordCount = tokens.length;

  if (rules === 'standard' && wordCount > maxWords) {
    return {
      valid: false,
      hardError:
        maxWords === 1
          ? 'Clue 1 must be 1 word (hyphenated words like "sun-faded" count as 1).'
          : 'Clue 2 can be up to 2 words.',
      warnings: [],
      cleaned,
      wordCount,
    };
  }

  const warnings: string[] = [];

  if (rules === 'standard') {
    const flaggedColors: string[] = [];
    for (const token of tokens) {
      const parts = token.toLowerCase().replace(/[^a-z-]/g, '').split('-');
      for (const p of parts) {
        if (BANNED_COLOR_WORDS.has(p) && !flaggedColors.includes(p)) {
          flaggedColors.push(p);
        }
      }
    }
    if (flaggedColors.length > 0) {
      warnings.push(
        `Heads up: "${flaggedColors.join(', ')}" is a basic color/shade word—consider a real-world object or vibe!`
      );
    }
  }

  const normalizedLower = cleaned.toLowerCase();
  if (usedClues.some((u) => u.toLowerCase() === normalizedLower)) {
    warnings.push(`"${cleaned}" was already used earlier in this session—try a fresh association!`);
  }

  return {
    valid: true,
    hardError: null,
    warnings,
    cleaned,
    wordCount,
  };
}
