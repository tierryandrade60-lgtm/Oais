import { resolvePublicAssetUrl } from '../utils/assetUrl.ts';
import type { AabbCollider } from './physics.ts';

export type MapId = 'existing' | 'test' | 'city' | 'pvp';

export interface MapDefinition {
  id: MapId;
  name: string;
  subtitle: string;
  description: string;
  accentColor: string;
  previewImage: string;
  screenshots: ReadonlyArray<string>;
  tags: ReadonlyArray<string>;
}

export const MAP_REGISTRY: ReadonlyArray<MapDefinition> = [
  {
    id: 'existing',
    name: 'Main Map',
    subtitle: 'Open Sky Baseplate',
    description:
      'Classic open-court grid baseplate with architectural pillars, Bandit & Prisoner zones, and rival AI heroes.',
    accentColor: '#3CC6B8',
    previewImage: resolvePublicAssetUrl('assets/maps/main-map.png'),
    screenshots: [
      resolvePublicAssetUrl('assets/maps/main-map.png'),
      resolvePublicAssetUrl('assets/maps/main-map-2.jpg'),
    ],
    tags: ['Open Arena', 'AI Heroes', 'NPC Zones'],
  },
  {
    id: 'test',
    name: 'Map Testing',
    subtitle: 'Ultron Combat Lab',
    description:
      'Enclosed training arena with perimeter walls, ramps, elevated platforms, decorative blocks, and 3 Ultron combat bots.',
    accentColor: '#FF3B4E',
    previewImage: resolvePublicAssetUrl('assets/maps/map-testing.png'),
    screenshots: [
      resolvePublicAssetUrl('assets/maps/map-testing.png'),
      resolvePublicAssetUrl('assets/maps/map-testing-2.jpg'),
    ],
    tags: ['Walled Arena', 'Ramps & Platforms', 'Bot & IA Controls'],
  },
  {
    id: 'city',
    name: 'City Plaza',
    subtitle: 'Open Island PvP',
    description:
      'Clean open city island with a building-free central square, wide avenues, simple outer buildings, and surrounding water.',
    accentColor: '#35C8FF',
    previewImage: '',
    screenshots: [],
    tags: ['Open City', 'Central Plaza', 'PvP Arena'],
  },
  {
    id: 'pvp',
    name: 'PvP Coliseum',
    subtitle: 'Tactical Team & Duel Arena',
    description:
      'Large competitive battleground with opposing Blue & Red bases, tiered center citadel, flanking ramps, cover blocks, and multi-point FFA spawns.',
    accentColor: '#3B82F6',
    previewImage: '',
    screenshots: [],
    tags: ['Duel 1v1', 'Team Battle', 'FFA Arena'],
  },
];

export function getMapById(id: string | null | undefined): MapDefinition {
  return MAP_REGISTRY.find((m) => m.id === id) ?? MAP_REGISTRY[0];
}

export interface RampCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  baseY: number;
  topY: number;
  /** Direction along which elevation climbs from baseY to topY */
  slopeAxis: 'x+' | 'x-' | 'z+' | 'z-';
}

export interface TestMapBoxDef {
  x: number;
  y: number; // bottom Y
  z: number;
  w: number;
  h: number;
  d: number;
  kind: 'wall' | 'platform' | 'block';
  color?: string;
}

export interface TestMapRampDef {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  baseY: number;
  topY: number;
  slopeAxis: 'x+' | 'x-' | 'z+' | 'z-';
}

export const TEST_MAP_HALF_INNER = 36;
export const TEST_MAP_WALL_THICKNESS = 1.6;
export const TEST_MAP_WALL_HEIGHT = 4.8;
export const TEST_MAP_HALF_OUTER = TEST_MAP_HALF_INNER + TEST_MAP_WALL_THICKNESS;

export const TEST_MAP_PLAYER_SPAWN = {
  x: 0,
  z: 5.5,
  facingYaw: 0,
} as const;

export const TEST_MAP_ROBOT_SPAWNS: ReadonlyArray<{
  id: string;
  x: number;
  z: number;
  facingYaw: number;
}> = [
  { id: 'robot-main-1', x: -3.4, z: -5.5, facingYaw: Math.PI },
  { id: 'robot-main-2', x: 0.0, z: -5.5, facingYaw: Math.PI },
  { id: 'robot-main-3', x: 3.4, z: -5.5, facingYaw: Math.PI },
];

const W = TEST_MAP_HALF_INNER;
const T = TEST_MAP_WALL_THICKNESS;
const H = TEST_MAP_WALL_HEIGHT;

export const TEST_MAP_BOXES: ReadonlyArray<TestMapBoxDef> = [
  // 4 Perimeter Walls enclosing the square arena
  { x: 0, y: 0, z: -(W + T * 0.5), w: W * 2 + T * 2, h: H, d: T, kind: 'wall' },
  { x: 0, y: 0, z: W + T * 0.5, w: W * 2 + T * 2, h: H, d: T, kind: 'wall' },
  { x: -(W + T * 0.5), y: 0, z: 0, w: T, h: H, d: W * 2, kind: 'wall' },
  { x: W + T * 0.5, y: 0, z: 0, w: T, h: H, d: W * 2, kind: 'wall' },

  // West Elevated Platform
  { x: -19, y: 0, z: 0, w: 10, h: 2.2, d: 18, kind: 'platform' },
  // East Elevated Platform
  { x: 19, y: 0, z: 0, w: 10, h: 2.2, d: 18, kind: 'platform' },
  // North High Lookout Platform
  { x: 0, y: 0, z: -23, w: 18, h: 2.6, d: 8, kind: 'platform' },
  // South Training Deck Platform
  { x: 0, y: 0, z: 22.5, w: 16, h: 1.6, d: 7, kind: 'platform' },

  // Decorative & Cover Blocks (preserving clean center sightlines)
  { x: -11.8, y: 0, z: -12.5, w: 2.6, h: 2.6, d: 2.6, kind: 'block', color: '#29406E' },
  { x: 11.8, y: 0, z: -12.5, w: 2.6, h: 2.6, d: 2.6, kind: 'block', color: '#29406E' },
  { x: -11.2, y: 0, z: 2.0, w: 2.0, h: 1.8, d: 3.4, kind: 'block', color: '#334E82' },
  { x: 11.2, y: 0, z: 2.0, w: 2.0, h: 1.8, d: 3.4, kind: 'block', color: '#334E82' },
  { x: -27.5, y: 0, z: -24.5, w: 4.0, h: 3.2, d: 4.0, kind: 'block', color: '#243860' },
  { x: 27.5, y: 0, z: -24.5, w: 4.0, h: 3.2, d: 4.0, kind: 'block', color: '#243860' },
  { x: -27.5, y: 0, z: 24.5, w: 3.6, h: 2.4, d: 3.6, kind: 'block', color: '#2E4678' },
  { x: 27.5, y: 0, z: 24.5, w: 3.6, h: 2.4, d: 3.6, kind: 'block', color: '#2E4678' },
  // Stacked accent crate blocks atop West/East platforms
  { x: -21.5, y: 2.2, z: 0, w: 2.2, h: 1.4, d: 2.2, kind: 'block', color: '#3A5894' },
  { x: 21.5, y: 2.2, z: 0, w: 2.2, h: 1.4, d: 2.2, kind: 'block', color: '#3A5894' },
];

export const TEST_MAP_RAMPS: ReadonlyArray<TestMapRampDef> = [
  // West Platform North & South Ramps
  { minX: -21, maxX: -17, minZ: -14.5, maxZ: -9, baseY: 0, topY: 2.2, slopeAxis: 'z+' },
  { minX: -21, maxX: -17, minZ: 9, maxZ: 14.5, baseY: 0, topY: 2.2, slopeAxis: 'z-' },
  // East Platform North & South Ramps
  { minX: 17, maxX: 21, minZ: -14.5, maxZ: -9, baseY: 0, topY: 2.2, slopeAxis: 'z+' },
  { minX: 17, maxX: 21, minZ: 9, maxZ: 14.5, baseY: 0, topY: 2.2, slopeAxis: 'z-' },
  // North High Lookout West & East Ramps
  { minX: -15.5, maxX: -9, minZ: -25, maxZ: -21, baseY: 0, topY: 2.6, slopeAxis: 'x+' },
  { minX: 9, maxX: 15.5, minZ: -25, maxZ: -21, baseY: 0, topY: 2.6, slopeAxis: 'x-' },
  // South Training Deck Center Ramp
  { minX: -3.2, maxX: 3.2, minZ: 14.5, maxZ: 19, baseY: 0, topY: 1.6, slopeAxis: 'z+' },
];

export const TEST_MAP_OBSTACLE_COLLIDERS: ReadonlyArray<AabbCollider> = TEST_MAP_BOXES.map(
  (b) => ({
    minX: b.x - b.w * 0.5,
    maxX: b.x + b.w * 0.5,
    minY: b.y,
    maxY: b.y + b.h,
    minZ: b.z - b.d * 0.5,
    maxZ: b.z + b.d * 0.5,
  }),
);

export function computeRampHeightAt(
  x: number,
  z: number,
  ramp: RampCollider,
): number {
  let t = 0;
  switch (ramp.slopeAxis) {
    case 'x+':
      t = (x - ramp.minX) / Math.max(0.001, ramp.maxX - ramp.minX);
      break;
    case 'x-':
      t = (ramp.maxX - x) / Math.max(0.001, ramp.maxX - ramp.minX);
      break;
    case 'z+':
      t = (z - ramp.minZ) / Math.max(0.001, ramp.maxZ - ramp.minZ);
      break;
    case 'z-':
      t = (ramp.maxZ - z) / Math.max(0.001, ramp.maxZ - ramp.minZ);
      break;
  }
  const clamped = Math.max(0, Math.min(1, t));
  return ramp.baseY + (ramp.topY - ramp.baseY) * clamped;
}

// ============================================================================
// City Plaza PvP Map ('city') — Expanded Cartoon City Island, Props, Mountains & Water
// ============================================================================

export const CITY_MAP_HALF_INNER = 116;
export const CITY_MAP_HALF_OUTER = 117.6;
export const CITY_MAP_PLAZA_HALF = 32;

export interface CityBuildingDef {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  paletteIndex: 0 | 1 | 2 | 3;
}

export interface CityPropPointDef {
  id: string;
  x: number;
  z: number;
  yaw?: number;
}

export interface CityTreeDef {
  x: number;
  z: number;
  scale: number;
  tintIndex: 0 | 1 | 2;
}

export interface CityMountainDef {
  x: number;
  z: number;
  radius: number;
  height: number;
  yaw: number;
  variant: 0 | 1 | 2;
}

export const CITY_MAP_PLAYER_SPAWNS: ReadonlyArray<{
  id: string;
  label: string;
  x: number;
  z: number;
  facingYaw: number;
}> = [
  // Central Plaza Cardinal Sides
  { id: 'city-south-plaza', label: 'South Plaza', x: 0, z: 24, facingYaw: 0 },
  { id: 'city-north-plaza', label: 'North Plaza', x: 0, z: -24, facingYaw: Math.PI },
  { id: 'city-east-plaza', label: 'East Plaza', x: 24, z: 0, facingYaw: Math.PI * 0.5 },
  { id: 'city-west-plaza', label: 'West Plaza', x: -24, z: 0, facingYaw: -Math.PI * 0.5 },
  // Central Plaza Corners
  { id: 'city-nw-plaza', label: 'NW Plaza Corner', x: -22, z: -22, facingYaw: -Math.PI * 0.75 },
  { id: 'city-ne-plaza', label: 'NE Plaza Corner', x: 22, z: -22, facingYaw: Math.PI * 0.75 },
  { id: 'city-sw-plaza', label: 'SW Plaza Corner', x: -22, z: 22, facingYaw: -Math.PI * 0.25 },
  { id: 'city-se-plaza', label: 'SE Plaza Corner', x: 22, z: 22, facingYaw: Math.PI * 0.25 },
  // Mid-Avenue Overlooks
  { id: 'city-north-ave', label: 'North Avenue', x: 0, z: -60, facingYaw: Math.PI },
  { id: 'city-south-ave', label: 'South Avenue', x: 0, z: 60, facingYaw: 0 },
  { id: 'city-west-ave', label: 'West Avenue', x: -60, z: 0, facingYaw: -Math.PI * 0.5 },
  { id: 'city-east-ave', label: 'East Avenue', x: 60, z: 0, facingYaw: Math.PI * 0.5 },
  // Outer Boulevard Intersections
  { id: 'city-nw-blvd', label: 'NW Boulevard', x: -82, z: -82, facingYaw: -Math.PI * 0.75 },
  { id: 'city-ne-blvd', label: 'NE Boulevard', x: 82, z: -82, facingYaw: Math.PI * 0.75 },
  { id: 'city-sw-blvd', label: 'SW Boulevard', x: -82, z: 82, facingYaw: -Math.PI * 0.25 },
  { id: 'city-se-blvd', label: 'SE Boulevard', x: 82, z: 82, facingYaw: Math.PI * 0.25 },
];

const CITY_QUADRANTS: ReadonlyArray<[number, number]> = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
];

// Clean organized city blocks (32 buildings across inner & outer districts, leaving central plaza, avenues & corner parks open)
export const CITY_MAP_BUILDINGS: ReadonlyArray<CityBuildingDef> = CITY_QUADRANTS.flatMap(
  ([sx, sz], qIdx): CityBuildingDef[] => [
    // 1. Inner N/S Avenue Wing
    {
      x: sx * 24,
      z: sz * 61,
      w: 14,
      h: qIdx % 2 === 0 ? 14 : 16,
      d: 11,
      paletteIndex: ((qIdx + 1) % 4) as 0 | 1 | 2 | 3,
    },
    // 2. Inner E/W Avenue Wing
    {
      x: sx * 61,
      z: sz * 24,
      w: 11,
      h: qIdx % 2 === 0 ? 17 : 13,
      d: 14,
      paletteIndex: ((qIdx + 2) % 4) as 0 | 1 | 2 | 3,
    },
    // 3. Inner Mid-Block Shop
    {
      x: sx * 44,
      z: sz * 61,
      w: 10,
      h: qIdx % 2 === 0 ? 11 : 13,
      d: 10,
      paletteIndex: ((qIdx + 3) % 4) as 0 | 1 | 2 | 3,
    },
    // 4. Inner Corner Plaza Tower
    {
      x: sx * 62,
      z: sz * 62,
      w: 13,
      h: qIdx % 2 === 0 ? 23 : 20,
      d: 13,
      paletteIndex: (qIdx % 4) as 0 | 1 | 2 | 3,
    },
    // 5. Outer N/S Waterfront Residence
    {
      x: sx * 25,
      z: sz * 100,
      w: 14,
      h: qIdx % 2 === 0 ? 15 : 18,
      d: 11,
      paletteIndex: ((qIdx + 2) % 4) as 0 | 1 | 2 | 3,
    },
    // 6. Outer E/W Waterfront Residence
    {
      x: sx * 100,
      z: sz * 25,
      w: 11,
      h: qIdx % 2 === 0 ? 14 : 17,
      d: 14,
      paletteIndex: ((qIdx + 3) % 4) as 0 | 1 | 2 | 3,
    },
    // 7. Outer Mid-Boulevard Tower
    {
      x: sx * 59,
      z: sz * 100,
      w: 13,
      h: qIdx % 2 === 0 ? 21 : 17,
      d: 11,
      paletteIndex: (qIdx % 4) as 0 | 1 | 2 | 3,
    },
    // 8. Outer Waterfront Landmark Tower
    {
      x: sx * 100,
      z: sz * 59,
      w: 11,
      h: qIdx % 2 === 0 ? 19 : 25,
      d: 13,
      paletteIndex: ((qIdx + 1) % 4) as 0 | 1 | 2 | 3,
    },
  ],
);

// Interactive Lampposts ("postes" — emit damaging fire for several seconds when hit)
export const CITY_LAMP_DEFS: ReadonlyArray<CityPropPointDef> = [
  // 4 Central Plaza Corner Curbs
  { id: 'lamp-plaza-nw', x: -30.2, z: -30.2, yaw: Math.PI * 0.25 },
  { id: 'lamp-plaza-ne', x: 30.2, z: -30.2, yaw: -Math.PI * 0.25 },
  { id: 'lamp-plaza-sw', x: -30.2, z: 30.2, yaw: Math.PI * 0.75 },
  { id: 'lamp-plaza-se', x: 30.2, z: 30.2, yaw: -Math.PI * 0.75 },
  // 4 Inner Ring N/S Avenue Curbs
  { id: 'lamp-inn-n-w', x: -9.2, z: -47.6, yaw: Math.PI * 0.5 },
  { id: 'lamp-inn-n-e', x: 9.2, z: -47.6, yaw: -Math.PI * 0.5 },
  { id: 'lamp-inn-s-w', x: -9.2, z: 47.6, yaw: Math.PI * 0.5 },
  { id: 'lamp-inn-s-e', x: 9.2, z: 47.6, yaw: -Math.PI * 0.5 },
  // 4 Inner Ring E/W Avenue Curbs
  { id: 'lamp-inn-w-n', x: -47.6, z: -9.2, yaw: 0 },
  { id: 'lamp-inn-w-s', x: -47.6, z: 9.2, yaw: Math.PI },
  { id: 'lamp-inn-e-n', x: 47.6, z: -9.2, yaw: 0 },
  { id: 'lamp-inn-e-s', x: 47.6, z: 9.2, yaw: Math.PI },
  // 4 Outer Ring Avenue Curbs
  { id: 'lamp-out-n', x: -9.2, z: -89.6, yaw: Math.PI * 0.5 },
  { id: 'lamp-out-s', x: 9.2, z: 89.6, yaw: -Math.PI * 0.5 },
  { id: 'lamp-out-w', x: -89.6, z: 9.2, yaw: Math.PI },
  { id: 'lamp-out-e', x: 89.6, z: -9.2, yaw: 0 },
  // 4 Outer Corner Park Entrances
  { id: 'lamp-park-nw', x: -89.6, z: -89.6, yaw: -Math.PI * 0.75 },
  { id: 'lamp-park-ne', x: 89.6, z: -89.6, yaw: Math.PI * 0.75 },
  { id: 'lamp-park-sw', x: -89.6, z: 89.6, yaw: -Math.PI * 0.25 },
  { id: 'lamp-park-se', x: 89.6, z: 89.6, yaw: Math.PI * 0.25 },
];

// Interactive Fire Hydrants ("hidrantes" — erupt water geyser dealing damage + knockback when hit)
export const CITY_HYDRANT_DEFS: ReadonlyArray<CityPropPointDef> = [
  // 4 Central Plaza Entry Corners
  { id: 'hydrant-plaza-sw', x: -9.2, z: 30.4 },
  { id: 'hydrant-plaza-ne', x: 9.2, z: -30.4 },
  { id: 'hydrant-plaza-se', x: 30.4, z: 9.2 },
  { id: 'hydrant-plaza-nw', x: -30.4, z: -9.2 },
  // 4 Inner Boulevard Diagonal Corners
  { id: 'hydrant-mid-nw', x: -47.6, z: -47.6 },
  { id: 'hydrant-mid-ne', x: 47.6, z: -47.6 },
  { id: 'hydrant-mid-sw', x: -47.6, z: 47.6 },
  { id: 'hydrant-mid-se', x: 47.6, z: 47.6 },
  // 4 Outer Boulevard Corners
  { id: 'hydrant-out-nw', x: -74.4, z: -74.4 },
  { id: 'hydrant-out-ne', x: 74.4, z: -74.4 },
  { id: 'hydrant-out-sw', x: -74.4, z: 74.4 },
  { id: 'hydrant-out-se', x: 74.4, z: 74.4 },
];

// Organized Park & Plaza Benches ("bancos" — +Z local axis is seat front)
export const CITY_BENCH_DEFS: ReadonlyArray<CityPropPointDef> = [
  // 8 Central Plaza Perimeter Benches facing inward
  { id: 'bench-plaza-n1', x: -15, z: -28.8, yaw: 0 },
  { id: 'bench-plaza-n2', x: 15, z: -28.8, yaw: 0 },
  { id: 'bench-plaza-s1', x: -15, z: 28.8, yaw: Math.PI },
  { id: 'bench-plaza-s2', x: 15, z: 28.8, yaw: Math.PI },
  { id: 'bench-plaza-w1', x: -28.8, z: -15, yaw: Math.PI * 0.5 },
  { id: 'bench-plaza-w2', x: -28.8, z: 15, yaw: Math.PI * 0.5 },
  { id: 'bench-plaza-e1', x: 28.8, z: -15, yaw: -Math.PI * 0.5 },
  { id: 'bench-plaza-e2', x: 28.8, z: 15, yaw: -Math.PI * 0.5 },
  // 8 Outer Corner Park Benches
  { id: 'bench-nw-1', x: -95, z: -109.5, yaw: 0 },
  { id: 'bench-nw-2', x: -109.5, z: -95, yaw: Math.PI * 0.5 },
  { id: 'bench-ne-1', x: 95, z: -109.5, yaw: 0 },
  { id: 'bench-ne-2', x: 109.5, z: -95, yaw: -Math.PI * 0.5 },
  { id: 'bench-sw-1', x: -95, z: 109.5, yaw: Math.PI },
  { id: 'bench-sw-2', x: -109.5, z: 95, yaw: Math.PI * 0.5 },
  { id: 'bench-se-1', x: 95, z: 109.5, yaw: Math.PI },
  { id: 'bench-se-2', x: 109.5, z: 95, yaw: -Math.PI * 0.5 },
];

// Flush Asphalt Street Manhole Covers ("bueiros")
export const CITY_MANHOLE_DEFS: ReadonlyArray<CityPropPointDef> = [
  { id: 'manhole-1', x: 0, z: -39 },
  { id: 'manhole-2', x: 0, z: 39 },
  { id: 'manhole-3', x: -39, z: 0 },
  { id: 'manhole-4', x: 39, z: 0 },
  { id: 'manhole-5', x: -39, z: -39 },
  { id: 'manhole-6', x: 39, z: -39 },
  { id: 'manhole-7', x: -39, z: 39 },
  { id: 'manhole-8', x: 39, z: 39 },
  { id: 'manhole-9', x: 0, z: -82 },
  { id: 'manhole-10', x: 0, z: 82 },
  { id: 'manhole-11', x: -82, z: 0 },
  { id: 'manhole-12', x: 82, z: 0 },
  { id: 'manhole-13', x: -82, z: -39 },
  { id: 'manhole-14', x: 82, z: -39 },
  { id: 'manhole-15', x: -82, z: 39 },
  { id: 'manhole-16', x: 82, z: 39 },
];

// Clean Stylized Cartoon Trees in Lawns & Corner Parks
export const CITY_TREE_DEFS: ReadonlyArray<CityTreeDef> = CITY_QUADRANTS.flatMap(
  ([sx, sz], qIdx): CityTreeDef[] => [
    // Inner Wing Lawn Tree
    {
      x: sx * 24,
      z: sz * 50.8,
      scale: 0.95 + (qIdx % 2) * 0.1,
      tintIndex: (qIdx % 3) as 0 | 1 | 2,
    },
    // Inner Corner Lawn Tree
    {
      x: sx * 51.5,
      z: sz * 51.5,
      scale: 1.05,
      tintIndex: ((qIdx + 1) % 3) as 0 | 1 | 2,
    },
    // Outer Pocket Park Tree
    {
      x: sx * 42,
      z: sz * 100,
      scale: 1.0,
      tintIndex: ((qIdx + 2) % 3) as 0 | 1 | 2,
    },
    // Outer Corner Park Landmark Tree
    {
      x: sx * 108.8,
      z: sz * 108.8,
      scale: 1.18,
      tintIndex: (qIdx % 3) as 0 | 1 | 2,
    },
  ],
);

// Distant Layered Cartoon Mountains & Coastal Islets Surrounding the Island Sea
export const CITY_MOUNTAIN_DEFS: ReadonlyArray<CityMountainDef> = [
  { x: -176, z: -158, radius: 34, height: 42, yaw: 0.4, variant: 0 },
  { x: -65, z: -182, radius: 38, height: 48, yaw: 1.1, variant: 1 },
  { x: 58, z: -178, radius: 32, height: 39, yaw: 2.0, variant: 2 },
  { x: 172, z: -162, radius: 36, height: 45, yaw: 0.8, variant: 0 },
  { x: 184, z: -52, radius: 35, height: 44, yaw: 1.7, variant: 1 },
  { x: 180, z: 66, radius: 33, height: 40, yaw: 2.5, variant: 2 },
  { x: 168, z: 174, radius: 38, height: 50, yaw: 0.3, variant: 0 },
  { x: 52, z: 184, radius: 32, height: 37, yaw: 1.4, variant: 1 },
  { x: -68, z: 180, radius: 36, height: 44, yaw: 2.2, variant: 2 },
  { x: -174, z: 168, radius: 35, height: 46, yaw: 0.9, variant: 0 },
  { x: -182, z: 54, radius: 34, height: 41, yaw: 1.9, variant: 1 },
  { x: -180, z: -58, radius: 31, height: 36, yaw: 2.8, variant: 2 },
];

export interface CityNpcSpawnDef {
  id: string;
  name: string;
  category: 'bandit' | 'prisoner' | 'basic' | 'robot';
  x: number;
  z: number;
  yaw: number;
  zoneX: number;
  zoneZ: number;
  zoneRadius: number;
}

export interface CityAiHeroSpawnDef {
  id: string;
  heroId: 'wanda-zombie' | 'agatha-harkness' | 'magneto';
  name: string;
  x: number;
  z: number;
  yaw: number;
  zoneX: number;
  zoneZ: number;
  zoneRadius: number;
}

// All NPC types distributed across every corner of City Plaza + lively central plaza
export const CITY_MAP_NPC_SPAWNS: ReadonlyArray<CityNpcSpawnDef> = [
  // North-West Corner Park
  { id: 'bandit-1', name: 'Bandit', category: 'bandit', x: -95, z: -94, yaw: 0.6, zoneX: -98, zoneZ: -98, zoneRadius: 15 },
  { id: 'bandit-2', name: 'Bandit', category: 'bandit', x: -103, z: -95, yaw: 0.2, zoneX: -98, zoneZ: -98, zoneRadius: 15 },
  { id: 'prisoner-1', name: 'Prisoner', category: 'prisoner', x: -95, z: -103, yaw: -0.4, zoneX: -98, zoneZ: -98, zoneRadius: 15 },
  { id: 'basic-1', name: 'Civilian', category: 'basic', x: -105, z: -101, yaw: 0.7, zoneX: -102, zoneZ: -99, zoneRadius: 7 },
  { id: 'robot-1', name: 'Ultron Bot', category: 'robot', x: -100, z: -99, yaw: 0.8, zoneX: -98, zoneZ: -98, zoneRadius: 22 },

  // North-East Corner Park
  { id: 'prisoner-2', name: 'Prisoner', category: 'prisoner', x: 95, z: -94, yaw: -0.6, zoneX: 98, zoneZ: -98, zoneRadius: 15 },
  { id: 'prisoner-3', name: 'Prisoner', category: 'prisoner', x: 103, z: -95, yaw: -0.2, zoneX: 98, zoneZ: -98, zoneRadius: 15 },
  { id: 'bandit-3', name: 'Bandit', category: 'bandit', x: 95, z: -103, yaw: 0.4, zoneX: 98, zoneZ: -98, zoneRadius: 15 },
  { id: 'basic-2', name: 'Citizen', category: 'basic', x: 105, z: -101, yaw: -0.7, zoneX: 102, zoneZ: -99, zoneRadius: 7 },
  { id: 'robot-2', name: 'Ultron Bot', category: 'robot', x: 100, z: -99, yaw: -0.8, zoneX: 98, zoneZ: -98, zoneRadius: 22 },

  // South-West Corner Park
  { id: 'bandit-4', name: 'Bandit', category: 'bandit', x: -95, z: 94, yaw: 2.3, zoneX: -98, zoneZ: 98, zoneRadius: 15 },
  { id: 'bandit-5', name: 'Bandit', category: 'bandit', x: -103, z: 95, yaw: 2.7, zoneX: -98, zoneZ: 98, zoneRadius: 15 },
  { id: 'prisoner-4', name: 'Prisoner', category: 'prisoner', x: -95, z: 103, yaw: -2.4, zoneX: -98, zoneZ: 98, zoneRadius: 15 },
  { id: 'prisoner-5', name: 'Prisoner', category: 'prisoner', x: -102, z: 102, yaw: 2.1, zoneX: -98, zoneZ: 98, zoneRadius: 15 },
  { id: 'basic-3', name: 'Civilian', category: 'basic', x: -105, z: 91, yaw: 1.8, zoneX: -102, zoneZ: 96, zoneRadius: 7 },
  { id: 'robot-3', name: 'Ultron Bot', category: 'robot', x: -98, z: 98, yaw: 2.4, zoneX: -98, zoneZ: 98, zoneRadius: 22 },

  // South-East Corner Park
  { id: 'bandit-6', name: 'Bandit', category: 'bandit', x: 95, z: 94, yaw: -2.3, zoneX: 98, zoneZ: 98, zoneRadius: 15 },
  { id: 'prisoner-6', name: 'Prisoner', category: 'prisoner', x: 103, z: 95, yaw: -2.7, zoneX: 98, zoneZ: 98, zoneRadius: 15 },
  { id: 'prisoner-7', name: 'Prisoner', category: 'prisoner', x: 95, z: 103, yaw: 2.4, zoneX: 98, zoneZ: 98, zoneRadius: 15 },
  { id: 'basic-4', name: 'Citizen', category: 'basic', x: 105, z: 101, yaw: -2.1, zoneX: 102, zoneZ: 99, zoneRadius: 7 },
  { id: 'robot-4', name: 'Ultron Bot', category: 'robot', x: 100, z: 99, yaw: -2.4, zoneX: 98, zoneZ: 98, zoneRadius: 22 },

  // Inner Courtyards & Central Plaza
  { id: 'basic-5', name: 'Civilian', category: 'basic', x: -18, z: 18, yaw: 0.7, zoneX: -16, zoneZ: 16, zoneRadius: 7 },
  { id: 'basic-6', name: 'Citizen', category: 'basic', x: 18, z: -18, yaw: -2.4, zoneX: 16, zoneZ: -16, zoneRadius: 7 },
  { id: 'bandit-7', name: 'Bandit', category: 'bandit', x: -51, z: 51, yaw: 2.2, zoneX: -52, zoneZ: 52, zoneRadius: 12 },
  { id: 'prisoner-8', name: 'Prisoner', category: 'prisoner', x: 51, z: -51, yaw: -0.9, zoneX: 52, zoneZ: -52, zoneRadius: 12 },
];

export const CITY_MAP_AI_HERO_SPAWNS: ReadonlyArray<CityAiHeroSpawnDef> = [
  { id: 'ai-wanda-1', heroId: 'wanda-zombie', name: 'Wanda Zombie', x: -91, z: -98, yaw: 0.7, zoneX: -84, zoneZ: -84, zoneRadius: 46 },
  { id: 'ai-agatha-1', heroId: 'agatha-harkness', name: 'Agatha Harkness', x: 91, z: -98, yaw: -0.7, zoneX: 84, zoneZ: -84, zoneRadius: 46 },
  { id: 'ai-magneto-1', heroId: 'magneto', name: 'Magneto', x: 91, z: 98, yaw: -2.4, zoneX: 84, zoneZ: 84, zoneRadius: 46 },
];

const CITY_BUILDING_COLLIDERS: AabbCollider[] = CITY_MAP_BUILDINGS.map((b) => ({
  minX: b.x - b.w * 0.5,
  maxX: b.x + b.w * 0.5,
  minY: 0,
  maxY: b.h + 0.35,
  minZ: b.z - b.d * 0.5,
  maxZ: b.z + b.d * 0.5,
}));

const CITY_LAMP_COLLIDERS: AabbCollider[] = CITY_LAMP_DEFS.map((l) => ({
  minX: l.x - 0.28,
  maxX: l.x + 0.28,
  minY: 0,
  maxY: 4.3,
  minZ: l.z - 0.28,
  maxZ: l.z + 0.28,
}));

const CITY_HYDRANT_COLLIDERS: AabbCollider[] = CITY_HYDRANT_DEFS.map((h) => ({
  minX: h.x - 0.28,
  maxX: h.x + 0.28,
  minY: 0,
  maxY: 0.98,
  minZ: h.z - 0.28,
  maxZ: h.z + 0.28,
}));

const CITY_BENCH_COLLIDERS: AabbCollider[] = CITY_BENCH_DEFS.map((b) => {
  const sideways = Math.abs(Math.sin(b.yaw ?? 0)) > 0.7;
  const hw = sideways ? 0.48 : 1.15;
  const hd = sideways ? 1.15 : 0.48;
  return {
    minX: b.x - hw,
    maxX: b.x + hw,
    minY: 0,
    maxY: 0.88,
    minZ: b.z - hd,
    maxZ: b.z + hd,
  };
});

const CITY_TREE_COLLIDERS: AabbCollider[] = CITY_TREE_DEFS.map((t) => ({
  minX: t.x - 0.42 * t.scale,
  maxX: t.x + 0.42 * t.scale,
  minY: 0,
  maxY: 3.4 * t.scale,
  minZ: t.z - 0.42 * t.scale,
  maxZ: t.z + 0.42 * t.scale,
}));

export const CITY_MAP_OBSTACLE_COLLIDERS: ReadonlyArray<AabbCollider> = [
  ...CITY_BUILDING_COLLIDERS,
  ...CITY_LAMP_COLLIDERS,
  ...CITY_HYDRANT_COLLIDERS,
  ...CITY_BENCH_COLLIDERS,
  ...CITY_TREE_COLLIDERS,
];

// ============================================================================
// PvP Coliseum Map ('pvp') — Large Multi-Point PvP Arena (1v1, Team Battle, FFA)
// ============================================================================

export const PVP_MAP_HALF_INNER = 68;
export const PVP_MAP_WALL_THICKNESS = 1.8;
export const PVP_MAP_WALL_HEIGHT = 5.4;
export const PVP_MAP_HALF_OUTER = PVP_MAP_HALF_INNER + PVP_MAP_WALL_THICKNESS;

export interface PvpSpawnPoint {
  x: number;
  z: number;
  facingYaw: number;
}

export const PVP_MAP_TEAM_A_SPAWNS: ReadonlyArray<PvpSpawnPoint> = [
  { x: 0, z: 54, facingYaw: 0 },
  { x: -6.5, z: 54, facingYaw: 0 },
  { x: 6.5, z: 54, facingYaw: 0 },
  { x: -12.5, z: 56, facingYaw: 0 },
];

export const PVP_MAP_TEAM_B_SPAWNS: ReadonlyArray<PvpSpawnPoint> = [
  { x: 0, z: -54, facingYaw: Math.PI },
  { x: -6.5, z: -54, facingYaw: Math.PI },
  { x: 6.5, z: -54, facingYaw: Math.PI },
  { x: 12.5, z: -56, facingYaw: Math.PI },
];

export const PVP_MAP_FFA_SPAWNS: ReadonlyArray<PvpSpawnPoint> = [
  { x: 0, z: 54, facingYaw: 0 },
  { x: 0, z: -54, facingYaw: Math.PI },
  { x: 54, z: 0, facingYaw: Math.PI * 0.5 },
  { x: -54, z: 0, facingYaw: -Math.PI * 0.5 },
  { x: -42, z: -42, facingYaw: -Math.PI * 0.75 },
  { x: 42, z: -42, facingYaw: Math.PI * 0.75 },
  { x: -42, z: 42, facingYaw: -Math.PI * 0.25 },
  { x: 42, z: 42, facingYaw: Math.PI * 0.25 },
];

const PW = PVP_MAP_HALF_INNER;
const PT = PVP_MAP_WALL_THICKNESS;
const PH = PVP_MAP_WALL_HEIGHT;

export const PVP_MAP_BOXES: ReadonlyArray<TestMapBoxDef> = [
  // 4 Perimeter Walls
  { x: 0, y: 0, z: -(PW + PT * 0.5), w: PW * 2 + PT * 2, h: PH, d: PT, kind: 'wall' },
  { x: 0, y: 0, z: PW + PT * 0.5, w: PW * 2 + PT * 2, h: PH, d: PT, kind: 'wall' },
  { x: -(PW + PT * 0.5), y: 0, z: 0, w: PT, h: PH, d: PW * 2, kind: 'wall' },
  { x: PW + PT * 0.5, y: 0, z: 0, w: PT, h: PH, d: PW * 2, kind: 'wall' },

  // South Team Base Deck (Team A) & Defensive Front Wall
  { x: 0, y: 0, z: 54, w: 30, h: 1.2, d: 14, kind: 'platform', color: '#244A8A' },
  { x: -8.5, y: 1.2, z: 47.6, w: 7, h: 2.2, d: 1.6, kind: 'block', color: '#2D5DB0' },
  { x: 8.5, y: 1.2, z: 47.6, w: 7, h: 2.2, d: 1.6, kind: 'block', color: '#2D5DB0' },

  // North Team Base Deck (Team B) & Defensive Front Wall
  { x: 0, y: 0, z: -54, w: 30, h: 1.2, d: 14, kind: 'platform', color: '#7D283A' },
  { x: -8.5, y: 1.2, z: -47.6, w: 7, h: 2.2, d: 1.6, kind: 'block', color: '#A3334B' },
  { x: 8.5, y: 1.2, z: -47.6, w: 7, h: 2.2, d: 1.6, kind: 'block', color: '#A3334B' },

  // Central Elevated Citadel Platform (4-way ramps)
  { x: 0, y: 0, z: 0, w: 18, h: 2.2, d: 18, kind: 'platform' },
  // 4 Center Citadel Corner Pillars (tactical cover & sightline breaks)
  { x: -6.5, y: 2.2, z: -6.5, w: 2.4, h: 3.4, d: 2.4, kind: 'block', color: '#334E82' },
  { x: 6.5, y: 2.2, z: -6.5, w: 2.4, h: 3.4, d: 2.4, kind: 'block', color: '#334E82' },
  { x: -6.5, y: 2.2, z: 6.5, w: 2.4, h: 3.4, d: 2.4, kind: 'block', color: '#334E82' },
  { x: 6.5, y: 2.2, z: 6.5, w: 2.4, h: 3.4, d: 2.4, kind: 'block', color: '#334E82' },

  // West & East Flanking Platforms
  { x: -34, y: 0, z: 0, w: 12, h: 2.0, d: 20, kind: 'platform' },
  { x: 34, y: 0, z: 0, w: 12, h: 2.0, d: 20, kind: 'platform' },

  // Mid-Arena Tactical Cover Pillars & Bastions (prevents spawn camping, creates lanes)
  { x: -19, y: 0, z: 24, w: 4.5, h: 3.4, d: 4.5, kind: 'block', color: '#29406E' },
  { x: 19, y: 0, z: 24, w: 4.5, h: 3.4, d: 4.5, kind: 'block', color: '#29406E' },
  { x: -19, y: 0, z: -24, w: 4.5, h: 3.4, d: 4.5, kind: 'block', color: '#29406E' },
  { x: 19, y: 0, z: -24, w: 4.5, h: 3.4, d: 4.5, kind: 'block', color: '#29406E' },

  { x: 0, y: 0, z: 28, w: 9, h: 2.6, d: 2.4, kind: 'block', color: '#3A5894' },
  { x: 0, y: 0, z: -28, w: 9, h: 2.6, d: 2.4, kind: 'block', color: '#3A5894' },

  // Outer Quadrant Monoliths & Cover Walls
  { x: -46, y: 0, z: -34, w: 6, h: 4.2, d: 6, kind: 'block', color: '#243860' },
  { x: 46, y: 0, z: -34, w: 6, h: 4.2, d: 6, kind: 'block', color: '#243860' },
  { x: -46, y: 0, z: 34, w: 6, h: 4.2, d: 6, kind: 'block', color: '#243860' },
  { x: 46, y: 0, z: 34, w: 6, h: 4.2, d: 6, kind: 'block', color: '#243860' },

  { x: -53, y: 0, z: 12, w: 3.2, h: 2.8, d: 8, kind: 'block', color: '#2E4678' },
  { x: -53, y: 0, z: -12, w: 3.2, h: 2.8, d: 8, kind: 'block', color: '#2E4678' },
  { x: 53, y: 0, z: 12, w: 3.2, h: 2.8, d: 8, kind: 'block', color: '#2E4678' },
  { x: 53, y: 0, z: -12, w: 3.2, h: 2.8, d: 8, kind: 'block', color: '#2E4678' },
];

export const PVP_MAP_RAMPS: ReadonlyArray<TestMapRampDef> = [
  // Team A Base Front Center Ramp
  { minX: -4.2, maxX: 4.2, minZ: 41.5, maxZ: 47, baseY: 0, topY: 1.2, slopeAxis: 'z+' },
  // Team B Base Front Center Ramp
  { minX: -4.2, maxX: 4.2, minZ: -47, maxZ: -41.5, baseY: 0, topY: 1.2, slopeAxis: 'z-' },
  // Center Citadel 4-Way Ramps
  { minX: -3.5, maxX: 3.5, minZ: -15.5, maxZ: -9, baseY: 0, topY: 2.2, slopeAxis: 'z+' },
  { minX: -3.5, maxX: 3.5, minZ: 9, maxZ: 15.5, baseY: 0, topY: 2.2, slopeAxis: 'z-' },
  { minX: -15.5, maxX: -9, minZ: -3.5, maxZ: 3.5, baseY: 0, topY: 2.2, slopeAxis: 'x+' },
  { minX: 9, maxX: 15.5, minZ: -3.5, maxZ: 3.5, baseY: 0, topY: 2.2, slopeAxis: 'x-' },
  // West Flanking Platform Ramps
  { minX: -37, maxX: -31, minZ: -16, maxZ: -10, baseY: 0, topY: 2.0, slopeAxis: 'z+' },
  { minX: -37, maxX: -31, minZ: 10, maxZ: 16, baseY: 0, topY: 2.0, slopeAxis: 'z-' },
  // East Flanking Platform Ramps
  { minX: 31, maxX: 37, minZ: -16, maxZ: -10, baseY: 0, topY: 2.0, slopeAxis: 'z+' },
  { minX: 31, maxX: 37, minZ: 10, maxZ: 16, baseY: 0, topY: 2.0, slopeAxis: 'z-' },
];

export const PVP_MAP_OBSTACLE_COLLIDERS: ReadonlyArray<AabbCollider> = PVP_MAP_BOXES.map(
  (b) => ({
    minX: b.x - b.w * 0.5,
    maxX: b.x + b.w * 0.5,
    minY: b.y,
    maxY: b.y + b.h,
    minZ: b.z - b.d * 0.5,
    maxZ: b.z + b.d * 0.5,
  }),
);


