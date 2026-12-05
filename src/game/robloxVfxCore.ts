import * as THREE from 'three';

/**
 * Shared Pixel-Art VFX Sprite Atlas & Roblox-Grade VFX Primitives:
 * - Procedural crisp pixel-art VFX sprite atlas (4x4 grid = 16 VFX sprites)
 * - Scrolling pixel energy beam & lightning strip textures
 * - RobloxParticlePool: 1-draw-call InstancedMesh particle emitter supporting
 *   size/opacity curves, HDR lightEmission glow, velocity-aligned stretch, spin, drag & gravity.
 * - RobloxBeam: Curved cubic-bezier multi-ribbon beam with UV-scrolling energy textures & HDR core.
 * - RobloxTrail: Smooth ring-buffer ribbon trail for weapons, shields, hammers, boards & limbs.
 * - RobloxSlashArc / RobloxShockRing: Stylized anime/Roblox superhero mesh impact bursts.
 */

export type PixelSpriteId =
  | 'orb'          // 0: Crisp stepped pixel energy orb
  | 'spark'        // 1: 4-point pixel star/flare glint
  | 'smoke'        // 2: Multi-lobed pixel cloud puff
  | 'ring'         // 3: Stepped pixel shockwave ring
  | 'flame'        // 4: Pixel fire tongue
  | 'shard'        // 5: Diamond/crystal facet shard
  | 'rune'         // 6: Mystic circular rune / Tao Mandala
  | 'chaos'        // 7: Jagged chaos/witchfire sigil
  | 'bolt'         // 8: Jagged lightning spark streak
  | 'starburst'    // 9: Comic/Roblox spiky hit starburst
  | 'hex'          // 10: Hexagonal forcefield cell
  | 'crescent'     // 11: Sharp pixel slash crescent
  | 'leaf'         // 12: Wind/storm debris speck
  | 'diamond'      // 13: Crisp rotated pixel diamond glint
  | 'aura'         // 14: Soft stepped halo ring
  | 'bubble';      // 15: Translucent cosmic/energy bubble

export const PIXEL_SPRITE_INDEX: Record<PixelSpriteId, number> = {
  orb: 0,
  spark: 1,
  smoke: 2,
  ring: 3,
  flame: 4,
  shard: 5,
  rune: 6,
  chaos: 7,
  bolt: 8,
  starburst: 9,
  hex: 10,
  crescent: 11,
  leaf: 12,
  diamond: 13,
  aura: 14,
  bubble: 15,
};

let cachedVfxAtlasTex: THREE.CanvasTexture | null = null;
let cachedBeamScrollTex: THREE.CanvasTexture | null = null;
let cachedLightningStripTex: THREE.CanvasTexture | null = null;
let cachedChaosBeamTex: THREE.CanvasTexture | null = null;
let cachedHexGridTex: THREE.CanvasTexture | null = null;
let cachedMandalaPixelTex: THREE.CanvasTexture | null = null;
let cachedSlashTex: THREE.CanvasTexture | null = null;
let cachedAnamorphicFlareTex: THREE.CanvasTexture | null = null;
let cachedWispyExplosionAtlasTex: THREE.CanvasTexture | null = null;
let cachedExplosionGroundRippleTex: THREE.CanvasTexture | null = null;

function makePixelCanvas(w: number, h: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

/**
 * Generates a 4x4 (512x512, 128x128 per cell rendered at quantized 32x32 pixel blocks)
 * crisp pixel-art VFX sprite atlas. Every sprite uses white/grayscale luminance so
 * per-instance HDR color tinting produces vivid, bloom-ready colors.
 */
export function getPixelVfxAtlasTexture(): THREE.CanvasTexture {
  if (cachedVfxAtlasTex) return cachedVfxAtlasTex;

  const cells = 4;
  const cellRes = 32; // native pixel-art resolution per sprite
  const scale = 4; // 128px per cell -> 512x512 crisp pixel-stepped atlas
  const size = cells * cellRes * scale;
  const { canvas, ctx } = makePixelCanvas(size, size);

  const drawCell = (
    idx: number,
    painter: (
      px: (x: number, y: number, w: number, h: number, a: number) => void,
      grid: number,
    ) => void,
  ) => {
    const col = idx % cells;
    const row = Math.floor(idx / cells);
    const ox = col * cellRes * scale;
    const oy = row * cellRes * scale;
    const px = (x: number, y: number, w: number, h: number, a: number) => {
      if (a <= 0.005) return;
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, Math.max(0, a)).toFixed(3)})`;
      ctx.fillRect(
        ox + Math.round(x) * scale,
        oy + Math.round(y) * scale,
        Math.round(w) * scale,
        Math.round(h) * scale,
      );
    };
    painter(px, cellRes);
  };

  // 0: 'orb' - crisp stepped pixel radial orb
  drawCell(0, (px, g) => {
    const c = (g - 1) * 0.5;
    for (let y = 0; y < g; y++) {
      for (let x = 0; x < g; x++) {
        const d = Math.hypot(x - c, y - c) / (g * 0.48);
        if (d < 0.25) px(x, y, 1, 1, 1.0);
        else if (d < 0.48) px(x, y, 1, 1, 0.78);
        else if (d < 0.72) px(x, y, 1, 1, 0.42);
        else if (d < 0.94) px(x, y, 1, 1, 0.16);
      }
    }
  });

  // 1: 'spark' - crisp 4-point star flare
  drawCell(1, (px, g) => {
    const c = g * 0.5;
    for (let y = 0; y < g; y++) {
      for (let x = 0; x < g; x++) {
        const dx = Math.abs(x + 0.5 - c);
        const dy = Math.abs(y + 0.5 - c);
        const star = Math.max(
          1.0 - (dx * 0.9 + dy * 4.2) / (g * 0.52),
          1.0 - (dy * 0.9 + dx * 4.2) / (g * 0.52),
        );
        const core = 1.0 - Math.hypot(dx, dy) / (g * 0.26);
        const v = Math.max(star, core);
        if (v > 0.72) px(x, y, 1, 1, 1.0);
        else if (v > 0.45) px(x, y, 1, 1, 0.72);
        else if (v > 0.2) px(x, y, 1, 1, 0.34);
      }
    }
  });

  // 2: 'smoke' - chunky multi-lobed pixel cloud puff
  drawCell(2, (px, g) => {
    const lobes = [
      [16, 16, 8.5, 0.92],
      [10, 17, 6.2, 0.72],
      [22, 17, 6.0, 0.7],
      [14, 11, 6.0, 0.82],
      [19, 12, 5.4, 0.76],
      [16, 21, 5.6, 0.58],
    ];
    for (let y = 0; y < g; y++) {
      for (let x = 0; x < g; x++) {
        let best = 0;
        for (const [lx, ly, r, amp] of lobes) {
          const d = Math.hypot(x - lx, y - ly) / r;
          if (d < 1) {
            const stepped = d < 0.45 ? 1.0 : d < 0.75 ? 0.68 : 0.32;
            best = Math.max(best, stepped * amp);
          }
        }
        if (best > 0) px(x, y, 1, 1, best);
      }
    }
  });

  // 3: 'ring' - crisp pixel shockwave ring
  drawCell(3, (px, g) => {
    const c = (g - 1) * 0.5;
    for (let y = 0; y < g; y++) {
      for (let x = 0; x < g; x++) {
        const d = Math.hypot(x - c, y - c) / (g * 0.48);
        if (d >= 0.62 && d <= 0.84) px(x, y, 1, 1, 1.0);
        else if (d >= 0.5 && d <= 0.94) px(x, y, 1, 1, 0.48);
      }
    }
  });

  // 4: 'flame' - rising pixel flame tongue
  drawCell(4, (px, g) => {
    for (let y = 2; y < g - 2; y++) {
      const ny = (y - 2) / (g - 4); // 0 top .. 1 bottom
      const halfW = Math.sin(Math.pow(ny, 0.65) * Math.PI) * 10.5;
      const sway = Math.sin(ny * 5.2) * 1.6;
      for (let x = 0; x < g; x++) {
        const dx = Math.abs(x - (15.5 + sway));
        if (dx < halfW * 0.45 && ny > 0.28) px(x, y, 1, 1, 1.0);
        else if (dx < halfW * 0.78) px(x, y, 1, 1, 0.74);
        else if (dx < halfW) px(x, y, 1, 1, 0.35);
      }
    }
  });

  // 5: 'shard' - faceted diamond/ice crystal
  drawCell(5, (px, g) => {
    for (let y = 2; y < g - 2; y++) {
      const ny = Math.abs((y - 15.5) / 13.5);
      const halfW = (1 - ny) * 8.5;
      for (let x = 0; x < g; x++) {
        const dx = x - 15.5;
        if (Math.abs(dx) <= halfW) {
          const facet = dx < 0 ? 1.0 : 0.68;
          px(x, y, 1, 1, Math.abs(dx) < halfW * 0.42 ? 1.0 : facet * 0.72);
        }
      }
    }
  });

  // 6: 'rune' - crisp geometric pixel mandala / mystic circle
  drawCell(6, (px, g) => {
    const c = (g - 1) * 0.5;
    for (let y = 0; y < g; y++) {
      for (let x = 0; x < g; x++) {
        const rx = x - c;
        const ry = y - c;
        const d = Math.hypot(rx, ry);
        const boxA = Math.max(Math.abs(rx), Math.abs(ry));
        const boxB = (Math.abs(rx) + Math.abs(ry)) * 0.7071;
        const onOuter = Math.abs(d - 13.2) < 1.05;
        const onMid = Math.abs(d - 9.8) < 0.85;
        const onInner = Math.abs(d - 4.2) < 0.85;
        const onSqA = Math.abs(boxA - 8.4) < 0.75 && boxA <= 8.9;
        const onSqB = Math.abs(boxB - 8.4) < 0.75 && boxB <= 8.9;
        if (onOuter || onInner || onSqA || onSqB) px(x, y, 1, 1, 1.0);
        else if (onMid) px(x, y, 1, 1, 0.72);
        else if (d < 13.5 && d > 9.5 && ((Math.round(Math.atan2(ry, rx) * 4) & 1) === 0)) {
          px(x, y, 1, 1, 0.25);
        }
      }
    }
  });

  // 7: 'chaos' - swirling hex/chaos pixel glyph
  drawCell(7, (px, g) => {
    const c = (g - 1) * 0.5;
    for (let y = 0; y < g; y++) {
      for (let x = 0; x < g; x++) {
        const rx = x - c;
        const ry = y - c;
        const d = Math.hypot(rx, ry);
        const ang = Math.atan2(ry, rx);
        const swirl = Math.sin(ang * 3 + d * 0.45);
        if (Math.abs(d - 12.2) < 1.1) px(x, y, 1, 1, 0.92);
        else if (d < 11.5 && swirl > 0.35) px(x, y, 1, 1, d < 5 ? 1.0 : 0.72);
        else if (d < 3.5) px(x, y, 1, 1, 1.0);
      }
    }
  });

  // 8: 'bolt' - vertical jagged lightning spark strip
  drawCell(8, (px, g) => {
    const joints = [16, 12, 19, 13, 18, 15];
    for (let y = 1; y < g - 1; y++) {
      const seg = (y / g) * (joints.length - 1);
      const i0 = Math.floor(seg);
      const i1 = Math.min(joints.length - 1, i0 + 1);
      const cx = joints[i0] + (joints[i1] - joints[i0]) * (seg - i0);
      px(Math.round(cx) - 1, y, 3, 1, 0.45);
      px(Math.round(cx), y, 1, 1, 1.0);
    }
  });

  // 9: 'starburst' - crisp comic/Roblox impact starburst
  drawCell(9, (px, g) => {
    const c = (g - 1) * 0.5;
    for (let y = 0; y < g; y++) {
      for (let x = 0; x < g; x++) {
        const rx = x - c;
        const ry = y - c;
        const d = Math.hypot(rx, ry);
        const ang = Math.atan2(ry, rx);
        const spikes = 8;
        const spikeR = 7.2 + 7.4 * Math.pow(Math.abs(Math.cos(ang * spikes * 0.5)), 2.2);
        if (d < spikeR * 0.62) px(x, y, 1, 1, 1.0);
        else if (d < spikeR) px(x, y, 1, 1, 0.78);
      }
    }
  });

  // 10: 'hex' - crisp pixel hexagon cell
  drawCell(10, (px, g) => {
    const c = (g - 1) * 0.5;
    for (let y = 0; y < g; y++) {
      for (let x = 0; x < g; x++) {
        const ax = Math.abs(x - c);
        const ay = Math.abs(y - c);
        const hexDist = Math.max(ax * 0.866025 + ay * 0.5, ay);
        if (hexDist >= 10.2 && hexDist <= 12.6) px(x, y, 1, 1, 1.0);
        else if (hexDist < 10.2) px(x, y, 1, 1, 0.24);
      }
    }
  });

  // 11: 'crescent' - sharp sweeping slash crescent
  drawCell(11, (px, g) => {
    for (let y = 0; y < g; y++) {
      for (let x = 0; x < g; x++) {
        const dOuter = Math.hypot(x - 16, y - 16);
        const dInner = Math.hypot(x - 12, y - 16);
        if (dOuter < 14 && dInner > 10.5 && x > 10) {
          const edge = dInner > 12 ? 1.0 : 0.7;
          px(x, y, 1, 1, edge);
        }
      }
    }
  });

  // 12: 'leaf' - pixel wind/debris fleck
  drawCell(12, (px) => {
    px(10, 15, 12, 2, 1.0);
    px(12, 13, 8, 2, 0.75);
    px(13, 17, 7, 2, 0.75);
  });

  // 13: 'diamond' - sharp rotated pixel diamond glint
  drawCell(13, (px, g) => {
    const c = (g - 1) * 0.5;
    for (let y = 0; y < g; y++) {
      for (let x = 0; x < g; x++) {
        const m = Math.abs(x - c) + Math.abs(y - c);
        if (m < 5.5) px(x, y, 1, 1, 1.0);
        else if (m < 10.5) px(x, y, 1, 1, 0.64);
        else if (m < 13.5) px(x, y, 1, 1, 0.25);
      }
    }
  });

  // 14: 'aura' - soft stepped pixel halo
  drawCell(14, (px, g) => {
    const c = (g - 1) * 0.5;
    for (let y = 0; y < g; y++) {
      for (let x = 0; x < g; x++) {
        const d = Math.hypot(x - c, y - c) / (g * 0.48);
        if (d < 0.85) {
          const ring = Math.exp(-Math.pow((d - 0.55) * 3.5, 2));
          const q = Math.round(ring * 4) / 4;
          if (q > 0.1) px(x, y, 1, 1, q);
        }
      }
    }
  });

  // 15: 'bubble' - rim-lit pixel bubble
  drawCell(15, (px, g) => {
    const c = (g - 1) * 0.5;
    for (let y = 0; y < g; y++) {
      for (let x = 0; x < g; x++) {
        const d = Math.hypot(x - c, y - c) / (g * 0.46);
        if (d > 0.78 && d < 0.98) px(x, y, 1, 1, 0.95);
        else if (d <= 0.78) px(x, y, 1, 1, 0.16);
      }
    }
    px(10, 9, 4, 2, 0.95);
    px(9, 11, 2, 2, 0.85);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedVfxAtlasTex = tex;
  return tex;
}

/**
 * Tileable scrolling pixel energy beam texture (horizontal UV.x scroll, vertical UV.y thickness).
 */
export function getPixelBeamScrollTexture(): THREE.CanvasTexture {
  if (cachedBeamScrollTex) return cachedBeamScrollTex;
  const w = 128;
  const h = 32;
  const { canvas, ctx } = makePixelCanvas(w, h);

  for (let x = 0; x < w; x += 2) {
    const t = (x / w) * Math.PI * 2;
    const waveA = Math.sin(t * 2) * 0.5 + 0.5;
    const waveB = Math.sin(t * 5 + 1.1) * 0.5 + 0.5;
    for (let y = 0; y < h; y += 2) {
      const ny = Math.abs((y + 1 - h * 0.5) / (h * 0.5)); // 0 center .. 1 edge
      const core = Math.max(0, 1 - ny * 2.1);
      const streak = Math.max(0, 1 - ny * 1.15) * (0.45 + 0.55 * waveA);
      const rib =
        ny < 0.72 && Math.sin(t * 4 + (y > h * 0.5 ? 0.6 : -0.6)) > 0.35
          ? 0.42 * waveB
          : 0;
      const lum = Math.min(1, core * 0.95 + streak * 0.65 + rib);
      if (lum > 0.04) {
        const q = Math.round(lum * 5) / 5;
        ctx.fillStyle = `rgba(255, 255, 255, ${q})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedBeamScrollTex = tex;
  return tex;
}

/**
 * Tileable jagged pixel lightning strip texture for crackling Roblox Beams & Trails.
 */
export function getPixelLightningStripTexture(): THREE.CanvasTexture {
  if (cachedLightningStripTex) return cachedLightningStripTex;
  const w = 128;
  const h = 32;
  const { canvas, ctx } = makePixelCanvas(w, h);

  let cy = 16;
  for (let x = 0; x < w; x += 4) {
    const nextY = 16 + Math.round(Math.sin(x * 0.24) * 6 + Math.cos(x * 0.53) * 4);
    const y0 = Math.min(cy, nextY);
    const y1 = Math.max(cy, nextY);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.fillRect(x, Math.max(0, y0 - 4), 4, y1 - y0 + 10);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.fillRect(x, Math.max(0, y0 - 2), 4, y1 - y0 + 5);
    ctx.fillStyle = 'rgba(255, 255, 255, 1.0)';
    ctx.fillRect(x, y0, 4, Math.max(2, y1 - y0 + 2));
    cy = nextY;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedLightningStripTex = tex;
  return tex;
}

/**
 * Tileable swirling chaos/witchfire ribbon texture for Scarlet Witch & Agatha beams/trails.
 */
export function getPixelChaosBeamTexture(): THREE.CanvasTexture {
  if (cachedChaosBeamTex) return cachedChaosBeamTex;
  const w = 128;
  const h = 32;
  const { canvas, ctx } = makePixelCanvas(w, h);

  for (let x = 0; x < w; x += 2) {
    const a = (x / w) * Math.PI * 2;
    const c1 = 16 + Math.sin(a * 2) * 5;
    const c2 = 16 - Math.sin(a * 2 + 1.2) * 5;
    for (let y = 0; y < h; y += 2) {
      const d1 = Math.abs(y - c1);
      const d2 = Math.abs(y - c2);
      const v = Math.max(
        d1 < 2 ? 1.0 : d1 < 5 ? 0.55 : 0,
        d2 < 2 ? 0.85 : d2 < 4 ? 0.42 : 0,
      );
      if (v > 0) {
        ctx.fillStyle = `rgba(255, 255, 255, ${v})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedChaosBeamTex = tex;
  return tex;
}

/**
 * Tileable hexagonal honeycomb pixel forcefield texture.
 */
export function getPixelHexGridTexture(): THREE.CanvasTexture {
  if (cachedHexGridTex) return cachedHexGridTex;
  const size = 64;
  const { canvas, ctx } = makePixelCanvas(size, size);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2;
  const r = 12;
  const dx = r * 1.5;
  const dy = r * Math.sqrt(3);
  for (let row = -1; row < 5; row++) {
    for (let col = -1; col < 5; col++) {
      const cx = col * dx;
      const cy = row * dy + (col % 2 === 0 ? 0 : dy * 0.5);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI) / 3;
        const hx = Math.round(cx + Math.cos(ang) * r);
        const hy = Math.round(cy + Math.sin(ang) * r);
        if (i === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedHexGridTex = tex;
  return tex;
}

/**
 * Crisp pixelated Doctor Strange Tao Mandala / Eldritch Rune Disc texture.
 */
export function getPixelMandalaTexture(): THREE.CanvasTexture {
  if (cachedMandalaPixelTex) return cachedMandalaPixelTex;
  const res = 64;
  const scale = 4;
  const size = res * scale;
  const { canvas, ctx } = makePixelCanvas(size, size);
  const c = (res - 1) * 0.5;
  const put = (x: number, y: number, rgba: string) => {
    ctx.fillStyle = rgba;
    ctx.fillRect(x * scale, y * scale, scale, scale);
  };

  for (let y = 0; y < res; y++) {
    for (let x = 0; x < res; x++) {
      const rx = x - c;
      const ry = y - c;
      const d = Math.hypot(rx, ry);
      const ang = Math.atan2(ry, rx);
      const boxA = Math.max(Math.abs(rx), Math.abs(ry));
      const boxB = (Math.abs(rx) + Math.abs(ry)) * 0.7071;

      const outerRing = Math.abs(d - 28.5) < 1.25;
      const secondRing = Math.abs(d - 24.5) < 1.0;
      const innerRing = Math.abs(d - 12.0) < 0.95;
      const coreRing = Math.abs(d - 5.2) < 0.85;
      const sqA = Math.abs(boxA - 18.2) < 0.95 && boxA <= 19.2;
      const sqB = Math.abs(boxB - 18.2) < 0.95 && boxB <= 19.2;
      const ticks = d > 24.8 && d < 28.2 && Math.abs(Math.sin(ang * 8)) > 0.92;
      const radialGlow = d < 29 ? Math.max(0, 1 - d / 29) * 0.25 : 0;

      if (outerRing || sqA || coreRing || ticks) {
        put(x, y, 'rgba(255, 240, 175, 0.98)');
      } else if (secondRing || sqB || innerRing) {
        put(x, y, 'rgba(255, 162, 42, 0.94)');
      } else if (radialGlow > 0.04) {
        put(x, y, `rgba(255, 128, 22, ${radialGlow.toFixed(2)})`);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedMandalaPixelTex = tex;
  return tex;
}

/**
 * Crisp pixel slash crescent alpha texture for RobloxSlashArc meshes.
 */
export function getPixelSlashTexture(): THREE.CanvasTexture {
  if (cachedSlashTex) return cachedSlashTex;
  const w = 128;
  const h = 32;
  const { canvas, ctx } = makePixelCanvas(w, h);

  for (let x = 0; x < w; x += 2) {
    const u = x / w; // 0..1 along arc
    const arcEnv = Math.sin(u * Math.PI);
    const tailFade = Math.pow(u, 0.65);
    const widthFrac = Math.max(0.08, arcEnv * 0.88);
    for (let y = 0; y < h; y += 2) {
      const v = y / (h - 1); // 0 inner .. 1 outer cutting edge
      const distFromOuter = 1 - v;
      if (distFromOuter < widthFrac) {
        const edgeCore = distFromOuter < 0.22 ? 1.0 : 0.68 * (1 - distFromOuter / widthFrac);
        const alpha = Math.min(1, edgeCore * tailFade * (0.45 + 0.55 * arcEnv));
        const q = Math.round(alpha * 5) / 5;
        if (q > 0) {
          ctx.fillStyle = `rgba(255, 255, 255, ${q})`;
          ctx.fillRect(x, y, 2, 2);
        }
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedSlashTex = tex;
  return tex;
}

/**
 * Crisp horizontal anamorphic lens flare + blazing star core texture for Roblox-style beams.
 */
export function getAnamorphicFlareTexture(): THREE.CanvasTexture {
  if (cachedAnamorphicFlareTex) return cachedAnamorphicFlareTex;
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const cx = w * 0.5;
  const cy = h * 0.5;

  const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, 60);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
  halo.addColorStop(0.24, 'rgba(255, 225, 235, 0.72)');
  halo.addColorStop(0.6, 'rgba(255, 130, 160, 0.24)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);

  const hGrad = ctx.createLinearGradient(0, cy, w, cy);
  hGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  hGrad.addColorStop(0.22, 'rgba(255, 210, 225, 0.36)');
  hGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.96)');
  hGrad.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
  hGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.96)');
  hGrad.addColorStop(0.78, 'rgba(255, 210, 225, 0.36)');
  hGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = hGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy, cx * 0.98, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = hGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy, cx * 0.92, 1.9, 0, 0, Math.PI * 2);
  ctx.fill();

  const vGrad = ctx.createLinearGradient(cx, 10, cx, h - 10);
  vGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  vGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.85)');
  vGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = vGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 3.2, cy * 0.65, 0, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedAnamorphicFlareTex = tex;
  return tex;
}

// ============================================================================
// 1. RobloxParticlePool (1 Draw Call InstancedMesh ParticleEmitter)
// ============================================================================

export interface EmitParticleParams {
  sprite?: PixelSpriteId;
  pos: THREE.Vector3;
  vel?: THREE.Vector3;
  accel?: THREE.Vector3;
  colorStart: THREE.ColorRepresentation;
  colorEnd?: THREE.ColorRepresentation;
  /** HDR emission multiplier (1.0 = standard, 1.5..3.5 triggers crisp Bloom glow) */
  glow?: number;
  sizeStart: number;
  sizeEnd?: number;
  opacityStart?: number;
  opacityEnd?: number;
  life: number;
  drag?: number;
  rot?: number;
  rotSpeed?: number;
  /** Stretch factor along velocity direction (like Roblox Squash / VelocityParallel) */
  velocityStretch?: number;
}

interface PooledParticle {
  active: boolean;
  age: number;
  life: number;
  spriteIdx: number;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  ax: number;
  ay: number;
  az: number;
  drag: number;
  r0: number;
  g0: number;
  b0: number;
  r1: number;
  g1: number;
  b1: number;
  glow: number;
  sizeStart: number;
  sizeEnd: number;
  opStart: number;
  opEnd: number;
  rot: number;
  rotSpeed: number;
  stretch: number;
}

const _tmpC0 = new THREE.Color();
const _tmpC1 = new THREE.Color();

export class RobloxParticlePool {
  public readonly mesh: THREE.InstancedMesh;
  private readonly particles: PooledParticle[] = [];
  private readonly maxCount: number;
  private cursor = 0;

  private readonly posAttr: THREE.InstancedBufferAttribute;
  private readonly sizeAttr: THREE.InstancedBufferAttribute;
  private readonly colorAttr: THREE.InstancedBufferAttribute;
  private readonly paramsAttr: THREE.InstancedBufferAttribute; // [alpha, rot, spriteIdx, stretch]
  private readonly velAttr: THREE.InstancedBufferAttribute;

  private readonly posData: Float32Array;
  private readonly sizeData: Float32Array;
  private readonly colorData: Float32Array;
  private readonly paramsData: Float32Array;
  private readonly velData: Float32Array;

  private readonly material: THREE.ShaderMaterial;
  private readonly quadGeo: THREE.PlaneGeometry;

  constructor(
    maxCount = 240,
    blending: THREE.Blending = THREE.AdditiveBlending,
    renderOrder = 5,
  ) {
    this.maxCount = maxCount;
    this.quadGeo = new THREE.PlaneGeometry(1, 1);

    this.posData = new Float32Array(maxCount * 3);
    this.sizeData = new Float32Array(maxCount);
    this.colorData = new Float32Array(maxCount * 3);
    this.paramsData = new Float32Array(maxCount * 4);
    this.velData = new Float32Array(maxCount * 3);

    this.posAttr = new THREE.InstancedBufferAttribute(this.posData, 3);
    this.posAttr.setUsage(THREE.DynamicDrawUsage);
    this.sizeAttr = new THREE.InstancedBufferAttribute(this.sizeData, 1);
    this.sizeAttr.setUsage(THREE.DynamicDrawUsage);
    this.colorAttr = new THREE.InstancedBufferAttribute(this.colorData, 3);
    this.colorAttr.setUsage(THREE.DynamicDrawUsage);
    this.paramsAttr = new THREE.InstancedBufferAttribute(this.paramsData, 4);
    this.paramsAttr.setUsage(THREE.DynamicDrawUsage);
    this.velAttr = new THREE.InstancedBufferAttribute(this.velData, 3);
    this.velAttr.setUsage(THREE.DynamicDrawUsage);

    this.quadGeo.setAttribute('aInstPos', this.posAttr);
    this.quadGeo.setAttribute('aInstSize', this.sizeAttr);
    this.quadGeo.setAttribute('aInstColor', this.colorAttr);
    this.quadGeo.setAttribute('aInstParams', this.paramsAttr);
    this.quadGeo.setAttribute('aInstVel', this.velAttr);

    const atlas = getPixelVfxAtlasTexture();

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        tAtlas: { value: atlas },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aInstPos;
        attribute float aInstSize;
        attribute vec3 aInstColor;
        attribute vec4 aInstParams;
        attribute vec3 aInstVel;

        varying vec2 vUv;
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          float alpha = aInstParams.x;
          float rot = aInstParams.y;
          float spriteIdx = aInstParams.z;
          float stretch = aInstParams.w;

          vColor = aInstColor;
          vAlpha = alpha;

          float col = mod(spriteIdx, 4.0);
          float row = floor(spriteIdx * 0.25);
          // UV Y flipped so row 0 is top of canvas
          vUv = vec2((col + uv.x) * 0.25, 1.0 - (row + 1.0 - uv.y) * 0.25);

          if (alpha <= 0.002 || aInstSize <= 0.001) {
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            return;
          }

          vec4 mvCenter = viewMatrix * vec4(aInstPos, 1.0);
          vec2 local = position.xy * aInstSize;

          if (stretch > 0.001 && dot(aInstVel, aInstVel) > 0.0001) {
            vec3 viewVel = (viewMatrix * vec4(aInstVel, 0.0)).xyz;
            float speed2d = length(viewVel.xy);
            if (speed2d > 0.001) {
              vec2 dir2d = viewVel.xy / speed2d;
              vec2 perp2d = vec2(-dir2d.y, dir2d.x);
              float lenScale = 1.0 + min(4.2, length(aInstVel) * stretch);
              local = perp2d * (position.x * aInstSize) + dir2d * (position.y * aInstSize * lenScale);
            } else {
              float c = cos(rot);
              float s = sin(rot);
              local = vec2(local.x * c - local.y * s, local.x * s + local.y * c);
            }
          } else {
            float c = cos(rot);
            float s = sin(rot);
            local = vec2(local.x * c - local.y * s, local.x * s + local.y * c);
          }

          mvCenter.xy += local;
          gl_Position = projectionMatrix * mvCenter;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tAtlas;
        varying vec2 vUv;
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          if (vAlpha <= 0.002) discard;
          vec4 texel = texture2D(tAtlas, vUv);
          float a = texel.a * vAlpha;
          if (a <= 0.004) discard;
          gl_FragColor = vec4(texel.rgb * vColor, a);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending,
      toneMapped: false,
    });

    this.mesh = new THREE.InstancedMesh(this.quadGeo, this.material, maxCount);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = renderOrder;

    const identity = new THREE.Matrix4();
    for (let i = 0; i < maxCount; i++) {
      this.mesh.setMatrixAt(i, identity);
      this.particles.push({
        active: false,
        age: 0,
        life: 0.5,
        spriteIdx: 0,
        px: 0,
        py: 0,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        ax: 0,
        ay: 0,
        az: 0,
        drag: 0,
        r0: 1,
        g0: 1,
        b0: 1,
        r1: 1,
        g1: 1,
        b1: 1,
        glow: 1.5,
        sizeStart: 0.2,
        sizeEnd: 0.4,
        opStart: 0.9,
        opEnd: 0,
        rot: 0,
        rotSpeed: 0,
        stretch: 0,
      });
    }
    this.mesh.count = 0;
  }

  public emit(params: EmitParticleParams): void {
    let chosen: PooledParticle | null = null;
    for (let step = 0; step < this.maxCount; step++) {
      const idx = (this.cursor + step) % this.maxCount;
      if (!this.particles[idx].active) {
        chosen = this.particles[idx];
        this.cursor = (idx + 1) % this.maxCount;
        break;
      }
    }
    if (!chosen) {
      chosen = this.particles[this.cursor];
      this.cursor = (this.cursor + 1) % this.maxCount;
    }

    _tmpC0.set(params.colorStart);
    if (params.colorEnd !== undefined) _tmpC1.set(params.colorEnd);
    else _tmpC1.copy(_tmpC0);

    chosen.active = true;
    chosen.age = 0;
    chosen.life = Math.max(0.04, params.life);
    chosen.spriteIdx = PIXEL_SPRITE_INDEX[params.sprite ?? 'orb'];
    chosen.px = params.pos.x;
    chosen.py = params.pos.y;
    chosen.pz = params.pos.z;
    chosen.vx = params.vel?.x ?? 0;
    chosen.vy = params.vel?.y ?? 0;
    chosen.vz = params.vel?.z ?? 0;
    chosen.ax = params.accel?.x ?? 0;
    chosen.ay = params.accel?.y ?? 0;
    chosen.az = params.accel?.z ?? 0;
    chosen.drag = params.drag ?? 2.2;
    chosen.r0 = _tmpC0.r;
    chosen.g0 = _tmpC0.g;
    chosen.b0 = _tmpC0.b;
    chosen.r1 = _tmpC1.r;
    chosen.g1 = _tmpC1.g;
    chosen.b1 = _tmpC1.b;
    chosen.glow = params.glow ?? 1.45;
    chosen.sizeStart = params.sizeStart;
    chosen.sizeEnd = params.sizeEnd ?? params.sizeStart * 0.15;
    chosen.opStart = params.opacityStart ?? 0.95;
    chosen.opEnd = params.opacityEnd ?? 0;
    chosen.rot = params.rot ?? Math.random() * Math.PI * 2;
    chosen.rotSpeed = params.rotSpeed ?? 0;
    chosen.stretch = params.velocityStretch ?? 0;
  }

  public update(dt: number): void {
    const safeDt = Math.min(dt, 0.05);
    let activeCount = 0;

    for (let i = 0; i < this.maxCount; i++) {
      const p = this.particles[i];
      if (!p.active) continue;

      p.age += safeDt;
      if (p.age >= p.life) {
        p.active = false;
        continue;
      }

      p.vx += p.ax * safeDt;
      p.vy += p.ay * safeDt;
      p.vz += p.az * safeDt;

      if (p.drag > 0) {
        const damp = Math.exp(-p.drag * safeDt);
        p.vx *= damp;
        p.vy *= damp;
        p.vz *= damp;
      }

      p.px += p.vx * safeDt;
      p.py += p.vy * safeDt;
      p.pz += p.vz * safeDt;
      p.rot += p.rotSpeed * safeDt;

      const t = p.age / p.life;
      const easeOut = 1 - (1 - t) * (1 - t);
      const size = p.sizeStart + (p.sizeEnd - p.sizeStart) * easeOut;
      const fadeIn = Math.min(1, t * 7.5);
      const alpha = (p.opStart + (p.opEnd - p.opStart) * Math.pow(t, 1.35)) * fadeIn;

      const idx3 = activeCount * 3;
      const idx4 = activeCount * 4;
      this.posData[idx3] = p.px;
      this.posData[idx3 + 1] = p.py;
      this.posData[idx3 + 2] = p.pz;

      this.sizeData[activeCount] = Math.max(0.001, size);

      const g = p.glow;
      this.colorData[idx3] = (p.r0 + (p.r1 - p.r0) * t) * g;
      this.colorData[idx3 + 1] = (p.g0 + (p.g1 - p.g0) * t) * g;
      this.colorData[idx3 + 2] = (p.b0 + (p.b1 - p.b0) * t) * g;

      this.paramsData[idx4] = Math.max(0, alpha);
      this.paramsData[idx4 + 1] = p.rot;
      this.paramsData[idx4 + 2] = p.spriteIdx;
      this.paramsData[idx4 + 3] = p.stretch;

      this.velData[idx3] = p.vx;
      this.velData[idx3 + 1] = p.vy;
      this.velData[idx3 + 2] = p.vz;

      activeCount++;
    }

    this.mesh.count = activeCount;
    this.mesh.visible = activeCount > 0;
    if (activeCount > 0) {
      this.posAttr.needsUpdate = true;
      this.sizeAttr.needsUpdate = true;
      this.colorAttr.needsUpdate = true;
      this.paramsAttr.needsUpdate = true;
      this.velAttr.needsUpdate = true;
    }
  }

  public clear(): void {
    for (let i = 0; i < this.maxCount; i++) {
      this.particles[i].active = false;
    }
    this.mesh.count = 0;
    this.mesh.visible = false;
  }

  public dispose(): void {
    this.clear();
    this.quadGeo.dispose();
    this.material.dispose();
  }
}

// ============================================================================
// 1b. Smooth Roblox ParticleEmitter Atlas & RobloxWispyParticlePool
// ============================================================================

export type WispySpriteId = 'wisp' | 'curl' | 'streak' | 'ember';

export const WISPY_SPRITE_INDEX: Record<WispySpriteId, number> = {
  wisp: 0,
  curl: 1,
  streak: 2,
  ember: 3,
};

function hash2D(ix: number, iy: number): number {
  const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise2D(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy);
  const b = hash2D(ix + 1, iy);
  const c = hash2D(ix, iy + 1);
  const d = hash2D(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm2D(x: number, y: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise2D(x * freq, y * freq);
    freq *= 2.04;
    amp *= 0.5;
  }
  return sum;
}

/**
 * Generates a 512x512 smooth 2x2 procedural FBM sprite atlas (256x256 per cell)
 * modeled after Roblox Studio flipbook/ParticleEmitter fire, curl smoke, spark streaks & embers.
 */
export function getWispyExplosionAtlasTexture(): THREE.CanvasTexture {
  if (cachedWispyExplosionAtlasTex) return cachedWispyExplosionAtlasTex;

  const cell = 256;
  const size = cell * 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  const writePixel = (gx: number, gy: number, lum: number, alpha: number) => {
    const idx = (gy * size + gx) * 4;
    const c = Math.max(0, Math.min(255, Math.round(lum * 255)));
    const a = Math.max(0, Math.min(255, Math.round(alpha * 255)));
    data[idx] = c;
    data[idx + 1] = c;
    data[idx + 2] = c;
    data[idx + 3] = a;
  };

  for (let py = 0; py < cell; py++) {
    for (let px = 0; px < cell; px++) {
      // Normalized -1..1 per cell with generous padding so bilinear filtering never clips
      const nx = (px / (cell - 1)) * 2 - 1;
      const ny = (py / (cell - 1)) * 2 - 1;
      const r = Math.hypot(nx, ny);
      const ang = Math.atan2(ny, nx);

      // Cell 0 (top-left): Organic multi-filament wispy fire/energy puff
      {
        const warpX = fbm2D(nx * 2.6 + 3.1, ny * 2.6 + 7.4, 3);
        const warpY = fbm2D(nx * 2.6 + 11.2, ny * 2.6 + 1.9, 3);
        const streaks = fbm2D(
          (nx + (warpX - 0.5) * 0.65) * 3.8 + 1.3,
          (ny + (warpY - 0.5) * 0.65) * 3.8 + 4.7,
          4,
        );
        const radialRays =
          0.5 + 0.5 * Math.sin(ang * 5.0 + warpX * 4.5) * Math.cos(ang * 3.0 - warpY * 3.8);
        const rimMask = Math.max(0, 1 - Math.pow(r / 0.92, 1.85));
        const wisps = Math.max(0, Math.min(1, streaks * 1.25 + radialRays * 0.24 - r * 0.62));
        const alpha0 = Math.pow(rimMask, 1.2) * Math.pow(wisps, 1.15);
        const lum0 = Math.min(1, 0.45 + alpha0 * 0.75 + Math.max(0, 1 - r * 1.55) * 0.4);
        writePixel(px, py, lum0, Math.min(1, alpha0 * 1.35));
      }

      // Cell 1 (top-right): Curling asymmetric smoke / flame tongue tail
      {
        const swirlA = ang + r * 2.35;
        const cx = Math.cos(swirlA) * r;
        const cy = Math.sin(swirlA) * r;
        const f1 = fbm2D(cx * 3.2 + 8.4, cy * 3.2 + 2.7, 4);
        const f2 = fbm2D(nx * 4.6 + 14.1, ny * 4.6 + 9.3, 3);
        const lobeDist = Math.hypot(nx * 0.95 - Math.sin(ny * 1.8) * 0.16, ny * 0.88 + 0.06);
        const falloff = Math.max(0, 1 - Math.pow(lobeDist / 0.88, 2.0));
        const body = Math.max(0, Math.min(1, f1 * 0.92 + f2 * 0.48 - lobeDist * 0.46));
        const alpha1 = falloff * Math.pow(body, 1.22);
        const lum1 = Math.min(1, 0.4 + alpha1 * 0.72 + Math.max(0, 1 - lobeDist * 1.65) * 0.35);
        writePixel(px + cell, py, lum1, Math.min(1, alpha1 * 1.4));
      }

      // Cell 2 (bottom-left): Needle-sharp spark streak / plasma sliver
      {
        const ax = Math.abs(nx);
        const ay = Math.abs(ny);
        const tipTaper = Math.max(0, 1 - ay);
        const widthProfile = 0.055 + 0.14 * Math.pow(tipTaper, 0.75);
        const core = Math.exp(-Math.pow(ax / widthProfile, 2.0)) * Math.pow(tipTaper, 1.1);
        const halo = Math.exp(-Math.pow(ax / (widthProfile * 2.4), 2.0)) * Math.pow(tipTaper, 1.6) * 0.48;
        const alpha2 = Math.min(1, core + halo);
        const lum2 = Math.min(1, 0.55 + core * 0.7);
        writePixel(px, py + cell, lum2, alpha2);
      }

      // Cell 3 (bottom-right): Radiant micro-ember / crisp spark mote with soft star bloom
      {
        const core = Math.exp(-r * r * 14.0);
        const soft = Math.exp(-r * r * 4.2) * 0.52;
        const flare =
          Math.exp(-Math.abs(nx) * 8.5) * Math.exp(-Math.abs(ny) * 2.6) * 0.32 +
          Math.exp(-Math.abs(ny) * 8.5) * Math.exp(-Math.abs(nx) * 2.6) * 0.32;
        const rim = Math.max(0, 1 - Math.pow(r / 0.9, 3.0));
        const alpha3 = Math.min(1, (core + soft + flare) * rim);
        const lum3 = Math.min(1, 0.65 + core * 0.45);
        writePixel(px + cell, py + cell, lum3, alpha3);
      }
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  cachedWispyExplosionAtlasTex = tex;
  return tex;
}

/**
 * Smooth radial ground shockwave / energy ripple decal texture with organic wispy outer streaks.
 */
export function getExplosionGroundRippleTexture(): THREE.CanvasTexture {
  if (cachedExplosionGroundRippleTex) return cachedExplosionGroundRippleTex;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const nx = (px / (size - 1)) * 2 - 1;
      const ny = (py / (size - 1)) * 2 - 1;
      const r = Math.hypot(nx, ny);
      const ang = Math.atan2(ny, nx);

      const nRay = fbm2D(Math.cos(ang) * 3.4 + r * 1.5 + 4.1, Math.sin(ang) * 3.4 + r * 1.5 + 2.3, 3);
      const nFine = fbm2D(nx * 5.2 + 9.2, ny * 5.2 + 6.4, 3);

      const ringBand = Math.exp(-Math.pow((r - (0.64 + (nRay - 0.5) * 0.14)) / 0.14, 2.0));
      const innerWash = Math.max(0, 1 - r / 0.72) * 0.32 * (0.6 + nFine * 0.65);
      const edgeFade = Math.max(0, 1 - Math.pow(r / 0.96, 4.0));
      const rays = 0.7 + 0.65 * nRay;

      const alpha = Math.min(1, (ringBand * rays + innerWash) * edgeFade);
      const lum = Math.min(1, 0.58 + ringBand * 0.55);
      const idx = (py * size + px) * 4;
      const c = Math.round(lum * 255);
      const a = Math.round(alpha * 255);
      data[idx] = c;
      data[idx + 1] = c;
      data[idx + 2] = c;
      data[idx + 3] = a;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  cachedExplosionGroundRippleTex = tex;
  return tex;
}

export interface EmitWispyParticleParams {
  sprite?: WispySpriteId;
  pos: THREE.Vector3;
  vel?: THREE.Vector3;
  accel?: THREE.Vector3;
  colorStart: THREE.ColorRepresentation;
  colorMid?: THREE.ColorRepresentation;
  colorEnd?: THREE.ColorRepresentation;
  glow?: number;
  sizeStart: number;
  sizePeak?: number;
  sizeEnd?: number;
  opacityStart?: number;
  opacityEnd?: number;
  life: number;
  drag?: number;
  rot?: number;
  rotSpeed?: number;
  velocityStretch?: number;
  /** Extra upward acceleration that blooms as horizontal blast slows down (ground-to-pillar curl) */
  upwardCurl?: number;
  /** Optional world attractor for collapsing implosions */
  target?: THREE.Vector3;
  inwardPull?: number;
  swirlSpeed?: number;
  twinkle?: number;
}

interface PooledWispyParticle {
  active: boolean;
  age: number;
  life: number;
  spriteIdx: number;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  ax: number;
  ay: number;
  az: number;
  drag: number;
  upwardCurl: number;
  hasTarget: boolean;
  tx: number;
  ty: number;
  tz: number;
  inwardPull: number;
  swirlSpeed: number;
  r0: number;
  g0: number;
  b0: number;
  rm: number;
  gm: number;
  bm: number;
  r1: number;
  g1: number;
  b1: number;
  hasMid: boolean;
  glow: number;
  sizeStart: number;
  sizePeak: number;
  sizeEnd: number;
  hasPeak: boolean;
  opStart: number;
  opEnd: number;
  rot: number;
  rotSpeed: number;
  stretch: number;
  twinkle: number;
  twinklePhase: number;
}

const _tmpWCm = new THREE.Color();

export class RobloxWispyParticlePool {
  public readonly mesh: THREE.InstancedMesh;
  private readonly particles: PooledWispyParticle[] = [];
  private readonly maxCount: number;
  private cursor = 0;

  private readonly posAttr: THREE.InstancedBufferAttribute;
  private readonly sizeAttr: THREE.InstancedBufferAttribute;
  private readonly colorAttr: THREE.InstancedBufferAttribute;
  private readonly paramsAttr: THREE.InstancedBufferAttribute;
  private readonly velAttr: THREE.InstancedBufferAttribute;

  private readonly posData: Float32Array;
  private readonly sizeData: Float32Array;
  private readonly colorData: Float32Array;
  private readonly paramsData: Float32Array;
  private readonly velData: Float32Array;

  private readonly material: THREE.ShaderMaterial;
  private readonly quadGeo: THREE.PlaneGeometry;

  constructor(
    maxCount = 320,
    blending: THREE.Blending = THREE.AdditiveBlending,
    renderOrder = 6,
  ) {
    this.maxCount = maxCount;
    this.quadGeo = new THREE.PlaneGeometry(1, 1);

    this.posData = new Float32Array(maxCount * 3);
    this.sizeData = new Float32Array(maxCount);
    this.colorData = new Float32Array(maxCount * 3);
    this.paramsData = new Float32Array(maxCount * 4);
    this.velData = new Float32Array(maxCount * 3);

    this.posAttr = new THREE.InstancedBufferAttribute(this.posData, 3);
    this.posAttr.setUsage(THREE.DynamicDrawUsage);
    this.sizeAttr = new THREE.InstancedBufferAttribute(this.sizeData, 1);
    this.sizeAttr.setUsage(THREE.DynamicDrawUsage);
    this.colorAttr = new THREE.InstancedBufferAttribute(this.colorData, 3);
    this.colorAttr.setUsage(THREE.DynamicDrawUsage);
    this.paramsAttr = new THREE.InstancedBufferAttribute(this.paramsData, 4);
    this.paramsAttr.setUsage(THREE.DynamicDrawUsage);
    this.velAttr = new THREE.InstancedBufferAttribute(this.velData, 3);
    this.velAttr.setUsage(THREE.DynamicDrawUsage);

    this.quadGeo.setAttribute('aInstPos', this.posAttr);
    this.quadGeo.setAttribute('aInstSize', this.sizeAttr);
    this.quadGeo.setAttribute('aInstColor', this.colorAttr);
    this.quadGeo.setAttribute('aInstParams', this.paramsAttr);
    this.quadGeo.setAttribute('aInstVel', this.velAttr);

    const atlas = getWispyExplosionAtlasTexture();

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        tAtlas: { value: atlas },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aInstPos;
        attribute float aInstSize;
        attribute vec3 aInstColor;
        attribute vec4 aInstParams;
        attribute vec3 aInstVel;

        varying vec2 vUv;
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          float alpha = aInstParams.x;
          float rot = aInstParams.y;
          float spriteIdx = aInstParams.z;
          float stretch = aInstParams.w;

          vColor = aInstColor;
          vAlpha = alpha;

          float col = mod(spriteIdx, 2.0);
          float row = floor(spriteIdx * 0.5);
          // UV Y flipped so row 0 is top of canvas, padded by 0.01 to avoid neighbor cell bleed
          vec2 cellUv = mix(vec2(0.015), vec2(0.985), uv);
          vUv = vec2((col + cellUv.x) * 0.5, 1.0 - (row + 1.0 - cellUv.y) * 0.5);

          if (alpha <= 0.002 || aInstSize <= 0.001) {
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            return;
          }

          vec4 mvCenter = viewMatrix * vec4(aInstPos, 1.0);
          vec2 local = position.xy * aInstSize;

          if (stretch > 0.001 && dot(aInstVel, aInstVel) > 0.0001) {
            vec3 viewVel = (viewMatrix * vec4(aInstVel, 0.0)).xyz;
            float speed2d = length(viewVel.xy);
            if (speed2d > 0.001) {
              vec2 dir2d = viewVel.xy / speed2d;
              vec2 perp2d = vec2(-dir2d.y, dir2d.x);
              float lenScale = 1.0 + min(5.0, length(aInstVel) * stretch);
              local = perp2d * (position.x * aInstSize) + dir2d * (position.y * aInstSize * lenScale);
            } else {
              float c = cos(rot);
              float s = sin(rot);
              local = vec2(local.x * c - local.y * s, local.x * s + local.y * c);
            }
          } else {
            float c = cos(rot);
            float s = sin(rot);
            local = vec2(local.x * c - local.y * s, local.x * s + local.y * c);
          }

          mvCenter.xy += local;
          gl_Position = projectionMatrix * mvCenter;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tAtlas;
        varying vec2 vUv;
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          if (vAlpha <= 0.002) discard;
          vec4 texel = texture2D(tAtlas, vUv);
          float a = texel.a * vAlpha;
          if (a <= 0.003) discard;
          gl_FragColor = vec4(texel.rgb * vColor, a);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending,
      toneMapped: false,
    });

    this.mesh = new THREE.InstancedMesh(this.quadGeo, this.material, maxCount);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = renderOrder;

    const identity = new THREE.Matrix4();
    for (let i = 0; i < maxCount; i++) {
      this.mesh.setMatrixAt(i, identity);
      this.particles.push({
        active: false,
        age: 0,
        life: 0.5,
        spriteIdx: 0,
        px: 0,
        py: 0,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        ax: 0,
        ay: 0,
        az: 0,
        drag: 0,
        upwardCurl: 0,
        hasTarget: false,
        tx: 0,
        ty: 0,
        tz: 0,
        inwardPull: 0,
        swirlSpeed: 0,
        r0: 1,
        g0: 1,
        b0: 1,
        rm: 1,
        gm: 1,
        bm: 1,
        r1: 1,
        g1: 1,
        b1: 1,
        hasMid: false,
        glow: 1.5,
        sizeStart: 0.4,
        sizePeak: 0.8,
        sizeEnd: 0.2,
        hasPeak: false,
        opStart: 0.9,
        opEnd: 0,
        rot: 0,
        rotSpeed: 0,
        stretch: 0,
        twinkle: 0,
        twinklePhase: 0,
      });
    }
    this.mesh.count = 0;
  }

  public emit(params: EmitWispyParticleParams): void {
    let chosen: PooledWispyParticle | null = null;
    for (let step = 0; step < this.maxCount; step++) {
      const idx = (this.cursor + step) % this.maxCount;
      if (!this.particles[idx].active) {
        chosen = this.particles[idx];
        this.cursor = (idx + 1) % this.maxCount;
        break;
      }
    }
    if (!chosen) {
      chosen = this.particles[this.cursor];
      this.cursor = (this.cursor + 1) % this.maxCount;
    }

    _tmpC0.set(params.colorStart);
    if (params.colorMid !== undefined) {
      _tmpWCm.set(params.colorMid);
      chosen.hasMid = true;
    } else {
      _tmpWCm.copy(_tmpC0);
      chosen.hasMid = false;
    }
    if (params.colorEnd !== undefined) _tmpC1.set(params.colorEnd);
    else _tmpC1.copy(_tmpWCm);

    chosen.active = true;
    chosen.age = 0;
    chosen.life = Math.max(0.05, params.life);
    chosen.spriteIdx = WISPY_SPRITE_INDEX[params.sprite ?? 'wisp'];
    chosen.px = params.pos.x;
    chosen.py = params.pos.y;
    chosen.pz = params.pos.z;
    chosen.vx = params.vel?.x ?? 0;
    chosen.vy = params.vel?.y ?? 0;
    chosen.vz = params.vel?.z ?? 0;
    chosen.ax = params.accel?.x ?? 0;
    chosen.ay = params.accel?.y ?? 0;
    chosen.az = params.accel?.z ?? 0;
    chosen.drag = params.drag ?? 2.6;
    chosen.upwardCurl = params.upwardCurl ?? 0;

    if (params.target) {
      chosen.hasTarget = true;
      chosen.tx = params.target.x;
      chosen.ty = params.target.y;
      chosen.tz = params.target.z;
      chosen.inwardPull = params.inwardPull ?? 14;
      chosen.swirlSpeed = params.swirlSpeed ?? 0;
    } else {
      chosen.hasTarget = false;
      chosen.inwardPull = 0;
      chosen.swirlSpeed = 0;
    }

    chosen.r0 = _tmpC0.r;
    chosen.g0 = _tmpC0.g;
    chosen.b0 = _tmpC0.b;
    chosen.rm = _tmpWCm.r;
    chosen.gm = _tmpWCm.g;
    chosen.bm = _tmpWCm.b;
    chosen.r1 = _tmpC1.r;
    chosen.g1 = _tmpC1.g;
    chosen.b1 = _tmpC1.b;
    chosen.glow = params.glow ?? 1.5;
    chosen.sizeStart = params.sizeStart;
    chosen.sizeEnd = params.sizeEnd ?? params.sizeStart * 0.2;
    if (params.sizePeak !== undefined) {
      chosen.hasPeak = true;
      chosen.sizePeak = params.sizePeak;
    } else {
      chosen.hasPeak = false;
      chosen.sizePeak = params.sizeStart;
    }
    chosen.opStart = params.opacityStart ?? 0.92;
    chosen.opEnd = params.opacityEnd ?? 0;
    chosen.rot = params.rot ?? Math.random() * Math.PI * 2;
    chosen.rotSpeed = params.rotSpeed ?? 0;
    chosen.stretch = params.velocityStretch ?? 0;
    chosen.twinkle = params.twinkle ?? 0;
    chosen.twinklePhase = Math.random() * Math.PI * 2;
  }

  public update(dt: number): void {
    const safeDt = Math.min(dt, 0.05);
    let activeCount = 0;

    for (let i = 0; i < this.maxCount; i++) {
      const p = this.particles[i];
      if (!p.active) continue;

      p.age += safeDt;
      if (p.age >= p.life) {
        p.active = false;
        continue;
      }

      const t = p.age / p.life;

      if (p.hasTarget) {
        const dx = p.tx - p.px;
        const dy = p.ty - p.py;
        const dz = p.tz - p.pz;
        const dist = Math.hypot(dx, dy, dz);
        if (dist > 0.08) {
          const invD = 1 / dist;
          const pullBoost = p.inwardPull * (0.7 + t * 1.45);
          p.vx += dx * invD * pullBoost * safeDt;
          p.vy += dy * invD * pullBoost * safeDt;
          p.vz += dz * invD * pullBoost * safeDt;
          if (Math.abs(p.swirlSpeed) > 0.001) {
            const horiz = Math.hypot(dx, dz);
            if (horiz > 0.06) {
              const tx = -dz / horiz;
              const tz = dx / horiz;
              p.vx += tx * p.swirlSpeed * (1 - t * 0.65) * safeDt;
              p.vz += tz * p.swirlSpeed * (1 - t * 0.65) * safeDt;
            }
          }
        } else {
          p.px = p.tx;
          p.py = p.ty;
          p.pz = p.tz;
          p.vx *= 0.65;
          p.vy *= 0.65;
          p.vz *= 0.65;
        }
      }

      p.vx += p.ax * safeDt;
      p.vy += (p.ay + p.upwardCurl * Math.min(1, t * 2.2)) * safeDt;
      p.vz += p.az * safeDt;

      if (p.drag > 0) {
        const damp = Math.exp(-p.drag * safeDt);
        p.vx *= damp;
        p.vy *= damp;
        p.vz *= damp;
      }

      p.px += p.vx * safeDt;
      p.py += p.vy * safeDt;
      p.pz += p.vz * safeDt;
      p.rot += p.rotSpeed * safeDt;

      let size: number;
      if (p.hasPeak) {
        if (t < 0.28) {
          const k = t / 0.28;
          const ease = 1 - (1 - k) * (1 - k);
          size = p.sizeStart + (p.sizePeak - p.sizeStart) * ease;
        } else {
          const k = (t - 0.28) / 0.72;
          size = p.sizePeak + (p.sizeEnd - p.sizePeak) * k;
        }
      } else {
        const easeOut = 1 - (1 - t) * (1 - t);
        size = p.sizeStart + (p.sizeEnd - p.sizeStart) * easeOut;
      }

      const fadeIn = Math.min(1, t * 9.0);
      const fadeOutCurve = Math.pow(1 - t, 1.38);
      let alpha = (p.opEnd + (p.opStart - p.opEnd) * fadeOutCurve) * fadeIn;
      if (p.twinkle > 0.001) {
        const tw = 0.5 + 0.5 * Math.sin(p.age * 28.0 + p.twinklePhase);
        alpha *= 1 - p.twinkle * 0.65 * tw;
      }
      if (p.hasTarget) {
        const dx = p.tx - p.px;
        const dy = p.ty - p.py;
        const dz = p.tz - p.pz;
        if (dx * dx + dy * dy + dz * dz < 0.05) {
          alpha *= 0.28;
        }
      }

      const idx3 = activeCount * 3;
      const idx4 = activeCount * 4;
      this.posData[idx3] = p.px;
      this.posData[idx3 + 1] = p.py;
      this.posData[idx3 + 2] = p.pz;

      this.sizeData[activeCount] = Math.max(0.001, size);

      let cr: number;
      let cg: number;
      let cb: number;
      if (p.hasMid) {
        if (t < 0.4) {
          const k = t / 0.4;
          cr = p.r0 + (p.rm - p.r0) * k;
          cg = p.g0 + (p.gm - p.g0) * k;
          cb = p.b0 + (p.bm - p.b0) * k;
        } else {
          const k = (t - 0.4) / 0.6;
          cr = p.rm + (p.r1 - p.rm) * k;
          cg = p.gm + (p.g1 - p.gm) * k;
          cb = p.bm + (p.b1 - p.bm) * k;
        }
      } else {
        cr = p.r0 + (p.r1 - p.r0) * t;
        cg = p.g0 + (p.g1 - p.g0) * t;
        cb = p.b0 + (p.b1 - p.b0) * t;
      }
      const g = p.glow;
      this.colorData[idx3] = cr * g;
      this.colorData[idx3 + 1] = cg * g;
      this.colorData[idx3 + 2] = cb * g;

      this.paramsData[idx4] = Math.max(0, alpha);
      this.paramsData[idx4 + 1] = p.rot;
      this.paramsData[idx4 + 2] = p.spriteIdx;
      this.paramsData[idx4 + 3] = p.stretch;

      this.velData[idx3] = p.vx;
      this.velData[idx3 + 1] = p.vy;
      this.velData[idx3 + 2] = p.vz;

      activeCount++;
    }

    this.mesh.count = activeCount;
    this.mesh.visible = activeCount > 0;
    if (activeCount > 0) {
      this.posAttr.needsUpdate = true;
      this.sizeAttr.needsUpdate = true;
      this.colorAttr.needsUpdate = true;
      this.paramsAttr.needsUpdate = true;
      this.velAttr.needsUpdate = true;
    }
  }

  public clear(): void {
    for (let i = 0; i < this.maxCount; i++) {
      this.particles[i].active = false;
    }
    this.mesh.count = 0;
    this.mesh.visible = false;
  }

  public dispose(): void {
    this.clear();
    this.quadGeo.dispose();
    this.material.dispose();
  }
}

// ============================================================================
// 2. RobloxBeam (Curved Double-Ribbon Beam with UV Scrolling + HDR Glow)
// ============================================================================

export interface RobloxBeamOptions {
  texture?: 'energy' | 'lightning' | 'chaos';
  color0?: THREE.ColorRepresentation;
  color1?: THREE.ColorRepresentation;
  width0?: number;
  width1?: number;
  glow?: number;
  opacity?: number;
  segments?: number;
  textureSpeed?: number;
  textureRepeat?: number;
  crossed?: boolean;
  blending?: THREE.Blending;
}

export class RobloxBeam {
  public readonly mesh: THREE.Mesh;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly posAttr: THREE.BufferAttribute;
  private readonly positions: Float32Array;
  private readonly segments: number;
  private readonly crossed: boolean;

  private readonly _p0 = new THREE.Vector3();
  private readonly _p1 = new THREE.Vector3();
  private readonly _p2 = new THREE.Vector3();
  private readonly _p3 = new THREE.Vector3();
  private readonly _cur = new THREE.Vector3();
  private readonly _next = new THREE.Vector3();
  private readonly _tan = new THREE.Vector3();
  private readonly _side = new THREE.Vector3();
  private readonly _up = new THREE.Vector3();
  private readonly _worldUp = new THREE.Vector3(0, 1, 0);
  private readonly _altUp = new THREE.Vector3(1, 0, 0);

  public width0: number;
  public width1: number;
  public textureSpeed: number;
  private scrollOffset = Math.random();

  constructor(options: RobloxBeamOptions = {}) {
    this.segments = Math.max(4, options.segments ?? 14);
    this.crossed = options.crossed ?? true;
    this.width0 = options.width0 ?? 0.24;
    this.width1 = options.width1 ?? 0.24;
    this.textureSpeed = options.textureSpeed ?? 3.6;

    const ribbons = this.crossed ? 2 : 1;
    const vertsPerRibbon = (this.segments + 1) * 2;
    const totalVerts = ribbons * vertsPerRibbon;

    this.positions = new Float32Array(totalVerts * 3);
    const uvs = new Float32Array(totalVerts * 2);
    const indices: number[] = [];

    for (let r = 0; r < ribbons; r++) {
      const vOffset = r * vertsPerRibbon;
      for (let i = 0; i <= this.segments; i++) {
        const u = i / this.segments;
        const vIdx = (vOffset + i * 2) * 2;
        uvs[vIdx] = u;
        uvs[vIdx + 1] = 0;
        uvs[vIdx + 2] = u;
        uvs[vIdx + 3] = 1;
      }
      for (let i = 0; i < this.segments; i++) {
        const a = vOffset + i * 2;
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
    this.geometry.setIndex(indices);

    const tex =
      options.texture === 'lightning'
        ? getPixelLightningStripTexture()
        : options.texture === 'chaos'
          ? getPixelChaosBeamTexture()
          : getPixelBeamScrollTexture();

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        tMap: { value: tex },
        uColor0: { value: new THREE.Color(options.color0 ?? '#FFFFFF') },
        uColor1: { value: new THREE.Color(options.color1 ?? options.color0 ?? '#FFFFFF') },
        uGlow: { value: options.glow ?? 1.85 },
        uOpacity: { value: options.opacity ?? 0.95 },
        uScroll: { value: 0 },
        uRepeat: { value: options.textureRepeat ?? 2.2 },
        uSplitProgress: { value: -1.0 },
        uTurbulence: { value: 0.0 },
        uDarkMix: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tMap;
        uniform vec3 uColor0;
        uniform vec3 uColor1;
        uniform float uGlow;
        uniform float uOpacity;
        uniform float uScroll;
        uniform float uRepeat;
        uniform float uSplitProgress;
        uniform float uTurbulence;
        uniform float uDarkMix;
        varying vec2 vUv;

        void main() {
          vec2 texUv = vec2(vUv.x * uRepeat - uScroll, vUv.y);
          vec4 sampleTex = texture2D(tMap, texUv);
          float endFade = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.9, vUv.x);
          float alpha = sampleTex.a * uOpacity * (0.35 + 0.65 * endFade);
          if (alpha <= 0.004) discard;
          vec3 baseCol;
          if (uSplitProgress >= 0.0) {
            float wave = (sin(vUv.y * 10.0 + uScroll * 7.5) * 0.08 + (sampleTex.r - 0.5) * 0.22) * uTurbulence;
            float splitPos = mix(0.32, 1.16, clamp(uSplitProgress, 0.0, 1.0)) + wave;
            float blendT = smoothstep(splitPos - 0.24, splitPos + 0.24, vUv.x);
            baseCol = mix(uColor0, uColor1, blendT);
            if (uDarkMix > 0.001) {
              float edgeDist = abs(vUv.y - 0.5) * 2.0;
              float bandGap = (1.0 - sampleTex.r) * (0.45 + 0.55 * edgeDist);
              baseCol = mix(baseCol, baseCol * 0.08, clamp(bandGap * uDarkMix, 0.0, 0.92));
            }
          } else {
            baseCol = mix(uColor0, uColor1, vUv.x);
          }
          float whiteMix = uSplitProgress >= 0.0
            ? sampleTex.r * 0.14 * (1.0 - uDarkMix * 0.6)
            : sampleTex.r * 0.42 * (1.0 - uDarkMix * 0.45);
          vec3 finalCol = mix(baseCol, vec3(1.0), whiteMix) * uGlow;
          gl_FragColor = vec4(finalCol, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: options.blending ?? THREE.AdditiveBlending,
      toneMapped: false,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }

  public setColors(
    color0: THREE.ColorRepresentation,
    color1?: THREE.ColorRepresentation,
    glow?: number,
  ): void {
    (this.material.uniforms.uColor0.value as THREE.Color).set(color0);
    (this.material.uniforms.uColor1.value as THREE.Color).set(color1 ?? color0);
    if (glow !== undefined) {
      this.material.uniforms.uGlow.value = glow;
    }
  }

  public setSplitProgress(progress: number): void {
    this.material.uniforms.uSplitProgress.value = progress;
  }

  public setSplitOptions(progress: number, turbulence = 0.0, darkMix = 0.0): void {
    this.material.uniforms.uSplitProgress.value = progress;
    this.material.uniforms.uTurbulence.value = turbulence;
    this.material.uniforms.uDarkMix.value = darkMix;
  }

  public setOpacity(opacity: number): void {
    this.material.uniforms.uOpacity.value = opacity;
  }

  private evalBezier(t: number, out: THREE.Vector3): THREE.Vector3 {
    const u = 1 - t;
    const uu = u * u;
    const tt = t * t;
    const w0 = uu * u;
    const w1 = 3 * uu * t;
    const w2 = 3 * u * tt;
    const w3 = tt * t;
    return out.set(
      this._p0.x * w0 + this._p1.x * w1 + this._p2.x * w2 + this._p3.x * w3,
      this._p0.y * w0 + this._p1.y * w1 + this._p2.y * w2 + this._p3.y * w3,
      this._p0.z * w0 + this._p1.z * w1 + this._p2.z * w2 + this._p3.z * w3,
    );
  }

  /**
   * Updates curved ribbon geometry from start -> end with optional Bezier control points
   * and optional procedural jitter for crackling lightning/chaos tendrils.
   */
  public updatePoints(
    start: THREE.Vector3,
    end: THREE.Vector3,
    dt: number,
    ctrl0?: THREE.Vector3,
    ctrl1?: THREE.Vector3,
    jitterAmp = 0,
  ): void {
    this.scrollOffset += dt * this.textureSpeed;
    this.material.uniforms.uScroll.value = this.scrollOffset;

    this._p0.copy(start);
    this._p3.copy(end);
    if (ctrl0) this._p1.copy(ctrl0);
    else this._p1.lerpVectors(start, end, 0.33);
    if (ctrl1) this._p2.copy(ctrl1);
    else this._p2.lerpVectors(start, end, 0.67);

    const vertsPerRibbon = (this.segments + 1) * 2;
    for (let i = 0; i <= this.segments; i++) {
      const t = i / this.segments;
      this.evalBezier(t, this._cur);
      if (i < this.segments) {
        this.evalBezier(Math.min(1, t + 0.02), this._next);
        this._tan.subVectors(this._next, this._cur);
      } else {
        this.evalBezier(Math.max(0, t - 0.02), this._next);
        this._tan.subVectors(this._cur, this._next);
      }
      if (this._tan.lengthSq() < 1e-6) this._tan.set(0, 0, -1);
      else this._tan.normalize();

      const refUp = Math.abs(this._tan.y) > 0.92 ? this._altUp : this._worldUp;
      this._side.crossVectors(this._tan, refUp).normalize();
      this._up.crossVectors(this._side, this._tan).normalize();

      if (jitterAmp > 0 && i > 0 && i < this.segments) {
        const env = Math.sin(t * Math.PI);
        const j1 = (Math.random() - 0.5) * 2 * jitterAmp * env;
        const j2 = (Math.random() - 0.5) * 2 * jitterAmp * env;
        this._cur.addScaledVector(this._side, j1).addScaledVector(this._up, j2);
      }

      const halfW = THREE.MathUtils.lerp(this.width0, this.width1, t) * 0.5;

      // Ribbon 0: side vector
      const i0 = i * 6;
      this.positions[i0] = this._cur.x + this._side.x * halfW;
      this.positions[i0 + 1] = this._cur.y + this._side.y * halfW;
      this.positions[i0 + 2] = this._cur.z + this._side.z * halfW;
      this.positions[i0 + 3] = this._cur.x - this._side.x * halfW;
      this.positions[i0 + 4] = this._cur.y - this._side.y * halfW;
      this.positions[i0 + 5] = this._cur.z - this._side.z * halfW;

      // Ribbon 1: orthogonal up vector (for full 3D volumetric readability from any camera angle)
      if (this.crossed) {
        const i1 = (vertsPerRibbon + i * 2) * 3;
        this.positions[i1] = this._cur.x + this._up.x * halfW;
        this.positions[i1 + 1] = this._cur.y + this._up.y * halfW;
        this.positions[i1 + 2] = this._cur.z + this._up.z * halfW;
        this.positions[i1 + 3] = this._cur.x - this._up.x * halfW;
        this.positions[i1 + 4] = this._cur.y - this._up.y * halfW;
        this.positions[i1 + 5] = this._cur.z - this._up.z * halfW;
      }
    }

    this.posAttr.needsUpdate = true;
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}

// ============================================================================
// 3. RobloxTrail (Smooth Tapered Attachment Ribbon Trail)
// ============================================================================

export interface RobloxTrailOptions {
  maxPoints?: number;
  width?: number;
  colorStart?: THREE.ColorRepresentation;
  colorEnd?: THREE.ColorRepresentation;
  glow?: number;
  opacity?: number;
  lifetime?: number;
  texture?: 'energy' | 'lightning' | 'chaos';
}

export class RobloxTrail {
  public readonly mesh: THREE.Mesh;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly posAttr: THREE.BufferAttribute;
  private readonly uvAttr: THREE.BufferAttribute;
  private readonly alphaAttr: THREE.BufferAttribute;

  private readonly maxPoints: number;
  private readonly pts: THREE.Vector3[] = [];
  private readonly ages: Float32Array;
  private count = 0;
  private readonly width: number;
  private readonly lifetime: number;

  private readonly _tan = new THREE.Vector3();
  private readonly _side = new THREE.Vector3();
  private readonly _worldUp = new THREE.Vector3(0, 1, 0);
  private readonly _altUp = new THREE.Vector3(1, 0, 0);

  constructor(options: RobloxTrailOptions = {}) {
    this.maxPoints = Math.max(6, options.maxPoints ?? 20);
    this.width = options.width ?? 0.34;
    this.lifetime = options.lifetime ?? 0.28;

    for (let i = 0; i < this.maxPoints; i++) {
      this.pts.push(new THREE.Vector3());
    }
    this.ages = new Float32Array(this.maxPoints);

    const totalVerts = this.maxPoints * 2;
    const positions = new Float32Array(totalVerts * 3);
    const uvs = new Float32Array(totalVerts * 2);
    const alphas = new Float32Array(totalVerts);
    const indices: number[] = [];

    for (let i = 0; i < this.maxPoints - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }

    this.geometry = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(positions, 3);
    this.posAttr.setUsage(THREE.DynamicDrawUsage);
    this.uvAttr = new THREE.BufferAttribute(uvs, 2);
    this.uvAttr.setUsage(THREE.DynamicDrawUsage);
    this.alphaAttr = new THREE.BufferAttribute(alphas, 1);
    this.alphaAttr.setUsage(THREE.DynamicDrawUsage);

    this.geometry.setAttribute('position', this.posAttr);
    this.geometry.setAttribute('uv', this.uvAttr);
    this.geometry.setAttribute('aAlpha', this.alphaAttr);
    this.geometry.setIndex(indices);

    const tex =
      options.texture === 'lightning'
        ? getPixelLightningStripTexture()
        : options.texture === 'chaos'
          ? getPixelChaosBeamTexture()
          : getPixelBeamScrollTexture();

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        tMap: { value: tex },
        uColor0: { value: new THREE.Color(options.colorStart ?? '#FFFFFF') },
        uColor1: { value: new THREE.Color(options.colorEnd ?? options.colorStart ?? '#FFFFFF') },
        uGlow: { value: options.glow ?? 1.65 },
        uOpacity: { value: options.opacity ?? 0.88 },
      },
      vertexShader: /* glsl */ `
        attribute float aAlpha;
        varying vec2 vUv;
        varying float vAlpha;
        void main() {
          vUv = uv;
          vAlpha = aAlpha;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tMap;
        uniform vec3 uColor0;
        uniform vec3 uColor1;
        uniform float uGlow;
        uniform float uOpacity;
        varying vec2 vUv;
        varying float vAlpha;
        void main() {
          if (vAlpha <= 0.002) discard;
          vec4 sampleTex = texture2D(tMap, vUv);
          float a = sampleTex.a * vAlpha * uOpacity;
          if (a <= 0.004) discard;
          vec3 col = mix(uColor0, uColor1, vUv.x) * uGlow;
          gl_FragColor = vec4(col, a);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 5;
  }

  public reset(pos?: THREE.Vector3): void {
    this.count = 0;
    if (pos) {
      this.pts[0].copy(pos);
      this.ages[0] = 0;
      this.count = 1;
    }
    this.mesh.visible = false;
  }

  public setColors(
    colorStart: THREE.ColorRepresentation,
    colorEnd?: THREE.ColorRepresentation,
    glow?: number,
  ): void {
    (this.material.uniforms.uColor0.value as THREE.Color).set(colorStart);
    (this.material.uniforms.uColor1.value as THREE.Color).set(colorEnd ?? colorStart);
    if (glow !== undefined) this.material.uniforms.uGlow.value = glow;
  }

  public update(dt: number, active: boolean, headPos: THREE.Vector3): void {
    const safeDt = Math.min(dt, 0.05);

    // Advance ages & prune expired tail points
    for (let i = 0; i < this.count; i++) {
      this.ages[i] += safeDt;
    }
    while (this.count > 0 && this.ages[this.count - 1] >= this.lifetime) {
      this.count--;
    }

    if (active) {
      if (this.count === 0) {
        this.pts[0].copy(headPos);
        this.ages[0] = 0;
        this.count = 1;
      } else if (this.pts[0].distanceToSquared(headPos) > 0.006) {
        const limit = Math.min(this.count, this.maxPoints - 1);
        for (let i = limit; i >= 1; i--) {
          this.pts[i].copy(this.pts[i - 1]);
          this.ages[i] = this.ages[i - 1];
        }
        this.pts[0].copy(headPos);
        this.ages[0] = 0;
        this.count = Math.min(this.maxPoints, this.count + 1);
      } else {
        this.pts[0].copy(headPos);
        this.ages[0] = 0;
      }
    }

    if (this.count < 2) {
      this.mesh.visible = false;
      return;
    }

    this.mesh.visible = true;
    const posArr = this.posAttr.array as Float32Array;
    const uvArr = this.uvAttr.array as Float32Array;
    const alphaArr = this.alphaAttr.array as Float32Array;

    for (let i = 0; i < this.maxPoints; i++) {
      const sampleIdx = Math.min(i, this.count - 1);
      const prevIdx = Math.max(0, sampleIdx - 1);
      const nextIdx = Math.min(this.count - 1, sampleIdx + 1);

      this._tan.subVectors(this.pts[prevIdx], this.pts[nextIdx]);
      if (this._tan.lengthSq() < 1e-6) this._tan.set(0, 0, -1);
      else this._tan.normalize();

      const refUp = Math.abs(this._tan.y) > 0.92 ? this._altUp : this._worldUp;
      this._side.crossVectors(this._tan, refUp).normalize();

      const lifeT = THREE.MathUtils.clamp(this.ages[sampleIdx] / this.lifetime, 0, 1);
      const tailFrac = i < this.count ? i / Math.max(1, this.count - 1) : 1;
      const taper = Math.max(0, 1 - Math.max(lifeT, tailFrac));
      const halfW = this.width * 0.5 * taper;
      const alpha = i < this.count ? Math.pow(taper, 1.25) : 0;

      const p = this.pts[sampleIdx];
      const vBase = i * 6;
      posArr[vBase] = p.x + this._side.x * halfW;
      posArr[vBase + 1] = p.y + this._side.y * halfW;
      posArr[vBase + 2] = p.z + this._side.z * halfW;
      posArr[vBase + 3] = p.x - this._side.x * halfW;
      posArr[vBase + 4] = p.y - this._side.y * halfW;
      posArr[vBase + 5] = p.z - this._side.z * halfW;

      const uvBase = i * 4;
      uvArr[uvBase] = tailFrac;
      uvArr[uvBase + 1] = 0;
      uvArr[uvBase + 2] = tailFrac;
      uvArr[uvBase + 3] = 1;

      alphaArr[i * 2] = alpha;
      alphaArr[i * 2 + 1] = alpha;
    }

    this.posAttr.needsUpdate = true;
    this.uvAttr.needsUpdate = true;
    this.alphaAttr.needsUpdate = true;
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}

// ============================================================================
// 4. Stylized Roblox Impact Mesh Effects (Slash Crescents & Shockwave Rings)
// ============================================================================

interface SlashSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  life: number;
  startScale: number;
  endScale: number;
  spinSpeed: number;
}

interface ShockRingSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  life: number;
  startScale: number;
  endScale: number;
  heightScale: number;
}

export class RobloxImpactMeshPool {
  public readonly group = new THREE.Group();
  private readonly slashGeo: THREE.RingGeometry;
  private readonly shockCylGeo: THREE.CylinderGeometry;
  private readonly slashes: SlashSlot[] = [];
  private readonly rings: ShockRingSlot[] = [];

  constructor(maxSlashes = 16, maxRings = 16) {
    // Tapered curved slash crescent
    this.slashGeo = new THREE.RingGeometry(0.42, 1.0, 24, 1, -Math.PI * 0.68, Math.PI * 1.36);
    this.slashGeo.rotateX(-Math.PI * 0.5);

    // Pro Roblox flared cone-skirt shockwave cylinder (open ends)
    this.shockCylGeo = new THREE.CylinderGeometry(0.68, 1.0, 0.42, 24, 1, true);
    this.shockCylGeo.translate(0, 0.21, 0);

    const slashTex = getPixelSlashTexture();
    const beamTex = getPixelBeamScrollTexture();

    for (let i = 0; i < maxSlashes; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: slashTex,
        color: '#FFFFFF',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(this.slashGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 5;
      this.group.add(mesh);
      this.slashes.push({
        mesh,
        mat,
        active: false,
        age: 0,
        life: 0.26,
        startScale: 0.9,
        endScale: 2.6,
        spinSpeed: 8,
      });
    }

    for (let i = 0; i < maxRings; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: beamTex,
        color: '#FFFFFF',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(this.shockCylGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 5;
      this.group.add(mesh);
      this.rings.push({
        mesh,
        mat,
        active: false,
        age: 0,
        life: 0.34,
        startScale: 0.35,
        endScale: 3.4,
        heightScale: 1.0,
      });
    }
  }

  public spawnSlash(
    pos: THREE.Vector3,
    rotEuler: THREE.Euler,
    color: THREE.ColorRepresentation,
    startScale = 0.95,
    endScale = 2.6,
    life = 0.24,
    spinSpeed = 9.5,
    glow = 1.85,
  ): void {
    let slot = this.slashes.find((s) => !s.active) ?? this.slashes[0];
    slot.active = true;
    slot.age = 0;
    slot.life = life;
    slot.startScale = startScale;
    slot.endScale = endScale;
    slot.spinSpeed = spinSpeed;
    slot.mat.color.set(color).multiplyScalar(glow);
    slot.mat.opacity = 0.95;
    slot.mesh.position.copy(pos);
    slot.mesh.rotation.copy(rotEuler);
    slot.mesh.scale.setScalar(startScale);
    slot.mesh.visible = true;
  }

  public spawnShockRing(
    pos: THREE.Vector3,
    color: THREE.ColorRepresentation,
    startScale = 0.4,
    endScale = 3.2,
    heightScale = 1.0,
    life = 0.32,
    glow = 1.75,
    normal?: THREE.Vector3,
  ): void {
    let slot = this.rings.find((r) => !r.active) ?? this.rings[0];
    slot.active = true;
    slot.age = 0;
    slot.life = life;
    slot.startScale = startScale;
    slot.endScale = endScale;
    slot.heightScale = heightScale;
    slot.mat.color.set(color).multiplyScalar(glow);
    slot.mat.opacity = 0.9;
    slot.mesh.position.copy(pos);
    if (normal) {
      slot.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
    } else {
      slot.mesh.rotation.set(0, Math.random() * Math.PI * 2, 0);
    }
    slot.mesh.scale.set(startScale, heightScale, startScale);
    slot.mesh.visible = true;
  }

  public update(dt: number): void {
    const safeDt = Math.min(dt, 0.05);

    for (let i = 0; i < this.slashes.length; i++) {
      const s = this.slashes[i];
      if (!s.active) continue;
      s.age += safeDt;
      const t = s.age / s.life;
      if (t >= 1) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      const ease = 1 - Math.pow(1 - t, 3);
      const sc = THREE.MathUtils.lerp(s.startScale, s.endScale, ease);
      s.mesh.scale.setScalar(sc);
      s.mesh.rotateY(s.spinSpeed * safeDt);
      s.mat.opacity = 0.95 * Math.pow(1 - t, 1.5);
    }

    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      if (!r.active) continue;
      r.age += safeDt;
      const t = r.age / r.life;
      if (t >= 1) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const ease = 1 - Math.pow(1 - t, 2.8);
      const xz = THREE.MathUtils.lerp(r.startScale, r.endScale, ease);
      const y = r.heightScale * (1 - t * 0.65);
      r.mesh.scale.set(xz, Math.max(0.08, y), xz);
      r.mat.opacity = 0.9 * Math.pow(1 - t, 1.65);
    }
  }

  public clear(): void {
    for (const s of this.slashes) {
      s.active = false;
      s.mesh.visible = false;
    }
    for (const r of this.rings) {
      r.active = false;
      r.mesh.visible = false;
    }
  }

  public dispose(): void {
    this.clear();
    this.slashGeo.dispose();
    this.shockCylGeo.dispose();
    for (const s of this.slashes) s.mat.dispose();
    for (const r of this.rings) r.mat.dispose();
  }
}
