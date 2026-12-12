import * as THREE from 'three';
import armasJson from '../data/armas_cangaco.json';
import personagensJson from '../data/bando_personagens.json';
import {
  ArenaBuildResult,
  BattleConfig,
  BattleResult,
  CoverPoint,
  EnemyArchetypeDef,
  FpsObjectiveDef,
  InteractiveProp,
  SquadOrder,
  WeaponDef
} from '../types';
import {
  CharacterRig,
  createStylizedCharacter,
  updateCharacterAnimation
} from '../characters/characterBuilder';
import { createViewmodelController, ViewmodelController } from '../characters/weaponViewmodels';
import { AtmosphereHandle, setupSertaoAtmosphere } from '../world/lighting';
import { buildCaatingaArena } from '../world/caatingaArena';
import { buildMossoroArena } from '../world/mossoroArena';
import { sertaoAudio } from './audio';
import { CombatEffectsManager } from './combatEffects';
import { XboxGamepadController } from '../input/gamepadController';
import { TouchFpsControls } from '../input/touchControls';

const WEAPONS: WeaponDef[] = armasJson.weapons as WeaponDef[];
const ENEMY_ARCHETYPES: EnemyArchetypeDef[] = personagensJson.enemyArchetypes as EnemyArchetypeDef[];

function isTouchDevice(): boolean {
  return (
    typeof window !== 'undefined' &&
    (window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0)
  );
}

interface Combatant {
  id: string;
  name: string;
  team: 'ally' | 'enemy';
  weapon: WeaponDef;
  hp: number;
  maxHp: number;
  alive: boolean;
  accuracy: number;
  speed: number;
  elevated?: boolean;
  sectorTag?: string;
  rig: CharacterRig;
  position: THREE.Vector3;
  targetPos: THREE.Vector3;
  coverPoint: CoverPoint | null;
  crouching: boolean;
  fireCooldown: number;
  stateTimer: number;
  peeking: boolean;
}

export class FpsBattleSession {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private arena: ArenaBuildResult;
  private atmosphere: AtmosphereHandle;
  private effects: CombatEffectsManager;
  private viewmodel: ViewmodelController;
  private config: BattleConfig;
  private onComplete: (result: BattleResult) => void;

  // Player state
  private playerPos = new THREE.Vector3();
  private playerVelY = 0;
  private onGround = true;
  private yaw = 0;
  private pitch = 0;
  private playerHp = 100;
  private maxStamina = 100;
  private stamina = 100;
  private isCrouching = false;
  private leanAmount = 0;
  private isAds = false;
  private baseFov = 70;

  // Weapons & Ammo
  private currentWeaponIdx = 0;
  private mags: Record<string, number> = {};
  private reserveAmmo = 40;
  private ammoUsed = 0;
  private lastShotTime = 0;
  private reloading = false;
  private reloadTimer = 0;

  // Combatants, Objectives & Interactives
  private combatants: Combatant[] = [];
  private objectives: FpsObjectiveDef[] = [];
  private currentObjectiveIdx = 0;
  private interactives: InteractiveProp[] = [];
  private nearbyInteractive: InteractiveProp | null = null;
  private squadOrder: SquadOrder = 'SEGUIR';
  private battleEnded = false;
  private isLocked = false;
  private fallbackControlActive = false;
  private lastMouseX = 0;
  private lastMouseY = 0;

  // Input tracking (Keyboard/Mouse + Xbox Bluetooth Gamepad + Mobile Touch)
  private keys = new Set<string>();
  private mouseDownLeft = false;
  private gamepad: XboxGamepadController;
  private touchControls: TouchFpsControls;
  private gamepadSprintToggle = false;
  private gamepadCrouchToggle = false;
  private isMobile: boolean;
  private rafId = 0;
  private lastFrameTime = 0;
  private disposed = false;

  // Bound DOM listeners
  private boundOnResize: () => void;
  private boundOnKeyDown: (e: KeyboardEvent) => void;
  private boundOnKeyUp: (e: KeyboardEvent) => void;
  private boundOnMouseMove: (e: MouseEvent) => void;
  private boundOnMouseDown: (e: MouseEvent) => void;
  private boundOnMouseUp: (e: MouseEvent) => void;
  private boundOnPointerLockChange: () => void;
  private boundOnContextMenu: (e: MouseEvent) => void;

  constructor(
    container: HTMLElement,
    renderer: THREE.WebGLRenderer,
    config: BattleConfig,
    onComplete: (result: BattleResult) => void
  ) {
    this.container = container;
    this.renderer = renderer;
    this.config = config;
    this.onComplete = onComplete;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      this.baseFov,
      window.innerWidth / window.innerHeight,
      0.08,
      260
    );
    this.scene.add(this.camera);

    this.isMobile = isTouchDevice();

    // 1. Setup Lighting & Weather (Mobile GPU friendly shadow resolution)
    this.atmosphere = setupSertaoAtmosphere(this.scene, config.timeOfDay, this.isMobile);

    // 2. Build Arena + Load Staged Objectives & Interior Interactives
    this.arena =
      config.arena === 'mossoro'
        ? buildMossoroArena()
        : buildCaatingaArena(config.ambushAdvantage);
    this.scene.add(this.arena.group);
    this.objectives = (this.arena.objectives ?? []).map((o) => ({
      ...o,
      markerPos: o.markerPos.clone(),
      completed: false
    }));
    this.currentObjectiveIdx = 0;
    this.interactives = this.arena.interactives ?? [];

    // 3. VFX & First-person Viewmodel
    this.effects = new CombatEffectsManager(this.scene);
    this.viewmodel = createViewmodelController();
    this.camera.add(this.viewmodel.group);

    // 4. Initialize Player State from Strategy Layer
    this.playerPos.copy(this.arena.playerSpawn);
    const lookDir = this.arena.playerLookAt.clone().sub(this.playerPos);
    this.yaw = Math.atan2(-lookDir.x, -lookDir.z);
    this.pitch = 0;

    const lampiaoState = config.allies.find((a) => a.isPlayer);
    this.playerHp = lampiaoState ? lampiaoState.hp : 100;
    this.maxStamina = Math.max(45, 55 + config.waterLevel * 0.45);
    this.stamina = this.maxStamina;

    this.reserveAmmo = Math.max(12, config.ammoPool);
    for (const w of WEAPONS) {
      if (w.magSize > 0) {
        const load = Math.min(w.magSize, this.reserveAmmo);
        this.mags[w.id] = load;
        this.reserveAmmo = Math.max(0, this.reserveAmmo - load);
      } else {
        this.mags[w.id] = 0;
      }
    }
    this.viewmodel.setWeapon(this.getActiveWeapon().id);

    // 5. Spawn Band Allies & Enemies
    this.spawnCombatants();

    // 5.5 Setup Bluetooth Xbox Gamepad & Mobile Touch Controls
    this.gamepad = new XboxGamepadController((connected, name) => {
      const pill = document.getElementById('gamepad-status-pill');
      if (pill) {
        pill.textContent = connected
          ? `🎮 Controle Conectado (${name.slice(0, 26)})`
          : '🎮 Controle Bluetooth (Xbox) Ativo';
        pill.classList.toggle('hidden', !connected);
      }
      if (connected) {
        this.pushFeed('Controle Bluetooth (Xbox) conectado! Botões touch ocultados.');
      }
      this.syncTouchVisibility();
    });

    this.touchControls = new TouchFpsControls({
      onFire: () => this.tryPlayerFire(),
      onReload: () => this.startReload(),
      onInteract: () => this.tryInteract(),
      onJump: () => this.triggerJump(),
      onCycleWeapon: () => this.switchWeapon((this.currentWeaponIdx + 1) % WEAPONS.length),
      onSquadOrder: (ord) => this.issueOrderFromCode(ord),
      onRetreat: () => {
        this.pushFeed('Ordem de retirada tática emitida!');
        this.finishBattle(this.config.inspectOnly ? 'inspect_exit' : 'retreat');
      },
      onPause: () => this.togglePauseOverlay()
    });

    // 6. Wire Input & UI
    this.boundOnResize = this.handleResize.bind(this);
    this.boundOnKeyDown = this.handleKeyDown.bind(this);
    this.boundOnKeyUp = this.handleKeyUp.bind(this);
    this.boundOnMouseMove = this.handleMouseMove.bind(this);
    this.boundOnMouseDown = this.handleMouseDown.bind(this);
    this.boundOnMouseUp = this.handleMouseUp.bind(this);
    this.boundOnPointerLockChange = this.handlePointerLockChange.bind(this);
    this.boundOnContextMenu = (e: MouseEvent) => e.preventDefault();

    window.addEventListener('resize', this.boundOnResize);
    window.addEventListener('keydown', this.boundOnKeyDown);
    window.addEventListener('keyup', this.boundOnKeyUp);
    window.addEventListener('mousemove', this.boundOnMouseMove);
    window.addEventListener('mousedown', this.boundOnMouseDown);
    window.addEventListener('mouseup', this.boundOnMouseUp);
    document.addEventListener('pointerlockchange', this.boundOnPointerLockChange);
    window.addEventListener('contextmenu', this.boundOnContextMenu);

    this.setupHudInitial();
    this.lastFrameTime = performance.now();
    this.loop(this.lastFrameTime);
  }

  private getActiveWeapon(): WeaponDef {
    return WEAPONS[this.currentWeaponIdx];
  }

  private spawnCombatants(): void {
    // Allies (non-player members of Lampião's band)
    const npcAllies = this.config.allies.filter((m) => !m.isPlayer && m.alive);
    npcAllies.forEach((member, i) => {
      const spawn = this.arena.allySpawns[i % this.arena.allySpawns.length].clone();
      const weapon = WEAPONS.find((w) => w.id === member.weaponId) ?? WEAPONS[0];
      const rig = createStylizedCharacter(member.id, 'ally', member.appearance, weapon.id);
      rig.root.position.copy(spawn);
      this.scene.add(rig.root);

      this.combatants.push({
        id: member.id,
        name: member.name,
        team: 'ally',
        weapon,
        hp: member.hp,
        maxHp: member.maxHp,
        alive: true,
        accuracy: member.accuracy,
        speed: 4.1,
        rig,
        position: spawn.clone(),
        targetPos: spawn.clone(),
        coverPoint: null,
        crouching: false,
        fireCooldown: 0.8 + Math.random() * 0.6,
        stateTimer: 1.5 + Math.random(),
        peeking: true
      });
    });

    // Enemies (skip hostile spawning if inspectOnly, or spawn posed defenders)
    const count = Math.min(this.config.enemyCount, this.arena.enemySpawns.length);
    for (let i = 0; i < count; i++) {
      const sp = this.arena.enemySpawns[i];
      const arch = ENEMY_ARCHETYPES.find((a) => a.id === sp.archetype) ?? ENEMY_ARCHETYPES[0];
      const weapon = WEAPONS.find((w) => w.id === arch.weaponId) ?? WEAPONS[0];
      const id = `enemy_${i}`;
      const rig = createStylizedCharacter(id, 'enemy', arch.appearance, weapon.id);
      rig.root.position.copy(sp.pos);
      this.scene.add(rig.root);

      this.combatants.push({
        id,
        name: arch.name,
        team: 'enemy',
        weapon,
        hp: arch.maxHp,
        maxHp: arch.maxHp,
        alive: true,
        accuracy: arch.accuracy,
        speed: arch.speed,
        elevated: sp.elevated,
        sectorTag: sp.sectorTag,
        rig,
        position: sp.pos.clone(),
        targetPos: sp.pos.clone(),
        coverPoint: null,
        crouching: false,
        fireCooldown: 1.2 + Math.random() * 1.4,
        stateTimer: 1.0 + Math.random() * 1.8,
        peeking: true
      });
    }
  }

  public requestPointerLock(): void {
    // On Android Touch or Bluetooth Controller, enter fullscreen landscape directly
    if (this.isMobile || this.gamepad.isConnected()) {
      this.tryEnterMobileFullscreen();
      this.fallbackControlActive = true;
      this.isLocked = true;
      const lockOverlay = document.getElementById('fps-lock-overlay');
      if (lockOverlay) lockOverlay.classList.add('hidden');
      this.syncTouchVisibility();
      return;
    }

    const canvas = this.renderer.domElement;
    if (canvas && canvas.requestPointerLock) {
      try {
        const res = canvas.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') {
          res.catch(() => this.activateFallbackControl());
        }
      } catch {
        this.activateFallbackControl();
      }
    } else {
      this.activateFallbackControl();
    }
  }

  private tryEnterMobileFullscreen(): void {
    const el = document.documentElement;
    if (el.requestFullscreen && !document.fullscreenElement) {
      el.requestFullscreen().catch(() => {});
    }
    const orient = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    orient?.lock?.('landscape').catch(() => {});
  }

  private syncTouchVisibility(): void {
    const shouldShow = this.isMobile && this.isLocked && !this.battleEnded && !this.gamepad.isConnected();
    this.touchControls.setVisible(shouldShow);
  }

  private togglePauseOverlay(): void {
    if (this.battleEnded) return;
    if (document.pointerLockElement) {
      document.exitPointerLock();
      return;
    }
    this.isLocked = !this.isLocked;
    this.fallbackControlActive = this.isLocked;
    const lockOverlay = document.getElementById('fps-lock-overlay');
    if (lockOverlay) lockOverlay.classList.toggle('hidden', this.isLocked);
    this.syncTouchVisibility();
  }

  private triggerJump(): void {
    if (this.onGround && !this.battleEnded) {
      this.playerVelY = 6.2;
      this.onGround = false;
    }
  }

  private issueOrderFromCode(order: SquadOrder): void {
    const msgs: Record<SquadOrder, string> = {
      SEGUIR: 'Bando: "Estamos na sua cola, Capitão!"',
      SEGURAR: 'Bando: "Segurando posição atrás da cobertura!"',
      AVANCAR: 'Bando: "Avançando sobre o inimigo!"',
      CESSAR_FOGO: 'Bando: "Dedo fora do gatilho, aguardando sinal."'
    };
    this.issueOrder(order, msgs[order]);
  }

  private activateFallbackControl(): void {
    this.fallbackControlActive = true;
    this.isLocked = true;
    const lockOverlay = document.getElementById('fps-lock-overlay');
    if (lockOverlay) lockOverlay.classList.add('hidden');
    this.syncTouchVisibility();
    this.pushFeed('Modo livre ativado (arraste o mouse ou use setas/controle Xbox para mirar).');
  }

  public exitWithoutCombat(): void {
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
    this.finishBattle(this.config.inspectOnly ? 'inspect_exit' : 'retreat');
  }

  private setupHudInitial(): void {
    const arenaNameEl = document.getElementById('fps-arena-name');
    const objEl = document.getElementById('fps-battle-objective');
    const lockTitle = document.getElementById('lock-title');
    const lockDesc = document.getElementById('lock-desc');
    const lockOverlay = document.getElementById('fps-lock-overlay');
    const resultOverlay = document.getElementById('fps-result-overlay');

    if (arenaNameEl) arenaNameEl.textContent = this.config.title || this.arena.arenaName;
    if (objEl) objEl.textContent = this.config.objective;
    if (lockTitle) {
      lockTitle.textContent = this.config.inspectOnly
        ? `Exploração de Cenário — ${this.arena.arenaName}`
        : this.config.title;
    }
    if (lockDesc) {
      lockDesc.textContent = this.config.inspectOnly
        ? 'Modo livre para inspecionar a arquitetura, iluminação, vegetação da Caatinga e modelos dos personagens em 1ª pessoa (sem fogo hostil).'
        : this.config.ambushAdvantage
          ? 'Vantagem de Emboscada! Você começa em posição elevada. Trave a mira para iniciar o tiroteio.'
          : 'Clique abaixo para travar a mira em primeira pessoa e comandar o bando de Lampião.';
    }
    if (lockOverlay) lockOverlay.classList.remove('hidden');
    if (resultOverlay) resultOverlay.classList.add('hidden');

    const waterTag = document.getElementById('fps-water-tag');
    if (waterTag) waterTag.textContent = `💧 ${Math.round(this.config.waterLevel)}%`;

    this.updateHud();
  }

  private updateHud(): void {
    const w = this.getActiveWeapon();
    const hpBar = document.getElementById('fps-hp-bar');
    const hpVal = document.getElementById('fps-hp-val');
    const stamBar = document.getElementById('fps-stamina-bar');
    const wName = document.getElementById('fps-weapon-name');
    const magEl = document.getElementById('fps-mag-ammo');
    const resEl = document.getElementById('fps-reserve-ammo');
    const reloadHint = document.getElementById('fps-reload-hint');
    const enemiesEl = document.getElementById('fps-enemies-left');
    const alliesEl = document.getElementById('fps-allies-alive');
    const orderEl = document.getElementById('fps-squad-order');
    const objProgressEl = document.getElementById('fps-obj-progress');
    const objBannerEl = document.getElementById('fps-battle-objective');
    const crosshair = document.getElementById('fps-crosshair');

    if (hpBar) hpBar.style.width = `${Math.max(0, this.playerHp)}%`;
    if (hpVal) hpVal.textContent = `${Math.max(0, Math.ceil(this.playerHp))}`;
    if (stamBar) stamBar.style.width = `${Math.max(0, (this.stamina / this.maxStamina) * 100)}%`;

    if (wName) wName.textContent = w.name;
    if (magEl) magEl.textContent = w.type === 'melee' ? '∞' : `${this.mags[w.id] ?? 0}`;
    if (resEl) resEl.textContent = w.type === 'melee' ? 'LÂMINA' : `${this.reserveAmmo}`;
    if (reloadHint) {
      reloadHint.textContent = this.reloading
        ? 'Recarregando...'
        : w.type === 'melee'
          ? 'Botão Esq.: Golpe silencioso com Peixeira'
          : 'R: Recarregar • Botão Dir.: Mira Metálica';
    }

    const aliveEnemies = this.combatants.filter((c) => c.team === 'enemy' && c.alive).length;
    const aliveAllies = this.combatants.filter((c) => c.team === 'ally' && c.alive).length + 1;
    if (enemiesEl) enemiesEl.textContent = this.config.inspectOnly ? 'Modo Exploração' : `Inimigos: ${aliveEnemies}`;
    if (alliesEl) alliesEl.textContent = `Bando: ${aliveAllies}`;
    if (orderEl) orderEl.textContent = `Ordem: ${this.squadOrder.replace('_', ' ')}`;

    if (objProgressEl) {
      if (this.objectives.length > 0 && !this.config.inspectOnly) {
        const doneCount = this.objectives.filter((o) => o.completed).length;
        objProgressEl.textContent = `Objetivos: ${doneCount}/${this.objectives.length}`;
        objProgressEl.classList.remove('hidden');
      } else {
        objProgressEl.classList.add('hidden');
      }
    }

    if (objBannerEl && this.objectives.length > 0 && !this.config.inspectOnly) {
      const curObj = this.objectives[this.currentObjectiveIdx];
      if (curObj) {
        objBannerEl.textContent = `${curObj.title} — ${curObj.description}`;
      }
    }

    if (crosshair) {
      crosshair.classList.toggle('ads-hidden', this.isAds && w.type !== 'melee');
    }
  }

  private pushFeed(text: string): void {
    const feed = document.getElementById('fps-feed');
    if (!feed) return;
    const div = document.createElement('div');
    div.className = 'feed-msg';
    div.textContent = text;
    feed.prepend(div);
    setTimeout(() => div.remove(), 3400);
  }

  private showHitmarker(): void {
    const hm = document.getElementById('fps-hitmarker');
    if (!hm) return;
    hm.classList.add('show');
    setTimeout(() => hm.classList.remove('show'), 110);
  }

  private flashDamageVignette(): void {
    const vig = document.getElementById('fps-damage-vignette');
    if (!vig) return;
    vig.style.opacity = '0.9';
    setTimeout(() => {
      vig.style.opacity = '0';
    }, 210);
  }

  // --- Input Handlers ---
  private handleResize(): void {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  private handlePointerLockChange(): void {
    const lockedNow = document.pointerLockElement === this.renderer.domElement;
    if (lockedNow) {
      this.fallbackControlActive = false;
      this.isLocked = true;
    } else if (!this.fallbackControlActive) {
      this.isLocked = false;
    }
    const lockOverlay = document.getElementById('fps-lock-overlay');
    if (lockOverlay && !this.battleEnded) {
      lockOverlay.classList.toggle('hidden', this.isLocked);
    }
    if (!this.isLocked) {
      this.keys.clear();
      this.mouseDownLeft = false;
      this.isAds = false;
    }
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (e.code === 'Escape' && this.fallbackControlActive && this.isLocked && !this.battleEnded) {
      this.fallbackControlActive = false;
      this.isLocked = false;
      const lockOverlay = document.getElementById('fps-lock-overlay');
      if (lockOverlay) lockOverlay.classList.remove('hidden');
      this.keys.clear();
      return;
    }
    if (!this.isLocked || this.battleEnded) return;
    this.keys.add(e.code);

    if (e.code === 'Digit1') this.switchWeapon(0);
    if (e.code === 'Digit2') this.switchWeapon(1);
    if (e.code === 'Digit3') this.switchWeapon(2);
    if (e.code === 'Digit4') this.switchWeapon(3);
    if (e.code === 'KeyR') this.startReload();
    if (e.code === 'KeyF') this.tryInteract();

    if (e.code === 'F1') {
      e.preventDefault();
      this.issueOrder('SEGUIR', 'Bando: "Estamos na sua cola, Capitão!"');
    }
    if (e.code === 'F2') {
      e.preventDefault();
      this.issueOrder('SEGURAR', 'Bando: "Segurando posição atrás da cobertura!"');
    }
    if (e.code === 'F3') {
      e.preventDefault();
      this.issueOrder('AVANCAR', 'Bando: "Avançando sobre o inimigo!"');
    }
    if (e.code === 'F4') {
      e.preventDefault();
      this.issueOrder('CESSAR_FOGO', 'Bando: "Dedo fora do gatilho, aguardando sinal."');
    }
    if (e.code === 'KeyG') {
      this.pushFeed('Ordem de retirada tática emitida!');
      if (document.pointerLockElement) document.exitPointerLock();
      this.finishBattle(this.config.inspectOnly ? 'inspect_exit' : 'retreat');
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private handleMouseMove(e: MouseEvent): void {
    if (!this.isLocked || this.battleEnded) return;
    const sens = this.isAds ? 0.0014 : 0.0022;
    if (this.fallbackControlActive) {
      if (e.buttons & 1 || e.buttons & 2) {
        const dx = e.clientX - this.lastMouseX;
        const dy = e.clientY - this.lastMouseY;
        this.yaw -= dx * sens * 1.4;
        this.pitch -= dy * sens * 1.4;
        this.pitch = Math.max(-1.38, Math.min(1.38, this.pitch));
      }
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      return;
    }
    this.yaw -= e.movementX * sens;
    this.pitch -= e.movementY * sens;
    this.pitch = Math.max(-1.38, Math.min(1.38, this.pitch));
  }

  private handleMouseDown(e: MouseEvent): void {
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;
    if (!this.isLocked || this.battleEnded) return;
    if (e.button === 0) {
      this.mouseDownLeft = true;
      this.tryPlayerFire();
    } else if (e.button === 2) {
      this.isAds = true;
    }
  }

  private handleMouseUp(e: MouseEvent): void {
    if (e.button === 0) this.mouseDownLeft = false;
    if (e.button === 2) this.isAds = false;
  }

  private switchWeapon(idx: number): void {
    if (idx < 0 || idx >= WEAPONS.length || idx === this.currentWeaponIdx) return;
    this.reloading = false;
    this.viewmodel.setReloading(false);
    this.currentWeaponIdx = idx;
    this.viewmodel.setWeapon(this.getActiveWeapon().id);
    sertaoAudio.playReloadClick();
    this.updateHud();
  }

  private issueOrder(order: SquadOrder, msg: string): void {
    this.squadOrder = order;
    sertaoAudio.playOrderSignal();
    this.pushFeed(msg);
    this.updateHud();
  }

  private startReload(): void {
    const w = this.getActiveWeapon();
    if (w.type === 'melee' || this.reloading) return;
    if (this.mags[w.id] >= w.magSize || this.reserveAmmo <= 0) return;
    this.reloading = true;
    this.reloadTimer = w.reloadTimeMs / 1000;
    this.viewmodel.setReloading(true);
    sertaoAudio.playReloadClick();
    this.updateHud();
  }

  private tryPlayerFire(): void {
    const w = this.getActiveWeapon();
    const now = performance.now();
    if (now - this.lastShotTime < w.fireRateMs) return;

    // Shell-by-shell reload can be interrupted to shoot in emergencies!
    if (this.reloading) {
      if (w.reloadPerShell && this.mags[w.id] > 0) {
        this.reloading = false;
        this.viewmodel.setReloading(false);
      } else {
        return;
      }
    }

    if (w.type !== 'melee') {
      if ((this.mags[w.id] ?? 0) <= 0) {
        sertaoAudio.playReloadClick();
        this.startReload();
        return;
      }
      this.mags[w.id]--;
      this.ammoUsed++;
    }

    this.lastShotTime = now;
    this.viewmodel.triggerFire(w.type === 'melee');
    sertaoAudio.playGunshot(w.id, 0);
    if (w.type !== 'melee') {
      const strong = w.id === 'mauser7mm' ? 0.78 : w.id === 'winchester44' ? 0.55 : 0.35;
      this.gamepad.triggerRumble(w.id === 'mauser7mm' ? 120 : 80, strong * 0.6, strong);
      if (this.isMobile && navigator.vibrate) navigator.vibrate(22);
    }

    // Apply camera recoil kick
    this.pitch = Math.min(1.38, this.pitch + w.recoilPitch * (this.isAds ? 0.68 : 1.0));
    this.yaw += (Math.random() - 0.5) * w.recoilYaw * 2;

    // Build spread ray from camera
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    const spread = this.isAds ? w.spreadAds : w.spreadHip;
    dir.x += (Math.random() - 0.5) * spread;
    dir.y += (Math.random() - 0.5) * spread;
    dir.z += (Math.random() - 0.5) * spread;
    dir.normalize();

    const origin = this.camera.position.clone();
    const muzzleWorld = origin.clone().addScaledVector(dir, 0.75).add(new THREE.Vector3(0, -0.08, 0));

    if (w.type !== 'melee') {
      this.effects.spawnGunpowderSmoke(muzzleWorld);
    }

    const hit = this.raycastShot(origin, dir, w.range, 'enemy');
    const endPoint = hit.point ?? origin.clone().addScaledVector(dir, Math.min(w.range, 95));

    if (w.type !== 'melee') {
      this.effects.spawnTracer(muzzleWorld, endPoint, 0xffe494);
    }

    if (hit.combatant) {
      const isHead = hit.hitZone === 'head';
      const dmg = Math.round(w.damage * (isHead ? w.headshotMultiplier : 1));
      this.damageCombatant(hit.combatant, dmg, isHead, 'Lampião');
      this.effects.spawnImpact(endPoint, true);
      this.showHitmarker();
      sertaoAudio.playHitConfirm(isHead);
    } else if (hit.point) {
      this.effects.spawnImpact(hit.point, false);
    }

    this.updateHud();
  }

  private raycastShot(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist: number,
    targetTeam: 'enemy' | 'ally'
  ): { point: THREE.Vector3 | null; combatant: Combatant | null; hitZone: string } {
    const ray = new THREE.Ray(origin, dir);
    let closestWorldDist = maxDist;
    let worldHitPoint: THREE.Vector3 | null = null;
    const tmp = new THREE.Vector3();

    // Check against scenario AABB colliders first
    for (const col of this.arena.colliders) {
      if (!col.blocksBullets) continue;
      const box = new THREE.Box3(col.min, col.max);
      if (ray.intersectBox(box, tmp)) {
        const d = origin.distanceTo(tmp);
        if (d < closestWorldDist) {
          closestWorldDist = d;
          worldHitPoint = tmp.clone();
        }
      }
    }

    // Check against combatants of targetTeam
    const raycaster = new THREE.Raycaster(origin, dir, 0.1, closestWorldDist);
    const meshes: THREE.Object3D[] = [];
    for (const c of this.combatants) {
      if (c.alive && c.team === targetTeam) {
        meshes.push(...c.rig.hitMeshes);
      }
    }

    const hits = raycaster.intersectObjects(meshes, false);
    if (hits.length > 0) {
      const first = hits[0];
      const { entityId, hitZone } = first.object.userData as { entityId: string; hitZone: string };
      const target = this.combatants.find((c) => c.id === entityId) ?? null;
      return { point: first.point, combatant: target, hitZone };
    }

    return { point: worldHitPoint, combatant: null, hitZone: '' };
  }

  private hasLineOfSight(from: THREE.Vector3, to: THREE.Vector3): boolean {
    const delta = to.clone().sub(from);
    const dist = delta.length();
    if (dist < 0.5) return true;
    const ray = new THREE.Ray(from, delta.normalize());
    const tmp = new THREE.Vector3();
    for (const col of this.arena.colliders) {
      if (!col.blocksBullets) continue;
      const box = new THREE.Box3(col.min, col.max);
      if (ray.intersectBox(box, tmp)) {
        if (from.distanceTo(tmp) < dist - 0.3) return false;
      }
    }
    return true;
  }

  private damageCombatant(target: Combatant, dmg: number, isHead: boolean, attackerName: string): void {
    if (!target.alive) return;
    target.hp -= dmg;
    target.rig.hitFlashTimer = 0.15;

    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
      if (target.coverPoint) {
        target.coverPoint.occupiedBy = null;
        target.coverPoint = null;
      }
      this.pushFeed(
        `${attackerName} abateu ${target.name}${isHead ? ' (Tiro na Cabeça!)' : ''}`
      );
      this.checkBattleEnd();
    }
  }

  private damagePlayer(dmg: number): void {
    if (this.config.inspectOnly || this.battleEnded) return;
    this.playerHp = Math.max(0, this.playerHp - dmg);
    this.flashDamageVignette();
    sertaoAudio.playPlayerHurt();
    this.gamepad.triggerRumble(160, 0.7, 0.85);
    if (this.isMobile && navigator.vibrate) navigator.vibrate(45);
    this.updateHud();

    if (this.playerHp <= 0) {
      if (document.pointerLockElement) document.exitPointerLock();
      this.finishBattle('defeat');
    }
  }

  private tryInteract(): void {
    const prop = this.nearbyInteractive;
    if (!prop || prop.used) return;

    prop.used = true;
    sertaoAudio.playOrderSignal();

    if (prop.kind === 'ammo') {
      this.reserveAmmo += 18;
      prop.mesh.visible = false;
      this.pushFeed('Caixa de cartuchos coletada dentro da construção (+18 munição)!');
    } else if (prop.kind === 'medkit') {
      this.playerHp = Math.min(100, this.playerHp + 45);
      prop.mesh.visible = false;
      this.pushFeed('Curativos da Capela aplicados (+45 Saúde)!');
    } else if (prop.kind === 'objective') {
      // Hide beacon crystal on top of the objective table
      const lastChild = prop.mesh.children[prop.mesh.children.length - 1];
      if (lastChild) lastChild.visible = false;
      if (prop.objectiveId === 'prop_telegrafo' || prop.id === 'prop_telegrafo') {
        this.pushFeed('✓ Telégrafo dos Correios sabotado! Reforços das Volantes atrasados.');
      } else {
        this.pushFeed('✓ Mapas e espólio tomados na Casa de Rodolfo Fernandes!');
      }
      this.evaluateObjectives();
    }

    this.updateInteractables(0);
    this.updateHud();
  }

  private evaluateObjectives(): void {
    if (this.config.inspectOnly || this.objectives.length === 0 || this.battleEnded) return;

    // Check completion of every objective (even if done out of order, e.g., sniping the tower early!)
    for (const obj of this.objectives) {
      if (obj.completed) continue;
      if (obj.type === 'eliminate_tag' && obj.targetTag) {
        const tagged = this.combatants.filter((c) => c.team === 'enemy' && c.sectorTag === obj.targetTag);
        if (tagged.length > 0 && tagged.every((c) => !c.alive)) {
          obj.completed = true;
          sertaoAudio.playOrderSignal();
          this.pushFeed(`✓ Objetivo Concluído: ${obj.title}`);
        }
      } else if (obj.type === 'interact' && obj.interactPropId) {
        const prop = this.interactives.find((p) => p.id === obj.interactPropId);
        if (prop && prop.used) {
          obj.completed = true;
          sertaoAudio.playOrderSignal();
          this.pushFeed(`✓ Objetivo Concluído: ${obj.title}`);
        }
      } else if (obj.type === 'reach_zone') {
        const dist = this.playerPos.distanceTo(obj.markerPos);
        if (dist <= (obj.zoneRadius ?? 6)) {
          obj.completed = true;
          sertaoAudio.playOrderSignal();
          this.pushFeed(`✓ Objetivo Concluído: ${obj.title}`);
        }
      }
    }

    // Advance pointer to next incomplete objective
    const nextIdx = this.objectives.findIndex((o) => !o.completed);
    if (nextIdx === -1) {
      // All intermediate objectives completed -> Mission Victory!
      if (document.pointerLockElement) document.exitPointerLock();
      this.finishBattle('victory');
      return;
    }
    this.currentObjectiveIdx = nextIdx;
    this.updateHud();
  }

  private updateInteractables(dt: number): void {
    let closest: InteractiveProp | null = null;
    let bestDist = Infinity;

    for (const prop of this.interactives) {
      if (prop.used) continue;
      // Gently bob/spin floating objective crystal beacons
      if (prop.kind === 'objective') {
        const beacon = prop.mesh.children[prop.mesh.children.length - 1];
        if (beacon) {
          beacon.rotation.y += dt * 2.2;
        }
      }
      const d = this.playerPos.distanceTo(prop.position);
      if (d <= prop.radius && d < bestDist) {
        bestDist = d;
        closest = prop;
      }
    }

    this.nearbyInteractive = closest;
    const promptEl = document.getElementById('fps-interact-prompt');
    const textEl = document.getElementById('fps-interact-text');
    const touchBtn = document.getElementById('tbtn-interact');

    if (promptEl && textEl) {
      if (closest && this.isLocked && !this.battleEnded) {
        textEl.textContent = closest.label;
        promptEl.classList.remove('hidden');
      } else {
        promptEl.classList.add('hidden');
      }
    }
    if (touchBtn) {
      touchBtn.classList.toggle('toggled', Boolean(closest));
    }
  }

  private updateObjectiveWaypoint(): void {
    const wpEl = document.getElementById('fps-waypoint');
    const labelEl = document.getElementById('fps-waypoint-label');
    const distEl = document.getElementById('fps-waypoint-dist');
    if (!wpEl || !labelEl || !distEl) return;

    if (this.config.inspectOnly || this.objectives.length === 0 || this.battleEnded || !this.isLocked) {
      wpEl.classList.add('hidden');
      return;
    }

    const curObj = this.objectives[this.currentObjectiveIdx];
    if (!curObj || curObj.completed) {
      wpEl.classList.add('hidden');
      return;
    }

    const worldPos = curObj.markerPos.clone();
    const dist = Math.round(this.playerPos.distanceTo(worldPos));
    const projected = worldPos.project(this.camera);

    const w = window.innerWidth;
    const h = window.innerHeight;
    let sx = (projected.x * 0.5 + 0.5) * w;
    let sy = (-projected.y * 0.5 + 0.5) * h;

    // If marker is behind the camera, clamp to bottom/side edge cleanly
    if (projected.z > 1) {
      sx = w - sx;
      sy = h - 90;
    }
    sx = Math.max(68, Math.min(w - 68, sx));
    sy = Math.max(82, Math.min(h - 90, sy));

    wpEl.style.left = `${sx}px`;
    wpEl.style.top = `${sy}px`;
    labelEl.textContent = curObj.title;
    distEl.textContent = `${dist}m`;
    wpEl.classList.remove('hidden');
  }

  private checkBattleEnd(): void {
    if (this.config.inspectOnly || this.battleEnded) return;
    this.evaluateObjectives();
    if (this.battleEnded) return;
    const enemiesLeft = this.combatants.filter((c) => c.team === 'enemy' && c.alive).length;
    if (enemiesLeft === 0 && this.objectives.length === 0) {
      if (document.pointerLockElement) document.exitPointerLock();
      this.finishBattle('victory');
    }
  }

  private finishBattle(outcome: BattleResult['outcome']): void {
    if (this.battleEnded) return;
    this.battleEnded = true;
    this.touchControls.setVisible(false);

    const totalEnemies = this.combatants.filter((c) => c.team === 'enemy').length;
    const enemiesDefeated = this.combatants.filter((c) => c.team === 'enemy' && !c.alive).length;
    const ammoLooted = outcome === 'victory' ? enemiesDefeated * 6 + 10 : enemiesDefeated * 2;

    const allyHpMap: Record<string, { hp: number; alive: boolean }> = {};
    for (const c of this.combatants) {
      if (c.team === 'ally') {
        allyHpMap[c.id] = { hp: Math.ceil(c.hp), alive: c.alive };
      }
    }

    const result: BattleResult = {
      outcome,
      enemiesDefeated,
      totalEnemies,
      ammoUsed: this.ammoUsed,
      ammoLooted,
      playerHpRemaining: Math.max(15, Math.ceil(this.playerHp)),
      allyHpMap,
      isMossoroClimax: this.config.isMossoroClimax
    };

    if (outcome === 'inspect_exit') {
      this.onComplete(result);
      return;
    }

    // Show debriefing card inside FPS overlay
    const overlay = document.getElementById('fps-result-overlay');
    const lockOverlay = document.getElementById('fps-lock-overlay');
    const badge = document.getElementById('result-badge');
    const title = document.getElementById('result-title');
    const summary = document.getElementById('result-summary');
    const stats = document.getElementById('result-stats');
    const contBtn = document.getElementById('btn-continue-after-fps');

    if (lockOverlay) lockOverlay.classList.add('hidden');
    if (overlay) overlay.classList.remove('hidden');

    if (badge) {
      badge.textContent =
        outcome === 'victory'
          ? 'CONFRONTO VENCIDO'
          : outcome === 'retreat'
            ? 'RETIRADA TÁTICA'
            : 'BANDO RECHASSADO';
    }
    if (title) {
      title.textContent =
        outcome === 'victory'
          ? this.config.isMossoroClimax
            ? 'Trincheiras Rompidas em Mossoró!'
            : 'Patrulha Derrotada na Caatinga!'
          : outcome === 'retreat'
            ? 'Retirada para a Caatinga'
            : 'Lampião Ferido em Combate';
    }
    if (summary) {
      summary.textContent =
        outcome === 'victory'
          ? 'O bando controlou o terreno e recolheu munição das forças adversárias.'
          : outcome === 'retreat'
            ? 'Você recolheu o bando sob fogo fechado para preservar vidas e munição.'
            : 'O fogo cruzado forçou o bando a carregar o Capitão de volta ao coito.';
    }
    if (stats) {
      stats.innerHTML = `
        <div class="stat-card"><strong>Inimigos Abatidos:</strong> ${enemiesDefeated} / ${totalEnemies}</div>
        <div class="stat-card"><strong>Saúde de Lampião:</strong> ${Math.ceil(this.playerHp)}%</div>
        <div class="stat-card"><strong>Munição Gasta:</strong> ${this.ammoUsed} cartuchos</div>
        <div class="stat-card"><strong>Espólio Recolhido:</strong> +${ammoLooted} cartuchos</div>
      `;
    }

    if (contBtn) {
      const handler = () => {
        contBtn.removeEventListener('click', handler);
        this.onComplete(result);
      };
      contBtn.addEventListener('click', handler);
    }
  }

  // --- Main Frame Update ---
  private loop = (now: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const dt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;

    if (!this.battleEnded) {
      this.updateReload(dt);
      this.updatePlayer(dt);
      this.updateCombatants(dt);
      this.updateInteractables(dt);
      this.updateObjectiveWaypoint();
    }

    this.effects.update(dt);
    this.atmosphere.update(dt, this.playerPos);
    this.renderer.render(this.scene, this.camera);
  };

  private updateReload(dt: number): void {
    if (!this.reloading) return;
    const w = this.getActiveWeapon();
    this.reloadTimer -= dt;
    if (this.reloadTimer <= 0) {
      if (w.reloadPerShell) {
        if (this.reserveAmmo > 0 && this.mags[w.id] < w.magSize) {
          this.mags[w.id]++;
          this.reserveAmmo--;
          sertaoAudio.playReloadClick();
        }
        if (this.mags[w.id] < w.magSize && this.reserveAmmo > 0) {
          this.reloadTimer = w.reloadTimeMs / 1000;
        } else {
          this.reloading = false;
          this.viewmodel.setReloading(false);
        }
      } else {
        const needed = w.magSize - this.mags[w.id];
        const loaded = Math.min(needed, this.reserveAmmo);
        this.mags[w.id] += loaded;
        this.reserveAmmo -= loaded;
        this.reloading = false;
        this.viewmodel.setReloading(false);
        sertaoAudio.playReloadClick();
      }
      this.updateHud();
    }
  }

  private resolveHorizontalCollisions(pos: THREE.Vector3, radius: number, height: number): void {
    // Arena outer bounds
    pos.x = Math.max(this.arena.bounds.minX, Math.min(this.arena.bounds.maxX, pos.x));
    pos.z = Math.max(this.arena.bounds.minZ, Math.min(this.arena.bounds.maxZ, pos.z));

    for (const col of this.arena.colliders) {
      if (pos.y + height < col.min.y || pos.y > col.max.y - 0.15) continue;
      const closestX = Math.max(col.min.x, Math.min(pos.x, col.max.x));
      const closestZ = Math.max(col.min.z, Math.min(pos.z, col.max.z));
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          // Inside box fallback: push out along nearest edge
          const penLeft = Math.abs(pos.x - col.min.x);
          const penRight = Math.abs(col.max.x - pos.x);
          const penBack = Math.abs(pos.z - col.min.z);
          const penFront = Math.abs(col.max.z - pos.z);
          const minPen = Math.min(penLeft, penRight, penBack, penFront);
          if (minPen === penLeft) pos.x = col.min.x - radius;
          else if (minPen === penRight) pos.x = col.max.x + radius;
          else if (minPen === penBack) pos.z = col.min.z - radius;
          else pos.z = col.max.z + radius;
        }
      }
    }
  }

  private applyAimAssist(dt: number, strength: number): void {
    if (this.config.inspectOnly) return;
    const camPos = this.camera.position;
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    let bestTarget: THREE.Vector3 | null = null;
    let bestDot = Math.cos(THREE.MathUtils.degToRad(7.5));

    for (const c of this.combatants) {
      if (!c.alive || c.team !== 'enemy') continue;
      const aimPt = c.position.clone().add(new THREE.Vector3(0, c.crouching ? 0.98 : 1.32, 0));
      const toTarget = aimPt.clone().sub(camPos);
      const dist = toTarget.length();
      if (dist > 65 || dist < 1.2) continue;
      toTarget.normalize();
      const dot = forward.dot(toTarget);
      if (dot > bestDot && this.hasLineOfSight(camPos, aimPt)) {
        bestDot = dot;
        bestTarget = aimPt;
      }
    }

    if (!bestTarget) return;
    const dir = bestTarget.sub(camPos).normalize();
    const desiredYaw = Math.atan2(-dir.x, -dir.z);
    const desiredPitch = Math.asin(Math.max(-0.98, Math.min(0.98, dir.y)));
    let yawDiff = desiredYaw - this.yaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    const pitchDiff = desiredPitch - this.pitch;

    const blend = Math.min(1, dt * strength);
    this.yaw += yawDiff * blend;
    this.pitch = Math.max(-1.38, Math.min(1.38, this.pitch + pitchDiff * blend));
  }

  private updatePlayer(dt: number): void {
    // Poll Bluetooth Xbox Controller & Mobile Touch Controls
    const gp = this.gamepad.poll();
    const touch = this.touchControls.consumeFrame();

    // Allow pressing A or Menu on Xbox controller to dismiss initial start overlay!
    if (!this.isLocked && gp.connected && (gp.jumpJustPressed || gp.pauseJustPressed)) {
      this.requestPointerLock();
      return;
    }

    if (this.isLocked && gp.connected) {
      if (gp.pauseJustPressed) {
        this.togglePauseOverlay();
        return;
      }
      if (gp.retreatJustPressed) {
        this.pushFeed('Ordem de retirada tática emitida pelo controle!');
        this.finishBattle(this.config.inspectOnly ? 'inspect_exit' : 'retreat');
        return;
      }
      if (gp.jumpJustPressed) this.triggerJump();
      if (gp.crouchToggleJustPressed) this.gamepadCrouchToggle = !this.gamepadCrouchToggle;
      if (gp.sprintToggleJustPressed) this.gamepadSprintToggle = !this.gamepadSprintToggle;
      if (gp.reloadJustPressed) {
        if (this.nearbyInteractive && !this.nearbyInteractive.used) {
          this.tryInteract();
        } else {
          this.startReload();
        }
      }
      if (gp.nextWeaponJustPressed) this.switchWeapon((this.currentWeaponIdx + 1) % WEAPONS.length);
      if (gp.squadOrderJustPressed) this.issueOrderFromCode(gp.squadOrderJustPressed);
      if (gp.fireJustPressed || gp.fireHeld) this.tryPlayerFire();
    }

    // Apply analog right-stick & touch-drag look
    if (this.isLocked) {
      if (gp.connected && (gp.lookX !== 0 || gp.lookY !== 0)) {
        const gpSens = this.isAds ? 1.45 : 2.6;
        this.yaw -= gp.lookX * gpSens * dt;
        this.pitch = Math.max(-1.38, Math.min(1.38, this.pitch - gp.lookY * gpSens * 0.8 * dt));
      }
      if (touch.lookDeltaX !== 0 || touch.lookDeltaY !== 0) {
        const tSens = this.isAds ? 0.0026 : 0.0044;
        this.yaw -= touch.lookDeltaX * tSens;
        this.pitch = Math.max(-1.38, Math.min(1.38, this.pitch - touch.lookDeltaY * tSens));
      }
      // Subtle Aim Assist only for Gamepad / Touch players
      if (gp.connected || this.touchControls.isVisible()) {
        this.applyAimAssist(dt, this.isAds ? 5.2 : 2.1);
      }
    }

    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const move = new THREE.Vector3();

    if (this.isLocked) {
      if (this.keys.has('KeyW')) move.add(forward);
      if (this.keys.has('KeyS')) move.sub(forward);
      if (this.keys.has('KeyD')) move.add(right);
      if (this.keys.has('KeyA')) move.sub(right);
      if (this.keys.has('ArrowLeft')) this.yaw += dt * 1.9;
      if (this.keys.has('ArrowRight')) this.yaw -= dt * 1.9;
      if (this.keys.has('ArrowUp')) this.pitch = Math.min(1.38, this.pitch + dt * 1.4);
      if (this.keys.has('ArrowDown')) this.pitch = Math.max(-1.38, this.pitch - dt * 1.4);

      if (gp.connected) {
        move.addScaledVector(forward, gp.moveY);
        move.addScaledVector(right, gp.moveX);
        if (Math.hypot(gp.moveX, gp.moveY) < 0.2) this.gamepadSprintToggle = false;
      }
      if (this.touchControls.isVisible()) {
        move.addScaledVector(forward, touch.moveY);
        move.addScaledVector(right, touch.moveX);
      }
    }

    const adsFromInput = gp.adsHeld || touch.adsHeld;
    this.isAds = (this.isLocked && (this.isAds && !gp.connected && !this.touchControls.isVisible())) || adsFromInput;

    this.isCrouching =
      this.keys.has('KeyC') ||
      this.keys.has('ControlLeft') ||
      this.gamepadCrouchToggle ||
      touch.crouchActive;

    const wantsSprint =
      (this.keys.has('ShiftLeft') || this.gamepadSprintToggle || touch.sprint) &&
      !this.isCrouching &&
      !this.isAds &&
      move.lengthSq() > 0.05 &&
      this.stamina > 6;

    if (wantsSprint) {
      this.stamina = Math.max(0, this.stamina - dt * 22);
    } else {
      this.stamina = Math.min(this.maxStamina, this.stamina + dt * 15);
    }

    const speed = this.isCrouching ? 3.1 : wantsSprint ? 7.6 : this.isAds ? 3.4 : 5.2;
    let actualMoveSpeed = 0;
    if (move.lengthSq() > 0.001) {
      if (move.length() > 1) move.normalize();
      this.playerPos.addScaledVector(move, speed * dt);
      actualMoveSpeed = move.length() * speed;
    }

    // Jump & gravity
    if (this.isLocked && this.keys.has('Space')) {
      this.triggerJump();
    }
    this.playerVelY -= 17.5 * dt;
    this.playerPos.y += this.playerVelY * dt;

    const floorY = this.arena.getTerrainHeight(this.playerPos.x, this.playerPos.z);
    if (this.playerPos.y <= floorY) {
      this.playerPos.y = floorY;
      this.playerVelY = 0;
      this.onGround = true;
    }

    this.resolveHorizontalCollisions(this.playerPos, 0.45, this.isCrouching ? 1.15 : 1.75);

    // Lean left/right (Q/E or LB/RB or Touch Lean)
    const kbLean = this.keys.has('KeyE') ? 1 : this.keys.has('KeyQ') ? -1 : 0;
    const leanTarget = kbLean !== 0 ? kbLean : gp.lean !== 0 ? gp.lean : touch.lean;
    this.leanAmount += (leanTarget - this.leanAmount) * Math.min(1, dt * 11);

    // Camera position, orientation & ADS FOV
    const eyeHeight = this.isCrouching ? 1.05 : 1.66;
    const leanOffset = right.clone().multiplyScalar(this.leanAmount * 0.42);
    this.camera.position.set(
      this.playerPos.x + leanOffset.x,
      this.playerPos.y + eyeHeight,
      this.playerPos.z + leanOffset.z
    );

    const euler = new THREE.Euler(this.pitch, this.yaw, -this.leanAmount * 0.11, 'YXZ');
    this.camera.quaternion.setFromEuler(euler);

    const w = this.getActiveWeapon();
    const targetFov = this.isAds && w.type !== 'melee' ? w.adsFov : this.baseFov;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 14);
      this.camera.updateProjectionMatrix();
    }

    this.viewmodel.update(dt, actualMoveSpeed, this.isAds, wantsSprint);
    this.updateHud();
  }

  private pickCoverPoint(c: Combatant, threatPos: THREE.Vector3): CoverPoint | null {
    let best: CoverPoint | null = null;
    let bestScore = Infinity;
    for (const cp of this.arena.coverPoints) {
      if (cp.elevated) continue;
      if (cp.occupiedBy && cp.occupiedBy !== c.id) continue;
      const distSelf = cp.position.distanceTo(c.position);
      const distThreat = cp.position.distanceTo(threatPos);
      if (distThreat < 5 || distThreat > 44) continue;
      const score = distSelf + Math.abs(distThreat - 18) * 0.7;
      if (score < bestScore) {
        bestScore = score;
        best = cp;
      }
    }
    if (best) {
      if (c.coverPoint) c.coverPoint.occupiedBy = null;
      c.coverPoint = best;
      best.occupiedBy = c.id;
    }
    return best;
  }

  private updateCombatants(dt: number): void {
    const playerEye = this.camera.position.clone();

    for (const c of this.combatants) {
      if (!c.alive) {
        updateCharacterAnimation(c.rig, dt, 0, false, false, 0, playerEye);
        continue;
      }

      if (this.config.inspectOnly) {
        // Idle pose looking toward center in inspect mode
        c.rig.root.position.copy(c.position);
        updateCharacterAnimation(c.rig, dt, 0, false, true, 1, playerEye);
        continue;
      }

      // Select nearest living target
      let targetPos: THREE.Vector3 | null = null;
      let targetCombatant: Combatant | null = null;
      let targetIsPlayer = false;
      let nearestDist = Infinity;

      if (c.team === 'enemy') {
        const dPlayer = c.position.distanceTo(this.playerPos);
        nearestDist = dPlayer;
        targetPos = this.playerPos.clone();
        targetIsPlayer = true;
        for (const other of this.combatants) {
          if (other.alive && other.team === 'ally') {
            const d = c.position.distanceTo(other.position);
            if (d < nearestDist - 3) {
              nearestDist = d;
              targetPos = other.position.clone();
              targetCombatant = other;
              targetIsPlayer = false;
            }
          }
        }
      } else {
        for (const other of this.combatants) {
          if (other.alive && other.team === 'enemy') {
            const d = c.position.distanceTo(other.position);
            if (d < nearestDist) {
              nearestDist = d;
              targetPos = other.position.clone();
              targetCombatant = other;
            }
          }
        }
      }

      // Movement & Tactical AI Decision
      c.stateTimer -= dt;
      if (c.stateTimer <= 0 && !c.elevated) {
        c.stateTimer = 2.0 + Math.random() * 2.2;
        c.peeking = !c.peeking || Math.random() > 0.35;

        if (c.team === 'ally') {
          if (this.squadOrder === 'SEGUIR') {
            const angle = (parseInt(c.id.slice(-1), 36) % 5) * 1.3;
            c.targetPos.set(
              this.playerPos.x + Math.cos(angle) * 4.5,
              this.playerPos.y,
              this.playerPos.z + Math.sin(angle) * 4.5
            );
          } else if (this.squadOrder === 'AVANCAR' && targetPos) {
            const cp = this.pickCoverPoint(c, targetPos);
            c.targetPos.copy(cp ? cp.position : targetPos);
          }
          // SEGURAR keeps current cover/position
        } else if (targetPos) {
          const cp = this.pickCoverPoint(c, targetPos);
          if (cp) c.targetPos.copy(cp.position);
        }
      }

      // Move toward targetPos (unless perched in bell tower)
      let moveSpeed = 0;
      if (!c.elevated) {
        const toDest = new THREE.Vector3(c.targetPos.x - c.position.x, 0, c.targetPos.z - c.position.z);
        const distDest = toDest.length();
        if (distDest > 0.9) {
          toDest.normalize();
          c.position.addScaledVector(toDest, c.speed * dt);
          c.position.y = this.arena.getTerrainHeight(c.position.x, c.position.z);
          this.resolveHorizontalCollisions(c.position, 0.42, 1.7);
          moveSpeed = c.speed;
          c.crouching = false;
        } else {
          c.crouching = !c.peeking;
        }
      } else {
        c.crouching = !c.peeking;
      }

      c.rig.root.position.copy(c.position);

      // Face target
      if (targetPos) {
        const dx = targetPos.x - c.position.x;
        const dz = targetPos.z - c.position.z;
        const desiredYaw = Math.atan2(dx, dz);
        c.rig.root.rotation.y = desiredYaw;
      }

      // Firing logic (sector engagement range keeps pacing clean across expanded 120m Mossoró map)
      c.fireCooldown -= dt;
      const engageRange = c.elevated ? 78 : 48;
      const canShoot =
        targetPos !== null &&
        nearestDist <= engageRange &&
        c.peeking &&
        c.fireCooldown <= 0 &&
        !(c.team === 'ally' && this.squadOrder === 'CESSAR_FOGO');

      if (canShoot && targetPos) {
        const shooterEye = c.position.clone().add(new THREE.Vector3(0, 1.48, 0));
        const aimPoint = targetPos.clone().add(new THREE.Vector3(0, 1.25, 0));
        if (this.hasLineOfSight(shooterEye, aimPoint)) {
          c.fireCooldown = (c.weapon.fireRateMs / 1000) * (1.45 + Math.random() * 1.15);
          c.rig.recoilTimer = 0.16;

          const muzzleWorld = new THREE.Vector3();
          c.rig.muzzlePoint.getWorldPosition(muzzleWorld);
          const distToPlayer = shooterEye.distanceTo(playerEye);
          sertaoAudio.playGunshot(c.weapon.id, distToPlayer);

          // Inaccuracy scatter
          const spreadAmt = (1 - c.accuracy) * 2.2;
          const shotEnd = aimPoint.clone().add(
            new THREE.Vector3(
              (Math.random() - 0.5) * spreadAmt,
              (Math.random() - 0.5) * spreadAmt * 0.6,
              (Math.random() - 0.5) * spreadAmt
            )
          );
          this.effects.spawnTracer(muzzleWorld, shotEnd, c.team === 'ally' ? 0xffe48f : 0xff9a6e);

          // Hit roll modulated by distance and cover crouch
          const distFactor = Math.max(0.2, 1 - nearestDist / 65);
          const playerCrouchBonus = targetIsPlayer && this.isCrouching ? 0.62 : 1.0;
          const hitChance = c.accuracy * distFactor * playerCrouchBonus * 0.42;

          if (Math.random() < hitChance) {
            const dmg = Math.round(c.weapon.damage * (targetIsPlayer ? 0.26 : 0.42));
            if (targetIsPlayer) {
              this.damagePlayer(dmg);
            } else if (targetCombatant) {
              this.damageCombatant(targetCombatant, dmg, false, c.name);
              this.effects.spawnImpact(aimPoint, true);
            }
          }
        }
      }

      updateCharacterAnimation(
        c.rig,
        dt,
        moveSpeed,
        c.crouching,
        c.alive,
        c.hp / c.maxHp,
        playerEye
      );
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    window.removeEventListener('resize', this.boundOnResize);
    window.removeEventListener('keydown', this.boundOnKeyDown);
    window.removeEventListener('keyup', this.boundOnKeyUp);
    window.removeEventListener('mousemove', this.boundOnMouseMove);
    window.removeEventListener('mousedown', this.boundOnMouseDown);
    window.removeEventListener('mouseup', this.boundOnMouseUp);
    document.removeEventListener('pointerlockchange', this.boundOnPointerLockChange);
    window.removeEventListener('contextmenu', this.boundOnContextMenu);
    this.gamepad.dispose();
    this.touchControls.dispose();
    this.effects.dispose(this.scene);
    document.getElementById('fps-waypoint')?.classList.add('hidden');
    document.getElementById('fps-interact-prompt')?.classList.add('hidden');
  }
}
