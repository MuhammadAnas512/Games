import type { Level, PathMap, ColorName } from './types';

export const COLORS: Record<ColorName, string> = {
  cyan: '#36E4DA',
  violet: '#9B72FF',
  gold: '#F5C76B',
  coral: '#FF6488',
  emerald: '#4ADE80',
  orange: '#FB923C',
  blue: '#60A5FA',
  rose: '#F472B6',
};

export function cellKey(r: number, c: number) { return `${r},${c}`; }

export function isAdjacent(r1: number, c1: number, r2: number, c2: number) {
  return Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1;
}

export function getAdjacentCells(r: number, c: number, size: number): [number, number][] {
  const adj: [number, number][] = [];
  if (r > 0) adj.push([r-1, c]);
  if (r < size-1) adj.push([r+1, c]);
  if (c > 0) adj.push([r, c-1]);
  if (c < size-1) adj.push([r, c+1]);
  return adj;
}

export function getDotColor(r: number, c: number, pairs: Level['pairs']): ColorName | null {
  for (const [col, start, end] of pairs) {
    if ((start[0] === r && start[1] === c) || (end[0] === r && end[1] === c)) return col;
  }
  return null;
}

export function getOtherEndpoint(r: number, c: number, color: ColorName, pairs: Level['pairs']): [number, number] | null {
  const p = pairs.find(([col]) => col === color);
  if (!p) return null;
  const [, s, e] = p;
  if (s[0] === r && s[1] === c) return e;
  if (e[0] === r && e[1] === c) return s;
  return null;
}

export function getOccupied(paths: PathMap, excludeColor?: string): Set<string> {
  const occ = new Set<string>();
  for (const [col, path] of Object.entries(paths)) {
    if (col === excludeColor) continue;
    path.forEach(([r, c]) => occ.add(cellKey(r, c)));
  }
  return occ;
}

export function isPathComplete(path: [number, number][], color: ColorName, pairs: Level['pairs']): boolean {
  if (path.length < 2) return false;
  const [r0, c0] = path[0];
  const last = path[path.length - 1];
  const target = getOtherEndpoint(r0, c0, color, pairs);
  return !!target && last[0] === target[0] && last[1] === target[1];
}

export function checkLevelComplete(paths: PathMap, level: Level): boolean {
  for (const [color] of level.pairs) {
    const path = paths[color];
    if (!path || !isPathComplete(path, color, level.pairs)) return false;
  }
  if (!level.fillRequired) return true;
  const used = new Set<string>();
  for (const path of Object.values(paths)) {
    path.forEach(([r, c]) => used.add(cellKey(r, c)));
  }
  return used.size === level.grid * level.grid;
}

export function countFilledCells(paths: PathMap): number {
  const used = new Set<string>();
  for (const path of Object.values(paths)) {
    path.forEach(([r, c]) => used.add(cellKey(r, c)));
  }
  return used.size;
}

export function calcStars(moves: number, level: Level): number {
  if (moves <= level.threeStar) return 3;
  if (moves <= level.twoStar) return 2;
  return 1;
}

/** BFS from start to end avoiding occupied cells */
export function bfsPath(
  startR: number, startC: number,
  endR: number, endC: number,
  gridSize: number,
  occupied: Set<string>
): [number, number][] | null {
  type State = { r: number; c: number; path: [number, number][] };
  const queue: State[] = [{ r: startR, c: startC, path: [[startR, startC]] }];
  const visited = new Set([cellKey(startR, startC)]);
  while (queue.length) {
    const { r, c, path } = queue.shift()!;
    if (r === endR && c === endC) return path;
    for (const [nr, nc] of getAdjacentCells(r, c, gridSize)) {
      const k = cellKey(nr, nc);
      if (!visited.has(k) && (!occupied.has(k) || (nr === endR && nc === endC))) {
        visited.add(k);
        queue.push({ r: nr, c: nc, path: [...path, [nr, nc]] });
      }
    }
  }
  return null;
}

export function getHint(paths: PathMap, level: Level): { color: ColorName; path: [number, number][] } | null {
  for (const [color, , end] of level.pairs) {
    const path = paths[color] || [];
    if (isPathComplete(path, color, level.pairs)) continue;
    const start: [number, number] = path.length > 0 ? path[path.length - 1] : level.pairs.find(([c]) => c === color)![1];
    const occ = getOccupied(paths, color);
    const hint = bfsPath(start[0], start[1], end[0], end[1], level.grid, occ);
    if (hint) return { color, path: hint };
  }
  return null;
}
