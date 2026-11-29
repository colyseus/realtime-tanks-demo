import * as THREE from "three";

export class TurretEntity {
  readonly group = new THREE.Group();
  readonly structure = new THREE.Group();
  private readonly rubble = new THREE.Group();
  private readonly armor: THREE.MeshStandardMaterial;
  private hitAt = -Infinity;

  constructor(readonly color: number, x: number, z: number) {
    this.group.position.set(x, 0, z);
    this.armor = new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
    const stone = new THREE.MeshStandardMaterial({ color: 0x33455c, roughness: 0.9 });

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.9, 0.25, 8), stone);
    base.position.y = 0.125;
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.75, 1.4, 8), this.armor);
    column.position.y = 0.95;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.58, 0.29, 8), stone);
    rim.position.y = 1.62;
    this.structure.add(column, rim);

    const crenelGeometry = new THREE.BoxGeometry(0.31, 0.3, 0.27);
    for (let i = 0; i < 4; i++) {
      const angle = i * Math.PI / 2;
      const crenel = new THREE.Mesh(crenelGeometry, this.armor);
      crenel.position.set(Math.sin(angle) * 0.56, 1.86, Math.cos(angle) * 0.56);
      crenel.rotation.y = angle;
      this.structure.add(crenel);
    }

    const debrisGeometry = new THREE.BoxGeometry(0.5, 0.27, 0.35);
    for (const [offsetX, offsetZ, angle] of [[-0.3, 0.03, 0.4], [0.22, 0.31, -0.6], [0.33, -0.24, 0.8]]) {
      const debris = new THREE.Mesh(debrisGeometry, stone);
      debris.position.set(offsetX, 0.35, offsetZ);
      debris.rotation.set(0.35, angle, 0.2);
      this.rubble.add(debris);
    }
    this.rubble.visible = false;
    this.group.add(base, this.structure, this.rubble);
    this.group.traverse(object => {
      if (object instanceof THREE.Mesh) object.castShadow = true;
    });
  }

  setHealth(hp: number, hit: boolean) {
    this.structure.visible = hp > 0;
    this.rubble.visible = hp === 0;
    if (hit) this.hitAt = performance.now();
  }

  update(now: number) {
    const flash = Math.max(0, 1 - (now - this.hitAt) / 230);
    this.armor.emissive.setScalar(0.65 * flash);
  }
}
