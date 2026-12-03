export type GameCategory = 'Flight' | 'Battle' | 'Collection' | 'Workshop';

export type GameId =
  | 'orbit-dash'
  | 'chroma-flood'
  | 'stack-tower'
  | 'hexa-swap'
  | 'neon-breaker'
  | 'sky-hopper'
  | 'memory-matrix'
  | 'chimney-drop'
  | 'aurora-glider'
  | 'turbo-sleigh'
  | 'toy-turret'
  | 'starlight-defender'
  | 'present-catcher'
  | 'sleigh-2048'
  | 'tree-lights'
  | 'toymaker-song'
  | 'reindeer-flappy'
  | 'snowman-bouncer'
  | 'candy-slash'
  | 'frost-laser'
  | 'icicle-dodge'
  | 'sleigh-snake'
  | 'toy-block-blast'
  | 'sleigh-tetris'
  | 'carol-tiles'
  | 'toy-match'
  | 'bauble-pop'
  | 'reindeer-dash'
  | 'snowglobe-drop'
  | 'candy-pinball'
  | 'polar-hockey'
  | 'jingle-pac'
  | 'elf-jetpack';

export interface GameMeta {
  id: GameId;
  title: string;
  category: GameCategory;
  tagline: string;
  rules: string;
  controls: string;
  accentHex: string;
}

export interface CommunityRecord {
  bestScore: number;
  playerCount: number;
  isRecordHolder: boolean;
  holderName?: string;
}

export type CommunityScoresMap = Record<string, CommunityRecord>;

export interface GameStats {
  bestScore: number;
  plays: number;
  totalScore: number;
  lastPlayedAt: string | null;
}

export type StatsMap = Record<GameId, GameStats>;

export interface ArcadeProgress {
  stats: StatsMap;
}

export interface MiniGameProps {
  onScoreChange: (score: number, hudDetail?: string) => void;
  onGameOver: (finalScore: number, summaryText?: string) => void;
}
