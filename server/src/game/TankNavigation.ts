import { Block } from "./Block";
import { findGridPath, type Point } from "./Pathfinding";

const CELL_SIZE = 0.5;

export class TankNavigation {
  private readonly columns: number;
  private readonly rows: number;
  private readonly blocked: boolean[];

  constructor(
    private readonly width: number,
    private readonly height: number,
    private readonly radius: number,
    private readonly blocks: readonly Block[]
  ) {
    this.columns = Math.ceil(width / CELL_SIZE);
    this.rows = Math.ceil(height / CELL_SIZE);
    this.blocked = Array.from({ length: this.columns * this.rows }, (_, i) => {
      const center = this.cellCenter(i % this.columns, Math.floor(i / this.columns));
      return !this.canStand(...center);
    });
  }

  destination(x: number, y: number): Point | null {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    if (x < 0 || x > this.width || y < 0 || y > this.height) return null;

    const target: Point = [
      Math.max(this.radius, Math.min(x, this.width - this.radius)),
      Math.max(this.radius, Math.min(y, this.height - this.radius)),
    ];
    return this.canStand(...target) ? target : null;
  }

  findPath(from: Point, to: Point): Point[] | null {
    if (this.canTravel(from, to)) return [to];

    const start = this.nearestCell(from);
    const goal = this.nearestCell(to);
    if (!start || !goal) return null;

    const cells = findGridPath(this.columns, this.isBlocked, start, goal);
    if (!cells) return null;

    return [this.cellCenter(...start), ...cells.map(cell => this.cellCenter(...cell)), to];
  }

  canStand(x: number, y: number): boolean {
    return x >= this.radius && x <= this.width - this.radius &&
      y >= this.radius && y <= this.height - this.radius &&
      // Allow the tank to touch a wall while keeping its center outside the obstacle.
      !this.blocks.some(block => block.collideCircle(x, y, this.radius - 1e-6));
  }

  private isBlocked = (x: number, y: number): boolean => {
    return x < 0 || x >= this.columns || y < 0 || y >= this.rows ||
      this.blocked[y * this.columns + x];
  };

  private cellCenter(x: number, y: number): Point {
    return [(x + 0.5) * CELL_SIZE, (y + 0.5) * CELL_SIZE];
  }

  private nearestCell(point: Point): Point | null {
    const [x, y] = point;
    const column = Math.floor(x / CELL_SIZE);
    const row = Math.floor(y / CELL_SIZE);
    let nearest: Point | null = null;
    let bestDistance = Infinity;

    for (let gy = row - 1; gy <= row + 1; gy++) {
      for (let gx = column - 1; gx <= column + 1; gx++) {
        if (this.isBlocked(gx, gy)) continue;
        const center = this.cellCenter(gx, gy);
        const distance = Math.hypot(x - center[0], y - center[1]);
        if (distance < bestDistance && this.canTravel(point, center)) {
          bestDistance = distance;
          nearest = [gx, gy];
        }
      }
    }
    return nearest;
  }

  private canTravel([x, y]: Point, [targetX, targetY]: Point): boolean {
    const dx = targetX - x;
    const dy = targetY - y;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (CELL_SIZE / 2)));
    for (let i = 1; i <= steps; i++) {
      if (!this.canStand(x + dx * i / steps, y + dy * i / steps)) return false;
    }
    return true;
  }
}
