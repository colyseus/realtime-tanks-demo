import * as THREE from "three";

const HEALTH_WIDTH = 0.9;
const HEALTH_HEIGHT = 0.12;

export class MinionEntity {
  readonly group = new THREE.Group();
  targetX: number;
  targetZ: number;

  private readonly model = new THREE.Group();
  private readonly bodyMaterial: THREE.MeshStandardMaterial;
  private readonly helmetMaterial: THREE.MeshStandardMaterial;
  private readonly healthBackground: THREE.Sprite;
  private readonly healthFill: THREE.Sprite;
  private walkPhase = 0;
  private attackedAt = -Infinity;
  private hitAt = -Infinity;

  constructor(color: number, x: number, z: number, hp: number, private readonly maxHp: number) {
    this.group.position.set(x, 0, z);
    this.targetX = x;
    this.targetZ = z;

    this.bodyMaterial = new THREE.MeshStandardMaterial({ color, roughness: 0.75 });
    this.helmetMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.35),
      roughness: 0.65,
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.42, 0.55, 6), this.bodyMaterial);
    body.position.y = 0.33;
    body.castShadow = true;
    const helmet = new THREE.Mesh(new THREE.DodecahedronGeometry(0.29), this.helmetMaterial);
    helmet.position.y = 0.79;
    helmet.castShadow = true;
    this.model.add(body, helmet);

    this.healthBackground = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x172033 }));
    this.healthBackground.position.y = 1.35;
    this.healthBackground.scale.set(HEALTH_WIDTH + 0.1, HEALTH_HEIGHT + 0.07, 1);
    this.healthFill = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xd7faa2 }));
    this.healthFill.position.y = 1.35;
    this.healthFill.renderOrder = 1;
    this.group.add(this.model, this.healthBackground, this.healthFill);
    this.setHealth(hp);
  }

  setHealth(hp: number, hit = false) {
    const ratio = THREE.MathUtils.clamp(hp / this.maxHp, 0, 1);
    this.healthFill.scale.set(HEALTH_WIDTH * ratio, HEALTH_HEIGHT, 1);
    if (hit) this.hitAt = performance.now();
  }

  attack() {
    this.attackedAt = performance.now();
  }

  get healthRatio() {
    return this.healthFill.scale.x / HEALTH_WIDTH;
  }

  get displayColor() {
    return this.bodyMaterial.emissive.r > 0.4 ? "#edf2ff" : this.bodyMaterial.color.getStyle();
  }

  update(dt: number, now: number) {
    const { position } = this.group;
    const moving = Math.hypot(this.targetX - position.x, this.targetZ - position.z) > 0.015;
    position.x = THREE.MathUtils.damp(position.x, this.targetX, 16, dt);
    position.z = THREE.MathUtils.damp(position.z, this.targetZ, 16, dt);

    if (moving) this.walkPhase += dt * 14;
    const bob = moving ? Math.sin(this.walkPhase) * 0.05 : 0;
    const attack = Math.max(0, 1 - (now - this.attackedAt) / 330);
    const hit = Math.max(0, 1 - (now - this.hitAt) / 260);
    this.model.position.y = bob + 0.18 * attack;
    this.model.scale.set(1 + 0.24 * attack, 1 - 0.13 * attack, 1 + 0.24 * attack);
    this.bodyMaterial.emissive.setScalar(0.75 * hit);
    this.helmetMaterial.emissive.setScalar(0.55 * hit);
  }

  dispose() {
    this.model.traverse((child) => {
      if (child instanceof THREE.Mesh) child.geometry.dispose();
    });
    this.bodyMaterial.dispose();
    this.helmetMaterial.dispose();
    this.healthBackground.material.dispose();
    this.healthFill.material.dispose();
  }
}
