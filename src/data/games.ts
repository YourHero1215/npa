import {
  ArcadeProgress,
  CommunityScoresMap,
  GameId,
  GameMeta,
  StatsMap,
} from '../types/arcade';

export const GAMES: GameMeta[] = [
  // FLIGHT (7)
  {
    id: 'chimney-drop',
    title: 'Chimney Drop',
    category: 'Flight',
    tagline: 'Fly Santa’s sleigh across snowy rooftops and drop gifts down glowing chimneys.',
    rules: 'Press Space or click to drop gifts down smoking chimneys. Missing a chimney or skipping an undelivered house counts as a miss (max 5 misses).',
    controls: 'Click / Tap / Spacebar',
    accentHex: '#D92B2B',
  },
  {
    id: 'aurora-glider',
    title: 'Aurora Glider',
    category: 'Flight',
    tagline: 'Soar through Northern Lights rings while dodging icy mountain peaks.',
    rules: 'Hold or tap Space/Click to boost Santa’s sleigh upward through shimmering aurora hoops. Grazing frost peaks ends the flight.',
    controls: 'Hold / Tap or Spacebar',
    accentHex: '#0B7AD1',
  },
  {
    id: 'turbo-sleigh',
    title: 'Turbo Sleigh Rally',
    category: 'Flight',
    tagline: 'Weave down the snowy skyway grabbing golden sleigh bells and dodging snowdrifts & ice patches.',
    rules: 'Steer Santa’s rocket sleigh left and right to dodge snowdrifts, keep control across slick frozen ice patches, and scoop up golden bells.',
    controls: 'Mouse / Touch or A / D / Arrows',
    accentHex: '#D92B2B',
  },

  {
    id: 'orbit-dash',
    title: 'North Star Orbit',
    category: 'Flight',
    tagline: 'Flip orbital rings around the Christmas Star to snatch golden bells.',
    rules: 'Tap or press Space to switch between inner and outer orbits. Collect gold bells for streak combos and dodge crimson ice meteors.',
    controls: 'Click / Tap / Spacebar',
    accentHex: '#E07A16',
  },
  {
    id: 'sky-hopper',
    title: 'Reindeer Sky Leap',
    category: 'Flight',
    tagline: 'Bounce skyward across frosted pines, snow clouds, and golden chimney springs.',
    rules: 'Guide Rudolph left and right to land on platforms and climb into the starry aurora. Golden springs launch you sky-high.',
    controls: 'Mouse / Touch or A / D / Arrows',
    accentHex: '#0B7AD1',
  },

  // BATTLE

  {
    id: 'toy-turret',
    title: 'Peppermint Turret',
    category: 'Battle',
    tagline: 'Blast waves of invading Frost Goblins guarding the Toy Workshop gate.',
    rules: 'Aim with mouse or touch to swivel the peppermint cannon and fire rapid snow-bolts at approaching goblins and armored yetis.',
    controls: 'Aim & Click / Hold Fire',
    accentHex: '#D92B2B',
  },
  {
    id: 'starlight-defender',
    title: 'Starlight Squadron',
    category: 'Battle',
    tagline: 'Pilot Rudolph’s starfighter to shatter descending ice-crystal squadrons.',
    rules: 'Move left and right to dodge falling icicles while your auto-cannons fire star-bolts at waves of Ice Bats and Snow Bosses.',
    controls: 'Mouse / Touch or A / D / Arrows',
    accentHex: '#0B7AD1',
  },
  {
    id: 'neon-breaker',
    title: 'Ice Fortress Breaker',
    category: 'Battle',
    tagline: 'Shatter frosted fortress bricks with firework blasts and multi-ball capsules.',
    rules: 'Press the Up Arrow to launch the snowball on each wave, then steer the sleigh paddle to smash armored ice bricks and explosive firework blocks. Catch falling ×3 and wide-paddle capsules.',
    controls: 'Mouse / A, D / Arrows · ↑ Launch',
    accentHex: '#0B7AD1',
  },

  // COLLECTION (6)
  {
    id: 'present-catcher',
    title: 'Present Rain Catcher',
    category: 'Collection',
    tagline: 'Catch raining gift boxes and golden bells in Santa’s sack while dodging coal.',
    rules: 'Slide Santa’s sack to catch falling gifts and golden bells. Missing a present or catching dark soot coal costs a heart (3 hearts).',
    controls: 'Mouse / Touch or A / D / Arrows',
    accentHex: '#D92B2B',
  },

  // WORKSHOP: PUZZLE & REFLEX (10)
  {
    id: 'chroma-flood',
    title: 'Wrapping Paper Flood',
    category: 'Workshop',
    tagline: 'Drench the 12×12 holiday gift-wrap mosaic in 22 moves or fewer.',
    rules: 'Starting from the top-left corner, pick a paper color to flood all connected tiles within 22 moves.',
    controls: 'Click swatches or keys 1–6',
    accentHex: '#128047',
  },
  {
    id: 'stack-tower',
    title: 'Gift Box Tower',
    category: 'Workshop',
    tagline: 'Stack sliding holiday gift boxes into the snowy aurora sky.',
    rules: 'Tap or press Space as each moving gift box aligns above the stack. Overhangs shear away; 5 perfect drops widen your box.',
    controls: 'Click / Tap / Spacebar',
    accentHex: '#D92B2B',
  },
  {
    id: 'hexa-swap',
    title: 'Ornament Cascade',
    category: 'Workshop',
    tagline: 'Swap adjacent ornaments to trigger festive 3-of-a-kind cascades.',
    rules: 'Swap adjacent ornaments to align 3 or more matching shapes and chain cascades during a 60-second sprint.',
    controls: 'Click two adjacent ornaments',
    accentHex: '#7C3AED',
  },
  {
    id: 'memory-matrix',
    title: 'Elf Shelf Memory',
    category: 'Workshop',
    tagline: 'Memorize flashing toy-shelf lanterns as the workshop grid expands.',
    rules: 'Watch the glowing workshop tiles briefly illuminate, then tap every tile from memory across expanding grids.',
    controls: 'Click / Tap Grid Tiles',
    accentHex: '#0D9488',
  },

  {
    id: 'sleigh-2048',
    title: 'Sleigh Merge 2048',
    category: 'Workshop',
    tagline: 'Slide and merge holiday icons from Candy Canes all the way to Santa’s Sleigh.',
    rules: 'Use Arrow keys, WASD, or swipe buttons to slide tiles on the 4×4 board. Matching holiday items merge into higher-tier treasures.',
    controls: 'WASD / Arrows / Swipe Buttons',
    accentHex: '#D92B2B',
  },
  {
    id: 'tree-lights',
    title: 'Tree Lights Circuit',
    category: 'Workshop',
    tagline: 'Rotate festive wire tiles so power flows from the Star to light every bulb.',
    rules: 'Click wire tiles to rotate them 90° and connect every holiday bulb to the North Star power source. Light as many trees as you can in 150 seconds.',
    controls: 'Click / Tap Wire Tiles',
    accentHex: '#128047',
  },
  {
    id: 'toymaker-song',
    title: 'Toymaker Bell Song',
    category: 'Workshop',
    tagline: 'Echo growing sequences of North Pole workshop bells without a wrong note.',
    rules: 'Watch and listen to the 4 glowing holiday bells play a pattern, then tap them back in exact order as the melody grows.',
    controls: 'Click Bells or Keys 1–4',
    accentHex: '#E07A16',
  },


  // FLIGHT EXPANSION (7)
  {
    id: 'reindeer-flappy',
    title: 'Reindeer Chimney Flap',
    category: 'Flight',
    tagline: 'Flap Santa & Rudolph between festive candy-cane chimney gates.',
    rules: 'Tap, click, or press Spacebar to flap upward through candy-cane chimney gaps and scoop golden bells for bonus points.',
    controls: 'Click / Tap / Spacebar',
    accentHex: '#D92B2B',
  },

  // BATTLE EXPANSION (7)
  {
    id: 'snowman-bouncer',
    title: 'Yeti Boss Volley',
    category: 'Battle',
    tagline: 'Deflect speeding snow-pucks to shatter ice shields and KO Yeti Bosses.',
    rules: 'Press the Up Arrow to launch your snow-puck, then slide your candy-cane paddle left and right to shatter frozen shields and defeat patrolling Yeti Bosses.',
    controls: 'Mouse / A, D / Arrows · ↑ Launch',
    accentHex: '#7C3AED',
  },
  {
    id: 'candy-slash',
    title: 'Gingerbread Blade',
    category: 'Battle',
    tagline: 'Sweep your cursor through tossed gingerbread, gifts, and bells — dodge Coal Bombs!',
    rules: 'Move your cursor across the night sky to slice flying Gingerbread Men, Gift Boxes, and Golden Bells for multi-slice combos. Missing a treat or slicing a Coal Bomb costs a life (3 lives).',
    controls: 'Move Cursor / Touch to Slice',
    accentHex: '#D92B2B',
  },
  {
    id: 'frost-laser',
    title: 'Aurora Mirror Shield',
    category: 'Battle',
    tagline: 'Spin a golden mirror shield 360° to bounce frost bolts back at attackers.',
    rules: 'Aim with mouse, touch, or A/D keys to rotate the golden shield around Santa’s Star Core and deflect frost bolts back.',
    controls: 'Mouse / Touch or A / D',
    accentHex: '#E07A16',
  },
  {
    id: 'icicle-dodge',
    title: 'Frozen Lake Icicles',
    category: 'Battle',
    tagline: 'Sprint across the frozen lake dodging razor icicles and grabbing gifts.',
    rules: 'Sprint left or right across the frozen lake to evade falling razor icicles while collecting dropped holiday gift boxes.',
    controls: 'Mouse / Touch or A / D / Arrows',
    accentHex: '#0B7AD1',
  },


  // COLLECTION EXPANSION (8)
  {
    id: 'sleigh-snake',
    title: 'Gift Train Snake',
    category: 'Collection',
    tagline: 'Lead a growing train of wrapped gifts around the North Pole snowfield.',
    rules: 'Steer your lead Elf with Arrow keys, WASD, or swipes to collect presents and bonus Golden Bells without crashing.',
    controls: 'WASD / Arrows or Swipe',
    accentHex: '#128047',
  },
  {
    id: 'toy-block-blast',
    title: 'North Pole Block Blast',
    category: 'Workshop',
    tagline: 'Drag colorful toy blocks onto the 8×8 grid to blast full rows and columns.',
    rules: 'Drag or tap festive polyomino blocks onto the 8×8 board to complete full rows or columns. Chain consecutive clears to stack huge Combo multipliers without running out of space!',
    controls: 'Drag & Drop or Tap Piece → Board',
    accentHex: '#0B7AD1',
  },
  {
    id: 'bauble-pop',
    title: 'Tinsel Bauble Pop',
    category: 'Workshop',
    tagline: 'Aim your candy-cane launcher to bounce and pop shiny Christmas ornaments.',
    rules: 'Aim and fire colorful baubles off icy walls to connect 3 or more matching ornaments. Drop floating clusters for massive Avalanche bonuses before baubles reach the candy-cane line!',
    controls: 'Aim + Click / Space',
    accentHex: '#D92B2B',
  },

  {
    id: 'reindeer-dash',
    title: 'Dasher’s Snow Run',
    category: 'Flight',
    tagline: 'Sprint Rudolph across snowy rooftops leaping snowmen and ducking Snow Owls.',
    rules: 'Press Space / Up / Tap to jump over snowy pines and Frosty snowmen, and hold Down / S to duck beneath swooping Snow Owls. Collect Golden Bells as the arctic pace accelerates!',
    controls: 'Space / Up Jump · Down Duck',
    accentHex: '#D92B2B',
  },

  // WORKSHOP EXPANSION (6)
  {
    id: 'sleigh-tetris',
    title: 'Sleigh Cargo Blocks',
    category: 'Workshop',
    tagline: 'Rotate and pack falling toy tetrominoes into Santa’s sleigh hold.',
    rules: 'Move and rotate falling gift blocks with Arrow keys and hard-drop with Spacebar to clear full rows in Santa’s cargo hold.',
    controls: 'Arrows + Spacebar',
    accentHex: '#D92B2B',
  },
  {
    id: 'carol-tiles',
    title: 'Jingle Carol Piano',
    category: 'Workshop',
    tagline: 'Tap scrolling holiday bell tiles in tempo without missing a single note.',
    rules: 'Press D, F, J, K (or tap a column) as each falling Golden Bell tile reaches the piano keys at the bottom. Pressing too early or missing a bell ends the song.',
    controls: 'D, F, J, K or Tap Columns',
    accentHex: '#D92B2B',
  },
  {
    id: 'toy-match',
    title: 'Toy Chest Match',
    category: 'Workshop',
    tagline: 'Flip wrapped gift cards in a race to pair Santa’s workshop treasures.',
    rules: 'Flip pairs of wrapped gifts to uncover matching toys and clear as many expanding toy chests as you can in 150 seconds. Consecutive pairs build streaks.',
    controls: 'Click / Tap Gift Cards',
    accentHex: '#128047',
  },
  {
    id: 'snowglobe-drop',
    title: 'Snowglobe Merge Drop',
    category: 'Workshop',
    tagline: 'Drop and merge festive ornaments inside the snowglobe up to the North Star.',
    rules: 'Aim with mouse, touch, or A/D and drop ornaments into the jar. Matching items merge into larger treasures; keep the jar below the dashed line!',
    controls: 'Move & Click / A, D + Space',
    accentHex: '#0B7AD1',
  },
  {
    id: 'candy-pinball',
    title: 'Candy Cane Pinball',
    category: 'Battle',
    tagline: 'Flip silver sleigh-balls into jingling pop bumpers, N-O-E-L lanes, and targets.',
    rules: 'Hold Space or right side to pull the spring plunger and launch. Use Left/Right flippers to light N-O-E-L lanes, drop gingerbread targets, and build 5× bonus!',
    controls: 'A/D or Left/Right Flippers · Space Launch',
    accentHex: '#D92B2B',
  },
  {
    id: 'polar-hockey',
    title: 'Polar Ice Hockey',
    category: 'Battle',
    tagline: 'Slam the glowing peppermint puck past escalating North Pole rink challengers.',
    rules: 'Move your mallet in your half of the frozen rink to defend your net and rip fast shots into the opponent goal. Conceding 3 goals ends the match!',
    controls: 'Mouse / Touch or WASD / Arrows',
    accentHex: '#0B7AD1',
  },
  {
    id: 'jingle-pac',
    title: 'Jingle Maze Dash',
    category: 'Collection',
    tagline: 'Zip through frosty pine mazes gobbling peppermint dots while dodging snow-ghosts.',
    rules: 'Navigate the holly-lined winter maze to eat every peppermint dot. Grab glowing North Stars to turn Frost Ghosts icy blue and chomp them for bonus points!',
    controls: 'WASD / Arrows or Swipe',
    accentHex: '#E07A16',
  },
  {
    id: 'elf-jetpack',
    title: 'Tinsel Jetpack Joyride',
    category: 'Flight',
    tagline: 'Blast through the starry North Pole sky dodging tinsel zappers and Nutcracker rockets.',
    rules: 'Hold Space, Up, or Click/Touch to fire your twin Candy-Cane Jetpack. Scoop Golden Bells and dodge crackling zappers and missiles!',
    controls: 'Hold Space / Up / Click / Touch',
    accentHex: '#D92B2B',
  },
];

export const GAME_MAP: Record<GameId, GameMeta> = GAMES.reduce(
  (acc, g) => {
    acc[g.id] = g;
    return acc;
  },
  {} as Record<GameId, GameMeta>,
);

const STORAGE_KEY = 'north_pole_arcade_progress_v2';

export function createInitialStats(): StatsMap {
  return GAMES.reduce((acc, g) => {
    acc[g.id] = {
      bestScore: 0,
      plays: 0,
      totalScore: 0,
      lastPlayedAt: null,
    };
    return acc;
  }, {} as StatsMap);
}

export function loadProgress(): ArcadeProgress {
  const fallback: ArcadeProgress = {
    stats: createInitialStats(),
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<ArcadeProgress>;
    const mergedStats = createInitialStats();
    if (parsed.stats) {
      for (const g of GAMES) {
        if (parsed.stats[g.id]) {
          mergedStats[g.id] = {
            bestScore: Number(parsed.stats[g.id].bestScore) || 0,
            plays: Number(parsed.stats[g.id].plays) || 0,
            totalScore: Number(parsed.stats[g.id].totalScore) || 0,
            lastPlayedAt: parsed.stats[g.id].lastPlayedAt || null,
          };
        }
      }
    }
    return {
      stats: mergedStats,
    };
  } catch {
    return fallback;
  }
}

export function saveProgress(progress: ArcadeProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

const COMMUNITY_CACHE_KEY = 'north_pole_community_cache_v1';

export function loadCachedCommunityScores(): CommunityScoresMap {
  try {
    const raw = localStorage.getItem(COMMUNITY_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as CommunityScoresMap;
    const validIds = new Set(GAMES.map((g) => g.id as string));
    const cleaned: CommunityScoresMap = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (validIds.has(k)) {
        cleaned[k] = v;
      }
    }
    return cleaned;
  } catch {
    return {};
  }
}

export function saveCachedCommunityScores(records: CommunityScoresMap): void {
  try {
    localStorage.setItem(COMMUNITY_CACHE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors
  }
}
