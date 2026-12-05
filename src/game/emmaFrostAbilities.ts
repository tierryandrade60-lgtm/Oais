import * as THREE from 'three';
import { CombatTargetProbe } from './scarletWitchAbilities';
import {
  RobloxBeam,
  RobloxImpactMeshPool,
  RobloxParticlePool,
  RobloxTrail,
  getAnamorphicFlareTexture,
} from './robloxVfxCore';

const softPsychicTexCache = new Map<string, THREE.CanvasTexture>();
let cachedWhiteBurstTex: THREE.CanvasTexture | null = null;
let cachedTelepathicWaveTex: THREE.CanvasTexture | null = null;

function createSoftPsychicTex(rgbaCore: string, rgbaEdge: string): THREE.CanvasTexture {
  const key = `${rgbaCore}|${rgbaEdge}`;
  const cached = softPsychicTexCache.get(key);
  if (cached) return cached;
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size * 0.5;
  const g = ctx.createRadialGradient(half, half, 2, half, half, half);
  g.addColorStop(0, rgbaCore);
  g.addColorStop(0.45, rgbaEdge);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  softPsychicTexCache.set(key, tex);
  return tex;
}

/**
 * Crisp white comic/cartoon starburst impact ("💥" shape in crisp icy-white)
 * displayed around a target's head on Mental Attack impact.
 */
function createWhiteCartoonExplosionTex(): THREE.CanvasTexture {
  if (cachedWhiteBurstTex) return cachedWhiteBurstTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size * 0.5;
  const cy = size * 0.5;

  const bg = ctx.createRadialGradient(cx, cy, 4, cx, cy, 56);
  bg.addColorStop(0, 'rgba(255,255,255,0.95)');
  bg.addColorStop(0.55, 'rgba(220,245,255,0.45)');
  bg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  const spikes = 12;
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? 54 : 24 + (i % 4) * 3;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#C9EDFF';
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedWhiteBurstTex = tex;
  return tex;
}

/**
 * Circular rippling light-blue / white telepathic wave ring texture.
 */
function createTelepathicWaveRingTex(): THREE.CanvasTexture {
  if (cachedTelepathicWaveTex) return cachedTelepathicWaveTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const g = ctx.createRadialGradient(cx, cy, 18, cx, cy, 62);
  g.addColorStop(0.0, 'rgba(255,255,255,0)');
  g.addColorStop(0.55, 'rgba(175,232,255,0.18)');
  g.addColorStop(0.76, 'rgba(225,248,255,0.92)');
  g.addColorStop(0.88, 'rgba(255,255,255,0.98)');
  g.addColorStop(0.96, 'rgba(155,224,255,0.35)');
  g.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedTelepathicWaveTex = tex;
  return tex;
}

interface MentalWindBolt {
  sprite: THREE.Sprite;
  trail: RobloxTrail;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  targetPos: THREE.Vector3;
  targetId: string | null;
  age: number;
  maxAge: number;
  emitAccum: number;
  onArrive: () => void;
}

interface HeadStarburst {
  sprite: THREE.Sprite;
  age: number;
  life: number;
}

interface DiamondProjectile {
  mesh: THREE.Mesh;
  halo: THREE.Sprite;
  trail: RobloxTrail;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  emitAccum: number;
  hitIds: Set<string>;
}

interface TelepathicWaveRing {
  sprite: THREE.Sprite;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  life: number;
  emitAccum: number;
}

interface PsychicCrestProng {
  geo: THREE.BufferGeometry;
  mat: THREE.ShaderMaterial;
  mesh: THREE.Mesh;
  baseScale: number;
  phase: number;
}

function buildPsychicProngGeometry(
  points: THREE.Vector3[],
  baseWidth: number,
  tipWidth: number,
  segments = 16,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const crossAngles = [0, Math.PI / 3, (Math.PI * 2) / 3];
  const vertsPerRibbon = (segments + 1) * 2;
  const totalVerts = crossAngles.length * vertsPerRibbon;
  const positions = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const baseSide = new THREE.Vector3();
  const baseFwd = new THREE.Vector3(0, 0, 1);
  const altFwd = new THREE.Vector3(1, 0, 0);
  const orthoSide = new THREE.Vector3();
  const rotatedSide = new THREE.Vector3();

  for (let r = 0; r < crossAngles.length; r++) {
    const angle = crossAngles[r];
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const vOff = r * vertsPerRibbon;

    for (let i = 0; i <= segments; i++) {
      const u = i / segments;
      curve.getPoint(u, pt);
      curve.getTangent(u, tan).normalize();

      // Build stable frame perpendicular to prong tangent
      const ref = Math.abs(tan.dot(baseFwd)) > 0.92 ? altFwd : baseFwd;
      baseSide.crossVectors(tan, ref).normalize();
      orthoSide.crossVectors(tan, baseSide).normalize();
      rotatedSide
        .copy(baseSide)
        .multiplyScalar(cosA)
        .addScaledVector(orthoSide, sinA)
        .normalize();

      // Organic bulge slightly above root, then smooth needle taper
      const taper =
        u < 0.16
          ? THREE.MathUtils.lerp(baseWidth * 0.85, baseWidth, u / 0.16)
          : THREE.MathUtils.lerp(
              baseWidth,
              tipWidth,
              Math.pow((u - 0.16) / 0.84, 0.85),
            );
      const halfW = taper * 0.5;

      const idx0 = (vOff + i * 2) * 3;
      positions[idx0] = pt.x - rotatedSide.x * halfW;
      positions[idx0 + 1] = pt.y - rotatedSide.y * halfW;
      positions[idx0 + 2] = pt.z - rotatedSide.z * halfW;

      positions[idx0 + 3] = pt.x + rotatedSide.x * halfW;
      positions[idx0 + 4] = pt.y + rotatedSide.y * halfW;
      positions[idx0 + 5] = pt.z + rotatedSide.z * halfW;

      const uvIdx = (vOff + i * 2) * 2;
      uvs[uvIdx] = u;
      uvs[uvIdx + 1] = 0;
      uvs[uvIdx + 2] = u;
      uvs[uvIdx + 3] = 1;
    }

    for (let i = 0; i < segments; i++) {
      const a = vOff + i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Radiant white/ice-blue psychic forehead glow & upward-arching curved tendrils
 * shown on Emma Frost (default + White Queen) in the character selector & when using abilities.
 */
export class EmmaIdleForeheadRings {
  public readonly group = new THREE.Group();
  private readonly crestPivot = new THREE.Group();
  private readonly prongs: PsychicCrestProng[] = [];
  private readonly coreGlow: THREE.Sprite;
  private readonly coreHot: THREE.Sprite;
  private readonly coreFlare: THREE.Sprite;
  private readonly spriteMats: THREE.SpriteMaterial[] = [];

  private blend = 0;
  private time = 0;

  private readonly _tmpFwd = new THREE.Vector3();
  private readonly _tmpUp = new THREE.Vector3();
  private readonly _tmpRight = new THREE.Vector3();
  private readonly _tmpMat4 = new THREE.Matrix4();

  constructor(_ringCount = 5) {
    this.group.visible = false;
    this.group.add(this.crestPivot);

    const outerTex = createSoftPsychicTex('rgba(255,255,255,1.0)', 'rgba(130,220,255,0.58)');
    const innerTex = createSoftPsychicTex('rgba(255,255,255,1.0)', 'rgba(218,246,255,0.88)');
    const flareTex = getAnamorphicFlareTexture();

    const coreGlowMat = new THREE.SpriteMaterial({
      map: outerTex,
      color: new THREE.Color(0xc8f0ff).multiplyScalar(1.65),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const coreHotMat = new THREE.SpriteMaterial({
      map: innerTex,
      color: new THREE.Color(0xffffff).multiplyScalar(2.15),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const coreFlareMat = new THREE.SpriteMaterial({
      map: flareTex,
      color: new THREE.Color(0xe6f8ff).multiplyScalar(1.85),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.spriteMats.push(coreGlowMat, coreHotMat, coreFlareMat);

    this.coreGlow = new THREE.Sprite(coreGlowMat);
    this.coreGlow.position.set(0, 0.015, 0.015);
    this.coreGlow.scale.setScalar(0.32);

    this.coreHot = new THREE.Sprite(coreHotMat);
    this.coreHot.position.set(0, 0.015, 0.025);
    this.coreHot.scale.setScalar(0.19);

    this.coreFlare = new THREE.Sprite(coreFlareMat);
    this.coreFlare.position.set(0, 0.015, 0.02);
    this.coreFlare.scale.set(0.34, 0.14, 1);

    this.crestPivot.add(this.coreGlow, this.coreHot, this.coreFlare);

    // 5 curved psychic crest tendrils matching the luminous crown silhouette
    const prongSpecs: Array<{
      points: THREE.Vector3[];
      baseW: number;
      tipW: number;
      coreBoost: number;
      phase: number;
    }> = [
      // 1. Tall central curving spire rising cleanly above her crown
      {
        points: [
          new THREE.Vector3(0.0, 0.01, 0.01),
          new THREE.Vector3(-0.022, 0.14, 0.02),
          new THREE.Vector3(0.028, 0.29, 0.03),
          new THREE.Vector3(-0.008, 0.44, 0.015),
        ],
        baseW: 0.092,
        tipW: 0.008,
        coreBoost: 1.0,
        phase: 0.0,
      },
      // 2. Left sweeping outward-curving prong
      {
        points: [
          new THREE.Vector3(-0.015, 0.015, 0.01),
          new THREE.Vector3(-0.095, 0.11, 0.015),
          new THREE.Vector3(-0.185, 0.21, 0.02),
          new THREE.Vector3(-0.255, 0.295, 0.005),
        ],
        baseW: 0.076,
        tipW: 0.006,
        coreBoost: 0.94,
        phase: 1.4,
      },
      // 3. Right sweeping outward-curving prong
      {
        points: [
          new THREE.Vector3(0.015, 0.015, 0.01),
          new THREE.Vector3(0.105, 0.115, 0.015),
          new THREE.Vector3(0.195, 0.22, 0.02),
          new THREE.Vector3(0.265, 0.305, 0.005),
        ],
        baseW: 0.076,
        tipW: 0.006,
        coreBoost: 0.94,
        phase: 2.7,
      },
      // 4. Inner-left delicate wispy psychic filament
      {
        points: [
          new THREE.Vector3(-0.01, 0.02, 0.012),
          new THREE.Vector3(-0.058, 0.11, 0.02),
          new THREE.Vector3(-0.088, 0.21, 0.015),
          new THREE.Vector3(-0.115, 0.275, 0.005),
        ],
        baseW: 0.048,
        tipW: 0.005,
        coreBoost: 0.78,
        phase: 3.9,
      },
      // 5. Inner-right delicate wispy psychic filament
      {
        points: [
          new THREE.Vector3(0.01, 0.02, 0.012),
          new THREE.Vector3(0.056, 0.105, 0.02),
          new THREE.Vector3(0.082, 0.195, 0.015),
          new THREE.Vector3(0.102, 0.26, 0.005),
        ],
        baseW: 0.048,
        tipW: 0.005,
        coreBoost: 0.78,
        phase: 5.1,
      },
    ];

    for (const spec of prongSpecs) {
      const geo = buildPsychicProngGeometry(spec.points, spec.baseW, spec.tipW, 16);
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0 },
          uPhase: { value: spec.phase },
          uBoost: { value: spec.coreBoost },
        },
        vertexShader: /* glsl */ `
          uniform float uTime;
          uniform float uPhase;
          varying vec2 vUv;
          void main() {
            vUv = uv;
            vec3 pos = position;
            float swayAmt = pow(uv.x, 1.35) * 0.016;
            pos.x += sin(uTime * 5.2 + uv.x * 4.5 + uPhase) * swayAmt;
            pos.z += cos(uTime * 4.4 + uv.x * 3.8 + uPhase) * swayAmt * 0.6;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uOpacity;
          uniform float uPhase;
          uniform float uBoost;
          varying vec2 vUv;

          void main() {
            float u = vUv.x;
            float centerDist = abs(vUv.y - 0.5) * 2.0;

            float spine = pow(max(0.0, 1.0 - centerDist), 1.75);
            float halo = pow(max(0.0, 1.0 - centerDist), 0.75) * 0.55;

            float flowA = 0.78 + 0.22 * sin(u * 12.0 - uTime * 7.8 + uPhase);
            float flowB = 0.84 + 0.16 * cos(u * 21.0 - uTime * 11.4 + uPhase * 1.7);
            float lenEnv = smoothstep(0.0, 0.08, u) * pow(max(0.0, 1.0 - u), 0.72);
            float baseGlow = exp(-u * 5.5) * 0.65;

            float intensity = (spine * 1.15 + halo * 0.62 + baseGlow * spine) * flowA * flowB;
            float alpha = clamp((spine * 0.9 + halo * 0.55) * lenEnv * uOpacity * uBoost, 0.0, 1.0);
            if (alpha <= 0.004) discard;

            vec3 iceBlue = vec3(0.56, 0.87, 1.0);
            vec3 whiteCore = vec3(1.0, 1.0, 1.0);
            vec3 col = mix(iceBlue, whiteCore, clamp(spine * 0.92 + baseGlow * 0.5, 0.0, 1.0));
            col *= (1.45 + intensity * 0.85) * uBoost;
            gl_FragColor = vec4(col, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 7;
      this.crestPivot.add(mesh);
      this.prongs.push({
        geo,
        mat,
        mesh,
        baseScale: 1,
        phase: spec.phase,
      });
    }
  }

  public update(
    dt: number,
    active: boolean,
    foreheadPos: THREE.Vector3,
    foreheadForward: THREE.Vector3,
    headUp?: THREE.Vector3,
  ): void {
    const safeDt = Math.min(dt, 0.05);
    this.time += safeDt;

    const rate = active ? 16 : 6.5;
    this.blend = THREE.MathUtils.damp(this.blend, active ? 1 : 0, rate, safeDt);
    if (!active && this.blend < 0.01) {
      this.blend = 0;
      this.group.visible = false;
      return;
    }

    this.group.visible = true;
    this.group.position.copy(foreheadPos);

    this._tmpFwd.copy(foreheadForward);
    if (this._tmpFwd.lengthSq() < 1e-5) this._tmpFwd.set(0, 0, -1);
    else this._tmpFwd.normalize();

    if (headUp && headUp.lengthSq() > 1e-5) {
      this._tmpUp.copy(headUp).normalize();
    } else {
      this._tmpUp.set(0, 1, 0);
    }

    // Build right-handed basis (+Z out of forehead, +Y up along head, +X right)
    this._tmpRight.crossVectors(this._tmpUp, this._tmpFwd);
    if (this._tmpRight.lengthSq() < 1e-5) {
      this._tmpRight.set(1, 0, 0);
    } else {
      this._tmpRight.normalize();
    }
    this._tmpUp.crossVectors(this._tmpFwd, this._tmpRight).normalize();

    this._tmpMat4.makeBasis(this._tmpRight, this._tmpUp, this._tmpFwd);
    this.crestPivot.quaternion.setFromRotationMatrix(this._tmpMat4);

    const pulse = 1 + Math.sin(this.time * 6.5) * 0.065 + Math.cos(this.time * 11.2) * 0.03;
    const grow = 0.72 + 0.28 * this.blend;
    this.crestPivot.scale.setScalar(grow);

    this.coreGlow.scale.setScalar(0.32 * pulse);
    this.spriteMats[0].opacity = 0.88 * this.blend;

    this.coreHot.scale.setScalar(0.2 * (1 + Math.sin(this.time * 9.5) * 0.08));
    this.spriteMats[1].opacity = 0.98 * this.blend;

    this.coreFlare.scale.set(0.36 * pulse, 0.14 * pulse, 1);
    this.spriteMats[2].opacity = 0.72 * this.blend;

    for (let i = 0; i < this.prongs.length; i++) {
      const p = this.prongs[i];
      p.mat.uniforms.uTime.value = this.time;
      p.mat.uniforms.uOpacity.value = 0.94 * this.blend;
      const breath = 1 + Math.sin(this.time * 5.8 + p.phase) * 0.055;
      p.mesh.scale.set(1, breath, 1);
    }
  }

  public clear(): void {
    this.blend = 0;
    this.group.visible = false;
  }

  public dispose(): void {
    this.clear();
    for (const m of this.spriteMats) m.dispose();
    for (const p of this.prongs) {
      p.geo.dispose();
      p.mat.dispose();
    }
  }
}

export class EmmaFrostVfxSystem {
  public readonly group = new THREE.Group();

  private readonly psychicWispTex: THREE.CanvasTexture;
  private readonly whiteBurstTex: THREE.CanvasTexture;
  private readonly waveRingTex: THREE.CanvasTexture;

  private readonly diamondGeo = new THREE.OctahedronGeometry(0.18, 0);

  private readonly particlePool = new RobloxParticlePool(180, THREE.AdditiveBlending, 5);
  private readonly impactPool = new RobloxImpactMeshPool(10, 14);

  // Mind Control connecting psychic RobloxBeams between Emma forehead & target head
  private readonly mcBeamGroup = new THREE.Group();
  private readonly mcBeamMain: RobloxBeam;
  private readonly mcBeamPsi: RobloxBeam;
  private readonly mcOriginFlare: THREE.Sprite;
  private readonly mcTargetFlare: THREE.Sprite;
  private mcBeamActive = false;
  private mcEmitAccum = 0;
  private time = 0;

  private readonly mentalBolts: MentalWindBolt[] = [];
  private readonly starbursts: HeadStarburst[] = [];
  private readonly diamondProjectiles: DiamondProjectile[] = [];
  private readonly waveRings: TelepathicWaveRing[] = [];

  private readonly _tmpVec = new THREE.Vector3();
  private readonly _tmpDir = new THREE.Vector3();
  private readonly _tmpCtrl0 = new THREE.Vector3();
  private readonly _tmpCtrl1 = new THREE.Vector3();
  private readonly _tmpSpawnPos = new THREE.Vector3();
  private readonly _tmpSpawnVel = new THREE.Vector3();
  private readonly _tmpEuler = new THREE.Euler();

  constructor() {
    this.psychicWispTex = createSoftPsychicTex(
      'rgba(255,255,255,0.96)',
      'rgba(170,228,255,0.52)',
    );
    this.whiteBurstTex = createWhiteCartoonExplosionTex();
    this.waveRingTex = createTelepathicWaveRingTex();

    this.group.add(this.particlePool.mesh, this.impactPool.group);

    this.mcBeamMain = new RobloxBeam({
      texture: 'energy',
      color0: '#FFFFFF',
      color1: '#9CE4FF',
      width0: 0.085,
      width1: 0.14,
      glow: 2.25,
      opacity: 0.95,
      segments: 16,
      textureSpeed: 4.8,
      textureRepeat: 2.6,
    });
    this.mcBeamPsi = new RobloxBeam({
      texture: 'lightning',
      color0: '#E6F8FF',
      color1: '#6AD8FF',
      width0: 0.16,
      width1: 0.22,
      glow: 1.85,
      opacity: 0.72,
      segments: 16,
      textureSpeed: 6.4,
      textureRepeat: 2.2,
    });

    this.mcOriginFlare = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.psychicWispTex,
        color: new THREE.Color(0xe6f8ff).multiplyScalar(1.85),
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.mcOriginFlare.scale.setScalar(0.45);

    this.mcTargetFlare = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.psychicWispTex,
        color: new THREE.Color(0xbceeff).multiplyScalar(1.95),
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.mcTargetFlare.scale.setScalar(0.75);

    this.mcBeamGroup.add(
      this.mcBeamMain.mesh,
      this.mcBeamPsi.mesh,
      this.mcOriginFlare,
      this.mcTargetFlare,
    );
    this.mcBeamGroup.visible = false;
    this.group.add(this.mcBeamGroup);
  }

  public setMindControlBeam(
    active: boolean,
    fromForeheadPos?: THREE.Vector3,
    toTargetHeadPos?: THREE.Vector3,
  ): void {
    this.mcBeamActive = active;
    this.mcBeamGroup.visible = active;
    if (!active || !fromForeheadPos || !toTargetHeadPos) {
      this.mcEmitAccum = 0;
      return;
    }

    const pulse = 1 + Math.sin(this.time * 24) * 0.14;
    this.mcOriginFlare.position.copy(fromForeheadPos);
    this.mcOriginFlare.scale.setScalar(0.45 * pulse);

    this.mcTargetFlare.position.copy(toTargetHeadPos);
    this.mcTargetFlare.scale.setScalar(0.78 * pulse);

    // Subtle psychic wave arc between Emma's forehead and target head
    this._tmpCtrl0.lerpVectors(fromForeheadPos, toTargetHeadPos, 0.33);
    this._tmpCtrl0.y += 0.28 + Math.sin(this.time * 7) * 0.12;
    this._tmpCtrl0.x += Math.cos(this.time * 5.2) * 0.14;

    this._tmpCtrl1.lerpVectors(fromForeheadPos, toTargetHeadPos, 0.67);
    this._tmpCtrl1.y += 0.22 + Math.cos(this.time * 6.5) * 0.12;
    this._tmpCtrl1.z += Math.sin(this.time * 5.8) * 0.14;

    this.mcBeamMain.updatePoints(
      fromForeheadPos,
      toTargetHeadPos,
      0.016,
      this._tmpCtrl0,
      this._tmpCtrl1,
      0.03,
    );
    this.mcBeamPsi.updatePoints(
      fromForeheadPos,
      toTargetHeadPos,
      0.016,
      this._tmpCtrl0,
      this._tmpCtrl1,
      0.09,
    );

    this.mcEmitAccum += 0.016 * 22;
    while (this.mcEmitAccum >= 1) {
      this.mcEmitAccum -= 1;
      const frac = Math.random();
      this._tmpSpawnPos.lerpVectors(fromForeheadPos, toTargetHeadPos, frac);
      this._tmpSpawnPos.y += Math.sin(frac * Math.PI) * 0.25 + (Math.random() - 0.5) * 0.18;
      this._tmpSpawnVel.set(
        (Math.random() - 0.5) * 0.9,
        0.5 + Math.random() * 0.8,
        (Math.random() - 0.5) * 0.9,
      );
      this.particlePool.emit({
        sprite: Math.random() > 0.4 ? 'diamond' : 'spark',
        pos: this._tmpSpawnPos,
        vel: this._tmpSpawnVel,
        life: 0.32 + Math.random() * 0.16,
        sizeStart: 0.2,
        sizeEnd: 0.03,
        colorStart: '#FFFFFF',
        colorEnd: '#8BE2FF',
        glow: 1.95,
        opacityStart: 0.92,
      });
    }
  }

  public spawnMentalAttack(
    foreheadPos: THREE.Vector3,
    targetHeadPos: THREE.Vector3,
    targetId: string | null,
    onArrive: () => void,
  ): void {
    const mat = new THREE.SpriteMaterial({
      map: this.psychicWispTex,
      color: new THREE.Color(0xffffff).multiplyScalar(1.8),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.95,
      toneMapped: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.position.copy(foreheadPos);
    sp.scale.set(0.72, 0.38, 1);
    this.group.add(sp);

    const trail = new RobloxTrail({
      maxPoints: 16,
      width: 0.34,
      colorStart: '#FFFFFF',
      colorEnd: '#8CE2FF',
      glow: 2.05,
      opacity: 0.9,
      lifetime: 0.22,
      texture: 'energy',
    });
    trail.reset(foreheadPos);
    this.group.add(trail.mesh);

    const dir = this._tmpDir.copy(targetHeadPos).sub(foreheadPos);
    if (dir.lengthSq() < 0.001) dir.set(0, 0, -1);
    else dir.normalize();

    this.mentalBolts.push({
      sprite: sp,
      trail,
      pos: foreheadPos.clone(),
      vel: dir.clone().multiplyScalar(32),
      targetPos: targetHeadPos.clone(),
      targetId,
      age: 0,
      maxAge: 0.65,
      emitAccum: 0,
      onArrive,
    });
  }

  public spawnMentalHeadExplosion(headPos: THREE.Vector3): void {
    const mat = new THREE.SpriteMaterial({
      map: this.whiteBurstTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      opacity: 1,
      toneMapped: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.position.copy(headPos);
    sp.scale.setScalar(1.35);
    this.group.add(sp);
    this.starbursts.push({
      sprite: sp,
      age: 0,
      life: 0.38,
    });

    this.impactPool.spawnShockRing(headPos, '#BCEEFF', 0.35, 2.15, 0.85, 0.3, 2.05);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.random() * 0.3;
      const spd = 2.8 + Math.random() * 3.2;
      this._tmpSpawnVel.set(Math.cos(a) * spd, (Math.random() - 0.3) * 2.4, Math.sin(a) * spd);
      this.particlePool.emit({
        sprite: i % 2 === 0 ? 'starburst' : 'diamond',
        pos: headPos,
        vel: this._tmpSpawnVel,
        life: 0.28 + Math.random() * 0.14,
        sizeStart: 0.32,
        sizeEnd: 0.04,
        colorStart: '#FFFFFF',
        colorEnd: '#9AE4FF',
        glow: 2.1,
        velocityStretch: 0.05,
      });
    }
  }

  public spawnDiamondProjectile(
    origin: THREE.Vector3,
    targetPoint: THREE.Vector3,
  ): void {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xeaf8ff,
      roughness: 0.06,
      metalness: 0.65,
      emissive: 0x8cd6ff,
      emissiveIntensity: 0.95,
      transparent: true,
      opacity: 0.94,
    });
    const mesh = new THREE.Mesh(this.diamondGeo, mat);
    mesh.position.copy(origin);
    mesh.scale.set(0.75, 1.45, 0.75);

    const haloMat = new THREE.SpriteMaterial({
      map: this.psychicWispTex,
      color: new THREE.Color(0xd9f4ff).multiplyScalar(1.85),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.75,
      toneMapped: false,
    });
    const halo = new THREE.Sprite(haloMat);
    halo.scale.setScalar(0.66);
    mesh.add(halo);
    this.group.add(mesh);

    const trail = new RobloxTrail({
      maxPoints: 18,
      width: 0.32,
      colorStart: '#FFFFFF',
      colorEnd: '#7FD4FF',
      glow: 1.95,
      opacity: 0.88,
      lifetime: 0.25,
      texture: 'energy',
    });
    trail.reset(origin);
    this.group.add(trail.mesh);

    const dir = this._tmpDir.copy(targetPoint).sub(origin);
    if (dir.lengthSq() < 0.001) dir.set(0, 0, -1);
    else dir.normalize();

    this.diamondProjectiles.push({
      mesh,
      halo,
      trail,
      pos: origin.clone(),
      vel: dir.clone().multiplyScalar(28),
      age: 0,
      maxAge: 1.6,
      emitAccum: 0,
      hitIds: new Set(),
    });
  }

  private spawnCrystalBurst(pos: THREE.Vector3): void {
    this.impactPool.spawnShockRing(pos, '#AEE8FF', 0.35, 2.35, 0.95, 0.28, 2.0);
    this._tmpEuler.set(Math.random() * 0.6, Math.random() * Math.PI, Math.random() * 0.6);
    this.impactPool.spawnSlash(pos, this._tmpEuler, '#D9F4FF', 0.45, 1.5, 0.22, 11, 1.9);

    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + Math.random() * 0.3;
      const spd = 3.2 + Math.random() * 4.4;
      this._tmpSpawnVel.set(
        Math.cos(a) * spd,
        1.6 + Math.random() * 3.4,
        Math.sin(a) * spd,
      );
      this.particlePool.emit({
        sprite: i % 3 === 0 ? 'diamond' : 'shard',
        pos,
        vel: this._tmpSpawnVel,
        accel: this._tmpVec.set(0, -10.5, 0),
        life: 0.36 + Math.random() * 0.16,
        sizeStart: 0.28 + Math.random() * 0.12,
        sizeEnd: 0.04,
        colorStart: '#FFFFFF',
        colorEnd: '#7FD4FF',
        glow: 1.95,
        rotSpeed: (Math.random() - 0.5) * 14,
      });
    }
  }

  public spawnTelepathicWaveRing(
    foreheadPos: THREE.Vector3,
    forwardDir: THREE.Vector3,
  ): void {
    const dir = this._tmpDir.copy(forwardDir).normalize();
    this.impactPool.spawnShockRing(foreheadPos, '#BCEEFF', 0.35, 2.8, 0.85, 0.42, 2.05, dir);

    const mat = new THREE.SpriteMaterial({
      map: this.waveRingTex,
      color: new THREE.Color(0xdff6ff).multiplyScalar(1.75),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.92,
      toneMapped: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.position.copy(foreheadPos);
    sp.scale.setScalar(0.45);
    this.group.add(sp);

    this.waveRings.push({
      sprite: sp,
      pos: foreheadPos.clone(),
      vel: dir.clone().multiplyScalar(9.8),
      age: 0,
      life: 0.78,
      emitAccum: 0,
    });
  }

  public update(
    dt: number,
    targets: ReadonlyArray<CombatTargetProbe>,
    onDiamondHit: (targetId: string, hitDir: THREE.Vector3) => void,
  ): void {
    const safeDt = Math.min(dt, 0.05);
    this.time += safeDt;

    this.particlePool.update(safeDt);
    this.impactPool.update(safeDt);

    if (this.mcBeamActive) {
      this.mcBeamMain.setOpacity(0.86 + Math.sin(this.time * 18) * 0.12);
    }

    // 1. Mental Attack wind bolts
    for (let i = this.mentalBolts.length - 1; i >= 0; i--) {
      const b = this.mentalBolts[i];
      b.age += safeDt;
      const stepDist = b.vel.length() * safeDt;
      this._tmpVec.copy(b.targetPos).sub(b.pos);
      const dist = this._tmpVec.length();

      if (dist <= stepDist + 0.28 || b.age >= b.maxAge) {
        b.onArrive();
        this.group.remove(b.sprite);
        (b.sprite.material as THREE.Material).dispose();
        this.group.remove(b.trail.mesh);
        b.trail.dispose();
        this.mentalBolts.splice(i, 1);
      } else {
        this._tmpVec.normalize();
        b.pos.addScaledVector(this._tmpVec, stepDist);
        b.sprite.position.copy(b.pos);
        const wisp = 1 + Math.sin(this.time * 28 + i) * 0.14;
        b.sprite.scale.set(0.72 * wisp, 0.36 * wisp, 1);
        b.trail.update(safeDt, true, b.pos);

        b.emitAccum += safeDt * 28;
        while (b.emitAccum >= 1) {
          b.emitAccum -= 1;
          this._tmpSpawnVel.set(
            (Math.random() - 0.5) * 1.4,
            (Math.random() - 0.5) * 1.4,
            (Math.random() - 0.5) * 1.4,
          );
          this.particlePool.emit({
            sprite: 'spark',
            pos: b.pos,
            vel: this._tmpSpawnVel,
            life: 0.22,
            sizeStart: 0.2,
            sizeEnd: 0.03,
            colorStart: '#FFFFFF',
            colorEnd: '#9AE4FF',
            glow: 2.0,
          });
        }
      }
    }

    // 2. White cartoon starburst head explosions
    for (let i = this.starbursts.length - 1; i >= 0; i--) {
      const sb = this.starbursts[i];
      sb.age += safeDt;
      const t = THREE.MathUtils.clamp(sb.age / sb.life, 0, 1);
      const scale =
        t < 0.25
          ? THREE.MathUtils.lerp(0.45, 1.52, t / 0.25)
          : THREE.MathUtils.lerp(1.52, 1.9, (t - 0.25) / 0.75);
      sb.sprite.scale.setScalar(scale);
      const mat = sb.sprite.material as THREE.SpriteMaterial;
      mat.opacity = t < 0.35 ? 1 : 1 - (t - 0.35) / 0.65;
      mat.rotation = t * 0.5;
      if (sb.age >= sb.life) {
        this.group.remove(sb.sprite);
        mat.dispose();
        this.starbursts.splice(i, 1);
      }
    }

    // 3. Diamond Form crystal projectiles
    for (let i = this.diamondProjectiles.length - 1; i >= 0; i--) {
      const dp = this.diamondProjectiles[i];
      dp.age += safeDt;
      dp.pos.addScaledVector(dp.vel, safeDt);
      dp.mesh.position.copy(dp.pos);
      dp.mesh.rotation.x += safeDt * 12;
      dp.mesh.rotation.y += safeDt * 15;
      dp.trail.update(safeDt, true, dp.pos);

      dp.emitAccum += safeDt * 24;
      while (dp.emitAccum >= 1) {
        dp.emitAccum -= 1;
        this._tmpSpawnVel.set(
          (Math.random() - 0.5) * 1.2,
          (Math.random() - 0.5) * 1.2,
          (Math.random() - 0.5) * 1.2,
        );
        this.particlePool.emit({
          sprite: 'diamond',
          pos: dp.pos,
          vel: this._tmpSpawnVel,
          life: 0.24,
          sizeStart: 0.18,
          sizeEnd: 0.02,
          colorStart: '#FFFFFF',
          colorEnd: '#8CD6FF',
          glow: 1.9,
        });
      }

      let done = dp.age >= dp.maxAge || dp.pos.y <= 0.08;
      if (!done) {
        for (let k = 0; k < targets.length; k++) {
          const trg = targets[k];
          if (dp.hitIds.has(trg.id)) continue;
          const dx = dp.pos.x - trg.position.x;
          const dz = dp.pos.z - trg.position.z;
          const dy = dp.pos.y - (trg.position.y + trg.height * 0.56);
          const hitR = trg.radius + 0.34;
          if (dx * dx + dz * dz <= hitR * hitR && Math.abs(dy) <= trg.height * 0.65) {
            dp.hitIds.add(trg.id);
            this._tmpDir.copy(dp.vel).setY(0).normalize();
            onDiamondHit(trg.id, this._tmpDir);
            this.spawnCrystalBurst(dp.pos);
            done = true;
            break;
          }
        }
      } else if (dp.pos.y <= 0.08) {
        this.spawnCrystalBurst(dp.pos);
      }

      if (done) {
        this.group.remove(dp.mesh);
        (dp.mesh.material as THREE.Material).dispose();
        (dp.halo.material as THREE.Material).dispose();
        this.group.remove(dp.trail.mesh);
        dp.trail.dispose();
        this.diamondProjectiles.splice(i, 1);
      }
    }

    // 4. Forehead telepathic circular wave rings
    for (let i = this.waveRings.length - 1; i >= 0; i--) {
      const wr = this.waveRings[i];
      wr.age += safeDt;
      const t = THREE.MathUtils.clamp(wr.age / wr.life, 0, 1);
      wr.pos.addScaledVector(wr.vel, safeDt);
      wr.sprite.position.copy(wr.pos);
      wr.sprite.scale.setScalar(THREE.MathUtils.lerp(0.45, 3.25, t));
      const mat = wr.sprite.material as THREE.SpriteMaterial;
      mat.opacity = Math.sin(t * Math.PI) * 0.78;

      wr.emitAccum += safeDt * 18;
      while (wr.emitAccum >= 1) {
        wr.emitAccum -= 1;
        const ang = Math.random() * Math.PI * 2;
        const rad = THREE.MathUtils.lerp(0.25, 1.35, t);
        this._tmpSpawnPos.set(
          wr.pos.x + Math.cos(ang) * rad * 0.5,
          wr.pos.y + Math.sin(ang) * rad * 0.5,
          wr.pos.z,
        );
        this._tmpSpawnVel.set(0, 0.35, 0);
        this.particlePool.emit({
          sprite: Math.random() > 0.5 ? 'rune' : 'diamond',
          pos: this._tmpSpawnPos,
          vel: this._tmpSpawnVel,
          life: 0.25,
          sizeStart: 0.22,
          sizeEnd: 0.04,
          colorStart: '#FFFFFF',
          colorEnd: '#9AE4FF',
          glow: 1.8,
        });
      }

      if (wr.age >= wr.life) {
        this.group.remove(wr.sprite);
        mat.dispose();
        this.waveRings.splice(i, 1);
      }
    }
  }

  public clearActiveEffects(): void {
    this.setMindControlBeam(false);
    this.particlePool.clear();
    this.impactPool.clear();

    for (const b of this.mentalBolts) {
      this.group.remove(b.sprite);
      (b.sprite.material as THREE.Material).dispose();
      this.group.remove(b.trail.mesh);
      b.trail.dispose();
    }
    this.mentalBolts.length = 0;

    for (const sb of this.starbursts) {
      this.group.remove(sb.sprite);
      (sb.sprite.material as THREE.Material).dispose();
    }
    this.starbursts.length = 0;

    for (const dp of this.diamondProjectiles) {
      this.group.remove(dp.mesh);
      (dp.mesh.material as THREE.Material).dispose();
      (dp.halo.material as THREE.Material).dispose();
      this.group.remove(dp.trail.mesh);
      dp.trail.dispose();
    }
    this.diamondProjectiles.length = 0;

    for (const wr of this.waveRings) {
      this.group.remove(wr.sprite);
      (wr.sprite.material as THREE.Material).dispose();
    }
    this.waveRings.length = 0;
  }

  public dispose(): void {
    this.clearActiveEffects();
    this.particlePool.dispose();
    this.impactPool.dispose();
    this.mcBeamMain.dispose();
    this.mcBeamPsi.dispose();
    (this.mcOriginFlare.material as THREE.Material).dispose();
    (this.mcTargetFlare.material as THREE.Material).dispose();
    this.diamondGeo.dispose();
  }
}
