import { SquadOrder } from '../types';

export interface GamepadFrameInput {
  connected: boolean;
  controllerName: string;
  moveX: number; // -1..1 (right positive)
  moveY: number; // -1..1 (forward positive)
  lookX: number; // -1..1 (right positive)
  lookY: number; // -1..1 (down positive)
  fireHeld: boolean;
  fireJustPressed: boolean;
  adsHeld: boolean;
  sprintToggleJustPressed: boolean;
  jumpJustPressed: boolean;
  crouchToggleJustPressed: boolean;
  reloadJustPressed: boolean;
  nextWeaponJustPressed: boolean;
  lean: number; // -1, 0, 1
  squadOrderJustPressed: SquadOrder | null;
  pauseJustPressed: boolean;
  retreatJustPressed: boolean;
}

const DEADZONE = 0.16;

function applyRadialDeadzone(x: number, y: number): [number, number] {
  const mag = Math.hypot(x, y);
  if (mag < DEADZONE) return [0, 0];
  const norm = Math.min(1, (mag - DEADZONE) / (1 - DEADZONE));
  // Smooth curve for fine iron-sight aiming
  const curved = norm * (0.45 + 0.55 * norm);
  return [(x / mag) * curved, (y / mag) * curved];
}

/**
 * Standard Xbox / Bluetooth Controller handler via HTML5 Gamepad API.
 * Works natively on Android Chrome, Capacitor WebView, and Desktop browsers.
 */
export class XboxGamepadController {
  private prevButtons: boolean[] = [];
  private connectedName = '';
  private activeGamepadIndex: number | null = null;
  private onConnectionChange?: (connected: boolean, name: string) => void;

  private boundOnConnect: (e: GamepadEvent) => void;
  private boundOnDisconnect: (e: GamepadEvent) => void;

  constructor(onConnectionChange?: (connected: boolean, name: string) => void) {
    this.onConnectionChange = onConnectionChange;

    this.boundOnConnect = (e: GamepadEvent) => {
      this.activeGamepadIndex = e.gamepad.index;
      this.connectedName = e.gamepad.id;
      this.onConnectionChange?.(true, e.gamepad.id);
    };

    this.boundOnDisconnect = (e: GamepadEvent) => {
      if (this.activeGamepadIndex === e.gamepad.index) {
        this.activeGamepadIndex = null;
        this.connectedName = '';
        this.prevButtons = [];
        this.onConnectionChange?.(false, '');
      }
    };

    window.addEventListener('gamepadconnected', this.boundOnConnect);
    window.addEventListener('gamepaddisconnected', this.boundOnDisconnect);
  }

  private getActiveGamepad(): Gamepad | null {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    if (this.activeGamepadIndex !== null && pads[this.activeGamepadIndex]) {
      return pads[this.activeGamepadIndex];
    }
    for (const p of pads) {
      if (p && p.connected) {
        this.activeGamepadIndex = p.index;
        if (this.connectedName !== p.id) {
          this.connectedName = p.id;
          this.onConnectionChange?.(true, p.id);
        }
        return p;
      }
    }
    return null;
  }

  public isConnected(): boolean {
    return this.getActiveGamepad() !== null;
  }

  public triggerRumble(durationMs = 90, weakMagnitude = 0.35, strongMagnitude = 0.55): void {
    const gp = this.getActiveGamepad();
    if (!gp) return;
    const actuator = (
      gp as Gamepad & {
        vibrationActuator?: {
          playEffect?: (
            type: string,
            params: { duration: number; weakMagnitude: number; strongMagnitude: number }
          ) => Promise<void>;
        };
      }
    ).vibrationActuator;
    if (actuator?.playEffect) {
      actuator
        .playEffect('dual-rumble', {
          duration: durationMs,
          weakMagnitude,
          strongMagnitude
        })
        .catch(() => {});
    }
  }

  public poll(): GamepadFrameInput {
    const empty: GamepadFrameInput = {
      connected: false,
      controllerName: '',
      moveX: 0,
      moveY: 0,
      lookX: 0,
      lookY: 0,
      fireHeld: false,
      fireJustPressed: false,
      adsHeld: false,
      sprintToggleJustPressed: false,
      jumpJustPressed: false,
      crouchToggleJustPressed: false,
      reloadJustPressed: false,
      nextWeaponJustPressed: false,
      lean: 0,
      squadOrderJustPressed: null,
      pauseJustPressed: false,
      retreatJustPressed: false
    };

    const gp = this.getActiveGamepad();
    if (!gp) return empty;

    const btn = (idx: number): boolean => {
      const b = gp.buttons[idx];
      return b ? b.pressed || b.value > 0.35 : false;
    };

    const justPressed = (idx: number): boolean => {
      const now = btn(idx);
      const prev = this.prevButtons[idx] ?? false;
      return now && !prev;
    };

    const [moveX, rawMoveY] = applyRadialDeadzone(gp.axes[0] ?? 0, gp.axes[1] ?? 0);
    const [lookX, lookY] = applyRadialDeadzone(gp.axes[2] ?? 0, gp.axes[3] ?? 0);

    // Standard Xbox Button Map:
    // 0=A, 1=B, 2=X, 3=Y, 4=LB, 5=RB, 6=LT, 7=RT, 8=View, 9=Menu, 10=L3, 12=Up, 13=Down, 14=Left, 15=Right
    const fireHeld = btn(7);
    const adsHeld = btn(6);
    const lean = (btn(5) ? 1 : 0) - (btn(4) ? 1 : 0);

    let squadOrder: SquadOrder | null = null;
    if (justPressed(12)) squadOrder = 'SEGUIR';
    else if (justPressed(13)) squadOrder = 'SEGURAR';
    else if (justPressed(15)) squadOrder = 'AVANCAR';
    else if (justPressed(14)) squadOrder = 'CESSAR_FOGO';

    const result: GamepadFrameInput = {
      connected: true,
      controllerName: gp.id,
      moveX,
      moveY: -rawMoveY, // Up on stick is -1, convert to forward +1
      lookX,
      lookY,
      fireHeld,
      fireJustPressed: justPressed(7),
      adsHeld,
      sprintToggleJustPressed: justPressed(10),
      jumpJustPressed: justPressed(0),
      crouchToggleJustPressed: justPressed(1),
      reloadJustPressed: justPressed(2),
      nextWeaponJustPressed: justPressed(3),
      lean,
      squadOrderJustPressed: squadOrder,
      pauseJustPressed: justPressed(9),
      retreatJustPressed: justPressed(8)
    };

    this.prevButtons = gp.buttons.map((_, i) => btn(i));
    return result;
  }

  public dispose(): void {
    window.removeEventListener('gamepadconnected', this.boundOnConnect);
    window.removeEventListener('gamepaddisconnected', this.boundOnDisconnect);
  }
}
