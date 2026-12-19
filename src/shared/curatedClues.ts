export interface CuratedClueCard {
  id: string;
  coord: string;
  clue1: string;
  clue2: string;
  category: string;
  studioNote: string;
}

export const FRESH_CLUE_PROMPTS: string[] = [
  'Kitchen',
  'Outdoors',
  'Something You Wear',
  'Childhood Memory',
  'On a Desk',
  'Vacation Postcard',
  'Garden & Flora',
  'Midnight Snack',
  'Vintage Shop',
  'Cozy Home',
];

/**
 * 28 hand-authored studio clue pairs mapped to verified OKLCH coordinates in PALETTE.
 * Used for zero-friction Solo Challenge and optional Studio Bot Cue Giver turns.
 */
export const CURATED_CLUES: CuratedClueCard[] = [
  {
    id: 'matcha',
    coord: 'C08',
    clue1: 'Matcha',
    clue2: 'Oat latte',
    category: 'Kitchen',
    studioNote: 'Creamy ceremonial matcha whisked with steamed oat milk.',
  },
  {
    id: 'terracotta',
    coord: 'H02',
    clue1: 'Terracotta',
    clue2: 'Sunbaked clay',
    category: 'Garden & Flora',
    studioNote: 'Warm earthenware flowerpots lined up on a sunny windowsill.',
  },
  {
    id: 'banana',
    coord: 'C06',
    clue1: 'Banana',
    clue2: 'Ripe peel',
    category: 'Kitchen',
    studioNote: 'Peak-ripeness yellow peel right before the brown spots show up.',
  },
  {
    id: 'denim',
    coord: 'G14',
    clue1: 'Denim',
    clue2: 'Classic jeans',
    category: 'Something You Wear',
    studioNote: 'Well-loved medium-wash indigo jeans after a dozen washes.',
  },
  {
    id: 'sakura',
    coord: 'A20',
    clue1: 'Sakura',
    clue2: 'Spring petal',
    category: 'Garden & Flora',
    studioNote: 'Delicate cherry blossoms drifting across a quiet park path.',
  },
  {
    id: 'merlot',
    coord: 'I01',
    clue1: 'Merlot',
    clue2: 'Candlelit pour',
    category: 'Kitchen',
    studioNote: 'Deep ruby-burgundy swirl in a stemmed wine glass.',
  },
  {
    id: 'flamingo',
    coord: 'C20',
    clue1: 'Flamingo',
    clue2: 'Lawn ornament',
    category: 'Vacation Postcard',
    studioNote: 'Cheery tropical plumage perched beside a lagoon.',
  },
  {
    id: 'avocado',
    coord: 'E08',
    clue1: 'Avocado',
    clue2: 'Fresh guac',
    category: 'Kitchen',
    studioNote: 'Bright mashed avocado with a squeeze of lime.',
  },
  {
    id: 'tangerine',
    coord: 'E03',
    clue1: 'Tangerine',
    clue2: 'Zesty peel',
    category: 'Kitchen',
    studioNote: 'Vibrant citrus rind peeled fresh on a winter morning.',
  },
  {
    id: 'lavender',
    coord: 'C16',
    clue1: 'Lavender',
    clue2: 'Linen sachet',
    category: 'Cozy Home',
    studioNote: 'Soft fragrant blossoms tucked into a dresser drawer.',
  },
  {
    id: 'poolside',
    coord: 'C12',
    clue1: 'Poolside',
    clue2: 'Summer splash',
    category: 'Vacation Postcard',
    studioNote: 'Sunlit swimming pool water shimmering over white tiles.',
  },
  {
    id: 'eggplant',
    coord: 'I17',
    clue1: 'Eggplant',
    clue2: 'Glossy skin',
    category: 'Kitchen',
    studioNote: 'Deep glossy aubergine fresh from the farmers market.',
  },
  {
    id: 'cantaloupe',
    coord: 'C03',
    clue1: 'Cantaloupe',
    clue2: 'Chilled slice',
    category: 'Kitchen',
    studioNote: 'Sweet peachy-melon wedge served at summer brunch.',
  },
  {
    id: 'pine',
    coord: 'I09',
    clue1: 'Evergreen',
    clue2: 'Cabin trail',
    category: 'Outdoors',
    studioNote: 'Dense Pacific Northwest pine needles after rain.',
  },
  {
    id: 'robinegg',
    coord: 'A13',
    clue1: 'Robin',
    clue2: 'Spring nest',
    category: 'Outdoors',
    studioNote: 'Pale sky-tinted eggshell nestled in a quiet hedge.',
  },
  {
    id: 'mustard',
    coord: 'E05',
    clue1: 'Mustard',
    clue2: 'Pretzel dip',
    category: 'Kitchen',
    studioNote: 'Warm golden honey-mustard on a fresh bakery pretzel.',
  },
  {
    id: 'dragonfruit',
    coord: 'E19',
    clue1: 'Dragonfruit',
    clue2: 'Tropical rind',
    category: 'Kitchen',
    studioNote: 'Electric berry-magenta skin of a pitaya fruit.',
  },
  {
    id: 'bubblegum',
    coord: 'C19',
    clue1: 'Bubblegum',
    clue2: 'Arcade machine',
    category: 'Childhood Memory',
    studioNote: 'Classic pink gumball fresh out of a quarter dispenser.',
  },
  {
    id: 'tennis',
    coord: 'C07',
    clue1: 'Wimbledon',
    clue2: 'Fuzzy ball',
    category: 'Outdoors',
    studioNote: 'Fresh canister of chartreuse tennis balls on center court.',
  },
  {
    id: 'peacock',
    coord: 'E11',
    clue1: 'Peacock',
    clue2: 'Tail feather',
    category: 'Outdoors',
    studioNote: 'Iridescent lagoon-teal plume catching afternoon light.',
  },
  {
    id: 'espresso',
    coord: 'K04',
    clue1: 'Espresso',
    clue2: 'Roasted bean',
    category: 'Kitchen',
    studioNote: 'Dark French-roast coffee bean with warm chestnut undertones.',
  },
  {
    id: 'hydrangea',
    coord: 'A15',
    clue1: 'Hydrangea',
    clue2: 'Porch bloom',
    category: 'Garden & Flora',
    studioNote: 'Airy periwinkle flower cluster by a coastal cottage.',
  },
  {
    id: 'cranberry',
    coord: 'G01',
    clue1: 'Cranberry',
    clue2: 'Holiday sauce',
    category: 'Kitchen',
    studioNote: 'Tart jewel-toned berries simmered with orange zest.',
  },
  {
    id: 'cobalt',
    coord: 'G15',
    clue1: 'Porcelain',
    clue2: 'Delft vase',
    category: 'Vintage Shop',
    studioNote: 'Hand-painted cobalt glaze on heirloom ceramics.',
  },
  {
    id: 'mintchip',
    coord: 'A09',
    clue1: 'Gelato',
    clue2: 'Mint scoop',
    category: 'Midnight Snack',
    studioNote: 'Cool pastel mint ice cream waiting for chocolate flecks.',
  },
  {
    id: 'cinnamon',
    coord: 'G03',
    clue1: 'Cinnamon',
    clue2: 'Autumn spice',
    category: 'Kitchen',
    studioNote: 'Warm burnt-sienna bark steeped in hot apple cider.',
  },
  {
    id: 'amethyst',
    coord: 'G16',
    clue1: 'Amethyst',
    clue2: 'Crystal geode',
    category: 'Vintage Shop',
    studioNote: 'Deep royal indigo-violet quartz glistening in candlelight.',
  },
  {
    id: 'butter',
    coord: 'A06',
    clue1: 'Custard',
    clue2: 'Vanilla bean',
    category: 'Kitchen',
    studioNote: 'Soft creamy pastry filling dusted with powdered sugar.',
  },
];

export function pickRandomCuratedDeck(count: number, excludeIds: Set<string> = new Set()): CuratedClueCard[] {
  const fresh = CURATED_CLUES.filter((c) => !excludeIds.has(c.id));
  const source = fresh.length >= count ? [...fresh] : [...CURATED_CLUES];
  for (let i = source.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [source[i], source[j]] = [source[j], source[i]];
  }
  return source.slice(0, count);
}

export function pickTwoPrompts(exclude: Set<string> = new Set()): string[] {
  const pool = FRESH_CLUE_PROMPTS.filter((p) => !exclude.has(p));
  const src = pool.length >= 2 ? [...pool] : [...FRESH_CLUE_PROMPTS];
  for (let i = src.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [src[i], src[j]] = [src[j], src[i]];
  }
  return src.slice(0, 2);
}
