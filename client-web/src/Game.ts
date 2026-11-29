import * as THREE from "three";
import { Callbacks, Room } from "@colyseus/sdk";
import { Network } from "./Network";
import { PlayerEntity, loadKnight, type KnightModel } from "./Player";
import { MinionEntity } from "./Minion";
import { TurretEntity } from "./Turret";
import { CanvasArenaRenderer } from "./CanvasArenaRenderer";
import { MapRenderer } from "./MapRenderer";
import { Sound } from "./Sound";
import type { BattleState } from "../../server/src/schema/BattleState";

const TEAM_COLORS = [0xff4444, 0x4488ff, 0x44ff44, 0xffff44];
const TEAM_NAMES = ["Red", "Blue", "Green", "Yellow"];

export class Game {
  scene: THREE.Scene;
  camera: THREE.OrthographicCamera;
  renderer: THREE.WebGLRenderer | CanvasArenaRenderer;

  network: Network;
  sound: Sound;
  map!: MapRenderer;
  room!: Room<BattleState>;

  tanks = new Map<string, PlayerEntity>();
  minions = new Map<string, MinionEntity>();
  turrets = new Map<string, TurretEntity>();
  bulletMeshes = new Map<string, THREE.Mesh>();
  pickableMeshes = new Map<string, THREE.Group>();

  mySessionId = "";
  keys = new Set<string>();
  mouseX = 0;
  mouseY = 0;
  mouseDown = false;
  private aimedTurret: TurretEntity | null = null;

  lastSentDirX = -999;
  lastSentDirY = -999;
  lastSentAngle = -999;
  lastTargetSendTime = 0;

  raycaster = new THREE.Raycaster();
  groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly clock = new THREE.Clock(false);

  // HUD elements
  healthFill!: HTMLElement;
  shieldFill!: HTMLElement;
  scoresList!: HTMLElement;
  scoreElements = new Map<number, HTMLElement>();
  deathScreen!: HTMLElement;
  winnerScreen!: HTMLElement;
  ammoDisplay!: HTMLElement;
  connectStatus!: HTMLElement;

  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0d1b2a);
    this.scene.fog = new THREE.Fog(0x0d1b2a, 35, 65);

    // Orthographic camera
    const frustumSize = 22;
    const aspect = window.innerWidth / window.innerHeight;
    this.camera = new THREE.OrthographicCamera(
      (-frustumSize * aspect) / 2,
      (frustumSize * aspect) / 2,
      frustumSize / 2,
      -frustumSize / 2,
      0.1,
      200
    );
    // 45° isometric view
    this.camera.position.set(24 + 20, 20, 24 + 20);
    this.camera.lookAt(24, 0, 24);

    // Renderer
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2", { antialias: true });
    if (context) {
      this.renderer = new THREE.WebGLRenderer({ canvas, context });
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    } else {
      this.renderer = new CanvasArenaRenderer();
    }
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    document.body.prepend(this.renderer.domElement);

    // Lighting
    const ambient = new THREE.AmbientLight(0x8888aa, 0.7);
    this.scene.add(ambient);

    const sun = new THREE.DirectionalLight(0xffeedd, 1.2);
    sun.position.set(30, 40, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -30;
    sun.shadow.camera.right = 30;
    sun.shadow.camera.top = 30;
    sun.shadow.camera.bottom = -30;
    this.scene.add(sun);

    // Map
    this.map = new MapRenderer(this.scene);

    // Sound
    this.sound = new Sound();

    // Network — allow overriding via ?server=wss://example.com
    const params = new URLSearchParams(window.location.search);
    const serverUrl = params.get("server")
      || import.meta.env.VITE_SERVER_URL
      || `${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.hostname}:2567`;
    this.network = new Network(serverUrl);

    // HUD refs
    this.healthFill = document.getElementById("health-fill")!;
    this.shieldFill = document.getElementById("shield-fill")!;
    this.scoresList = document.getElementById("scores-list")!;
    this.deathScreen = document.getElementById("death-screen")!;
    this.winnerScreen = document.getElementById("winner-screen")!;
    this.ammoDisplay = document.getElementById("ammo-display")!;
    this.connectStatus = document.getElementById("connect-status")!;

    // Input
    this.setupInput();

    // Resize
    window.addEventListener("resize", () => this.onResize());
  }

  async start() {
    let knight: KnightModel;
    try {
      knight = await loadKnight();
    } catch (e) {
      this.connectStatus.textContent = "Failed to load the Knight model.";
      console.error(e);
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const roomId = params.get("room");
    try {
      this.room = await this.network.connect(roomId, params.get("new") === "1");
      this.mySessionId = this.room.sessionId;
      this.connectStatus.style.display = "none";
      this.bindRoomEvents(knight);
      this.setupMatchLinks();
    } catch (e) {
      this.connectStatus.textContent = roomId ? "This match is unavailable. " : "Failed to connect. Is the server running?";
      if (roomId) {
        const link = document.createElement("a");
        link.href = this.newMatchUrl().href;
        link.textContent = "Start a new match";
        this.connectStatus.append(link);
      }
      console.error(e);
      return;
    }

    this.clock.start();
    this.animate();
  }

  private newMatchUrl() {
    const url = new URL(window.location.href);
    url.searchParams.delete("room");
    url.searchParams.set("new", "1");
    return url;
  }

  private setupMatchLinks() {
    const nextMatch = document.querySelector<HTMLAnchorElement>("#next-match")!;
    nextMatch.href = this.newMatchUrl().href;

    const invite = new URL(window.location.href);
    invite.searchParams.delete("new");
    invite.searchParams.set("room", this.room.roomId);
    const button = document.querySelector<HTMLButtonElement>("#invite-button")!;
    const field = document.querySelector<HTMLInputElement>("#invite-url")!;
    field.value = invite.href;
    button.hidden = false;
    button.addEventListener("click", async () => {
      if (navigator.clipboard) {
        try {
          await navigator.clipboard.writeText(field.value);
          button.textContent = "Link copied";
          return;
        } catch {
          // Select the link for copying when clipboard access is denied.
        }
      }
      field.hidden = false;
      field.focus();
      field.select();
    });
  }

  private bindRoomEvents(knight: KnightModel) {
    const state = this.room.state;
    
    const callbacks = Callbacks.get(this.room);

    // ── Players ──
    callbacks.onAdd("tanks", (tank, key: string) => {
      const entity = new PlayerEntity(tank.team, knight);
      entity.targetX = tank.x;
      entity.targetZ = tank.y;
      entity.targetAngle = tank.angle;
      entity.group.position.set(tank.x, 0, tank.y);
      entity.dead = tank.dead;
      entity.setHealth(tank.hp);
      this.scene.add(entity.group);
      this.tanks.set(key, entity);

      if (key === this.mySessionId) {
        const team = document.getElementById("match-team")!;
        team.textContent = `${TEAM_NAMES[tank.team]} team`;
        team.className = `team-${tank.team}`;
        this.camera.position.set(tank.x + 20, 20, tank.y + 20);
        this.camera.lookAt(tank.x, 0, tank.y);
      }


      callbacks.listen(tank, "x", (val: number) => (entity.targetX = val));
      callbacks.listen(tank, "y", (val: number) => (entity.targetZ = val));
      callbacks.listen(tank, "angle", (val: number) => {
        // Apply the local player's aim immediately from mouse input.
        if (key !== this.mySessionId) {
          entity.targetAngle = val;
        }
      });
      callbacks.listen(tank, "dead", (val: boolean, prev: boolean) => {
        entity.setDead(val);
        if (val && prev === false) {
          this.sound.explosion();
        }
        if (key === this.mySessionId) {
          if (val && prev === false) {
            this.deathScreen.style.display = "block";
          } else if (!val) {
            this.deathScreen.style.display = "none";
          }
        }
      });
      callbacks.listen(tank, "hp", (val: number, prev: number) => {
        entity.setHealth(val);
        if (val < prev) {
          // Volume based on distance from local player
          const myTank = this.tanks.get(this.mySessionId);
          if (myTank) {
            const dx = entity.group.position.x - myTank.group.position.x;
            const dz = entity.group.position.z - myTank.group.position.z;
            const dist = Math.sqrt(dx * dx + dz * dz);
            const vol = Math.max(0, 0.25 * (1 - dist / 25));
            if (vol > 0.01) this.sound.hit(vol);
          }
        }
        if (key === this.mySessionId) {
          this.healthFill.style.width = `${Math.max(0, val) * 10}%`;
        }
      });
      callbacks.listen(tank, "shield", (val: number) => {
        entity.setShield(val);
        if (key === this.mySessionId) {
          this.shieldFill.style.width = `${Math.max(0, val) * 10}%`;
        }
      });
      callbacks.listen(tank, "score", (_val: number) => {
        this.updateScores();
      });
    });

    callbacks.onRemove("tanks", (_tank, key: string) => {
      const entity = this.tanks.get(key);
      if (entity) {
        this.scene.remove(entity.group);
        entity.dispose();
        this.tanks.delete(key);
      }
    });

    callbacks.onAdd("minions", (minion, key: string) => {
      const color = TEAM_COLORS[minion.team] ?? 0xffffff;
      const entity = new MinionEntity(color, minion.x, minion.y, minion.hp, minion.maxHp);
      this.minions.set(key, entity);
      this.scene.add(entity.group);

      callbacks.listen(minion, "x", (x: number) => (entity.targetX = x));
      callbacks.listen(minion, "y", (y: number) => (entity.targetZ = y));
      callbacks.listen(minion, "hp", (hp: number, prev: number) => entity.setHealth(hp, hp < prev));
      callbacks.listen(minion, "attacks", (count: number, prev: number) => {
        if (count > prev) entity.attack();
      });
    });

    callbacks.onRemove("minions", (_minion, key: string) => {
      const entity = this.minions.get(key);
      if (!entity) return;
      this.scene.remove(entity.group);
      entity.dispose();
      this.minions.delete(key);
    });

    callbacks.onAdd("turrets", (turret, key: string) => {
      const entity = new TurretEntity(TEAM_COLORS[turret.team], turret.x, turret.y);
      this.turrets.set(key, entity);
      this.scene.add(entity.group);

      const bar = document.querySelector<HTMLProgressElement>(`#turret-${turret.team}-health`)!;
      const count = document.getElementById(`turret-${turret.team}-count`)!;
      bar.max = turret.maxHp;
      const updateHealth = (hp: number, previous: number) => {
        bar.value = hp;
        count.textContent = hp === 0 ? "Destroyed" : `${hp} / ${turret.maxHp}`;
        entity.setHealth(hp, hp < previous);
        if (hp === 0 && previous > 0) this.sound.explosion();
      };
      updateHealth(turret.hp, turret.hp);
      callbacks.listen(turret, "hp", updateHealth);

      if (this.turrets.size === 2) {
        const points = Array.from(this.turrets.values(), item => item.group.position.clone().setY(0.025));
        const geometry = new THREE.BufferGeometry().setFromPoints(points);
        const material = new THREE.LineDashedMaterial({
          color: 0xb9dcff, dashSize: 0.5, gapSize: 0.33, opacity: 0.65, transparent: true,
        });
        const lane = new THREE.Line(geometry, material);
        lane.computeLineDistances();
        this.scene.add(lane);
      }
    });

    // ── Bullets ──
    callbacks.onAdd("bullets", (bullet, key: string) => {
      const isSpecial = bullet.special;

      // Color bullet by owner's team
      let bulletColor = isSpecial ? 0xff8800 : 0xffff66;
      const ownerTank = state.tanks.get(bullet.owner);
      if (ownerTank) {
        bulletColor = isSpecial
          ? 0xff8800
          : (TEAM_COLORS[ownerTank.team] || 0xffff66);
      }

      const geo = new THREE.SphereGeometry(isSpecial ? 0.2 : 0.12, 6, 6);
      const mat = new THREE.MeshBasicMaterial({ color: bulletColor });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(bullet.x, 1.5, bullet.y);

      // Store target for client-side interpolation
      (mesh as any)._tx = bullet.tx;
      (mesh as any)._ty = bullet.ty;
      (mesh as any)._speed = bullet.speed;
      // Track server position — snap to it to avoid trailing ghosts
      (mesh as any)._sx = bullet.x;
      (mesh as any)._sy = bullet.y;

      this.scene.add(mesh);
      this.bulletMeshes.set(key, mesh);

      // Sync to server position on updates
      callbacks.listen(bullet, "x", (val: number) => { (mesh as any)._sx = val; });
      callbacks.listen(bullet, "y", (val: number) => { (mesh as any)._sy = val; });

      // Play shoot sound if it's from the local player
      if (bullet.owner === this.mySessionId) {
        isSpecial ? this.sound.shootSpecial() : this.sound.shoot();
      }
    });

    callbacks.onRemove("bullets", (_bullet, key: string) => {
      const mesh = this.bulletMeshes.get(key);
      if (mesh) {
        this.scene.remove(mesh);
        mesh.geometry.dispose();
        this.bulletMeshes.delete(key);
      }
    });

    // ── Pickables ──
    callbacks.onAdd("pickables", (pick, key: string) => {
      const group = new THREE.Group();
      const colorMap: Record<string, number> = {
        repair: 0x44ff44,
        damage: 0xff4444,
        shield: 0x4488ff,
      };

      const color = colorMap[pick.type] || 0xffffff;
      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.4,
      });

      if (pick.type === "repair") {
        // Plus/cross shape (aid kit) — standing upright
        const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.2, 0.15), mat);
        const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.7, 0.15), mat);
        group.add(hBar);
        group.add(vBar);
      } else if (pick.type === "shield") {
        // Shield shape — standing upright
        const shape = new THREE.Shape();
        shape.moveTo(0, 0.4);
        shape.lineTo(0.35, 0.25);
        shape.lineTo(0.35, 0);
        shape.quadraticCurveTo(0.3, -0.3, 0, -0.45);
        shape.quadraticCurveTo(-0.3, -0.3, -0.35, 0);
        shape.lineTo(-0.35, 0.25);
        shape.closePath();
        const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false });
        geo.center();
        const mesh = new THREE.Mesh(geo, mat);
        group.add(mesh);
      } else {
        // Default octahedron (damage)
        const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.35), mat);
        group.add(mesh);
      }

      // Glow
      const glowGeo = new THREE.SphereGeometry(0.5, 8, 8);
      const glowMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.15,
      });
      group.add(new THREE.Mesh(glowGeo, glowMat));

      group.position.set(pick.x, 0.6, pick.y);
      this.scene.add(group);
      this.pickableMeshes.set(key, group);
    });

    callbacks.onRemove("pickables", (pick, key: string) => {
      const group = this.pickableMeshes.get(key);
      if (group) {
        this.scene.remove(group);
        this.pickableMeshes.delete(key);
        if (pick.type === "repair") this.sound.pickupRepair();
        else if (pick.type === "shield") this.sound.pickupShield();
        else if (pick.type === "damage") this.sound.pickupDamage();
      }
    });

    // @ts-ignore
    window.game = this;

    // ── Teams / Winner ──
    callbacks.listen("winnerTeam", (val: number) => {
      if (val >= 0) {
        this.showWinnerScreen(val);
      }
    });

    // Update score display periodically
    callbacks.onAdd("teams", (team) => {
      callbacks.listen(team, "score", () => this.updateScores());
    })
  }

  private updateScores() {
    const state = this.room.state as any;
    const teams: { id: number; score: number }[] = [];
    for (const i of [0, 1]) {
      const team = state.teams[i];
      if (team) teams.push({ id: i, score: team.score });
    }
    teams.sort((a, b) => b.score - a.score);

    const rowHeight = 28;

    // Create elements on first call
    for (const t of teams) {
      if (!this.scoreElements.has(t.id)) {
        const el = document.createElement("div");
        el.className = `team-score team-${t.id}`;
        el.innerHTML = `<span class="team-name">${TEAM_NAMES[t.id]}</span><span class="team-pts">0</span>`;
        this.scoresList.appendChild(el);
        this.scoreElements.set(t.id, el);
      }
    }

    // Update positions and scores
    for (let rank = 0; rank < teams.length; rank++) {
      const t = teams[rank];
      const el = this.scoreElements.get(t.id)!;
      el.style.top = `${rank * rowHeight}px`;
      el.querySelector(".team-pts")!.textContent = `${t.score}`;
    }

    this.scoresList.style.height = `${teams.length * rowHeight}px`;
  }

  private showWinnerScreen(winnerTeamId: number) {
    if (this.winnerScreen.classList.contains("active")) return;
    this.deathScreen.style.display = "none";
    const stripeRgba = [
      "rgba(200,40,40,0.92)",
      "rgba(40,100,220,0.92)",
      "rgba(40,180,40,0.92)",
      "rgba(200,200,40,0.92)",
    ];
    const lineRgba = [
      "rgba(255,120,120,0.8)",
      "rgba(100,170,255,0.8)",
      "rgba(100,255,100,0.8)",
      "rgba(255,255,100,0.8)",
    ];
    const tintRgba = [
      "rgba(255,0,0,0.08)",
      "rgba(0,80,255,0.08)",
      "rgba(0,200,0,0.08)",
      "rgba(200,200,0,0.08)",
    ];

    const myTank = (this.room.state as any).tanks.get(this.mySessionId);
    const isWinner = myTank && myTank.team === winnerTeamId;

    const label = document.getElementById("winner-label")!;
    const teamLine = document.getElementById("winner-team")!;
    const stripe = document.getElementById("winner-stripe")!;
    const lineTop = document.getElementById("winner-line-top")!;
    const lineBot = document.getElementById("winner-line-bot")!;
    const tint = document.getElementById("winner-tint")!;

    label.textContent = isWinner ? "VICTORY" : "DEFEAT";
    label.style.color = "#fff";
    const defeatedTeam = winnerTeamId === 0 ? 1 : 0;
    teamLine.textContent = `${TEAM_NAMES[defeatedTeam]} turret destroyed`;
    teamLine.style.color = "rgba(255,255,255,0.9)";

    stripe.style.background = stripeRgba[winnerTeamId] || stripeRgba[0];
    lineTop.style.background = lineRgba[winnerTeamId] || lineRgba[0];
    lineBot.style.background = lineRgba[winnerTeamId] || lineRgba[0];
    tint.style.background = tintRgba[winnerTeamId] || tintRgba[0];

    // Show with display:flex but keep starting transforms, then animate in
    this.winnerScreen.className = "ready";
    void this.winnerScreen.offsetWidth; // force reflow so "ready" state renders
    this.winnerScreen.className = "ready active";
  }

  private setupInput() {
    window.addEventListener("keydown", (e) => {
      this.keys.add(e.key.toLowerCase());
    });
    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.key.toLowerCase());
    });
    window.addEventListener("mousemove", (e) => {
      if (e.clientX !== this.mouseX || e.clientY !== this.mouseY) this.aimedTurret = null;
      this.mouseX = e.clientX;
      this.mouseY = e.clientY;
    });
    this.renderer.domElement.addEventListener("mousedown", (e) => {
      if (this.room?.state?.winnerTeam !== -1) return;
      if (e.button === 0) {
        this.mouseDown = true;
        this.updateAim(e.clientX, e.clientY, true);
        this.network.sendShoot(true);
      } else if (e.button === 2) {
        const target = this.groundPointAt(e.clientX, e.clientY);
        if (target) this.network.sendMoveTo(target.x, target.z);
      }
    });
    const stopShooting = () => {
      if (!this.mouseDown) return;
      this.mouseDown = false;
      this.aimedTurret = null;
      if (this.room?.state?.winnerTeam === -1) this.network.sendShoot(false);
    };
    window.addEventListener("mouseup", (e) => {
      if (e.button === 0) stopShooting();
    });
    window.addEventListener("blur", () => {
      this.keys.clear();
      stopShooting();
    });
    window.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  private groundPointAt(x: number, y: number): THREE.Vector3 | null {
    const mouse = new THREE.Vector2(
      (x / window.innerWidth) * 2 - 1,
      -(y / window.innerHeight) * 2 + 1
    );
    this.raycaster.setFromCamera(mouse, this.camera);
    return this.raycaster.ray.intersectPlane(this.groundPlane, new THREE.Vector3());
  }

  private sendInput() {
    let rawX = 0;
    let rawY = 0;
    if (this.keys.has("w") || this.keys.has("arrowup")) rawY -= 1;
    if (this.keys.has("s") || this.keys.has("arrowdown")) rawY += 1;
    if (this.keys.has("a") || this.keys.has("arrowleft")) rawX -= 1;
    if (this.keys.has("d") || this.keys.has("arrowright")) rawX += 1;

    // Rotate input by camera angle so "up" moves visually upward
    // Camera is at 45° (offset +20, +20), so rotate by -π/4
    const angle = -Math.PI / 4;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const dirX = Math.round(rawX * cos - rawY * sin);
    const dirY = Math.round(rawX * sin + rawY * cos);

    if (dirX !== this.lastSentDirX || dirY !== this.lastSentDirY) {
      this.network.sendMove(dirX, dirY);
      this.lastSentDirX = dirX;
      this.lastSentDirY = dirY;
    }

    this.updateAim(this.mouseX, this.mouseY);
  }

  private updateAim(x: number, y: number, force = false) {
    const myTank = this.tanks.get(this.mySessionId);
    if (!myTank) return;
    let target = this.aimedTurret?.structure.visible ? this.aimedTurret.group.position : null;
    if (!target) {
      target = this.groundPointAt(x, y);
      const turret = this.turretAtPointer();
      if (turret) {
        target = turret.group.position;
        if (this.mouseDown) this.aimedTurret = turret;
      }
    }
    if (!target) return;

    const dx = target.x - myTank.group.position.x;
    const dz = target.z - myTank.group.position.z;
    const angle = (THREE.MathUtils.radToDeg(Math.atan2(dx, dz)) + 360) % 360;
    myTank.targetAngle = angle;

    const now = performance.now();
    if (force || (Math.abs(angle - this.lastSentAngle) > 1 && now - this.lastTargetSendTime >= 100)) {
      this.network.sendTarget(angle);
      this.lastSentAngle = angle;
      this.lastTargetSendTime = now;
    }
  }

  private turretAtPointer(): TurretEntity | null {
    let target: TurretEntity | null = null;
    let nearest = Infinity;
    for (const turret of this.turrets.values()) {
      if (!turret.structure.visible) continue;
      const hit = this.raycaster.intersectObject(turret.structure, true)[0];
      if (hit && hit.distance < nearest) {
        nearest = hit.distance;
        target = turret;
      }
    }
    return target;
  }

  private animate = () => {
    requestAnimationFrame(this.animate);
    const dt = Math.min(this.clock.getDelta(), 0.1);

    if (this.room?.state?.winnerTeam === -1) {
      this.sendInput();
    }

    // Animate players between server position updates.
    for (const player of this.tanks.values()) {
      player.update(dt);
    }
    const now = performance.now();
    for (const turret of this.turrets.values()) turret.update(now);
    for (const minion of this.minions.values()) {
      minion.update(dt, now);
    }

    // Animate pickables (float + rotate)
    const t = Date.now() * 0.001;
    for (const [, group] of this.pickableMeshes) {
      group.position.y = 0.6 + Math.sin(t * 2) * 0.15;
      group.rotation.y = t;
    }

    // Client-side bullet interpolation — lerp toward server position
    for (const [, mesh] of this.bulletMeshes) {
      const data = mesh as any;
      if (data._sx !== undefined) {
        // Snap toward server-authoritative position
        mesh.position.x = THREE.MathUtils.lerp(mesh.position.x, data._sx, 0.4);
        mesh.position.z = THREE.MathUtils.lerp(mesh.position.z, data._sy, 0.4);
      }
    }

    // Camera follow with mouse look-ahead
    const myTank = this.tanks.get(this.mySessionId);
    if (myTank) {
      const tx = myTank.group.position.x;
      const tz = myTank.group.position.z;

      // Mouse offset from screen center, normalized to [-1, 1]
      const nx = (this.mouseX / window.innerWidth) * 2 - 1;
      const ny = (this.mouseY / window.innerHeight) * 2 - 1;

      // Screen-to-world mapping for isometric 45° camera
      // Screen right → world (1, 0, -1)/√2, Screen down → world (1, 0, 1)/√2
      const lookAhead = 3;
      const offsetX = (nx + ny) * 0.707 * lookAhead;
      const offsetZ = (-nx + ny) * 0.707 * lookAhead;

      this.camera.position.x = THREE.MathUtils.lerp(
        this.camera.position.x,
        tx + 20 + offsetX,
        0.08
      );
      this.camera.position.z = THREE.MathUtils.lerp(
        this.camera.position.z,
        tz + 20 + offsetZ,
        0.08
      );
      this.camera.position.y = 20;
      this.camera.lookAt(
        this.camera.position.x - 20,
        0,
        this.camera.position.z - 20
      );
    }

    if (this.renderer instanceof CanvasArenaRenderer) {
      this.scene.updateMatrixWorld();
      this.renderer.render(this.camera, this);
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  };

  private onResize() {
    const frustumSize = 22;
    const aspect = window.innerWidth / window.innerHeight;
    this.camera.left = (-frustumSize * aspect) / 2;
    this.camera.right = (frustumSize * aspect) / 2;
    this.camera.top = frustumSize / 2;
    this.camera.bottom = -frustumSize / 2;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }
}
