export type Point = [x: number, y: number];

// 8-directional neighbors
const DIRECTIONS = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [1, -1], [-1, 1], [-1, -1],
];
const SQRT2 = Math.SQRT2;

// Returns grid cells from the first step through the destination.
export function findGridPath(
  width: number,
  isBlocked: (x: number, y: number) => boolean,
  [sx, sy]: Point,
  [ex, ey]: Point
): Point[] | null {
  const gScore = new Map<number, number>();
  const fScore = new Map<number, number>();
  const cameFrom = new Map<number, number>();

  const key = (x: number, y: number) => y * width + x;
  const heuristic = (x: number, y: number) => {
    const dx = Math.abs(x - ex), dy = Math.abs(y - ey);
    return Math.max(dx, dy) + (SQRT2 - 1) * Math.min(dx, dy); // octile distance
  };

  const startKey = key(sx, sy);
  const endKey = key(ex, ey);
  gScore.set(startKey, 0);
  fScore.set(startKey, heuristic(sx, sy));

  const open: number[] = [startKey];
  const inOpen = new Set<number>([startKey]);
  const closed = new Set<number>();

  while (open.length > 0) {
    // Find node with lowest f-score
    let bestIdx = 0;
    let bestF = fScore.get(open[0])!;
    for (let i = 1; i < open.length; i++) {
      const f = fScore.get(open[i])!;
      if (f < bestF) { bestF = f; bestIdx = i; }
    }

    const currentKey = open[bestIdx];
    open[bestIdx] = open[open.length - 1];
    open.pop();
    inOpen.delete(currentKey);

    if (currentKey === endKey) {
      // Reconstruct path
      const path: Point[] = [];
      let cur = endKey;
      while (cur !== startKey) {
        const gx = cur % width;
        const gy = (cur - gx) / width;
        path.push([gx, gy]);
        cur = cameFrom.get(cur)!;
      }
      path.reverse();
      return path;
    }

    closed.add(currentKey);
    const cx = currentKey % width;
    const cy = (currentKey - cx) / width;
    const currentG = gScore.get(currentKey)!;

    for (const [ddx, ddy] of DIRECTIONS) {
      const nx = cx + ddx;
      const ny = cy + ddy;
      if (isBlocked(nx, ny)) continue;

      // For diagonal moves, check that both adjacent cardinal cells are free
      if (ddx !== 0 && ddy !== 0) {
        if (isBlocked(cx + ddx, cy) || isBlocked(cx, cy + ddy)) continue;
      }

      const nk = key(nx, ny);
      if (closed.has(nk)) continue;

      const moveCost = (ddx !== 0 && ddy !== 0) ? SQRT2 : 1;
      const tentativeG = currentG + moveCost;

      const prevG = gScore.get(nk);
      if (prevG !== undefined && tentativeG >= prevG) continue;

      gScore.set(nk, tentativeG);
      fScore.set(nk, tentativeG + heuristic(nx, ny));
      cameFrom.set(nk, currentKey);

      if (!inOpen.has(nk)) {
        open.push(nk);
        inOpen.add(nk);
      }
    }
  }

  return null; // no path found
}
