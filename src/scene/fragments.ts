import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { RepoRecord } from "../data/repositories.ts";
import { fragmentForm } from "../data/presentation.ts";
import { computeFragmentLayout, type FragmentPlacement } from "../layout/depot.ts";
import type { Palette } from "./materials.ts";

export interface BladeView {
  readonly mesh: THREE.Mesh;
  readonly index: number;
  readonly baseAngle: number;
  readonly baseRadial: number;
  readonly baseY: number;
  readonly height: number;
}

export interface FragmentView {
  readonly record: RepoRecord;
  readonly placement: FragmentPlacement;
  readonly group: THREE.Group;
  readonly core: THREE.Mesh;
  readonly blades: BladeView[];
  readonly anchorHeight: number;
  open: boolean;
  target: number;
  amount: number;
}

export interface FragmentSystem {
  readonly root: THREE.Group;
  readonly views: Map<string, FragmentView>;
  readonly order: FragmentView[];
  readonly clickables: THREE.Mesh[];
}

function blockGeometry(height: number, width: number, depth: number, cutout = false): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(width / 2, 0);
  shape.lineTo(width / 2, height * 0.32);
  shape.lineTo(width * 0.28, height * 0.36);
  shape.lineTo(width * 0.28, height * 0.43);
  shape.lineTo(width * 0.32, height * 0.43);
  shape.lineTo(width * 0.32, height);
  shape.lineTo(-width / 2, height * 0.9);
  shape.closePath();
  if (cutout) {
    const slot = new THREE.Path();
    slot.moveTo(-width * 0.12, height * 0.27);
    slot.lineTo(-width * 0.12, height * 0.59);
    slot.lineTo(width * 0.1, height * 0.59);
    slot.lineTo(width * 0.1, height * 0.27);
    slot.closePath();
    shape.holes.push(slot);
  }
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025,
    bevelSegments: 2, steps: 1,
  });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

export function buildFragments(records: readonly RepoRecord[], palette: Palette): FragmentSystem {
  const root = new THREE.Group();
  root.name = "fragments";
  const views = new Map<string, FragmentView>();
  const order: FragmentView[] = [];
  const clickables: THREE.Mesh[] = [];
  const placements = computeFragmentLayout(records);
  const pedestalGeometry = new RoundedBoxGeometry(3.3, 0.28, 2.7, 2, 0.025);
  const glowGeometry = new THREE.PlaneGeometry(1, 1);
  const glowMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vGlowUv; void main() { vGlowUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vGlowUv; void main() {
      float falloff = pow(max(0.0, 1.0 - length((vGlowUv - 0.5) * 2.0)), 2.0);
      gl_FragColor = vec4(vec3(0.7), falloff * 0.23);
    }`,
  });

  for (const placement of placements) {
    const record = records.find((candidate) => candidate.id === placement.id);
    if (!record) continue;
    const form = fragmentForm(record);
    const featured = record.id === "Mint";
    const width = featured ? 3.6 : form === "strata" ? 2.5 : form === "frame" ? 2.4 : 1.9;
    const height = placement.height;
    const depth = featured ? 1.65 : form === "strata" ? 1.3 : 0.9;
    const group = new THREE.Group();
    group.position.set(placement.x, placement.baseY, placement.z);
    group.rotation.y = placement.yaw;
    group.name = `fragment:${record.id}`;

    const core = new THREE.Mesh(blockGeometry(height, width * 0.68, depth, form === "frame" || featured), palette.fragmentCore);
    core.position.x = -width * 0.13;
    const blades: BladeView[] = [];
    const count = form === "profile" ? 1 : form === "strata" ? 3 : 2;
    for (let index = 0; index < count; index += 1) {
      const bladeHeight = height * (index === 0 ? 0.74 : index === 1 ? 0.46 : 0.28);
      const bladeWidth = width * (index === 0 ? 0.42 : 0.34);
      const mesh = new THREE.Mesh(blockGeometry(bladeHeight, bladeWidth, depth * 0.46), palette.fragmentBlade);
      const baseY = index === 0 ? 0.12 : height * (form === "frame" ? 0.46 : index === 1 ? 0.18 : 0.5);
      const baseRadial = depth * 0.57 + index * 0.13;
      const baseAngle = (index - 0.5) * 0.12 + (record.fork && index === count - 1 ? 0.12 : 0);
      mesh.position.set(width * (index === 0 ? 0.3 : -0.34), baseY, baseRadial);
      mesh.rotation.y = baseAngle;
      mesh.userData.closedX = mesh.position.x;
      blades.push({ mesh, index, baseAngle, baseRadial, baseY, height: bladeHeight });
      group.add(mesh);
      if (index === 0) {
        const spine = new THREE.Mesh(new THREE.BoxGeometry(0.012, bladeHeight * 0.96, 0.012), palette.edge);
        spine.position.set(-bladeWidth / 2 - 0.025, bladeHeight * 0.48, depth * 0.23 + 0.03);
        mesh.add(spine);
      }
    }
    for (const mesh of [core, ...blades.map((blade) => blade.mesh)]) {
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.userData.recordId = record.id;
      clickables.push(mesh);
    }
    group.add(core);

    root.add(group);

    const pedestal = new THREE.Mesh(pedestalGeometry, palette.fragmentCore);
    pedestal.name = `pedestal:${record.id}`;
    pedestal.position.set(placement.x, 0.14, placement.z);
    pedestal.scale.set(placement.pedestalWidth / 3.3, 1.15, placement.pedestalDepth / 2.7);
    pedestal.castShadow = pedestal.receiveShadow = true;
    root.add(pedestal);
    const seam = new THREE.Mesh(new THREE.BoxGeometry(placement.pedestalWidth - 0.12, 0.012, 0.012), palette.edge);
    seam.position.set(placement.x, 0.02, placement.z + placement.pedestalDepth / 2 + 0.005);
    root.add(seam);
    const glow = new THREE.Mesh(glowGeometry, glowMaterial);
    glow.name = `levitation:${record.id}`;
    glow.rotation.x = -Math.PI / 2;
    glow.position.set(placement.x, 0.31, placement.z);
    glow.scale.set(placement.pedestalWidth * 1.5, placement.pedestalDepth * 1.5, 1);
    root.add(glow);
    if (featured) {
      const light = new THREE.PointLight(0xffffff, 25, 16, 2);
      light.position.set(placement.x - 3.5, 5.7, placement.z + 4.0);
      root.add(light);
      const suspensionLight = new THREE.PointLight(0xffffff, 2.5, 5, 2);
      suspensionLight.position.set(placement.x, 0.7, placement.z);
      root.add(suspensionLight);
    }
    const view: FragmentView = {
      record, placement, group, core, blades, anchorHeight: height * 0.55,
      open: false, target: 0, amount: 0,
    };
    views.set(record.id, view);
    order.push(view);
  }
  return { root, views, order, clickables };
}

export function setFragmentOpen(view: FragmentView, open: boolean): void {
  view.open = open;
  view.target = open ? 1 : 0;
}

export function updateFragments(system: FragmentSystem, delta: number, elapsed: number, reducedMotion: boolean): void {
  for (const view of system.order) {
    view.amount = reducedMotion ? view.target : THREE.MathUtils.damp(view.amount, view.target, 10, delta);
    const drift = reducedMotion || view.record.archived || view.open ? 0 : Math.sin(elapsed * 0.28 + view.placement.z) * 0.035;
    view.group.position.y = view.placement.baseY + drift;
    for (const blade of view.blades) {
      const direction = blade.index % 2 === 0 ? 1 : -1;
      const separation = view.amount * (view.record.archived ? 0.35 : 1);
      blade.mesh.position.set(
        (blade.mesh.userData.closedX as number) + separation * direction * 0.48,
        blade.baseY + separation * blade.index * 0.08,
        blade.baseRadial + separation * 0.38,
      );
      blade.mesh.rotation.y = blade.baseAngle + separation * direction * 0.09;
    }
  }
}

export function fragmentAnchor(view: FragmentView, target: THREE.Vector3): THREE.Vector3 {
  return target.set(view.group.position.x, view.group.position.y + view.anchorHeight, view.group.position.z);
}

