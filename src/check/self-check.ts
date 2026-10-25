import {
  PUBLIC_RECORDS,
  RECORDS,
  familyOf,
  strataCount,
} from "../data/repositories.ts";
import { makeSyntheticRecords } from "../data/synthetic.ts";
import { fragmentForm } from "../data/presentation.ts";
import * as THREE from "three";
import { buildFragments, setFragmentOpen, updateFragments } from "../scene/fragments.ts";
import type { Palette } from "../scene/materials.ts";
import { buildArchitecture, floorGeometry } from "../scene/world.ts";
import { readFile } from "node:fs/promises";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Walker } from "../controls/walker.ts";
import {
  ARCH,
  computeFragmentLayout,
  reachableCells,
  resolveMovement,
} from "../layout/depot.ts";

let failures = 0;
let passes = 0;

function check(condition: boolean, message: string): void {
  if (condition) {
    passes += 1;
    console.log(`PASS ${message}`);
  } else {
    failures += 1;
    console.error(`FAIL ${message}`);
  }
}

function walk(
  startX: number,
  startZ: number,
  deltaX: number,
  deltaZ: number,
  steps: number,
): { x: number; z: number } {
  let x = startX;
  let z = startZ;
  for (let step = 0; step < steps; step += 1) {
    const result = resolveMovement(x, z, deltaX / steps, deltaZ / steps);
    x = result.x;
    z = result.z;
  }
  return { x, z };
}

function minReachableDistance(
  cells: Array<{ x: number; z: number }>,
  x: number,
  z: number,
): number {
  let best = Number.POSITIVE_INFINITY;
  for (const cell of cells) {
    const distance = Math.hypot(cell.x - x, cell.z - z);
    if (distance < best) best = distance;
  }
  return best;
}

console.log("Le Dépôt profond — self-check\n");

check(RECORDS.length === 12, "12 selected records (11 public + 1 approved private)");
check(PUBLIC_RECORDS.length === 11, "11 public records");
check(new Set(RECORDS.map((record) => record.id)).size === 12, "record ids are unique");
check(["Codexity", "app-bloxbot-ai", "rovibe", "animated-terminal-profile"].every((id) => !RECORDS.some((r) => r.id === id)), "the four removed projects are absent from the scene and index data");

const privateRecords = RECORDS.filter((record) => record.private);
check(privateRecords.length === 1, "exactly one private record");
const approved = privateRecords[0];
check(approved?.name === "valent1", "private record name is valent1");
check(approved?.description === "Streaming", "private record description is Streaming");
check(approved?.url === null, "private record has no repository URL");
check(approved?.homepage === null, "private record has no homepage");

check(
  RECORDS.filter((record) => !record.private).every(
    (record) => typeof record.url === "string" && record.url.startsWith("https://github.com/valthvn/"),
  ),
  "public records link only to https://github.com/valthvn/*",
);
check(
  RECORDS.filter((record) => record.description === null).length === 4,
  "four absent descriptions remain absent",
);
check(RECORDS.filter((record) => record.fork).length === 1, "the remaining fork is recorded");
check(RECORDS.filter((record) => record.archived).length === 2, "two archived repositories are recorded");
check(
  RECORDS.filter((record) => !record.private && record.language === null).length === 0,
  "the remaining public records all have a primary language",
);
check(
  RECORDS.every((record) => {
    const first = strataCount(record);
    const second = strataCount(record);
    return first === second && first >= 2 && first <= 6;
  }),
  "strata counts are deterministic and between 2 and 6",
);
check(
  RECORDS.filter((record) => !record.private && record.language === null).every(
    (record) => familyOf(record) === "unknown",
  ),
  "unknown language stays neutral",
);

console.log("");

const placements = computeFragmentLayout(RECORDS);
const placementsAgain = computeFragmentLayout(RECORDS);
check(placements.length === 12, "layout places all 12 selected fragments");
check(
  JSON.stringify(placements) === JSON.stringify(placementsAgain),
  "layout is deterministic",
);
const placementHeights = placements.map((placement) => placement.height);
check(
  Math.max(...placementHeights) - Math.min(...placementHeights) >= 4,
  "fragment heights vary without encoding quality",
);
check(
  placements.filter((placement) => placement.suspended).length === placements.length - 1,
  "projects float above pedestals; the profile stays by the entrance",
);
check(
  placements.filter((placement) => placement.suspended).every(
    (placement) =>
      placement.suspended &&
      Math.abs(placement.x) >= 3.5 &&
      Math.abs(placement.x) <= 9 &&
      placement.baseY > 0.3 &&
      placement.baseY + placement.height >= 5,
  ),
  "monoliths float above their bases, away from the columns",
);
check(
  placements.every((placement) => placement.suspended && placement.height >= 4.5 || !placement.suspended),
  "floating fragments rise above the gallery floor",
);
check(
  placements.every(
    (placement) =>
      placement.x > ARCH.place.minX &&
      placement.x < ARCH.place.maxX &&
      placement.z > ARCH.place.minZ &&
      placement.z < ARCH.place.maxZ &&
      placement.height > 0,
  ),
  "every fragment lies inside the place bounds",
);

const cells = reachableCells(0.5);
check(cells.length > 4000, `reachable route covers ${cells.length} grid cells inside the place`);
check(
  cells.some((cell) => Math.abs(cell.x) < 1 && Math.abs(cell.z - ARCH.start.z) < 1),
  "the start position is on the route",
);
check(
  cells.some((cell) => cell.x > 8 && cell.z < -45) &&
    cells.some((cell) => cell.x < -8 && cell.z < -45),
  "both banks are reachable",
);
check(
  cells.some((cell) => Math.abs(cell.x) < 2 && cell.z < -112),
  "the far end of the hall remains reachable",
);
check(
  cells.some((cell) => Math.abs(cell.x) < 1 && Math.abs(cell.z + 40) < 2),
  "the centre of the hall is reachable",
);

let maxReach = 0;
let layoutOk = true;
for (const placement of placements) {
  const distance = minReachableDistance(cells, placement.x, placement.z);
  maxReach = Math.max(maxReach, distance);
  if (distance > ARCH.interactionRange) layoutOk = false;
}
check(layoutOk, "every real fragment is selectable from the reachable route");
check(maxReach <= ARCH.interactionRange, `max route distance ${maxReach.toFixed(2)} m <= ${ARCH.interactionRange} m`);

console.log("");

const wall = walk(0, -2, -30, 0, 150);
check(wall.x > -22.6, `outer wall blocks movement (x=${wall.x.toFixed(2)})`);
const chasmEdge = walk(8, -30, -3, 0, 60);
check(chasmEdge.x < 5.1, "the former chasm edge is freely walkable");
const bridge = walk(-10, -30, 20, 0, 200);
check(bridge.x > 9, `the open floor connects both sides between pedestals (x=${bridge.x.toFixed(2)})`);
const farCross = walk(-10, -115, 20, 0, 200);
check(farCross.x > 9, `the far end also connects both banks (x=${farCross.x.toFixed(2)})`);
const mass = walk(13, -10, 8, 0, 80);
check(mass.x < 15.7, `near black mass blocks movement (x=${mass.x.toFixed(2)})`);
const end = walk(0, -120, 0, -6, 60);
check(end.z > -122.9, `far boundary blocks leaving the place (z=${end.z.toFixed(2)})`);
check(walk(0, -2, 0, -108, 500).z < -109, "the central aisle is walkable for its entire length");
check(resolveMovement(10, -18, 15, 0).x < 12.6, "a long frame cannot cross a column base");

console.log("");

const synthetic = makeSyntheticRecords(100);
check(synthetic.length === 100, "100 synthetic records generated");
check(
  synthetic.every((record) => record.id.startsWith("synthetic-")),
  "synthetic records are explicitly marked",
);
const realIds = new Set(RECORDS.map((record) => record.id));
check(
  synthetic.every((record) => !realIds.has(record.id)),
  "synthetic records are absent from the real dataset",
);
check(RECORDS.length !== 100, "the app never renders the 100 synthetic records as projects");

const capacity = computeFragmentLayout(synthetic);
check(capacity.length === 100, "the real layout function grows to 100 records");
check(
  capacity.every(
    (placement) =>
      placement.x > ARCH.place.minX &&
      placement.x < ARCH.place.maxX &&
      placement.z > ARCH.place.minZ &&
      placement.z < ARCH.place.maxZ,
  ),
  "capacity layout stays inside the place bounds",
);
check(
  Math.min(...capacity.map((p) => p.z)) < -100,
  "capacity layout uses the depth of the gallery",
);

let minSeparation = Number.POSITIVE_INFINITY;
for (let i = 0; i < capacity.length; i += 1) {
  for (let j = i + 1; j < capacity.length; j += 1) {
    minSeparation = Math.min(
      minSeparation,
      Math.hypot(capacity[i].x - capacity[j].x, capacity[i].z - capacity[j].z),
    );
  }
}
check(minSeparation >= 1, `capacity records keep ${minSeparation.toFixed(2)} m separation`);

let capacityReach = 0;
let capacityReachable = true;
for (const placement of capacity) {
  const distance = minReachableDistance(cells, placement.x, placement.z);
  capacityReach = Math.max(capacityReach, distance);
  if (distance > ARCH.interactionRange) capacityReachable = false;
}
check(capacityReachable, "all 100 synthetic fragments are reachable from the start route");
check(
  capacityReach <= ARCH.interactionRange,
  `capacity max route distance ${capacityReach.toFixed(2)} m <= ${ARCH.interactionRange} m`,
);

console.log("");
check(placements.filter((p) => p.suspended).every((p) => p.z <= -15), "the arrival stays clear ahead of the featured monolith");
check(placements.find((p) => p.id === "valthvn")?.z === 5, "the profile is behind the arrival, outside the showcase");
check(placements[0].id === "Mint", "the first discovery is a documented tool, not the README");
check(new Set(RECORDS.map(fragmentForm)).size === 5, "documented uses have three forms plus neutral and profile");
check(RECORDS.filter((r) => r.description === null).every((r) => fragmentForm(r) === "neutral"), "missing descriptions never acquire an invented use");
const material = new THREE.MeshStandardMaterial();
const fragments = buildFragments(RECORDS, { fragmentCore: material, fragmentBlade: material, deepStone: material, edge: new THREE.MeshBasicMaterial() } as Palette);
updateFragments(fragments, 0, 0, true);
fragments.root.updateMatrixWorld(true);
const bounds = new THREE.Box3();
check(fragments.order.filter((v) => v.placement.suspended).every((v) => {
  bounds.setFromObject(v.group);
  return bounds.max.x < -1 || bounds.min.x > 1;
}), "actual closed meshes leave the central sightline clear");
const mint = fragments.views.get("Mint")!;
check(new Set(placements.filter((p) => p.suspended).map((p) => Math.abs(p.x))).size >= 6, "the exhibition has varied lateral offsets instead of two repeated rows");
check(placements.filter((p) => p.suspended && p.id !== "Mint").every((p) => p.z < mint.placement.z - 15), "the foreground hero is separated from the next project by negative space");
check(fragments.order.every((view) => {
  const pedestal = fragments.root.getObjectByName(`pedestal:${view.record.id}`)!;
  const top = new THREE.Box3().setFromObject(pedestal).max.y;
  return new THREE.Box3().setFromObject(view.group).min.y - top > 0.4;
}), "every sculpture has a visible levitation gap above its actual pedestal");
const carvedCore = new THREE.Mesh(mint.core.geometry, material);
carvedCore.updateMatrixWorld(true);
check(new THREE.Raycaster(new THREE.Vector3(0, mint.placement.height * 0.43, 4), new THREE.Vector3(0, 0, -1)).intersectObject(carvedCore).length === 0 &&
  new THREE.Raycaster(new THREE.Vector3(0, mint.placement.height * 0.1, 4), new THREE.Vector3(0, 0, -1)).intersectObject(carvedCore).length > 0,
  "the hero has a real opening through the mineral volume, with solid stone below");
check(mint.placement.height === Math.max(...placementHeights), "the featured repository has the strongest silhouette");
check(fragments.root.children.filter((object) => object.name.startsWith("pedestal:")).length === RECORDS.length, "every repository has its own pedestal");
check(fragments.order.every((view) => fragments.clickables.some((mesh) => mesh.userData.recordId === view.record.id)), "all repositories retain selectable geometry");
check(!fragments.root.children.some((object) => object.name.startsWith("shelf:")), "no cantilever supports remain around the pedestals");
bounds.setFromObject(mint.group);
const closedSize = bounds.getSize(new THREE.Vector3());
setFragmentOpen(mint, true);
updateFragments(fragments, 0, 0, true);
fragments.root.updateMatrixWorld(true);
const openSize = bounds.setFromObject(mint.group).getSize(new THREE.Vector3());
check(openSize.distanceTo(closedSize) > 0.2, "opening changes the actual geometry bounds, including under reduced motion");
const openingPosition = mint.group.position.clone();
updateFragments(fragments, 0.05, 10, true);
check(mint.group.position.equals(openingPosition), "reduced motion removes ambient fragment drift");
fragments.root.traverse((object) => { if (object instanceof THREE.Mesh) object.geometry.dispose(); });
material.dispose();
const kitBytes = await readFile(new URL("../../public/assets/depot-kit.glb", import.meta.url));
const kitData = await new GLTFLoader().parseAsync(kitBytes.buffer.slice(kitBytes.byteOffset, kitBytes.byteOffset + kitBytes.byteLength), "");
kitData.scene.updateMatrixWorld(true);
const shaft = kitData.scene.getObjectByName("buttress_shaft") as THREE.Mesh;
const base = kitData.scene.getObjectByName("buttress_base") as THREE.Mesh;
check(Boolean(shaft && base), "the exported Blender kit contains its named structural modules");
const shaftSize = new THREE.Box3().setFromObject(shaft).getSize(new THREE.Vector3());
const baseSize = new THREE.Box3().setFromObject(base).getSize(new THREE.Vector3());
check(shaftSize.y > 49 && shaftSize.y < 50, "the shaft is modelled at full scale, not stretched from a small box");
check(baseSize.x <= ARCH.buttress.halfX * 2 && baseSize.z <= ARCH.buttress.halfZ * 2, "the actual base geometry fits the collision footprint");
check(shaft.geometry.getAttribute("position").count > 10000, "the exported shaft includes modelled flutes, courses and bevels");
kitData.scene.traverse((object) => { if (object instanceof THREE.Mesh) object.geometry.dispose(); });
const supportMaterial = new THREE.MeshStandardMaterial();
const architecture = buildArchitecture(new Map(), {
  stone: supportMaterial, columnStone: supportMaterial, darkStone: supportMaterial,
  deepStone: supportMaterial, rib: supportMaterial, edge: new THREE.MeshBasicMaterial(),
} as Palette);
architecture.updateMatrixWorld(true);
check(!architecture.getObjectByName("chasm-walls") && !architecture.getObjectByName("bridge-structure"), "the trench walls and ground bridge have been removed");
const floor = new THREE.Mesh(floorGeometry(), supportMaterial);
floor.rotation.x = -Math.PI / 2;
floor.updateMatrixWorld(true);
check([-10, -25, -40, -80, -110].every((z) =>
  [-8, 0, 8].every((x) => new THREE.Raycaster(new THREE.Vector3(x, 2, z), new THREE.Vector3(0, -1, 0)).intersectObject(floor).some((hit) => Math.abs(hit.point.y) < 0.001))), "the actual floor geometry continuously covers the former trench and its edges");
const pedestal = placements.find((p) => p.id === "Mint")!;
check(walk(pedestal.x + 4, pedestal.z, -4, 0, 100).x > pedestal.x + 2, "pedestals block walking through their volumes");
floor.geometry.dispose();architecture.traverse((object) => { if (object instanceof THREE.Mesh) object.geometry.dispose(); });
supportMaterial.dispose();

Object.assign(globalThis, { window: new EventTarget(), document: new EventTarget() });
const walkCamera = new THREE.PerspectiveCamera();
const walking = new Walker(walkCamera, new EventTarget() as unknown as HTMLElement, false);
const heights: number[] = [];
walking.setJoystick(0, 1);
for (let i = 0; i < 90; i++) { walking.update(1 / 60); heights.push(walkCamera.position.y); }
check(Math.max(...heights) - Math.min(...heights) > 0.04, "walking produces a visible vertical head movement");
walking.setJoystick(0, 0);
for (let i = 0; i < 90; i++) walking.update(1 / 60);
check(Math.abs(walkCamera.position.y - ARCH.eyeHeight) < 0.00001 && Math.abs(walkCamera.rotation.z) < 0.00001, "the camera settles at rest without residual tilt");
walking.setJoystick(0, 1);
const beforeReduced = walkCamera.position.z;
for (let i = 0; i < 30; i++) walking.update(1 / 60, true);
check(walkCamera.position.z < beforeReduced && walkCamera.position.y === ARCH.eyeHeight && walkCamera.rotation.z === 0, "reduced motion preserves walking with a stable camera");
walking.setJoystick(0, 1);
const beforePause = walkCamera.position.clone();
walking.update(0.1, false, true);
check(walkCamera.position.equals(beforePause), "reading project information pauses locomotion");
walkCamera.position.set(22.4, ARCH.eyeHeight, -122.24);
walking.setJoystick(0, 1);
for (let i = 0; i < 30; i++) walking.update(1 / 60);
check(walkCamera.position.y === ARCH.eyeHeight, "holding movement against a blocked corner produces no walking animation");
walking.dispose();
const unsupported = new Walker(new THREE.PerspectiveCamera(), new EventTarget() as unknown as HTMLElement);
check(!unsupported.usesPointerLock, "browsers without pointer lock retain the drag controls");
unsupported.dispose();
const deniedSurface = Object.assign(new EventTarget(), {
  focus() {},
  async requestPointerLock() { throw new Error("Browser denied pointer lock"); },
}) as unknown as HTMLElement;
const denied = new Walker(new THREE.PerspectiveCamera(), deniedSurface);
let lockErrors = 0;
denied.onLockError = () => { lockErrors++; };
await denied.lock();
await denied.lock();
check(lockErrors === 2 && !denied.locked, "a rejected pointer lock is handled and can be retried without reloading");
denied.dispose();
console.log(`${passes} passed, ${failures} failed`);
if (failures > 0) process.exit(1);
console.log("ALL CHECKS PASSED");




