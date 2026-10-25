import * as THREE from "three";
import { PUBLIC_RECORDS, RECORDS, type RepoRecord } from "./data/repositories.ts";
import { ARCH } from "./layout/depot.ts";
import { Walker } from "./controls/walker.ts";
import { FragmentLabel } from "./ui/fragmentPanel.ts";
import { TextMode } from "./ui/textMode.ts";
import { AudioEngine } from "./ui/audio.ts";
import { setupJoystick } from "./ui/touch.ts";
import {
  buildFragments,
  fragmentAnchor,
  setFragmentOpen,
  updateFragments,
  type FragmentSystem,
  type FragmentView,
} from "./scene/fragments.ts";
import { loadKit } from "./scene/kit.ts";
import { buildWorld, type World } from "./scene/world.ts";
import { createAtmosphere } from "./scene/atmosphere.ts";

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing element #${id}`);
  return found as T;
}

const errors: string[] = [];
window.addEventListener("error", (event) => {
  errors.push(String(event.message));
});
window.addEventListener("unhandledrejection", (event) => {
  errors.push(String(event.reason));
});

function webglAvailable(): boolean {
  try {
    const probe = document.createElement("canvas");
    return Boolean(
      probe.getContext("webgl2") ??
        probe.getContext("webgl") ??
        probe.getContext("experimental-webgl"),
    );
  } catch {
    return false;
  }
}

const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
let reducedMotion = reducedQuery.matches;
const mobile = window.matchMedia("(pointer: coarse)").matches;

const textMode = new TextMode();
const fallback = element<HTMLElement>("webgl-fallback");
const fallbackMessage = element<HTMLElement>("fallback-message");
const loading = element<HTMLElement>("loading");
const canvas = element<HTMLCanvasElement>("scene");
const toast = element<HTMLElement>("toast");
const hint = element<HTMLElement>("hint");
const hud = element<HTMLElement>("hud");
const proximityRoot = element<HTMLElement>("proximity-labels");
let fallbackShown = false;

let toastTimer = 0;
function showToast(message: string): void {
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("visible"), 2400);
}

function showFallback(message: string): void {
  fallbackShown = true;
  loading.hidden = true;
  canvas.style.display = "none";
  hud.hidden = true;
  hint.hidden = true;
  fallback.hidden = false;
  fallbackMessage.textContent = message;
  element<HTMLButtonElement>("btn-fallback-text").addEventListener("click", () => {
    textMode.open();
  });
}

if (!webglAvailable()) {
  showFallback(
    "Cette machine ne peut pas afficher la vue 3D (WebGL indisponible). L'index complet reste accessible.",
  );
} else {
  void boot();
}

async function boot(): Promise<void> {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
      stencil: true,
    });
  } catch {
    showFallback(
      "Le contexte 3D n'a pas pu être créé. L'index complet reste accessible ci-dessous.",
    );
    return;
  }

  const pixelRatio = () => Math.min(window.devicePixelRatio || 1, mobile ? 1 : 1.5);
  renderer.setPixelRatio(pixelRatio());
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.03;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x0a0a0a, 1);

  let kit;
  try {
    kit = await loadKit();
  } catch (error) {
    errors.push(`kit: ${String(error)}`);
    showFallback(
      "Le kit 3D obligatoire n'a pas pu être chargé. Aucune scène de substitution n'est affichée ; l'index texte reste disponible ci-dessous.",
    );
    return;
  }

  let world: World;
  try {
    world = await buildWorld(renderer, kit);
  } catch (error) {
    errors.push(`materials: ${String(error)}`);
    showFallback("Les matières 3D n'ont pas pu être chargées. L'index texte reste accessible.");
    return;
  }
  const fragments: FragmentSystem = buildFragments(RECORDS, world.palette);
  world.scene.add(fragments.root);
  const atmosphere = createAtmosphere(renderer, world);

  const walker = new Walker(world.camera, canvas, !mobile);
  const crosshair = element<HTMLElement>("crosshair");
  const exploreButton = element<HTMLButtonElement>("btn-explore");
  exploreButton.addEventListener("click", () => { void walker.lock(); });
  walker.onLockError = () => showToast("Verrouillage refusé par le navigateur. Cliquez à nouveau sur « Explorer » pour réessayer.");
  if (mobile || !walker.usesPointerLock) {
    hint.textContent = "ZQSD / WASD / flèches · glisser pour regarder · toucher un monolithe · Maj · Tab puis E · T index";
  }
  const label = new FragmentLabel(element<HTMLElement>("fragment-label"));
  const audio = new AudioEngine();

  let openView: FragmentView | null = null;
  let focusedId: string | null = null;
  let hoveredId: string | null = null;
  let shadowRefreshUntil = performance.now() + 600;
  let ready = false;
  let renderedOnce = false;
  let fallbackLoop: number | null = null;
  let lastRafAt = performance.now();
  let frames = 0;
  let lastDelta = 0;

  const raycaster = new THREE.Raycaster();
  raycaster.far = ARCH.interactionRange;
  const pointer = new THREE.Vector2();
  const anchor = new THREE.Vector3();
  const projected = new THREE.Vector3();

  const proximityEls = new Map<string, HTMLElement>();
  for (const record of RECORDS) {
    const el = document.createElement("div");
    el.className = "proximity-label";
    el.hidden = true;
    proximityRoot.append(el);
    proximityEls.set(record.id, el);
  }

  function openFragment(view: FragmentView): void {
    walker.releasePointer();
    if (openView && openView !== view) setFragmentOpen(openView, false);
    openView = view;
    setFragmentOpen(view, true);
    focusedId = view.record.id;
    label.show(view.record, fragments.order.indexOf(view) + 1, fragments.order.length);
    shadowRefreshUntil = performance.now() + 500;
  }

  function closeFragment(): void {
    if (!openView) return;
    setFragmentOpen(openView, false);
    openView = null;
    label.hide();
    shadowRefreshUntil = performance.now() + 500;
  }

  function toggleFragment(view: FragmentView): void {
    if (openView === view) closeFragment();
    else openFragment(view);
  }

  function focusFragment(direction: number): void {
    walker.releasePointer();
    if (fragments.order.length === 0) return;
    closeFragment();
    const current = focusedId
      ? fragments.order.findIndex((view) => view.record.id === focusedId)
      : -1;
    const next = (current + direction + fragments.order.length) % fragments.order.length;
    const view = fragments.order[next];
    focusedId = view.record.id;
    label.show(view.record, next + 1, fragments.order.length);
    showToast(`Fragment ${String(next + 1).padStart(2, "0")} / ${fragments.order.length} · ${view.record.name}`);
  }

  function raycastAt(clientX: number, clientY: number): FragmentView | null {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, world.camera);
    const hits = raycaster.intersectObjects(fragments.clickables, false);
    if (hits.length === 0) return null;
    const recordId = hits[0].object.userData.recordId as string | undefined;
    if (!recordId) return null;
    return fragments.views.get(recordId) ?? null;
  }

  walker.onTap = (clientX, clientY) => {
    const view = raycastAt(clientX, clientY);
    if (view) toggleFragment(view);
    else closeFragment();
  };

  walker.onCommand = (event) => {
    if (event.code === "Escape") {
      if (textMode.isOpen) {
        textMode.close();
        return true;
      }
      if (openView) {
        closeFragment();
        return true;
      }
      if (label.openId) {
        label.hide();
        focusedId = null;
        return true;
      }
      focusedId = null;
      return true;
    }

    if (event.code === "KeyT") {
      textMode.toggle();
      return true;
    }

    if (textMode.isOpen) return false;

    if (event.code === "Tab") {
      focusFragment(event.shiftKey ? -1 : 1);
      return true;
    }

    if (event.code === "KeyE" || event.code === "Enter") {
      if (!focusedId) {
        focusFragment(1);
        return true;
      }
      const view = fragments.views.get(focusedId);
      if (!view) return true;
      if (openView === view) closeFragment();
      else openFragment(view);
      return true;
    }

    return false;
  };

  const hoverHandler = (() => {
    let last = 0;
    return (event: PointerEvent): void => {
      const now = performance.now();
      if (now - last < 70) return;
      last = now;
      if (walker.locked) return;
      const view = raycastAt(event.clientX, event.clientY);
      hoveredId = view?.record.id ?? null;
      canvas.style.cursor = view ? "pointer" : "grab";
    };
  })();
  canvas.addEventListener("pointermove", hoverHandler);

  label.onClose = () => {
    closeFragment();
    label.hide();
    focusedId = null;
  };

  element<HTMLButtonElement>("btn-text").addEventListener("click", () => {
    walker.releasePointer();
    textMode.toggle();
  });

  const soundButton = element<HTMLButtonElement>("btn-sound");
  soundButton.addEventListener("click", () => {
    void audio.toggle().then((enabled) => {
      soundButton.textContent = enabled ? "Son actif" : "Son";
      soundButton.setAttribute("aria-pressed", String(enabled));
    });
  });

  const joystick = document.getElementById("touch-joystick");
  const knob = document.getElementById("touch-knob");
  if (mobile && joystick && knob) {
    joystick.hidden = false;
    setupJoystick(joystick, knob, (x, y) => walker.setJoystick(x, y));
  }

  let hintDismissed = false;
  const dismissHint = (): void => {
    if (hintDismissed) return;
    hintDismissed = true;
    hint.classList.add("faded");
    window.setTimeout(() => {
      hint.hidden = true;
    }, 1000);
  };
  window.addEventListener("pointerdown", dismissHint, { once: true });
  window.addEventListener("keydown", dismissHint, { once: true });

  const timer = new THREE.Timer();
  timer.connect(document);

  function updateCameraMatrices(): void {
    world.camera.updateMatrixWorld();
    world.camera.matrixWorldInverse.copy(world.camera.matrixWorld).invert();
  }

  function screenOf(position: THREE.Vector3): { x: number; y: number; inFront: boolean } {
    const cameraSpace = projected.copy(position).applyMatrix4(world.camera.matrixWorldInverse);
    const inFront = cameraSpace.z < 0;
    const ndc = projected.copy(position).project(world.camera);
    const rect = renderer.domElement.getBoundingClientRect();
    return {
      x: (ndc.x * 0.5 + 0.5) * rect.width + rect.left,
      y: (-ndc.y * 0.5 + 0.5) * rect.height + rect.top,
      inFront,
    };
  }

  let lastProximityAt = 0;
  function updateProximity(): void {
    const now = performance.now();
    if (now - lastProximityAt < 120) return;
    lastProximityAt = now;
    const camera = world.camera;
    const entries: Array<{ view: FragmentView; distance: number; x: number; y: number }> = [];
    const visibleIds = new Set<string>();

    for (const view of fragments.order) {
      const el = proximityEls.get(view.record.id);
      if (!el) continue;
      if (openView === view || label.openId === view.record.id) {
        el.hidden = true;
        continue;
      }
      const placement = view.placement;
      const bottom = Math.max(placement.baseY, 0);
      const anchorY = Math.min(Math.max(placement.baseY + placement.height * 0.6, bottom + 1.6), 7);
      const dx = placement.x - camera.position.x;
      const dy = anchorY - camera.position.y;
      const dz = placement.z - camera.position.z;
      const distance = Math.hypot(dx, dy, dz);
      if (distance > 20) {
        el.hidden = true;
        continue;
      }
      const screen = screenOf(anchor.set(placement.x, anchorY, placement.z));
      if (!screen.inFront || screen.x < -40 || screen.x > window.innerWidth + 40 || screen.y < -40 || screen.y > window.innerHeight + 40) {
        el.hidden = true;
        continue;
      }
      entries.push({ view, distance, x: screen.x, y: screen.y });
    }

    entries.sort((a, b) => {
      const aimedA = a.view.record.id === hoveredId || a.view.record.id === focusedId;
      const aimedB = b.view.record.id === hoveredId || b.view.record.id === focusedId;
      return Number(aimedB) - Number(aimedA) || a.distance - b.distance;
    });
    for (const entry of entries.slice(0, 1)) {
      const el = proximityEls.get(entry.view.record.id);
      if (!el) continue;
      el.hidden = false;
      el.textContent = entry.view.record.name;
      el.style.left = `${entry.x}px`;
      el.style.top = `${entry.y}px`;
      el.style.opacity = String(THREE.MathUtils.clamp(1 - entry.distance / 24, 0.25, 0.75));
      el.style.color =
        entry.view.record.id === hoveredId ? "rgba(255,255,255,0.95)" : "rgba(255,255,255,0.62)";
      visibleIds.add(entry.view.record.id);
    }
    for (const [id, el] of proximityEls) {
      if (!visibleIds.has(id)) el.hidden = true;
    }
  }

  function updateLabelAnchor(): void {
    if (!openView) return;
    fragmentAnchor(openView, anchor);
    const screen = screenOf(anchor);
    const visible =
      screen.inFront &&
      screen.x > 0 &&
      screen.x < window.innerWidth &&
      screen.y > 0 &&
      screen.y < window.innerHeight;
    label.setScreenPosition(screen.x, screen.y, visible);
  }

  function animate(): void {
    timer.update();
    const delta = Math.min(timer.getDelta(), 0.25);
    const elapsed = timer.getElapsed();
    frames += 1;
    lastDelta = delta;

    walker.update(delta, reducedMotion, textMode.isOpen || Boolean(label.openId));
    updateFragments(fragments, delta, elapsed, reducedMotion);
    updateCameraMatrices();
    if (walker.locked) {
      hoveredId = raycastAt(window.innerWidth / 2, window.innerHeight / 2)?.record.id ?? null;
    }
    crosshair.hidden = !walker.locked || textMode.isOpen || Boolean(label.openId);
    crosshair.classList.toggle("target", walker.locked && hoveredId !== null);
    exploreButton.hidden = !ready || !walker.usesPointerLock || walker.locked || textMode.isOpen || Boolean(label.openId);

    if (performance.now() < shadowRefreshUntil) {
      renderer.shadowMap.needsUpdate = true;
    }

    updateProximity();
    updateLabelAnchor();
    atmosphere.render();

    if (!renderedOnce) {
      renderedOnce = true;
      ready = true;
      loading.hidden = true;
    }
  }

  const rafLoop = (): void => {
    lastRafAt = performance.now();
    if (fallbackLoop !== null) {
      window.clearInterval(fallbackLoop);
      fallbackLoop = null;
    }
    animate();
  };
  renderer.setAnimationLoop(rafLoop);

  window.setInterval(() => {
    if (document.hidden) {
      if (fallbackLoop !== null) {
        window.clearInterval(fallbackLoop);
        fallbackLoop = null;
      }
      return;
    }
    const now = performance.now();
    if (fallbackLoop === null) {
      if (now - lastRafAt > 700) {
        fallbackLoop = window.setInterval(animate, 33);
      }
    }
  }, 300);

  const resize = (): void => {
    renderer.setPixelRatio(pixelRatio());
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    world.camera.aspect = window.innerWidth / window.innerHeight;
    world.camera.updateProjectionMatrix();
    atmosphere.resize();
  };
  window.addEventListener("resize", resize);

  const visibility = (): void => {
    const hidden = document.hidden;
    audio.handleVisibility(hidden);
    if (hidden) {
      walker.releasePointer();
      if (fallbackLoop !== null) {
        window.clearInterval(fallbackLoop);
        fallbackLoop = null;
      }
      renderer.setAnimationLoop(null);
    } else {
      lastRafAt = performance.now();
      timer.reset();
      renderer.setAnimationLoop(rafLoop);
    }
  };
  document.addEventListener("visibilitychange", visibility);

  reducedQuery.addEventListener("change", (event) => {
    reducedMotion = event.matches;
  });

  const diagnostics = {
    get ready() {
      return ready;
    },
    get kitLoaded() {
      return true;
    },
    get fallback() {
      return fallbackShown;
    },
    get position() {
      return {
        x: world.camera.position.x,
        y: world.camera.position.y,
        z: world.camera.position.z,
      };
    },
    get view() {
      return {
        yaw: world.camera.rotation.y,
        pitch: world.camera.rotation.x,
      };
    },
    get selection() {
      return openView?.record.id ?? null;
    },
    get focused() {
      return focusedId;
    },
    get hovered() {
      return hoveredId;
    },
    get fragmentCount() {
      return fragments.order.length;
    },
    get publicCount() {
      return PUBLIC_RECORDS.length;
    },
    get textModeOpen() {
      return textMode.isOpen;
    },
    get reducedMotion() {
      return reducedMotion;
    },
    get mobile() {
      return mobile;
    },
    get frames() {
      return frames;
    },
    get lastDelta() {
      return lastDelta;
    },
    get keys() {
      return walker.pressed;
    },
    get loopFallback() {
      return fallbackLoop !== null;
    },
    get pointerLocked() {
      return walker.locked;
    },
    get lastPointerTrusted() {
      return walker.lastPointerTrusted;
    },
    get lastKeyTrusted() {
      return walker.lastKeyTrusted;
    },
    get errors() {
      return [...errors];
    },
    get rendererInfo() {
      return {
        calls: atmosphere.sceneInfo.calls,
        triangles: atmosphere.sceneInfo.triangles,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
        dpr: renderer.getPixelRatio(),
        width: renderer.domElement.width,
        height: renderer.domElement.height,
      };
    },
    get records() {
      return RECORDS.map((record: RepoRecord) => ({
        id: record.id,
        name: record.name,
        private: record.private,
      }));
    },
    fragmentScreenPosition(id: string) {
      const view = fragments.views.get(id);
      if (!view) return null;
      updateCameraMatrices();
      const placement = view.placement;
      const bottom = Math.max(placement.baseY, 0);
      const anchorY = Math.min(Math.max(placement.baseY + placement.height * 0.6, bottom + 1.6), 7);
      const screen = screenOf(anchor.set(placement.x, anchorY, placement.z));
      return {
        x: screen.x,
        y: screen.y,
        visible: screen.inFront,
      };
    },
  };

  (window as unknown as { __depot: typeof diagnostics }).__depot = diagnostics;

  console.info(
    `[Le Dépôt profond] kit=glb fragments=${fragments.order.length} public=${PUBLIC_RECORDS.length}`,
  );
}
