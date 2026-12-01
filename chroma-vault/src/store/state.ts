import type { GameState, GameAction } from '../game/types';

const SAVE_KEY = 'chromavault_v1';

const DAILY_REWARDS = [
  { type: 'coins', amount: 50 },
  { type: 'hints', amount: 1 },
  { type: 'coins', amount: 100 },
  { type: 'hints', amount: 2 },
  { type: 'coins', amount: 150 },
  { type: 'hints', amount: 3 },
  { type: 'coins', amount: 500 },
];

export const DEFAULT_STATE: GameState = {
  coins: 200,
  hints: 3,
  levels: {},
  worlds: { 1: { unlocked: true } },
  currentWorld: 1,
  currentLevel: 1,
  settings: { sound: true, music: true, haptics: true, reducedMotion: false },
  store: { owned: ['default'], equipped: { theme: 'default', paths: 'default', cores: 'default' } },
  achievements: {},
  dailyReward: { lastClaimed: null, currentDay: 0 },
  stats: { completed: 0, stars: 0, coinsEarned: 200, hintsUsed: 0, playtime: 0, streak: 0, bestStreak: 0 },
  onboardingDone: false,
};

export function loadState(): GameState {
  try {
    const s = localStorage.getItem(SAVE_KEY);
    if (!s) return DEFAULT_STATE;
    return { ...DEFAULT_STATE, ...JSON.parse(s) };
  } catch {
    return DEFAULT_STATE;
  }
}

export function saveState(s: GameState) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch {}
}

export function isDailyRewardClaimed(state: GameState): boolean {
  if (!state.dailyReward.lastClaimed) return false;
  const last = new Date(state.dailyReward.lastClaimed);
  return last.toDateString() === new Date().toDateString();
}

export function reducer(state: GameState, action: GameAction): GameState {
  let next: GameState;

  switch (action.type) {
    case 'COMPLETE_LEVEL': {
      const prev = state.levels[action.levelId] || { completed: false, stars: 0 };
      const newBest = Math.max(prev.stars, action.stars);
      const isFirst = !prev.completed;
      const coinsAdded = isFirst ? action.coins : 0;
      next = {
        ...state,
        coins: state.coins + coinsAdded,
        levels: {
          ...state.levels,
          [action.levelId]: { completed: true, stars: newBest, moves: action.moves },
        },
        stats: {
          ...state.stats,
          completed: state.stats.completed + (isFirst ? 1 : 0),
          coinsEarned: state.stats.coinsEarned + coinsAdded,
        },
      };
      // Unlock next world at end of a world
      if (action.levelId % 50 === 0) {
        const nw = action.levelId / 50 + 1;
        if (nw <= 10) next = { ...next, worlds: { ...next.worlds, [nw]: { unlocked: true } } };
      }
      break;
    }
    case 'SET_LEVEL': next = { ...state, currentLevel: action.level }; break;
    case 'SET_WORLD': next = { ...state, currentWorld: action.world }; break;
    case 'TOGGLE_SETTING':
      next = { ...state, settings: { ...state.settings, [action.key]: !state.settings[action.key] } };
      break;
    case 'SPEND_COINS': next = { ...state, coins: Math.max(0, state.coins - action.amount) }; break;
    case 'ADD_HINTS': next = { ...state, hints: (state.hints || 0) + action.amount }; break;
    case 'BUY_ITEM':
      next = { ...state, coins: state.coins - action.price, store: { ...state.store, owned: [...state.store.owned, action.itemId] } };
      break;
    case 'EQUIP_ITEM':
      next = { ...state, store: { ...state.store, equipped: { ...state.store.equipped, [action.category]: action.itemId } } };
      break;
    case 'CLAIM_DAILY': {
      const day = state.dailyReward.currentDay || 0;
      const reward = DAILY_REWARDS[day % 7];
      next = {
        ...state,
        coins: reward.type === 'coins' ? state.coins + reward.amount : state.coins,
        hints: reward.type === 'hints' ? (state.hints || 0) + reward.amount : (state.hints || 0),
        dailyReward: { lastClaimed: new Date().toISOString(), currentDay: day + 1 },
      };
      break;
    }
    case 'SET_ONBOARDING_DONE': next = { ...state, onboardingDone: true }; break;
    case 'RESET': next = { ...DEFAULT_STATE }; break;
    default: next = state;
  }

  saveState(next);
  return next;
}
