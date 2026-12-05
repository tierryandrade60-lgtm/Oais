import * as THREE from 'three';
import { raycastWorldSurface } from './physics';
import type { CombatTargetProbe } from './scarletWitchAbilities';
import {
  RobloxBeam,
  RobloxImpactMeshPool,
  RobloxParticlePool,
} from './robloxVfxCore';

export type BeamAbilityId =
  | 'dual-cosmic-beam'
  | 'zombie-beam'
  | 'lightning-storm-beam'
  | 'mind-stone-laser';

/**
 * Beam Clash hierarchy (strongest -> weakest):
 * Silver Surfer (4) > Wanda Zombie (3) > Thor (2) > Vision (1)
 */
export const BEAM_CLASH_POWER: Record<BeamAbilityId, number> = {
  'dual-cosmic-beam': 4,
  'zombie-beam': 3,
  'lightning-storm-beam': 2,
  'mind-stone-laser': 1,
};

export const BEAM_MAX_RANGE = 30;
export const BEAM_HOLD_BREAK_RANGE = 32;

export const BEAM_COLORS: Record<
  BeamAbilityId,
  { primary: string; secondary: string; core: string }
> = {
  'dual-cosmic-beam': {
    primary: '#7CE4FF',
    secondary: '#38BDF8',
    core: '#FFFFFF',
  },
  'zombie-beam': {
    primary: '#FF1E44',
    secondary: '#D80428',
    core: '#FFE8F0',
  },
  'lightning-storm-beam': {
    primary: '#66D9FF',
    secondary: '#2694FF',
    core: '#F4FAFF',
  },
  'mind-stone-laser': {
    primary: '#FFD426',
    secondary: '#FFA81A',
    core: '#FFFBE0',
  },
};

export function isBeamAbilityId(id: string): id is BeamAbilityId {
  return (
    id === 'dual-cosmic-beam' ||
    id === 'zombie-beam' ||
    id === 'lightning-storm-beam' ||
    id === 'mind-stone-laser'
  );
}

export interface BeamObstructionResult {
  kind: 'clear' | 'wall' | 'blocker';
  blockerId: string | null;
  stopDist: number;
  targetDist: number;
}

const _segDir = new THREE.Vector3();
const _tmpWallNormal = new THREE.Vector3();

/**
 * Checks solid world obstacles (walls/pillars/ramps/ground) and intervening actors
 * along the segment from `origin` toward `targetTorso`, writing the unobstructed
 * termination point into `outStopPos` without heap allocations.
 */
export function resolveBeamObstruction(
  origin: THREE.Vector3,
  targetTorso: THREE.Vector3,
  probes: ReadonlyArray<CombatTargetProbe>,
  casterId: string,
  lockedTargetId: string | null,
  outStopPos: THREE.Vector3,
): BeamObstructionResult {
  _segDir.subVectors(targetTorso, origin);
  const targetDist = _segDir.length();
  if (targetDist < 1e-4) {
    outStopPos.copy(targetTorso);
    return { kind: 'clear', blockerId: null, stopDist: 0, targetDist: 0 };
  }
  _segDir.divideScalar(targetDist);

  let bestKind: 'clear' | 'wall' | 'blocker' = 'clear';
  let bestDist = targetDist;
  let blockerId: string | null = null;

  // 1. World solid wall / pillar / ramp collision before target torso
  const wallHit = raycastWorldSurface(
    origin.x,
    origin.y,
    origin.z,
    _segDir.x,
    _segDir.y,
    _segDir.z,
    targetDist,
  );
  if (wallHit && wallHit.distance > 0.08 && wallHit.distance < targetDist - 0.14) {
    bestKind = 'wall';
    bestDist = wallHit.distance;
    _tmpWallNormal.set(wallHit.normal.x, wallHit.normal.y, wallHit.normal.z);
  }

  // 2. Intervening combat actor capsule before locked target & wall
  for (let i = 0; i < probes.length; i++) {
    const p = probes[i];
    if (p.id === casterId || p.id === lockedTargetId) continue;

    const torsoY = p.position.y + p.height * 0.54;
    const dx = p.position.x - origin.x;
    const dy = torsoY - origin.y;
    const dz = p.position.z - origin.z;
    const proj = dx * _segDir.x + dy * _segDir.y + dz * _segDir.z;
    if (proj <= 0.35 || proj >= bestDist - 0.15) continue;

    const cx = origin.x + _segDir.x * proj;
    const cy = origin.y + _segDir.y * proj;
    const cz = origin.z + _segDir.z * proj;

    const hitR = Math.max(0.55, p.radius + 0.36);
    const rx = p.position.x - cx;
    const rz = p.position.z - cz;
    const vertDiff = Math.abs(torsoY - cy);
    if (rx * rx + rz * rz <= hitR * hitR && vertDiff <= p.height * 0.58) {
      const stopAtFront = Math.max(0.35, proj - Math.max(0.28, p.radius * 0.65));
      if (stopAtFront < bestDist) {
        bestKind = 'blocker';
        bestDist = stopAtFront;
        blockerId = p.id;
      }
    }
  }

  outStopPos.copy(origin).addScaledVector(_segDir, bestDist);
  return {
    kind: bestKind,
    blockerId,
    stopDist: bestDist,
    targetDist,
  };
}

let cachedClashGlowTex: THREE.CanvasTexture | null = null;
function getClashGlowTexture(): THREE.CanvasTexture {
  if (cachedClashGlowTex) return cachedClashGlowTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size * 0.5;
  const g = ctx.createRadialGradient(half, half, 0, half, half, half);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  g.addColorStop(0.22, 'rgba(255, 255, 255, 0.92)');
  g.addColorStop(0.55, 'rgba(255, 255, 255, 0.35)');
  g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedClashGlowTex = tex;
  return tex;
}

/**
 * Volumetric Beam Clash collision sphere + dual-tinted shock rings, crackling tendrils,
 * and particle sparks rendered at the equilibrium point between two clashing beams.
 */
export class BeamClashVfx {
  public readonly group = new THREE.Group();

  private readonly coreGeo = new THREE.SphereGeometry(0.48, 18, 14);
  private readonly shellGeo = new THREE.SphereGeometry(0.86, 18, 14);
  private readonly ringGeo = new THREE.TorusGeometry(1.05, 0.06, 10, 32);

  private readonly coreMesh: THREE.Mesh;
  private readonly shellAMesh: THREE.Mesh;
  private readonly shellBMesh: THREE.Mesh;
  private readonly ringAMesh: THREE.Mesh;
  private readonly ringBMesh: THREE.Mesh;
  private readonly glowSprite: THREE.Sprite;

  private readonly arcs: RobloxBeam[] = [];
  private readonly particlePool = new RobloxParticlePool(120, THREE.AdditiveBlending, 5);
  private readonly impactPool = new RobloxImpactMeshPool(8, 12);

  private time = 0;
  private sparkAccum = 0;
  private ringAccum = 0;
  private active = false;

  private readonly _tmpColorA = new THREE.Color();
  private readonly _tmpColorB = new THREE.Color();
  private readonly _tmpStart = new THREE.Vector3();
  private readonly _tmpEnd = new THREE.Vector3();
  private readonly _tmpCtrl0 = new THREE.Vector3();
  private readonly _tmpCtrl1 = new THREE.Vector3();
  private readonly _tmpVel = new THREE.Vector3();

  constructor() {
    this.group.visible = false;

    this.coreMesh = new THREE.Mesh(
      this.coreGeo,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#FFFFFF').multiplyScalar(2.4),
        transparent: true,
        opacity: 0.98,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );

    this.shellAMesh = new THREE.Mesh(
      this.shellGeo,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#7CE4FF').multiplyScalar(1.7),
        transparent: true,
        opacity: 0.56,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );

    this.shellBMesh = new THREE.Mesh(
      this.shellGeo,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#FF1E44').multiplyScalar(1.7),
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );

    this.ringAMesh = new THREE.Mesh(
      this.ringGeo,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#FFFFFF').multiplyScalar(2.0),
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );

    this.ringBMesh = new THREE.Mesh(
      this.ringGeo,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#FF4D6D').multiplyScalar(2.0),
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );

    this.glowSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getClashGlowTexture(),
        color: new THREE.Color('#FFFFFF').multiplyScalar(2.1),
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );

    for (let i = 0; i < 6; i++) {
      const arc = new RobloxBeam({
        texture: 'lightning',
        color0: '#FFFFFF',
        color1: i % 2 === 0 ? '#7CE4FF' : '#FF2E54',
        width0: 0.14,
        width1: 0.04,
        glow: 2.4,
        opacity: 0.95,
        segments: 8,
        textureSpeed: 12.0,
        textureRepeat: 1.8,
      });
      this.arcs.push(arc);
      this.group.add(arc.mesh);
    }

    this.group.add(
      this.shellAMesh,
      this.shellBMesh,
      this.coreMesh,
      this.ringAMesh,
      this.ringBMesh,
      this.glowSprite,
      this.particlePool.mesh,
      this.impactPool.group,
    );
  }

  public setClash(
    active: boolean,
    pos: THREE.Vector3 | null,
    colorAHex: string,
    colorBHex: string,
    clashT: number,
    dt: number,
  ): void {
    const safeDt = Math.min(dt, 0.05);
    this.time += safeDt;
    this.particlePool.update(safeDt);
    this.impactPool.update(safeDt);

    if (!active || !pos) {
      this.active = false;
      // Keep group visible while outcome rings/particles finish fading out
      this.coreMesh.visible = false;
      this.shellAMesh.visible = false;
      this.shellBMesh.visible = false;
      this.ringAMesh.visible = false;
      this.ringBMesh.visible = false;
      this.glowSprite.visible = false;
      for (let i = 0; i < this.arcs.length; i++) this.arcs[i].mesh.visible = false;
      this.group.visible =
        this.particlePool.mesh.visible || this.impactPool.group.children.length > 0;
      return;
    }

    this.active = true;
    this.group.visible = true;
    this.coreMesh.visible = true;
    this.shellAMesh.visible = true;
    this.shellBMesh.visible = true;
    this.ringAMesh.visible = true;
    this.ringBMesh.visible = true;
    this.glowSprite.visible = true;

    this._tmpColorA.set(colorAHex);
    this._tmpColorB.set(colorBHex);
    const pulse = 1 + Math.sin(this.time * 28) * 0.14;
    const dominance = 1 + Math.abs(clashT - 0.5) * 0.45;

    this.coreMesh.position.copy(pos);
    this.coreMesh.scale.setScalar(1.05 * pulse * dominance);

    this.shellAMesh.position.copy(pos);
    this.shellAMesh.scale.setScalar((0.92 + Math.sin(this.time * 18) * 0.1) * dominance);
    (this.shellAMesh.material as THREE.MeshBasicMaterial).color
      .copy(this._tmpColorA)
      .multiplyScalar(1.75);

    this.shellBMesh.position.copy(pos);
    this.shellBMesh.scale.setScalar((1.05 + Math.cos(this.time * 16) * 0.1) * dominance);
    (this.shellBMesh.material as THREE.MeshBasicMaterial).color
      .copy(this._tmpColorB)
      .multiplyScalar(1.75);

    this.ringAMesh.position.copy(pos);
    this.ringAMesh.scale.setScalar(1.12 * pulse * dominance);
    this.ringAMesh.rotation.set(this.time * 5.2, this.time * 7.4, this.time * 3.1);
    (this.ringAMesh.material as THREE.MeshBasicMaterial).color
      .copy(this._tmpColorA)
      .multiplyScalar(2.05);

    this.ringBMesh.position.copy(pos);
    this.ringBMesh.scale.setScalar(1.28 * pulse * dominance);
    this.ringBMesh.rotation.set(-this.time * 6.4, this.time * 4.5, -this.time * 5.1);
    (this.ringBMesh.material as THREE.MeshBasicMaterial).color
      .copy(this._tmpColorB)
      .multiplyScalar(2.05);

    this.glowSprite.position.copy(pos);
    this.glowSprite.scale.setScalar(3.3 * pulse * dominance);

    for (let i = 0; i < this.arcs.length; i++) {
      const arc = this.arcs[i];
      arc.mesh.visible = true;
      const isA = i % 2 === 0;
      arc.setColors('#FFFFFF', isA ? colorAHex : colorBHex, 2.35);
      const a = this.time * (4.5 + i * 0.8) + (i / this.arcs.length) * Math.PI * 2;
      const elev = Math.sin(this.time * 6.2 + i * 1.7) * 0.9;
      const arcLen = 1.45 + Math.sin(this.time * 15 + i * 2.1) * 0.45;
      this._tmpStart.copy(pos);
      this._tmpEnd.set(
        pos.x + Math.cos(a) * Math.cos(elev) * arcLen,
        pos.y + Math.sin(elev) * arcLen,
        pos.z + Math.sin(a) * Math.cos(elev) * arcLen,
      );
      this._tmpCtrl0.lerpVectors(this._tmpStart, this._tmpEnd, 0.38);
      this._tmpCtrl0.y += Math.sin(this.time * 12 + i) * 0.35;
      this._tmpCtrl1.lerpVectors(this._tmpStart, this._tmpEnd, 0.72);
      this._tmpCtrl1.x += Math.cos(this.time * 11 + i) * 0.35;
      arc.updatePoints(this._tmpStart, this._tmpEnd, safeDt, this._tmpCtrl0, this._tmpCtrl1, 0.16);
    }

    this.ringAccum += safeDt;
    if (this.ringAccum >= 0.18) {
      this.ringAccum = 0;
      this.impactPool.spawnShockRing(
        pos,
        Math.random() > 0.5 ? colorAHex : colorBHex,
        0.35,
        2.6 * dominance,
        1.1,
        0.24,
        2.15,
      );
    }

    this.sparkAccum += safeDt;
    while (this.sparkAccum >= 0.025) {
      this.sparkAccum -= 0.025;
      const th = Math.random() * Math.PI * 2;
      const el = (Math.random() - 0.3) * Math.PI;
      const spd = 4.5 + Math.random() * 7.5;
      this._tmpVel.set(
        Math.cos(th) * Math.cos(el) * spd,
        Math.sin(el) * spd + 1.2,
        Math.sin(th) * Math.cos(el) * spd,
      );
      this.particlePool.emit({
        sprite: Math.random() > 0.4 ? 'spark' : 'bolt',
        pos,
        vel: this._tmpVel,
        drag: 2.2,
        colorStart: '#FFFFFF',
        colorEnd: Math.random() > 0.5 ? colorAHex : colorBHex,
        glow: 2.35,
        sizeStart: 0.34,
        sizeEnd: 0.05,
        life: 0.24 + Math.random() * 0.14,
        velocityStretch: 0.12,
      });
    }
  }

  public triggerOutcomeBurst(pos: THREE.Vector3, winnerColorHex: string): void {
    this.group.visible = true;
    this.impactPool.spawnShockRing(pos, '#FFFFFF', 0.45, 4.8, 1.5, 0.35, 2.4);
    this.impactPool.spawnShockRing(pos, winnerColorHex, 0.35, 3.8, 1.1, 0.42, 2.2);
    this.particlePool.emit({
      sprite: 'starburst',
      pos,
      colorStart: '#FFFFFF',
      colorEnd: winnerColorHex,
      glow: 2.6,
      sizeStart: 2.8,
      sizeEnd: 0.2,
      life: 0.32,
    });
    for (let i = 0; i < 24; i++) {
      const th = (i / 24) * Math.PI * 2 + Math.random() * 0.25;
      const el = (Math.random() - 0.35) * 1.6;
      const spd = 6.5 + Math.random() * 9.5;
      this._tmpVel.set(
        Math.cos(th) * Math.cos(el) * spd,
        Math.sin(el) * spd + 2.0,
        Math.sin(th) * Math.cos(el) * spd,
      );
      this.particlePool.emit({
        sprite: i % 3 === 0 ? 'bolt' : 'spark',
        pos,
        vel: this._tmpVel,
        drag: 2.0,
        colorStart: '#FFFFFF',
        colorEnd: winnerColorHex,
        glow: 2.4,
        sizeStart: 0.42,
        sizeEnd: 0.06,
        life: 0.34 + Math.random() * 0.18,
        velocityStretch: 0.14,
      });
    }
  }

  public clear(): void {
    this.active = false;
    this.group.visible = false;
    this.particlePool.clear();
    this.impactPool.clear();
    for (const a of this.arcs) a.mesh.visible = false;
  }

  public dispose(): void {
    this.clear();
    this.coreGeo.dispose();
    this.shellGeo.dispose();
    this.ringGeo.dispose();
    (this.coreMesh.material as THREE.Material).dispose();
    (this.shellAMesh.material as THREE.Material).dispose();
    (this.shellBMesh.material as THREE.Material).dispose();
    (this.ringAMesh.material as THREE.Material).dispose();
    (this.ringBMesh.material as THREE.Material).dispose();
    (this.glowSprite.material as THREE.Material).dispose();
    for (const a of this.arcs) a.dispose();
    this.particlePool.dispose();
    this.impactPool.dispose();
  }
}
