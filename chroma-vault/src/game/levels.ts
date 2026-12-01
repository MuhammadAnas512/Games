import type { Level, ColorName } from './types';

export const HAND_CRAFTED_LEVELS: Level[] = [
  { id:1, world:1, name:'First Light',  grid:5, pairs:[['cyan',[0,0],[4,0]],['violet',[0,4],[4,4]]], fillRequired:false, twoStar:12, threeStar:8 },
  { id:2, world:1, name:'Two Streams',  grid:5, pairs:[['cyan',[0,0],[4,4]],['violet',[0,4],[4,0]]], fillRequired:false, twoStar:14, threeStar:10 },
  { id:3, world:1, name:'Triple Flow',  grid:5, pairs:[['cyan',[0,0],[4,0]],['violet',[0,2],[4,2]],['gold',[0,4],[4,4]]], fillRequired:false, twoStar:18, threeStar:12 },
  { id:4, world:1, name:'Crossing Paths', grid:5, pairs:[['cyan',[0,0],[3,4]],['violet',[0,4],[3,0]],['gold',[2,2],[4,2]]], fillRequired:false, twoStar:20, threeStar:14 },
  { id:5, world:1, name:'Full Grid',    grid:5, pairs:[['cyan',[0,0],[4,4]],['violet',[0,4],[4,0]],['gold',[0,2],[4,2]]], fillRequired:true, twoStar:28, threeStar:20 },
  { id:6, world:1, name:'Four Colors',  grid:5, pairs:[['cyan',[0,0],[2,4]],['violet',[0,4],[2,0]],['gold',[4,0],[4,2]],['coral',[2,2],[4,4]]], fillRequired:false, twoStar:22, threeStar:16 },
  { id:7, world:1, name:'Spiral',       grid:6, pairs:[['cyan',[0,0],[5,5]],['violet',[0,5],[5,0]],['gold',[0,2],[5,2]]], fillRequired:false, twoStar:24, threeStar:18 },
  { id:8, world:1, name:'Maze Flow',    grid:6, pairs:[['cyan',[0,0],[3,5]],['violet',[0,5],[3,0]],['gold',[0,3],[5,3]],['coral',[3,3],[5,0]]], fillRequired:false, twoStar:28, threeStar:20 },
  { id:9, world:1, name:'Five Colors',  grid:6, pairs:[['cyan',[0,0],[5,5]],['violet',[0,5],[5,0]],['gold',[0,3],[5,3]],['coral',[3,0],[3,5]],['emerald',[1,1],[4,4]]], fillRequired:false, twoStar:32, threeStar:24 },
  { id:10, world:1, name:'Full Grid 6', grid:6, pairs:[['cyan',[0,0],[5,5]],['violet',[0,5],[5,0]],['gold',[0,2],[5,2]],['coral',[0,4],[5,4]]], fillRequired:true, twoStar:36, threeStar:28 },
];

/** Deterministic level generator using seeded pseudo-random */
function seededRandom(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xFFFFFFFF;
  };
}

export function getLevel(id: number): Level {
  const pre = HAND_CRAFTED_LEVELS.find(l => l.id === id);
  if (pre) return pre;

  const world = Math.ceil(id / 50);
  const pos = ((id - 1) % 50) + 1;
  const gridSize = Math.min(5 + Math.floor(pos / 10), 9);
  const numPairs = Math.min(2 + Math.floor(pos / 8), 7);
  const rng = seededRandom(id * 2654435761);
  const pairs: [ColorName, [number, number], [number, number]][] = [];
  const used = new Set<string>();
  const colorsList: ColorName[] = ['cyan','violet','gold','coral','emerald','orange','blue','rose'];

  for (let i = 0; i < numPairs; i++) {
    for (let a = 0; a < 40; a++) {
      const r1 = Math.floor(rng() * gridSize);
      const c1 = Math.floor(rng() * gridSize);
      const r2 = Math.floor(rng() * gridSize);
      const c2 = Math.floor(rng() * gridSize);
      const k1 = `${r1},${c1}`, k2 = `${r2},${c2}`;
      const dist = Math.abs(r1-r2) + Math.abs(c1-c2);
      if (!used.has(k1) && !used.has(k2) && dist >= 2 && dist <= gridSize * 2) {
        used.add(k1); used.add(k2);
        pairs.push([colorsList[i % colorsList.length], [r1, c1], [r2, c2]]);
        break;
      }
    }
  }

  if (pairs.length === 0) {
    pairs.push(['cyan', [0, 0], [gridSize - 1, gridSize - 1]]);
  }

  return {
    id, world,
    name: `Circuit ${pos}`,
    grid: gridSize,
    pairs,
    fillRequired: pos > 35,
    twoStar: gridSize * 8,
    threeStar: gridSize * 6,
  };
}

export const WORLD_DATA = [
  { id:1,  name:'The Awakening',  color:'#36E4DA', colorDim:'rgba(54,228,218,0.15)',  desc:'Rediscover the energy flow' },
  { id:2,  name:'Neon District',  color:'#9B72FF', colorDim:'rgba(155,114,255,0.15)', desc:'Navigate the neon maze' },
  { id:3,  name:'Crystal Chamber',color:'#F5C76B', colorDim:'rgba(245,199,107,0.15)', desc:'Refract pure energy' },
  { id:4,  name:'Quantum Lab',    color:'#4ADE80', colorDim:'rgba(74,222,128,0.15)',  desc:'Bend the rules of physics' },
  { id:5,  name:'Shadow Grid',    color:'#FF6488', colorDim:'rgba(255,100,136,0.15)', desc:'Navigate the darkness' },
  { id:6,  name:'Frozen Circuit', color:'#60A5FA', colorDim:'rgba(96,165,250,0.15)',  desc:'Conduct through ice' },
  { id:7,  name:'Cosmic Rift',    color:'#F472B6', colorDim:'rgba(244,114,182,0.15)', desc:'Traverse the void' },
  { id:8,  name:'Infinity Core',  color:'#FB923C', colorDim:'rgba(251,146,60,0.15)',  desc:'Endless energy streams' },
  { id:9,  name:'Lost Dimension', color:'#E879F9', colorDim:'rgba(232,121,249,0.15)', desc:'Find the hidden path' },
  { id:10, name:'The Final Vault',color:'#F5C76B', colorDim:'rgba(245,199,107,0.15)', desc:'Unlock everything' },
];
