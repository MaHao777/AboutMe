import {
  DataTexture, Euler, FloatType, GLSL3, Group, LinearFilter, LinearMipmapLinearFilter,
  Matrix4, Mesh, NearestFilter, PlaneGeometry, RedFormat, RepeatWrapping, RGFormat,
  ShaderMaterial, UnsignedByteType, Vector2, Vector3,
} from 'three';
import type { PerspectiveCamera } from 'three';
import { decodeRayTable, RAY_DEFLECTION_SIZE, RAY_INVERSE_RADIUS_SIZE } from './blackHoleOptics';
import fragmentShader from './shaders/black-hole.frag.glsl?raw';
import brunetonTrace from './shaders/bruneton-trace.glsl?raw';
import { ACCRETION_OUTER_RADIUS, BLACK_HOLE_HORIZON_RADIUS, BLACK_HOLE_Y, BLACK_HOLE_Z } from './universeData';

const horizonRadius = BLACK_HOLE_HORIZON_RADIUS;
const skyWidth = 3072;
const skyHeight = 1536;
const holeToWorld = new Matrix4().makeRotationFromEuler(new Euler(-Math.PI / 2 + .105, 0, .145, 'ZYX'));
const worldToHole = holeToWorld.clone().invert();

export class BlackHole {
  readonly group = new Group();
  private readonly lifetime = new AbortController();
  private readonly sky = createSky();
  private readonly uniforms = {
    uSky: { value: this.sky },
    uDeflection: { value: null as DataTexture | null },
    uInverseRadius: { value: null as DataTexture | null },
    uOpticsReady: { value: false },
    uInverseProjection: { value: new Matrix4() },
    uCameraToWorld: { value: new Matrix4() },
    uWorldToHole: { value: worldToHole },
    uHoleToWorld: { value: holeToWorld },
    uObserver: { value: new Vector3() },
    uProjectionDepth: { value: new Vector2() },
    uHorizonRadius: { value: horizonRadius },
    uOuterRadius: { value: ACCRETION_OUTER_RADIUS / horizonRadius },
    uTime: { value: 0 },
    uJourney: { value: 0 },
    uCapture: { value: 0 },
    uExposure: { value: 1 },
  };

  readonly ready: Promise<void>;

  constructor(baseUrl: string, linearRayTables: boolean, portrait = false) {
    this.group.name = 'lensed-black-hole';
    this.group.position.set(0, BLACK_HOLE_Y, BLACK_HOLE_Z);
    const material = new ShaderMaterial({
      glslVersion: GLSL3,
      defines: { ...(linearRayTables && {FLOAT_LINEAR:1}), ...(portrait && {PORTRAIT:1}) },
      uniforms: this.uniforms,
      vertexShader: `
        uniform mat4 uInverseProjection;
        out vec3 vViewRay;
        void main() {
          vViewRay = (uInverseProjection * vec4(position.xy, 1.0, 1.0)).xyz;
          gl_Position = vec4(position.xy, 1.0, 1.0);
        }
      `,
      fragmentShader: fragmentShader.replace('/* BRUNETON_TRACE */', () => brunetonTrace),
    });
    const backdrop = new Mesh(new PlaneGeometry(2, 2), material);
    backdrop.name = 'lensed-sky-and-accretion-disk';
    backdrop.frustumCulled = false;
    backdrop.renderOrder = -100;
    this.group.add(backdrop);
    this.ready = this.loadOptics(baseUrl, linearRayTables ? LinearFilter : NearestFilter);
  }

  set capture(value: number) { this.uniforms.uCapture.value = value; }
  set journey(value: number) { this.uniforms.uJourney.value = value; }

  update(dt: number, reducedMotion: boolean, exploring: boolean, camera: PerspectiveCamera) {
    if (!reducedMotion) this.uniforms.uTime.value += dt;
    const exposure = this.uniforms.uExposure;
    exposure.value += ((exploring ? .26 : 1) - exposure.value) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 4));
    camera.updateMatrixWorld();
    this.uniforms.uInverseProjection.value.copy(camera.projectionMatrixInverse);
    this.uniforms.uCameraToWorld.value.copy(camera.matrixWorld);
    this.uniforms.uObserver.value.copy(camera.position).sub(this.group.position).applyMatrix4(worldToHole)
      .divideScalar(horizonRadius);
    const matrix = camera.projectionMatrix.elements;
    this.uniforms.uProjectionDepth.value.set(matrix[10], matrix[14]);
  }

  dispose() {
    this.lifetime.abort();
    this.sky.dispose();
    this.uniforms.uDeflection.value?.dispose();
    this.uniforms.uInverseRadius.value?.dispose();
  }

  private async loadOptics(baseUrl: string, filter: typeof LinearFilter | typeof NearestFilter) {
    const { signal } = this.lifetime;
    const read = async (name: string, width: number, height: number) => {
      for (let attempt = 0; ; attempt++) {
        const packed = import.meta.env.PROD && name === 'deflection' && attempt === 0
          && typeof DecompressionStream !== 'undefined';
        const controller = new AbortController();
        const abort = () => controller.abort();
        signal.addEventListener('abort', abort);
        const timer = setTimeout(abort, attempt ? 90000 : 45000);
        try {
          const url = `${baseUrl}black-hole/${name}.${packed ? 'packed' : 'dat'}`;
          const response = await fetch(url, { signal: controller.signal });
          if (!response.ok) throw new Error(`Black hole optics request failed (${response.status})`);
          if (!packed) return decodeRayTable(await response.arrayBuffer(), width, height);
          const stream = response.body!.pipeThrough(new DecompressionStream('gzip'));
          const lanes = new Uint8Array(await new Response(stream).arrayBuffer());
          const raw = new Uint8Array(lanes.length);
          for (let i = 0; i < raw.length; i++) raw[i] = lanes[(i % 8) * (raw.length / 8) + (i >> 3)];
          return decodeRayTable(raw.buffer, width, height);
        } catch (error) {
          if (signal.aborted || attempt >= 1) throw error;
        } finally {
          clearTimeout(timer);
          signal.removeEventListener('abort', abort);
        }
      }
    };
    try {
      const [deflection, radius] = await Promise.all([
        read('deflection', ...RAY_DEFLECTION_SIZE),
        read('inverse_radius', ...RAY_INVERSE_RADIUS_SIZE),
      ]);
      if (signal.aborted) return;
      this.uniforms.uDeflection.value = rayTexture(deflection, ...RAY_DEFLECTION_SIZE, filter);
      this.uniforms.uInverseRadius.value = rayTexture(radius, ...RAY_INVERSE_RADIUS_SIZE, filter);
      this.uniforms.uOpticsReady.value = true;
    } catch (error) {
      if (!signal.aborted) console.warn('Using the simplified black hole while the optics are unavailable.', error);
    }
  }
}

function rayTexture(
  pixels: Float32Array<ArrayBuffer>, width: number, height: number, filter: typeof LinearFilter | typeof NearestFilter,
) {
  const texture = new DataTexture(pixels, width, height, RGFormat, FloatType);
  texture.minFilter = texture.magFilter = filter;
  texture.needsUpdate = true;
  return texture;
}

function createSky() {
  const pixels = new Uint8Array(skyWidth * skyHeight);
  let state = 777;
  const random = () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
  for (let index = 0; index < 10200; index++) {
    const longitude = Math.floor(random() * skyWidth);
    const latitude = Math.floor((.5 + Math.asin(2 * random() - 1) / Math.PI) * skyHeight);
    const intensity = 4 + 25 * random() ** 3;
    const offset = latitude * skyWidth + longitude;
    pixels[offset] = Math.max(pixels[offset], intensity);
  }
  const texture = new DataTexture(pixels, skyWidth, skyHeight, RedFormat, UnsignedByteType);
  texture.wrapS = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
