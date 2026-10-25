import * as THREE from "three";
import { FXAAShader } from "three/addons/shaders/FXAAShader.js";
import type { World } from "./world.ts";

export function createAtmosphere(renderer: THREE.WebGLRenderer, world: World) {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, {
    type: THREE.HalfFloatType, samples: 4,
    depthTexture: new THREE.DepthTexture(size.x, size.y),
  });
  const airTarget = new THREE.WebGLRenderTarget(Math.ceil(size.x / 2), Math.ceil(size.y / 2), {
    type: THREE.HalfFloatType, depthBuffer: false,
  });
  const smoothAir = airTarget.clone();
  const material = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: {
      depth: { value: target.depthTexture },
      inverseProjection: { value: world.camera.projectionMatrixInverse },
      cameraWorld: { value: world.camera.matrixWorld }, eye: { value: world.camera.position },
      sunMatrix: { value: world.sun.shadow.matrix }, sunDepth: { value: null },
    },
    vertexShader: `varying vec2 vScreenUv; void main() {
      vScreenUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0);
    }`,
    fragmentShader: `
      uniform sampler2D depth;
      uniform highp sampler2DShadow sunDepth;
      uniform mat4 inverseProjection, cameraWorld, sunMatrix;
      uniform vec3 eye;
      varying vec2 vScreenUv;
      void main() {
        vec4 viewPoint = inverseProjection * vec4(vScreenUv * 2.0 - 1.0, texture2D(depth, vScreenUv).r * 2.0 - 1.0, 1.0);
        vec3 endpoint = (cameraWorld * vec4(viewPoint.xyz / viewPoint.w, 1.0)).xyz;
        vec3 direction = normalize(endpoint - eye);
        float stride = min(length(endpoint - eye), 240.0) / 24.0;
        float transmission = 1.0;
        vec3 scattering = vec3(0.0);
        float jitter = fract(dot(floor(gl_FragCoord.xy), vec2(0.75487766, 0.56984029)));
        for (int i = 0; i < 24; i++) {
          vec3 p = eye + direction * ((float(i) + jitter) * stride);
          float density = 0.0015 + 0.006 * exp(-max(p.y, 0.0) * 0.16);
          vec4 shadowPoint = sunMatrix * vec4(p, 1.0);
          vec3 s = shadowPoint.xyz / shadowPoint.w;
          float light = 1.0;
          if (s.x > 0.0 && s.x < 1.0 && s.y > 0.0 && s.y < 1.0 && s.z > 0.0 && s.z < 1.0) {
            light = texture(sunDepth, vec3(s.xy, s.z - 0.0005));
          }
          float opening = smoothstep(-118.0, -92.0, p.z) * (1.0 - smoothstep(-10.0, 12.0, p.z));
          float sunAir = light * opening * exp(-pow((p.x + p.y * 0.85 - 18.0) / 12.0, 2.0));
          float absorbed = 1.0 - exp(-density * stride);
          scattering += transmission * absorbed * vec3(0.035 + sunAir * 0.55);
          transmission *= 1.0 - absorbed;
        }
        gl_FragColor = vec4(scattering, transmission);
      }
    `,
  });
  material.toneMapped = false;
  const blur = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: {
      air: { value: airTarget.texture }, depth: { value: target.depthTexture },
      texel: { value: new THREE.Vector2(2 / size.x, 2 / size.y) },
    },
    vertexShader: material.vertexShader,
    fragmentShader: `uniform sampler2D air, depth; uniform vec2 texel; varying vec2 vScreenUv;
      void main() {
        float center = texture2D(depth, vScreenUv).r;
        vec4 sum = vec4(0.0); float weights = 0.0;
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
          vec2 uv = vScreenUv + vec2(float(x), float(y)) * texel;
          float weight = exp(-abs(texture2D(depth, uv).r - center) * 5000.0);
          sum += texture2D(air, uv) * weight; weights += weight;
        }
        gl_FragColor = sum / weights;
      }`,
  });
  const composite = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: {
      tDiffuse: { value: target.texture }, air: { value: smoothAir.texture },
      resolution: { value: new THREE.Vector2(1 / size.x, 1 / size.y) },
    },
    vertexShader: FXAAShader.vertexShader,
    fragmentShader: "uniform sampler2D air;\n" + FXAAShader.fragmentShader
      .replace("return texture( tex2D, uv );", `vec4 medium = texture2D(air, uv);
        return vec4(texture2D(tex2D, uv).rgb * medium.a + medium.rgb, 1.0);`)
      .replace("gl_FragColor = ApplyFXAA( tDiffuse, resolution.xy, vUv );", `
        gl_FragColor = ApplyFXAA( tDiffuse, resolution.xy, vUv );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      `),
  });
  const screen = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  screen.add(quad);
  const camera = new THREE.Camera();
  const sceneInfo = { calls: 0, triangles: 0 };
  return {
    sceneInfo,
    render(): void {
      renderer.setRenderTarget(target);
      renderer.render(world.scene, world.camera);
      sceneInfo.calls = renderer.info.render.calls + 3;
      sceneInfo.triangles = renderer.info.render.triangles + 6;
      material.uniforms.sunDepth.value = world.sun.shadow.map?.depthTexture;
      renderer.setRenderTarget(airTarget);
      quad.material = material;
      renderer.render(screen, camera);
      renderer.setRenderTarget(smoothAir);
      quad.material = blur;
      renderer.render(screen, camera);
      renderer.setRenderTarget(null);
      quad.material = composite;
      renderer.render(screen, camera);
    },
    resize(): void {
      renderer.getDrawingBufferSize(size);
      target.setSize(size.x, size.y);
      airTarget.setSize(Math.ceil(size.x / 2), Math.ceil(size.y / 2));
      smoothAir.setSize(Math.ceil(size.x / 2), Math.ceil(size.y / 2));
      blur.uniforms.texel.value.set(2 / size.x, 2 / size.y);
      composite.uniforms.resolution.value.set(1 / size.x, 1 / size.y);
    },
  };
}
