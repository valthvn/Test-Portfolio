import * as THREE from "three";
import { ARCH, resolveMovement } from "../layout/depot.ts";

const MOVE_CODES = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ShiftLeft",
  "ShiftRight",
]);

const INTERACTION_CODES = new Set(["Tab", "KeyE", "Enter"]);

function isTypingTarget(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null;
  if (!element) return false;
  if (element.isContentEditable) return true;
  const tag = element.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "BUTTON";
}

export class Walker {
  readonly camera: THREE.PerspectiveCamera;
  private readonly element: HTMLElement;
  private readonly keys = new Set<string>();
  private yaw = 0;
  private pitch = 0;
  private dragging = false;
  private pointerId = -1;
  private lastX = 0;
  private lastY = 0;
  private travel = 0;
  private joystickX = 0;
  private joystickY = 0;
  private stepPhase = 0;
  private bob = 0;
  private roll = 0;
  private lockFailed = false;
  private lockPending = false;
  private readonly desktop: boolean;

  onTap: ((clientX: number, clientY: number) => void) | null = null;
  onCommand: ((event: KeyboardEvent) => boolean) | null = null;
  onLockError: (() => void) | null = null;
  lastPointerTrusted = false;
  lastKeyTrusted = false;

  constructor(camera: THREE.PerspectiveCamera, element: HTMLElement, desktop = true) {
    this.camera = camera;
    this.element = element;
    this.desktop = desktop;
    this.reset();

    element.addEventListener("pointerdown", this.handlePointerDown);
    element.addEventListener("pointermove", this.handlePointerMove);
    element.addEventListener("pointerup", this.handlePointerUp);
    element.addEventListener("pointercancel", this.handlePointerUp);
    document.addEventListener("mousemove", this.handleLockedLook);
    document.addEventListener("pointerlockchange", this.handleLockChange);
    document.addEventListener("pointerlockerror", this.handleLockError);
    window.addEventListener("keydown", this.handleKeyDown);
    window.addEventListener("keyup", this.handleKeyUp);
    window.addEventListener("blur", this.clearKeys);
  }

  private reset(): void {
    this.camera.position.set(ARCH.start.x, ARCH.eyeHeight, ARCH.start.z);
    this.yaw = ARCH.start.yaw;
    this.pitch = ARCH.start.pitch;
    this.applyRotation();
  }

  private applyRotation(): void {
    this.camera.rotation.order = "YXZ";
    this.camera.rotation.set(this.pitch, this.yaw, this.roll);
  }

  get usesPointerLock(): boolean {
    return this.desktop && typeof this.element.requestPointerLock === "function";
  }

  get locked(): boolean {
    return document.pointerLockElement === this.element;
  }

  async lock(): Promise<void> {
    if (!this.usesPointerLock || this.locked || this.lockPending) return;
    this.lockPending = true;
    this.lockFailed = false;
    this.element.focus();
    try {
      await this.element.requestPointerLock();
    } catch {
      this.handleLockError();
    } finally {
      this.lockPending = false;
    }
  }

  releasePointer(): void {
    this.clearKeys();
    if (this.locked) document.exitPointerLock();
  }

  private handleLockChange = (): void => {
    this.clearKeys();
  };

  private handleLockError = (): void => {
    if (this.lockFailed) return;
    this.lockFailed = true;
    this.clearKeys();
    this.onLockError?.();
  };

  private handleLockedLook = (event: MouseEvent): void => {
    if (!this.locked) return;
    this.yaw -= event.movementX * 0.0027;
    this.pitch = THREE.MathUtils.clamp(this.pitch - event.movementY * 0.0027, -1.35, 1.35);
    this.applyRotation();
  };

  private handlePointerDown = (event: PointerEvent): void => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    this.lastPointerTrusted = event.isTrusted;
    if (event.pointerType === "mouse" && this.usesPointerLock) {
      event.preventDefault();
      if (this.locked) {
        const rect = this.element.getBoundingClientRect();
        this.onTap?.(rect.left + rect.width / 2, rect.top + rect.height / 2);
      } else {
        void this.lock();
      }
      return;
    }
    this.dragging = true;
    this.pointerId = event.pointerId;
    this.lastX = event.clientX;
    this.lastY = event.clientY;
    this.travel = 0;
    try {
      this.element.setPointerCapture?.(event.pointerId);
    } catch {
      // Synthetic pointer events have no active pointer to capture.
    }
    event.preventDefault();
  };

  private handlePointerMove = (event: PointerEvent): void => {
    if (this.locked) return;
    if (!this.dragging || event.pointerId !== this.pointerId) return;
    const dx = event.clientX - this.lastX;
    const dy = event.clientY - this.lastY;
    this.lastX = event.clientX;
    this.lastY = event.clientY;
    this.travel += Math.abs(dx) + Math.abs(dy);
    const sensitivity = event.pointerType === "touch" ? 0.0042 : 0.0027;
    this.yaw -= dx * sensitivity;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sensitivity, -1.35, 1.35);
    this.applyRotation();
  };

  private handlePointerUp = (event: PointerEvent): void => {
    if (!this.dragging || event.pointerId !== this.pointerId) return;
    this.dragging = false;
    try {
      this.element.releasePointerCapture?.(event.pointerId);
    } catch {
      // Synthetic pointer events have no active pointer to release.
    }
    if (this.travel < 6 && event.type === "pointerup") {
      this.onTap?.(event.clientX, event.clientY);
    }
  };

  private handleKeyDown = (event: KeyboardEvent): void => {
    this.lastKeyTrusted = event.isTrusted;
    if (event.code === "Escape" || event.code === "KeyT") {
      this.releasePointer();
      if (this.onCommand?.(event)) event.preventDefault();
      return;
    }
    if (isTypingTarget(event.target)) return;
    if (INTERACTION_CODES.has(event.code)) {
      if (this.onCommand?.(event)) event.preventDefault();
      return;
    }
    if (MOVE_CODES.has(event.code)) {
      this.keys.add(event.code);
      event.preventDefault();
    }
  };

  private handleKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.code);
  };

  private clearKeys = (): void => {
    this.keys.clear();
    this.dragging = false;
    this.joystickX = this.joystickY = 0;
  };

  setJoystick(x: number, y: number): void {
    this.joystickX = THREE.MathUtils.clamp(x, -1, 1);
    this.joystickY = THREE.MathUtils.clamp(y, -1, 1);
  }

  get pressed(): string[] {
    return [...this.keys];
  }

  update(delta: number, reducedMotion = false, paused = false): void {
    if (paused || (this.usesPointerLock && !this.locked)) this.clearKeys();
    let forward = this.joystickY;
    let strafe = this.joystickX;

    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) forward += 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) forward -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) strafe += 1;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) strafe -= 1;

    const length = Math.hypot(forward, strafe);
    if (length > 1) {
      forward /= length;
      strafe /= length;
    }

    const running = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight");
    const speed = running ? ARCH.runSpeed : ARCH.walkSpeed;
    const scaled = speed * delta;
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);

    const dx = (-sin * forward + cos * strafe) * scaled;
    const dz = (-cos * forward - sin * strafe) * scaled;

    const result = resolveMovement(this.camera.position.x, this.camera.position.z, dx, dz);
    const distance = Math.hypot(result.x - this.camera.position.x, result.z - this.camera.position.z);
    this.camera.position.x = result.x;
    this.camera.position.z = result.z;
    this.stepPhase += distance * 2.3;
    const moving = distance > 0.00001;
    this.bob = reducedMotion ? 0 : THREE.MathUtils.damp(this.bob,
      moving ? Math.sin(this.stepPhase * 2) * (running ? 0.075 : 0.045) : 0, 14, delta);
    this.roll = reducedMotion ? 0 : THREE.MathUtils.damp(this.roll,
      moving ? Math.sin(this.stepPhase) * (running ? 0.012 : 0.007) - strafe * 0.005 : 0, 10, delta);
    this.camera.position.y = ARCH.eyeHeight + this.bob;
    this.applyRotation();
  }

  dispose(): void {
    this.releasePointer();
    this.element.removeEventListener("pointerdown", this.handlePointerDown);
    this.element.removeEventListener("pointermove", this.handlePointerMove);
    this.element.removeEventListener("pointerup", this.handlePointerUp);
    this.element.removeEventListener("pointercancel", this.handlePointerUp);
    document.removeEventListener("mousemove", this.handleLockedLook);
    document.removeEventListener("pointerlockchange", this.handleLockChange);
    document.removeEventListener("pointerlockerror", this.handleLockError);
    window.removeEventListener("keydown", this.handleKeyDown);
    window.removeEventListener("keyup", this.handleKeyUp);
    window.removeEventListener("blur", this.clearKeys);
  }
}
