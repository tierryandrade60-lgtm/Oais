import * as THREE from 'three';
import { hasLineOfSight } from './physics';
import {
  RobloxBeam,
  RobloxImpactMeshPool,
  RobloxParticlePool,
  RobloxTrail,
  RobloxWispyParticlePool,
  getAnamorphicFlareTexture,
  getExplosionGroundRippleTexture,
  getPixelChaosBeamTexture,
  getPixelMandalaTexture,
} from './robloxVfxCore';

export const CHAOS_EXPLOSION_RADIUS = 5.4;
export const CHAOS_IMPLOSION_PULL_RADIUS = 10.5;
export const SCARLET_FLIGHT_CANCEL_RADIUS = 5.0;
export const TELEKINETIC_EXPLOSION_RADIUS = 6.0;
export const AUTO_SHIELD_RADIUS = 3.1;

const softChaosTexCache = new Map<string, THREE.CanvasTexture>();
let cachedChaosRingTex: THREE.CanvasTexture | null = null;
const darkholdPageTexCache = new Map<string, THREE.CanvasTexture>();

function createSoftChaosTexture(inner: string, mid: string, outer: string): THREE.CanvasTexture {
  const key = `${inner}|${mid}|${outer}`;
  const cached = softChaosTexCache.get(key);
  if (cached) return cached;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 2, half, half, half);
  grad.addColorStop(0.0, inner);
  grad.addColorStop(0.35, mid);
  grad.addColorStop(0.72, outer);
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  softChaosTexCache.set(key, tex);
  return tex;
}

function createChaosRingTexture(): THREE.CanvasTexture {
  if (cachedChaosRingTex) return cachedChaosRingTex;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size * 0.5;

  ctx.clearRect(0, 0, size, size);

  const aura = ctx.createRadialGradient(half, half, half * 0.42, half, half, half * 0.94);
  aura.addColorStop(0.0, 'rgba(255, 45, 70, 0)');
  aura.addColorStop(0.45, 'rgba(235, 32, 62, 0.72)');
  aura.addColorStop(0.68, 'rgba(255, 215, 225, 0.95)');
  aura.addColorStop(0.84, 'rgba(220, 22, 48, 0.6)');
  aura.addColorStop(1.0, 'rgba(180, 10, 30, 0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(255, 235, 240, 0.95)';
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    const cx = half + Math.cos(a) * half * 0.68;
    const cy = half + Math.sin(a) * half * 0.68;
    ctx.beginPath();
    ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedChaosRingTex = tex;
  return tex;
}

let cachedLandingCrimsonAuraTex: THREE.CanvasTexture | null = null;
let cachedDustCloudTex: THREE.CanvasTexture | null = null;

/**
 * Ground-hugging deep crimson radial energy splat & radiating fissure streaks (Bandi-Landing_29d7d5d3.mov).
 */
function createLandingCrimsonAuraTexture(): THREE.CanvasTexture {
  if (cachedLandingCrimsonAuraTex) return cachedLandingCrimsonAuraTex;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size * 0.5;
  ctx.clearRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(half, half, 4, half, half, half * 0.94);
  grad.addColorStop(0.0, 'rgba(255, 58, 72, 0.95)');
  grad.addColorStop(0.24, 'rgba(218, 22, 40, 0.78)');
  grad.addColorStop(0.55, 'rgba(155, 12, 26, 0.42)');
  grad.addColorStop(0.84, 'rgba(92, 4, 14, 0.14)');
  grad.addColorStop(1.0, 'rgba(40, 0, 6, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Radiating crimson energy streaks/fissures along the floor
  for (let i = 0; i < 22; i++) {
    const ang = (i / 22) * Math.PI * 2 + Math.sin(i * 3.7) * 0.14;
    const len = half * (0.58 + (Math.sin(i * 5.9) * 0.5 + 0.5) * 0.36);
    const w = 3.5 + (i % 3) * 2.2;
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(ang);
    const sg = ctx.createLinearGradient(8, 0, len, 0);
    sg.addColorStop(0.0, 'rgba(255, 110, 120, 0.75)');
    sg.addColorStop(0.45, 'rgba(220, 22, 38, 0.48)');
    sg.addColorStop(1.0, 'rgba(120, 6, 16, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(6, -w);
    ctx.lineTo(len, 0);
    ctx.lineTo(6, w);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedLandingCrimsonAuraTex = tex;
  return tex;
}

/**
 * Soft multi-lobed billowing dust cloud puff texture for Bandi-Landing ground dust wave.
 */
function createSoftDustCloudTexture(): THREE.CanvasTexture {
  if (cachedDustCloudTex) return cachedDustCloudTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const lobes: Array<[number, number, number, number]> = [
    [64, 64, 42, 0.78],
    [42, 68, 30, 0.58],
    [86, 66, 30, 0.56],
    [56, 44, 28, 0.62],
    [76, 46, 26, 0.58],
    [62, 82, 28, 0.48],
  ];
  for (const [lx, ly, r, op] of lobes) {
    const g = ctx.createRadialGradient(lx, ly, 2, lx, ly, r);
    g.addColorStop(0.0, `rgba(255, 255, 255, ${op})`);
    g.addColorStop(0.55, `rgba(240, 240, 240, ${(op * 0.55).toFixed(2)})`);
    g.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedDustCloudTex = tex;
  return tex;
}

/**
 * Reusable hand Chaos Magic aura (ring + glowing orb core) used on both
 * the Character Selector preview and active Scarlet Witch gameplay.
 */
export class HandChaosAura {
  public readonly group = new THREE.Group();
  private readonly orb: THREE.Sprite;
  private readonly ring: THREE.Sprite;
  private readonly orbTex: THREE.CanvasTexture;
  private readonly ringTex: THREE.CanvasTexture;
  private readonly orbMat: THREE.SpriteMaterial;
  private readonly ringMat: THREE.SpriteMaterial;
  private time = 0;

  constructor(baseScale = 0.28, colorVariant: 'default' | 'crimson-dark' = 'default') {
    const isDark = colorVariant === 'crimson-dark';
    this.orbTex = createSoftChaosTexture(
      isDark ? 'rgba(255, 200, 196, 0.95)' : 'rgba(255, 242, 244, 0.95)',
      isDark ? 'rgba(210, 18, 28, 0.88)' : 'rgba(255, 58, 86, 0.8)',
      isDark ? 'rgba(110, 4, 14, 0.35)' : 'rgba(185, 16, 42, 0.25)',
    );
    this.ringTex = createChaosRingTexture();

    this.orbMat = new THREE.SpriteMaterial({
      map: this.orbTex,
      color: isDark ? new THREE.Color('#FF2A36').multiplyScalar(1.8) : new THREE.Color('#FF4B6E').multiplyScalar(1.75),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      opacity: 0.9,
    });
    this.ringMat = new THREE.SpriteMaterial({
      map: this.ringTex,
      color: isDark ? new THREE.Color('#D81424').multiplyScalar(1.65) : new THREE.Color('#FF244C').multiplyScalar(1.7),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      opacity: 0.92,
    });

    this.orb = new THREE.Sprite(this.orbMat);
    this.orb.scale.setScalar(baseScale * 0.88);

    this.ring = new THREE.Sprite(this.ringMat);
    this.ring.scale.setScalar(baseScale * 1.48);

    this.group.add(this.orb, this.ring);
  }

  public update(dt: number, intensity: number, baseScale = 0.28): void {
    this.time += dt;
    const clamped = THREE.MathUtils.clamp(intensity, 0, 1.5);
    this.group.visible = clamped > 0.02;
    if (!this.group.visible) return;

    const pulse = 1 + Math.sin(this.time * 7.2) * 0.12;
    this.orb.scale.setScalar(baseScale * 0.88 * pulse * clamped);
    this.ring.scale.setScalar(
      baseScale * 1.48 * (1 + Math.cos(this.time * 5.2) * 0.1) * clamped,
    );
    this.ringMat.rotation = this.time * 2.6;
    this.orbMat.opacity = Math.min(1, 0.78 * clamped);
    this.ringMat.opacity = Math.min(1, 0.88 * clamped);
  }

  public dispose(): void {
    this.orbMat.dispose();
    this.ringMat.dispose();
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

interface ChaosBoltInstance {
  group: THREE.Group;
  trail: RobloxTrail;
  p0: THREE.Vector3;
  p1: THREE.Vector3;
  p2: THREE.Vector3;
  p3: THREE.Vector3;
  prevPos: THREE.Vector3;
  t: number;
  duration: number;
  damage: number;
  hitIds: Set<string>;
  particleAccum: number;
  isSupreme: boolean;
}

interface BoltImpactBurst {
  kind: 'bolt';
  group: THREE.Group;
  ring: THREE.Mesh;
  core: THREE.Sprite;
  age: number;
  life: number;
  maxRadius: number;
}

interface ChaosImplosionVortex {
  kind: 'implosion';
  group: THREE.Group;
  groundRipple: THREE.Mesh;
  halo: THREE.Sprite;
  orbitRings: THREE.Mesh[];
  age: number;
  life: number;
  maxRadius: number;
}

interface ChaosOutwardEruption {
  kind: 'eruption';
  group: THREE.Group;
  groundRipple: THREE.Mesh;
  halo: THREE.Sprite;
  orbitRings: THREE.Mesh[];
  age: number;
  life: number;
  maxRadius: number;
}

interface FlightCancelExplosion {
  kind: 'flight-explosion';
  group: THREE.Group;
  groundAura: THREE.Mesh;
  groundDustRing: THREE.Mesh;
  dustSprites: THREE.Sprite[];
  dustDirs: THREE.Vector3[];
  dustBaseSpeeds: number[];
  dustStartScales: number[];
  dustEndScales: number[];
  dustMaxOpacities: number[];
  rocks: THREE.Mesh[];
  rockVels: THREE.Vector3[];
  rockRotVels: THREE.Vector3[];
  age: number;
  life: number;
  maxRadius: number;
}

type ImpactEffect =
  | BoltImpactBurst
  | ChaosImplosionVortex
  | ChaosOutwardEruption
  | FlightCancelExplosion;

interface ImplosionProjectile {
  group: THREE.Group;
  target: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
}

export interface CombatTargetProbe {
  id: string;
  position: THREE.Vector3;
  radius: number;
  height: number;
}

export class ScarletWitchVfxSystem {
  public readonly group = new THREE.Group();

  private readonly mistTex: THREE.CanvasTexture;
  private readonly boltOrbTex: THREE.CanvasTexture;
  private readonly ringTex: THREE.CanvasTexture;
  private readonly landingAuraTex: THREE.CanvasTexture;
  private readonly dustTex: THREE.CanvasTexture;
  private readonly groundRippleTex: THREE.CanvasTexture;

  private readonly flightMistPool: MistParticle[] = [];
  private readonly burstMistPool: MistParticle[] = [];
  private readonly bolts: ChaosBoltInstance[] = [];
  private readonly implosionOrbs: ImplosionProjectile[] = [];
  private readonly impacts: ImpactEffect[] = [];

  private readonly particlePool: RobloxParticlePool;
  private readonly smokePool: RobloxParticlePool;
  private readonly wispyPool: RobloxWispyParticlePool;
  private readonly wispyDarkPool: RobloxWispyParticlePool;
  private readonly impactPool: RobloxImpactMeshPool;

  private readonly ringGeo = new THREE.RingGeometry(0.84, 1.0, 32);
  private readonly groundPlaneGeo = new THREE.PlaneGeometry(1, 1);
  private readonly rockChunkGeo = new THREE.DodecahedronGeometry(0.14, 0);
  private readonly boltGeo = new THREE.SphereGeometry(0.14, 12, 10);
  private readonly implosionCoreGeo = new THREE.SphereGeometry(0.26, 14, 12);

  private flightEmitAccum = 0;

  private readonly _tmpDir = new THREE.Vector3();
  private readonly _tmpTo = new THREE.Vector3();
  private readonly _tmpChordDir = new THREE.Vector3();
  private readonly _tmpRight = new THREE.Vector3();
  private readonly _tmpPerpUp = new THREE.Vector3();
  private readonly _tmpSpawnPos = new THREE.Vector3();
  private readonly _tmpSpawnVel = new THREE.Vector3();
  private readonly _tmpAccel = new THREE.Vector3();
  private readonly _tmpEuler = new THREE.Euler();
  private readonly _worldUp = new THREE.Vector3(0, 1, 0);

  private readonly colorVariant: 'default' | 'crimson-dark';

  constructor(colorVariant: 'default' | 'crimson-dark' = 'default') {
    this.colorVariant = colorVariant;
    const isDark = colorVariant === 'crimson-dark';
    this.particlePool = new RobloxParticlePool(240, THREE.AdditiveBlending, 5);
    this.smokePool = new RobloxParticlePool(100, THREE.NormalBlending, 4);
    this.wispyPool = new RobloxWispyParticlePool(340, THREE.AdditiveBlending, 6);
    this.wispyDarkPool = new RobloxWispyParticlePool(160, THREE.NormalBlending, 4);
    this.impactPool = new RobloxImpactMeshPool(14, 14);
    this.groundRippleTex = getExplosionGroundRippleTexture();
    this.group.add(
      this.smokePool.mesh,
      this.wispyDarkPool.mesh,
      this.particlePool.mesh,
      this.wispyPool.mesh,
      this.impactPool.group,
    );
    this.mistTex = createSoftChaosTexture(
      isDark ? 'rgba(255, 64, 92, 0.92)' : 'rgba(165, 16, 36, 0.82)',
      isDark ? 'rgba(205, 16, 44, 0.72)' : 'rgba(92, 6, 20, 0.56)',
      isDark ? 'rgba(105, 6, 22, 0.24)' : 'rgba(32, 2, 10, 0.14)',
    );
    this.boltOrbTex = createSoftChaosTexture(
      isDark ? 'rgba(255, 226, 228, 1.0)' : 'rgba(255, 240, 244, 1.0)',
      isDark ? 'rgba(255, 44, 68, 0.95)' : 'rgba(245, 36, 68, 0.88)',
      isDark ? 'rgba(165, 10, 28, 0.36)' : 'rgba(155, 10, 28, 0.25)',
    );
    this.ringTex = createChaosRingTexture();
    this.landingAuraTex = createLandingCrimsonAuraTexture();
    this.dustTex = createSoftDustCloudTexture();

    for (let i = 0; i < 28; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.mistTex,
        transparent: true,
        depthWrite: false,
        blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
        opacity: 0,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.group.add(sprite);
      this.flightMistPool.push({
        sprite,
        active: false,
        age: 0,
        life: 0.8,
        offset: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        startScale: 0.45,
        endScale: 0.85,
        maxOpacity: 0.52,
      });
    }

    for (let i = 0; i < 36; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.mistTex,
        transparent: true,
        depthWrite: false,
        blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
        opacity: 0,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.group.add(sprite);
      this.burstMistPool.push({
        sprite,
        active: false,
        age: 0,
        life: 0.65,
        offset: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        startScale: 0.7,
        endScale: 1.25,
        maxOpacity: 0.78,
      });
    }
  }

  public spawnBodyMistCloud(worldCenter: THREE.Vector3): void {
    let spawned = 0;
    for (let i = 0; i < this.burstMistPool.length && spawned < 14; i++) {
      const p = this.burstMistPool[i];
      if (p.active) continue;
      spawned++;
      p.active = true;
      p.age = 0;
      p.life = 0.58 + Math.random() * 0.24;
      const angle = Math.random() * Math.PI * 2;
      const rad = Math.random() * 0.42;
      const h = 0.2 + Math.random() * 1.45;
      p.sprite.position.set(
        worldCenter.x + Math.cos(angle) * rad,
        worldCenter.y + h,
        worldCenter.z + Math.sin(angle) * rad,
      );
      p.vel.set(
        Math.cos(angle) * (0.28 + Math.random() * 0.35),
        0.35 + Math.random() * 0.45,
        Math.sin(angle) * (0.28 + Math.random() * 0.35),
      );
      p.startScale = 0.62 + Math.random() * 0.3;
      p.endScale = 1.15 + Math.random() * 0.35;
      p.maxOpacity = 0.74;
      p.sprite.visible = true;
    }
    const accentColor = this.colorVariant === 'crimson-dark' ? '#FF2236' : '#FF2E58';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      this._tmpSpawnPos.set(
        worldCenter.x + Math.cos(a) * 0.36,
        worldCenter.y + 0.35 + Math.random() * 1.15,
        worldCenter.z + Math.sin(a) * 0.36,
      );
      this._tmpSpawnVel.set(Math.cos(a) * 1.6, 0.7 + Math.random() * 1.1, Math.sin(a) * 1.6);
      this.particlePool.emit({
        sprite: i % 2 === 0 ? 'chaos' : 'spark',
        pos: this._tmpSpawnPos,
        vel: this._tmpSpawnVel,
        colorStart: accentColor,
        colorEnd: '#580412',
        glow: 1.9,
        sizeStart: 0.38,
        sizeEnd: 0.08,
        life: 0.45 + Math.random() * 0.2,
      });
      if (this.colorVariant !== 'crimson-dark') {
        this.smokePool.emit({
          sprite: 'smoke',
          pos: this._tmpSpawnPos,
          vel: this._tmpSpawnVel.multiplyScalar(0.6),
          colorStart: '#4A0612',
          colorEnd: '#1C0206',
          glow: 1.0,
          sizeStart: 0.55,
          sizeEnd: 1.25,
          opacityStart: 0.62,
          life: 0.62,
        });
      }
    }
    this.impactPool.spawnShockRing(
      this._tmpSpawnPos.set(worldCenter.x, worldCenter.y + 0.14, worldCenter.z),
      accentColor,
      0.35,
      2.2,
      0.7,
      0.3,
      1.8,
    );
  }

  public spawnRevivalChargeBurst(worldCenter: THREE.Vector3): void {
    let spawned = 0;
    for (let i = 0; i < this.burstMistPool.length && spawned < 18; i++) {
      const p = this.burstMistPool[i];
      if (p.active) continue;
      spawned++;
      p.active = true;
      p.age = 0;
      p.life = 0.46 + Math.random() * 0.22;
      const angle = (spawned / 18) * Math.PI * 2 + Math.random() * 0.3;
      const rad = 0.45 + Math.random() * 0.55;
      p.sprite.position.set(
        worldCenter.x + Math.cos(angle) * rad,
        worldCenter.y + 0.12 + Math.random() * 0.45,
        worldCenter.z + Math.sin(angle) * rad,
      );
      p.vel.set(
        -Math.cos(angle) * 0.85,
        1.15 + Math.random() * 0.85,
        -Math.sin(angle) * 0.85,
      );
      p.startScale = 0.52 + Math.random() * 0.26;
      p.endScale = 1.05 + Math.random() * 0.32;
      p.maxOpacity = 0.82;
      p.sprite.visible = true;
    }
  }

  public spawnChaosBolt(origin: THREE.Vector3, targetPoint: THREE.Vector3): void {
    const chord = this._tmpDir.copy(targetPoint).sub(origin);
    const dist = Math.max(chord.length(), 0.25);
    const dir = this._tmpChordDir.copy(chord).divideScalar(dist);

    // Build orthonormal lateral & vertical vectors perpendicular to shot chord
    const right = this._tmpRight.crossVectors(dir, this._worldUp);
    if (right.lengthSq() < 1e-4) {
      right.set(1, 0, 0);
    } else {
      right.normalize();
    }
    const perpUp = this._tmpPerpUp.crossVectors(right, dir).normalize();

    const side = Math.random() > 0.5 ? 1 : -1;
    const arcH = Math.min(2.3, Math.max(0.28, dist * 0.115)) * (0.65 + Math.random() * 0.55);
    const arcV = (Math.random() - 0.3) * Math.min(1.35, dist * 0.065);

    const p0 = origin.clone();
    const p3 = targetPoint.clone();
    const p1 = p0
      .clone()
      .lerp(p3, 0.33)
      .addScaledVector(right, side * arcH)
      .addScaledVector(perpUp, arcV);
    const p2 = p0
      .clone()
      .lerp(p3, 0.68)
      .addScaledVector(right, side * arcH * 0.48)
      .addScaledVector(perpUp, arcV * 0.6);
    p1.y = Math.max(p1.y, 0.26);
    p2.y = Math.max(p2.y, 0.26);

    const boltGroup = new THREE.Group();
    boltGroup.position.copy(origin);

    const isDark = this.colorVariant === 'crimson-dark';
    const coreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(isDark ? '#FF6B78' : '#FFE4EA').multiplyScalar(1.65),
      toneMapped: false,
    });
    const core = new THREE.Mesh(this.boltGeo, coreMat);

    const haloMat = new THREE.SpriteMaterial({
      map: this.boltOrbTex,
      color: new THREE.Color(isDark ? '#FF2438' : '#FF3864').multiplyScalar(1.75),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      opacity: 0.96,
    });
    const halo = new THREE.Sprite(haloMat);
    halo.scale.setScalar(0.76);

    const ringMat = new THREE.SpriteMaterial({
      map: this.ringTex,
      color: new THREE.Color(isDark ? '#D01022' : '#FF244C').multiplyScalar(1.65),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      opacity: 0.88,
    });
    const ring = new THREE.Sprite(ringMat);
    ring.scale.setScalar(0.62);

    boltGroup.add(core, halo, ring);
    this.group.add(boltGroup);

    const trail = new RobloxTrail({
      maxPoints: 18,
      width: 0.44,
      colorStart: isDark ? '#FF4050' : '#FF5A7E',
      colorEnd: isDark ? '#58020A' : '#8A0822',
      glow: 2.0,
      opacity: 0.92,
      lifetime: 0.22,
      texture: 'chaos',
    });
    trail.reset(origin);
    this.group.add(trail.mesh);

    this.bolts.push({
      group: boltGroup,
      trail,
      p0,
      p1,
      p2,
      p3,
      prevPos: origin.clone(),
      t: 0,
      duration: THREE.MathUtils.clamp(dist / 28, 0.14, 1.35),
      damage: 30,
      hitIds: new Set<string>(),
      particleAccum: 0,
      isSupreme: false,
    });
  }

  /**
   * Supreme Sorceress stack-fired Chaos Bolt inspired by the widening dark-red Energy Drain Beam.
   */
  public spawnSupremeBeamBolt(origin: THREE.Vector3, targetPoint: THREE.Vector3): void {
    const dir = this._tmpDir.copy(targetPoint).sub(origin);
    const dist = Math.max(dir.length(), 0.25);
    const p0 = origin.clone();
    const p3 = targetPoint.clone();
    const p1 = p0.clone().lerp(p3, 0.33);
    const p2 = p0.clone().lerp(p3, 0.67);

    const boltGroup = new THREE.Group();
    boltGroup.position.copy(origin);
    const core = new THREE.Mesh(
      this.boltGeo,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#FFD2D8').multiplyScalar(1.8),
        toneMapped: false,
      }),
    );
    core.scale.set(1.3, 1.3, 2.4);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.boltOrbTex,
        color: new THREE.Color('#FF1E38').multiplyScalar(1.9),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        opacity: 0.98,
      }),
    );
    halo.scale.setScalar(1.12);

    const ring = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.ringTex,
        color: new THREE.Color('#FF4056').multiplyScalar(1.7),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        opacity: 0.92,
      }),
    );
    ring.scale.setScalar(0.9);

    boltGroup.add(core, halo, ring);
    boltGroup.lookAt(targetPoint);
    this.group.add(boltGroup);

    const trail = new RobloxTrail({
      maxPoints: 22,
      width: 0.64,
      colorStart: '#FF5060',
      colorEnd: '#740412',
      glow: 2.2,
      opacity: 0.95,
      lifetime: 0.26,
      texture: 'chaos',
    });
    trail.reset(origin);
    this.group.add(trail.mesh);

    this.bolts.push({
      group: boltGroup,
      trail,
      p0,
      p1,
      p2,
      p3,
      prevPos: origin.clone(),
      t: 0,
      duration: THREE.MathUtils.clamp(dist / 36, 0.1, 0.95),
      damage: 42,
      hitIds: new Set<string>(),
      particleAccum: 0,
      isSupreme: true,
    });
  }

  public spawnChaosImplosion(origin: THREE.Vector3, targetPoint: THREE.Vector3): void {
    const dir = this._tmpDir.copy(targetPoint).sub(origin);
    const dist = dir.length();
    if (dist < 0.05) {
      dir.set(0, 0, -1);
    } else {
      dir.divideScalar(dist);
    }

    const orbGroup = new THREE.Group();
    orbGroup.position.copy(origin);

    const coreMat = new THREE.MeshBasicMaterial({ color: 0x3b040c });
    const core = new THREE.Mesh(this.implosionCoreGeo, coreMat);

    const auraMat = new THREE.SpriteMaterial({
      map: this.ringTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.95,
    });
    const aura = new THREE.Sprite(auraMat);
    aura.scale.setScalar(0.95);

    const glowMat = new THREE.SpriteMaterial({
      map: this.boltOrbTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.8,
    });
    const glow = new THREE.Sprite(glowMat);
    glow.scale.setScalar(0.75);

    orbGroup.add(core, aura, glow);
    this.group.add(orbGroup);

    const speed = 27.0;
    const travelTime = THREE.MathUtils.clamp(dist / speed, 0.12, 1.15);

    this.implosionOrbs.push({
      group: orbGroup,
      target: targetPoint.clone(),
      vel: dir.clone().multiplyScalar(speed),
      age: 0,
      maxAge: travelTime,
    });
  }

  private spawnBoltImpact(pos: THREE.Vector3): void {
    const isDark = this.colorVariant === 'crimson-dark';
    const mainCol = isDark ? '#FF2038' : '#FF345E';

    this.impactPool.spawnShockRing(pos, mainCol, 0.25, 1.35, 0.65, 0.24, 2.0);
    this._tmpEuler.set((Math.random() - 0.5) * 0.9, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.7);
    this.impactPool.spawnSlash(pos, this._tmpEuler, mainCol, 0.45, 1.3, 0.2, 11, 2.0);

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 2.6 + Math.random() * 4.2;
      this._tmpSpawnVel.set(Math.cos(a) * spd, (Math.random() - 0.25) * 3.4, Math.sin(a) * spd);
      this.particlePool.emit({
        sprite: i === 0 ? 'starburst' : i % 3 === 0 ? 'chaos' : 'spark',
        pos,
        vel: i === 0 ? undefined : this._tmpSpawnVel,
        colorStart: i === 0 ? '#FFE8EE' : mainCol,
        colorEnd: '#580210',
        glow: i === 0 ? 2.4 : 1.9,
        sizeStart: i === 0 ? 0.95 : 0.26,
        sizeEnd: i === 0 ? 0.18 : 0.05,
        life: i === 0 ? 0.18 : 0.26 + Math.random() * 0.12,
        velocityStretch: i === 0 ? 0 : 0.12,
      });
    }

    const grp = new THREE.Group();
    grp.position.copy(pos);

    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xff3b58).multiplyScalar(1.75),
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(this.ringGeo, ringMat);

    const coreMat = new THREE.SpriteMaterial({
      map: this.boltOrbTex,
      color: new THREE.Color('#FF6680').multiplyScalar(1.7),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      opacity: 0.95,
    });
    const core = new THREE.Sprite(coreMat);
    core.scale.setScalar(0.65);

    grp.add(ring, core);
    this.group.add(grp);

    this.impacts.push({
      kind: 'bolt',
      group: grp,
      ring,
      core,
      age: 0,
      life: 0.26,
      maxRadius: 0.78,
    });
  }

  private emitChaosOutwardParticleBurst(
    center: THREE.Vector3,
    radius: number,
    variant: 'tk' | 'revival',
  ): void {
    const isDark = this.colorVariant === 'crimson-dark';
    const isTk = variant === 'tk';
    const mainCol = isDark ? '#FF1E36' : isTk ? '#FF244D' : '#FF305C';
    const tipCol = isDark ? '#5C020C' : '#700317';
    const hotCol = '#FFE0E8';

    this.impactPool.spawnShockRing(
      this._tmpSpawnPos.set(center.x, Math.max(center.y - 0.45, 0.08), center.z),
      mainCol,
      0.55,
      radius * 1.12,
      1.35,
      0.44,
      2.2,
    );
    this.impactPool.spawnShockRing(
      this._tmpSpawnPos.set(center.x, Math.max(center.y - 0.35, 0.14), center.z),
      '#FF6A88',
      0.35,
      radius * 0.85,
      1.8,
      0.36,
      2.0,
    );
    this._tmpEuler.set(0.18, Math.random() * Math.PI * 2, -0.22);
    this.impactPool.spawnSlash(center, this._tmpEuler, '#FF6482', 0.95, radius * 1.08, 0.32, 13, 2.2);

    // 1. Dark shadow-crimson chaos volume (contrast plumes hugging the ground & curling upward)
    const darkCount = isTk ? 26 : 18;
    for (let i = 0; i < darkCount; i++) {
      const a = (i / darkCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const spd = radius * (1.45 + Math.random() * 0.95);
      this._tmpSpawnPos.set(
        center.x + Math.cos(a) * 0.35,
        Math.max(0.24, center.y - 0.35 + Math.random() * 0.4),
        center.z + Math.sin(a) * 0.35,
      );
      this._tmpSpawnVel.set(Math.cos(a) * spd, 0.45 + Math.random() * 1.4, Math.sin(a) * spd);
      this._tmpAccel.set(0, 1.8, 0);
      this.wispyDarkPool.emit({
        sprite: i % 2 === 0 ? 'wisp' : 'curl',
        pos: this._tmpSpawnPos,
        vel: this._tmpSpawnVel,
        accel: this._tmpAccel,
        upwardCurl: 3.8,
        drag: 3.3,
        colorStart: '#3D020E',
        colorMid: '#240108',
        colorEnd: '#0D0003',
        glow: 1.0,
        sizeStart: 0.72,
        sizePeak: 1.55 + Math.random() * 0.45,
        sizeEnd: 0.4,
        opacityStart: 0.72,
        life: 0.56 + Math.random() * 0.24,
        rotSpeed: (i % 2 === 0 ? 1 : -1) * (1.8 + Math.random() * 2.2),
      });
    }

    // 2. Luminous scarlet/crimson ground-racing chaos wisps curling up into peripheral flame pillars
    const wispCount = isTk ? 54 : 40;
    for (let i = 0; i < wispCount; i++) {
      const a = (i / wispCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.22;
      const ringLayer = i % 3;
      const spd = radius * (ringLayer === 0 ? 2.15 + Math.random() * 0.8 : 1.35 + Math.random() * 0.75);
      this._tmpSpawnPos.set(
        center.x + Math.cos(a) * (0.2 + ringLayer * 0.18),
        Math.max(0.2, center.y - 0.4 + Math.random() * 0.52),
        center.z + Math.sin(a) * (0.2 + ringLayer * 0.18),
      );
      this._tmpSpawnVel.set(
        Math.cos(a) * spd,
        (ringLayer === 2 ? 2.4 : 0.45) + Math.random() * 1.4,
        Math.sin(a) * spd,
      );
      this._tmpAccel.set(0, 2.2, 0);
      this.wispyPool.emit({
        sprite: i % 2 === 0 ? 'wisp' : 'curl',
        pos: this._tmpSpawnPos,
        vel: this._tmpSpawnVel,
        accel: this._tmpAccel,
        upwardCurl: ringLayer === 0 ? 6.4 : 4.5,
        drag: 3.55,
        colorStart: i % 4 === 0 ? hotCol : '#FF5A78',
        colorMid: mainCol,
        colorEnd: tipCol,
        glow: 2.15,
        sizeStart: 0.62,
        sizePeak: 1.38 + Math.random() * 0.44,
        sizeEnd: 0.26,
        opacityStart: 0.92,
        life: 0.52 + Math.random() * 0.28,
        rotSpeed: (i % 2 === 0 ? 1 : -1) * (2.2 + Math.random() * 2.5),
      });
    }

    // 3. Velocity-stretched crimson spark streaks blasting outward
    const streakCount = isTk ? 34 : 24;
    for (let i = 0; i < streakCount; i++) {
      const a = (i / streakCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
      const spd = radius * (2.1 + Math.random() * 1.65);
      this._tmpSpawnPos.set(
        center.x + Math.cos(a) * 0.28,
        Math.max(0.28, center.y - 0.25 + Math.random() * 0.55),
        center.z + Math.sin(a) * 0.28,
      );
      this._tmpSpawnVel.set(
        Math.cos(a) * spd,
        1.5 + Math.random() * 4.2,
        Math.sin(a) * spd,
      );
      this._tmpAccel.set(0, -5.8, 0);
      this.wispyPool.emit({
        sprite: 'streak',
        pos: this._tmpSpawnPos,
        vel: this._tmpSpawnVel,
        accel: this._tmpAccel,
        drag: 2.75,
        colorStart: '#FFF0F4',
        colorMid: mainCol,
        colorEnd: tipCol,
        glow: 2.45,
        sizeStart: 0.22 + Math.random() * 0.14,
        sizeEnd: 0.05,
        opacityStart: 0.98,
        life: 0.34 + Math.random() * 0.22,
        velocityStretch: 0.18,
      });
    }

    // 4. Twinkling lingering micro-embers + chaos sigils rising around the perimeter
    const emberCount = isTk ? 24 : 18;
    for (let i = 0; i < emberCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const rad = 0.6 + Math.random() * radius * 0.78;
      this._tmpSpawnPos.set(
        center.x + Math.cos(a) * rad,
        Math.max(0.22, center.y - 0.35 + Math.random() * 0.75),
        center.z + Math.sin(a) * rad,
      );
      this._tmpSpawnVel.set(
        Math.cos(a) * (1.2 + Math.random() * 1.8),
        1.1 + Math.random() * 2.1,
        Math.sin(a) * (1.2 + Math.random() * 1.8),
      );
      this.wispyPool.emit({
        sprite: 'ember',
        pos: this._tmpSpawnPos,
        vel: this._tmpSpawnVel,
        drag: 1.5,
        colorStart: '#FFE2EC',
        colorMid: mainCol,
        colorEnd: '#8E0822',
        glow: 2.35,
        sizeStart: 0.16 + Math.random() * 0.14,
        sizeEnd: 0.03,
        opacityStart: 0.96,
        life: 0.72 + Math.random() * 0.45,
        twinkle: 0.85,
      });

      if (i % 3 === 0) {
        this.particlePool.emit({
          sprite: i % 2 === 0 ? 'chaos' : 'rune',
          pos: this._tmpSpawnPos,
          vel: this._tmpSpawnVel,
          colorStart: '#FFB8C8',
          colorEnd: tipCol,
          glow: 2.0,
          sizeStart: 0.56,
          sizeEnd: 0.08,
          life: 0.42 + Math.random() * 0.18,
          drag: 2.6,
        });
      }
    }
  }

  /**
   * Chaos Explosion / Implosion: compact (~4.2m) inward-collapsing swirling void vortex!
   * Pulls targets across CHAOS_IMPLOSION_PULL_RADIUS (10.5m) while VFX visibly shrinks & pinches inward.
   */
  private spawnChaosSphereEffect(pos: THREE.Vector3): void {
    const grp = new THREE.Group();
    const centerY = Math.max(pos.y, 0.85);
    grp.position.set(pos.x, centerY, pos.z);
    const visualRadius = 4.25;
    const isDark = this.colorVariant === 'crimson-dark';
    const mainCol = isDark ? '#FF162C' : '#FF244F';
    const corePos = this._tmpSpawnPos.set(pos.x, centerY, pos.z);

    // 1. Shrinking cone shockwave collapsing inward to center
    this.impactPool.spawnShockRing(
      this._tmpTo.set(pos.x, Math.max(0.08, centerY - 0.52), pos.z),
      mainCol,
      visualRadius * 1.05,
      0.16,
      1.1,
      0.52,
      2.15,
    );

    // 2. Dark shadow-crimson chaos wisps spawned at the outer rim & sucked violently inward
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const elev = (Math.random() - 0.42) * 0.85;
      const rad = visualRadius * (0.72 + Math.random() * 0.34);
      const horiz = Math.cos(elev * 0.65);
      this._tmpTo.set(
        pos.x + Math.cos(a) * rad * horiz,
        Math.max(0.18, centerY + Math.sin(elev) * rad * 0.48),
        pos.z + Math.sin(a) * rad * horiz,
      );
      this._tmpSpawnVel.set(Math.sin(a) * 3.8, (centerY - this._tmpTo.y) * 1.8, -Math.cos(a) * 3.8);
      this.wispyDarkPool.emit({
        sprite: i % 2 === 0 ? 'curl' : 'wisp',
        pos: this._tmpTo,
        vel: this._tmpSpawnVel,
        target: corePos,
        inwardPull: 18 + Math.random() * 7,
        swirlSpeed: 6.5,
        drag: 2.2,
        colorStart: '#460212',
        colorMid: '#260109',
        colorEnd: '#090002',
        glow: 1.0,
        sizeStart: 1.1 + Math.random() * 0.45,
        sizePeak: 1.25,
        sizeEnd: 0.14,
        opacityStart: 0.82,
        life: 0.46 + Math.random() * 0.14,
        rotSpeed: 4.5,
      });
    }

    // 3. Glowing scarlet-crimson inward-spiraling chaos energy wisps
    for (let i = 0; i < 52; i++) {
      const a = (i / 52) * Math.PI * 2 + (Math.random() - 0.5) * 0.22;
      const elev = (Math.random() - 0.4) * 0.9;
      const rad = visualRadius * (0.68 + Math.random() * 0.36);
      const horiz = Math.cos(elev * 0.65);
      this._tmpTo.set(
        pos.x + Math.cos(a) * rad * horiz,
        Math.max(0.18, centerY + Math.sin(elev) * rad * 0.52),
        pos.z + Math.sin(a) * rad * horiz,
      );
      this._tmpSpawnVel.set(Math.sin(a) * 4.4, (centerY - this._tmpTo.y) * 2.1, -Math.cos(a) * 4.4);
      this.wispyPool.emit({
        sprite: i % 2 === 0 ? 'wisp' : 'curl',
        pos: this._tmpTo,
        vel: this._tmpSpawnVel,
        target: corePos,
        inwardPull: 21 + Math.random() * 9,
        swirlSpeed: 7.8,
        drag: 2.3,
        colorStart: i % 4 === 0 ? '#FFD4E0' : mainCol,
        colorMid: '#D40C36',
        colorEnd: '#520212',
        glow: 2.1,
        sizeStart: 0.98 + Math.random() * 0.35,
        sizeEnd: 0.12,
        opacityStart: 0.92,
        life: 0.42 + Math.random() * 0.14,
        rotSpeed: 5.5,
      });
    }

    // 4. Stretched vacuum streaks pulling radially inward + central lingering embers
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + Math.random() * 0.25;
      const rad = visualRadius * (0.76 + Math.random() * 0.28);
      this._tmpTo.set(
        pos.x + Math.cos(a) * rad,
        Math.max(0.22, centerY + (Math.random() - 0.4) * 1.4),
        pos.z + Math.sin(a) * rad,
      );
      this._tmpSpawnVel.set(-Math.cos(a) * 5.2, 0, -Math.sin(a) * 5.2);
      this.wispyPool.emit({
        sprite: 'streak',
        pos: this._tmpTo,
        vel: this._tmpSpawnVel,
        target: corePos,
        inwardPull: 28 + Math.random() * 10,
        swirlSpeed: 2.8,
        drag: 1.8,
        colorStart: '#FFEAF0',
        colorMid: mainCol,
        colorEnd: '#FFFFFF',
        glow: 2.4,
        sizeStart: 0.26,
        sizeEnd: 0.08,
        opacityStart: 0.96,
        life: 0.38 + Math.random() * 0.12,
        velocityStretch: 0.16,
      });

      if (i % 2 === 0) {
        this._tmpTo.set(
          pos.x + (Math.random() - 0.5) * 1.4,
          centerY + (Math.random() - 0.3) * 0.9,
          pos.z + (Math.random() - 0.5) * 1.4,
        );
        this._tmpSpawnVel.set((Math.random() - 0.5) * 0.8, 0.8 + Math.random() * 1.1, (Math.random() - 0.5) * 0.8);
        this.wispyPool.emit({
          sprite: 'ember',
          pos: this._tmpTo,
          vel: this._tmpSpawnVel,
          drag: 1.6,
          colorStart: '#FFDDE8',
          colorEnd: mainCol,
          glow: 2.25,
          sizeStart: 0.18,
          sizeEnd: 0.03,
          life: 0.65 + Math.random() * 0.25,
          twinkle: 0.85,
        });
      }
    }

    // 5. Shrinking textured ground collapse ripple (stays flat near floor)
    const groundRippleMat = new THREE.MeshBasicMaterial({
      map: this.groundRippleTex,
      color: new THREE.Color(mainCol).multiplyScalar(1.65),
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const groundRipple = new THREE.Mesh(this.groundPlaneGeo, groundRippleMat);
    groundRipple.rotation.x = -Math.PI * 0.5;
    groundRipple.position.y = Math.max(-centerY + 0.06, -0.78);
    groundRipple.scale.setScalar(visualRadius * 1.85);

    // 6. Central singularity pinch glow
    const haloMat = new THREE.SpriteMaterial({
      map: this.boltOrbTex,
      color: new THREE.Color(isDark ? 0xff284c : 0xff4068).multiplyScalar(1.75),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      opacity: 0.72,
    });
    const halo = new THREE.Sprite(haloMat);
    halo.scale.setScalar(1.25);

    // 7. Three tilted orbital collapse rings shrinking rapidly into singularity
    const orbitRings: THREE.Mesh[] = [];
    const tilts: Array<[number, number, number]> = [
      [Math.PI * 0.5, 0, 0],
      [0.52, 0.28, 0.2],
      [-0.58, -0.34, 0.42],
    ];
    for (const [rx, ry, rz] of tilts) {
      const rMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0xff4268).multiplyScalar(1.65),
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const rMesh = new THREE.Mesh(this.ringGeo, rMat);
      rMesh.rotation.set(rx, ry, rz);
      rMesh.scale.setScalar(visualRadius);
      grp.add(rMesh);
      orbitRings.push(rMesh);
    }

    grp.add(groundRipple, halo);
    this.group.add(grp);

    this.impacts.push({
      kind: 'implosion',
      group: grp,
      groundRipple,
      halo,
      orbitRings,
      age: 0,
      life: 0.58,
      maxRadius: visualRadius,
    });
  }

  /**
   * Ground-hugging landing dust wave + deep crimson floor fissures + dark rock chunks + red sparks
   * cloning Bandi-Landing_29d7d5d3.mov faithfully on ground impact.
   */
  public spawnFlightCancelShockwave(pos: THREE.Vector3): void {
    const grp = new THREE.Group();
    grp.position.set(pos.x, Math.max(0.02, pos.y), pos.z);

    // 1. Ground-hugging deep crimson radial energy glow / fissures
    const auraMat = new THREE.MeshBasicMaterial({
      map: this.landingAuraTex,
      color: new THREE.Color(this.colorVariant === 'crimson-dark' ? '#E01424' : '#FF243A').multiplyScalar(1.35),
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const groundAura = new THREE.Mesh(this.groundPlaneGeo, auraMat);
    groundAura.rotation.x = -Math.PI * 0.5;
    groundAura.rotation.z = Math.random() * Math.PI * 2;
    groundAura.position.y = 0.05;
    groundAura.scale.setScalar(2.4);
    grp.add(groundAura);

    // 2. Subtle ground dust shockwave ring racing along the floor
    const dustRingMat = new THREE.MeshBasicMaterial({
      color: 0x7a5c49,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      depthWrite: false,
    });
    const groundDustRing = new THREE.Mesh(this.ringGeo, dustRingMat);
    groundDustRing.rotation.x = -Math.PI * 0.5;
    groundDustRing.position.y = 0.06;
    groundDustRing.scale.setScalar(1.0);
    grp.add(groundDustRing);

    // 3. Wide billowing earthy brown/tan/charcoal dust cloud wave + inner crimson-lit dust
    const dustPalette = [
      0x866854, // warm tan-brown
      0x6f5545, // earthy brown
      0x584439, // dark dusty brown
      0x3d312c, // charcoal dust
      0x76322d, // inner crimson-lit dust
    ];
    const dustSprites: THREE.Sprite[] = [];
    const dustDirs: THREE.Vector3[] = [];
    const dustBaseSpeeds: number[] = [];
    const dustStartScales: number[] = [];
    const dustEndScales: number[] = [];
    const dustMaxOpacities: number[] = [];
    const dustCount = 30;
    for (let i = 0; i < dustCount; i++) {
      const isInner = i < 8;
      const a =
        ((i % (isInner ? 8 : 22)) / (isInner ? 8 : 22)) * Math.PI * 2 +
        (Math.random() - 0.5) * 0.28;
      const dir = new THREE.Vector3(
        Math.cos(a),
        isInner ? 0.08 + Math.random() * 0.14 : 0.04 + Math.random() * 0.12,
        Math.sin(a),
      ).normalize();
      const colHex = isInner
        ? i % 2 === 0
          ? 0x76322d
          : 0x5c2e2a
        : dustPalette[i % 4];
      const dMat = new THREE.SpriteMaterial({
        map: this.dustTex,
        color: colHex,
        transparent: true,
        opacity: isInner ? 0.58 : 0.64,
        blending: THREE.NormalBlending,
        depthWrite: false,
        rotation: Math.random() * Math.PI * 2,
      });
      const sp = new THREE.Sprite(dMat);
      const startS = isInner ? 0.85 + Math.random() * 0.35 : 1.05 + Math.random() * 0.5;
      const endS = isInner ? 2.4 + Math.random() * 0.65 : 3.1 + Math.random() * 1.1;
      sp.scale.setScalar(startS);
      sp.position.set(Math.cos(a) * 0.5, 0.25 + Math.random() * 0.25, Math.sin(a) * 0.5);
      grp.add(sp);
      dustSprites.push(sp);
      dustDirs.push(dir);
      dustBaseSpeeds.push(
        isInner
          ? SCARLET_FLIGHT_CANCEL_RADIUS * (0.48 + Math.random() * 0.34)
          : SCARLET_FLIGHT_CANCEL_RADIUS * (0.95 + Math.random() * 0.45),
      );
      dustStartScales.push(startS);
      dustEndScales.push(endS);
      dustMaxOpacities.push(isInner ? 0.54 : 0.62);
    }

    // 4. Small dark rock/debris chunks bursting radially outward & falling with gravity
    const rocks: THREE.Mesh[] = [];
    const rockVels: THREE.Vector3[] = [];
    const rockRotVels: THREE.Vector3[] = [];
    const rockCount = 14;
    for (let i = 0; i < rockCount; i++) {
      const a = (i / rockCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const rMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0x1e191b : 0x2a2325,
        transparent: true,
        opacity: 0.96,
      });
      const rock = new THREE.Mesh(this.rockChunkGeo, rMat);
      const s = 0.65 + Math.random() * 0.75;
      rock.scale.set(s * 1.15, s * 0.8, s);
      rock.position.set(Math.cos(a) * 0.4, 0.16, Math.sin(a) * 0.4);
      rock.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      grp.add(rock);
      rocks.push(rock);
      const hSpd = 4.0 + Math.random() * 5.8;
      rockVels.push(
        new THREE.Vector3(Math.cos(a) * hSpd, 3.8 + Math.random() * 4.8, Math.sin(a) * hSpd),
      );
      rockRotVels.push(
        new THREE.Vector3(
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14,
        ),
      );
    }

    // 5. Crisp glowing crimson/orange-red sparks scattering radially across the dust cloud
    for (let i = 0; i < 42; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 4.8 + Math.random() * 8.2;
      this._tmpSpawnPos.set(
        grp.position.x + Math.cos(a) * (0.3 + Math.random() * 0.9),
        grp.position.y + 0.14 + Math.random() * 0.45,
        grp.position.z + Math.sin(a) * (0.3 + Math.random() * 0.9),
      );
      this._tmpSpawnVel.set(
        Math.cos(a) * spd,
        1.4 + Math.random() * 3.8,
        Math.sin(a) * spd,
      );
      this.particlePool.emit({
        sprite: i % 4 === 0 ? 'orb' : 'spark',
        pos: this._tmpSpawnPos,
        vel: this._tmpSpawnVel,
        accel: this._tmpDir.set(0, -7.2, 0),
        colorStart: i % 3 === 0 ? '#FF8B78' : '#FF2E48',
        colorEnd: '#780614',
        glow: 2.35,
        sizeStart: 0.16 + Math.random() * 0.14,
        sizeEnd: 0.03,
        life: 0.48 + Math.random() * 0.36,
        drag: 2.1,
      });
    }

    this.group.add(grp);

    this.impacts.push({
      kind: 'flight-explosion',
      group: grp,
      groundAura,
      groundDustRing,
      dustSprites,
      dustDirs,
      dustBaseSpeeds,
      dustStartScales,
      dustEndScales,
      dustMaxOpacities,
      rocks,
      rockVels,
      rockRotVels,
      age: 0,
      life: 1.08,
      maxRadius: SCARLET_FLIGHT_CANCEL_RADIUS,
    });
  }

  /**
   * Supernatural crimson & dark-red revival burst erupted around Scarlet Witch on Respawn.
   */
  public spawnRevivalBurst(pos: THREE.Vector3): void {
    this.spawnBodyMistCloud(pos);

    const grp = new THREE.Group();
    const centerY = Math.max(pos.y, 0.9);
    grp.position.set(pos.x, centerY, pos.z);
    this.emitChaosOutwardParticleBurst(grp.position, 4.8, 'revival');

    const groundRippleMat = new THREE.MeshBasicMaterial({
      map: this.groundRippleTex,
      color: new THREE.Color(0xff2c58).multiplyScalar(1.65),
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const groundRipple = new THREE.Mesh(this.groundPlaneGeo, groundRippleMat);
    groundRipple.rotation.x = -Math.PI * 0.5;
    groundRipple.position.y = Math.max(-centerY + 0.06, -0.84);
    groundRipple.scale.setScalar(1.2);

    const haloMat = new THREE.SpriteMaterial({
      map: this.boltOrbTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      opacity: 0.96,
    });
    const halo = new THREE.Sprite(haloMat);
    halo.scale.setScalar(3.4);

    const orbitRings: THREE.Mesh[] = [];
    const tilts: Array<[number, number, number]> = [
      [Math.PI / 2, 0, 0],
      [0.42, 0.3, 0.22],
      [-0.45, -0.28, 0.35],
    ];
    for (const [rx, ry, rz] of tilts) {
      const rMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0xff4669).multiplyScalar(1.55),
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        depthWrite: false,
      });
      const rMesh = new THREE.Mesh(this.ringGeo, rMat);
      rMesh.rotation.set(rx, ry, rz);
      rMesh.scale.setScalar(0.5);
      grp.add(rMesh);
      orbitRings.push(rMesh);
    }

    grp.add(groundRipple, halo);
    this.group.add(grp);

    this.impacts.push({
      kind: 'eruption',
      group: grp,
      groundRipple,
      halo,
      orbitRings,
      age: 0,
      life: 0.62,
      maxRadius: 4.8,
    });
  }

  /**
   * Darkhold Telekinetic Explosion (TK Blast): outward-releasing Roblox ParticleEmitter
   * crimson chaos eruption with ground-racing wisps curling into perimeter pillars & spark streaks.
   */
  public spawnTelekineticExplosion(pos: THREE.Vector3): void {
    this.spawnBodyMistCloud(pos);

    const grp = new THREE.Group();
    const centerY = Math.max(pos.y + 0.85, 0.9);
    grp.position.set(pos.x, centerY, pos.z);
    this.emitChaosOutwardParticleBurst(grp.position, TELEKINETIC_EXPLOSION_RADIUS, 'tk');

    const groundRippleMat = new THREE.MeshBasicMaterial({
      map: this.groundRippleTex,
      color: new THREE.Color(0xff244c).multiplyScalar(1.75),
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const groundRipple = new THREE.Mesh(this.groundPlaneGeo, groundRippleMat);
    groundRipple.rotation.x = -Math.PI * 0.5;
    groundRipple.position.y = Math.max(-centerY + 0.06, -0.84);
    groundRipple.scale.setScalar(1.2);

    const haloMat = new THREE.SpriteMaterial({
      map: this.boltOrbTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      opacity: 0.98,
    });
    const halo = new THREE.Sprite(haloMat);
    halo.scale.setScalar(3.6);

    const orbitRings: THREE.Mesh[] = [];
    const tilts: Array<[number, number, number]> = [
      [Math.PI / 2, 0, 0],
      [0.35, 0.25, -0.22],
      [-0.38, -0.3, 0.28],
    ];
    for (const [rx, ry, rz] of tilts) {
      const rMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0xff547a).multiplyScalar(1.6),
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        depthWrite: false,
      });
      const rMesh = new THREE.Mesh(this.ringGeo, rMat);
      rMesh.rotation.set(rx, ry, rz);
      rMesh.scale.setScalar(0.5);
      grp.add(rMesh);
      orbitRings.push(rMesh);
    }

    grp.add(groundRipple, halo);
    this.group.add(grp);

    this.impacts.push({
      kind: 'eruption',
      group: grp,
      groundRipple,
      halo,
      orbitRings,
      age: 0,
      life: 0.56,
      maxRadius: TELEKINETIC_EXPLOSION_RADIUS,
    });
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    flightActive: boolean,
    targets: ReadonlyArray<CombatTargetProbe>,
    onBoltHit: (
      targetId: string,
      hitDir: THREE.Vector3,
      hitPos: THREE.Vector3,
      damage: number,
    ) => void,
    onImplosionDetonate: (center: THREE.Vector3) => void,
  ): void {
    const safeDt = Math.min(dt, 0.05);
    this.particlePool.update(safeDt);
    this.smokePool.update(safeDt);
    this.wispyDarkPool.update(safeDt);
    this.wispyPool.update(safeDt);
    this.impactPool.update(safeDt);

    // 1. Flight localized dark-red mist + glowing chaos glyphs around legs & lower torso
    if (flightActive) {
      this.flightEmitAccum += safeDt;
      while (this.flightEmitAccum >= 0.045) {
        this.flightEmitAccum -= 0.045;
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
          p.life = 0.68 + Math.random() * 0.28;
          const angle = Math.random() * Math.PI * 2;
          const rad = 0.14 + Math.random() * 0.28;
          p.offset.set(
            Math.cos(angle) * rad,
            0.22 + Math.random() * 0.62,
            Math.sin(angle) * rad,
          );
          p.vel.set(
            Math.cos(angle) * 0.18,
            -0.25 + Math.random() * 0.25,
            Math.sin(angle) * 0.18,
          );
          p.startScale = 0.44 + Math.random() * 0.22;
          p.endScale = 0.78 + Math.random() * 0.28;
          p.maxOpacity = 0.56;
          p.sprite.position.copy(playerPos).add(p.offset);
          p.sprite.visible = true;

          this.particlePool.emit({
            sprite: Math.random() > 0.45 ? 'chaos' : 'spark',
            pos: p.sprite.position,
            vel: p.vel,
            colorStart: this.colorVariant === 'crimson-dark' ? '#FF2434' : '#FF3860',
            colorEnd: '#580212',
            glow: 1.8,
            sizeStart: 0.26,
            sizeEnd: 0.05,
            life: 0.42,
          });
        }
      }
    } else {
      this.flightEmitAccum = 0;
    }

    for (let i = 0; i < this.flightMistPool.length; i++) {
      const p = this.flightMistPool[i];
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
      const scale = THREE.MathUtils.lerp(p.startScale, p.endScale, t);
      p.sprite.scale.setScalar(scale);
      const fade = Math.sin(t * Math.PI);
      (p.sprite.material as THREE.SpriteMaterial).opacity = p.maxOpacity * fade;
    }

    // 2. Teleport origin/arrival crimson mist clouds
    for (let i = 0; i < this.burstMistPool.length; i++) {
      const p = this.burstMistPool[i];
      if (!p.active) continue;
      p.age += safeDt;
      if (p.age >= p.life) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }
      const t = p.age / p.life;
      p.sprite.position.addScaledVector(p.vel, safeDt);
      p.vel.multiplyScalar(Math.exp(-3.5 * safeDt));
      p.sprite.scale.setScalar(THREE.MathUtils.lerp(p.startScale, p.endScale, t));
      (p.sprite.material as THREE.SpriteMaterial).opacity =
        p.maxOpacity * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.5) * (1 - t);
    }

    // 3. Chaos Bolt Projectiles (Curved Cubic Bezier Paths + RobloxTrail + particle wisps)
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.prevPos.copy(b.group.position);
      b.t = Math.min(1, b.t + safeDt / b.duration);
      const u = 1 - b.t;
      const w0 = u * u * u;
      const w1 = 3 * u * u * b.t;
      const w2 = 3 * u * b.t * b.t;
      const w3 = b.t * b.t * b.t;

      b.group.position.set(
        w0 * b.p0.x + w1 * b.p1.x + w2 * b.p2.x + w3 * b.p3.x,
        w0 * b.p0.y + w1 * b.p1.y + w2 * b.p2.y + w3 * b.p3.y,
        w0 * b.p0.z + w1 * b.p1.z + w2 * b.p2.z + w3 * b.p3.z,
      );
      b.trail.update(safeDt, true, b.group.position);

      b.particleAccum += safeDt;
      if (b.particleAccum >= 0.025) {
        b.particleAccum = 0;
        this._tmpSpawnVel.set(
          (Math.random() - 0.5) * 1.1,
          (Math.random() - 0.3) * 0.9,
          (Math.random() - 0.5) * 1.1,
        );
        this.particlePool.emit({
          sprite: Math.random() > 0.5 ? 'chaos' : 'spark',
          pos: b.group.position,
          vel: this._tmpSpawnVel,
          colorStart: b.isSupreme ? '#FF3A4A' : '#FF4870',
          colorEnd: '#580210',
          glow: 2.0,
          sizeStart: b.isSupreme ? 0.36 : 0.24,
          sizeEnd: 0.05,
          life: 0.24,
          velocityStretch: 0.08,
        });
      }

      let collided = false;
      const blockedByWall = !hasLineOfSight(
        b.prevPos.x,
        b.prevPos.y,
        b.prevPos.z,
        b.group.position.x,
        b.group.position.y,
        b.group.position.z,
      );
      if (blockedByWall) {
        b.group.position.copy(b.prevPos);
        this.spawnBoltImpact(b.group.position);
        collided = true;
      } else {
        this._tmpDir.copy(b.group.position).sub(b.prevPos);
        const segLenSq = this._tmpDir.lengthSq();

        for (let k = 0; k < targets.length; k++) {
          const trg = targets[k];
          if (b.hitIds.has(trg.id)) continue;
          // Closest point on [prevPos -> currentPos] to NPC body center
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

          const dx = px - cx;
          const dz = pz - cz;
          const dy = py - cy;
          const hitRadius = trg.radius + 0.36;
          if (dx * dx + dz * dz <= hitRadius * hitRadius && Math.abs(dy) <= trg.height * 0.65) {
            b.hitIds.add(trg.id);
            b.group.position.set(px, py, pz);
            this.spawnBoltImpact(b.group.position);
            this._tmpTo.copy(this._tmpDir).setY(0);
            if (this._tmpTo.lengthSq() < 1e-5) {
              this._tmpTo.copy(b.p3).sub(b.p0).setY(0);
            }
            if (this._tmpTo.lengthSq() > 1e-5) this._tmpTo.normalize();
            else this._tmpTo.set(0, 0, -1);
            onBoltHit(trg.id, this._tmpTo, b.group.position, b.damage);
            collided = true;
            break;
          }
        }
      }

      if (!collided && (b.t >= 1 || b.group.position.y <= 0.06)) {
        this.spawnBoltImpact(b.group.position);
        collided = true;
      }

      if (collided) {
        this.removeBolt(i);
      }
    }

    // 4. Chaos Explosion Orbs -> Spherical 3D Supernatural Detonation
    for (let i = this.implosionOrbs.length - 1; i >= 0; i--) {
      const orb = this.implosionOrbs[i];
      orb.age += safeDt;
      this._tmpDir.copy(orb.group.position);
      orb.group.position.addScaledVector(orb.vel, safeDt);

      const orbHitWall = !hasLineOfSight(
        this._tmpDir.x,
        this._tmpDir.y,
        this._tmpDir.z,
        orb.group.position.x,
        orb.group.position.y,
        orb.group.position.z,
      );
      if (orbHitWall) {
        orb.group.position.copy(this._tmpDir);
      }

      let hitTargetEarly = false;
      if (!orbHitWall) {
        const segX = orb.group.position.x - this._tmpDir.x;
        const segY = orb.group.position.y - this._tmpDir.y;
        const segZ = orb.group.position.z - this._tmpDir.z;
        const segLenSq = segX * segX + segY * segY + segZ * segZ;
        for (let k = 0; k < targets.length; k++) {
          const trg = targets[k];
          const cy = trg.position.y + trg.height * 0.52;
          let alpha = 1;
          if (segLenSq > 1e-6) {
            alpha = THREE.MathUtils.clamp(
              ((trg.position.x - this._tmpDir.x) * segX +
                (cy - this._tmpDir.y) * segY +
                (trg.position.z - this._tmpDir.z) * segZ) /
                segLenSq,
              0,
              1,
            );
          }
          const px = this._tmpDir.x + segX * alpha;
          const py = this._tmpDir.y + segY * alpha;
          const pz = this._tmpDir.z + segZ * alpha;
          const dx = px - trg.position.x;
          const dz = pz - trg.position.z;
          const hitR = trg.radius + 0.42;
          if (
            dx * dx + dz * dz <= hitR * hitR &&
            py >= trg.position.y - 0.1 &&
            py <= trg.position.y + trg.height + 0.15
          ) {
            orb.group.position.set(px, py, pz);
            hitTargetEarly = true;
            break;
          }
        }
      }

      if (orbHitWall || hitTargetEarly || orb.age >= orb.maxAge || orb.group.position.y <= 0.15) {
        const detonatePos = this._tmpTo.copy(
          orbHitWall || hitTargetEarly ? orb.group.position : orb.target,
        );
        detonatePos.y = Math.max(detonatePos.y, 0.85);
        this.spawnChaosSphereEffect(detonatePos);
        onImplosionDetonate(detonatePos);
        this.removeImplosionOrb(i);
      }
    }

    // 5. Impact Bursts & Spherical Supernatural Explosions
    for (let i = this.impacts.length - 1; i >= 0; i--) {
      const imp = this.impacts[i];
      imp.age += safeDt;
      const t = THREE.MathUtils.clamp(imp.age / imp.life, 0, 1);

      if (imp.kind === 'bolt') {
        const s = THREE.MathUtils.lerp(0.18, imp.maxRadius, 1 - (1 - t) * (1 - t));
        imp.ring.scale.setScalar(s);
        (imp.ring.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.9;
        imp.core.scale.setScalar(0.65 * (1 - t * 0.7));
        (imp.core.material as THREE.SpriteMaterial).opacity = 1 - t;
      } else if (imp.kind === 'flight-explosion') {
        const auraExpand = 1 - Math.pow(1 - Math.min(1, t / 0.25), 3);
        const auraScale = THREE.MathUtils.lerp(2.4, imp.maxRadius * 1.95, auraExpand);
        imp.groundAura.scale.setScalar(auraScale);
        const auraFade = t < 0.18 ? 1 : Math.pow(Math.max(0, 1 - (t - 0.18) / 0.82), 1.45);
        (imp.groundAura.material as THREE.MeshBasicMaterial).opacity = 0.88 * auraFade;

        const ringExpand = 1 - Math.pow(1 - Math.min(1, t / 0.48), 2.8);
        imp.groundDustRing.scale.setScalar(
          THREE.MathUtils.lerp(1.0, imp.maxRadius * 1.45, ringExpand),
        );
        (imp.groundDustRing.material as THREE.MeshBasicMaterial).opacity =
          0.38 * Math.pow(Math.max(0, 1 - t / 0.58), 1.4);

        const dustMoveEase = 1 - Math.pow(1 - t, 3.1);
        const dustFade =
          t < 0.1 ? t / 0.1 : Math.pow(Math.max(0, 1 - (t - 0.1) / 0.9), 1.28);
        for (let d = 0; d < imp.dustSprites.length; d++) {
          const sp = imp.dustSprites[d];
          const travel = imp.dustBaseSpeeds[d] * dustMoveEase;
          sp.position
            .copy(imp.dustDirs[d])
            .multiplyScalar(travel);
          sp.position.y += 0.22 + dustMoveEase * 0.45;
          sp.scale.setScalar(
            THREE.MathUtils.lerp(imp.dustStartScales[d], imp.dustEndScales[d], dustMoveEase),
          );
          const dMat = sp.material as THREE.SpriteMaterial;
          dMat.rotation += safeDt * (d % 2 === 0 ? 0.85 : -0.75);
          dMat.opacity = imp.dustMaxOpacities[d] * dustFade;
        }

        const rockFade = t > 0.72 ? Math.max(0, 1 - (t - 0.72) / 0.28) : 1;
        for (let r = 0; r < imp.rocks.length; r++) {
          const rk = imp.rocks[r];
          const vel = imp.rockVels[r];
          vel.y -= 21 * safeDt;
          rk.position.addScaledVector(vel, safeDt);
          if (rk.position.y < 0.08) {
            rk.position.y = 0.08;
            vel.y = Math.abs(vel.y) * 0.28;
            vel.x *= 0.65;
            vel.z *= 0.65;
          }
          rk.rotation.x += imp.rockRotVels[r].x * safeDt;
          rk.rotation.y += imp.rockRotVels[r].y * safeDt;
          rk.rotation.z += imp.rockRotVels[r].z * safeDt;
          (rk.material as THREE.MeshBasicMaterial).opacity = 0.96 * rockFade;
        }
      } else if (imp.kind === 'implosion') {
        // Inward-collapsing / shrinking Chaos Implosion
        const collapseEase = Math.pow(t, 0.72);
        const radiusNow = THREE.MathUtils.lerp(imp.maxRadius, 0.12, collapseEase);
        const fadeOut = t < 0.7 ? 1 : Math.max(0, 1 - (t - 0.7) / 0.3);

        imp.groundRipple.scale.setScalar(Math.max(0.18, radiusNow * 1.85));
        imp.groundRipple.rotation.z -= safeDt * 3.8;
        (imp.groundRipple.material as THREE.MeshBasicMaterial).opacity =
          0.88 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5) * fadeOut;

        const pinchCurve =
          t < 0.58
            ? THREE.MathUtils.lerp(1.0, 2.35, t / 0.58)
            : THREE.MathUtils.lerp(2.35, 0.08, (t - 0.58) / 0.42);
        imp.halo.scale.setScalar(Math.max(0.08, pinchCurve));
        (imp.halo.material as THREE.SpriteMaterial).opacity =
          (t < 0.58 ? 0.55 + (t / 0.58) * 0.42 : Math.max(0, 1 - (t - 0.58) / 0.42));

        const spinBoost = 1 + collapseEase * 3.2;
        for (let r = 0; r < imp.orbitRings.length; r++) {
          const ring = imp.orbitRings[r];
          ring.scale.setScalar(Math.max(0.08, radiusNow * (0.92 + r * 0.06)));
          ring.rotation.x += safeDt * (2.4 + r * 0.8) * spinBoost;
          ring.rotation.y += safeDt * (2.8 - r * 0.6) * spinBoost;
          (ring.material as THREE.MeshBasicMaterial).opacity = 0.84 * fadeOut;
        }
      } else {
        // Outward-releasing Scarlet Chaos Eruption (TK Blast & Revival Burst)
        const easeOut = 1 - Math.pow(1 - t, 3);
        const radiusNow = THREE.MathUtils.lerp(0.65, imp.maxRadius, easeOut);
        const fade = t < 0.45 ? 1 : Math.max(0, 1 - (t - 0.45) / 0.55);

        imp.groundRipple.scale.setScalar(THREE.MathUtils.lerp(1.4, imp.maxRadius * 2.1, easeOut));
        imp.groundRipple.rotation.z += safeDt * 1.4;
        (imp.groundRipple.material as THREE.MeshBasicMaterial).opacity =
          0.92 * Math.pow(Math.max(0, 1 - t), 1.35);

        imp.halo.scale.setScalar(THREE.MathUtils.lerp(3.2, 0.45, Math.pow(t, 0.7)));
        (imp.halo.material as THREE.SpriteMaterial).opacity = 0.94 * Math.pow(1 - t, 1.8);

        for (let r = 0; r < imp.orbitRings.length; r++) {
          const ring = imp.orbitRings[r];
          ring.scale.setScalar(radiusNow * (0.86 + r * 0.08));
          ring.rotation.x += safeDt * (1.6 + r * 0.5);
          ring.rotation.y += safeDt * (2.0 - r * 0.4);
          (ring.material as THREE.MeshBasicMaterial).opacity = 0.78 * fade * (1 - t);
        }
      }

      if (imp.age >= imp.life) {
        this.removeImpact(i);
      }
    }
  }

  private removeBolt(idx: number): void {
    const b = this.bolts[idx];
    b.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite) {
        (obj.material as THREE.Material).dispose();
      }
    });
    this.group.remove(b.group);
    this.group.remove(b.trail.mesh);
    b.trail.dispose();
    this.bolts.splice(idx, 1);
  }

  private removeImplosionOrb(idx: number): void {
    const orb = this.implosionOrbs[idx];
    orb.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite) {
        (obj.material as THREE.Material).dispose();
      }
    });
    this.group.remove(orb.group);
    this.implosionOrbs.splice(idx, 1);
  }

  private removeImpact(idx: number): void {
    const imp = this.impacts[idx];
    imp.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite) {
        (obj.material as THREE.Material).dispose();
      }
    });
    this.group.remove(imp.group);
    this.impacts.splice(idx, 1);
  }

  public clearActiveProjectiles(): void {
    for (let i = this.bolts.length - 1; i >= 0; i--) this.removeBolt(i);
    for (let i = this.implosionOrbs.length - 1; i >= 0; i--) this.removeImplosionOrb(i);
    for (let i = this.impacts.length - 1; i >= 0; i--) this.removeImpact(i);
    this.particlePool.clear();
    this.smokePool.clear();
    this.wispyPool.clear();
    this.wispyDarkPool.clear();
    this.impactPool.clear();
    for (const p of this.flightMistPool) {
      p.active = false;
      p.sprite.visible = false;
    }
    for (const p of this.burstMistPool) {
      p.active = false;
      p.sprite.visible = false;
    }
  }

  public dispose(): void {
    this.clearActiveProjectiles();
    this.particlePool.dispose();
    this.smokePool.dispose();
    this.wispyPool.dispose();
    this.wispyDarkPool.dispose();
    this.impactPool.dispose();
    for (const p of this.flightMistPool) {
      (p.sprite.material as THREE.Material).dispose();
    }
    for (const p of this.burstMistPool) {
      (p.sprite.material as THREE.Material).dispose();
    }
    this.ringGeo.dispose();
    this.groundPlaneGeo.dispose();
    this.rockChunkGeo.dispose();
    this.boltGeo.dispose();
    this.implosionCoreGeo.dispose();
  }
}

function createDarkholdPageTexture(
  rightPage: boolean,
  variant: 'crimson' | 'purple' = 'crimson',
): THREE.CanvasTexture {
  const key = `${variant}:${rightPage ? 'r' : 'l'}`;
  const cached = darkholdPageTexCache.get(key);
  if (cached) return cached;

  const isPurple = variant === 'purple';
  const w = 128;
  const h = 160;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Aged charred parchment base with glowing ember rim
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, h * 0.65);
  grad.addColorStop(0.0, isPurple ? '#EAE0F5' : '#E9D4B5');
  grad.addColorStop(0.65, isPurple ? '#BDA8D9' : '#C8A57E');
  grad.addColorStop(0.88, isPurple ? '#4E236F' : '#6B2A1E');
  grad.addColorStop(1.0, isPurple ? '#1C092C' : '#2C0A0C');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle charred edge scorch border
  ctx.strokeStyle = isPurple ? 'rgba(182, 72, 255, 0.7)' : 'rgba(255, 76, 36, 0.65)';
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, w - 6, h - 6);

  ctx.strokeStyle = isPurple ? '#220B38' : '#2A0E12';
  ctx.lineWidth = 2.2;
  ctx.fillStyle = isPurple ? 'rgba(148, 36, 232, 0.34)' : 'rgba(170, 20, 42, 0.32)';

  if (rightPage) {
    // Prophecy Sigil (mystic crown / coven geometry)
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.34, 24, Math.PI, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(w * 0.32, h * 0.36);
    ctx.lineTo(w * 0.4, h * 0.16);
    ctx.lineTo(w * 0.5, h * 0.28);
    ctx.lineTo(w * 0.6, h * 0.16);
    ctx.lineTo(w * 0.68, h * 0.36);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.34);
    ctx.lineTo(w * 0.72, h * 0.56);
    ctx.lineTo(w * 0.5, h * 0.84);
    ctx.lineTo(w * 0.28, h * 0.56);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.56, 10, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // Occult arcane rings & eldritch runes
    for (const cy of [h * 0.3, h * 0.55, h * 0.76]) {
      ctx.beginPath();
      ctx.arc(w * 0.5, cy, 18, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.14);
    ctx.lineTo(w * 0.5, h * 0.9);
    ctx.moveTo(w * 0.24, h * 0.55);
    ctx.lineTo(w * 0.76, h * 0.55);
    ctx.stroke();

    ctx.fillStyle = isPurple ? '#220B38' : '#2A0E12';
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(18, 22 + i * 20, 14, 3);
      ctx.fillRect(w - 32, 22 + i * 20, 14, 3);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  darkholdPageTexCache.set(key, tex);
  return tex;
}

interface BookEmber {
  sprite: THREE.Sprite;
  age: number;
  life: number;
  offset: THREE.Vector3;
  vel: THREE.Vector3;
}

/**
 * Articulated 3D floating Darkhold Grimoire summoned beside Scarlet Witch.
 * Opens smoothly on summon, hovers with subtle mystic bob & ember particles,
 * and folds shut cleanly on dismissal or cooldown.
 */
export class DarkholdBookVfx {
  public readonly group = new THREE.Group();
  private readonly bookRig = new THREE.Group();
  private readonly leftPivot = new THREE.Group();
  private readonly rightPivot = new THREE.Group();
  private readonly pageGlowSprite: THREE.Sprite;
  private readonly embers: BookEmber[] = [];

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  private openAmount = 0; // 0 = closed, 1 = open
  private active = false;
  private closing = false;
  private time = 0;

  private readonly _fwd = new THREE.Vector3();
  private readonly _right = new THREE.Vector3();
  private readonly _targetPos = new THREE.Vector3();

  constructor(variant: 'crimson' | 'purple' = 'crimson') {
    this.group.visible = false;
    const isPurple = variant === 'purple';

    const coverMat = new THREE.MeshStandardMaterial({
      color: isPurple ? 0x26123a : 0x3b1b22,
      roughness: 0.78,
      metalness: 0.18,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: isPurple ? 0x70568a : 0x7b5638,
      roughness: 0.36,
      metalness: 0.74,
    });
    const crimsonAccentMat = new THREE.MeshStandardMaterial({
      color: isPurple ? 0x9b2eff : 0xa1122e,
      emissive: isPurple ? 0x560b96 : 0x620618,
      emissiveIntensity: 0.85,
      roughness: 0.42,
      metalness: 0.35,
    });

    const leftPageTex = createDarkholdPageTexture(false, variant);
    const rightPageTex = createDarkholdPageTexture(true, variant);
    const emberTex = isPurple
      ? createSoftChaosTexture(
          'rgba(244, 214, 255, 1.0)',
          'rgba(168, 56, 255, 0.85)',
          'rgba(82, 12, 152, 0.16)',
        )
      : createSoftChaosTexture(
          'rgba(255, 224, 190, 1.0)',
          'rgba(255, 52, 68, 0.85)',
          'rgba(165, 10, 26, 0.15)',
        );

    const leftPageMat = new THREE.MeshBasicMaterial({ map: leftPageTex });
    const rightPageMat = new THREE.MeshBasicMaterial({ map: rightPageTex });
    const pageEdgeMat = new THREE.MeshStandardMaterial({
      color: isPurple ? 0x86709e : 0x9c795b,
      roughness: 0.9,
      metalness: 0.0,
    });
    this.materials.push(
      coverMat,
      trimMat,
      crimsonAccentMat,
      leftPageMat,
      rightPageMat,
      pageEdgeMat,
    );

    // Central spine
    const spineGeo = new THREE.BoxGeometry(0.055, 0.46, 0.06);
    const spineMesh = new THREE.Mesh(spineGeo, trimMat);
    this.geometries.push(spineGeo);
    this.bookRig.add(spineMesh);

    // Shared cover/page geometries
    const coverGeo = new THREE.BoxGeometry(0.28, 0.45, 0.024);
    const frameTopGeo = new THREE.BoxGeometry(0.29, 0.04, 0.032);
    const crestGeo = new THREE.OctahedronGeometry(0.055, 0);
    const pageBlockGeo = new THREE.BoxGeometry(0.245, 0.4, 0.022);
    const pageFaceGeo = new THREE.PlaneGeometry(0.242, 0.395);
    this.geometries.push(coverGeo, frameTopGeo, crestGeo, pageBlockGeo, pageFaceGeo);

    // Left Wing Hinge
    this.leftPivot.position.set(-0.022, 0, 0);
    const leftCover = new THREE.Mesh(coverGeo, coverMat);
    leftCover.position.set(-0.14, 0, -0.014);
    const leftTopTrim = new THREE.Mesh(frameTopGeo, trimMat);
    leftTopTrim.position.set(-0.14, 0.21, -0.014);
    const leftBotTrim = new THREE.Mesh(frameTopGeo, trimMat);
    leftBotTrim.position.set(-0.14, -0.21, -0.014);
    const leftCrest = new THREE.Mesh(crestGeo, crimsonAccentMat);
    leftCrest.position.set(-0.14, 0, -0.03);
    leftCrest.scale.set(1, 1.35, 0.45);
    const leftPages = new THREE.Mesh(pageBlockGeo, pageEdgeMat);
    leftPages.position.set(-0.128, 0, 0.012);
    const leftPageFace = new THREE.Mesh(pageFaceGeo, leftPageMat);
    leftPageFace.position.set(-0.128, 0, 0.025);
    this.leftPivot.add(
      leftCover,
      leftTopTrim,
      leftBotTrim,
      leftCrest,
      leftPages,
      leftPageFace,
    );

    // Right Wing Hinge
    this.rightPivot.position.set(0.022, 0, 0);
    const rightCover = new THREE.Mesh(coverGeo, coverMat);
    rightCover.position.set(0.14, 0, -0.014);
    const rightTopTrim = new THREE.Mesh(frameTopGeo, trimMat);
    rightTopTrim.position.set(0.14, 0.21, -0.014);
    const rightBotTrim = new THREE.Mesh(frameTopGeo, trimMat);
    rightBotTrim.position.set(0.14, -0.21, -0.014);
    const rightCrest = new THREE.Mesh(crestGeo, crimsonAccentMat);
    rightCrest.position.set(0.14, 0, -0.03);
    rightCrest.scale.set(1, 1.35, 0.45);
    const rightPages = new THREE.Mesh(pageBlockGeo, pageEdgeMat);
    rightPages.position.set(0.128, 0, 0.012);
    const rightPageFace = new THREE.Mesh(pageFaceGeo, rightPageMat);
    rightPageFace.position.set(0.128, 0, 0.025);
    this.rightPivot.add(
      rightCover,
      rightTopTrim,
      rightBotTrim,
      rightCrest,
      rightPages,
      rightPageFace,
    );

    // Additive Crimson Rune Halo hovering between open pages
    const glowMat = new THREE.SpriteMaterial({
      map: emberTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.72,
    });
    this.materials.push(glowMat);
    this.pageGlowSprite = new THREE.Sprite(glowMat);
    this.pageGlowSprite.position.set(0, 0.02, 0.14);
    this.pageGlowSprite.scale.setScalar(0.55);

    this.bookRig.add(this.leftPivot, this.rightPivot, this.pageGlowSprite);
    this.group.add(this.bookRig);

    // Orbiting dark-crimson ember pool
    for (let i = 0; i < 12; i++) {
      const eMat = new THREE.SpriteMaterial({
        map: emberTex,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0,
      });
      this.materials.push(eMat);
      const sp = new THREE.Sprite(eMat);
      sp.scale.setScalar(0.12);
      this.bookRig.add(sp);
      const angle = (i / 12) * Math.PI * 2;
      this.embers.push({
        sprite: sp,
        age: Math.random() * 0.9,
        life: 0.75 + Math.random() * 0.45,
        offset: new THREE.Vector3(Math.cos(angle) * 0.25, -0.15, Math.sin(angle) * 0.14),
        vel: new THREE.Vector3(Math.cos(angle) * 0.12, 0.42 + Math.random() * 0.25, 0.06),
      });
    }
  }

  public setOpen(isOpen: boolean, immediate = false): void {
    if (isOpen) {
      this.active = true;
      this.closing = false;
      this.group.visible = true;
      if (immediate) this.openAmount = 1;
    } else if (this.active) {
      this.active = false;
      this.closing = true;
      if (immediate) {
        this.openAmount = 0;
        this.closing = false;
        this.group.visible = false;
      }
    } else if (immediate) {
      this.openAmount = 0;
      this.closing = false;
      this.group.visible = false;
    }
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    facingYaw: number,
    hiddenByTeleport: boolean,
  ): void {
    if (!this.active && !this.closing) {
      this.group.visible = false;
      return;
    }

    const safeDt = Math.min(dt, 0.05);
    this.time += safeDt;

    if (this.active) {
      this.openAmount = Math.min(1, this.openAmount + safeDt / 0.3);
    } else if (this.closing) {
      this.openAmount = Math.max(0, this.openAmount - safeDt / 0.24);
      if (this.openAmount <= 0.001) {
        this.closing = false;
        this.group.visible = false;
        return;
      }
    }

    this.group.visible = !hiddenByTeleport;
    if (!this.group.visible) return;

    const ease = 1 - Math.pow(1 - this.openAmount, 3);
    const sinY = Math.sin(facingYaw);
    const cosY = Math.cos(facingYaw);
    this._fwd.set(-sinY, 0, -cosY);
    this._right.set(cosY, 0, -sinY);

    const bob = Math.sin(this.time * 3.1) * 0.065;
    this._targetPos
      .copy(playerPos)
      .addScaledVector(this._fwd, 0.68)
      .addScaledVector(this._right, 0.56);
    this._targetPos.y += 1.32 + bob;

    if (this.group.position.lengthSq() < 0.001) {
      this.group.position.copy(this._targetPos);
    } else {
      this.group.position.lerp(this._targetPos, 1 - Math.exp(-16 * safeDt));
    }

    // Angle book so open rune pages (+Z face) face directly toward Scarlet Witch, cover facing away
    this.group.rotation.set(
      0.26 + Math.sin(this.time * 2.2) * 0.04,
      facingYaw - 0.24,
      Math.sin(this.time * 1.7) * 0.05,
    );

    const bookScale = 0.2 + ease * 0.92;
    this.bookRig.scale.setScalar(bookScale);

    // Hinge open leaves cupping gently toward Scarlet Witch
    const breathe = Math.sin(this.time * 3.4) * 0.04 * ease;
    const leafAngle = 0.06 + ease * 0.38 + breathe;
    this.leftPivot.rotation.y = leafAngle;
    this.rightPivot.rotation.y = -leafAngle;

    const glowMat = this.pageGlowSprite.material as THREE.SpriteMaterial;
    glowMat.opacity = ease * (0.58 + Math.sin(this.time * 6.0) * 0.16);
    this.pageGlowSprite.scale.setScalar(0.45 + ease * 0.28);

    // Update book embers
    for (let i = 0; i < this.embers.length; i++) {
      const e = this.embers[i];
      e.age += safeDt;
      if (e.age >= e.life) {
        e.age = 0;
        const angle = Math.random() * Math.PI * 2;
        e.offset.set(
          Math.cos(angle) * 0.24,
          -0.16 + Math.random() * 0.18,
          Math.sin(angle) * 0.12 + 0.06,
        );
      }
      const t = e.age / e.life;
      e.sprite.position
        .copy(e.offset)
        .addScaledVector(e.vel, e.age);
      const eMat = e.sprite.material as THREE.SpriteMaterial;
      eMat.opacity = ease * Math.sin(t * Math.PI) * 0.85;
      e.sprite.scale.setScalar(0.11 * (1 - t * 0.45));
    }
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
  }
}

/**
 * Subtle, almost-invisible dark-red translucent sphere for Darkhold's Automatic Shield.
 */
export class ScarletShieldVfx {
  public readonly group = new THREE.Group();
  private readonly dome: THREE.Mesh;
  private readonly domeGeo: THREE.BufferGeometry;
  private readonly domeMat: THREE.MeshBasicMaterial;
  private deflectFlash = 0;

  constructor(variant: 'crimson' | 'purple' = 'crimson') {
    this.group.visible = false;

    this.domeGeo = new THREE.SphereGeometry(1.32, 24, 18);
    this.domeMat = new THREE.MeshBasicMaterial({
      color: variant === 'purple' ? 0x7c1ae0 : 0x8c0c22,
      transparent: true,
      opacity: 0.11,
      blending: THREE.NormalBlending,
      side: THREE.FrontSide,
      depthWrite: false,
    });

    this.dome = new THREE.Mesh(this.domeGeo, this.domeMat);
    this.group.add(this.dome);
  }

  public triggerDeflectFlash(): void {
    this.deflectFlash = 1.0;
  }

  public update(
    dt: number,
    active: boolean,
    playerPos: THREE.Vector3,
    remainingRatio: number,
  ): void {
    this.group.visible = active;
    if (!active) {
      this.deflectFlash = 0;
      return;
    }

    const safeDt = Math.min(dt, 0.05);
    this.deflectFlash = Math.max(0, this.deflectFlash - safeDt * 4.5);

    this.group.position.set(playerPos.x, playerPos.y + 0.98, playerPos.z);
    this.group.scale.setScalar(1 + this.deflectFlash * 0.04);

    const fadeOut = remainingRatio < 0.15 ? remainingRatio / 0.15 : 1;
    this.domeMat.opacity = (0.11 + this.deflectFlash * 0.07) * fadeOut;
  }

  public dispose(): void {
    this.domeGeo.dispose();
    this.domeMat.dispose();
  }
}

/**
 * Supreme Sorceress Energy Drain Beam (`chaos-drain` ONLY):
 * - Blazing white-pink core orb + horizontal anamorphic lens flare spikes at raised hand
 * - Twisted bright white-hot core ribbon surrounded by crimson outer plasma wisps
 * - Semi-transparent pulsing crimson Fresnel sphere dome engulfing target + orbiting lightning tendrils + embers
 */
export class ChaosDrainBeamVfx {
  public readonly group = new THREE.Group();
  private readonly coreBeam: RobloxBeam;
  private readonly mainBeam: RobloxBeam;
  private readonly tendrilBeam: RobloxBeam;
  private readonly targetArcBeams: RobloxBeam[] = [];
  private readonly particlePool: RobloxParticlePool;
  private readonly outerCone: THREE.Mesh;
  private readonly handOrb: THREE.Sprite;
  private readonly handAnamorphicFlare: THREE.Sprite;
  private readonly targetDome: THREE.Mesh;
  private readonly targetDomeMat: THREE.ShaderMaterial;
  private readonly targetFlare: THREE.Sprite;
  private readonly tex: THREE.CanvasTexture;
  private readonly flareTex: THREE.CanvasTexture;
  private readonly coneGeo: THREE.CylinderGeometry;
  private readonly domeGeo: THREE.SphereGeometry;

  private active = false;
  private time = 0;
  private pulsePhase = 0;
  private particleAccum = 0;

  private readonly _dir = new THREE.Vector3();
  private readonly _side = new THREE.Vector3();
  private readonly _upPerp = new THREE.Vector3();
  private readonly _mid = new THREE.Vector3();
  private readonly _ctrl0 = new THREE.Vector3();
  private readonly _ctrl1 = new THREE.Vector3();
  private readonly _arcStart = new THREE.Vector3();
  private readonly _arcEnd = new THREE.Vector3();
  private readonly _wispPos = new THREE.Vector3();
  private readonly _wispVel = new THREE.Vector3();
  private readonly _up = new THREE.Vector3(0, 1, 0);
  private readonly _quat = new THREE.Quaternion();

  constructor(_darkCrimson = false) {
    this.group.visible = false;
    this.tex = createSoftChaosTexture(
      'rgba(255, 240, 244, 1)',
      'rgba(255, 28, 62, 0.92)',
      'rgba(120, 4, 20, 0.16)',
    );
    this.flareTex = getAnamorphicFlareTexture();
    this.coneGeo = new THREE.CylinderGeometry(0.46, 0.05, 1, 16, 1, true);
    this.domeGeo = new THREE.SphereGeometry(1.06, 24, 18);

    this.coreBeam = new RobloxBeam({
      texture: 'energy',
      color0: '#FFFFFF',
      color1: '#FFD4DE',
      width0: 0.14,
      width1: 0.34,
      glow: 2.65,
      opacity: 0.98,
      segments: 18,
      textureSpeed: 6.4,
      textureRepeat: 2.4,
    });
    this.mainBeam = new RobloxBeam({
      texture: 'chaos',
      color0: '#FF5474',
      color1: '#D80C2E',
      width0: 0.24,
      width1: 0.86,
      glow: 2.15,
      opacity: 0.9,
      segments: 18,
      textureSpeed: 5.0,
      textureRepeat: 2.6,
    });
    this.tendrilBeam = new RobloxBeam({
      texture: 'lightning',
      color0: '#FF869A',
      color1: '#B00824',
      width0: 0.14,
      width1: 0.62,
      glow: 2.0,
      opacity: 0.86,
      segments: 18,
      textureSpeed: 7.2,
      textureRepeat: 3.2,
    });

    for (let i = 0; i < 4; i++) {
      const arc = new RobloxBeam({
        texture: 'lightning',
        color0: '#FFD0DC',
        color1: '#FF1E48',
        width0: 0.09,
        width1: 0.12,
        glow: 2.35,
        opacity: 0.92,
        segments: 10,
        textureSpeed: 8.8,
        textureRepeat: 1.8,
      });
      this.targetArcBeams.push(arc);
      this.group.add(arc.mesh);
    }

    this.particlePool = new RobloxParticlePool(120, THREE.AdditiveBlending, 5);

    this.outerCone = new THREE.Mesh(
      this.coneGeo,
      new THREE.MeshBasicMaterial({
        map: getPixelChaosBeamTexture(),
        color: new THREE.Color(0xc40c2a).multiplyScalar(1.4),
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
        depthWrite: false,
      }),
    );

    this.handOrb = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.tex,
        color: new THREE.Color(0xff4a6a).multiplyScalar(2.0),
        transparent: true,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        depthWrite: false,
        opacity: 0.96,
      }),
    );

    this.handAnamorphicFlare = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.flareTex,
        color: new THREE.Color(0xffd6e0).multiplyScalar(2.2),
        transparent: true,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        depthWrite: false,
        opacity: 0.98,
      }),
    );

    this.targetDomeMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPulse: { value: 1 },
        uInnerCol: { value: new THREE.Color('#D60E32').multiplyScalar(1.35) },
        uRimCol: { value: new THREE.Color('#FF96AA').multiplyScalar(2.1) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vViewPos;
        varying vec3 vLocalPos;
        void main() {
          vLocalPos = position;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mvPos.xyz;
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uPulse;
        uniform vec3 uInnerCol;
        uniform vec3 uRimCol;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        varying vec3 vLocalPos;
        void main() {
          vec3 N = normalize(vNormal);
          vec3 V = normalize(vViewPos);
          float fresnel = pow(1.0 - abs(dot(N, V)), 2.15);
          float swirl = sin(vLocalPos.x * 5.2 + uTime * 5.5) * cos(vLocalPos.y * 5.4 - uTime * 4.8) * sin(vLocalPos.z * 5.2 + uTime * 6.0);
          float crackle = smoothstep(0.32, 0.78, abs(swirl));
          vec3 col = mix(uInnerCol, uRimCol, clamp(fresnel * 0.82 + crackle * 0.45, 0.0, 1.0));
          float alpha = clamp((0.18 + fresnel * 0.68 + crackle * 0.2) * uPulse, 0.0, 0.92);
          if (alpha <= 0.005) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    this.targetDome = new THREE.Mesh(this.domeGeo, this.targetDomeMat);

    this.targetFlare = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.tex,
        color: new THREE.Color(0xff284e).multiplyScalar(1.95),
        transparent: true,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        depthWrite: false,
        opacity: 0.92,
      }),
    );

    this.group.add(
      this.outerCone,
      this.mainBeam.mesh,
      this.tendrilBeam.mesh,
      this.coreBeam.mesh,
      this.particlePool.mesh,
      this.targetDome,
      this.targetFlare,
      this.handOrb,
      this.handAnamorphicFlare,
    );
  }

  public setActive(active: boolean): void {
    if (active && !this.active) {
      this.pulsePhase = 0;
    } else if (!active && this.active) {
      this.particlePool.clear();
    }
    this.active = active;
    this.group.visible = active;
  }

  public update(dt: number, handPos: THREE.Vector3, targetPos: THREE.Vector3): void {
    if (!this.active) return;
    const safeDt = Math.min(dt, 0.05);
    this.time += safeDt;
    this.pulsePhase = (this.pulsePhase + safeDt * 1.9) % 1;
    this.particlePool.update(safeDt);

    this._dir.copy(targetPos).sub(handPos);
    const len = Math.max(0.25, this._dir.length());
    this._mid.copy(handPos).lerp(targetPos, 0.5);
    this._dir.divideScalar(len);
    this._quat.setFromUnitVectors(this._up, this._dir);
    this._side.crossVectors(this._dir, this._up);
    if (this._side.lengthSq() < 1e-4) this._side.set(1, 0, 0);
    else this._side.normalize();
    this._upPerp.crossVectors(this._side, this._dir).normalize();

    const expandWave = 0.84 + Math.sin(this.pulsePhase * Math.PI * 2) * 0.16;

    // Twisted white-hot inner core ribbon
    this.coreBeam.width0 = 0.13 * expandWave;
    this.coreBeam.width1 = 0.34 * expandWave;
    const twistA = Math.sin(this.time * 9.5) * 0.12;
    const twistB = Math.cos(this.time * 9.5) * 0.12;
    this._ctrl0.lerpVectors(handPos, targetPos, 0.33).addScaledVector(this._side, twistA).addScaledVector(this._upPerp, twistB);
    this._ctrl1.lerpVectors(handPos, targetPos, 0.67).addScaledVector(this._side, -twistA).addScaledVector(this._upPerp, -twistB);
    this.coreBeam.updatePoints(handPos, targetPos, safeDt, this._ctrl0, this._ctrl1, 0.025);

    // Outer crimson fiery plasma ribbon
    this.mainBeam.width0 = 0.22 * expandWave;
    this.mainBeam.width1 = 0.86 * expandWave;
    const sway = Math.sin(this.time * 7.5) * 0.24;
    this._ctrl0.lerpVectors(handPos, targetPos, 0.33).addScaledVector(this._side, sway);
    this._ctrl1.lerpVectors(handPos, targetPos, 0.67).addScaledVector(this._side, -sway * 1.15);
    this.mainBeam.updatePoints(handPos, targetPos, safeDt, this._ctrl0, this._ctrl1, 0.055);

    // Crackling outer tendril ribbon
    const sway2 = Math.cos(this.time * 10.2) * 0.32;
    this._ctrl0.lerpVectors(handPos, targetPos, 0.33).addScaledVector(this._side, -sway2).addScaledVector(this._upPerp, 0.22);
    this._ctrl1.lerpVectors(handPos, targetPos, 0.67).addScaledVector(this._side, sway2).addScaledVector(this._upPerp, -0.2);
    this.tendrilBeam.updatePoints(handPos, targetPos, safeDt, this._ctrl0, this._ctrl1, 0.11);

    this.outerCone.position.copy(this._mid);
    this.outerCone.quaternion.copy(this._quat);
    this.outerCone.scale.set(expandWave, len, expandWave);

    // Hand origin: blazing white-pink core + crisp horizontal anamorphic lens flare
    this.handOrb.position.copy(handPos);
    this.handOrb.scale.setScalar(0.68 + Math.sin(this.time * 18) * 0.09);

    this.handAnamorphicFlare.position.copy(handPos);
    const flarePulse = 1 + Math.sin(this.time * 22) * 0.14;
    this.handAnamorphicFlare.scale.set(2.35 * flarePulse, 0.72 * flarePulse, 1);

    // Target endpoint: pulsing crimson Fresnel dome engulfing target + orbiting arcs + warm embers
    this.targetDome.position.copy(targetPos);
    const domePulse = 0.96 + Math.sin(this.time * 8.5) * 0.08;
    this.targetDome.scale.setScalar(domePulse);
    this.targetDomeMat.uniforms.uTime.value = this.time;
    this.targetDomeMat.uniforms.uPulse.value = 0.88 + Math.sin(this.time * 12) * 0.12;

    this.targetFlare.position.copy(targetPos);
    this.targetFlare.scale.setScalar(1.35 * expandWave);

    const rDome = 1.06 * domePulse;
    for (let i = 0; i < this.targetArcBeams.length; i++) {
      const arc = this.targetArcBeams[i];
      const baseA = this.time * (3.4 + i * 0.7) + i * 1.57;
      const elevA = Math.sin(this.time * 2.8 + i * 1.4) * 0.65;
      this._arcStart.set(
        targetPos.x + Math.cos(baseA) * Math.cos(elevA) * rDome,
        targetPos.y + Math.sin(elevA) * rDome,
        targetPos.z + Math.sin(baseA) * Math.cos(elevA) * rDome,
      );
      const endA = baseA + 1.35;
      const elevB = Math.cos(this.time * 3.1 + i * 1.7) * 0.65;
      this._arcEnd.set(
        targetPos.x + Math.cos(endA) * Math.cos(elevB) * rDome,
        targetPos.y + Math.sin(elevB) * rDome,
        targetPos.z + Math.sin(endA) * Math.cos(elevB) * rDome,
      );
      this._ctrl0.lerpVectors(this._arcStart, this._arcEnd, 0.35).sub(targetPos).normalize().multiplyScalar(rDome * 1.24).add(targetPos);
      this._ctrl1.lerpVectors(this._arcStart, this._arcEnd, 0.68).sub(targetPos).normalize().multiplyScalar(rDome * 1.24).add(targetPos);
      arc.updatePoints(this._arcStart, this._arcEnd, safeDt, this._ctrl0, this._ctrl1, 0.09);
    }

    this.particleAccum += safeDt;
    if (this.particleAccum >= 0.025) {
      this.particleAccum = 0;
      const u = Math.random();
      this._wispPos.lerpVectors(handPos, targetPos, u);
      this._wispPos.addScaledVector(this._side, (Math.random() - 0.5) * 0.38);
      this._wispVel.copy(this._dir).multiplyScalar(2.6);
      this.particlePool.emit({
        sprite: Math.random() > 0.38 ? 'chaos' : 'spark',
        pos: this._wispPos,
        vel: this._wispVel,
        colorStart: Math.random() > 0.4 ? '#FF4A66' : '#FFD4BE',
        colorEnd: '#98061C',
        glow: 2.1,
        sizeStart: 0.28,
        sizeEnd: 0.05,
        life: 0.34,
        velocityStretch: 0.12,
      });

      // Warm red/orange-white drifting embers around the engulfed target dome
      const ea = Math.random() * Math.PI * 2;
      const er = 0.85 + Math.random() * 0.45;
      this._wispPos.set(
        targetPos.x + Math.cos(ea) * er,
        targetPos.y + (Math.random() - 0.35) * 1.1,
        targetPos.z + Math.sin(ea) * er,
      );
      this._wispVel.set(Math.cos(ea) * 0.95, 0.8 + Math.random() * 1.2, Math.sin(ea) * 0.95);
      this.particlePool.emit({
        sprite: 'spark',
        pos: this._wispPos,
        vel: this._wispVel,
        colorStart: Math.random() > 0.5 ? '#FFBC96' : '#FF324C',
        colorEnd: '#780414',
        glow: 2.25,
        sizeStart: 0.2,
        sizeEnd: 0.04,
        life: 0.44,
      });
    }
  }

  public dispose(): void {
    this.coreBeam.dispose();
    this.mainBeam.dispose();
    this.tendrilBeam.dispose();
    for (const arc of this.targetArcBeams) arc.dispose();
    this.particlePool.dispose();
    this.coneGeo.dispose();
    this.domeGeo.dispose();
    (this.outerCone.material as THREE.Material).dispose();
    (this.handOrb.material as THREE.Material).dispose();
    (this.handAnamorphicFlare.material as THREE.Material).dispose();
    this.targetDomeMat.dispose();
    (this.targetFlare.material as THREE.Material).dispose();
  }
}

/**
 * Wanda Zombie Beam ONLY (`zombie-beam`):
 * - Short dual-hand preparation phase gathering glowing crimson-scarlet chaos spheres in both palms
 * - Twin bright crimson/scarlet additive chaos beams shooting out from BOTH hands converging on target
 * - Intense white-pink starburst core with horizontal flare, radial crimson tendrils, and pulsing red shock rings
 */
export class ZombieBeamVfx {
  public readonly group = new THREE.Group();
  private readonly leftOuterBeam: RobloxBeam;
  private readonly leftInnerBeam: RobloxBeam;
  private readonly rightOuterBeam: RobloxBeam;
  private readonly rightInnerBeam: RobloxBeam;
  private readonly jaggedBeam: RobloxBeam;
  private readonly impactTendrils: RobloxBeam[] = [];
  private readonly particlePool = new RobloxParticlePool(180, THREE.AdditiveBlending, 5);
  private readonly impactPool = new RobloxImpactMeshPool(6, 12);

  private readonly leftHandCore: THREE.Sprite;
  private readonly rightHandCore: THREE.Sprite;
  private readonly impactStarCore: THREE.Sprite;
  private readonly impactAnamorphicFlare: THREE.Sprite;
  private readonly impactHalo: THREE.Sprite;

  private readonly coreTex: THREE.CanvasTexture;
  private readonly flareTex: THREE.CanvasTexture;

  private active = false;
  private prepActive = false;
  private prepProgress = 0;
  private time = 0;
  private particleAccum = 0;
  private prepParticleAccum = 0;
  private ringAccum = 0;

  private readonly _dir = new THREE.Vector3();
  private readonly _midOrigin = new THREE.Vector3();
  private readonly _side = new THREE.Vector3();
  private readonly _upPerp = new THREE.Vector3();
  private readonly _ctrl0 = new THREE.Vector3();
  private readonly _ctrl1 = new THREE.Vector3();
  private readonly _tendrilEnd = new THREE.Vector3();
  private readonly _tendrilDirs: THREE.Vector3[] = [];
  private readonly _wispPos = new THREE.Vector3();
  private readonly _wispVel = new THREE.Vector3();
  private readonly _up = new THREE.Vector3(0, 1, 0);

  constructor() {
    this.group.visible = false;
    this.coreTex = createSoftChaosTexture(
      'rgba(255, 240, 248, 1)',
      'rgba(255, 36, 72, 0.96)',
      'rgba(140, 8, 28, 0.25)',
    );
    this.flareTex = getAnamorphicFlareTexture();

    // Left hand crimson outer & bright pink-white core streams
    this.leftOuterBeam = new RobloxBeam({
      texture: 'chaos',
      color0: '#FF2048',
      color1: '#C80828',
      width0: 0.24,
      width1: 0.64,
      glow: 2.25,
      opacity: 0.94,
      segments: 18,
      textureSpeed: 6.8,
      textureRepeat: 2.8,
    });
    this.leftInnerBeam = new RobloxBeam({
      texture: 'energy',
      color0: '#FFF4F8',
      color1: '#FF4E70',
      width0: 0.13,
      width1: 0.34,
      glow: 2.7,
      opacity: 0.98,
      segments: 18,
      textureSpeed: 8.8,
      textureRepeat: 2.6,
    });

    // Right hand crimson outer & bright pink-white core streams
    this.rightOuterBeam = new RobloxBeam({
      texture: 'chaos',
      color0: '#FF2048',
      color1: '#C80828',
      width0: 0.24,
      width1: 0.64,
      glow: 2.25,
      opacity: 0.94,
      segments: 18,
      textureSpeed: 6.8,
      textureRepeat: 2.8,
    });
    this.rightInnerBeam = new RobloxBeam({
      texture: 'energy',
      color0: '#FFF4F8',
      color1: '#FF4E70',
      width0: 0.13,
      width1: 0.34,
      glow: 2.7,
      opacity: 0.98,
      segments: 18,
      textureSpeed: 8.8,
      textureRepeat: 2.6,
    });

    // Crackling scarlet-white energy ribbon wrapping the convergence
    this.jaggedBeam = new RobloxBeam({
      texture: 'lightning',
      color0: '#FFF0F5',
      color1: '#FF2A4C',
      width0: 0.16,
      width1: 0.5,
      glow: 2.45,
      opacity: 0.92,
      segments: 20,
      textureSpeed: 10.2,
      textureRepeat: 3.4,
    });

    // 5 radial 3D jagged crimson tendrils bursting from the impact head
    for (let i = 0; i < 5; i++) {
      const tBeam = new RobloxBeam({
        texture: 'lightning',
        color0: '#FFE4EE',
        color1: '#E01034',
        width0: 0.18,
        width1: 0.05,
        glow: 2.45,
        opacity: 0.95,
        segments: 10,
        textureSpeed: 10.5,
        textureRepeat: 1.6,
      });
      this.impactTendrils.push(tBeam);
      this._tendrilDirs.push(new THREE.Vector3());
      this.group.add(tBeam.mesh);
    }

    const mkHandCore = () =>
      new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.coreTex,
          color: new THREE.Color(0xff385e).multiplyScalar(2.15),
          transparent: true,
          blending: THREE.AdditiveBlending,
          toneMapped: false,
          depthWrite: false,
          opacity: 0.96,
        }),
      );
    this.leftHandCore = mkHandCore();
    this.rightHandCore = mkHandCore();

    this.impactStarCore = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.coreTex,
        color: new THREE.Color(0xfff0f6).multiplyScalar(2.6),
        transparent: true,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        depthWrite: false,
        opacity: 0.98,
      }),
    );

    this.impactAnamorphicFlare = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.flareTex,
        color: new THREE.Color(0xffe0ec).multiplyScalar(2.45),
        transparent: true,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        depthWrite: false,
        opacity: 1.0,
      }),
    );

    this.impactHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.coreTex,
        color: new THREE.Color(0xff1e44).multiplyScalar(2.0),
        transparent: true,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        depthWrite: false,
        opacity: 0.92,
      }),
    );

    this.group.add(
      this.leftOuterBeam.mesh,
      this.rightOuterBeam.mesh,
      this.leftInnerBeam.mesh,
      this.rightInnerBeam.mesh,
      this.jaggedBeam.mesh,
      this.impactPool.group,
      this.particlePool.mesh,
      this.leftHandCore,
      this.rightHandCore,
      this.impactHalo,
      this.impactStarCore,
      this.impactAnamorphicFlare,
    );
  }

  private setBeamVisibility(vis: boolean): void {
    this.leftOuterBeam.mesh.visible = vis;
    this.leftInnerBeam.mesh.visible = vis;
    this.rightOuterBeam.mesh.visible = vis;
    this.rightInnerBeam.mesh.visible = vis;
    this.jaggedBeam.mesh.visible = vis;
    this.impactHalo.visible = vis;
    this.impactStarCore.visible = vis;
    this.impactAnamorphicFlare.visible = vis;
    for (let i = 0; i < this.impactTendrils.length; i++) {
      this.impactTendrils[i].mesh.visible = vis;
    }
  }

  public setActive(active: boolean): void {
    if (!active && this.active && !this.prepActive) {
      this.particlePool.clear();
      this.impactPool.clear();
    }
    this.active = active;
    if (active) {
      this.prepActive = false;
    }
    this.setBeamVisibility(active);
    this.leftHandCore.visible = active || this.prepActive;
    this.rightHandCore.visible = active || this.prepActive;
    this.group.visible = active || this.prepActive;
  }

  public setPrep(
    active: boolean,
    progress = 0,
    leftHandPos?: THREE.Vector3,
    rightHandPos?: THREE.Vector3,
    dt = 0.016,
  ): void {
    this.prepActive = active;
    this.prepProgress = THREE.MathUtils.clamp(progress, 0, 1);
    if (!active) {
      if (!this.active) {
        this.group.visible = false;
        this.leftHandCore.visible = false;
        this.rightHandCore.visible = false;
      }
      return;
    }

    const safeDt = Math.min(dt, 0.05);
    this.time += safeDt;
    this.particlePool.update(safeDt);
    this.impactPool.update(safeDt);

    this.group.visible = true;
    this.setBeamVisibility(false);
    this.leftHandCore.visible = true;
    this.rightHandCore.visible = Boolean(rightHandPos);

    const pulse = 1 + Math.sin(this.time * 28) * 0.16;
    const scale = (0.32 + this.prepProgress * 0.62) * pulse;
    if (leftHandPos) {
      this.leftHandCore.position.copy(leftHandPos);
      this.leftHandCore.scale.setScalar(scale);
    }
    if (rightHandPos) {
      this.rightHandCore.position.copy(rightHandPos);
      this.rightHandCore.scale.setScalar(scale);
    }

    this.prepParticleAccum += safeDt;
    while (this.prepParticleAccum >= 0.032) {
      this.prepParticleAccum -= 0.032;
      const emitHand = (handPos: THREE.Vector3) => {
        const ang = Math.random() * Math.PI * 2;
        const elev = (Math.random() - 0.5) * 1.4;
        const rad = 0.45 + (1 - this.prepProgress) * 0.4;
        this._wispPos.set(
          handPos.x + Math.cos(ang) * Math.cos(elev) * rad,
          handPos.y + Math.sin(elev) * rad,
          handPos.z + Math.sin(ang) * Math.cos(elev) * rad,
        );
        this._wispVel.subVectors(handPos, this._wispPos).multiplyScalar(5.5);
        this.particlePool.emit({
          sprite: Math.random() > 0.35 ? 'spark' : 'chaos',
          pos: this._wispPos,
          vel: this._wispVel,
          colorStart: '#FFE6F0',
          colorEnd: '#FF1E44',
          glow: 2.35,
          sizeStart: 0.24,
          sizeEnd: 0.04,
          life: 0.2,
          drag: 1.6,
        });
      };
      if (leftHandPos) emitHand(leftHandPos);
      if (rightHandPos) emitHand(rightHandPos);
    }
  }

  public update(
    dt: number,
    leftHandPos: THREE.Vector3,
    targetPos: THREE.Vector3,
    rightHandPos?: THREE.Vector3,
    suppressImpactFlare = false,
  ): void {
    if (!this.active) return;
    const safeDt = Math.min(dt, 0.05);
    this.time += safeDt;
    this.particlePool.update(safeDt);
    this.impactPool.update(safeDt);

    const rhPos = rightHandPos ?? leftHandPos;
    this._midOrigin.lerpVectors(leftHandPos, rhPos, 0.5);

    this._dir.copy(targetPos).sub(this._midOrigin);
    const len = Math.max(0.3, this._dir.length());
    this._dir.divideScalar(len);
    this._side.crossVectors(this._dir, this._up);
    if (this._side.lengthSq() < 1e-4) this._side.set(1, 0, 0);
    else this._side.normalize();
    this._upPerp.crossVectors(this._side, this._dir).normalize();

    const pulse = 0.92 + Math.sin(this.time * 18.5) * 0.12;
    const w0 = Math.sin(this.time * 15) * 0.16;
    const w1 = Math.cos(this.time * 14) * 0.18;

    // Left-hand stream curving smoothly into target
    this._ctrl0
      .lerpVectors(leftHandPos, targetPos, 0.34)
      .addScaledVector(this._side, w0)
      .addScaledVector(this._upPerp, w1 * 0.5);
    this._ctrl1
      .lerpVectors(leftHandPos, targetPos, 0.68)
      .addScaledVector(this._side, -w1 * 0.6)
      .addScaledVector(this._upPerp, -w0 * 0.5);

    this.leftOuterBeam.width0 = 0.22 * pulse;
    this.leftOuterBeam.width1 = 0.62 * pulse;
    this.leftOuterBeam.updatePoints(leftHandPos, targetPos, safeDt, this._ctrl0, this._ctrl1, 0.06);

    this.leftInnerBeam.width0 = 0.13 * pulse;
    this.leftInnerBeam.width1 = 0.34 * pulse;
    this.leftInnerBeam.updatePoints(leftHandPos, targetPos, safeDt, this._ctrl0, this._ctrl1, 0.035);

    // Right-hand stream curving opposite to weave together into impact head
    this._ctrl0
      .lerpVectors(rhPos, targetPos, 0.34)
      .addScaledVector(this._side, -w0)
      .addScaledVector(this._upPerp, -w1 * 0.5);
    this._ctrl1
      .lerpVectors(rhPos, targetPos, 0.68)
      .addScaledVector(this._side, w1 * 0.6)
      .addScaledVector(this._upPerp, w0 * 0.5);

    this.rightOuterBeam.width0 = 0.22 * pulse;
    this.rightOuterBeam.width1 = 0.62 * pulse;
    this.rightOuterBeam.updatePoints(rhPos, targetPos, safeDt, this._ctrl0, this._ctrl1, 0.06);

    this.rightInnerBeam.width0 = 0.13 * pulse;
    this.rightInnerBeam.width1 = 0.34 * pulse;
    this.rightInnerBeam.updatePoints(rhPos, targetPos, safeDt, this._ctrl0, this._ctrl1, 0.035);

    // Central crackling scarlet lightning spine
    const cw = Math.sin(this.time * 24) * 0.13;
    this._ctrl0
      .lerpVectors(this._midOrigin, targetPos, 0.32)
      .addScaledVector(this._side, -cw)
      .addScaledVector(this._upPerp, cw);
    this._ctrl1
      .lerpVectors(this._midOrigin, targetPos, 0.66)
      .addScaledVector(this._side, cw)
      .addScaledVector(this._upPerp, -cw);
    this.jaggedBeam.width0 = 0.16 * pulse;
    this.jaggedBeam.width1 = 0.5 * pulse;
    this.jaggedBeam.updatePoints(this._midOrigin, targetPos, safeDt, this._ctrl0, this._ctrl1, 0.12);

    this.leftHandCore.visible = true;
    this.leftHandCore.position.copy(leftHandPos);
    this.leftHandCore.scale.setScalar(0.62 * pulse);

    this.rightHandCore.visible = Boolean(rightHandPos);
    if (rightHandPos) {
      this.rightHandCore.position.copy(rightHandPos);
      this.rightHandCore.scale.setScalar(0.62 * pulse);
    }

    const showImpact = !suppressImpactFlare;
    this.impactHalo.visible = showImpact;
    this.impactStarCore.visible = showImpact;
    this.impactAnamorphicFlare.visible = showImpact;

    if (showImpact) {
      // Intense blinding white-pink star head + wide horizontal anamorphic lens flare at impact
      this.impactHalo.position.copy(targetPos);
      this.impactHalo.scale.setScalar(2.45 * pulse);

      this.impactStarCore.position.copy(targetPos);
      this.impactStarCore.scale.setScalar(1.38 * (1 + Math.sin(this.time * 24) * 0.18));

      this.impactAnamorphicFlare.position.copy(targetPos);
      const flarePulse = 1 + Math.sin(this.time * 26) * 0.16;
      this.impactAnamorphicFlare.scale.set(3.45 * flarePulse, 0.92 * flarePulse, 1);

      // 5 3D radial jagged crimson tendrils bursting outward around impact point
      for (let i = 0; i < this.impactTendrils.length; i++) {
        this.impactTendrils[i].mesh.visible = true;
        const a = this.time * (2.6 + i * 0.5) + (i / this.impactTendrils.length) * Math.PI * 2;
        const elev = Math.sin(this.time * 4.2 + i * 1.9) * 0.72;
        const tDir = this._tendrilDirs[i];
        tDir.set(
          Math.cos(a) * Math.cos(elev),
          Math.sin(elev),
          Math.sin(a) * Math.cos(elev),
        ).normalize();
        const tLen = 1.45 + Math.sin(this.time * 12 + i * 2.1) * 0.45;
        this._tendrilEnd.copy(targetPos).addScaledVector(tDir, tLen);
        this._ctrl0.lerpVectors(targetPos, this._tendrilEnd, 0.4).addScaledVector(this._upPerp, 0.25 * Math.sin(this.time * 9 + i));
        this._ctrl1.lerpVectors(targetPos, this._tendrilEnd, 0.75).addScaledVector(this._side, 0.25 * Math.cos(this.time * 8 + i));
        this.impactTendrils[i].updatePoints(targetPos, this._tendrilEnd, safeDt, this._ctrl0, this._ctrl1, 0.14);
      }

      // Periodic pulsing red shock rings at impact head
      this.ringAccum += safeDt;
      if (this.ringAccum >= 0.22) {
        this.ringAccum = 0;
        this.impactPool.spawnShockRing(
          targetPos,
          '#FF244C',
          0.35,
          2.35,
          0.95,
          0.26,
          2.25,
          this._dir,
        );
      }
    } else {
      for (let i = 0; i < this.impactTendrils.length; i++) {
        this.impactTendrils[i].mesh.visible = false;
      }
    }

    // Vibrant scarlet/crimson chaos wisps + blinding impact sparks (zero blackening smoke)
    this.particleAccum += safeDt;
    while (this.particleAccum >= 0.022) {
      this.particleAccum -= 0.022;
      const u = Math.random();
      const srcHand = Math.random() > 0.5 ? leftHandPos : rhPos;
      this._wispPos.lerpVectors(srcHand, targetPos, u);
      this._wispPos.addScaledVector(this._side, (Math.random() - 0.5) * (0.2 + u * 0.55));
      this._wispPos.addScaledVector(this._upPerp, (Math.random() - 0.5) * (0.2 + u * 0.45));
      this._wispVel.copy(this._dir).multiplyScalar(4.2);
      this._wispVel.y += 0.35;

      this.particlePool.emit({
        sprite: 'chaos',
        pos: this._wispPos,
        vel: this._wispVel,
        colorStart: '#FF2A52',
        colorEnd: '#A80620',
        glow: 1.95,
        opacityStart: 0.78,
        opacityEnd: 0,
        sizeStart: 0.36 + u * 0.24,
        sizeEnd: 0.1,
        life: 0.28,
      });

      if (showImpact) {
        const ba = Math.random() * Math.PI * 2;
        const be = (Math.random() - 0.35) * 1.4;
        const bspd = 4.2 + Math.random() * 5.4;
        this._wispVel.set(Math.cos(ba) * bspd, Math.sin(be) * bspd, Math.sin(ba) * bspd);
        this.particlePool.emit({
          sprite: Math.random() > 0.4 ? 'spark' : 'bolt',
          pos: targetPos,
          vel: this._wispVel,
          drag: 2.2,
          colorStart: Math.random() > 0.45 ? '#FFE6F0' : '#FF2448',
          colorEnd: '#B80828',
          glow: 2.35,
          sizeStart: 0.3,
          sizeEnd: 0.05,
          life: 0.28 + Math.random() * 0.14,
          velocityStretch: 0.14,
        });
      }
    }
  }

  public dispose(): void {
    this.leftOuterBeam.dispose();
    this.leftInnerBeam.dispose();
    this.rightOuterBeam.dispose();
    this.rightInnerBeam.dispose();
    this.jaggedBeam.dispose();
    for (const tb of this.impactTendrils) tb.dispose();
    this.particlePool.dispose();
    this.impactPool.dispose();
    (this.leftHandCore.material as THREE.Material).dispose();
    (this.rightHandCore.material as THREE.Material).dispose();
    (this.impactStarCore.material as THREE.Material).dispose();
    (this.impactAnamorphicFlare.material as THREE.Material).dispose();
    (this.impactHalo.material as THREE.Material).dispose();
  }
}

interface StoneRockPiece {
  mesh: THREE.Mesh;
  startPos: THREE.Vector3;
  orbitAngle: number;
  orbitElev: number;
  orbitRadius: number;
  blastDir: THREE.Vector3;
  rotSpeed: THREE.Vector3;
  baseScale: number;
}

/**
 * Wanda Zombie Stone Chaos Explosion:
 * Gathers surrounding 3D rocks inward to encase her body while charging dark-red Chaos energy,
 * then blasts every stone outward across a huge AoE radius.
 */
export class StoneChaosExplosionVfx {
  public readonly group = new THREE.Group();
  private readonly rockGeo = new THREE.DodecahedronGeometry(0.41, 0);
  private readonly groundPlaneGeo = new THREE.PlaneGeometry(1, 1);
  private readonly ringGeo = new THREE.RingGeometry(0.84, 1.0, 32);
  private readonly particlePool = new RobloxParticlePool(140, THREE.AdditiveBlending, 5);
  private readonly wispyPool = new RobloxWispyParticlePool(240, THREE.AdditiveBlending, 6);
  private readonly wispyDarkPool = new RobloxWispyParticlePool(110, THREE.NormalBlending, 4);
  private readonly impactPool = new RobloxImpactMeshPool(6, 6);
  private readonly groundRippleTex = getExplosionGroundRippleTexture();
  private readonly _tmpOrbitPos = new THREE.Vector3();
  private readonly _tmpVel = new THREE.Vector3();
  private readonly _tmpAccel = new THREE.Vector3();
  private gatherEmitAccum = 0;

  private activeState: {
    phase: 'gather' | 'blast';
    elapsed: number;
    gatherDuration: number;
    blastDuration: number;
    origin: THREE.Vector3;
    rocks: StoneRockPiece[];
    chargeRing: THREE.Mesh;
    blastRipple: THREE.Mesh;
    blastRing: THREE.Mesh;
  } | null = null;

  constructor() {
    this.group.add(
      this.wispyDarkPool.mesh,
      this.particlePool.mesh,
      this.wispyPool.mesh,
      this.impactPool.group,
    );
  }

  public isActive(): boolean {
    return this.activeState !== null;
  }

  public start(center: THREE.Vector3, gatherDuration = 1.35): void {
    this.clear();

    const rocks: StoneRockPiece[] = [];
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
      const dist = 4.6 + Math.random() * 4.8;
      const rockMat = new THREE.MeshStandardMaterial({
        color: i % 3 === 0 ? 0x4b484c : i % 3 === 1 ? 0x615d62 : 0x3b272a,
        emissive: 0x64050e,
        emissiveIntensity: 0.35,
        roughness: 0.92,
        metalness: 0.08,
      });
      const mesh = new THREE.Mesh(this.rockGeo, rockMat);
      const baseScale = 1.12 + Math.random() * 1.02;
      mesh.scale.set(
        baseScale * (0.85 + Math.random() * 0.35),
        baseScale * (0.75 + Math.random() * 0.4),
        baseScale * (0.85 + Math.random() * 0.35),
      );
      const startPos = new THREE.Vector3(
        center.x + Math.cos(a) * dist,
        0.16,
        center.z + Math.sin(a) * dist,
      );
      mesh.position.copy(startPos);
      this.group.add(mesh);

      rocks.push({
        mesh,
        startPos,
        orbitAngle: a,
        orbitElev: (Math.random() - 0.5) * 0.85,
        orbitRadius: 0.42 + (i % 4) * 0.14,
        blastDir: new THREE.Vector3(
          Math.cos(a),
          0.18 + Math.random() * 0.52,
          Math.sin(a),
        ).normalize(),
        rotSpeed: new THREE.Vector3(
          (Math.random() - 0.5) * 7,
          (Math.random() - 0.5) * 7,
          (Math.random() - 0.5) * 7,
        ),
        baseScale,
      });
    }

    const chargeRing = new THREE.Mesh(
      this.ringGeo,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(0xc20d22).multiplyScalar(1.65),
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        depthWrite: false,
      }),
    );
    chargeRing.rotation.x = Math.PI * 0.5;
    chargeRing.scale.setScalar(1.5);

    const blastRipple = new THREE.Mesh(
      this.groundPlaneGeo,
      new THREE.MeshBasicMaterial({
        map: this.groundRippleTex,
        color: new THREE.Color(0xd91026).multiplyScalar(1.7),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
        depthWrite: false,
      }),
    );
    blastRipple.rotation.x = -Math.PI * 0.5;
    blastRipple.visible = false;

    const blastRing = new THREE.Mesh(
      this.ringGeo,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(0xff3b4e).multiplyScalar(1.8),
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        depthWrite: false,
      }),
    );
    blastRing.rotation.x = Math.PI * 0.5;
    blastRing.visible = false;

    this.group.add(chargeRing, blastRipple, blastRing);
    this.activeState = {
      phase: 'gather',
      elapsed: 0,
      gatherDuration,
      blastDuration: 0.76,
      origin: center.clone(),
      rocks,
      chargeRing,
      blastRipple,
      blastRing,
    };
  }

  public triggerBlast(center: THREE.Vector3): void {
    if (!this.activeState) return;
    const st = this.activeState;
    st.phase = 'blast';
    st.elapsed = 0;
    st.origin.copy(center);
    st.chargeRing.visible = false;
    st.blastRipple.visible = true;
    st.blastRipple.position.set(center.x, Math.max(0.06, center.y + 0.06), center.z);
    st.blastRing.visible = true;
    st.blastRing.position.set(center.x, center.y + 0.85, center.z);

    this.impactPool.spawnShockRing(
      this._tmpOrbitPos.set(center.x, center.y + 0.14, center.z),
      '#FF1A34',
      0.7,
      7.4,
      1.75,
      0.5,
      2.2,
    );
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const spd = 8.5 + Math.random() * 5.8;
      this._tmpOrbitPos.set(
        center.x + Math.cos(a) * 0.35,
        Math.max(0.24, center.y + 0.25 + Math.random() * 0.45),
        center.z + Math.sin(a) * 0.35,
      );
      this._tmpVel.set(Math.cos(a) * spd, 0.5 + Math.random() * 1.6, Math.sin(a) * spd);
      this._tmpAccel.set(0, 2.0, 0);
      this.wispyDarkPool.emit({
        sprite: i % 2 === 0 ? 'wisp' : 'curl',
        pos: this._tmpOrbitPos,
        vel: this._tmpVel,
        accel: this._tmpAccel,
        upwardCurl: 3.4,
        drag: 3.1,
        colorStart: '#3D040B',
        colorEnd: '#120104',
        glow: 1.0,
        sizeStart: 0.78,
        sizePeak: 1.65,
        sizeEnd: 0.45,
        opacityStart: 0.78,
        life: 0.56 + Math.random() * 0.24,
        rotSpeed: (i % 2 === 0 ? 1 : -1) * 2.2,
      });
    }
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
      const spd = 9.5 + Math.random() * 7.5;
      this._tmpOrbitPos.set(
        center.x + Math.cos(a) * 0.3,
        Math.max(0.24, center.y + 0.3 + Math.random() * 0.5),
        center.z + Math.sin(a) * 0.3,
      );
      this._tmpVel.set(Math.cos(a) * spd, 0.65 + Math.random() * 2.1, Math.sin(a) * spd);
      this._tmpAccel.set(0, 2.4, 0);
      this.wispyPool.emit({
        sprite: i % 2 === 0 ? 'wisp' : 'curl',
        pos: this._tmpOrbitPos,
        vel: this._tmpVel,
        accel: this._tmpAccel,
        upwardCurl: 5.8,
        drag: 3.3,
        colorStart: i % 4 === 0 ? '#FFD4D8' : '#FF243C',
        colorMid: '#B80818',
        colorEnd: '#460208',
        glow: 2.15,
        sizeStart: 0.7,
        sizePeak: 1.5,
        sizeEnd: 0.3,
        opacityStart: 0.92,
        life: 0.52 + Math.random() * 0.26,
        rotSpeed: (i % 2 === 0 ? 1 : -1) * 2.8,
      });
    }
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      const spd = 11 + Math.random() * 9;
      this._tmpVel.set(Math.cos(a) * spd, 1.8 + Math.random() * 4.5, Math.sin(a) * spd);
      this.wispyPool.emit({
        sprite: 'streak',
        pos: this._tmpOrbitPos.set(center.x, center.y + 0.65, center.z),
        vel: this._tmpVel,
        accel: this._tmpAccel.set(0, -5.5, 0),
        drag: 2.6,
        colorStart: '#FFE6E8',
        colorMid: '#FF2A40',
        colorEnd: '#5A020C',
        glow: 2.35,
        sizeStart: 0.28,
        sizeEnd: 0.06,
        life: 0.4 + Math.random() * 0.22,
        velocityStretch: 0.18,
      });
    }
  }

  public update(dt: number, anchorPos: THREE.Vector3): void {
    const safeDt = Math.min(dt, 0.05);
    this.particlePool.update(safeDt);
    this.wispyDarkPool.update(safeDt);
    this.wispyPool.update(safeDt);
    this.impactPool.update(safeDt);

    const st = this.activeState;
    if (!st) return;
    st.elapsed += safeDt;

    if (st.phase === 'gather') {
      const p = THREE.MathUtils.clamp(st.elapsed / st.gatherDuration, 0, 1);
      const pull = smoothStep01(p);
      const targetCenterY = anchorPos.y + 1.05;

      st.chargeRing.position.set(anchorPos.x, anchorPos.y + 0.08, anchorPos.z);
      st.chargeRing.scale.setScalar(2.4 - pull * 1.45);
      st.chargeRing.rotation.z += safeDt * (3.5 + pull * 5.0);
      (st.chargeRing.material as THREE.MeshBasicMaterial).opacity = 0.28 + pull * 0.62;

      this.gatherEmitAccum += safeDt;
      if (this.gatherEmitAccum >= 0.036) {
        this.gatherEmitAccum = 0;
        const ang = Math.random() * Math.PI * 2;
        this._tmpOrbitPos.set(
          anchorPos.x + Math.cos(ang) * 2.4,
          targetCenterY + (Math.random() - 0.5) * 1.1,
          anchorPos.z + Math.sin(ang) * 2.4,
        );
        this._tmpVel.set(Math.sin(ang) * 2.4, 0.2, -Math.cos(ang) * 2.4);
        this.wispyPool.emit({
          sprite: 'wisp',
          pos: this._tmpOrbitPos,
          vel: this._tmpVel,
          target: this._tmpAccel.set(anchorPos.x, targetCenterY, anchorPos.z),
          inwardPull: 16,
          swirlSpeed: 4.5,
          colorStart: '#FF2A3E',
          colorEnd: '#58020A',
          glow: 1.95,
          sizeStart: 0.48,
          sizeEnd: 0.1,
          life: 0.36,
        });
      }

      for (let i = 0; i < st.rocks.length; i++) {
        const r = st.rocks[i];
        const spinA = r.orbitAngle + st.elapsed * (2.6 + pull * 5.2);
        this._tmpOrbitPos.set(
          anchorPos.x + Math.cos(spinA) * r.orbitRadius * (1.55 - pull * 0.72),
          targetCenterY + r.orbitElev * (1.3 - pull * 0.55),
          anchorPos.z + Math.sin(spinA) * r.orbitRadius * (1.55 - pull * 0.72),
        );
        r.mesh.position.lerpVectors(r.startPos, this._tmpOrbitPos, pull);
        r.mesh.rotation.x += r.rotSpeed.x * safeDt;
        r.mesh.rotation.y += r.rotSpeed.y * safeDt;
        const mat = r.mesh.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = 0.25 + pull * 1.45;
      }
    } else {
      const p = THREE.MathUtils.clamp(st.elapsed / st.blastDuration, 0, 1);
      const easeOut = 1 - Math.pow(1 - p, 3);
      const fade = p < 0.45 ? 1 : (1 - p) / 0.55;

      st.blastRipple.scale.setScalar(THREE.MathUtils.lerp(1.4, 14.2, easeOut));
      st.blastRipple.rotation.z += safeDt * 1.2;
      (st.blastRipple.material as THREE.MeshBasicMaterial).opacity = 0.92 * fade * (1 - p * 0.35);
      st.blastRing.scale.setScalar(THREE.MathUtils.lerp(0.6, 7.5, easeOut));
      (st.blastRing.material as THREE.MeshBasicMaterial).opacity = 0.88 * fade;

      for (let i = 0; i < st.rocks.length; i++) {
        const r = st.rocks[i];
        r.mesh.position.addScaledVector(r.blastDir, 15.5 * safeDt);
        r.blastDir.y -= 0.42 * safeDt;
        r.mesh.rotation.x += r.rotSpeed.x * safeDt * 1.8;
        r.mesh.rotation.z += r.rotSpeed.z * safeDt * 1.8;
        r.mesh.scale.setScalar(Math.max(0.05, r.baseScale * (1 - p * 0.65)));
      }

      if (st.elapsed >= st.blastDuration) {
        this.clear();
      }
    }
  }

  public clear(): void {
    this.particlePool.clear();
    this.wispyPool.clear();
    this.wispyDarkPool.clear();
    this.impactPool.clear();
    const st = this.activeState;
    if (!st) return;
    for (const r of st.rocks) {
      this.group.remove(r.mesh);
      (r.mesh.material as THREE.Material).dispose();
    }
    this.group.remove(st.chargeRing, st.blastRipple, st.blastRing);
    (st.chargeRing.material as THREE.Material).dispose();
    (st.blastRipple.material as THREE.Material).dispose();
    (st.blastRing.material as THREE.Material).dispose();
    this.activeState = null;
  }

  public dispose(): void {
    this.clear();
    this.particlePool.dispose();
    this.wispyPool.dispose();
    this.wispyDarkPool.dispose();
    this.impactPool.dispose();
    this.rockGeo.dispose();
    this.groundPlaneGeo.dispose();
    this.ringGeo.dispose();
  }
}

function smoothStep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

interface RitualCandleSlot {
  pivot: THREE.Group;
  body: THREE.Mesh;
  wick: THREE.Mesh;
  flame: THREE.Mesh;
  flameHalo: THREE.Sprite;
  emergeGlow: THREE.Mesh;
  emergeMat: THREE.MeshBasicMaterial;
  angle: number;
  radius: number;
  height: number;
  orderIndex: number;
  phase: number;
  ignited: boolean;
}

interface RitualWispSlot {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  angle: number;
  radius: number;
  baseY: number;
  speed: number;
  phase: number;
}

export class SupremeRitualVfx {
  public readonly group = new THREE.Group();
  private readonly circleGroup = new THREE.Group();
  private readonly candles: RitualCandleSlot[] = [];
  private readonly wisps: RitualWispSlot[] = [];

  private readonly runeRingOuter: THREE.Mesh;
  private readonly runeRingOuterMat: THREE.MeshBasicMaterial;
  private readonly runeRingInner: THREE.Mesh;
  private readonly runeRingInnerMat: THREE.MeshBasicMaterial;
  private readonly centerMist: THREE.Mesh;
  private readonly centerMistMat: THREE.MeshBasicMaterial;

  // Pooled enemy highlight & action indicators (zero GC)
  private readonly targetRingPool: Array<{
    ring: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
  }> = [];
  private readonly selectedRing: THREE.Mesh;
  private readonly selectedRingMat: THREE.MeshBasicMaterial;
  private readonly selectedHalo: THREE.Mesh;
  private readonly selectedHaloMat: THREE.MeshBasicMaterial;
  private readonly effectRing: THREE.Mesh;
  private readonly effectRingMat: THREE.MeshBasicMaterial;
  private readonly effectOrb: THREE.Sprite;
  private readonly effectOrbMat: THREE.SpriteMaterial;

  private readonly candleBodyGeo: THREE.CylinderGeometry;
  private readonly wickGeo: THREE.CylinderGeometry;
  private readonly flameGeo: THREE.ConeGeometry;
  private readonly ringGeo: THREE.RingGeometry;
  private readonly discGeo: THREE.CircleGeometry;
  private readonly candleWaxMat: THREE.MeshStandardMaterial;
  private readonly candleWaxAltMat: THREE.MeshStandardMaterial;
  private readonly wickMat: THREE.MeshBasicMaterial;
  private readonly flameMat: THREE.MeshBasicMaterial;

  private readonly centerPos = new THREE.Vector3();
  private active = false;
  private animTime = 0;

  constructor() {
    const glowTex = createSoftChaosTexture(
      'rgba(255, 220, 180, 0.95)',
      'rgba(255, 72, 42, 0.65)',
      'rgba(180, 12, 24, 0)',
    );
    const chaosOrbTex = createSoftChaosTexture(
      'rgba(255, 190, 200, 0.92)',
      'rgba(235, 28, 52, 0.65)',
      'rgba(140, 8, 22, 0)',
    );
    const runeTex = getPixelMandalaTexture();

    this.candleBodyGeo = new THREE.CylinderGeometry(0.056, 0.068, 1, 9);
    this.candleBodyGeo.translate(0, 0.5, 0);
    this.wickGeo = new THREE.CylinderGeometry(0.009, 0.011, 0.05, 5);
    this.wickGeo.translate(0, 0.025, 0);
    this.flameGeo = new THREE.ConeGeometry(0.036, 0.13, 6);
    this.flameGeo.translate(0, 0.065, 0);
    this.ringGeo = new THREE.RingGeometry(0.76, 1.0, 28);
    this.ringGeo.rotateX(-Math.PI * 0.5);
    this.discGeo = new THREE.CircleGeometry(1, 24);
    this.discGeo.rotateX(-Math.PI * 0.5);

    this.candleWaxMat = new THREE.MeshStandardMaterial({
      color: '#E6D6B8',
      roughness: 0.72,
      metalness: 0.02,
      emissive: '#3C1408',
      emissiveIntensity: 0.25,
    });
    this.candleWaxAltMat = new THREE.MeshStandardMaterial({
      color: '#D4BE98',
      roughness: 0.78,
      metalness: 0.02,
      emissive: '#341008',
      emissiveIntensity: 0.2,
    });
    this.wickMat = new THREE.MeshBasicMaterial({ color: '#1F1612' });
    this.flameMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#FFE49A').multiplyScalar(1.85),
      toneMapped: false,
    });

    this.runeRingOuterMat = new THREE.MeshBasicMaterial({
      map: runeTex,
      color: new THREE.Color('#FF2A44').multiplyScalar(1.65),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      depthWrite: false,
    });
    this.runeRingOuter = new THREE.Mesh(this.ringGeo, this.runeRingOuterMat);
    this.runeRingOuter.position.y = 0.025;
    this.runeRingOuter.scale.setScalar(2.35);

    this.runeRingInnerMat = new THREE.MeshBasicMaterial({
      map: runeTex,
      color: '#C8142C',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.runeRingInner = new THREE.Mesh(this.ringGeo, this.runeRingInnerMat);
    this.runeRingInner.position.y = 0.028;
    this.runeRingInner.scale.setScalar(1.48);

    this.centerMistMat = new THREE.MeshBasicMaterial({
      color: '#880A1A',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.centerMist = new THREE.Mesh(this.discGeo, this.centerMistMat);
    this.centerMist.position.y = 0.018;
    this.centerMist.scale.setScalar(2.25);

    this.circleGroup.add(this.centerMist, this.runeRingOuter, this.runeRingInner);
    this.circleGroup.visible = false;
    this.group.add(this.circleGroup);

    // 22 varied-height candles arranged around the ritual perimeter (matching movie reference)
    const candleHeights = [
      0.46, 0.22, 0.34, 0.18, 0.5, 0.27, 0.39, 0.2, 0.44, 0.31, 0.16,
      0.48, 0.25, 0.36, 0.21, 0.52, 0.28, 0.41, 0.19, 0.43, 0.3, 0.24,
    ];
    const count = candleHeights.length;
    for (let i = 0; i < count; i++) {
      const baseAngle = (i / count) * Math.PI * 2;
      const angle = baseAngle + ((i % 3) - 1) * 0.045;
      const radius = 1.56 + ((i * 5) % 4) * 0.18 + (i % 2) * 0.08;
      const height = candleHeights[i];

      const pivot = new THREE.Group();
      pivot.position.set(
        Math.cos(angle) * radius,
        0,
        Math.sin(angle) * radius,
      );
      pivot.visible = false;

      const body = new THREE.Mesh(
        this.candleBodyGeo,
        i % 2 === 0 ? this.candleWaxMat : this.candleWaxAltMat,
      );
      const radiusScale = 0.78 + ((i * 3) % 5) * 0.11;
      body.scale.set(radiusScale, height, radiusScale);

      const wick = new THREE.Mesh(this.wickGeo, this.wickMat);
      wick.position.y = height;

      const flame = new THREE.Mesh(this.flameGeo, this.flameMat);
      flame.position.y = height + 0.032;
      flame.visible = false;

      const haloMat = new THREE.SpriteMaterial({
        map: glowTex,
        color: '#FF9048',
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const flameHalo = new THREE.Sprite(haloMat);
      flameHalo.position.y = height + 0.095;
      flameHalo.scale.set(0.36, 0.42, 1);
      flameHalo.visible = false;

      const emergeMat = new THREE.MeshBasicMaterial({
        color: '#FF2E48',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const emergeGlow = new THREE.Mesh(this.ringGeo, emergeMat);
      emergeGlow.position.y = 0.02;
      emergeGlow.scale.setScalar(0.18);
      emergeGlow.visible = false;

      pivot.add(body, wick, flame, flameHalo, emergeGlow);
      this.circleGroup.add(pivot);

      this.candles.push({
        pivot,
        body,
        wick,
        flame,
        flameHalo,
        emergeGlow,
        emergeMat,
        angle,
        radius,
        height,
        orderIndex: i,
        phase: i * 1.17,
        ignited: false,
      });
    }

    // Floating red chaos energy wisps rising softly around the circle
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.SpriteMaterial({
        map: chaosOrbTex,
        color: '#FF3248',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.scale.setScalar(0.42 + (i % 3) * 0.14);
      sprite.visible = false;
      this.circleGroup.add(sprite);
      this.wisps.push({
        sprite,
        mat,
        angle: (i / 10) * Math.PI * 2,
        radius: 1.45 + (i % 3) * 0.45,
        baseY: 0.55 + (i % 4) * 0.45,
        speed: 0.45 + (i % 3) * 0.22,
        phase: i * 0.83,
      });
    }

    // Pooled target rings for enemies across the map + selected enemy highlight
    for (let i = 0; i < 40; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#FF223E',
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(this.ringGeo, mat);
      ring.visible = false;
      this.group.add(ring);
      this.targetRingPool.push({ ring, mat });
    }

    this.selectedRingMat = new THREE.MeshBasicMaterial({
      map: runeTex,
      color: '#FF8A9A',
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.selectedRing = new THREE.Mesh(this.ringGeo, this.selectedRingMat);
    this.selectedRing.visible = false;

    this.selectedHaloMat = new THREE.MeshBasicMaterial({
      color: '#FF2A46',
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.selectedHalo = new THREE.Mesh(this.ringGeo, this.selectedHaloMat);
    this.selectedHalo.visible = false;

    // Active Paralyze / Mental Pain / Mind Control indicator around the victim
    this.effectRingMat = new THREE.MeshBasicMaterial({
      map: runeTex,
      color: '#FF223E',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.effectRing = new THREE.Mesh(this.ringGeo, this.effectRingMat);
    this.effectRing.visible = false;

    this.effectOrbMat = new THREE.SpriteMaterial({
      map: chaosOrbTex,
      color: '#FF2440',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.effectOrb = new THREE.Sprite(this.effectOrbMat);
    this.effectOrb.visible = false;

    this.group.add(
      this.selectedRing,
      this.selectedHalo,
      this.effectRing,
      this.effectOrb,
    );
  }

  public start(center: THREE.Vector3): void {
    this.centerPos.copy(center);
    this.active = true;
    this.animTime = 0;
    this.circleGroup.position.copy(center);
    this.circleGroup.visible = true;
    this.runeRingOuterMat.opacity = 0;
    this.runeRingInnerMat.opacity = 0;
    this.centerMistMat.opacity = 0;
    for (let i = 0; i < this.candles.length; i++) {
      const c = this.candles[i];
      c.pivot.visible = false;
      c.pivot.position.y = -c.height - 0.1;
      c.flame.visible = false;
      c.flameHalo.visible = false;
      c.emergeGlow.visible = false;
      c.ignited = false;
    }
    for (let i = 0; i < this.wisps.length; i++) {
      this.wisps[i].sprite.visible = false;
    }
  }

  public stop(): void {
    this.active = false;
    this.circleGroup.visible = false;
    this.selectedRing.visible = false;
    this.selectedHalo.visible = false;
    for (let i = 0; i < this.targetRingPool.length; i++) {
      this.targetRingPool[i].ring.visible = false;
    }
  }

  public update(
    dt: number,
    phase: 'idle' | 'kneel-summon' | 'ignite-gesture' | 'intro-cam' | 'selecting' | 'mind-controlling',
    phaseElapsed: number,
    summonDuration: number,
    igniteDuration: number,
    nearbyPositions: ReadonlyArray<THREE.Vector3>,
    selectedPos: THREE.Vector3 | null,
    activeEffect: {
      kind: 'none' | 'paralyze' | 'pain' | 'control';
      pos: THREE.Vector3 | null;
      remaining: number;
    },
    onCandleEmerge?: () => void,
  ): void {
    const safeDt = Math.min(dt, 0.05);
    this.animTime += safeDt;

    if (this.active && phase !== 'idle') {
      this.circleGroup.visible = true;

      if (phase === 'kneel-summon') {
        const totalP = THREE.MathUtils.clamp(phaseElapsed / Math.max(0.1, summonDuration), 0, 1);
        this.runeRingOuterMat.opacity = totalP * 0.55;
        this.runeRingInnerMat.opacity = totalP * 0.45;
        this.centerMistMat.opacity = totalP * 0.24;
        this.runeRingOuter.rotation.y += safeDt * 0.35;
        this.runeRingInner.rotation.y -= safeDt * 0.52;

        const count = this.candles.length;
        const perCandleSpan = 0.24;
        const startWindow = Math.max(0.01, 1 - perCandleSpan);
        for (let i = 0; i < count; i++) {
          const c = this.candles[i];
          const cStart = (i / Math.max(1, count - 1)) * startWindow;
          const localP = THREE.MathUtils.clamp((totalP - cStart) / perCandleSpan, 0, 1);
          if (localP > 0) {
            if (!c.pivot.visible) {
              c.pivot.visible = true;
              onCandleEmerge?.();
            }
            // Smooth ease-out rise with slight ground emergence ring
            const eased = 1 - Math.pow(1 - localP, 3);
            c.pivot.position.y = THREE.MathUtils.lerp(-c.height - 0.06, 0, eased);
            const emFade = Math.sin(localP * Math.PI);
            c.emergeGlow.visible = localP < 0.98;
            c.emergeMat.opacity = emFade * 0.65;
            c.emergeGlow.scale.setScalar(0.12 + localP * 0.22);
          } else {
            c.pivot.visible = false;
            c.emergeGlow.visible = false;
          }
          c.flame.visible = false;
          c.flameHalo.visible = false;
        }
      } else {
        this.runeRingOuter.rotation.y += safeDt * 0.24;
        this.runeRingInner.rotation.y -= safeDt * 0.36;
        const ringPulse = 0.68 + Math.sin(this.animTime * 2.4) * 0.1;
        this.runeRingOuterMat.opacity = ringPulse * 0.72;
        this.runeRingInnerMat.opacity = ringPulse * 0.58;
        this.centerMistMat.opacity = 0.28 + Math.sin(this.animTime * 1.8) * 0.06;

        const igniteP =
          phase === 'ignite-gesture'
            ? THREE.MathUtils.clamp(phaseElapsed / Math.max(0.1, igniteDuration), 0, 1)
            : 1;

        for (let i = 0; i < this.candles.length; i++) {
          const c = this.candles[i];
          c.pivot.visible = true;
          c.pivot.position.y = 0;
          c.emergeGlow.visible = false;

          const igniteThresh = (i / this.candles.length) * 0.72;
          const lit = igniteP >= igniteThresh;
          if (lit) {
            c.ignited = true;
            c.flame.visible = true;
            c.flameHalo.visible = true;
            const flicker =
              0.88 +
              Math.sin(this.animTime * 15.0 + c.phase) * 0.12 +
              Math.cos(this.animTime * 23.0 + c.phase * 1.4) * 0.07;
            const igniteGrow =
              phase === 'ignite-gesture'
                ? THREE.MathUtils.clamp((igniteP - igniteThresh) / 0.24, 0.2, 1.15)
                : 1;
            c.flame.scale.set(
              0.92 * igniteGrow,
              flicker * 1.05 * igniteGrow,
              0.92 * igniteGrow,
            );
            c.flame.rotation.z = Math.sin(this.animTime * 9.0 + c.phase) * 0.09;
            const haloSize = (0.34 + flicker * 0.08) * igniteGrow;
            c.flameHalo.scale.set(haloSize, haloSize * 1.25, 1);
          }
        }

        // Floating crimson chaos wisps around the meditation circle
        for (let i = 0; i < this.wisps.length; i++) {
          const w = this.wisps[i];
          w.sprite.visible = true;
          const a = w.angle + this.animTime * w.speed;
          const y = w.baseY + Math.sin(this.animTime * 1.7 + w.phase) * 0.35;
          w.sprite.position.set(
            Math.cos(a) * w.radius,
            y,
            Math.sin(a) * w.radius,
          );
          w.mat.opacity = 0.42 + Math.sin(this.animTime * 2.8 + w.phase) * 0.2;
        }
      }

      // Highlight rings for nearby selectable enemies
      const showTargets = phase === 'selecting';
      for (let i = 0; i < this.targetRingPool.length; i++) {
        const slot = this.targetRingPool[i];
        if (showTargets && i < nearbyPositions.length) {
          const p = nearbyPositions[i];
          slot.ring.visible = true;
          slot.ring.position.set(p.x, p.y + 0.05, p.z);
          const s = 0.92 + Math.sin(this.animTime * 4.2 + i) * 0.07;
          slot.ring.scale.setScalar(s);
          slot.mat.opacity = 0.56 + Math.sin(this.animTime * 4.2 + i) * 0.16;
        } else {
          slot.ring.visible = false;
        }
      }

      if (showTargets && selectedPos) {
        this.selectedRing.visible = true;
        this.selectedRing.position.set(selectedPos.x, selectedPos.y + 0.07, selectedPos.z);
        this.selectedRing.rotation.y = this.animTime * 1.6;
        this.selectedRing.scale.setScalar(1.24 + Math.sin(this.animTime * 5.2) * 0.08);
        this.selectedHalo.visible = true;
        this.selectedHalo.position.set(selectedPos.x, selectedPos.y + 2.15 + Math.sin(this.animTime * 4.2) * 0.08, selectedPos.z);
        this.selectedHalo.scale.setScalar(0.38);
      } else {
        this.selectedRing.visible = false;
        this.selectedHalo.visible = false;
      }
    } else {
      this.circleGroup.visible = false;
      this.selectedRing.visible = false;
      this.selectedHalo.visible = false;
      for (let i = 0; i < this.targetRingPool.length; i++) {
        this.targetRingPool[i].ring.visible = false;
      }
    }

    // Active Paralyze / Mental Pain / Mind Control target VFX (continues even after Ritual closes)
    if (activeEffect.kind !== 'none' && activeEffect.pos) {
      const p = activeEffect.pos;
      this.effectRing.visible = true;
      this.effectRing.position.set(p.x, p.y + 0.06, p.z);
      this.effectRing.rotation.y = -this.animTime * 2.2;
      this.effectRing.scale.setScalar(1.1 + Math.sin(this.animTime * 6.5) * 0.08);
      this.effectRingMat.opacity = 0.72 * Math.min(1, activeEffect.remaining * 2.5);

      if (activeEffect.kind === 'pain' || activeEffect.kind === 'control') {
        this.effectOrb.visible = true;
        this.effectOrb.position.set(p.x, p.y + 1.82, p.z);
        const s = (activeEffect.kind === 'pain' ? 0.92 : 0.72) + Math.sin(this.animTime * 12) * 0.14;
        this.effectOrb.scale.setScalar(s);
        this.effectOrbMat.opacity = 0.68 * Math.min(1, activeEffect.remaining * 2.5);
      } else {
        this.effectOrb.visible = false;
      }
    } else {
      this.effectRing.visible = false;
      this.effectOrb.visible = false;
    }
  }

  public dispose(): void {
    this.stop();
    this.candleBodyGeo.dispose();
    this.wickGeo.dispose();
    this.flameGeo.dispose();
    this.ringGeo.dispose();
    this.discGeo.dispose();
    this.candleWaxMat.dispose();
    this.candleWaxAltMat.dispose();
    this.wickMat.dispose();
    this.flameMat.dispose();
    this.runeRingOuterMat.dispose();
    this.runeRingInnerMat.dispose();
    this.centerMistMat.dispose();
    this.selectedRingMat.dispose();
    this.selectedHaloMat.dispose();
    this.effectRingMat.dispose();
    this.effectOrbMat.dispose();
    for (const c of this.candles) {
      (c.flameHalo.material as THREE.Material).dispose();
      c.emergeMat.dispose();
    }
    for (const w of this.wisps) {
      w.mat.dispose();
    }
    for (const t of this.targetRingPool) {
      t.mat.dispose();
    }
  }
}

