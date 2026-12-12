import './style.css';
import * as THREE from 'three';
import personagensJson from './data/bando_personagens.json';
import { BandMemberDef, BattleConfig, BattleResult } from './types';
import { buildMossoroArena } from './world/mossoroArena';
import { setupSertaoAtmosphere } from './world/lighting';
import { createStylizedCharacter } from './characters/characterBuilder';
import { FpsBattleSession } from './fps/fpsEngine';
import { CampaignController } from './strategy/campaignEngine';

const BAND_DEFS: BandMemberDef[] = personagensJson.bandMembers as BandMemberDef[];

type ScreenName = 'title' | 'strategy' | 'fps';

class SolEPoolvoraApp {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private campaign: CampaignController;
  private activeFps: FpsBattleSession | null = null;
  private returnToStrategyAfterFps = false;

  // Ambient 3D backdrop on Title / Strategy screen (shows Mossoró 1927 live!)
  private backdropScene: THREE.Scene;
  private backdropCamera: THREE.PerspectiveCamera;
  private backdropRaf = 0;
  private backdropActive = true;
  private backdropAngle = 0;

  constructor() {
    this.container = document.getElementById('canvas-container')!;
    const isMobile =
      window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
    this.renderer = new THREE.WebGLRenderer({ antialias: !isMobile, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    // Register Service Worker for Android PWA Fullscreen/Offline support
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    // Dismissible portrait rotation hint
    document.getElementById('btn-dismiss-rotate')?.addEventListener('click', () => {
      document.getElementById('rotate-hint')?.classList.add('dismissed');
    });

    // Global Bluetooth Gamepad connection status indicator (even on Title/Map screens)
    window.addEventListener('gamepadconnected', (e) => {
      const pill = document.getElementById('gamepad-status-pill');
      if (pill) {
        pill.textContent = `🎮 Controle Conectado (${e.gamepad.id.slice(0, 26)})`;
        pill.classList.remove('hidden');
      }
    });
    window.addEventListener('gamepaddisconnected', () => {
      const pill = document.getElementById('gamepad-status-pill');
      pill?.classList.add('hidden');
    });

    // Build live 3D stylized Mossoró diorama for title background
    this.backdropScene = new THREE.Scene();
    this.backdropCamera = new THREE.PerspectiveCamera(
      52,
      window.innerWidth / window.innerHeight,
      0.2,
      220
    );
    setupSertaoAtmosphere(this.backdropScene, 'entardecer', isMobile);
    const previewArena = buildMossoroArena();
    this.backdropScene.add(previewArena.group);

    // Pose Lampião & band in foreground of the title diorama
    BAND_DEFS.slice(0, 3).forEach((m, idx) => {
      const rig = createStylizedCharacter(`preview_${m.id}`, 'ally', m.appearance, m.weaponId);
      rig.root.position.set((idx - 1) * 2.4, 0, 14);
      rig.root.rotation.y = Math.PI;
      this.backdropScene.add(rig.root);
    });

    this.campaign = new CampaignController(
      (battleConfig) => {
        this.returnToStrategyAfterFps = true;
        this.launchFps(battleConfig);
      },
      () => this.showScreen('title')
    );

    this.bindNavigation();
    window.addEventListener('resize', () => {
      this.backdropCamera.aspect = window.innerWidth / window.innerHeight;
      this.backdropCamera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    this.showScreen('title');
    this.animateBackdrop();
  }

  private bindNavigation(): void {
    document.getElementById('btn-start-campaign')?.addEventListener('click', () => {
      this.showScreen('strategy');
      this.campaign.startNewCampaign();
    });

    document.getElementById('btn-inspect-mossoro')?.addEventListener('click', () => {
      this.returnToStrategyAfterFps = false;
      this.launchFps({
        arena: 'mossoro',
        timeOfDay: 'entardecer',
        inspectOnly: true,
        title: 'Exploração: Mossoró Expandida — 6 Construções Entráveis (1927)',
        objective: 'Entre na Estação, Correios, Bodega, Capela de São Vicente e Casa de Rodolfo Fernandes ([F] interage).',
        waterLevel: 100,
        ammoPool: 60,
        ambushAdvantage: false,
        enemyCount: 10,
        allies: BAND_DEFS.map((m) => ({ ...m, hp: m.maxHp, alive: true }))
      });
    });

    document.getElementById('btn-inspect-caatinga')?.addEventListener('click', () => {
      this.returnToStrategyAfterFps = false;
      this.launchFps({
        arena: 'caatinga',
        timeOfDay: 'meiodia',
        inspectOnly: true,
        title: 'Exploração: Grota da Caatinga (Estrada de Apodi)',
        objective: 'Caminhe livremente para avaliar relevo, lajedos, cactos e personagens.',
        waterLevel: 100,
        ammoPool: 60,
        ambushAdvantage: false,
        enemyCount: 5,
        allies: BAND_DEFS.map((m) => ({ ...m, hp: m.maxHp, alive: true }))
      });
    });

    document.getElementById('btn-quick-fps')?.addEventListener('click', () => {
      this.returnToStrategyAfterFps = false;
      this.launchFps({
        arena: 'mossoro',
        timeOfDay: 'tempestade',
        inspectOnly: false,
        title: 'Resistência em Mossoró (13/06/1927) — Operação em 4 Objetivos',
        objective: '1/4 — Romper a Barreira da Estação Ferroviária',
        waterLevel: 85,
        ammoPool: 90,
        ambushAdvantage: false,
        enemyCount: 10,
        isMossoroClimax: true,
        allies: BAND_DEFS.map((m) => ({ ...m, hp: m.maxHp, alive: true }))
      });
    });

    document.getElementById('btn-resume-fps')?.addEventListener('click', () => {
      this.activeFps?.requestPointerLock();
    });

    document.getElementById('btn-exit-fps')?.addEventListener('click', () => {
      this.activeFps?.exitWithoutCombat();
    });
  }

  private showScreen(name: ScreenName): void {
    const screens: Record<ScreenName, HTMLElement | null> = {
      title: document.getElementById('screen-title'),
      strategy: document.getElementById('screen-strategy'),
      fps: document.getElementById('screen-fps')
    };

    (Object.keys(screens) as ScreenName[]).forEach((k) => {
      screens[k]?.classList.toggle('active', k === name);
    });

    this.backdropActive = name !== 'fps';
  }

  private launchFps(config: BattleConfig): void {
    if (this.activeFps) {
      this.activeFps.dispose();
      this.activeFps = null;
    }

    this.showScreen('fps');
    this.activeFps = new FpsBattleSession(
      this.container,
      this.renderer,
      config,
      (result: BattleResult) => this.handleFpsFinished(result)
    );
  }

  private handleFpsFinished(result: BattleResult): void {
    if (this.activeFps) {
      this.activeFps.dispose();
      this.activeFps = null;
    }

    if (this.returnToStrategyAfterFps) {
      this.showScreen('strategy');
      if (result.outcome !== 'inspect_exit') {
        this.campaign.applyBattleResult(result);
      }
    } else {
      this.showScreen('title');
    }
  }

  private animateBackdrop = (): void => {
    this.backdropRaf = requestAnimationFrame(this.animateBackdrop);
    if (!this.backdropActive) return;

    this.backdropAngle += 0.0022;
    this.backdropCamera.position.set(
      Math.sin(this.backdropAngle) * 18,
      7.5,
      19 + Math.cos(this.backdropAngle) * 6
    );
    this.backdropCamera.lookAt(0, 4.2, -26);
    this.renderer.render(this.backdropScene, this.backdropCamera);
  };
}

new SolEPoolvoraApp();
