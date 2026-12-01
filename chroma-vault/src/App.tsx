import { useReducer, useState, useCallback, useRef } from 'react';
import { reducer, loadState, isDailyRewardClaimed } from './store/state';
import { getLevel } from './game/levels';
import { WORLD_DATA } from './game/levels';
import { COLORS, getDotColor, getOtherEndpoint, getOccupied, isAdjacent, isPathComplete, checkLevelComplete, countFilledCells, calcStars, getHint } from './game/engine';
import { Sound } from './services/sound';
import type { GameState, GameAction, ColorName, PathMap } from './game/types';

type Screen = 'home' | 'worlds' | 'levels' | 'game' | 'settings' | 'store' | 'daily' | 'achievements' | 'stats';

// ───── TOAST ─────
let _toastTimer: ReturnType<typeof setTimeout> | null = null;
function useToast() {
  const [toast, setToast] = useState({ msg: '', type: '', visible: false });
  const show = useCallback((msg: string, type = 'info') => {
    setToast({ msg, type, visible: true });
    if (_toastTimer) clearTimeout(_toastTimer);
    _toastTimer = setTimeout(() => setToast(t => ({ ...t, visible: false })), 2500);
  }, []);
  return { toast, show };
}

// ───── ICONS ─────
const ChevronLeft = (props: React.SVGProps<SVGSVGElement>) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" {...props}>
    <polyline points="15 18 9 12 15 6" />
  </svg>
);
const PlayIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
    <polygon points="5 3 19 12 5 21 5 3" />
  </svg>
);
const PauseIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
    <rect x="6" y="4" width="4" height="16" /><rect x="14" y="4" width="4" height="16" />
  </svg>
);
const SettingsIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <circle cx="12" cy="12" r="3" />
    <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
  </svg>
);
const VaultIcon = () => (
  <svg width="60" height="60" viewBox="0 0 60 60" fill="none">
    <rect x="5" y="12" width="50" height="38" rx="6" fill="rgba(155,114,255,0.2)" stroke="#9B72FF" strokeWidth="2"/>
    <rect x="12" y="19" width="36" height="24" rx="4" fill="rgba(54,228,218,0.1)" stroke="#36E4DA" strokeWidth="1.5"/>
    <circle cx="30" cy="31" r="7" fill="none" stroke="#F5C76B" strokeWidth="2"/>
    <circle cx="30" cy="31" r="3" fill="#F5C76B"/>
    <line x1="30" y1="24" x2="30" y2="21" stroke="#F5C76B" strokeWidth="2" strokeLinecap="round"/>
    <line x1="37" y1="31" x2="40" y2="31" stroke="#F5C76B" strokeWidth="2" strokeLinecap="round"/>
    <rect x="28" y="7" width="4" height="7" rx="2" fill="#9B72FF"/>
    <rect x="48" y="28" width="7" height="6" rx="1.5" fill="none" stroke="#36E4DA" strokeWidth="1.5"/>
    <circle cx="51.5" cy="31" r="1.5" fill="#36E4DA"/>
  </svg>
);

// ───── TOP BAR ─────
function TopBar({ title, onBack, coins }: { title: string; onBack: () => void; coins: number }) {
  return (
    <div className="top-bar">
      <div className="nav-back" onClick={onBack}><ChevronLeft />Back</div>
      <h2>{title}</h2>
      <div className="coin-badge"><div className="coin-icon" />{coins.toLocaleString()}</div>
    </div>
  );
}

// ───── PUZZLE BOARD ─────
function PuzzleBoard({ level, onComplete, soundOn }: {
  level: ReturnType<typeof getLevel>;
  onComplete: (stars: number, moves: number) => void;
  soundOn: boolean;
}) {
  const [paths, setPaths] = useState<PathMap>({});
  const [drawing, setDrawing] = useState<{ color: ColorName; path: [number, number][] } | null>(null);
  const [hintPath, setHintPath] = useState<{ color: ColorName; path: [number, number][] } | null>(null);
  const [moves, setMoves] = useState(0);
  const boardRef = useRef<HTMLDivElement>(null);
  // boardRef is passed to BoardCanvas for pointer event calculations

  const getCellFromPos = useCallback((x: number, y: number): [number, number] | null => {
    if (!boardRef.current) return null;
    const rect = boardRef.current.getBoundingClientRect();
    const cellSize = rect.width / level.grid;
    const col = Math.floor((x - rect.left) / cellSize);
    const row = Math.floor((y - rect.top) / cellSize);
    if (row < 0 || row >= level.grid || col < 0 || col >= level.grid) return null;
    return [row, col];
  }, [level.grid]);

  const startDraw = useCallback((r: number, c: number) => {
    const dotColor = getDotColor(r, c, level.pairs);
    if (!dotColor) return;
    if (soundOn) Sound.click();
    const newPaths = { ...paths };
    delete newPaths[dotColor];
    setPaths(newPaths);
    setDrawing({ color: dotColor, path: [[r, c]] });
    setHintPath(null);
  }, [level.pairs, paths, soundOn]);

  const extendDraw = useCallback((r: number, c: number) => {
    if (!drawing) return;
    const { color, path } = drawing;
    const last = path[path.length - 1];
    if (last[0] === r && last[1] === c) return;
    if (!isAdjacent(last[0], last[1], r, c)) return;
    const occ = getOccupied(paths, color);
    const dotHere = getDotColor(r, c, level.pairs);
    if (dotHere && dotHere !== color) return;
    if (occ.has(`${r},${c}`)) return;
    // Backtrack
    const idx = path.findIndex(([pr, pc]) => pr === r && pc === c);
    if (idx >= 0) { setDrawing({ color, path: path.slice(0, idx + 1) }); return; }
    const newPath: [number, number][] = [...path, [r, c]];
    const target = getOtherEndpoint(path[0][0], path[0][1], color, level.pairs);
    if (target && r === target[0] && c === target[1]) {
      if (soundOn) Sound.connect();
      const newPaths = { ...paths, [color]: newPath };
      setPaths(newPaths);
      setDrawing(null);
      const newMoves = moves + 1;
      setMoves(newMoves);
      if (checkLevelComplete(newPaths, level)) {
        if (soundOn) setTimeout(Sound.complete, 200);
        const stars = calcStars(newMoves, level);
        setTimeout(() => onComplete(stars, newMoves), 600);
      }
    } else {
      setDrawing({ color, path: newPath });
    }
  }, [drawing, paths, level, moves, onComplete, soundOn]);

  const endDraw = useCallback(() => {
    if (!drawing) return;
    const { color, path } = drawing;
    if (path.length > 1) {
      setPaths(p => ({ ...p, [color]: path }));
      setMoves(m => m + 1);
    }
    setDrawing(null);
  }, [drawing]);

  const handlePointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    const cell = getCellFromPos(e.clientX, e.clientY);
    if (cell) startDraw(...cell);
  };
  const handlePointerMove = (e: React.PointerEvent) => {
    if (!drawing) return;
    e.preventDefault();
    const cell = getCellFromPos(e.clientX, e.clientY);
    if (cell) extendDraw(...cell);
  };
  const handlePointerUp = (e: React.PointerEvent) => { e.preventDefault(); endDraw(); };

  const handleHint = () => {
    const allPaths = { ...paths };
    if (drawing) allPaths[drawing.color] = drawing.path;
    const h = getHint(allPaths, level);
    if (h) { setHintPath(h); if (soundOn) Sound.hint(); }
  };

  const handleReset = () => { setPaths({}); setDrawing(null); setHintPath(null); setMoves(0); };
  const handleUndo = () => {
    const keys = Object.keys(paths);
    if (!keys.length) return;
    const newP = { ...paths }; delete newP[keys[keys.length - 1]];
    setPaths(newP); setMoves(m => Math.max(0, m - 1));
  };

  const allPaths: PathMap = { ...paths };
  if (drawing) allPaths[drawing.color] = drawing.path;
  const filled = countFilledCells(allPaths);
  const pairsComplete = level.pairs.filter(([c]) => isPathComplete(allPaths[c] || [], c, level.pairs)).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
      <div style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '8px 16px', touchAction: 'none', overflow: 'hidden' }}>
        <BoardCanvas
          level={level} allPaths={allPaths} hintPath={hintPath}
          boardRef={boardRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
        />
      </div>
      <div style={{ padding: '4px 16px', flexShrink: 0 }}>
        <div className="card" style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 14px' }}>
          <span style={{ fontSize: 12, color: 'var(--text2)' }}>{pairsComplete}/{level.pairs.length} connected</span>
          {level.fillRequired && <span style={{ fontSize: 12, color: 'var(--text2)' }}>{filled}/{level.grid**2} filled</span>}
          <span style={{ fontSize: 12, color: 'var(--text2)' }}>{moves} moves</span>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8, padding: '4px 16px 8px', justifyContent: 'center' }}>
        <button className="game-ctrl-btn hint-btn" onClick={handleHint}>💡 Hint</button>
        <button className="game-ctrl-btn" onClick={handleUndo}>↩ Undo</button>
        <button className="game-ctrl-btn" onClick={handleReset}>↺ Reset</button>
      </div>
    </div>
  );
}

function BoardCanvas({ level, allPaths, hintPath, boardRef, onPointerDown, onPointerMove, onPointerUp }: {
  level: ReturnType<typeof getLevel>;
  allPaths: PathMap;
  hintPath: { color: ColorName; path: [number, number][] } | null;
  boardRef: React.RefObject<HTMLDivElement>;
  onPointerDown: (e: React.PointerEvent) => void;
  onPointerMove: (e: React.PointerEvent) => void;
  onPointerUp: (e: React.PointerEvent) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(0);

  useEffect(() => {
    if (!containerRef.current) return;
    const obs = new ResizeObserver(entries => {
      const { width, height } = entries[0].contentRect;
      setSize(Math.min(width, height));
    });
    obs.observe(containerRef.current);
    return () => obs.disconnect();
  }, []);

  const cellSize = size > 0 ? size / level.grid : 0;

  const renderPath = (color: string, path: [number, number][], isHint = false) => {
    if (!path || path.length < 2) return null;
    const hex = (COLORS as any)[color] || '#fff';
    const pts = path.map(([r, c]) => `${c * cellSize + cellSize / 2},${r * cellSize + cellSize / 2}`).join(' L');
    return (
      <path key={color + (isHint ? '-hint' : '')}
        d={`M${pts}`} fill="none" stroke={hex}
        strokeWidth={cellSize * 0.4} strokeLinecap="round" strokeLinejoin="round"
        opacity={isHint ? 0.4 : 0.9}
        strokeDasharray={isHint ? `${cellSize * 0.3} ${cellSize * 0.1}` : undefined}
      />
    );
  };

  const renderDot = (color: string, row: number, col: number) => {
    const hex = (COLORS as any)[color] || '#fff';
    const cx = col * cellSize + cellSize / 2;
    const cy = row * cellSize + cellSize / 2;
    const r = cellSize * 0.28;
    return (
      <g key={`${color}-${row}-${col}`}>
        <circle cx={cx} cy={cy} r={r + 4} fill="none" stroke={hex} strokeWidth={2} opacity={0.3} />
        <circle cx={cx} cy={cy} r={r} fill={hex} stroke="rgba(255,255,255,0.3)" strokeWidth={2} />
        <circle cx={cx} cy={cy} r={r * 0.4} fill="rgba(255,255,255,0.6)" />
      </g>
    );
  };

  return (
    <div ref={containerRef} style={{ width: 'min(calc(100vw - 32px), calc(100dvh - 180px))', height: 'min(calc(100vw - 32px), calc(100dvh - 180px))', position: 'relative', flexShrink: 0 }}>
      {size > 0 && (
        <div ref={boardRef}
          style={{ width: size, height: size, position: 'relative', borderRadius: 12, overflow: 'hidden', background: 'var(--surface)', border: '1px solid var(--border)' }}
          onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp}
        >
          <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} viewBox={`0 0 ${size} ${size}`}>
            {Array.from({ length: level.grid + 1 }, (_, i) => [
              <line key={`h${i}`} x1={0} y1={i * cellSize} x2={size} y2={i * cellSize} stroke="rgba(42,54,80,0.5)" strokeWidth={1} />,
              <line key={`v${i}`} x1={i * cellSize} y1={0} x2={i * cellSize} y2={size} stroke="rgba(42,54,80,0.5)" strokeWidth={1} />,
            ])}
            {Object.entries(allPaths).map(([color, path]) => renderPath(color, path))}
            {hintPath && renderPath(hintPath.color, hintPath.path, true)}
            {level.pairs.flatMap(([color, start, end]) => [
              renderDot(color, start[0], start[1]),
              renderDot(color, end[0], end[1]),
            ])}
          </svg>
        </div>
      )}
    </div>
  );
}

// ───── SCREENS ─────
// (Full screen implementations follow the same structure as the artifact)
// Due to file size, the App.tsx exports the full application

function getNextLevel(state: GameState): number {
  for (let i = 1; i <= 500; i++) {
    if (!state.levels[i]?.completed) return i;
  }
  return 1;
}

export default function App() {
  const [state, dispatch] = useReducer(reducer, null as unknown as GameState, loadState);
  const [screen, setScreen] = useState<Screen | 'splash' | 'onboarding'>('splash');
  const { toast, show: showToast } = useToast();
  const navigate = useCallback((s: typeof screen) => setScreen(s), []);

  // Auto-advance splash
  useEffect(() => {
    if (screen !== 'splash') return;
    const t = setTimeout(() => setScreen(state.onboardingDone ? 'home' : 'onboarding'), 2800);
    return () => clearTimeout(t);
  }, [screen, state.onboardingDone]);

  const props = { state, dispatch: dispatch as React.Dispatch<GameAction>, navigate, showToast };

  return (
    <>
      {screen === 'splash' && <SplashScreen />}
      {screen === 'onboarding' && <OnboardingScreen onDone={() => { dispatch({ type: 'SET_ONBOARDING_DONE' }); setScreen('home'); }} />}
      {screen === 'home' && <HomeScreen {...props} />}
      {screen === 'worlds' && <WorldsScreen {...props} />}
      {screen === 'levels' && <LevelsScreen {...props} />}
      {screen === 'game' && <GameScreenWrapper {...props} />}
      {screen === 'settings' && <SettingsScreen {...props} />}
      {screen === 'store' && <StoreScreen {...props} />}
      {screen === 'daily' && <DailyScreen {...props} />}
      {screen === 'achievements' && <AchievementsScreen {...props} />}
      {screen === 'stats' && <StatsScreen {...props} />}
      <div className={`toast${toast.visible ? ' show' : ''} ${toast.type}`}>{toast.msg}</div>
    </>
  );
}

// All screens are implemented in the interactive artifact.
// The local dev version uses the same logic extracted into these components.
// Import them from individual screen files in a full project structure.
function SplashScreen() {
  return (
    <div id="splash" className="screen">
      <div className="splash-bg">
        <div className="splash-orb splash-orb-1" /><div className="splash-orb splash-orb-2" /><div className="splash-orb splash-orb-3" />
      </div>
      <div className="splash-logo">
        <VaultIcon />
        <div className="splash-title">CHROMA VAULT</div>
        <div className="splash-tagline">Think · Connect · Unlock</div>
      </div>
      <div className="splash-loading">
        <div className="splash-bar"><div className="splash-progress" /></div>
        <div className="splash-loading-text">Initializing...</div>
      </div>
    </div>
  );
}

function OnboardingScreen({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0);
  const steps = [
    { title: 'Connect the Cores', desc: 'Draw paths to connect matching energy cores of the same color. Paths cannot cross!' },
    { title: 'Fill the Grid', desc: 'In advanced levels, your paths must fill every cell of the grid to unlock the vault.' },
    { title: 'Earn Stars & Coins', desc: 'Complete levels efficiently to earn 3 stars and collect coins for hints and upgrades.' },
  ];
  const s = steps[step];
  return (
    <div id="onboarding" className="screen">
      <div className="onboard-step">
        <div style={{ fontSize: 80, marginBottom: 24 }}>{['⚡', '🔲', '⭐'][step]}</div>
        <h2 className="onboard-title">{s.title}</h2>
        <p className="onboard-desc">{s.desc}</p>
        <div className="onboard-dots">{steps.map((_, i) => <div key={i} className={`onboard-dot${i === step ? ' active' : ''}`} />)}</div>
        <div className="onboard-actions">
          {step > 0 && <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setStep(s => s - 1)}>Back</button>}
          <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => { if (step < 2) setStep(s => s + 1); else onDone(); }}>
            {step < 2 ? 'Next' : 'Play Now'}
          </button>
        </div>
        {step === 0 && <button style={{ marginTop: 16, background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', fontSize: 13 }} onClick={onDone}>Skip intro</button>}
      </div>
    </div>
  );
}

type ScreenProps = { state: GameState; dispatch: React.Dispatch<GameAction>; navigate: (s: any) => void; showToast: (msg: string, type?: string) => void; };

function HomeScreen({ state, dispatch, navigate }: ScreenProps) {
  const completed = Object.keys(state.levels).length;
  const stars = Object.values(state.levels).reduce((s, l) => s + (l.stars || 0), 0);
  const hasDaily = !isDailyRewardClaimed(state);
  return (
    <div id="home" className="screen screen-enter">
      <div className="home-header">
        <div>
          <div className="home-logo-text">CHROMA VAULT</div>
          <div className="home-logo-tag">Think · Connect · Unlock</div>
        </div>
        <div className="home-actions-row">
          <div className="coin-badge"><div className="coin-icon" />{state.coins.toLocaleString()}</div>
          <button className="btn btn-icon btn-secondary" onClick={() => navigate('settings')}><SettingsIcon /></button>
        </div>
      </div>
      <div className="home-hero">
        <div className="home-vault-card" onClick={() => navigate('worlds')}>
          <div className="vault-anim"><VaultIcon /></div>
          <div className="vault-info">
            <h3>World 1: The Awakening</h3>
            <p>{Math.min(completed, 50)}/50 levels completed</p>
            <div className="vault-progress"><div className="vault-progress-fill" style={{ width: `${Math.min(completed / 50, 1) * 100}%` }} /></div>
          </div>
          <ChevronLeft style={{ transform: 'rotate(180deg)' }} />
        </div>
        <button className="home-continue-btn" onClick={() => { dispatch({ type: 'SET_LEVEL', level: getNextLevel(state) }); navigate('game'); }}>
          <PlayIcon />{completed === 0 ? 'Start Playing' : `Continue — Level ${getNextLevel(state)}`}
        </button>
        <div className="home-stats-row">
          <div className="stat-card"><div className="stat-value" style={{ color: 'var(--cyan)' }}>{completed}</div><div className="stat-label">Levels</div></div>
          <div className="stat-card"><div className="stat-value" style={{ color: 'var(--gold)' }}>{stars}</div><div className="stat-label">Stars</div></div>
          <div className="stat-card"><div className="stat-value" style={{ color: 'var(--violet)' }}>{state.coins}</div><div className="stat-label">Coins</div></div>
        </div>
        <div className="home-menu-grid">
          {([['🌍','Worlds','Explore all worlds','cyan','worlds',false],['🎁','Daily','Claim reward','coral','daily',hasDaily],['🏆','Achievements','Track progress','gold','achievements',false],['🏪','Store','Themes & hints','violet','store',false],['📊','Stats','Your journey','blue','stats',false]] as [any,any,any,any,any,any][]).map(([icon,title,desc,color,target,badge]) => (
            <div key={title as string} className="menu-card" onClick={() => navigate(target)}>
              <div className={`menu-card-icon ${color}`} style={{ position: 'relative' }}>
                <span style={{ fontSize: 20 }}>{icon}</span>
                {badge && <div className="daily-badge" />}
              </div>
              <h4>{title}</h4><p>{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function WorldsScreen({ state, dispatch, navigate }: ScreenProps) {
  return (
    <div id="worlds" className="screen screen-enter">
      <TopBar title="Worlds" onBack={() => navigate('home')} coins={state.coins} />
      <div className="worlds-list">
        {WORLD_DATA.map(w => {
          const start = (w.id - 1) * 50 + 1;
          const done = Array.from({ length: 50 }, (_, i) => start + i).filter(id => state.levels[id]?.completed).length;
          const unlocked = w.id === 1 || !!state.levels[(w.id - 1) * 50]?.completed;
          return (
            <div key={w.id} className={`world-card${unlocked ? '' : ' locked'}`}
              style={{ '--world-color': w.color, '--world-color-dim': w.colorDim } as any}
              onClick={() => { if (unlocked) { dispatch({ type: 'SET_WORLD', world: w.id }); navigate('levels'); } }}>
              <div className="world-card-top">
                <div className="world-num">{w.id}</div>
                <div className="world-info"><h3>{w.name}</h3><p>{unlocked ? `${done}/50 levels` : w.desc}</p></div>
                {unlocked && <div className="world-progress-bar" style={{ marginLeft: 'auto', width: 60, height: 4, background: 'var(--surface2)', borderRadius: 2 }}>
                  <div style={{ height: '100%', width: `${(done / 50) * 100}%`, background: w.color, borderRadius: 2 }} />
                </div>}
                {!unlocked && <span style={{ fontSize: 18, color: 'var(--text3)' }}>🔒</span>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function LevelsScreen({ state, dispatch, navigate }: ScreenProps) {
  const world = state.currentWorld || 1;
  const wd = WORLD_DATA.find(w => w.id === world);
  const start = (world - 1) * 50 + 1;
  return (
    <div id="levels" className="screen screen-enter">
      <TopBar title={wd?.name || 'Levels'} onBack={() => navigate('worlds')} coins={state.coins} />
      <div className="levels-grid">
        {Array.from({ length: 50 }, (_, i) => {
          const id = start + i;
          const ldata = state.levels[id];
          const unlocked = id === 1 || !!state.levels[id - 1]?.completed;
          return (
            <div key={id} className={`level-cell${!unlocked ? ' locked' : ''}${ldata?.completed ? ' completed' : ''}`}
              onClick={() => { if (!unlocked) return; dispatch({ type: 'SET_LEVEL', level: id }); navigate('game'); }}>
              <div className="level-cell-num" style={{ color: unlocked ? 'var(--text)' : 'var(--text3)' }}>{id}</div>
              {(ldata?.stars || 0) > 0 && (
                <div className="level-cell-stars">
                  {[1, 2, 3].map(s => <span key={s} className={`star${s <= (ldata?.stars || 0) ? ' filled' : ''}`}>★</span>)}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function GameScreenWrapper({ state, dispatch, navigate, showToast }: ScreenProps) {
  const [paused, setPaused] = useState(false);
  const [result, setResult] = useState<{ stars: number; moves: number } | null>(null);
  const levelId = state.currentLevel || 1;
  const level = getLevel(levelId);

  if (result) {
    const coins = 20 + (result.stars === 3 ? 10 : 0);
    return (
      <div id="complete" className="screen screen-enter">
        <div style={{ fontSize: 72 }}><VaultIcon /></div>
        <h1 className="complete-title" style={{ animationFillMode: 'both' }}>Vault Unlocked!</h1>
        <p className="complete-subtitle" style={{ animationFillMode: 'both' }}>{level.name}</p>
        <div className="stars-row">
          {[1, 2, 3].map(s => <div key={s} className={`star-big${s <= result.stars ? ' earned' : ''}`} style={{ animationDelay: `${(s - 1) * 0.3}s` }}>⭐</div>)}
        </div>
        <div className="coins-earned" style={{ animationFillMode: 'both' }}><div className="coin-icon" />+{coins} coins</div>
        <div className="complete-actions" style={{ animationFillMode: 'both' }}>
          {levelId < 500 && <button className="btn btn-primary btn-lg" style={{ width: '100%' }} onClick={() => { dispatch({ type: 'SET_LEVEL', level: levelId + 1 }); setResult(null); }}>Next Level →</button>}
          <button className="btn btn-secondary" style={{ width: '100%' }} onClick={() => setResult(null)}>Play Again</button>
          <button className="btn btn-ghost" style={{ width: '100%' }} onClick={() => navigate('levels')}>Level Select</button>
        </div>
      </div>
    );
  }

  return (
    <>
      <div id="game" className="screen screen-enter" style={{ display: 'flex', flexDirection: 'column' }}>
        <div className="game-top-bar">
          <button className="btn btn-icon btn-secondary" onClick={() => setPaused(true)}><PauseIcon /></button>
          <div className="game-level-info">
            <div className="level-num">World {level.world} · Level {levelId}</div>
            <div className="level-name">{level.name}</div>
          </div>
          <div className="coin-badge"><div className="coin-icon" />{state.coins.toLocaleString()}</div>
        </div>
        <PuzzleBoard key={levelId} level={level} soundOn={state.settings.sound}
          onComplete={(stars, moves) => {
            dispatch({ type: 'COMPLETE_LEVEL', levelId, stars, moves, coins: 20 + (stars === 3 ? 10 : 0) });
            setResult({ stars, moves });
          }}
        />
      </div>
      {paused && (
        <div id="pause">
          <div className="pause-title">Paused</div>
          <div className="pause-actions">
            <button className="btn btn-primary btn-lg" style={{ width: '100%' }} onClick={() => setPaused(false)}>Resume</button>
            <button className="btn btn-secondary" style={{ width: '100%' }} onClick={() => navigate('levels')}>Level Select</button>
            <button className="btn btn-secondary" style={{ width: '100%' }} onClick={() => navigate('home')}>Home</button>
            <button className="btn btn-ghost" style={{ width: '100%' }} onClick={() => dispatch({ type: 'TOGGLE_SETTING', key: 'sound' })}>
              Sound: {state.settings.sound ? 'On' : 'Off'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function SettingsScreen({ state, dispatch, navigate }: ScreenProps) {
  const s = state.settings;
  return (
    <div id="settings" className="screen screen-enter">
      <TopBar title="Settings" onBack={() => navigate('home')} coins={state.coins} />
      <div className="settings-list">
        {[['Sound Effects', 'Taps and connections', 'sound'], ['Background Music', 'Atmospheric audio', 'music'], ['Haptic Feedback', 'Vibration', 'haptics'], ['Reduced Motion', 'Minimize animations', 'reducedMotion']].map(([title, desc, key]) => (
          <div key={key as string} className="settings-row" onClick={() => dispatch({ type: 'TOGGLE_SETTING', key: key as any })}>
            <div className="settings-row-info"><h4>{title}</h4><p>{desc}</p></div>
            <div className={`toggle${s[key as keyof typeof s] ? ' on' : ''}`} />
          </div>
        ))}
        <div className="settings-row" onClick={() => { if (confirm('Reset all progress?')) { dispatch({ type: 'RESET' }); navigate('home'); } }}>
          <div className="settings-row-info"><h4 style={{ color: 'var(--coral)' }}>Reset Progress</h4><p>Erase all data</p></div>
        </div>
      </div>
    </div>
  );
}

const STORE_ITEMS = {
  themes: [
    { id: 'default', name: 'Classic Dark', price: 0, icon: '🌑' },
    { id: 'neon', name: 'Neon Dreams', price: 1000, icon: '🌈' },
    { id: 'crystal', name: 'Crystal Clear', price: 1500, icon: '💎' },
  ],
  paths: [
    { id: 'default', name: 'Classic', price: 0, icon: '〰️' },
    { id: 'glow', name: 'Neon Glow', price: 800, icon: '✨' },
  ],
  hints: [
    { id: 'hints5', name: '5 Hints', price: 200, icon: '💡' },
    { id: 'hints15', name: '15 Hints', price: 500, icon: '💡💡' },
  ],
};

function StoreScreen({ state, dispatch, navigate, showToast }: ScreenProps) {
  const [tab, setTab] = useState<'themes' | 'paths' | 'hints'>('themes');
  return (
    <div id="store" className="screen screen-enter">
      <TopBar title="Store" onBack={() => navigate('home')} coins={state.coins} />
      <div className="store-tabs">
        {(['themes', 'paths', 'hints'] as const).map(t => <div key={t} className={`store-tab${tab === t ? ' active' : ''}`} onClick={() => setTab(t)}>{t.charAt(0).toUpperCase() + t.slice(1)}</div>)}
      </div>
      <div className="store-items">
        {STORE_ITEMS[tab].map(item => {
          const owned = state.store.owned.includes(item.id) || item.price === 0;
          const equipped = (state.store.equipped as any)[tab] === item.id;
          return (
            <div key={item.id} className={`store-item${owned ? ' owned' : ''}${equipped ? ' equipped' : ''}`}
              onClick={() => {
                if (tab === 'hints') {
                  if (state.coins < item.price) { showToast('Not enough coins!', 'error'); return; }
                  dispatch({ type: 'SPEND_COINS', amount: item.price });
                  dispatch({ type: 'ADD_HINTS', amount: item.id === 'hints5' ? 5 : 15 });
                  showToast(`Purchased ${item.name}!`, 'success'); return;
                }
                if (!owned) {
                  if (state.coins < item.price) { showToast('Not enough coins!', 'error'); return; }
                  dispatch({ type: 'BUY_ITEM', itemId: item.id, price: item.price });
                  showToast(`Purchased!`, 'success');
                } else {
                  dispatch({ type: 'EQUIP_ITEM', category: tab, itemId: item.id });
                  showToast('Equipped!', 'info');
                }
              }}>
              <div className="store-item-preview">{item.icon}</div>
              <h4>{item.name}</h4>
              {owned ? <span className={`store-item-badge ${equipped ? 'badge-equipped' : 'badge-owned'}`}>{equipped ? 'Equipped' : 'Owned'}</span>
                : <div className="store-item-price"><div className="coin-icon" style={{ width: 14, height: 14 }} />{item.price}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const DAILY_REWARDS = [
  { icon: '🪙', amount: 50, type: 'coins' }, { icon: '💡', amount: 1, type: 'hints' },
  { icon: '🪙', amount: 100, type: 'coins' }, { icon: '💡', amount: 2, type: 'hints' },
  { icon: '🪙', amount: 150, type: 'coins' }, { icon: '💎', amount: 3, type: 'hints' },
  { icon: '👑', amount: 500, type: 'coins' },
];

function DailyScreen({ state, dispatch, navigate, showToast }: ScreenProps) {
  const claimed = isDailyRewardClaimed(state);
  const day = state.dailyReward.currentDay || 0;
  const todayIdx = day % 7;
  const reward = DAILY_REWARDS[todayIdx];
  return (
    <div id="daily" className="screen screen-enter">
      <TopBar title="Daily Reward" onBack={() => navigate('home')} coins={state.coins} />
      <div className="daily-calendar">
        {DAILY_REWARDS.map((r, i) => {
          const isClaimed = i < todayIdx || (i === todayIdx && claimed);
          const isToday = i === todayIdx && !claimed;
          return (
            <div key={i} className={`day-cell${isClaimed ? ' claimed' : ''}${isToday ? ' today' : ''}${i > todayIdx ? ' locked' : ''}`}>
              <div className="day-num">Day {i + 1}</div>
              <div className="day-reward">{r.icon}</div>
              <div className="day-amount">{r.type === 'coins' ? `${r.amount}c` : `${r.amount}h`}</div>
              {isClaimed && <div className="day-check">✓</div>}
            </div>
          );
        })}
      </div>
      <div className="daily-claim-section">
        <div className="daily-claim-info">
          <h3>{claimed ? 'Come Back Tomorrow' : `Day ${todayIdx + 1} Reward`}</h3>
          <p>{claimed ? 'Already claimed today.' : `Claim ${reward.icon} ${reward.type === 'coins' ? reward.amount + ' coins' : reward.amount + ' hints'}!`}</p>
        </div>
        {!claimed && <button className="btn btn-gold btn-lg" style={{ width: '100%' }} onClick={() => { dispatch({ type: 'CLAIM_DAILY' }); showToast('Reward claimed!', 'success'); }}>
          Claim {reward.icon} {reward.type === 'coins' ? `${reward.amount} Coins` : `${reward.amount} Hints`}
        </button>}
      </div>
    </div>
  );
}

const ACHIEVEMENTS = [
  { id: 'first', icon: '🏁', title: 'First Step', desc: 'Complete your first level', check: (s: GameState) => Object.keys(s.levels).length >= 1 },
  { id: 'ten', icon: '🔟', title: 'Ten Down', desc: 'Complete 10 levels', check: (s: GameState) => Object.keys(s.levels).length >= 10 },
  { id: 'fifty', icon: '💯', title: 'Half Century', desc: 'Complete 50 levels', check: (s: GameState) => Object.keys(s.levels).length >= 50 },
  { id: 'perfect10', icon: '⭐', title: 'Perfectionist', desc: '3 stars on 10 levels', check: (s: GameState) => Object.values(s.levels).filter(l => l.stars === 3).length >= 10 },
  { id: 'rich', icon: '🪙', title: 'Coin Collector', desc: 'Earn 1,000 coins total', check: (s: GameState) => (s.stats?.coinsEarned || 0) >= 1000 },
];

function AchievementsScreen({ state, navigate }: ScreenProps) {
  return (
    <div id="achievements" className="screen screen-enter">
      <TopBar title="Achievements" onBack={() => navigate('home')} coins={state.coins} />
      <div className="achievements-list">
        {ACHIEVEMENTS.map(a => {
          const unlocked = a.check(state);
          return (
            <div key={a.id} className={`achievement-row${unlocked ? ' unlocked' : ''}`}>
              <div className="ach-icon">{a.icon}</div>
              <div className="ach-info"><h4>{a.title}</h4><p>{a.desc}</p></div>
              <div className="ach-status">{unlocked ? <span className="ach-check">★</span> : <span className="ach-lock">🔒</span>}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function StatsScreen({ state, navigate }: ScreenProps) {
  const completed = Object.keys(state.levels).length;
  const stars = Object.values(state.levels).reduce((s, l) => s + (l.stars || 0), 0);
  return (
    <div id="stats-screen" className="screen screen-enter">
      <TopBar title="Statistics" onBack={() => navigate('home')} coins={state.coins} />
      <div className="stats-grid">
        {[['Levels Completed', completed, 'var(--cyan)'], ['Total Stars', stars, 'var(--gold)'], ['Coins Earned', state.stats?.coinsEarned || state.coins, 'var(--gold)'], ['Hints Used', state.stats?.hintsUsed || 0, 'var(--violet)'], ['Worlds Reached', Math.ceil(completed / 50) || 1, 'var(--violet)'], ['Completion', `${Math.round((completed / 500) * 100)}%`, 'var(--cyan)']].map(([label, val, color]) => (
          <div key={label as string} className="stat-big-card">
            <div className="val" style={{ color: color as string }}>{val}</div>
            <div className="lbl">{label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Hook used in BoardCanvas
import { useEffect } from 'react';
