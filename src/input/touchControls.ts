import { SquadOrder } from '../types';

export interface TouchFrameInput {
  moveX: number;
  moveY: number;
  sprint: boolean;
  lookDeltaX: number;
  lookDeltaY: number;
  adsHeld: boolean;
  crouchActive: boolean;
  lean: number;
}

export interface TouchCallbacks {
  onFire: () => void;
  onReload: () => void;
  onInteract: () => void;
  onJump: () => void;
  onCycleWeapon: () => void;
  onSquadOrder: (order: SquadOrder) => void;
  onRetreat: () => void;
  onPause: () => void;
}

/**
 * Dual-zone Mobile Touch Controls for Android FPS gameplay:
 * - Left virtual analog stick (auto-sprint at outer rim)
 * - Right touch-look drag pad + tactical buttons (Fire, ADS, Reload, Crouch, Weapon, Band Orders)
 * Automatically hidden when a Bluetooth Xbox controller is connected.
 */
export class TouchFpsControls {
  private rootEl: HTMLElement | null;
  private stickZone: HTMLElement | null;
  private stickKnob: HTMLElement | null;
  private lookZone: HTMLElement | null;
  private ordersDrawer: HTMLElement | null;

  private stickTouchId: number | null = null;
  private stickOriginX = 0;
  private stickOriginY = 0;
  private moveX = 0;
  private moveY = 0;
  private sprint = false;

  private lookTouchId: number | null = null;
  private lookLastX = 0;
  private lookLastY = 0;
  private lookDeltaX = 0;
  private lookDeltaY = 0;

  private adsToggled = false;
  private crouchToggled = false;
  private leanState = 0;
  private visible = false;
  private callbacks: TouchCallbacks;

  private cleanups: (() => void)[] = [];

  constructor(callbacks: TouchCallbacks) {
    this.callbacks = callbacks;
    this.rootEl = document.getElementById('mobile-touch-hud');
    this.stickZone = document.getElementById('touch-stick-zone');
    this.stickKnob = document.getElementById('touch-stick-knob');
    this.lookZone = document.getElementById('touch-look-zone');
    this.ordersDrawer = document.getElementById('touch-orders-drawer');

    this.bindStick();
    this.bindLookZone();
    this.bindButtons();
  }

  public setVisible(show: boolean): void {
    this.visible = show;
    if (this.rootEl) {
      this.rootEl.classList.toggle('active', show);
    }
    if (!show) {
      this.resetInputs();
    }
  }

  public isVisible(): boolean {
    return this.visible;
  }

  private resetInputs(): void {
    this.stickTouchId = null;
    this.lookTouchId = null;
    this.moveX = 0;
    this.moveY = 0;
    this.sprint = false;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    if (this.stickKnob) {
      this.stickKnob.style.transform = 'translate(-50%, -50%)';
    }
  }

  private addListener<K extends keyof HTMLElementEventMap>(
    el: HTMLElement | null,
    type: K,
    fn: (e: HTMLElementEventMap[K]) => void,
    options?: AddEventListenerOptions
  ): void {
    if (!el) return;
    el.addEventListener(type, fn, options);
    this.cleanups.push(() => el.removeEventListener(type, fn, options));
  }

  private bindStick(): void {
    const maxRadius = 46;

    this.addListener(
      this.stickZone,
      'touchstart',
      (e) => {
        if (!this.visible || this.stickTouchId !== null) return;
        e.preventDefault();
        const t = e.changedTouches[0];
        this.stickTouchId = t.identifier;
        const rect = this.stickZone!.getBoundingClientRect();
        this.stickOriginX = rect.left + rect.width / 2;
        this.stickOriginY = rect.top + rect.height / 2;
        this.updateStickFromTouch(t.clientX, t.clientY, maxRadius);
      },
      { passive: false }
    );

    this.addListener(
      this.stickZone,
      'touchmove',
      (e) => {
        if (this.stickTouchId === null) return;
        e.preventDefault();
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === this.stickTouchId) {
            this.updateStickFromTouch(t.clientX, t.clientY, maxRadius);
          }
        }
      },
      { passive: false }
    );

    const endStick = (e: TouchEvent) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === this.stickTouchId) {
          this.stickTouchId = null;
          this.moveX = 0;
          this.moveY = 0;
          this.sprint = false;
          if (this.stickKnob) {
            this.stickKnob.style.transform = 'translate(-50%, -50%)';
          }
        }
      }
    };

    this.addListener(this.stickZone, 'touchend', endStick);
    this.addListener(this.stickZone, 'touchcancel', endStick);
  }

  private updateStickFromTouch(cx: number, cy: number, maxR: number): void {
    const dx = cx - this.stickOriginX;
    const dy = cy - this.stickOriginY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;

    this.moveX = kx / maxR;
    this.moveY = -ky / maxR; // Forward positive
    this.sprint = clamped >= maxR * 0.86 && this.moveY > 0.55;

    if (this.stickKnob) {
      this.stickKnob.style.transform = `translate(calc(-50% + ${kx}px), calc(-50% + ${ky}px))`;
    }
  }

  private bindLookZone(): void {
    this.addListener(
      this.lookZone,
      'touchstart',
      (e) => {
        if (!this.visible || this.lookTouchId !== null) return;
        e.preventDefault();
        const t = e.changedTouches[0];
        this.lookTouchId = t.identifier;
        this.lookLastX = t.clientX;
        this.lookLastY = t.clientY;
      },
      { passive: false }
    );

    this.addListener(
      this.lookZone,
      'touchmove',
      (e) => {
        if (this.lookTouchId === null) return;
        e.preventDefault();
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === this.lookTouchId) {
            this.lookDeltaX += t.clientX - this.lookLastX;
            this.lookDeltaY += t.clientY - this.lookLastY;
            this.lookLastX = t.clientX;
            this.lookLastY = t.clientY;
          }
        }
      },
      { passive: false }
    );

    const endLook = (e: TouchEvent) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === this.lookTouchId) {
          this.lookTouchId = null;
        }
      }
    };

    this.addListener(this.lookZone, 'touchend', endLook);
    this.addListener(this.lookZone, 'touchcancel', endLook);
  }

  private bindButtons(): void {
    const bindTap = (id: string, fn: (el: HTMLElement) => void) => {
      const el = document.getElementById(id);
      if (!el) return;
      const handler = (e: Event) => {
        e.preventDefault();
        e.stopPropagation();
        fn(el);
      };
      this.addListener(el, 'touchstart', handler, { passive: false });
      this.addListener(el, 'mousedown', handler);
    };

    bindTap('tbtn-fire', () => this.callbacks.onFire());
    bindTap('tbtn-reload', () => this.callbacks.onReload());
    bindTap('tbtn-interact', () => this.callbacks.onInteract());
    bindTap('tbtn-jump', () => this.callbacks.onJump());
    bindTap('tbtn-weapon', () => this.callbacks.onCycleWeapon());
    bindTap('tbtn-pause', () => this.callbacks.onPause());

    bindTap('tbtn-ads', (el) => {
      this.adsToggled = !this.adsToggled;
      el.classList.toggle('toggled', this.adsToggled);
    });

    bindTap('tbtn-crouch', (el) => {
      this.crouchToggled = !this.crouchToggled;
      el.classList.toggle('toggled', this.crouchToggled);
    });

    bindTap('tbtn-lean', (el) => {
      this.leanState = this.leanState === 0 ? -1 : this.leanState === -1 ? 1 : 0;
      el.textContent = this.leanState === -1 ? '↖ Esq' : this.leanState === 1 ? 'Dir ↗' : '↔ Lean';
      el.classList.toggle('toggled', this.leanState !== 0);
    });

    bindTap('tbtn-orders', () => {
      this.ordersDrawer?.classList.toggle('hidden');
    });

    bindTap('torder-seguir', () => {
      this.callbacks.onSquadOrder('SEGUIR');
      this.ordersDrawer?.classList.add('hidden');
    });
    bindTap('torder-segurar', () => {
      this.callbacks.onSquadOrder('SEGURAR');
      this.ordersDrawer?.classList.add('hidden');
    });
    bindTap('torder-avancar', () => {
      this.callbacks.onSquadOrder('AVANCAR');
      this.ordersDrawer?.classList.add('hidden');
    });
    bindTap('torder-cessar', () => {
      this.callbacks.onSquadOrder('CESSAR_FOGO');
      this.ordersDrawer?.classList.add('hidden');
    });
    bindTap('torder-retirar', () => {
      this.ordersDrawer?.classList.add('hidden');
      this.callbacks.onRetreat();
    });
  }

  public consumeFrame(): TouchFrameInput {
    const out: TouchFrameInput = {
      moveX: this.moveX,
      moveY: this.moveY,
      sprint: this.sprint,
      lookDeltaX: this.lookDeltaX,
      lookDeltaY: this.lookDeltaY,
      adsHeld: this.adsToggled,
      crouchActive: this.crouchToggled,
      lean: this.leanState
    };
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    return out;
  }

  public dispose(): void {
    for (const fn of this.cleanups) fn();
    this.cleanups = [];
    this.setVisible(false);
  }
}
