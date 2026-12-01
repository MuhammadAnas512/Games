export type ColorName = 'cyan' | 'violet' | 'gold' | 'coral' | 'emerald' | 'orange' | 'blue' | 'rose';

export interface LevelPair {
  color: ColorName;
  start: [number, number];
  end: [number, number];
}

export interface Level {
  id: number;
  world: number;
  name: string;
  grid: number;
  pairs: [ColorName, [number, number], [number, number]][];
  fillRequired: boolean;
  twoStar: number;
  threeStar: number;
}

export interface PathMap {
  [color: string]: [number, number][];
}

export interface LevelProgress {
  completed: boolean;
  stars: number;
  moves?: number;
}

export interface GameState {
  coins: number;
  hints: number;
  levels: { [levelId: number]: LevelProgress };
  worlds: { [worldId: number]: { unlocked: boolean } };
  currentWorld: number;
  currentLevel: number;
  settings: {
    sound: boolean;
    music: boolean;
    haptics: boolean;
    reducedMotion: boolean;
  };
  store: {
    owned: string[];
    equipped: { theme: string; paths: string; cores: string };
  };
  achievements: { [id: string]: { unlocked: boolean; date?: string } };
  dailyReward: { lastClaimed: string | null; currentDay: number };
  stats: {
    completed: number;
    stars: number;
    coinsEarned: number;
    hintsUsed: number;
    playtime: number;
    streak: number;
    bestStreak: number;
  };
  onboardingDone: boolean;
}

export type GameAction =
  | { type: 'COMPLETE_LEVEL'; levelId: number; stars: number; moves: number; coins: number }
  | { type: 'SET_LEVEL'; level: number }
  | { type: 'SET_WORLD'; world: number }
  | { type: 'TOGGLE_SETTING'; key: keyof GameState['settings'] }
  | { type: 'SPEND_COINS'; amount: number }
  | { type: 'ADD_HINTS'; amount: number }
  | { type: 'BUY_ITEM'; itemId: string; price: number }
  | { type: 'EQUIP_ITEM'; category: string; itemId: string }
  | { type: 'CLAIM_DAILY' }
  | { type: 'SET_ONBOARDING_DONE' }
  | { type: 'RESET' };
