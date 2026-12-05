import * as THREE from 'three';

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function wrapAngleRadians(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

export function lerpAngleRadians(a: number, b: number, alpha: number): number {
  const diff = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return wrapAngleRadians(a + diff * alpha);
}

/**
 * Tracks server-to-client clock offset using minimum-delay filtering and
 * RFC-3550-style inter-arrival jitter estimation to drive an adaptive
 * interpolation delay (65ms on LAN up to ~340ms under heavy VPN/polling jitter).
 */
export class AdaptiveNetClock {
  private hasOffset = false;
  private clockOffsetMs = 0;
  private minWindowOffsetMs = 0;
  private minWindowResetAtMs = 0;
  private lastServerTimeMs = 0;
  private lastArrivalMs = 0;
  private jitterMs = 14;
  private spikeHoldMs = 0;
  private interpDelayMs = 70;
  private readonly minDelayMs: number;
  private readonly maxDelayMs: number;

  constructor(minDelayMs = 65, maxDelayMs = 340) {
    this.minDelayMs = minDelayMs;
    this.maxDelayMs = maxDelayMs;
  }

  public reset(): void {
    this.hasOffset = false;
    this.clockOffsetMs = 0;
    this.minWindowOffsetMs = 0;
    this.minWindowResetAtMs = 0;
    this.lastServerTimeMs = 0;
    this.lastArrivalMs = 0;
    this.jitterMs = 14;
    this.spikeHoldMs = 0;
    this.interpDelayMs = Math.max(this.minDelayMs, 70);
  }

  public observe(serverTimeMs: number, arrivalMs: number): number {
    const rawOffset = arrivalMs - serverTimeMs;
    if (!this.hasOffset) {
      this.hasOffset = true;
      this.clockOffsetMs = rawOffset;
      this.minWindowOffsetMs = rawOffset;
      this.minWindowResetAtMs = arrivalMs;
      this.lastServerTimeMs = serverTimeMs;
      this.lastArrivalMs = arrivalMs;
      return serverTimeMs + this.clockOffsetMs;
    }

    const serverDelta = serverTimeMs - this.lastServerTimeMs;
    const arrivalDelta = arrivalMs - this.lastArrivalMs;
    if (serverDelta > 0 && serverDelta < 2000 && arrivalDelta >= 0 && arrivalDelta < 4000) {
      const transitDiff = Math.abs(arrivalDelta - serverDelta);
      const gain = transitDiff > this.jitterMs ? 0.25 : 0.08;
      this.jitterMs = clamp(this.jitterMs + (transitDiff - this.jitterMs) * gain, 0, 360);
    }

    if (arrivalMs - this.minWindowResetAtMs >= 2000) {
      const windowDiff = this.minWindowOffsetMs - this.clockOffsetMs;
      if (Math.abs(windowDiff) > 450) {
        this.clockOffsetMs += windowDiff * 0.65;
      } else {
        this.clockOffsetMs += windowDiff * 0.35;
      }
      this.minWindowOffsetMs = rawOffset;
      this.minWindowResetAtMs = arrivalMs;
    } else if (rawOffset < this.minWindowOffsetMs) {
      this.minWindowOffsetMs = rawOffset;
    }

    const diff = rawOffset - this.clockOffsetMs;
    if (diff < 0) {
      const factor = -diff > 400 ? 0.55 : 0.28;
      this.clockOffsetMs += diff * factor;
      this.spikeHoldMs *= 0.92;
    } else {
      const spike = Math.min(360, diff);
      this.spikeHoldMs = Math.max(this.spikeHoldMs * 0.94, spike);
      // Gentle upward tracking in case VPN route baseline shifts higher
      this.clockOffsetMs += Math.min(diff, 45) * 0.025;
    }

    const targetDelayMs = clamp(
      this.minDelayMs + this.jitterMs * 2.2 + this.spikeHoldMs * 0.35,
      this.minDelayMs,
      this.maxDelayMs,
    );
    const delayAlpha = targetDelayMs > this.interpDelayMs ? 0.32 : 0.04;
    this.interpDelayMs += (targetDelayMs - this.interpDelayMs) * delayAlpha;

    this.lastServerTimeMs = serverTimeMs;
    this.lastArrivalMs = arrivalMs;
    return serverTimeMs + this.clockOffsetMs;
  }

  public getRenderDelayMs(): number {
    return this.interpDelayMs;
  }

  public getClockOffsetMs(): number {
    return this.clockOffsetMs;
  }

  public getJitterMs(): number {
    return this.jitterMs;
  }

  public isInitialized(): boolean {
    return this.hasOffset;
  }

  public adjustOffset(deltaMs: number): void {
    this.clockOffsetMs += deltaMs;
    this.minWindowOffsetMs += deltaMs;
  }
}

export interface KinematicSnapshot {
  tMs: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
}

export class KinematicSnapshotBuffer {
  private readonly samples: KinematicSnapshot[] = [];
  private readonly maxSamples: number;

  constructor(maxSamples = 28) {
    this.maxSamples = maxSamples;
  }

  public clear(): void {
    this.samples.length = 0;
  }

  public length(): number {
    return this.samples.length;
  }

  public getLatest(): KinematicSnapshot | null {
    return this.samples.length > 0 ? this.samples[this.samples.length - 1] : null;
  }

  public push(
    tMs: number,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    yaw: number,
  ): void {
    const wrappedYaw = wrapAngleRadians(yaw);
    const prev = this.samples[this.samples.length - 1];
    const monotonicTime = prev && tMs <= prev.tMs ? prev.tMs + 1 : tMs;
    this.samples.push({
      tMs: monotonicTime,
      x,
      y,
      z,
      vx,
      vy,
      vz,
      yaw: wrappedYaw,
    });
    if (this.samples.length > this.maxSamples) {
      this.samples.shift();
    }
  }

  public shiftAllTimestamps(deltaMs: number): void {
    for (let i = 0; i < this.samples.length; i++) {
      this.samples[i].tMs += deltaMs;
    }
  }

  public sample(
    renderTimeMs: number,
    outPos: THREE.Vector3,
    outVel: THREE.Vector3,
    maxExtrapSec = 0.16,
  ): { yaw: number; valid: boolean; gapSec: number } {
    if (this.samples.length === 0) {
      return { yaw: 0, valid: false, gapSec: 0 };
    }

    while (this.samples.length >= 2 && this.samples[1].tMs <= renderTimeMs) {
      this.samples.shift();
    }

    if (renderTimeMs <= this.samples[0].tMs || this.samples.length === 1) {
      const s = this.samples[0];
      if (this.samples.length === 1 && renderTimeMs > s.tMs) {
        const gapSec = Math.max(0, (renderTimeMs - s.tMs) / 1000);
        const extrapSec = Math.min(maxExtrapSec, gapSec);
        const damp = gapSec > 0.06 ? Math.max(0.2, 1 - (gapSec - 0.06) * 3.5) : 1;
        outPos.set(
          s.x + s.vx * extrapSec * damp,
          s.y + s.vy * Math.min(0.08, gapSec) * damp,
          s.z + s.vz * extrapSec * damp,
        );
        outVel.set(s.vx * damp, s.vy * damp, s.vz * damp);
        return { yaw: s.yaw, valid: true, gapSec };
      }
      outPos.set(s.x, s.y, s.z);
      outVel.set(s.vx, s.vy, s.vz);
      return { yaw: s.yaw, valid: true, gapSec: 0 };
    }

    const s0 = this.samples[0];
    const s1 = this.samples[1];
    const span = Math.max(1, s1.tMs - s0.tMs);
    const alpha = clamp((renderTimeMs - s0.tMs) / span, 0, 1);

    outPos.set(
      s0.x + (s1.x - s0.x) * alpha,
      s0.y + (s1.y - s0.y) * alpha,
      s0.z + (s1.z - s0.z) * alpha,
    );
    outVel.set(
      s0.vx + (s1.vx - s0.vx) * alpha,
      s0.vy + (s1.vy - s0.vy) * alpha,
      s0.vz + (s1.vz - s0.vz) * alpha,
    );
    return {
      yaw: lerpAngleRadians(s0.yaw, s1.yaw, alpha),
      valid: true,
      gapSec: 0,
    };
  }
}
