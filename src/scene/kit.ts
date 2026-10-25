import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

export const KIT_MODULES = [
  "buttress_base",
  "buttress_shaft",
  "tie_beam",
  "pier",
  "walkway",
  "lintel",
  "step",
  "ledge",
] as const;

export type KitModule = (typeof KIT_MODULES)[number];
export type Kit = Map<KitModule, THREE.BufferGeometry>;

export async function loadKit(url = "/assets/depot-kit.glb"): Promise<Kit> {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(url);
  gltf.scene.updateMatrixWorld(true);
  const kit: Kit = new Map();
  gltf.scene.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    const name = mesh.name as KitModule;
    if (!KIT_MODULES.includes(name)) return;
    const geometry = mesh.geometry.clone();
    geometry.applyMatrix4(mesh.matrixWorld);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    kit.set(name, geometry);
  });
  if (kit.size !== KIT_MODULES.length) {
    throw new Error(`Kit GLB incomplete: ${kit.size}/${KIT_MODULES.length} modules`);
  }
  return kit;
}
