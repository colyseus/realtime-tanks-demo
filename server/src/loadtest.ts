import { Callbacks, Client } from "@colyseus/sdk";
import { cli, Options } from "@colyseus/loadtest";
import { findGridPath } from "./game/Pathfinding";
import { LEVEL } from "./rooms/BattleRoom";
import type { BattleState } from "./schema/BattleState";

// Bot behaviour constants
const TICK_MS = 100;
const CHASE_RANGE = 20;
const SHOOT_RANGE = 14;
const PICKUP_RANGE = 10;
const TANK_RADIUS = 0.75;
const PATH_RECOMPUTE_MS = 500;
const WAYPOINT_REACH_DIST = 0.8;

// ── Navigation grid (A* pathfinding) ────────────────────────

const GRID_SIZE = 48;
const CELL_SIZE = 1; // 1 world unit per cell
const INFLATE = Math.ceil(TANK_RADIUS); // inflate obstacles by tank radius

// Build walkability grid once (true = blocked)
const blocked: boolean[] = new Array(GRID_SIZE * GRID_SIZE).fill(false);

for (const [cx, cy, w, h] of LEVEL) {
  const minGX = Math.floor(cx - w / 2 - INFLATE);
  const minGY = Math.floor(cy - h / 2 - INFLATE);
  const maxGX = Math.ceil(cx + w / 2 + INFLATE);
  const maxGY = Math.ceil(cy + h / 2 + INFLATE);
  for (let gy = Math.max(0, minGY); gy < Math.min(GRID_SIZE, maxGY); gy++) {
    for (let gx = Math.max(0, minGX); gx < Math.min(GRID_SIZE, maxGX); gx++) {
      blocked[gy * GRID_SIZE + gx] = true;
    }
  }
}

// Also block map edges
for (let i = 0; i < GRID_SIZE; i++) {
  blocked[i] = true;                           // top row
  blocked[(GRID_SIZE - 1) * GRID_SIZE + i] = true; // bottom row
  blocked[i * GRID_SIZE] = true;               // left col
  blocked[i * GRID_SIZE + GRID_SIZE - 1] = true;   // right col
}

function isBlocked(gx: number, gy: number): boolean {
  if (gx < 0 || gy < 0 || gx >= GRID_SIZE || gy >= GRID_SIZE) return true;
  return blocked[gy * GRID_SIZE + gx];
}

function worldToGrid(wx: number, wy: number): [number, number] {
  return [
    Math.max(0, Math.min(GRID_SIZE - 1, Math.floor(wx / CELL_SIZE))),
    Math.max(0, Math.min(GRID_SIZE - 1, Math.floor(wy / CELL_SIZE))),
  ];
}

function gridToWorld(gx: number, gy: number): [number, number] {
  return [gx * CELL_SIZE + CELL_SIZE / 2, gy * CELL_SIZE + CELL_SIZE / 2];
}

// A* pathfinding — returns list of world-space waypoints (excluding start)
function findPath(fromX: number, fromY: number, toX: number, toY: number): [number, number][] | null {
  const [sx, sy] = worldToGrid(fromX, fromY);
  const [ex, ey] = worldToGrid(toX, toY);

  if (sx === ex && sy === ey) return [];
  if (isBlocked(ex, ey)) {
    // Target is inside a wall — find nearest unblocked cell
    let bestDist = Infinity;
    let bestX = ex, bestY = ey;
    for (let r = 1; r <= 3; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const nx = ex + dx, ny = ey + dy;
          if (!isBlocked(nx, ny)) {
            const d = dx * dx + dy * dy;
            if (d < bestDist) { bestDist = d; bestX = nx; bestY = ny; }
          }
        }
      }
      if (bestDist < Infinity) break;
    }
    if (bestDist === Infinity) return null;
    return findPath(fromX, fromY, ...gridToWorld(bestX, bestY));
  }

  return findGridPath(GRID_SIZE, isBlocked, [sx, sy], [ex, ey])
    ?.map(([x, y]) => gridToWorld(x, y)) ?? null;
}

// ── Interfaces ──────────────────────────────────────────────

interface EnemyInfo {
  x: number;
  y: number;
  dead: boolean;
  team: number;
  hp: number;
}

interface PickableInfo {
  x: number;
  y: number;
  type: string;
}

// ── Main ────────────────────────────────────────────────────

async function main(options: Options) {
  const client = new Client(options.endpoint);
  const room = await client.joinOrCreate<BattleState>(options.roomName);
  const callbacks = Callbacks.get(room);

  let myX = 0;
  let myY = 0;
  let myTeam = -1;
  let myDead = true;
  let myHp = 10;
  let myShield = 0;

  // Pathfinding state
  let currentPath: [number, number][] = [];
  let pathTargetX = 0;
  let pathTargetY = 0;
  let lastPathTime = 0;

  const enemies = new Map<string, EnemyInfo>();
  const pickables = new Map<string, PickableInfo>();

  // Track all tanks
  callbacks.onAdd("tanks", (tank, key) => {
    if (key === room.sessionId) {
      myX = tank.x;
      myY = tank.y;
      myTeam = tank.team;
      myDead = tank.dead;
      myHp = tank.hp;
      myShield = tank.shield;
      callbacks.listen(tank, "x", (v: number) => (myX = v));
      callbacks.listen(tank, "y", (v: number) => (myY = v));
      callbacks.listen(tank, "dead", (v: boolean) => (myDead = v));
      callbacks.listen(tank, "hp", (v: number) => (myHp = v));
      callbacks.listen(tank, "shield", (v: number) => (myShield = v));
    } else {
      const info: EnemyInfo = { x: tank.x, y: tank.y, dead: tank.dead, team: tank.team, hp: tank.hp };
      enemies.set(key, info);
      callbacks.listen(tank, "x", (v: number) => (info.x = v));
      callbacks.listen(tank, "y", (v: number) => (info.y = v));
      callbacks.listen(tank, "dead", (v: boolean) => (info.dead = v));
      callbacks.listen(tank, "hp", (v: number) => (info.hp = v));
    }
  });

  callbacks.onRemove("tanks", (_tank, key) => {
    enemies.delete(key);
  });

  // Track pickables
  callbacks.onAdd("pickables", (pick, key) => {
    const info: PickableInfo = { x: pick.x, y: pick.y, type: pick.type };
    pickables.set(key, info);
  });

  callbacks.onRemove("pickables", (_pick, key) => {
    pickables.delete(key);
  });

  // Bot AI loop
  const interval = setInterval(() => {
    if (myDead) {
      room.send("shoot", false);
      room.send("move", { x: 0, y: 0 });
      currentPath = [];
      return;
    }

    const now = Date.now();

    // Find closest enemy on a different team
    let closestEnemy: EnemyInfo | null = null;
    let closestDist = Infinity;

    for (const [, enemy] of enemies) {
      if (enemy.dead || enemy.team === myTeam) continue;
      const dx = enemy.x - myX;
      const dy = enemy.y - myY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < closestDist) {
        closestDist = dist;
        closestEnemy = enemy;
      }
    }

    // Check for nearby pickables worth grabbing
    let bestPickable: PickableInfo | null = null;
    let bestPickDist = Infinity;

    for (const [, pick] of pickables) {
      const dx = pick.x - myX;
      const dy = pick.y - myY;
      const dist = Math.sqrt(dx * dx + dy * dy);

      const wantRepair = pick.type === "repair" && myHp < 7;
      const wantShield = pick.type === "shield" && myShield === 0;
      const wantDamage = pick.type === "damage";

      if ((wantRepair || wantShield || wantDamage) && dist < PICKUP_RANGE && dist < bestPickDist) {
        bestPickDist = dist;
        bestPickable = pick;
      }
    }

    // Decide movement target
    let targetX: number;
    let targetY: number;
    let shouldShoot = false;

    const goForPickup = bestPickable && (myHp < 5 || !closestEnemy || closestDist > CHASE_RANGE || bestPickDist < 3);

    if (goForPickup && bestPickable) {
      targetX = bestPickable.x;
      targetY = bestPickable.y;
      if (closestEnemy && closestDist < SHOOT_RANGE) {
        shouldShoot = true;
      }
    } else if (closestEnemy && closestDist < CHASE_RANGE) {
      targetX = closestEnemy.x;
      targetY = closestEnemy.y;
      shouldShoot = closestDist < SHOOT_RANGE;
    } else {
      // Wander toward center
      targetX = 24 + (Math.random() - 0.5) * 10;
      targetY = 24 + (Math.random() - 0.5) * 10;
    }

    // Recompute path if target moved significantly or enough time has passed
    const targetMoved = Math.abs(targetX - pathTargetX) + Math.abs(targetY - pathTargetY) > 2;
    if (currentPath.length === 0 || targetMoved || now - lastPathTime > PATH_RECOMPUTE_MS) {
      const newPath = findPath(myX, myY, targetX, targetY);
      if (newPath) {
        currentPath = newPath;
        pathTargetX = targetX;
        pathTargetY = targetY;
        lastPathTime = now;
      }
    }

    // Consume reached waypoints
    while (currentPath.length > 0) {
      const [wx, wy] = currentPath[0];
      const dx = wx - myX;
      const dy = wy - myY;
      if (Math.sqrt(dx * dx + dy * dy) < WAYPOINT_REACH_DIST) {
        currentPath.shift();
      } else {
        break;
      }
    }

    // Move toward next waypoint (or directly toward target if path is empty)
    let moveX = 0;
    let moveY = 0;

    const [nextX, nextY] = currentPath.length > 0
      ? currentPath[0]
      : [targetX, targetY];

    const dx = nextX - myX;
    const dy = nextY - myY;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist > 0.3) {
      moveX = Math.round(dx / dist);
      moveY = Math.round(dy / dist);
    }

    room.send("move", { x: moveX, y: moveY });

    // Aim at closest enemy
    if (closestEnemy) {
      const aimDx = closestEnemy.x - myX;
      const aimDy = closestEnemy.y - myY;
      let aimAngle = Math.atan2(aimDx, aimDy) * (180 / Math.PI);
      aimAngle = ((aimAngle % 360) + 360) % 360;
      room.send("target", aimAngle);
    }

    room.send("shoot", shouldShoot);
  }, TICK_MS);

  room.onLeave(() => clearInterval(interval));
}

cli(main);
