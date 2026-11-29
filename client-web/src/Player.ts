import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";

const TEAM_COLORS = [0xff4444, 0x4488ff, 0x44ff44, 0xffff44];
const MOVE_DISTANCE = 0.04;
const FADE_SECONDS = 0.15;

export interface KnightModel {
  scene: THREE.Group;
  idle: THREE.AnimationClip;
  run: THREE.AnimationClip;
}

export async function loadKnight(): Promise<KnightModel> {
  const { scene, animations } = await new GLTFLoader().loadAsync("./models/kaykit/Knight.glb");
  const idle = THREE.AnimationClip.findByName(animations, "Idle");
  const run = THREE.AnimationClip.findByName(animations, "Running_A");
  if (!idle || !run) throw new Error("Knight model is missing its locomotion animations.");

  scene.scale.setScalar(0.7);
  scene.traverse((object) => {
    if (object instanceof THREE.Mesh) object.castShadow = true;
  });
  return { scene, idle, run };
}

function turnToward(current: number, target: number, rate: number, dt: number): number {
  const difference = target - current;
  const shortestArc = Math.atan2(Math.sin(difference), Math.cos(difference));
  return THREE.MathUtils.damp(current, current + shortestArc, rate, dt);
}

export class PlayerEntity {
  group = new THREE.Group();
  body = new THREE.Group();
  teamIndicator: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  aimIndicator: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly model: THREE.Object3D;
  private readonly mixer: THREE.AnimationMixer;
  private readonly idleAction: THREE.AnimationAction;
  private readonly runAction: THREE.AnimationAction;
  private activeAction: THREE.AnimationAction;
  private snapToTarget = false;
  healthBar: THREE.Sprite;
  healthBg: THREE.Sprite;
  shieldBubble: THREE.Mesh;

  targetX = 0;
  targetZ = 0;
  targetAngle = 0;
  private currentBodyAngle = 0;
  dead = false;
  shieldActive = false;
  shieldBreakTime = 0;
  shieldFragments: THREE.Mesh[] = [];
  explosionTime = 0;
  explosionParts: THREE.Object3D[] = [];
  team = 0;

  constructor(team: number, knight: KnightModel) {
    this.team = team;

    this.model = clone(knight.scene);
    this.body.add(this.model);
    this.group.add(this.body);

    this.mixer = new THREE.AnimationMixer(this.model);
    this.idleAction = this.mixer.clipAction(knight.idle);
    this.runAction = this.mixer.clipAction(knight.run);
    this.activeAction = this.idleAction.play();

    // Team ring and aim direction on the ground.
    const ringGeo = new THREE.RingGeometry(0.9, 1.2, 20);
    ringGeo.rotateX(-Math.PI / 2);
    this.teamIndicator = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: TEAM_COLORS[team] || 0xffffff,
        transparent: true,
        opacity: 0.7,
      })
    );
    this.teamIndicator.position.y = 0.02;
    this.group.add(this.teamIndicator);

    const aimGeometry = new THREE.BufferGeometry();
    aimGeometry.setAttribute("position", new THREE.Float32BufferAttribute([
      -0.16, 0, 1.21,
      0, 0, 1.55,
      0.16, 0, 1.21,
    ], 3));
    this.aimIndicator = new THREE.Mesh(aimGeometry, this.teamIndicator.material);
    this.aimIndicator.position.y = 0.02;
    this.group.add(this.aimIndicator);

    // Health bar (billboard sprites)
    const hbBgMat = new THREE.SpriteMaterial({
      color: 0x333333,
      transparent: true,
      opacity: 0.6,
    });
    this.healthBg = new THREE.Sprite(hbBgMat);
    this.healthBg.scale.set(1.4, 0.15, 1);
    this.healthBg.position.y = 2.2;
    this.group.add(this.healthBg);

    const hbMat = new THREE.SpriteMaterial({ color: 0x44ff44 });
    this.healthBar = new THREE.Sprite(hbMat);
    this.healthBar.scale.set(1.4, 0.15, 1);
    this.healthBar.position.y = 2.2;
    this.group.add(this.healthBar);

    // Shield bubble (translucent cylinder force field)
    const shieldGeo = new THREE.CylinderGeometry(1.4, 1.4, 2.6, 20, 1, true);
    const shieldMat = new THREE.MeshBasicMaterial({
      color: 0x44ccff,
      transparent: true,
      opacity: 0.12,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.shieldBubble = new THREE.Mesh(shieldGeo, shieldMat);
    this.shieldBubble.position.y = 1.3;
    this.shieldBubble.visible = false;
    this.group.add(this.shieldBubble);
  }

  update(dt: number) {
    if (this.snapToTarget) {
      this.group.position.set(this.targetX, 0, this.targetZ);
      this.snapToTarget = false;
    }

    const dx = this.targetX - this.group.position.x;
    const dz = this.targetZ - this.group.position.z;
    const isMoving = !this.dead && Math.hypot(dx, dz) > MOVE_DISTANCE;

    this.group.position.x = THREE.MathUtils.damp(this.group.position.x, this.targetX, 14, dt);
    this.group.position.z = THREE.MathUtils.damp(this.group.position.z, this.targetZ, 14, dt);

    const aim = THREE.MathUtils.degToRad(this.targetAngle);
    const facing = isMoving ? Math.atan2(dx, dz) : aim;
    this.currentBodyAngle = turnToward(this.currentBodyAngle, facing, 10, dt);
    this.body.rotation.y = this.currentBodyAngle;
    this.aimIndicator.rotation.y = aim;

    const action = isMoving ? this.runAction : this.idleAction;
    if (action !== this.activeAction) {
      this.activeAction.fadeOut(FADE_SECONDS);
      action.reset().fadeIn(FADE_SECONDS).play();
      this.activeAction = action;
    }
    this.mixer.update(dt);

    // Shield bubble pulse
    if (this.shieldActive) {
      this.shieldBubble.visible = true;
      const pulse = 0.10 + Math.sin(Date.now() * 0.004) * 0.05;
      (this.shieldBubble.material as THREE.MeshBasicMaterial).opacity = pulse;
      (this.shieldBubble.material as THREE.MeshBasicMaterial).color.setHex(0x44ccff);
      this.shieldBubble.scale.set(1, 1, 1);
      this.shieldBubble.rotation.y += 0.008;
    } else if (this.shieldBreakTime > 0) {
      // Shield break animation
      const elapsed = Date.now() - this.shieldBreakTime;
      const duration = 250;
      const t = Math.min(elapsed / duration, 1);

      // Bubble expands and flashes then fades
      this.shieldBubble.visible = true;
      const scale = 1 + t * 0.5;
      this.shieldBubble.scale.set(scale, 1 + t * 0.15, scale);
      const mat = this.shieldBubble.material as THREE.MeshBasicMaterial;
      mat.color.setHex(0xffffff);
      mat.opacity = 0.35 * (1 - t);

      // Animate fragments outward
      for (const frag of this.shieldFragments) {
        const vel = (frag as any)._vel as THREE.Vector3;
        frag.position.add(vel.clone().multiplyScalar(0.016));
        vel.y -= 0.06; // gravity
        const fragMat = frag.material as THREE.MeshBasicMaterial;
        fragMat.opacity = 0.7 * (1 - t);
        frag.rotation.x += 0.1;
        frag.rotation.z += 0.15;
      }

      if (t >= 1) {
        this.shieldBreakTime = 0;
        this.shieldBubble.visible = false;
        // Clean up fragments
        for (const frag of this.shieldFragments) {
          this.group.remove(frag);
          frag.geometry.dispose();
        }
        this.shieldFragments = [];
      }
    } else {
      this.shieldBubble.visible = false;
    }

    // Explosion animation
    if (this.explosionTime > 0) {
      const elapsed = Date.now() - this.explosionTime;
      const duration = 600;
      const t = Math.min(elapsed / duration, 1);
      // Ease-out: fast start, slow end
      const e = 1 - (1 - t) * (1 - t);

      for (const part of this.explosionParts) {
        const data = part as any;
        if (data._type === "fireball") {
          const s = 1.0 + e * 3.0;
          part.scale.set(s, s, s);
          const mat = (part as THREE.Mesh).material as THREE.MeshBasicMaterial;
          mat.opacity = 0.9 * (1 - t * t);
          const r = 1.0 - t * 0.6;
          const g = 0.6 - t * 0.6;
          const b = 0.1 * (1 - t);
          mat.color.setRGB(r, Math.max(0, g), Math.max(0, b));
        } else if (data._type === "debris") {
          const vel = data._vel as THREE.Vector3;
          part.position.add(vel.clone().multiplyScalar(0.016));
          vel.y -= 0.08;
          part.rotation.x += data._spin.x;
          part.rotation.z += data._spin.z;
          const mat = (part as THREE.Mesh).material as THREE.MeshBasicMaterial;
          mat.opacity = 0.9 * (1 - t);
        } else if (data._type === "ring") {
          const s = 1.0 + e * 4.0;
          part.scale.set(s, 1, s);
          const mat = (part as THREE.Mesh).material as THREE.MeshBasicMaterial;
          mat.opacity = 0.5 * (1 - t);
        }
      }

      if (t >= 1) {
        this.explosionTime = 0;
        for (const part of this.explosionParts) {
          this.group.remove(part);
          if ((part as THREE.Mesh).geometry) (part as THREE.Mesh).geometry.dispose();
        }
        this.explosionParts = [];
      }
    }

    // Dead state — blink individual parts, not the whole group
    const playerVisible = !this.dead || Date.now() % 500 < 250;
    this.body.visible = playerVisible;
    this.aimIndicator.visible = playerVisible;
    this.teamIndicator.visible = playerVisible;
    this.healthBar.visible = playerVisible;
    this.healthBg.visible = playerVisible;
  }

  setDead(val: boolean) {
    const wasDead = this.dead;
    this.dead = val;
    if (wasDead && !val) this.snapToTarget = true;

    if (val && !wasDead) {
      this.explosionTime = Date.now();

      // Fireball — expanding glowing sphere
      const fbGeo = new THREE.SphereGeometry(0.5, 10, 10);
      const fbMat = new THREE.MeshBasicMaterial({
        color: 0xffaa22,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
      });
      const fireball = new THREE.Mesh(fbGeo, fbMat);
      fireball.position.y = 1.0;
      (fireball as any)._type = "fireball";
      this.group.add(fireball);
      this.explosionParts.push(fireball);

      // Shockwave ring on the ground
      const ringGeo = new THREE.RingGeometry(0.4, 0.7, 20);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xff6600,
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 0.05;
      (ring as any)._type = "ring";
      this.group.add(ring);
      this.explosionParts.push(ring);

      // Debris chunks
      for (let i = 0; i < 10; i++) {
        const angle = (i / 10) * Math.PI * 2 + Math.random() * 0.5;
        const size = 0.1 + Math.random() * 0.15;
        const geo = new THREE.BoxGeometry(size, size, size);
        const mat = new THREE.MeshBasicMaterial({
          color: Math.random() > 0.5 ? 0x444444 : 0x886633,
          transparent: true,
          opacity: 0.9,
          depthWrite: false,
        });
        const debris = new THREE.Mesh(geo, mat);
        debris.position.set(
          Math.cos(angle) * 0.4,
          0.5 + Math.random() * 1.0,
          Math.sin(angle) * 0.4
        );
        const speed = 0.15 + Math.random() * 0.15;
        (debris as any)._type = "debris";
        (debris as any)._vel = new THREE.Vector3(
          Math.cos(angle) * speed,
          0.12 + Math.random() * 0.15,
          Math.sin(angle) * speed
        );
        (debris as any)._spin = {
          x: (Math.random() - 0.5) * 0.3,
          z: (Math.random() - 0.5) * 0.3,
        };
        this.group.add(debris);
        this.explosionParts.push(debris);
      }
    }
  }

  setShield(val: number) {
    const wasActive = this.shieldActive;
    this.shieldActive = val > 0;

    // Shield just broke — trigger break animation
    if (wasActive && !this.shieldActive) {
      this.shieldBreakTime = Date.now();

      // Spawn shard fragments flying outward
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        const geo = new THREE.PlaneGeometry(0.25, 0.35);
        const mat = new THREE.MeshBasicMaterial({
          color: 0x44ccff,
          transparent: true,
          opacity: 0.7,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const frag = new THREE.Mesh(geo, mat);
        frag.position.set(
          Math.cos(angle) * 1.4,
          1.0 + Math.random() * 1.2,
          Math.sin(angle) * 1.4
        );
        frag.rotation.set(Math.random() * Math.PI, angle, Math.random() * Math.PI);
        // Store velocity on the mesh
        const speed = 0.12 + Math.random() * 0.08;
        (frag as any)._vel = new THREE.Vector3(
          Math.cos(angle) * speed,
          0.06 + Math.random() * 0.1,
          Math.sin(angle) * speed
        );
        this.group.add(frag);
        this.shieldFragments.push(frag);
      }
    }
  }

  setHealth(hp: number) {
    const pct = Math.max(0, hp / 10);
    this.healthBar.scale.set(1.4 * pct, 0.15, 1);
    this.healthBar.position.x = -(1.4 * (1 - pct)) / 2;

    const mat = this.healthBar.material as THREE.SpriteMaterial;
    if (pct > 0.5) {
      mat.color.setHex(0x44ff44);
    } else if (pct > 0.25) {
      mat.color.setHex(0xffaa44);
    } else {
      mat.color.setHex(0xff4444);
    }
  }

  dispose() {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.model);
    this.model.traverse((child) => {
      if (child instanceof THREE.SkinnedMesh) child.skeleton.dispose();
    });
    // The cloned character shares its meshes' geometry and materials with the template.
    this.body.remove(this.model);
    this.group.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        (child as THREE.Mesh).geometry?.dispose();
      }
    });
    this.teamIndicator.material.dispose();
    (this.shieldBubble.material as THREE.MeshBasicMaterial).dispose();
    this.healthBar.material.dispose();
    this.healthBg.material.dispose();
  }
}
