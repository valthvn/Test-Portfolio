import type { RepoRecord } from "../data/repositories.ts";
import { isClosed, RECORDS } from "../data/repositories.ts";
import { fragmentForm } from "../data/presentation.ts";

export const ARCH = Object.freeze({
  eyeHeight: 1.65,
  playerRadius: 0.45,
  walkSpeed: 3.4,
  runSpeed: 6.4,
  interactionRange: 24,
  place: Object.freeze({
    minX: -23,
    maxX: 23,
    minZ: -124,
    maxZ: 14,
    wall: 1.5,
  }),
  buttress: Object.freeze({
    rowX: 17,
    bay: 20,
    startZ: -18,
    endZ: -98,
    halfX: 4.4,
    halfZ: 4.4,
  }),
  start: Object.freeze({ x: 0, z: 0, yaw: -0.12, pitch: 0.1 }),
  entranceMass: Object.freeze({ minX: 15, maxX: 23, minZ: -15, maxZ: -5 }),
});

export interface Aabb {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export function buttressCenters(): number[] {
  const centers: number[] = [];
  for (let z = ARCH.buttress.startZ; z >= ARCH.buttress.endZ; z -= ARCH.buttress.bay) {
    centers.push(z);
  }
  return centers;
}

function buildColliders(): Aabb[] {
  const colliders: Aabb[] = [];
  const p = ARCH.place;
  colliders.push({ minX: p.minX - p.wall, maxX: p.minX, minZ: p.minZ, maxZ: p.maxZ });
  colliders.push({ minX: p.maxX, maxX: p.maxX + p.wall, minZ: p.minZ, maxZ: p.maxZ });
  colliders.push({
    minX: p.minX - p.wall,
    maxX: p.maxX + p.wall,
    minZ: p.minZ - p.wall,
    maxZ: p.minZ,
  });

  const mass = ARCH.entranceMass;
  colliders.push(mass);
  colliders.push({ minX: p.minX, maxX: p.maxX, minZ: -123.7, maxZ: -122.7 });

  for (const z of buttressCenters()) {
    for (const side of [-1, 1]) {
      const x = side * ARCH.buttress.rowX;
      colliders.push({
        minX: x - ARCH.buttress.halfX,
        maxX: x + ARCH.buttress.halfX,
        minZ: z - ARCH.buttress.halfZ,
        maxZ: z + ARCH.buttress.halfZ,
      });
    }
  }

  for (const placement of computeFragmentLayout(RECORDS)) {
    colliders.push({
      minX: placement.x - placement.pedestalWidth / 2, maxX: placement.x + placement.pedestalWidth / 2,
      minZ: placement.z - placement.pedestalDepth / 2, maxZ: placement.z + placement.pedestalDepth / 2,
    });
  }
  return colliders;
}

export const COLLIDERS: readonly Aabb[] = Object.freeze(buildColliders());

function circleHitsAabb(x: number, z: number, radius: number, box: Aabb): boolean {
  const closestX = Math.max(box.minX, Math.min(x, box.maxX));
  const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ));
  const dx = x - closestX;
  const dz = z - closestZ;
  return dx * dx + dz * dz < radius * radius;
}

export function collides(x: number, z: number, radius = ARCH.playerRadius): boolean {
  for (const box of COLLIDERS) {
    if (circleHitsAabb(x, z, radius, box)) return true;
  }
  return false;
}

export function isWalkable(x: number, z: number): boolean {
  const p = ARCH.place;
  if (x < p.minX + 0.6 || x > p.maxX - 0.6) return false;
  if (z < p.minZ + 1 || z > p.maxZ - 0.6) return false;
  if (collides(x, z)) return false;

  return true;
}

export interface MoveResult {
  readonly x: number;
  readonly z: number;
  readonly blocked: boolean;
}

export function resolveMovement(x: number, z: number, dx: number, dz: number): MoveResult {
  let nextX = x;
  let nextZ = z;
  // Collision substeps preserve walking speed at the lower frame rates of the quality-first render.
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (ARCH.playerRadius * 0.5)));
  for (let step = 0; step < steps; step += 1) {
    if (isWalkable(nextX + dx / steps, nextZ)) nextX += dx / steps;
    if (isWalkable(nextX, nextZ + dz / steps)) nextZ += dz / steps;
  }
  return { x: nextX, z: nextZ, blocked: nextX === x && nextZ === z };
}

export interface FragmentPlacement {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly baseY: number;
  readonly height: number;
  readonly pedestalWidth: number;
  readonly pedestalDepth: number;
  readonly radius: number;
  readonly yaw: number;
  readonly strata: number;
  readonly closed: boolean;
  readonly suspended: boolean;
}

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function computeFragmentLayout(records: readonly RepoRecord[]): FragmentPlacement[] {
  const count = records.length;
  const perSide = Math.ceil(count / 2);
  const bankStart = -24;
  const bankEnd = -108;
  const span = bankStart - bankEnd;
  // shortcut: the 100-record stress layout compresses spacing; extend the bays before displaying that many real projects.
  const spacing = perSide <= 1 ? 0 : Math.min(12, span / (perSide - 1));
  const staging: ReadonlyArray<readonly [number, number]> = [
    [3.6, -15], [-5.8, -34], [-3.8, -57], [8.2, -73], [-8.6, -48],
    [4.5, -96], [-5.6, -84], [8.8, -110], [-8.6, -109], [3.7, -119], [-3.7, -119.5],
  ];

  const showcase = ["Mint", "trouve-ton-theatre-nantes", "SkyHands"];
  const ordered = [...records].sort((a, b) => {
    const rank = (record: RepoRecord): number => record.id === "valthvn" ? records.length :
      showcase.includes(record.id) ? showcase.indexOf(record.id) : showcase.length;
    return rank(a) - rank(b);
  });
  return ordered.map((record, index) => {
    const side = index % 2 === 0 ? 1 : -1;
    const slot = Math.floor(index / 2);
    const featured = record.id === "Mint";
    const z = featured ? -18 : bankStart - slot * spacing - (side > 0 ? 3 : 0);
    const suspended = true;
    const hash = hashString(record.id);
    const form = fragmentForm(record);
    const x = side * (4.8 + (hash % 3) * 0.15);
    const height = featured ? 7.8 : form === "profile" ? 2.6 : form === "strata" ? 4.9 :
      form === "frame" ? 6.3 : 4.6 + (hash % 4) * 0.45;
    const radius = 0.34 + (hash % 5) * 0.05;
    const yaw = featured ? -0.32 : ((hash % 7) - 3) * 0.12;
    const staged = count <= 12 ? staging[index] : undefined;

    return {
      id: record.id,
      x: form === "profile" ? -10 : staged?.[0] ?? x,
      z: form === "profile" ? 5 : staged?.[1] ?? z,
      baseY: form === "profile" ? 0.75 : featured ? 1.35 : 1.05,
      height,
      pedestalWidth: featured ? 4.4 : 3.3,
      pedestalDepth: featured ? 3.4 : 2.7,
      radius,
      yaw,
      strata: 2 + (hash % 5),
      closed: isClosed(record),
      suspended: form !== "profile" && suspended,
    };
  });
}

export function reachableCells(step = 0.5): Array<{ x: number; z: number }> {
  const p = ARCH.place;
  const cols = Math.round((p.maxX - p.minX) / step);
  const rows = Math.round((p.maxZ - p.minZ) / step);
  const startX = Math.round((ARCH.start.x - p.minX) / step);
  const startZ = Math.round((ARCH.start.z - p.minZ) / step);
  const key = (ix: number, iz: number): string => `${ix},${iz}`;
  const seen = new Set<string>();
  const queue: Array<[number, number]> = [[startX, startZ]];
  seen.add(key(startX, startZ));
  const cells: Array<{ x: number; z: number }> = [];

  while (queue.length > 0) {
    const next = queue.pop();
    if (!next) break;
    const [ix, iz] = next;
    const x = p.minX + ix * step;
    const z = p.minZ + iz * step;
    if (!isWalkable(x, z)) continue;
    cells.push({ x, z });
    const neighbours: Array<[number, number]> = [
      [ix + 1, iz],
      [ix - 1, iz],
      [ix, iz + 1],
      [ix, iz - 1],
    ];
    for (const [nx, nz] of neighbours) {
      if (nx < 0 || nz < 0 || nx > cols || nz > rows) continue;
      const k = key(nx, nz);
      if (seen.has(k)) continue;
      seen.add(k);
      queue.push([nx, nz]);
    }
  }

  return cells;
}

