import * as THREE from "three";
import { LEVEL } from "./MapRenderer";
import type { PlayerEntity } from "./Player";
import type { MinionEntity } from "./Minion";
import type { TurretEntity } from "./Turret";

interface ArenaView {
  tanks: Map<string, PlayerEntity>;
  minions: Map<string, MinionEntity>;
  turrets: Map<string, TurretEntity>;
  pickableMeshes: Map<string, THREE.Group>;
  bulletMeshes: Map<string, THREE.Mesh>;
  mySessionId: string;
}

type Point = [x: number, y: number, z: number];

export class CanvasArenaRenderer {
  readonly domElement = document.createElement("canvas");
  readonly info = { render: { frame: 0 } };
  private readonly ctx = this.domElement.getContext("2d")!;
  private width = 1;
  private height = 1;
  private pixelRatio = 1;

  setPixelRatio(ratio: number) {
    this.pixelRatio = ratio;
  }

  setSize(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.domElement.width = Math.round(width * this.pixelRatio);
    this.domElement.height = Math.round(height * this.pixelRatio);
    this.domElement.style.width = `${width}px`;
    this.domElement.style.height = `${height}px`;
  }

  render(camera: THREE.OrthographicCamera, view: ArenaView) {
    const ctx = this.ctx;
    camera.updateMatrixWorld();
    ctx.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
    ctx.fillStyle = "#0d1b2a";
    ctx.fillRect(0, 0, this.width, this.height);

    const vector = new THREE.Vector3();
    const project = ([x, y, z]: Point): [number, number] => {
      vector.set(x, y, z).project(camera);
      return [(vector.x + 1) * this.width / 2, (1 - vector.y) * this.height / 2];
    };

    const polygon = (points: Point[], color: string) => {
      ctx.beginPath();
      ctx.moveTo(...project(points[0]));
      for (const point of points.slice(1)) ctx.lineTo(...project(point));
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    };
    const line = (from: Point, to: Point) => {
      ctx.moveTo(...project(from));
      ctx.lineTo(...project(to));
    };
    const circle = (point: Point, radius: number, color: string) => {
      ctx.beginPath();
      ctx.arc(...project(point), radius, 0, 2 * Math.PI);
      ctx.fillStyle = color;
      ctx.fill();
    };

    const slab = (x: number, z: number, w: number, d: number, height: number, top: string, side: string) => {
      const left = x - w / 2, right = x + w / 2;
      const back = z - d / 2, front = z + d / 2;
      polygon([[left, height, front], [right, height, front], [right, 0, front], [left, 0, front]], side);
      polygon([[right, height, front], [right, height, back], [right, 0, back], [right, 0, front]], side);
      polygon([[left, height, back], [right, height, back], [right, height, front], [left, height, front]], top);
    };

    const scale = this.height / (camera.top - camera.bottom);
    const health = (point: Point, ratio: number, width: number) => {
      const [x, y] = project(point);
      ctx.fillStyle = "#0b1321";
      ctx.fillRect(x - width / 2 - 1, y - 1, width + 2, 5);
      ctx.fillStyle = "#a9ee92";
      ctx.fillRect(x - width / 2, y, width * ratio, 3);
    };

    polygon([[0, 0, 0], [48, 0, 0], [48, 0, 48], [0, 0, 48]], "#334761");
    ctx.beginPath();
    for (let i = 0; i <= 48; i += 2) {
      line([i, 0, 0], [i, 0, 48]);
      line([0, 0, i], [48, 0, i]);
    }
    ctx.lineWidth = 1;
    ctx.strokeStyle = "#3e5676";
    ctx.stroke();

    const turrets = [...view.turrets.values()];
    if (turrets.length === 2) {
      const [a, b] = turrets.map(turret => turret.group.position);
      ctx.beginPath();
      ctx.setLineDash([7, 5]);
      ctx.strokeStyle = "#9db8d1";
      line([a.x, 0, a.z], [b.x, 0, b.z]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const drawables: { depth: number; draw: () => void }[] = [];
    for (const [x, z, w, d] of LEVEL) {
      drawables.push({ depth: x + z, draw: () => slab(x, z, w, d, 1.2, "#426790", "#1c344f") });
    }
    for (const turret of turrets) {
      const { x, z } = turret.group.position;
      const color = new THREE.Color(turret.color).getStyle();
      drawables.push({ depth: x + z, draw: () => {
        slab(x, z, 1.8, 1.8, 0.24, "#8294ad", "#243346");
        if (turret.structure.visible) {
          slab(x, z, 1.45, 1.45, 1.55, color, "#273953");
          slab(x, z, 1.17, 1.17, 1.95, color, "#1b2a42");
        } else {
          slab(x, z, 1.1, 0.85, 0.45, "#627185", "#243346");
        }
      } });
    }
    for (const minion of view.minions.values()) {
      const { x, z } = minion.group.position;
      drawables.push({ depth: x + z, draw: () => {
        slab(x, z, 0.65, 0.65, 0.8, minion.displayColor, "#182a42");
        health([x, 1.15, z], minion.healthRatio, scale * 0.8);
      } });
    }
    for (const [id, tank] of view.tanks) {
      if (!tank.body.visible) continue;
      const { x, z } = tank.group.position;
      const color = tank.teamIndicator.material.color.getStyle();
      const radius = scale * 0.46;
      drawables.push({ depth: x + z, draw: () => {
        circle([x, 0, z], radius * 1.42, id === view.mySessionId ? "#e3edff" : "#0f192a");
        circle([x, 0.35, z], radius, color);
        circle([x, 0.95, z], radius * 0.55, "#bdcddd");
        const angle = THREE.MathUtils.degToRad(tank.targetAngle);
        ctx.beginPath();
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        line([x, 0, z], [x + 1.4 * Math.sin(angle), 0, z + 1.4 * Math.cos(angle)]);
        ctx.stroke();
        health([x, 1.55, z], tank.healthBar.scale.x / 1.4, scale);
      } });
    }
    drawables.sort((a, b) => a.depth - b.depth);
    for (const drawable of drawables) drawable.draw();

    for (const group of view.pickableMeshes.values()) {
      const { x, y, z } = group.position;
      const mesh = group.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
      circle([x, y, z], scale * 0.15, mesh.material.color.getStyle());
    }
    for (const bullet of view.bulletMeshes.values()) {
      const { x, y, z } = bullet.position;
      circle([x, y, z], 3, "#ffe999");
    }
    this.info.render.frame++;
  }
}
