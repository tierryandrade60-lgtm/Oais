import * as THREE from 'three';
import { hasLineOfSight } from './physics';
import { CombatTargetProbe } from './scarletWitchAbilities';
import {
  RobloxBeam,
  RobloxImpactMeshPool,
  RobloxParticlePool,
  RobloxTrail,
  getPixelChaosBeamTexture,
} from './robloxVfxCore';

export const AGATHA_EXPLOSION_RADIUS = 6.0;
export const AGATHA_BOLT_SPLASH_RADIUS = 2.6;

const purpleMistTexCache = new Map<string, THREE.CanvasTexture>();
let cachedWitchRingTex: THREE.CanvasTexture | null = null;

function createPurpleMistTexture(
  inner = 'rgba(225, 165, 255, 0.92)',
  mid = 'rgba(138, 36, 214, 0.72)',
  outer = 'rgba(42, 6, 68, 0.18)',
): THREE.CanvasTexture {
  const key = `${inner}|${mid}|${outer}`;
  const cached = purpleMistTexCache.get(key);
  if (cached) return cached;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 2, half, half, half);
  grad.addColorStop(0.0, inner);
  grad.addColorStop(0.36, mid);
  grad.addColorStop(0.75, outer);
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  purpleMistTexCache.set(key, tex);
  return tex;
}

function createWitchRingTexture(): THREE.CanvasTexture {
  if (cachedWitchRingTex) return cachedWitchRingTex;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size * 0.5;
  ctx.clearRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(half, half, half * 0.4, half, half, half * 0.95);
  grad.addColorStop(0.0, 'rgba(168, 45, 255, 0)');
  grad.addColorStop(0.45, 'rgba(155, 36, 240, 0.72)');
  grad.addColorStop(0.68, 'rgba(235, 190, 255, 0.96)');
  grad.addColorStop(0.85, 'rgba(98, 12, 160, 0.55)');
  grad.addColorStop(1.0, 'rgba(40, 0, 75, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(240, 200, 255, 0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(half, half, half * 0.7, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedWitchRingTex = tex;
  return tex;
}

let cachedSmoothSparkleTex: THREE.CanvasTexture | null = null;
let cachedSmoothCloudTex: THREE.CanvasTexture | null = null;

function getSmoothSparkleTexture(): THREE.CanvasTexture {
  if (cachedSmoothSparkleTex) return cachedSmoothSparkleTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size * 0.5;
  ctx.clearRect(0, 0, size, size);

  // Soft outer glow + razor-bright center pinpoint (zero pixelated edges)
  const g = ctx.createRadialGradient(half, half, 0, half, half, half);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  g.addColorStop(0.16, 'rgba(255, 245, 255, 0.92)');
  g.addColorStop(0.38, 'rgba(255, 215, 255, 0.42)');
  g.addColorStop(0.72, 'rgba(220, 160, 255, 0.1)');
  g.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Subtle soft 4-point star glint
  ctx.save();
  ctx.translate(half, half);
  for (let arm = 0; arm < 2; arm++) {
    ctx.rotate(Math.PI * 0.5);
    const lg = ctx.createLinearGradient(-half * 0.72, 0, half * 0.72, 0);
    lg.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
    lg.addColorStop(0.5, 'rgba(255, 255, 255, 0.72)');
    lg.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.ellipse(0, 0, half * 0.72, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  cachedSmoothSparkleTex = tex;
  return tex;
}

function getSmoothCloudTexture(): THREE.CanvasTexture {
  if (cachedSmoothCloudTex) return cachedSmoothCloudTex;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const lobes: Array<[number, number, number, number]> = [
    [128, 128, 72, 0.65],
    [96, 114, 52, 0.48],
    [162, 122, 54, 0.46],
    [124, 92, 50, 0.42],
    [138, 162, 52, 0.4],
    [82, 150, 38, 0.32],
    [172, 152, 38, 0.3],
  ];
  for (const [lx, ly, lr, alpha] of lobes) {
    const g = ctx.createRadialGradient(lx, ly, 2, lx, ly, lr);
    g.addColorStop(0.0, `rgba(255, 255, 255, ${alpha})`);
    g.addColorStop(0.48, `rgba(245, 235, 255, ${(alpha * 0.55).toFixed(3)})`);
    g.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lx, ly, lr, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  cachedSmoothCloudTex = tex;
  return tex;
}

interface SmoothMote {
  active: boolean;
  age: number;
  life: number;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  drag: number;
  r: number;
  g: number;
  b: number;
  sizeStart: number;
  sizeEnd: number;
  alphaMax: number;
}

const _moteColorTmp = new THREE.Color();

class SmoothStardustPool {
  public readonly points: THREE.Points;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly motes: SmoothMote[] = [];
  private readonly posArr: Float32Array;
  private readonly colArr: Float32Array;
  private readonly sizeArr: Float32Array;
  private readonly alphaArr: Float32Array;
  private readonly posAttr: THREE.BufferAttribute;
  private readonly colAttr: THREE.BufferAttribute;
  private readonly sizeAttr: THREE.BufferAttribute;
  private readonly alphaAttr: THREE.BufferAttribute;
  private readonly maxCount: number;
  private cursor = 0;

  constructor(maxCount = 280, blending: THREE.Blending = THREE.AdditiveBlending, pointScale = 360) {
    this.maxCount = maxCount;
    this.posArr = new Float32Array(maxCount * 3);
    this.colArr = new Float32Array(maxCount * 3);
    this.sizeArr = new Float32Array(maxCount);
    this.alphaArr = new Float32Array(maxCount);

    for (let i = 0; i < maxCount; i++) {
      this.motes.push({
        active: false,
        age: 0,
        life: 0.4,
        px: 0,
        py: 0,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        drag: 2.0,
        r: 1,
        g: 1,
        b: 1,
        sizeStart: 0.08,
        sizeEnd: 0.01,
        alphaMax: 0.9,
      });
    }

    this.geometry = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(this.posArr, 3);
    this.posAttr.setUsage(THREE.DynamicDrawUsage);
    this.colAttr = new THREE.BufferAttribute(this.colArr, 3);
    this.colAttr.setUsage(THREE.DynamicDrawUsage);
    this.sizeAttr = new THREE.BufferAttribute(this.sizeArr, 1);
    this.sizeAttr.setUsage(THREE.DynamicDrawUsage);
    this.alphaAttr = new THREE.BufferAttribute(this.alphaArr, 1);
    this.alphaAttr.setUsage(THREE.DynamicDrawUsage);

    this.geometry.setAttribute('position', this.posAttr);
    this.geometry.setAttribute('aColor', this.colAttr);
    this.geometry.setAttribute('aSize', this.sizeAttr);
    this.geometry.setAttribute('aAlpha', this.alphaAttr);
    this.geometry.setDrawRange(0, 0);

    const tex =
      blending === THREE.NormalBlending ? getSmoothCloudTexture() : getSmoothSparkleTexture();

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        tMap: { value: tex },
        uPointScale: { value: pointScale },
      },
      vertexShader: /* glsl */ `
        uniform float uPointScale;
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vColor = aColor;
          vAlpha = aAlpha;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSize * (uPointScale / max(1.0, -mvPos.z)), 1.5, 96.0);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tMap;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec4 tex = texture2D(tMap, gl_PointCoord);
          float a = tex.a * vAlpha;
          if (a <= 0.004) discard;
          gl_FragColor = vec4(vColor * tex.rgb, a);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending,
      toneMapped: blending !== THREE.NormalBlending ? false : true,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.points.visible = false;
    this.points.renderOrder = blending === THREE.NormalBlending ? 4 : 8;
  }

  public emit(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    colorHex: THREE.ColorRepresentation,
    glow: number,
    sizeStart: number,
    sizeEnd: number,
    life: number,
    alphaMax = 0.92,
    drag = 2.0,
  ): void {
    let m: SmoothMote | null = null;
    for (let s = 0; s < this.maxCount; s++) {
      const idx = (this.cursor + s) % this.maxCount;
      if (!this.motes[idx].active) {
        m = this.motes[idx];
        this.cursor = (idx + 1) % this.maxCount;
        break;
      }
    }
    if (!m) {
      m = this.motes[this.cursor];
      this.cursor = (this.cursor + 1) % this.maxCount;
    }
    _moteColorTmp.set(colorHex);
    m.active = true;
    m.age = 0;
    m.life = Math.max(0.05, life);
    m.px = pos.x;
    m.py = pos.y;
    m.pz = pos.z;
    m.vx = vel.x;
    m.vy = vel.y;
    m.vz = vel.z;
    m.drag = drag;
    m.r = _moteColorTmp.r * glow;
    m.g = _moteColorTmp.g * glow;
    m.b = _moteColorTmp.b * glow;
    m.sizeStart = sizeStart;
    m.sizeEnd = sizeEnd;
    m.alphaMax = alphaMax;
  }

  public update(dt: number): void {
    const safeDt = Math.min(dt, 0.05);
    let count = 0;
    for (let i = 0; i < this.maxCount; i++) {
      const m = this.motes[i];
      if (!m.active) continue;
      m.age += safeDt;
      if (m.age >= m.life) {
        m.active = false;
        continue;
      }
      const damp = Math.exp(-m.drag * safeDt);
      m.vx *= damp;
      m.vy *= damp;
      m.vz *= damp;
      m.px += m.vx * safeDt;
      m.py += m.vy * safeDt;
      m.pz += m.vz * safeDt;

      const t = m.age / m.life;
      const env = Math.sin(Math.min(1, t * 1.45) * Math.PI * 0.5) * (1 - t * t);
      const i3 = count * 3;
      this.posArr[i3] = m.px;
      this.posArr[i3 + 1] = m.py;
      this.posArr[i3 + 2] = m.pz;
      this.colArr[i3] = m.r;
      this.colArr[i3 + 1] = m.g;
      this.colArr[i3 + 2] = m.b;
      this.sizeArr[count] = THREE.MathUtils.lerp(m.sizeStart, m.sizeEnd, t);
      this.alphaArr[count] = m.alphaMax * env;
      count++;
    }
    this.geometry.setDrawRange(0, count);
    this.points.visible = count > 0;
    if (count > 0) {
      this.posAttr.needsUpdate = true;
      this.colAttr.needsUpdate = true;
      this.sizeAttr.needsUpdate = true;
      this.alphaAttr.needsUpdate = true;
    }
  }

  public clear(): void {
    for (let i = 0; i < this.maxCount; i++) this.motes[i].active = false;
    this.geometry.setDrawRange(0, 0);
    this.points.visible = false;
  }

  public dispose(): void {
    this.clear();
    this.geometry.dispose();
    this.material.dispose();
  }
}

const GLSL_NOISE_HELPERS = /* glsl */ `
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float fbm3(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 3; i++) {
      v += a * vnoise(p);
      p = p * 2.07 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }
`;

const sharedQuadGeo = new THREE.PlaneGeometry(1, 1);

/**
 * Swirling, domain-warped volumetric energy vortex billboard (NO circle/sphere rim, NO spikes).
 * Matches the fiery purple vortex cluster of 11251_eff7ce33.mp4.
 */
class AgathaVortexBillboard {
  public readonly mesh: THREE.Mesh;
  public readonly material: THREE.ShaderMaterial;

  constructor(options: {
    scale: number;
    seed: number;
    swirlSpeed: number;
    coreColor: THREE.ColorRepresentation;
    midColor: THREE.ColorRepresentation;
    outerColor: THREE.ColorRepresentation;
    glow?: number;
    opacity?: number;
  }) {
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uScale: { value: options.scale },
        uSeed: { value: options.seed },
        uSwirlSpeed: { value: options.swirlSpeed },
        uGlow: { value: options.glow ?? 1.75 },
        uOpacity: { value: options.opacity ?? 0.94 },
        uCoreColor: { value: new THREE.Color(options.coreColor) },
        uMidColor: { value: new THREE.Color(options.midColor) },
        uOuterColor: { value: new THREE.Color(options.outerColor) },
      },
      vertexShader: /* glsl */ `
        uniform float uScale;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 mvCenter = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          mvCenter.xy += position.xy * uScale;
          gl_Position = projectionMatrix * mvCenter;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uSeed;
        uniform float uSwirlSpeed;
        uniform float uGlow;
        uniform float uOpacity;
        uniform vec3 uCoreColor;
        uniform vec3 uMidColor;
        uniform vec3 uOuterColor;
        varying vec2 vUv;
        ${GLSL_NOISE_HELPERS}

        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          if (r >= 0.995) discard;

          float ang = atan(p.y, p.x);
          float swirlA = ang + (1.0 - r) * 2.35 - uTime * uSwirlSpeed + uSeed;
          vec2 sp = vec2(cos(swirlA), sin(swirlA)) * r;

          float n1 = fbm3(sp * 3.15 + vec2(uTime * 0.62, -uTime * 0.48) + uSeed * 2.1);
          float n2 = fbm3(sp * 5.95 - vec2(uTime * 0.95, uTime * 0.72) + n1 * 1.15);

          float warpR = r - (n1 - 0.34) * 0.36 - (n2 - 0.44) * 0.2;
          float outerBody = 1.0 - smoothstep(0.22, 0.88, warpR);
          float softClamp = 1.0 - smoothstep(0.7, 0.99, r);

          float coreHeat = exp(-pow(max(0.0, warpR) * 2.75, 1.75)) * (0.65 + 0.55 * n2);
          float darkVeins = smoothstep(0.49, 0.77, fbm3(sp * 4.35 + vec2(-uTime * 0.8, uTime * 0.58) + uSeed))
                          * smoothstep(0.14, 0.58, r) * (1.0 - coreHeat * 0.72);

          vec3 col = mix(uOuterColor, uMidColor, smoothstep(0.16, 0.74, n1 * 0.58 + n2 * 0.52));
          col = mix(col, uCoreColor, clamp(coreHeat * 0.95, 0.0, 1.0));
          col = mix(col, uOuterColor * 0.1, clamp(darkVeins * 0.88, 0.0, 0.88));

          float alpha = outerBody * softClamp * (0.5 + 0.62 * n2 + coreHeat * 0.45) * uOpacity;
          if (alpha <= 0.005) discard;
          gl_FragColor = vec4(col * uGlow * (0.72 + 0.42 * n2), clamp(alpha, 0.0, 1.0));
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });

    this.mesh = new THREE.Mesh(sharedQuadGeo, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }

  public setColors(
    core: THREE.ColorRepresentation,
    mid: THREE.ColorRepresentation,
    outer: THREE.ColorRepresentation,
  ): void {
    (this.material.uniforms.uCoreColor.value as THREE.Color).set(core);
    (this.material.uniforms.uMidColor.value as THREE.Color).set(mid);
    (this.material.uniforms.uOuterColor.value as THREE.Color).set(outer);
  }

  public update(time: number, scale: number, opacity: number): void {
    this.material.uniforms.uTime.value = time;
    this.material.uniforms.uScale.value = scale;
    this.material.uniforms.uOpacity.value = opacity;
  }

  public dispose(): void {
    this.material.dispose();
  }
}

/**
 * Razor-thin, silky curved crescent plasma wisps orbiting Agatha's energy cluster.
 */
class AgathaOrbitalArcBillboard {
  public readonly mesh: THREE.Mesh;
  public readonly material: THREE.ShaderMaterial;

  constructor(options: {
    scale: number;
    radiusNorm: number;
    speed: number;
    phase: number;
    tiltX?: number;
    tiltY?: number;
    color: THREE.ColorRepresentation;
  }) {
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uScale: { value: options.scale },
        uRadius: { value: options.radiusNorm },
        uSpeed: { value: options.speed },
        uPhase: { value: options.phase },
        uTilt: { value: new THREE.Vector2(options.tiltX ?? 1.0, options.tiltY ?? 0.88) },
        uOpacity: { value: 0.88 },
        uColor: { value: new THREE.Color(options.color) },
      },
      vertexShader: /* glsl */ `
        uniform float uScale;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 mvCenter = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          mvCenter.xy += position.xy * uScale;
          gl_Position = projectionMatrix * mvCenter;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uRadius;
        uniform float uSpeed;
        uniform float uPhase;
        uniform vec2 uTilt;
        uniform float uOpacity;
        uniform vec3 uColor;
        varying vec2 vUv;

        void main() {
          vec2 p = ((vUv - 0.5) * 2.0) / max(uTilt, vec2(0.35));
          float r = length(p);
          float ang = atan(p.y, p.x);

          float rot = ang - uTime * uSpeed + uPhase;
          float arcEnv = max(0.0, cos(rot));
          float wispLen = pow(arcEnv, 1.75);
          if (wispLen <= 0.02) discard;

          float radialWarp = uRadius + sin(rot * 3.0 + uTime * 4.5) * 0.024;
          float thickness = mix(0.042, 0.015, 1.0 - wispLen);
          float band = exp(-pow((r - radialWarp) / thickness, 2.0));
          float alpha = band * wispLen * uOpacity;
          if (alpha <= 0.006) discard;
          gl_FragColor = vec4(uColor * (1.55 + band * 0.9), alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });

    this.mesh = new THREE.Mesh(sharedQuadGeo, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
  }

  public update(time: number, scale: number, opacity: number): void {
    this.material.uniforms.uTime.value = time;
    this.material.uniforms.uScale.value = scale;
    this.material.uniforms.uOpacity.value = opacity;
  }

  public dispose(): void {
    this.material.dispose();
  }
}

/**
 * True 3D volumetric witchfire aura (Fresnel plasma shells + 3D orbiting crescent ribbons)
 * replacing flat camera-facing galaxy billboards on Agatha's body.
 */
class AgathaBodyWitchAura {
  public readonly group = new THREE.Group();
  private readonly innerShell: THREE.Mesh;
  private readonly outerShell: THREE.Mesh;
  private readonly innerMat: THREE.ShaderMaterial;
  private readonly outerMat: THREE.ShaderMaterial;
  private readonly ribbonMeshes: THREE.Mesh[] = [];
  private readonly ribbonMats: THREE.ShaderMaterial[] = [];
  private readonly ribbonSpeeds: number[] = [];
  private readonly ribbonBaseTilts: Array<[number, number, number]> = [
    [0.52, 0.25, 0.35],
    [-0.68, -0.4, 0.78],
    [1.15, 0.62, -0.48],
  ];

  constructor(
    sphereGeo: THREE.BufferGeometry,
    torusGeo: THREE.BufferGeometry,
    baseScale = 1.0,
  ) {
    this.innerMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0.92 },
        uCoreColor: { value: new THREE.Color('#F3B8FF') },
        uEdgeColor: { value: new THREE.Color('#8A18F0') },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        varying vec3 vLocalPos;
        void main() {
          float ripple = sin(position.y * 5.2 - uTime * 4.4 + position.x * 3.1) * 0.055
                       + cos(position.x * 4.6 + position.z * 4.2 + uTime * 3.6) * 0.045;
          vec3 displaced = position + normal * ripple;
          vLocalPos = displaced;
          vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
          vNormalV = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uOpacity;
        uniform vec3 uCoreColor;
        uniform vec3 uEdgeColor;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        varying vec3 vLocalPos;
        ${GLSL_NOISE_HELPERS}

        void main() {
          vec3 N = normalize(vNormalV);
          vec3 V = normalize(vViewDir);
          float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
          float fresnel = pow(1.0 - ndotv, 1.65);

          float ang = atan(vLocalPos.z, vLocalPos.x);
          float swirl = fbm3(vec2(ang * 2.2 + vLocalPos.y * 2.6 - uTime * 1.85, vLocalPos.y * 3.8 - uTime * 2.7));
          float wisps = fbm3(vec2(ang * 4.0 - uTime * 2.6, vLocalPos.y * 5.6 - uTime * 3.5 + swirl));

          float flameMask = smoothstep(0.3, 0.84, swirl * 0.52 + wisps * 0.58);
          float verticalFade = smoothstep(-0.98, -0.32, vLocalPos.y) * smoothstep(0.98, 0.42, vLocalPos.y);
          float rim = fresnel * (0.4 + 0.9 * flameMask);
          float alpha = clamp((rim * 0.85 + 0.05 * wisps * fresnel) * verticalFade * uOpacity, 0.0, 0.9);
          if (alpha <= 0.008) discard;

          vec3 col = mix(uEdgeColor, uCoreColor, smoothstep(0.32, 0.88, fresnel * wisps * 1.55));
          gl_FragColor = vec4(col * (1.12 + 0.72 * wisps), alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
      toneMapped: false,
    });

    this.outerMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0.78 },
        uMidColor: { value: new THREE.Color('#6F10D6') },
        uHotColor: { value: new THREE.Color('#DF84FF') },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        varying vec3 vLocalPos;
        void main() {
          float ripple = cos(position.y * 4.5 - uTime * 3.8 - position.z * 3.4) * 0.08
                       + sin(position.x * 5.0 - position.z * 4.2 + uTime * 4.2) * 0.05;
          vec3 displaced = position + normal * ripple;
          vLocalPos = displaced;
          vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
          vNormalV = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uOpacity;
        uniform vec3 uMidColor;
        uniform vec3 uHotColor;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        varying vec3 vLocalPos;
        ${GLSL_NOISE_HELPERS}

        void main() {
          vec3 N = normalize(vNormalV);
          vec3 V = normalize(vViewDir);
          float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
          float edgeBell = smoothstep(0.0, 0.36, 1.0 - ndotv) * smoothstep(1.0, 0.56, 1.0 - ndotv);

          float ang = atan(vLocalPos.z, vLocalPos.x);
          float flame = fbm3(vec2(ang * 3.1 - uTime * 2.1, vLocalPos.y * 4.5 - uTime * 3.4));
          float rib = smoothstep(0.38, 0.86, flame);
          float verticalFade = smoothstep(-1.0, -0.35, vLocalPos.y) * smoothstep(1.0, 0.38, vLocalPos.y);
          float alpha = clamp(edgeBell * rib * verticalFade * 1.25 * uOpacity, 0.0, 0.72);
          if (alpha <= 0.008) discard;

          vec3 col = mix(uMidColor, uHotColor, rib * 0.72);
          gl_FragColor = vec4(col * 1.22, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
      toneMapped: false,
    });

    this.innerShell = new THREE.Mesh(sphereGeo, this.innerMat);
    this.innerShell.scale.set(0.62 * baseScale, 1.04 * baseScale, 0.62 * baseScale);
    this.innerShell.renderOrder = 6;

    this.outerShell = new THREE.Mesh(sphereGeo, this.outerMat);
    this.outerShell.scale.set(0.86 * baseScale, 1.2 * baseScale, 0.86 * baseScale);
    this.outerShell.renderOrder = 6;

    this.group.add(this.innerShell, this.outerShell);

    const ribbonColors = ['#F2A8FF', '#B844FF', '#DF78FF'];
    const speeds = [2.5, -2.1, 3.0];
    for (let i = 0; i < 3; i++) {
      const rMat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0.88 },
          uPhase: { value: i * 2.15 },
          uSpeed: { value: speeds[i] },
          uColor: { value: new THREE.Color(ribbonColors[i]) },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uOpacity;
          uniform float uPhase;
          uniform float uSpeed;
          uniform vec3 uColor;
          varying vec2 vUv;
          void main() {
            float ang = vUv.x * 6.2831853 - uTime * uSpeed + uPhase;
            float arc = pow(max(0.0, cos(ang)), 2.2);
            float crossBand = exp(-pow((vUv.y - 0.5) * 4.2, 2.0));
            float flicker = 0.78 + 0.22 * sin(vUv.x * 18.849556 + uTime * 8.0 + uPhase);
            float alpha = clamp(arc * crossBand * flicker * uOpacity, 0.0, 0.95);
            if (alpha <= 0.01) discard;
            gl_FragColor = vec4(uColor * (1.45 + arc * 0.65), alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      const rMesh = new THREE.Mesh(torusGeo, rMat);
      const s = (0.86 + i * 0.14) * baseScale;
      rMesh.scale.set(s, s * 1.08, s);
      const [rx, ry, rz] = this.ribbonBaseTilts[i];
      rMesh.rotation.set(rx, ry, rz);
      rMesh.renderOrder = 7;
      this.group.add(rMesh);
      this.ribbonMeshes.push(rMesh);
      this.ribbonMats.push(rMat);
      this.ribbonSpeeds.push(speeds[i]);
    }
  }

  public update(time: number, scaleMult: number, opacity: number): void {
    const pulse = 1 + Math.sin(time * 6.5) * 0.05;
    this.group.scale.setScalar(scaleMult * pulse);
    this.innerMat.uniforms.uTime.value = time;
    this.innerMat.uniforms.uOpacity.value = opacity * 0.92;
    this.outerMat.uniforms.uTime.value = time;
    this.outerMat.uniforms.uOpacity.value = opacity * 0.78;
    for (let i = 0; i < this.ribbonMeshes.length; i++) {
      const m = this.ribbonMeshes[i];
      const [rx, ry, rz] = this.ribbonBaseTilts[i];
      m.rotation.set(
        rx + Math.sin(time * 1.4 + i) * 0.16,
        ry + time * this.ribbonSpeeds[i] * 0.45,
        rz + Math.cos(time * 1.2 + i) * 0.14,
      );
      this.ribbonMats[i].uniforms.uTime.value = time;
      this.ribbonMats[i].uniforms.uOpacity.value = opacity * 0.88;
    }
  }

  public dispose(): void {
    this.innerMat.dispose();
    this.outerMat.dispose();
    for (const m of this.ribbonMats) m.dispose();
  }
}

/**
 * Silky 3-plane volumetric curved Bezier ribbon beam (0/60/120 deg) with procedural
 * multi-ribbon flow, dark negative-space tendrils, vivid target color, and purple takeover.
 */
class AgathaSilkyBeam {
  public readonly mesh: THREE.Mesh;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly posAttr: THREE.BufferAttribute;
  private readonly positions: Float32Array;
  private readonly segments: number;
  private readonly planes = 3;

  private readonly _p0 = new THREE.Vector3();
  private readonly _p1 = new THREE.Vector3();
  private readonly _p2 = new THREE.Vector3();
  private readonly _p3 = new THREE.Vector3();
  private readonly _cur = new THREE.Vector3();
  private readonly _next = new THREE.Vector3();
  private readonly _tan = new THREE.Vector3();
  private readonly _side = new THREE.Vector3();
  private readonly _up = new THREE.Vector3();
  private readonly _axisVec = new THREE.Vector3();
  private readonly _worldUp = new THREE.Vector3(0, 1, 0);
  private readonly _altUp = new THREE.Vector3(1, 0, 0);

  public width0: number;
  public width1: number;

  constructor(options: {
    mode: 'dark' | 'plasma' | 'core';
    targetColor?: THREE.ColorRepresentation;
    width0: number;
    width1: number;
    segments?: number;
    opacity?: number;
    glow?: number;
  }) {
    this.segments = options.segments ?? 34;
    this.width0 = options.width0;
    this.width1 = options.width1;

    const vertsPerPlane = (this.segments + 1) * 2;
    const totalVerts = this.planes * vertsPerPlane;
    this.positions = new Float32Array(totalVerts * 3);
    const uvs = new Float32Array(totalVerts * 2);
    const planeIdAttr = new Float32Array(totalVerts);
    const indices: number[] = [];

    for (let p = 0; p < this.planes; p++) {
      const vOff = p * vertsPerPlane;
      for (let i = 0; i <= this.segments; i++) {
        const u = i / this.segments;
        const uvIdx = (vOff + i * 2) * 2;
        uvs[uvIdx] = u;
        uvs[uvIdx + 1] = 0;
        uvs[uvIdx + 2] = u;
        uvs[uvIdx + 3] = 1;
        planeIdAttr[vOff + i * 2] = p;
        planeIdAttr[vOff + i * 2 + 1] = p;
      }
      for (let i = 0; i < this.segments; i++) {
        const a = vOff + i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, c, b, b, c, d);
      }
    }

    this.geometry = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(this.positions, 3);
    this.posAttr.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('position', this.posAttr);
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    this.geometry.setAttribute('aPlaneId', new THREE.BufferAttribute(planeIdAttr, 1));
    this.geometry.setIndex(indices);

    const isDark = options.mode === 'dark';
    const isCore = options.mode === 'core';

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uTakeover: { value: 0 },
        uOpacity: { value: options.opacity ?? 0.94 },
        uGlow: { value: options.glow ?? 1.45 },
        uTargetColor: { value: new THREE.Color(options.targetColor ?? '#FF4D4D') },
        uAgathaColor: { value: new THREE.Color('#9A1FFF') },
        uAgathaHot: { value: new THREE.Color('#F2ACFF') },
      },
      vertexShader: /* glsl */ `
        attribute float aPlaneId;
        varying vec2 vUv;
        varying float vPlaneId;
        void main() {
          vUv = uv;
          vPlaneId = aPlaneId;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: isDark
        ? /* glsl */ `
          uniform float uTime;
          uniform float uTakeover;
          uniform float uOpacity;
          varying vec2 vUv;
          varying float vPlaneId;
          ${GLSL_NOISE_HELPERS}

          void main() {
            float u = vUv.x;
            float v = vUv.y;
            float ph = vPlaneId * 2.094;
            float edgeFade = smoothstep(0.0, 0.16, v) * smoothstep(1.0, 0.84, v);
            float endFade = smoothstep(0.0, 0.08, u) * smoothstep(1.0, 0.86, u);

            float wave1 = sin(u * 9.5 + uTime * 5.2 + ph) * 0.17;
            float wave2 = cos(u * 13.0 + uTime * 6.4 - ph) * 0.14;
            float strandA = exp(-pow((v - 0.5 - wave1) * 5.8, 2.0));
            float strandB = exp(-pow((v - 0.5 + wave2) * 6.4, 2.0));

            float smokeN = fbm3(vec2(u * 5.2 + uTime * 3.2, v * 3.8 + ph));
            float wisp = (strandA * 0.65 + strandB * 0.58) * smoothstep(0.28, 0.72, smokeN);

            // Concentrate sleek dark smoke tendrils through center & edges without hiding target color tip
            float targetMask = 1.0 - smoothstep(mix(0.54, 0.92, uTakeover), 1.0, u) * 0.52;
            float alpha = clamp(wisp * edgeFade * endFade * targetMask * uOpacity, 0.0, 0.9);
            if (alpha <= 0.008) discard;
            gl_FragColor = vec4(0.035, 0.004, 0.065, alpha);
          }
        `
        : /* glsl */ `
          uniform float uTime;
          uniform float uTakeover;
          uniform float uOpacity;
          uniform float uGlow;
          uniform vec3 uTargetColor;
          uniform vec3 uAgathaColor;
          uniform vec3 uAgathaHot;
          varying vec2 vUv;
          varying float vPlaneId;
          ${GLSL_NOISE_HELPERS}

          void main() {
            float u = vUv.x;
            float v = vUv.y;
            float ph = vPlaneId * 2.0943951;
            float crossFade = smoothstep(0.0, 0.22, v) * smoothstep(1.0, 0.78, v);
            float endFade = smoothstep(0.0, 0.06, u) * smoothstep(1.0, 0.9, u);

            // Silky overlapping wavy plasma streams flowing from target (1) -> Agatha (0)
            float s1 = exp(-pow((v - 0.5 - sin(u * 8.5 + uTime * 5.4 + ph) * 0.14) * ${isCore ? '5.8' : '5.2'}, 2.0));
            float s2 = exp(-pow((v - 0.5 + sin(u * 11.8 + uTime * 6.9 + ph * 1.4) * 0.17) * ${isCore ? '7.0' : '5.8'}, 2.0));
            float s3 = exp(-pow((v - 0.5 - cos(u * 6.8 + uTime * 4.3 + ph * 0.7) * 0.2) * ${isCore ? '5.4' : '4.6'}, 2.0));
            float s4 = exp(-pow((v - 0.5 + cos(u * 14.2 + uTime * 8.1 - ph) * 0.11) * 7.2, 2.0));

            float fbmFlow = fbm3(vec2(u * 4.5 + uTime * 3.8, v * 3.6 + sin(u * 6.0 + uTime * 4.0) * 0.3 + ph));
            float streamSum = s1 * 0.48 + s2 * 0.44 + s3 * 0.36 + s4 * 0.34;
            float intensity = clamp((streamSum * 0.85 + fbmFlow * 0.48) * crossFade * endFade, 0.0, 1.15);
            if (intensity <= 0.008) discard;

            // Dark negative-space grooves between plasma ribbons
            float darkGroove = smoothstep(0.26, 0.52, fbmFlow) * smoothstep(0.18, 0.85, streamSum + 0.18);

            // Gradual organic purple takeover from Agatha's side (u=0) toward target (u=1)
            float splitNoise = fbm3(vec2(u * 3.6 + uTime * 2.4, v * 4.2 + ph)) - 0.5;
            float waveEdge = splitNoise * 0.24 + sin(v * 7.5 + uTime * 4.8 + ph) * 0.06;
            float splitPos = mix(0.36, 1.08, clamp(uTakeover, 0.0, 1.0));
            float toTarget = smoothstep(splitPos - 0.15, splitPos + 0.15, u + waveEdge);

            float coreFil = clamp((s1 * 0.55 + s4 * 0.45) * fbmFlow * 1.5, 0.0, 1.0);
            vec3 agathaCol = mix(uAgathaColor * 1.05, uAgathaHot, pow(coreFil, 1.35));

            // Keep target power color vivid and saturated (never washed out to white!)
            vec3 targetRich = uTargetColor * (1.12 + intensity * 0.42);
            vec3 targetPeak = mix(uTargetColor * 1.38, uTargetColor + vec3(0.24), 0.32);
            vec3 targetCol = mix(targetRich, targetPeak, pow(coreFil, 1.65));

            vec3 finalCol = mix(agathaCol, targetCol, toTarget) * uGlow * darkGroove;
            float alpha = clamp(intensity * uOpacity * (0.55 + 0.45 * darkGroove), 0.0, 0.98);
            gl_FragColor = vec4(finalCol, alpha);
          }
        `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: isDark ? THREE.NormalBlending : THREE.AdditiveBlending,
      toneMapped: isDark,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = isDark ? 4 : isCore ? 6 : 5;
  }

  public setTargetColor(colorHex: THREE.ColorRepresentation): void {
    (this.material.uniforms.uTargetColor.value as THREE.Color).set(colorHex);
  }

  public update(
    start: THREE.Vector3,
    end: THREE.Vector3,
    time: number,
    takeover: number,
    opacity: number,
    ctrl0?: THREE.Vector3,
    ctrl1?: THREE.Vector3,
  ): void {
    this.material.uniforms.uTime.value = time;
    this.material.uniforms.uTakeover.value = takeover;
    this.material.uniforms.uOpacity.value = opacity;

    this._p0.copy(start);
    this._p3.copy(end);
    if (ctrl0) this._p1.copy(ctrl0);
    else this._p1.lerpVectors(start, end, 0.33);
    if (ctrl1) this._p2.copy(ctrl1);
    else this._p2.lerpVectors(start, end, 0.67);

    const vertsPerPlane = (this.segments + 1) * 2;
    for (let i = 0; i <= this.segments; i++) {
      const t = i / this.segments;
      const inv = 1 - t;
      const w0 = inv * inv * inv;
      const w1 = 3 * inv * inv * t;
      const w2 = 3 * inv * t * t;
      const w3 = t * t * t;
      this._cur.set(
        this._p0.x * w0 + this._p1.x * w1 + this._p2.x * w2 + this._p3.x * w3,
        this._p0.y * w0 + this._p1.y * w1 + this._p2.y * w2 + this._p3.y * w3,
        this._p0.z * w0 + this._p1.z * w1 + this._p2.z * w2 + this._p3.z * w3,
      );
      const t2 = Math.min(1, t + 0.02);
      const inv2 = 1 - t2;
      const q0 = inv2 * inv2 * inv2;
      const q1 = 3 * inv2 * inv2 * t2;
      const q2 = 3 * inv2 * t2 * t2;
      const q3 = t2 * t2 * t2;
      if (i < this.segments) {
        this._next.set(
          this._p0.x * q0 + this._p1.x * q1 + this._p2.x * q2 + this._p3.x * q3,
          this._p0.y * q0 + this._p1.y * q1 + this._p2.y * q2 + this._p3.y * q3,
          this._p0.z * q0 + this._p1.z * q1 + this._p2.z * q2 + this._p3.z * q3,
        );
        this._tan.subVectors(this._next, this._cur);
      } else {
        this._tan.subVectors(this._p3, this._p2);
      }
      if (this._tan.lengthSq() < 1e-6) this._tan.set(0, 0, -1);
      else this._tan.normalize();

      const refUp = Math.abs(this._tan.y) > 0.92 ? this._altUp : this._worldUp;
      this._side.crossVectors(this._tan, refUp).normalize();
      this._up.crossVectors(this._side, this._tan).normalize();

      const halfW = THREE.MathUtils.lerp(this.width0, this.width1, t) * 0.5;
      for (let p = 0; p < this.planes; p++) {
        const ang = (p * Math.PI) / this.planes;
        const c = Math.cos(ang);
        const s = Math.sin(ang);
        this._axisVec.set(
          this._side.x * c + this._up.x * s,
          this._side.y * c + this._up.y * s,
          this._side.z * c + this._up.z * s,
        );
        const idx = (p * vertsPerPlane + i * 2) * 3;
        this.positions[idx] = this._cur.x + this._axisVec.x * halfW;
        this.positions[idx + 1] = this._cur.y + this._axisVec.y * halfW;
        this.positions[idx + 2] = this._cur.z + this._axisVec.z * halfW;
        this.positions[idx + 3] = this._cur.x - this._axisVec.x * halfW;
        this.positions[idx + 4] = this._cur.y - this._axisVec.y * halfW;
        this.positions[idx + 5] = this._cur.z - this._axisVec.z * halfW;
      }
    }
    this.posAttr.needsUpdate = true;
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}

/**
 * Dark-purple witch hand aura for Agatha Harkness (used in preview & active gameplay).
 */
export class HandAgathaAura {
  public readonly group = new THREE.Group();
  private readonly orb: THREE.Sprite;
  private readonly ring: THREE.Sprite;
  private readonly smoke: THREE.Sprite;
  private readonly orbTex: THREE.CanvasTexture;
  private readonly ringTex: THREE.CanvasTexture;
  private readonly smokeTex: THREE.CanvasTexture;
  private readonly orbMat: THREE.SpriteMaterial;
  private readonly ringMat: THREE.SpriteMaterial;
  private readonly smokeMat: THREE.SpriteMaterial;
  private time = 0;

  constructor(baseScale = 0.28) {
    this.orbTex = createPurpleMistTexture(
      'rgba(246, 224, 255, 0.96)',
      'rgba(176, 56, 255, 0.85)',
      'rgba(78, 12, 130, 0.28)',
    );
    this.ringTex = createWitchRingTexture();
    this.smokeTex = createPurpleMistTexture(
      'rgba(105, 20, 168, 0.72)',
      'rgba(52, 8, 86, 0.45)',
      'rgba(18, 2, 32, 0.08)',
    );

    this.orbMat = new THREE.SpriteMaterial({
      map: this.orbTex,
      color: new THREE.Color('#D870FF').multiplyScalar(1.75),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      opacity: 0.9,
    });
    this.ringMat = new THREE.SpriteMaterial({
      map: this.ringTex,
      color: new THREE.Color('#A82CFF').multiplyScalar(1.65),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      opacity: 0.9,
    });
    this.smokeMat = new THREE.SpriteMaterial({
      map: this.smokeTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.62,
    });

    this.orb = new THREE.Sprite(this.orbMat);
    this.orb.scale.setScalar(baseScale * 0.88);
    this.ring = new THREE.Sprite(this.ringMat);
    this.ring.scale.setScalar(baseScale * 1.48);
    this.smoke = new THREE.Sprite(this.smokeMat);
    this.smoke.scale.setScalar(baseScale * 1.75);

    this.group.add(this.smoke, this.orb, this.ring);
  }

  public update(dt: number, intensity: number, baseScale = 0.28): void {
    this.time += dt;
    const clamped = THREE.MathUtils.clamp(intensity, 0, 1.5);
    this.group.visible = clamped > 0.02;
    if (!this.group.visible) return;

    const pulse = 1 + Math.sin(this.time * 5.4) * 0.1;
    this.orb.scale.setScalar(baseScale * 0.86 * pulse * clamped);
    this.ring.scale.setScalar(
      baseScale * 1.46 * (1 + Math.cos(this.time * 4.2) * 0.09) * clamped,
    );
    this.smoke.scale.setScalar(baseScale * 1.8 * (1 + Math.sin(this.time * 3.1) * 0.12) * clamped);
    this.ringMat.rotation = this.time * 1.9;
    this.smokeMat.rotation = -this.time * 1.2;
    this.orbMat.opacity = Math.min(1, 0.76 * clamped);
    this.ringMat.opacity = Math.min(1, 0.82 * clamped);
    this.smokeMat.opacity = Math.min(0.75, 0.5 * clamped);
  }

  public dispose(): void {
    this.orbMat.dispose();
    this.ringMat.dispose();
    this.smokeMat.dispose();
  }
}

interface MistParticle {
  sprite: THREE.Sprite;
  active: boolean;
  age: number;
  life: number;
  offset: THREE.Vector3;
  vel: THREE.Vector3;
  startScale: number;
  endScale: number;
  maxOpacity: number;
}

interface PurpleBoltInstance {
  group: THREE.Group;
  core: THREE.Mesh;
  halo: THREE.Sprite;
  smokeAura: THREE.Sprite;
  trail: RobloxTrail;
  pos: THREE.Vector3;
  prevPos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  trailAccum: number;
}

interface AgathaSmokeExplosion {
  group: THREE.Group;
  outerSphere: THREE.Mesh;
  innerVoid: THREE.Mesh;
  ring: THREE.Mesh;
  halo: THREE.Sprite;
  smokeSprites: THREE.Sprite[];
  smokeDirs: THREE.Vector3[];
  age: number;
  life: number;
  maxRadius: number;
}

interface ActiveDrainBeam {
  id: string;
  targetId: string;
  mainBeam: RobloxBeam;
  tendrilBeam: RobloxBeam;
  handOrb: THREE.Sprite;
  targetOrb: THREE.Sprite;
  elapsed: number;
  duration: number;
  wispAccum: number;
}

interface ActiveAbsorbTendril {
  id: string;
  targetId: string;
  strandBeams: RobloxBeam[];
  chestOrb: THREE.Sprite;
  leftHandOrb: THREE.Sprite;
  rightHandOrb: THREE.Sprite;
  sourceOrb: THREE.Sprite;
  elapsed: number;
  duration: number;
  wispAccum: number;
}

interface MultiDrainTargetEntry {
  targetId: string;
  targetColorHex: string;
  darkBeam: AgathaSilkyBeam;
  plasmaBeam: AgathaSilkyBeam;
  coreBeam: AgathaSilkyBeam;
  targetVortexA: AgathaVortexBillboard;
  targetVortexB: AgathaVortexBillboard;
  launchTipOrb: AgathaVortexBillboard;
  launchElapsed: number;
  wispAccum: number;
}

interface MultiDrainSession {
  casterId: string;
  duration: number;
  elapsed: number;
  casterAura: AgathaBodyWitchAura;
  casterSmokeAccum: number;
  targets: Map<string, MultiDrainTargetEntry>;
}

interface TelekinesisTargetFx {
  ring: THREE.Mesh;
  aura: THREE.Sprite;
}

export class AgathaVfxSystem {
  public readonly group = new THREE.Group();

  private readonly smokeTex: THREE.CanvasTexture;
  private readonly orbTex: THREE.CanvasTexture;
  private readonly ringTex: THREE.CanvasTexture;

  private readonly particlePool: RobloxParticlePool;
  private readonly darkSmokePool: RobloxParticlePool;
  private readonly impactPool: RobloxImpactMeshPool;
  private readonly stardustPool: SmoothStardustPool;
  private readonly smoothSmokePool: SmoothStardustPool;

  private readonly flightMistPool: MistParticle[] = [];
  private readonly smokePool: MistParticle[] = [];
  private readonly bolts: PurpleBoltInstance[] = [];
  private readonly explosions: AgathaSmokeExplosion[] = [];
  private readonly beams = new Map<string, ActiveDrainBeam>();
  private readonly absorbTendrils = new Map<string, ActiveAbsorbTendril>();
  private readonly multiDrains = new Map<string, MultiDrainSession>();
  private readonly tkTargets = new Map<string, TelekinesisTargetFx>();

  // Telekinesis caster vertical magic stream between hands (Reference Image 3)
  private readonly tkStreamGroup = new THREE.Group();
  private readonly tkMainBeam: RobloxBeam;
  private readonly tkLightningBeam: RobloxBeam;
  private readonly tkUpperOrb: THREE.Sprite;
  private readonly tkLowerOrb: THREE.Sprite;
  private tkWispAccum = 0;

  // Absorption Shield 3D volumetric witchfire aura
  private readonly shieldGroup = new THREE.Group();
  private shieldBodyAura!: AgathaBodyWitchAura;

  // Chaos Explosion charging orb around Agatha
  private readonly chargeGroup = new THREE.Group();
  private readonly chargeSphere: THREE.Mesh;
  private readonly chargeRing: THREE.Mesh;

  private readonly unitSphereGeo = new THREE.SphereGeometry(1, 22, 16);
  private readonly auraTorusGeo = new THREE.TorusGeometry(0.86, 0.045, 10, 48);
  private readonly boltGeo = new THREE.SphereGeometry(0.16, 12, 10);
  private readonly ringGeo = new THREE.RingGeometry(0.82, 1.0, 32);
  private readonly beamCylGeo = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true);

  private flightEmitAccum = 0;
  private shieldEmitAccum = 0;
  private animTime = 0;

  private readonly _tmpDir = new THREE.Vector3();
  private readonly _tmpSide = new THREE.Vector3();
  private readonly _tmpStart = new THREE.Vector3();
  private readonly _tmpEnd = new THREE.Vector3();
  private readonly _tmpMid = new THREE.Vector3();
  private readonly _tmpCtrl0 = new THREE.Vector3();
  private readonly _tmpCtrl1 = new THREE.Vector3();
  private readonly _tmpWispOff = new THREE.Vector3();
  private readonly _tmpSpawnPos = new THREE.Vector3();
  private readonly _tmpSpawnVel = new THREE.Vector3();
  private readonly _tmpLeftHand = new THREE.Vector3();
  private readonly _tmpRightHand = new THREE.Vector3();
  private readonly _tmpLaunchEnd = new THREE.Vector3();
  private readonly _tmpColor = new THREE.Color();
  private readonly _tmpColorCore = new THREE.Color();
  private readonly _tmpColorOuter = new THREE.Color();
  private readonly _tmpWhite = new THREE.Color('#FFF0FF');
  private readonly _tmpPurple = new THREE.Color('#A83CFF');
  private readonly _tmpPurpleCore = new THREE.Color('#FFE8FF');
  private readonly _tmpPurpleOuter = new THREE.Color('#5609A8');
  private readonly _tmpEuler = new THREE.Euler();
  private readonly _upAxis = new THREE.Vector3(0, 1, 0);

  constructor() {
    this.particlePool = new RobloxParticlePool(220, THREE.AdditiveBlending, 5);
    this.darkSmokePool = new RobloxParticlePool(120, THREE.NormalBlending, 4);
    this.impactPool = new RobloxImpactMeshPool(12, 12);
    this.stardustPool = new SmoothStardustPool(280, THREE.AdditiveBlending, 360);
    this.smoothSmokePool = new SmoothStardustPool(140, THREE.NormalBlending, 420);
    this.group.add(
      this.darkSmokePool.mesh,
      this.smoothSmokePool.points,
      this.particlePool.mesh,
      this.stardustPool.points,
      this.impactPool.group,
    );
    this.smokeTex = createPurpleMistTexture(
      'rgba(104, 24, 165, 0.88)',
      'rgba(58, 10, 96, 0.65)',
      'rgba(22, 3, 42, 0.16)',
    );
    this.orbTex = createPurpleMistTexture(
      'rgba(248, 225, 255, 1.0)',
      'rgba(182, 62, 255, 0.9)',
      'rgba(82, 12, 148, 0.25)',
    );
    this.ringTex = createWitchRingTexture();

    for (let i = 0; i < 32; i++) {
      const mat = new THREE.SpriteMaterial({
        map: i % 3 === 0 ? this.orbTex : this.smokeTex,
        transparent: true,
        depthWrite: false,
        blending: i % 3 === 0 ? THREE.AdditiveBlending : THREE.NormalBlending,
        opacity: 0,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.group.add(sprite);
      this.flightMistPool.push({
        sprite,
        active: false,
        age: 0,
        life: 0.78,
        offset: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        startScale: 0.45,
        endScale: 0.95,
        maxOpacity: 0.62,
      });
    }

    for (let i = 0; i < 48; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.smokeTex,
        transparent: true,
        depthWrite: false,
        opacity: 0,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.group.add(sprite);
      this.smokePool.push({
        sprite,
        active: false,
        age: 0,
        life: 0.7,
        offset: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        startScale: 0.45,
        endScale: 1.25,
        maxOpacity: 0.75,
      });
    }

    // Absorption Shield: 3D volumetric witchfire plasma shell + orbiting 3D crescent ribbons
    this.shieldGroup.visible = false;
    this.shieldBodyAura = new AgathaBodyWitchAura(this.unitSphereGeo, this.auraTorusGeo, 1.08);
    this.shieldGroup.add(this.shieldBodyAura.group);
    this.group.add(this.shieldGroup);

    // Telekinesis vertical hand-to-hand energy stream (Reference Image 3)
    this.tkStreamGroup.visible = false;
    this.tkMainBeam = new RobloxBeam({
      texture: 'chaos',
      color0: '#FFB8FF',
      color1: '#8D1AF0',
      width0: 0.22,
      width1: 0.22,
      glow: 2.5,
      opacity: 0.96,
      segments: 12,
      textureSpeed: 7.2,
      textureRepeat: 2.2,
    });
    this.tkLightningBeam = new RobloxBeam({
      texture: 'lightning',
      color0: '#FFE4FF',
      color1: '#BD42FF',
      width0: 0.14,
      width1: 0.14,
      glow: 2.3,
      opacity: 0.88,
      segments: 12,
      textureSpeed: 8.6,
      textureRepeat: 2.8,
    });
    const mkTkOrb = (scale: number) => {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.orbTex,
          color: new THREE.Color('#EE90FF').multiplyScalar(1.9),
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          toneMapped: false,
          opacity: 0.95,
        }),
      );
      sp.scale.setScalar(scale);
      return sp;
    };
    this.tkUpperOrb = mkTkOrb(0.46);
    this.tkLowerOrb = mkTkOrb(0.44);
    this.tkStreamGroup.add(
      this.tkMainBeam.mesh,
      this.tkLightningBeam.mesh,
      this.tkUpperOrb,
      this.tkLowerOrb,
    );
    this.group.add(this.tkStreamGroup);

    // Charging Chaos Explosion aura around Agatha
    this.chargeGroup.visible = false;
    this.chargeSphere = new THREE.Mesh(
      this.unitSphereGeo,
      new THREE.MeshBasicMaterial({
        color: 0x9b2eff,
        transparent: true,
        opacity: 0.35,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.chargeRing = new THREE.Mesh(
      this.ringGeo,
      new THREE.MeshBasicMaterial({
        color: 0xd88cff,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.chargeRing.rotation.x = Math.PI * 0.5;
    this.chargeGroup.add(this.chargeSphere, this.chargeRing);
    this.group.add(this.chargeGroup);
  }

  private spawnSmokeParticle(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    startScale: number,
    endScale: number,
    life: number,
    maxOpacity: number,
  ): void {
    let p: MistParticle | null = null;
    for (let i = 0; i < this.smokePool.length; i++) {
      if (!this.smokePool[i].active) {
        p = this.smokePool[i];
        break;
      }
    }
    if (!p) return;
    p.active = true;
    p.age = 0;
    p.life = life;
    p.sprite.position.copy(pos);
    p.vel.copy(vel);
    p.startScale = startScale;
    p.endScale = endScale;
    p.maxOpacity = maxOpacity;
    p.sprite.scale.setScalar(startScale);
    p.sprite.visible = true;
  }

  public spawnPurpleBolt(origin: THREE.Vector3, targetPoint: THREE.Vector3): void {
    const dir = this._tmpDir.copy(targetPoint).sub(origin);
    if (dir.lengthSq() < 0.001) dir.set(0, 0, -1);
    else dir.normalize();

    const grp = new THREE.Group();
    grp.position.copy(origin);

    const core = new THREE.Mesh(
      this.boltGeo,
      new THREE.MeshBasicMaterial({ color: 0x3b075c }),
    );
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.orbTex,
        color: new THREE.Color('#CE6CFF').multiplyScalar(1.85),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        opacity: 0.96,
      }),
    );
    halo.scale.setScalar(0.88);

    const smokeAura = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.smokeTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.85,
      }),
    );
    smokeAura.scale.setScalar(1.08);

    grp.add(smokeAura, core, halo);
    this.group.add(grp);

    const trail = new RobloxTrail({
      maxPoints: 18,
      width: 0.48,
      colorStart: '#E89CFF',
      colorEnd: '#5E0EB8',
      glow: 2.05,
      opacity: 0.94,
      lifetime: 0.24,
      texture: 'chaos',
    });
    trail.reset(origin);
    this.group.add(trail.mesh);

    this.bolts.push({
      group: grp,
      core,
      halo,
      smokeAura,
      trail,
      pos: origin.clone(),
      prevPos: origin.clone(),
      vel: dir.clone().multiplyScalar(27),
      age: 0,
      maxAge: 1.5,
      trailAccum: 0,
    });
  }

  public spawnSmokeExplosion(
    center: THREE.Vector3,
    maxRadius: number,
    life = 0.65,
    smokeCount = 16,
  ): void {
    const grp = new THREE.Group();
    grp.position.set(center.x, Math.max(center.y, 0.68), center.z);

    this.impactPool.spawnShockRing(
      this._tmpSpawnPos.set(center.x, Math.max(0.08, center.y - 0.35), center.z),
      '#A82CFF',
      0.5,
      maxRadius * 1.15,
      1.35,
      life * 0.78,
      2.1,
    );
    this._tmpEuler.set(0.15, Math.random() * Math.PI * 2, -0.2);
    this.impactPool.spawnSlash(grp.position, this._tmpEuler, '#DE8CFF', 0.8, maxRadius * 1.05, 0.32, 11, 2.1);

    for (let p = 0; p < 28; p++) {
      const a = (p / 28) * Math.PI * 2 + Math.random() * 0.3;
      const spd = maxRadius * (1.2 + Math.random() * 1.4);
      this._tmpSpawnVel.set(Math.cos(a) * spd, 0.8 + Math.random() * 3.4, Math.sin(a) * spd);
      this.particlePool.emit({
        sprite: p % 3 === 0 ? 'chaos' : p % 4 === 0 ? 'starburst' : 'spark',
        pos: grp.position,
        vel: this._tmpSpawnVel,
        colorStart: '#E8A4FF',
        colorEnd: '#580C9E',
        glow: 2.1,
        sizeStart: p % 3 === 0 ? 0.68 : 0.36,
        sizeEnd: 0.08,
        life: 0.36 + Math.random() * 0.22,
        drag: 3.1,
        velocityStretch: p % 3 === 0 ? 0 : 0.12,
      });
      if (p % 2 === 0) {
        this.darkSmokePool.emit({
          sprite: 'smoke',
          pos: grp.position,
          vel: this._tmpSpawnVel.multiplyScalar(0.55),
          colorStart: '#4E1080',
          colorEnd: '#160328',
          glow: 1.0,
          sizeStart: 0.75,
          sizeEnd: maxRadius * 0.55,
          opacityStart: 0.72,
          life: life * 0.95,
          drag: 3.2,
        });
      }
    }

    const outerSphere = new THREE.Mesh(
      this.unitSphereGeo,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(0x8e24e8).multiplyScalar(1.45),
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
        depthWrite: false,
      }),
    );
    outerSphere.scale.setScalar(0.45);

    const innerVoid = new THREE.Mesh(
      this.unitSphereGeo,
      new THREE.MeshBasicMaterial({
        color: 0x200436,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      }),
    );
    innerVoid.scale.setScalar(0.8);

    const ring = new THREE.Mesh(
      this.ringGeo,
      new THREE.MeshBasicMaterial({
        color: 0xd07aff,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    ring.rotation.x = Math.PI * 0.5;
    ring.scale.setScalar(0.5);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.orbTex,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0.9,
      }),
    );
    halo.scale.setScalar(maxRadius * 0.85);

    const smokeSprites: THREE.Sprite[] = [];
    const smokeDirs: THREE.Vector3[] = [];
    for (let i = 0; i < smokeCount; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / smokeCount);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const dir = new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta),
        Math.abs(Math.cos(phi)) * 0.65 + 0.1,
        Math.sin(phi) * Math.sin(theta),
      ).normalize();

      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: i % 4 === 0 ? this.orbTex : this.smokeTex,
          transparent: true,
          depthWrite: false,
          blending: i % 4 === 0 ? THREE.AdditiveBlending : THREE.NormalBlending,
          opacity: 0.88,
        }),
      );
      sp.scale.setScalar(maxRadius * 0.34);
      grp.add(sp);
      smokeSprites.push(sp);
      smokeDirs.push(dir);
    }

    grp.add(outerSphere, innerVoid, ring, halo);
    this.group.add(grp);

    this.explosions.push({
      group: grp,
      outerSphere,
      innerVoid,
      ring,
      halo,
      smokeSprites,
      smokeDirs,
      age: 0,
      life,
      maxRadius,
    });
  }

  public startDrainBeam(id: string, targetId: string, duration: number): void {
    this.stopDrainBeam(id);

    const mainBeam = new RobloxBeam({
      texture: 'chaos',
      color0: '#F4C6FF',
      color1: '#7C1AE0',
      width0: 0.18,
      width1: 0.56,
      glow: 2.2,
      opacity: 0.95,
      segments: 16,
      textureSpeed: 5.0,
      textureRepeat: 2.8,
    });
    const tendrilBeam = new RobloxBeam({
      texture: 'lightning',
      color0: '#D880FF',
      color1: '#560CA8',
      width0: 0.14,
      width1: 0.42,
      glow: 1.9,
      opacity: 0.84,
      segments: 16,
      textureSpeed: 6.4,
      textureRepeat: 3.2,
    });

    const handOrb = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.orbTex,
        color: new THREE.Color('#E294FF').multiplyScalar(1.85),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        opacity: 0.92,
      }),
    );
    handOrb.scale.setScalar(0.75);

    const targetOrb = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.orbTex,
        color: new THREE.Color('#B448FF').multiplyScalar(1.85),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        opacity: 0.86,
      }),
    );
    targetOrb.scale.setScalar(0.95);

    this.group.add(mainBeam.mesh, tendrilBeam.mesh, handOrb, targetOrb);
    this.beams.set(id, {
      id,
      targetId,
      mainBeam,
      tendrilBeam,
      handOrb,
      targetOrb,
      elapsed: 0,
      duration,
      wispAccum: 0,
    });
  }

  public stopDrainBeam(id: string): void {
    const beam = this.beams.get(id);
    if (!beam) return;
    this.group.remove(beam.mainBeam.mesh, beam.tendrilBeam.mesh, beam.handOrb, beam.targetOrb);
    beam.mainBeam.dispose();
    beam.tendrilBeam.dispose();
    (beam.handOrb.material as THREE.Material).dispose();
    (beam.targetOrb.material as THREE.Material).dispose();
    this.beams.delete(id);
  }

  public updateDrainBeamTransform(
    id: string,
    dt: number,
    playerHandsPos: THREE.Vector3,
    targetPos: THREE.Vector3,
  ): void {
    const beam = this.beams.get(id);
    if (!beam) return;
    beam.elapsed += dt;
    const progress = THREE.MathUtils.clamp(beam.elapsed / Math.max(beam.duration, 0.1), 0, 1);
    const pulse = 1 + Math.sin(this.animTime * 16 + beam.elapsed * 3) * 0.16;
    const ramp = THREE.MathUtils.clamp(beam.elapsed / 0.25, 0.2, 1) * (0.75 + 0.55 * progress);

    this._tmpStart.copy(playerHandsPos);
    this._tmpEnd.set(targetPos.x, targetPos.y + 1.05, targetPos.z);
    this._tmpDir.copy(this._tmpEnd).sub(this._tmpStart).normalize();
    this._tmpSide.crossVectors(this._tmpDir, this._upAxis);
    if (this._tmpSide.lengthSq() < 1e-4) this._tmpSide.set(1, 0, 0);
    else this._tmpSide.normalize();

    const sway = Math.sin(this.animTime * 7.2) * 0.26;
    this._tmpCtrl0.lerpVectors(this._tmpStart, this._tmpEnd, 0.33).addScaledVector(this._tmpSide, sway);
    this._tmpCtrl1.lerpVectors(this._tmpStart, this._tmpEnd, 0.67).addScaledVector(this._tmpSide, -sway * 1.15);
    beam.mainBeam.width0 = 0.2 * pulse * ramp;
    beam.mainBeam.width1 = 0.54 * pulse * ramp;
    beam.mainBeam.updatePoints(this._tmpStart, this._tmpEnd, dt, this._tmpCtrl0, this._tmpCtrl1, 0.04);

    const sway2 = Math.cos(this.animTime * 9.8) * 0.34;
    this._tmpCtrl0.lerpVectors(this._tmpStart, this._tmpEnd, 0.33).addScaledVector(this._tmpSide, -sway2).y += 0.2;
    this._tmpCtrl1.lerpVectors(this._tmpStart, this._tmpEnd, 0.67).addScaledVector(this._tmpSide, sway2).y -= 0.16;
    beam.tendrilBeam.width0 = 0.14 * pulse * ramp;
    beam.tendrilBeam.width1 = 0.38 * pulse * ramp;
    beam.tendrilBeam.updatePoints(this._tmpStart, this._tmpEnd, dt, this._tmpCtrl0, this._tmpCtrl1, 0.1);

    beam.handOrb.position.copy(this._tmpStart);
    beam.handOrb.scale.setScalar(0.68 * ramp * pulse);

    beam.targetOrb.position.copy(this._tmpEnd);
    beam.targetOrb.scale.setScalar(0.92 * ramp * pulse);

    beam.wispAccum += dt;
    if (beam.wispAccum >= 0.032) {
      beam.wispAccum = 0;
      const u = Math.random();
      this._tmpWispOff.lerpVectors(this._tmpEnd, this._tmpStart, u);
      this._tmpWispOff.addScaledVector(this._tmpSide, (Math.random() - 0.5) * 0.28);
      this._tmpSpawnVel.copy(this._tmpDir).multiplyScalar(-3.4);
      this.particlePool.emit({
        sprite: Math.random() > 0.4 ? 'chaos' : 'spark',
        pos: this._tmpWispOff,
        vel: this._tmpSpawnVel,
        colorStart: '#F0B8FF',
        colorEnd: '#5A08B0',
        glow: 2.0,
        sizeStart: 0.28,
        sizeEnd: 0.06,
        life: 0.34,
        velocityStretch: 0.1,
      });
    }
  }

  public isAbsorbTendrilActive(id: string): boolean {
    return this.absorbTendrils.has(id);
  }

  public startAbsorbTendrils(id: string, targetId: string, duration: number): void {
    this.stopAbsorbTendrils(id);

    const strandBeams: RobloxBeam[] = [];
    for (let s = 0; s < 3; s++) {
      const b = new RobloxBeam({
        texture: s === 0 ? 'chaos' : 'lightning',
        color0: '#F4CCFF',
        color1: '#8E24F2',
        width0: s === 0 ? 0.3 : 0.22,
        width1: s === 0 ? 0.16 : 0.12,
        glow: 2.2,
        opacity: 0.94,
        segments: 14,
        textureSpeed: 5.5 + s * 0.9,
        textureRepeat: 2.4,
      });
      this.group.add(b.mesh);
      strandBeams.push(b);
    }

    const mkOrb = (scale: number, opacity: number) => {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.orbTex,
          color: new THREE.Color('#DC82FF').multiplyScalar(1.85),
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          toneMapped: false,
          opacity,
        }),
      );
      sp.scale.setScalar(scale);
      this.group.add(sp);
      return sp;
    };

    const chestOrb = mkOrb(0.9, 0.95);
    const leftHandOrb = mkOrb(0.84, 0.95);
    const rightHandOrb = mkOrb(0.84, 0.95);
    const sourceOrb = mkOrb(1.0, 0.88);

    this.absorbTendrils.set(id, {
      id,
      targetId,
      strandBeams,
      chestOrb,
      leftHandOrb,
      rightHandOrb,
      sourceOrb,
      elapsed: 0,
      duration,
      wispAccum: 0,
    });
  }

  public stopAbsorbTendrils(id: string): void {
    const t = this.absorbTendrils.get(id);
    if (!t) return;
    for (let i = 0; i < t.strandBeams.length; i++) {
      this.group.remove(t.strandBeams[i].mesh);
      t.strandBeams[i].dispose();
    }
    this.group.remove(t.chestOrb, t.leftHandOrb, t.rightHandOrb, t.sourceOrb);
    (t.chestOrb.material as THREE.Material).dispose();
    (t.leftHandOrb.material as THREE.Material).dispose();
    (t.rightHandOrb.material as THREE.Material).dispose();
    (t.sourceOrb.material as THREE.Material).dispose();
    this.absorbTendrils.delete(id);
  }

  public updateAbsorbTendrils(
    id: string,
    dt: number,
    agathaPos: THREE.Vector3,
    agathaYaw: number,
    attackerPos: THREE.Vector3,
  ): void {
    const t = this.absorbTendrils.get(id);
    if (!t) return;
    t.elapsed += dt;
    const progress = THREE.MathUtils.clamp(t.elapsed / Math.max(t.duration, 0.1), 0, 1);
    const ramp = THREE.MathUtils.clamp(t.elapsed / 0.18, 0.3, 1) * (progress > 0.85 ? (1 - progress) / 0.15 : 1);
    const pulse = 1 + Math.sin(this.animTime * 19 + t.elapsed * 4) * 0.18;

    const sinY = Math.sin(agathaYaw);
    const cosY = Math.cos(agathaYaw);
    const rightX = cosY;
    const rightZ = -sinY;
    const fwdX = -sinY;
    const fwdZ = -cosY;

    const chestPt = this._tmpStart.set(
      agathaPos.x + fwdX * 0.08,
      agathaPos.y + 1.18,
      agathaPos.z + fwdZ * 0.08,
    );
    const leftHandPt = this._tmpLeftHand.set(
      agathaPos.x - rightX * 0.82 + fwdX * 0.08,
      agathaPos.y + 1.24,
      agathaPos.z - rightZ * 0.82 + fwdZ * 0.08,
    );
    const rightHandPt = this._tmpRightHand.set(
      agathaPos.x + rightX * 0.82 + fwdX * 0.08,
      agathaPos.y + 1.24,
      agathaPos.z + rightZ * 0.82 + fwdZ * 0.08,
    );
    const sourcePt = this._tmpEnd.set(attackerPos.x, attackerPos.y + 1.1, attackerPos.z);

    const targets = [chestPt, leftHandPt, rightHandPt];
    for (let s = 0; s < 3; s++) {
      const dst = targets[s];
      const beam = t.strandBeams[s];
      beam.width0 = (s === 0 ? 0.3 : 0.22) * pulse * Math.max(0.25, ramp);
      beam.width1 = (s === 0 ? 0.16 : 0.12) * pulse * Math.max(0.25, ramp);
      beam.setOpacity(0.92 * ramp);
      const sway = Math.sin(this.animTime * 8.5 + s * 2.1) * 0.28;
      this._tmpCtrl0.lerpVectors(sourcePt, dst, 0.35);
      this._tmpCtrl0.x += rightX * sway;
      this._tmpCtrl0.z += rightZ * sway;
      this._tmpCtrl1.lerpVectors(sourcePt, dst, 0.7);
      this._tmpCtrl1.y += Math.cos(this.animTime * 7 + s) * 0.26;
      beam.updatePoints(sourcePt, dst, dt, this._tmpCtrl0, this._tmpCtrl1, 0.06);
    }

    t.chestOrb.position.copy(chestPt);
    t.chestOrb.scale.setScalar(0.82 * ramp * pulse);
    t.leftHandOrb.position.copy(leftHandPt);
    t.leftHandOrb.scale.setScalar(0.76 * ramp * pulse);
    t.rightHandOrb.position.copy(rightHandPt);
    t.rightHandOrb.scale.setScalar(0.76 * ramp * pulse);
    t.sourceOrb.position.copy(sourcePt);
    t.sourceOrb.scale.setScalar(0.95 * ramp * pulse);

    t.wispAccum += dt;
    if (t.wispAccum >= 0.03) {
      t.wispAccum = 0;
      const dst = targets[Math.floor(Math.random() * 3)];
      const u = Math.random();
      this._tmpWispOff.lerpVectors(sourcePt, dst, u);
      this._tmpSpawnVel.copy(dst).sub(sourcePt).normalize().multiplyScalar(3.6);
      this.particlePool.emit({
        sprite: Math.random() > 0.35 ? 'chaos' : 'spark',
        pos: this._tmpWispOff,
        vel: this._tmpSpawnVel,
        colorStart: '#F2C8FF',
        colorEnd: '#6A0EC0',
        glow: 2.1,
        sizeStart: 0.3,
        sizeEnd: 0.07,
        life: 0.3,
        velocityStretch: 0.1,
      });
    }
  }

  public startAbsorbDrain(casterId: string, duration = 4.0): void {
    this.stopAbsorbDrain(casterId);
    const casterAura = new AgathaBodyWitchAura(this.unitSphereGeo, this.auraTorusGeo, 0.96);
    this.group.add(casterAura.group);
    this.multiDrains.set(casterId, {
      casterId,
      duration,
      elapsed: 0,
      casterAura,
      casterSmokeAccum: 0,
      targets: new Map(),
    });
  }

  public addAbsorbDrainTarget(
    casterId: string,
    targetId: string,
    targetColorHex = '#FF4D4D',
  ): void {
    const session = this.multiDrains.get(casterId);
    if (!session) return;
    const existing = session.targets.get(targetId);
    if (existing) {
      existing.targetColorHex = targetColorHex;
      existing.plasmaBeam.setTargetColor(targetColorHex);
      existing.coreBeam.setTargetColor(targetColorHex);
      return;
    }

    const darkBeam = new AgathaSilkyBeam({
      mode: 'dark',
      width0: 0.88,
      width1: 1.16,
      segments: 34,
      opacity: 0.86,
    });

    const plasmaBeam = new AgathaSilkyBeam({
      mode: 'plasma',
      targetColor: targetColorHex,
      width0: 0.92,
      width1: 1.24,
      segments: 34,
      opacity: 0.95,
      glow: 1.48,
    });

    const coreBeam = new AgathaSilkyBeam({
      mode: 'core',
      targetColor: targetColorHex,
      width0: 0.44,
      width1: 0.58,
      segments: 34,
      opacity: 0.92,
      glow: 1.62,
    });

    const targetVortexA = new AgathaVortexBillboard({
      scale: 1.55,
      seed: 0.8,
      swirlSpeed: 2.8,
      coreColor: targetColorHex,
      midColor: targetColorHex,
      outerColor: targetColorHex,
      glow: 1.42,
      opacity: 0.92,
    });
    const targetVortexB = new AgathaVortexBillboard({
      scale: 1.9,
      seed: 4.1,
      swirlSpeed: -2.1,
      coreColor: targetColorHex,
      midColor: targetColorHex,
      outerColor: targetColorHex,
      glow: 1.25,
      opacity: 0.8,
    });
    const launchTipOrb = new AgathaVortexBillboard({
      scale: 0.95,
      seed: 2.2,
      swirlSpeed: 4.5,
      coreColor: '#FFF2FF',
      midColor: '#DC72FF',
      outerColor: '#7612DC',
      glow: 1.75,
      opacity: 0.95,
    });

    this.group.add(
      darkBeam.mesh,
      plasmaBeam.mesh,
      coreBeam.mesh,
      targetVortexA.mesh,
      targetVortexB.mesh,
      launchTipOrb.mesh,
    );
    session.targets.set(targetId, {
      targetId,
      targetColorHex,
      darkBeam,
      plasmaBeam,
      coreBeam,
      targetVortexA,
      targetVortexB,
      launchTipOrb,
      launchElapsed: 0,
      wispAccum: 0,
    });
  }

  public removeAbsorbDrainTarget(casterId: string, targetId: string): void {
    const session = this.multiDrains.get(casterId);
    if (!session) return;
    const entry = session.targets.get(targetId);
    if (!entry) return;
    this.group.remove(
      entry.darkBeam.mesh,
      entry.plasmaBeam.mesh,
      entry.coreBeam.mesh,
      entry.targetVortexA.mesh,
      entry.targetVortexB.mesh,
      entry.launchTipOrb.mesh,
    );
    entry.darkBeam.dispose();
    entry.plasmaBeam.dispose();
    entry.coreBeam.dispose();
    entry.targetVortexA.dispose();
    entry.targetVortexB.dispose();
    entry.launchTipOrb.dispose();
    session.targets.delete(targetId);
  }

  public stopAbsorbDrain(casterId: string): void {
    const session = this.multiDrains.get(casterId);
    if (!session) return;
    for (const targetId of Array.from(session.targets.keys())) {
      this.removeAbsorbDrainTarget(casterId, targetId);
    }
    this.group.remove(session.casterAura.group);
    session.casterAura.dispose();
    this.multiDrains.delete(casterId);
  }

  public updateAbsorbDrain(
    casterId: string,
    dt: number,
    agathaPos: THREE.Vector3,
    agathaYaw: number,
    targets: ReadonlyArray<{ id: string; pos: THREE.Vector3; colorHex?: string }>,
    overrideElapsed?: number,
    casterTorsoPos?: THREE.Vector3,
  ): void {
    const session = this.multiDrains.get(casterId);
    if (!session) return;
    const safeDt = Math.min(dt, 0.05);
    session.elapsed = overrideElapsed !== undefined ? overrideElapsed : session.elapsed + safeDt;
    const totalProgress = THREE.MathUtils.clamp(
      session.elapsed / Math.max(session.duration, 0.1),
      0,
      1,
    );
    const sinY = Math.sin(agathaYaw);
    const cosY = Math.cos(agathaYaw);
    const fwdX = -sinY;
    const fwdZ = -cosY;
    const rightX = cosY;
    const rightZ = -sinY;

    // Anchor squarely at Agatha's chest/torso (live world chest if available)
    const chestPt = casterTorsoPos
      ? this._tmpStart.set(
          casterTorsoPos.x + fwdX * 0.12,
          casterTorsoPos.y,
          casterTorsoPos.z + fwdZ * 0.12,
        )
      : this._tmpStart.set(
          agathaPos.x + fwdX * 0.16,
          agathaPos.y + 1.18,
          agathaPos.z + fwdZ * 0.16,
        );
    const fadeTail = totalProgress > 0.88 ? (1 - totalProgress) / 0.12 : 1;
    const casterScale = 1 + Math.min(0.32, targets.length * 0.08);

    session.casterAura.group.position.copy(chestPt);
    session.casterAura.update(this.animTime, casterScale, 0.92 * fadeTail);

    session.casterSmokeAccum += safeDt;
    if (session.casterSmokeAccum >= 0.036) {
      session.casterSmokeAccum = 0;
      const ang = Math.random() * Math.PI * 2;
      const rad = 0.25 + Math.random() * 0.55;
      this._tmpSpawnPos.set(
        chestPt.x + Math.cos(ang) * rad,
        chestPt.y + (Math.random() - 0.5) * 0.72,
        chestPt.z + Math.sin(ang) * rad,
      );
      this._tmpSpawnVel.set(
        Math.cos(ang) * (0.45 + Math.random() * 0.65),
        0.22 + Math.random() * 0.5,
        Math.sin(ang) * (0.45 + Math.random() * 0.65),
      );
      this.smoothSmokePool.emit(
        this._tmpSpawnPos,
        this._tmpSpawnVel,
        '#280446',
        1.0,
        0.55,
        1.15,
        0.48,
        0.48 * fadeTail,
        2.2,
      );
      this.stardustPool.emit(
        this._tmpSpawnPos,
        this._tmpSpawnVel.multiplyScalar(1.35),
        Math.random() > 0.35 ? '#F5CEFF' : '#D266FF',
        1.65,
        0.09,
        0.015,
        0.42,
        0.92 * fadeTail,
        1.8,
      );
    }

    const activeIds = new Set<string>();
    for (let i = 0; i < targets.length; i++) {
      const trg = targets[i];
      activeIds.add(trg.id);
      if (!session.targets.has(trg.id)) {
        this.addAbsorbDrainTarget(casterId, trg.id, trg.colorHex ?? '#FF4D4D');
      }
      const entry = session.targets.get(trg.id)!;
      if (trg.colorHex && trg.colorHex !== entry.targetColorHex) {
        entry.targetColorHex = trg.colorHex;
        entry.plasmaBeam.setTargetColor(trg.colorHex);
        entry.coreBeam.setTargetColor(trg.colorHex);
      }

      entry.launchElapsed += safeDt;
      // Clear visible beam launch shooting straight out of Agatha's torso to the target's torso (~0.38s)
      const shootRaw = THREE.MathUtils.clamp(entry.launchElapsed / 0.38, 0, 1);
      const shootT = 1 - Math.pow(1 - shootRaw, 2.2);

      const targetPt = this._tmpEnd.copy(trg.pos);
      this._tmpLaunchEnd.lerpVectors(chestPt, targetPt, Math.max(0.06, shootT));

      const sway = Math.sin(this.animTime * 5.2 + i * 1.9) * (0.2 * shootT);
      this._tmpCtrl0.lerpVectors(chestPt, this._tmpLaunchEnd, 0.33);
      this._tmpCtrl0.x += rightX * sway;
      this._tmpCtrl0.z += rightZ * sway;
      this._tmpCtrl0.y += Math.cos(this.animTime * 4.5 + i) * 0.14 * shootT;
      this._tmpCtrl1.lerpVectors(chestPt, this._tmpLaunchEnd, 0.67);
      this._tmpCtrl1.x -= rightX * sway * 0.85;
      this._tmpCtrl1.z -= rightZ * sway * 0.85;

      const globalPulse = 1 + Math.sin(this.animTime * 9.5 + i * 0.7) * 0.06;
      const beamScale = Math.max(0.32, fadeTail) * globalPulse;
      // Hold target color bold & clear at the beginning, then let Agatha's purple slowly overtake across the drain
      const takeover = THREE.MathUtils.smoothstep(totalProgress, 0.14, 0.94);

      entry.darkBeam.width0 = 0.86 * beamScale;
      entry.darkBeam.width1 = 1.14 * beamScale;
      entry.darkBeam.update(
        chestPt,
        this._tmpLaunchEnd,
        this.animTime,
        takeover,
        0.84 * fadeTail,
        this._tmpCtrl0,
        this._tmpCtrl1,
      );

      entry.plasmaBeam.width0 = 0.9 * beamScale;
      entry.plasmaBeam.width1 = 1.24 * beamScale;
      entry.plasmaBeam.update(
        chestPt,
        this._tmpLaunchEnd,
        this.animTime,
        takeover,
        0.95 * fadeTail,
        this._tmpCtrl0,
        this._tmpCtrl1,
      );

      entry.coreBeam.width0 = 0.42 * beamScale;
      entry.coreBeam.width1 = 0.56 * beamScale;
      entry.coreBeam.update(
        chestPt,
        this._tmpLaunchEnd,
        this.animTime,
        takeover,
        0.92 * fadeTail,
        this._tmpCtrl0,
        this._tmpCtrl1,
      );

      // Leading glowing energy spearhead while shooting out toward target
      const tipVis = shootRaw < 0.98 ? Math.sin(shootRaw * Math.PI) : 0;
      entry.launchTipOrb.mesh.visible = tipVis > 0.02;
      if (entry.launchTipOrb.mesh.visible) {
        entry.launchTipOrb.mesh.position.copy(this._tmpLaunchEnd);
        entry.launchTipOrb.update(this.animTime, 1.05 * beamScale, 0.95 * tipVis * fadeTail);
      }

      // Target torso power flare blooming cleanly once beam connects, vividly showing target's power color -> purple
      const connectBloom = THREE.MathUtils.smoothstep(shootT, 0.65, 1.0);
      entry.targetVortexA.mesh.visible = connectBloom > 0.01;
      entry.targetVortexB.mesh.visible = connectBloom > 0.01;
      if (connectBloom > 0.01) {
        this._tmpColor.set(entry.targetColorHex).lerp(this._tmpPurple, takeover);
        this._tmpColorCore.copy(this._tmpColor).lerp(this._tmpWhite, 0.28 + takeover * 0.25);
        this._tmpColorOuter.copy(this._tmpColor).multiplyScalar(0.55).lerp(this._tmpPurpleOuter, takeover);

        entry.targetVortexA.setColors(this._tmpColorCore, this._tmpColor, this._tmpColorOuter);
        entry.targetVortexB.setColors(this._tmpColor, this._tmpColorOuter, this._tmpColorOuter);

        entry.targetVortexA.mesh.position.copy(targetPt);
        entry.targetVortexB.mesh.position.copy(targetPt);
        entry.targetVortexA.update(
          this.animTime,
          1.48 * beamScale * connectBloom,
          0.9 * connectBloom * fadeTail,
        );
        entry.targetVortexB.update(
          this.animTime,
          1.85 * beamScale * connectBloom,
          0.76 * connectBloom * fadeTail,
        );
      }

      // Fine luminous stardust + soft dark smoke drifting from target -> Agatha along the beam
      entry.wispAccum += safeDt;
      if (entry.wispAccum >= 0.024) {
        entry.wispAccum = 0;
        const u = Math.random();
        this._tmpWispOff.lerpVectors(chestPt, this._tmpLaunchEnd, u);
        this._tmpWispOff.x += (Math.random() - 0.5) * 0.34;
        this._tmpWispOff.y += (Math.random() - 0.5) * 0.34;
        this._tmpWispOff.z += (Math.random() - 0.5) * 0.34;
        this._tmpSpawnVel.copy(chestPt).sub(this._tmpLaunchEnd).normalize().multiplyScalar(4.8);

        const splitAt = THREE.MathUtils.lerp(0.36, 1.04, takeover);
        const inPurpleZone = u < splitAt;
        this.stardustPool.emit(
          this._tmpWispOff,
          this._tmpSpawnVel,
          inPurpleZone ? '#E9A4FF' : entry.targetColorHex,
          inPurpleZone ? 1.6 : 1.35,
          0.095,
          0.015,
          0.34,
          0.92 * fadeTail,
          1.6,
        );
        if (Math.random() > 0.45 && u < 0.85) {
          this.smoothSmokePool.emit(
            this._tmpWispOff,
            this._tmpSpawnVel.multiplyScalar(0.6),
            '#1E0336',
            1.0,
            0.52,
            1.05,
            0.38,
            0.44 * fadeTail,
            2.4,
          );
        }
      }
    }

    for (const tid of Array.from(session.targets.keys())) {
      if (!activeIds.has(tid)) {
        this.removeAbsorbDrainTarget(casterId, tid);
      }
    }
  }

  public updateTelekinesisHandStream(
    active: boolean,
    upperHandPos: THREE.Vector3,
    lowerHandPos: THREE.Vector3,
    dt: number,
  ): void {
    this.tkStreamGroup.visible = active;
    if (!active) return;
    const pulse = 1 + Math.sin(this.animTime * 20) * 0.15;
    this._tmpMid.lerpVectors(upperHandPos, lowerHandPos, 0.5);
    this._tmpCtrl0.lerpVectors(upperHandPos, lowerHandPos, 0.32);
    this._tmpCtrl0.x += Math.sin(this.animTime * 11) * 0.04;
    this._tmpCtrl1.lerpVectors(upperHandPos, lowerHandPos, 0.68);
    this._tmpCtrl1.z += Math.cos(this.animTime * 12) * 0.04;

    this.tkMainBeam.width0 = 0.2 * pulse;
    this.tkMainBeam.width1 = 0.18 * pulse;
    this.tkMainBeam.updatePoints(upperHandPos, lowerHandPos, dt, this._tmpCtrl0, this._tmpCtrl1, 0.03);
    this.tkLightningBeam.width0 = 0.13 * pulse;
    this.tkLightningBeam.width1 = 0.12 * pulse;
    this.tkLightningBeam.updatePoints(upperHandPos, lowerHandPos, dt, this._tmpCtrl0, this._tmpCtrl1, 0.05);

    this.tkUpperOrb.position.copy(upperHandPos);
    this.tkUpperOrb.scale.setScalar(0.46 * pulse);
    this.tkLowerOrb.position.copy(lowerHandPos);
    this.tkLowerOrb.scale.setScalar(0.44 * pulse);

    this.tkWispAccum += dt;
    if (this.tkWispAccum >= 0.036) {
      this.tkWispAccum = 0;
      const u = Math.random();
      this._tmpWispOff.lerpVectors(lowerHandPos, upperHandPos, u);
      this._tmpSpawnVel.set(
        (Math.random() - 0.5) * 0.55,
        0.75 + Math.random() * 0.85,
        (Math.random() - 0.5) * 0.55,
      );
      this.particlePool.emit({
        sprite: Math.random() > 0.35 ? 'chaos' : 'spark',
        pos: this._tmpWispOff,
        vel: this._tmpSpawnVel,
        colorStart: '#FBB6FF',
        colorEnd: '#7B12D4',
        glow: 2.3,
        sizeStart: 0.22,
        sizeEnd: 0.05,
        life: 0.28,
      });
    }
  }

  public updateTelekinesisTargets(
    targets: ReadonlyArray<{ id: string; pos: THREE.Vector3 }>,
    dt: number,
  ): void {
    const activeIds = new Set<string>();
    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      activeIds.add(t.id);
      let fx = this.tkTargets.get(t.id);
      if (!fx) {
        const ring = new THREE.Mesh(
          this.ringGeo,
          new THREE.MeshBasicMaterial({
            color: 0xd06bff,
            transparent: true,
            opacity: 0.86,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        );
        ring.rotation.x = Math.PI * 0.5;
        ring.scale.setScalar(0.95);
        const aura = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.orbTex,
            color: new THREE.Color('#B848FF').multiplyScalar(1.7),
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            toneMapped: false,
            opacity: 0.62,
          }),
        );
        aura.scale.setScalar(1.6);
        this.group.add(ring, aura);
        fx = { ring, aura };
        this.tkTargets.set(t.id, fx);
      }
      fx.ring.position.set(t.pos.x, t.pos.y + 0.92, t.pos.z);
      fx.ring.rotation.z += dt * 4.2;
      fx.ring.scale.setScalar(0.92 + Math.sin(this.animTime * 9 + i) * 0.08);
      fx.aura.position.set(t.pos.x, t.pos.y + 1.05, t.pos.z);
    }

    for (const [id, fx] of this.tkTargets.entries()) {
      if (!activeIds.has(id)) {
        this.group.remove(fx.ring, fx.aura);
        (fx.ring.material as THREE.Material).dispose();
        (fx.aura.material as THREE.Material).dispose();
        this.tkTargets.delete(id);
      }
    }
  }

  public triggerTelekinesisSlamImpact(pos: THREE.Vector3): void {
    this.spawnSmokeExplosion(pos, 2.35, 0.48, 10);
  }

  public updateChargeAura(active: boolean, center: THREE.Vector3, progress: number): void {
    this.chargeGroup.visible = active;
    if (!active) return;
    this.chargeGroup.position.set(center.x, center.y + 1.05, center.z);
    const p = THREE.MathUtils.clamp(progress, 0, 1);
    const s = 0.4 + p * 1.35;
    this.chargeSphere.scale.setScalar(s);
    (this.chargeSphere.material as THREE.MeshBasicMaterial).opacity = 0.18 + p * 0.36;
    this.chargeRing.scale.setScalar(0.6 + p * 1.65);
    this.chargeRing.rotation.z += 0.14;
    (this.chargeRing.material as THREE.MeshBasicMaterial).opacity = 0.4 + p * 0.5;
  }

  public updateAbsorptionShield(active: boolean, playerPos: THREE.Vector3, safeDt: number): void {
    this.shieldGroup.visible = active;
    if (!active) return;
    this.shieldGroup.position.set(playerPos.x, playerPos.y + 1.05, playerPos.z);
    this.shieldBodyAura.update(this.animTime, 1.0, 0.95);

    // Ultra-fine glowing stardust motes & soft dark-violet wispy smoke (NO blocky squares or big dots!)
    this.shieldEmitAccum += safeDt;
    while (this.shieldEmitAccum >= 0.022) {
      this.shieldEmitAccum -= 0.022;
      const a = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.5) * Math.PI * 0.85;
      const r = 0.25 + Math.random() * 0.78;
      const cx = Math.cos(a) * Math.cos(phi);
      const cy = Math.sin(phi);
      const cz = Math.sin(a) * Math.cos(phi);
      this._tmpSpawnPos.set(
        playerPos.x + cx * r,
        playerPos.y + 1.08 + cy * r * 0.9,
        playerPos.z + cz * r,
      );

      this._tmpSpawnVel.set(
        cx * (0.65 + Math.random() * 0.95),
        cy * (0.55 + Math.random() * 0.8) + 0.28,
        cz * (0.65 + Math.random() * 0.95),
      );
      this.stardustPool.emit(
        this._tmpSpawnPos,
        this._tmpSpawnVel,
        Math.random() > 0.42 ? '#FFF0FF' : '#DE76FF',
        1.75,
        0.055 + Math.random() * 0.065,
        0.01,
        0.48 + Math.random() * 0.34,
        0.92,
        1.6,
      );

      if (Math.random() > 0.52) {
        this.smoothSmokePool.emit(
          this._tmpSpawnPos,
          this._tmpSpawnVel.multiplyScalar(0.5),
          '#270442',
          1.0,
          0.62,
          1.28,
          0.54,
          0.46,
          2.1,
        );
      }
    }
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    flightActive: boolean,
    targets: ReadonlyArray<CombatTargetProbe>,
    onBoltImpact: (center: THREE.Vector3, directTargetId: string | null) => void,
  ): void {
    const safeDt = Math.min(dt, 0.05);
    this.animTime += safeDt;
    this.particlePool.update(safeDt);
    this.darkSmokePool.update(safeDt);
    this.stardustPool.update(safeDt);
    this.smoothSmokePool.update(safeDt);
    this.impactPool.update(safeDt);

    // 1. Flight purple mist & energy trails around Agatha's legs & lower body
    if (flightActive) {
      this.flightEmitAccum += safeDt;
      while (this.flightEmitAccum >= 0.042) {
        this.flightEmitAccum -= 0.042;
        let p: MistParticle | null = null;
        for (let idx = 0; idx < this.flightMistPool.length; idx++) {
          if (!this.flightMistPool[idx].active) {
            p = this.flightMistPool[idx];
            break;
          }
        }
        if (p) {
          p.active = true;
          p.age = 0;
          p.life = 0.65 + Math.random() * 0.3;
          const angle = Math.random() * Math.PI * 2;
          const rad = 0.16 + Math.random() * 0.32;
          p.offset.set(
            Math.cos(angle) * rad,
            0.12 + Math.random() * 0.6,
            Math.sin(angle) * rad,
          );
          p.vel.set(
            Math.cos(angle) * 0.22,
            -0.3 + Math.random() * 0.22,
            Math.sin(angle) * 0.22,
          );
          p.startScale = 0.46 + Math.random() * 0.24;
          p.endScale = 0.95 + Math.random() * 0.32;
          p.maxOpacity = 0.62;
          p.sprite.position.copy(playerPos).add(p.offset);
          p.sprite.visible = true;

          this.particlePool.emit({
            sprite: Math.random() > 0.4 ? 'chaos' : 'spark',
            pos: p.sprite.position,
            vel: p.vel,
            colorStart: '#D878FF',
            colorEnd: '#520CA8',
            glow: 1.85,
            sizeStart: 0.26,
            sizeEnd: 0.06,
            life: 0.42,
          });
        }
      }
    } else {
      this.flightEmitAccum = 0;
    }

    for (const p of this.flightMistPool) {
      if (!p.active) continue;
      p.age += safeDt;
      if (p.age >= p.life) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }
      const t = p.age / p.life;
      p.offset.addScaledVector(p.vel, safeDt);
      p.sprite.position.copy(playerPos).add(p.offset);
      p.sprite.scale.setScalar(THREE.MathUtils.lerp(p.startScale, p.endScale, t));
      (p.sprite.material as THREE.SpriteMaterial).opacity =
        p.maxOpacity * Math.sin(t * Math.PI);
    }

    // 2. Pooled smoke sprites
    for (const p of this.smokePool) {
      if (!p.active) continue;
      p.age += safeDt;
      if (p.age >= p.life) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }
      const t = p.age / p.life;
      p.sprite.position.addScaledVector(p.vel, safeDt);
      p.vel.multiplyScalar(Math.exp(-3.2 * safeDt));
      p.sprite.scale.setScalar(THREE.MathUtils.lerp(p.startScale, p.endScale, t));
      (p.sprite.material as THREE.SpriteMaterial).opacity =
        p.maxOpacity * Math.sin(Math.min(1, t * 1.2) * Math.PI * 0.5) * (1 - t);
    }

    // 3. Purple Magic Bolts -> RobloxTrail + dark purple wisps + corrupted explosion
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.prevPos.copy(b.pos);
      b.age += safeDt;
      b.pos.addScaledVector(b.vel, safeDt);
      b.group.position.copy(b.pos);
      b.trail.update(safeDt, true, b.pos);

      b.trailAccum += safeDt;
      if (b.trailAccum >= 0.025) {
        b.trailAccum -= 0.025;
        this._tmpSpawnVel.set(
          (Math.random() - 0.5) * 0.8,
          0.2 + Math.random() * 0.55,
          (Math.random() - 0.5) * 0.8,
        );
        this.darkSmokePool.emit({
          sprite: 'smoke',
          pos: b.pos,
          vel: this._tmpSpawnVel,
          colorStart: '#4E0A86',
          colorEnd: '#19022C',
          glow: 1.0,
          sizeStart: 0.44,
          sizeEnd: 0.98,
          opacityStart: 0.65,
          life: 0.36,
        });
        this.particlePool.emit({
          sprite: 'chaos',
          pos: b.pos,
          vel: this._tmpSpawnVel,
          colorStart: '#EA9CFF',
          colorEnd: '#6A14BA',
          glow: 2.0,
          sizeStart: 0.28,
          sizeEnd: 0.06,
          life: 0.26,
        });
      }

      let hitTargetId: string | null = null;
      const blockedByWall = !hasLineOfSight(
        b.prevPos.x,
        b.prevPos.y,
        b.prevPos.z,
        b.pos.x,
        b.pos.y,
        b.pos.z,
      );
      if (blockedByWall) {
        b.pos.copy(b.prevPos);
      } else {
        this._tmpDir.copy(b.pos).sub(b.prevPos);
        const segLenSq = this._tmpDir.lengthSq();

        for (let k = 0; k < targets.length; k++) {
          const trg = targets[k];
          const cx = trg.position.x;
          const cy = trg.position.y + trg.height * 0.56;
          const cz = trg.position.z;
          let alpha = 1;
          if (segLenSq > 1e-6) {
            alpha = THREE.MathUtils.clamp(
              ((cx - b.prevPos.x) * this._tmpDir.x +
                (cy - b.prevPos.y) * this._tmpDir.y +
                (cz - b.prevPos.z) * this._tmpDir.z) /
                segLenSq,
              0,
              1,
            );
          }
          const px = b.prevPos.x + this._tmpDir.x * alpha;
          const py = b.prevPos.y + this._tmpDir.y * alpha;
          const pz = b.prevPos.z + this._tmpDir.z * alpha;
          const hitR = trg.radius + 0.42;
          if (
            (px - cx) * (px - cx) + (pz - cz) * (pz - cz) <= hitR * hitR &&
            Math.abs(py - cy) <= trg.height * 0.68
          ) {
            b.pos.set(px, py, pz);
            hitTargetId = trg.id;
            break;
          }
        }
      }

      if (blockedByWall || hitTargetId || b.age >= b.maxAge || b.pos.y <= 0.14) {
        this.spawnSmokeExplosion(b.pos, AGATHA_BOLT_SPLASH_RADIUS, 0.55, 14);
        onBoltImpact(b.pos, hitTargetId);
        this.group.remove(b.group);
        this.group.remove(b.trail.mesh);
        b.trail.dispose();
        (b.core.material as THREE.Material).dispose();
        (b.halo.material as THREE.Material).dispose();
        (b.smokeAura.material as THREE.Material).dispose();
        this.bolts.splice(i, 1);
      }
    }

    // 4. Expanding Purple Corrupted Smoke & Chaos Explosions
    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const exp = this.explosions[i];
      exp.age += safeDt;
      const t = THREE.MathUtils.clamp(exp.age / exp.life, 0, 1);
      const easeOut = 1 - Math.pow(1 - t, 3);
      const radiusNow = THREE.MathUtils.lerp(0.45, exp.maxRadius, easeOut);
      const fade = t < 0.58 ? 1 : (1 - t) / 0.42;

      exp.outerSphere.scale.setScalar(radiusNow);
      (exp.outerSphere.material as THREE.MeshBasicMaterial).opacity = 0.44 * fade;
      exp.innerVoid.scale.setScalar(
        Math.max(0.1, t < 0.25 ? THREE.MathUtils.lerp(0.4, 1.4, t / 0.25) : 1.4 * fade),
      );
      (exp.innerVoid.material as THREE.MeshBasicMaterial).opacity = 0.85 * fade;
      exp.ring.scale.setScalar(radiusNow * 1.05);
      (exp.ring.material as THREE.MeshBasicMaterial).opacity = 0.85 * fade;
      exp.halo.scale.setScalar(THREE.MathUtils.lerp(1.5, exp.maxRadius * 1.45, easeOut));
      (exp.halo.material as THREE.SpriteMaterial).opacity = 0.82 * fade;

      for (let s = 0; s < exp.smokeSprites.length; s++) {
        exp.smokeSprites[s].position
          .copy(exp.smokeDirs[s])
          .multiplyScalar(radiusNow * 0.86);
        exp.smokeSprites[s].scale.setScalar(
          exp.maxRadius * (0.28 + easeOut * 0.28) * (1 - t * 0.35),
        );
        (exp.smokeSprites[s].material as THREE.SpriteMaterial).opacity = 0.85 * fade;
      }

      if (exp.age >= exp.life) {
        this.group.remove(exp.group);
        exp.group.traverse((obj) => {
          if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite) {
            (obj.material as THREE.Material).dispose();
          }
        });
        this.explosions.splice(i, 1);
      }
    }
  }

  public clearAll(): void {
    this.shieldGroup.visible = false;
    this.chargeGroup.visible = false;
    this.tkStreamGroup.visible = false;
    this.particlePool.clear();
    this.darkSmokePool.clear();
    this.stardustPool.clear();
    this.smoothSmokePool.clear();
    this.impactPool.clear();

    for (const id of Array.from(this.beams.keys())) {
      this.stopDrainBeam(id);
    }
    for (const id of Array.from(this.absorbTendrils.keys())) {
      this.stopAbsorbTendrils(id);
    }
    for (const cid of Array.from(this.multiDrains.keys())) {
      this.stopAbsorbDrain(cid);
    }
    for (const [id, fx] of this.tkTargets.entries()) {
      this.group.remove(fx.ring, fx.aura);
      (fx.ring.material as THREE.Material).dispose();
      (fx.aura.material as THREE.Material).dispose();
      this.tkTargets.delete(id);
    }

    for (const b of this.bolts) {
      this.group.remove(b.group);
      this.group.remove(b.trail.mesh);
      b.trail.dispose();
      (b.core.material as THREE.Material).dispose();
      (b.halo.material as THREE.Material).dispose();
      (b.smokeAura.material as THREE.Material).dispose();
    }
    this.bolts.length = 0;

    for (const exp of this.explosions) {
      this.group.remove(exp.group);
      exp.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite) {
          (obj.material as THREE.Material).dispose();
        }
      });
    }
    this.explosions.length = 0;

    for (const p of this.flightMistPool) {
      p.active = false;
      p.sprite.visible = false;
    }
    for (const p of this.smokePool) {
      p.active = false;
      p.sprite.visible = false;
    }
  }

  public dispose(): void {
    this.clearAll();
    this.particlePool.dispose();
    this.darkSmokePool.dispose();
    this.stardustPool.dispose();
    this.smoothSmokePool.dispose();
    this.impactPool.dispose();
    this.tkMainBeam.dispose();
    this.tkLightningBeam.dispose();
    (this.tkUpperOrb.material as THREE.Material).dispose();
    (this.tkLowerOrb.material as THREE.Material).dispose();
    for (const p of this.flightMistPool) (p.sprite.material as THREE.Material).dispose();
    for (const p of this.smokePool) (p.sprite.material as THREE.Material).dispose();
    this.shieldBodyAura.dispose();
    (this.chargeSphere.material as THREE.Material).dispose();
    (this.chargeRing.material as THREE.Material).dispose();
    this.unitSphereGeo.dispose();
    this.auraTorusGeo.dispose();
    this.boltGeo.dispose();
    this.ringGeo.dispose();
    this.beamCylGeo.dispose();
  }
}
