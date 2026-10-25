import * as THREE from "three";

function finishSurface(material: THREE.MeshStandardMaterial, grain: number): void {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = "varying vec3 vDepotWorld;\n" + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace("#include <project_vertex>", `
      #include <project_vertex>
      vec4 depotWorld = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        depotWorld = instanceMatrix * depotWorld;
      #endif
      vDepotWorld = (modelMatrix * depotWorld).xyz;
      vec3 depotNormal = abs(inverseTransformDirection(transformedNormal, viewMatrix));
      vec2 depotUv = depotNormal.y > 0.7 ? vDepotWorld.xz :
        depotNormal.x > 0.7 ? vDepotWorld.zy : vDepotWorld.xy;
      depotUv *= 0.32;
      #ifdef USE_MAP
        vMapUv = depotUv;
      #endif
      #ifdef USE_NORMALMAP
        vNormalMapUv = depotUv;
      #endif
      #ifdef USE_ROUGHNESSMAP
        vRoughnessMapUv = depotUv;
      #endif
    `);
    shader.fragmentShader = "varying vec3 vDepotWorld;\n" + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace("#include <roughnessmap_fragment>", `
      #include <roughnessmap_fragment>
      float mineral = 0.5;
      #ifdef USE_ROUGHNESSMAP
        mineral = texture2D(roughnessMap, vRoughnessMapUv * 0.19).g;
      #endif
      diffuseColor.rgb = vec3(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)));
      diffuseColor.rgb *= mix(0.88, 1.05, mineral);
      roughnessFactor = clamp(roughnessFactor + (mineral - 0.5) * ${grain.toFixed(2)}, 0.12, 1.0);
    `);
  };
  material.customProgramCacheKey = () => `depot-surface-${grain}`;
}

export interface Palette {
  readonly stone: THREE.MeshStandardMaterial;
  readonly columnStone: THREE.MeshStandardMaterial;
  readonly darkStone: THREE.MeshStandardMaterial;
  readonly deepStone: THREE.MeshStandardMaterial;
  readonly rib: THREE.MeshStandardMaterial;
  readonly fragmentCore: THREE.MeshStandardMaterial;
  readonly fragmentBlade: THREE.MeshStandardMaterial;
  readonly edge: THREE.MeshBasicMaterial;
  readonly floor: THREE.MeshPhysicalMaterial;
  readonly sky: THREE.MeshBasicMaterial;
}

function skyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  if (context) {
    const gradient = context.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, "#d8d8d8");
    gradient.addColorStop(0.35, "#b8b8b8");
    gradient.addColorStop(0.72, "#7a7a7a");
    gradient.addColorStop(1, "#3e3e3e");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 32, 256);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export async function createPalette(): Promise<Palette> {
  const loader = new THREE.TextureLoader();
  const load = async (name: string, color = false): Promise<THREE.Texture> => {
    const texture = await loader.loadAsync(`/assets/materials/${name}.jpg`);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 16;
    if (color) texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  };
  const [wallMap, wallNormal, wallRoughness, floorMap, floorNormal, floorRoughness, columnMap, columnNormal, columnRoughness] = await Promise.all([
    load("concrete_wall_009_diffuse_4k", true), load("concrete_wall_009_nor_gl_4k"), load("concrete_wall_009_rough_4k"),
    load("concrete_floor_02_diffuse_4k", true), load("concrete_floor_02_nor_gl_4k"), load("concrete_floor_02_rough_4k"),
    load("concrete_layers_diffuse_4k", true), load("concrete_layers_nor_gl_4k"), load("concrete_layers_rough_4k"),
  ]);
  const stone = new THREE.MeshStandardMaterial({
    color: 0xb8b8b8,
    map: wallMap, normalMap: wallNormal, roughnessMap: wallRoughness,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughness: 0.95,
    metalness: 0.03,
  });

  const darkStone = new THREE.MeshStandardMaterial({
    color: 0x5b5b5b,
    map: wallMap, normalMap: wallNormal, roughnessMap: wallRoughness,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.94,
    metalness: 0.01,
  });
  const columnStone = new THREE.MeshStandardMaterial({
    color: 0xc7c7c7, map: columnMap, normalMap: columnNormal, roughnessMap: columnRoughness,
    normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.86, metalness: 0,
  });

  const deepStone = new THREE.MeshStandardMaterial({
    color: 0x262626,
    map: wallMap, normalMap: wallNormal, roughnessMap: wallRoughness,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughness: 0.97,
    metalness: 0,
  });

  const rib = new THREE.MeshStandardMaterial({
    color: 0x6a6a6a,
    roughness: 0.38,
    metalness: 0.3,
  });

  const fragmentCore = new THREE.MeshStandardMaterial({
    color: 0x141414, map: wallMap, normalMap: wallNormal, roughnessMap: wallRoughness,
    normalScale: new THREE.Vector2(0.35, 0.35), roughness: 0.85, metalness: 0.2, envMapIntensity: 0.22,
  });

  const fragmentBlade = new THREE.MeshStandardMaterial({
    color: 0x0c0c0c, map: wallMap, normalMap: wallNormal, roughnessMap: wallRoughness,
    normalScale: new THREE.Vector2(0.4, 0.4), roughness: 0.72, metalness: 0.25, envMapIntensity: 0.28,
  });
  const edge = new THREE.MeshBasicMaterial({ color: 0xe4e4e4, toneMapped: false });

  const floor = new THREE.MeshPhysicalMaterial({
    color: 0x777777, map: floorMap, normalMap: floorNormal, roughnessMap: floorRoughness,
    normalScale: new THREE.Vector2(0.65, 0.65), roughness: 0.62, metalness: 0.05,
    clearcoat: 0.35, clearcoatRoughness: 0.18,
  });

  const sky = new THREE.MeshBasicMaterial({
    map: skyTexture(),
    toneMapped: false,
    fog: false,
    side: THREE.DoubleSide,
  });

  for (const material of [stone, columnStone, darkStone, deepStone]) finishSurface(material, 0.25);
  for (const material of [rib, fragmentCore, fragmentBlade]) finishSurface(material, 0.4);
  finishSurface(floor, 0.18);

  return {
    stone,
    columnStone,
    darkStone,
    deepStone,
    rib,
    fragmentCore,
    fragmentBlade,
    edge,
    floor,
    sky,
  };
}
