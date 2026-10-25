import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { ARCH, buttressCenters } from "../layout/depot.ts";
import { createPalette, type Palette } from "./materials.ts";
import type { Kit } from "./kit.ts";

interface Placement {
  x: number;
  y: number;
  z: number;
  rx?: number;
  ry?: number;
  rz?: number;
  sx?: number;
  sy?: number;
  sz?: number;
}

const dummy = new THREE.Object3D();

function instanced(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  placements: Placement[],
  castShadow = true,
  receiveShadow = true,
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, placements.length);
  placements.forEach((placement, index) => {
    dummy.position.set(placement.x, placement.y, placement.z);
    dummy.rotation.set(placement.rx ?? 0, placement.ry ?? 0, placement.rz ?? 0);
    dummy.scale.set(placement.sx ?? 1, placement.sy ?? 1, placement.sz ?? 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  mesh.computeBoundingSphere();
  return mesh;
}

function floorShape(): THREE.Shape {
  const p = ARCH.place;
  const shape = new THREE.Shape();
  shape.moveTo(p.minX, -p.maxZ);
  shape.lineTo(p.maxX, -p.maxZ);
  shape.lineTo(p.maxX, -p.minZ);
  shape.lineTo(p.minX, -p.minZ);
  shape.closePath();
  return shape;
}

export function floorGeometry(): THREE.ShapeGeometry {
  return new THREE.ShapeGeometry(floorShape());
}

function addBoxes(
  group: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  placements: Placement[],
  castShadow = true,
  receiveShadow = true,
): void {
  if (placements.length === 0) return;
  group.add(instanced(geometry, material, placements, castShadow, receiveShadow));
}

function skyDome(): THREE.Mesh {
  const geometry = new THREE.SphereGeometry(350, 32, 16);
  const position = geometry.getAttribute("position");
  const colors = new Float32Array(position.count * 3);
  const horizon = new THREE.Color(0xaaaaaa);
  const zenith = new THREE.Color(0x393939);
  const color = new THREE.Color();
  for (let i = 0; i < position.count; i += 1) {
    const t = THREE.MathUtils.clamp(position.getY(i) / 150, 0, 1);
    const eased = t * t * (3 - 2 * t);
    color.copy(horizon).lerp(zenith, eased);
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return mesh;
}

export function buildArchitecture(kit: Kit, palette: Palette): THREE.Group {
  const group = new THREE.Group();
  group.name = "architecture";
  const centers = buttressCenters();

  const bases: Placement[] = [];
  const shafts: Placement[] = [];
  const ties: Placement[] = [];
  const crossBeams: Placement[] = [];

  const galleries: Placement[] = [];

  const wallPanels: Placement[] = [];

  for (const z of centers) {
    for (const side of [-1, 1]) {
      bases.push({ x: side * ARCH.buttress.rowX, y: 0, z });
      shafts.push({
        x: side * ARCH.buttress.rowX,
        y: 2.7,
        z,
        ry: side > 0 ? -Math.PI / 2 : Math.PI / 2,
      });
    }
  }

  for (let i = 0; i < centers.length - 1; i += 1) {
    const z = (centers[i] + centers[i + 1]) / 2;
    for (const side of [-1, 1]) {
      ties.push({
        x: side * ARCH.buttress.rowX,
        y: 32,
        z,
        ry: Math.PI / 2,
      });
      galleries.push({ x: side * 13.4, y: 19.5, z, ry: Math.PI / 2 });
    }
  }

  for (const z of centers.filter((_, i) => i % 2 === 1)) {
    crossBeams.push({ x: 0, y: 37, z });
  }

  const base = kit.get("buttress_base");
  const shaft = kit.get("buttress_shaft");
  const tie = kit.get("tie_beam");
  const lintel = kit.get("lintel");

  const walkway = kit.get("walkway");

  if (base) group.add(instanced(base, palette.columnStone, bases));
  if (shaft) group.add(instanced(shaft, palette.columnStone, shafts));
  if (tie) group.add(instanced(tie, palette.columnStone, ties));
  if (lintel) group.add(instanced(lintel, palette.columnStone, crossBeams));

  if (walkway) group.add(instanced(walkway, palette.columnStone, galleries));
  for (const side of [-1, 1]) {
    for (let y = 3; y < 56; y += 6) {
      for (let z = 8; z > -122; z -= 8) {
        if (side < 0 && z < -18 && z > -82 && y > 18 && y < 50) continue;
        wallPanels.push({ x: side * 22.96, y, z });
      }
    }
  }
  addBoxes(group, new RoundedBoxGeometry(0.18, 5.94, 7.94, 2, 0.018), palette.stone, wallPanels);
  addBoxes(group, new THREE.BoxGeometry(0.025, 0.9, 0.025), palette.edge,
    centers.flatMap((z) => [-1, 1].map((side) => ({ x: side * 12.72, y: 0.7, z: z + 3.7 }))), false, false);

  const stoneBoxes: Placement[] = [
    { x: -20, y: 48.5, z: -50, sx: 6, sy: 1.4, sz: 60, rz: -0.16 },
  ];
  addBoxes(group, new THREE.BoxGeometry(1, 1, 1), palette.stone, stoneBoxes);

  const darkBoxes: Placement[] = [
    { x: 19, y: 28, z: -10, sx: 8, sy: 56, sz: 10 },
    { x: -23.7, y: 34, z: -50, sx: 1.5, sy: 26, sz: 80, rx: 0.32 },
    { x: -23.75, y: 28, z: -3, sx: 1.5, sy: 56, sz: 34 },
    { x: -23.75, y: 28, z: -102, sx: 1.5, sy: 56, sz: 44 },
    { x: -23.75, y: 9, z: -50, sx: 1.5, sy: 18, sz: 60 },
    { x: -23.75, y: 53, z: -50, sx: 1.5, sy: 6, sz: 60 },
    { x: 23.75, y: 28, z: -55, sx: 1.5, sy: 56, sz: 138 },

    { x: 0, y: 0.6, z: -123.2, sx: 46, sy: 1.2, sz: 1 },
  ];
  addBoxes(group, new THREE.BoxGeometry(1, 1, 1), palette.darkStone, darkBoxes);

  const deepBoxes: Placement[] = [
    { x: 22.6, y: 27, z: -10, sx: 0.8, sy: 46, sz: 3 },
    { x: 22.6, y: 27, z: -35, sx: 0.8, sy: 46, sz: 3 },
    { x: 22.6, y: 27, z: -60, sx: 0.8, sy: 46, sz: 3 },
    { x: 22.6, y: 27, z: -85, sx: 0.8, sy: 46, sz: 3 },
    { x: 22.6, y: 27, z: -110, sx: 0.8, sy: 46, sz: 3 },
  ];
  addBoxes(group, new THREE.BoxGeometry(1, 1, 1), palette.deepStone, deepBoxes);

  const distantShaft = kit.get("buttress_shaft");
  if (distantShaft) {
    const distant: Placement[] = [];
    const rows = [
      [-30, -104, 4.2, 5.2],
      [32, -128, 5, 6.1],
      [-42, -150, 6, 6.8],
      [40, -172, 5.6, 7.2],
      [-26, -196, 5.2, 7.8],
      [28, -222, 6.2, 8.4],
    ];
    rows.forEach(([x, z, scaleXZ, scaleY], index) => {
      distant.push({
        x,
        y: 0,
        z,
        ry: index * 0.6,
        sx: scaleXZ / 3.2,
        sy: scaleY / 5.6,
        sz: scaleXZ / 3.2,
      });
    });
    group.add(instanced(distantShaft, palette.columnStone, distant, false, false));
    group.add(instanced(distantShaft, palette.columnStone, [
      { x: -8.5, y: 0, z: -168, sx: 0.85, sy: 1.55, sz: 0.85 },
      { x: 8.5, y: 0, z: -168, sx: 0.85, sy: 1.55, sz: 0.85 },
    ], false, false));
  }

  const light = new THREE.Mesh(new THREE.PlaneGeometry(38, 98), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `varying vec2 vLightUv; void main() { vLightUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vLightUv; void main() {
      float sides = 1.0 - smoothstep(0.24, 0.5, abs(vLightUv.x - 0.5));
      float height = smoothstep(0.0, 0.34, vLightUv.y) * (1.0 - smoothstep(0.88, 1.0, vLightUv.y));
      gl_FragColor = vec4(vec3(0.92), sides * height);
    }`,
  }));
  light.position.set(0, 48, -215);
  group.add(light);
  const airLight = new THREE.Mesh(new THREE.PlaneGeometry(38, 90), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vAirUv; void main() { vAirUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vAirUv; void main() {
      vec2 p = vAirUv - 0.5;
      float glow = exp(-dot(p * vec2(5.5, 2.8), p * vec2(5.5, 2.8)));
      float edge = (1.0 - smoothstep(0.25, 0.5, abs(p.x))) * (1.0 - smoothstep(0.25, 0.5, abs(p.y)));
      gl_FragColor = vec4(vec3(0.38), glow * edge * 0.32);
    }`,
  }));
  airLight.position.set(0, 33, -173);
  group.add(airLight);

  return group;
}

export interface World {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly palette: Palette;
  readonly sun: THREE.DirectionalLight;
  refreshShadow(): void;
}

export async function buildWorld(
  renderer: THREE.WebGLRenderer,
  kit: Kit,
): Promise<World> {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x555555);
  scene.fog = new THREE.FogExp2(0x777777, 0.005);

  const camera = new THREE.PerspectiveCamera(
    56,
    window.innerWidth / window.innerHeight,
    0.1,
    380,
  );
  camera.position.set(ARCH.start.x, ARCH.eyeHeight, ARCH.start.z);
  camera.rotation.order = "YXZ";

  const palette = await createPalette();

  // A static reflected light field makes satin edges readable without lifting every shadow.
  const studio = new THREE.Scene();
  studio.background = new THREE.Color(0x050505);
  const windowMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  const windowGeometry = new THREE.PlaneGeometry(1, 1);
  for (const [x, y, z, width, height, yaw] of [
    [0, 10, -25, 8, 26, 0], [-20, 16, 0, 20, 5, Math.PI / 2],
  ]) {
    const opening = new THREE.Mesh(windowGeometry, windowMaterial);
    opening.position.set(x, y, z);
    opening.scale.set(width, height, 1);
    opening.rotation.y = yaw;
    studio.add(opening);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(studio, 0.04, 0.1, 100).texture;
  scene.environmentIntensity = 0.8;
  palette.rib.envMapIntensity = 1.2;
  pmrem.dispose();
  windowGeometry.dispose();
  windowMaterial.dispose();

  const ambient = new THREE.AmbientLight(0xffffff, 0.035);
  const hemisphere = new THREE.HemisphereLight(0xbfbfbf, 0x050505, 0.07);
  scene.add(ambient, hemisphere);

  const key = new THREE.DirectionalLight(0xffffff, 2.8);
  key.position.set(-38, 52, 18);
  key.target.position.set(8, 6, -70);
  key.castShadow = true;
  const shadowSize = Math.min(4096, renderer.capabilities.maxTextureSize);
  key.shadow.mapSize.set(shadowSize, shadowSize);
  key.shadow.camera.left = -38;
  key.shadow.camera.right = 38;
  key.shadow.camera.top = 58;
  key.shadow.camera.bottom = -58;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 240;
  key.shadow.bias = -0.0008;
  key.shadow.normalBias = 0.035;
  key.shadow.radius = 1.6;
  key.shadow.camera.updateProjectionMatrix();
  scene.add(key, key.target);

  const fill = new THREE.DirectionalLight(0xbfbfbf, 0.12);
  fill.position.set(30, 26, -40);
  fill.castShadow = false;
  scene.add(fill);
  for (const side of [-1, 1]) {
    const wash = new THREE.PointLight(0xffffff, 13, 10, 2);
    wash.position.set(side * 12.3, 1.0, -14.5);
    scene.add(wash);
  }

  scene.add(skyDome());
  scene.add(buildArchitecture(kit, palette));

  const reflectiveFloor = new Reflector(floorGeometry(), {
    clipBias: 0.004,
    textureWidth: 1024,
    textureHeight: 1024,
    multisample: 0,
    color: 0x8f8f8f,
  });
  reflectiveFloor.name = "floor-reflector";
  reflectiveFloor.rotation.x = -Math.PI / 2;
  const reflectorMaterial = reflectiveFloor.material as THREE.ShaderMaterial;
  const finishFloor = palette.floor.onBeforeCompile;
  palette.floor.onBeforeCompile = (shader, renderer) => {
    finishFloor(shader, renderer);
    shader.uniforms.reflectionMap = reflectorMaterial.uniforms.tDiffuse;
    shader.uniforms.reflectionMatrix = reflectorMaterial.uniforms.textureMatrix;
    shader.vertexShader = "uniform mat4 reflectionMatrix; varying vec4 vReflectionUv;\n" +
      shader.vertexShader.replace("#include <project_vertex>", `
        #include <project_vertex>
        vReflectionUv = reflectionMatrix * vec4(position, 1.0);
      `);
    shader.fragmentShader = "uniform sampler2D reflectionMap; varying vec4 vReflectionUv;\n" + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `
      vec2 reflectionUv = vReflectionUv.xy / vReflectionUv.w;
      vec3 poreNormal = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0;
      reflectionUv += poreNormal.xy * 0.0015;
      float wet = smoothstep(0.32, 0.7, texture2D(roughnessMap, vRoughnessMapUv * 0.19).g);
      float reflectionBlur = mix(0.007, 0.0015, wet);
      vec3 reflected = texture2D(reflectionMap, reflectionUv).rgb * 0.4;
      reflected += texture2D(reflectionMap, reflectionUv + vec2(reflectionBlur, 0.0)).rgb * 0.15;
      reflected += texture2D(reflectionMap, reflectionUv - vec2(reflectionBlur, 0.0)).rgb * 0.15;
      reflected += texture2D(reflectionMap, reflectionUv + vec2(0.0, reflectionBlur)).rgb * 0.15;
      reflected += texture2D(reflectionMap, reflectionUv - vec2(0.0, reflectionBlur)).rgb * 0.15;
      float grazing = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);
      float reflectionWeight = mix(0.08, 0.58, wet) * (0.35 + 0.65 * grazing);
      outgoingLight = mix(outgoingLight, reflected, reflectionWeight);
      #include <opaque_fragment>
    `);
  };
  palette.floor.customProgramCacheKey = () => "depot-wet-concrete";
  (reflectiveFloor as THREE.Mesh).material = palette.floor;
  reflectorMaterial.dispose();
  reflectiveFloor.receiveShadow = true;
  scene.add(reflectiveFloor);

  const sky = new THREE.Mesh(new THREE.PlaneGeometry(60, 32), palette.sky);
  sky.position.set(-24.6, 34, -50);
  sky.rotation.y = Math.PI / 2;
  scene.add(sky);

  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  return {
    scene,
    camera,
    palette,
    sun: key,
    refreshShadow(): void {
      renderer.shadowMap.needsUpdate = true;
    },
  };
}

