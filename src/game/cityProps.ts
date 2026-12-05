import * as THREE from 'three';
import {
  createCityBuildingFacadeTextures,
  createGroundAoDecalTexture,
} from './cartoonEnvironment';
import {
  CITY_BENCH_DEFS,
  CITY_HYDRANT_DEFS,
  CITY_LAMP_DEFS,
  CITY_MANHOLE_DEFS,
  CITY_MAP_BUILDINGS,
  CITY_MOUNTAIN_DEFS,
  CITY_TREE_DEFS,
  type CityPropPointDef,
} from './maps';
import type { CombatTargetProbe } from './scarletWitchAbilities';

export interface CityInteractivePropDescriptor {
  id: string;
  kind: 'lamp' | 'hydrant';
  x: number;
  z: number;
  group: THREE.Group;
  bulbMat?: THREE.MeshStandardMaterial;
  capMesh?: THREE.Mesh;
}

export interface CitySceneryBuildOptions {
  scene: THREE.Scene;
  maxAniso: number;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  textures: THREE.Texture[];
  roofCapMat: THREE.MeshStandardMaterial;
  skirtMat: THREE.MeshStandardMaterial;
  aoDecalMat: THREE.MeshBasicMaterial;
  collectInteractive?: boolean;
}

/**
 * Builds the organized cartoon buildings, distant ocean mountain islands, benches,
 * manholes, park trees, lampposts, and fire hydrants for City Plaza.
 * Shared identically by GameEngine and mapPreviewRenderer.
 */
export function buildCitySceneryMeshes(
  opts: CitySceneryBuildOptions,
): CityInteractivePropDescriptor[] {
  const {
    scene,
    maxAniso,
    geometries,
    materials,
    textures,
    roofCapMat,
    skirtMat,
    aoDecalMat,
    collectInteractive = false,
  } = opts;

  const interactive: CityInteractivePropDescriptor[] = [];

  // 1. Buildings (32 organized buildings with cartoon facades, caps & AC roof units)
  const palettes: ReadonlyArray<[string, string]> = [
    ['#F2D6A8', '#C6A678'], // Warm Sandstone
    ['#82BCE8', '#568BB8'], // Sky Blue
    ['#E88F7A', '#B86655'], // Terracotta Coral
    ['#8ED1AB', '#5D9B78'], // Mint Sage
  ];
  const facadeSets = palettes.map(([wallHex, trimHex]) =>
    createCityBuildingFacadeTextures(maxAniso, wallHex, trimHex),
  );
  for (const fs of facadeSets) {
    textures.push(fs.map, fs.roughnessMap);
  }

  const acGeo = new THREE.BoxGeometry(2.2, 0.85, 1.8);
  const acMat = new THREE.MeshStandardMaterial({
    color: '#9BA8BC',
    roughness: 0.65,
    metalness: 0.2,
  });
  geometries.push(acGeo);
  materials.push(acMat);

  for (let i = 0; i < CITY_MAP_BUILDINGS.length; i++) {
    const b = CITY_MAP_BUILDINGS[i];
    const fSet = facadeSets[b.paletteIndex];
    const uTiles = Math.max(1, Math.round(Math.max(b.w, b.d) / 5.5));
    const vTiles = Math.max(1, Math.round(b.h / 4.5));

    const sideMap = fSet.map.clone();
    sideMap.repeat.set(uTiles, vTiles);
    sideMap.needsUpdate = true;

    const sideRough = fSet.roughnessMap.clone();
    sideRough.repeat.set(uTiles, vTiles);
    sideRough.needsUpdate = true;
    textures.push(sideMap, sideRough);

    const wallMat = new THREE.MeshStandardMaterial({
      map: sideMap,
      roughnessMap: sideRough,
      roughness: 0.92,
      metalness: 0.1,
      envMapIntensity: 0.72,
    });
    materials.push(wallMat);

    const bGeo = new THREE.BoxGeometry(b.w, b.h, b.d);
    const capGeo = new THREE.BoxGeometry(b.w + 0.36, 0.35, b.d + 0.36);
    const aoGeo = new THREE.PlaneGeometry(b.w + 1.8, b.d + 1.8);
    aoGeo.rotateX(-Math.PI / 2);
    geometries.push(bGeo, capGeo, aoGeo);

    const bMesh = new THREE.Mesh(bGeo, [
      wallMat,
      wallMat,
      roofCapMat,
      skirtMat,
      wallMat,
      wallMat,
    ]);
    bMesh.position.set(b.x, b.h * 0.5, b.z);
    bMesh.castShadow = true;
    bMesh.receiveShadow = true;
    scene.add(bMesh);

    const capMesh = new THREE.Mesh(capGeo, roofCapMat);
    capMesh.position.set(b.x, b.h + 0.175, b.z);
    capMesh.castShadow = false;
    capMesh.receiveShadow = true;
    scene.add(capMesh);

    if (b.h >= 17) {
      const acMesh = new THREE.Mesh(acGeo, acMat);
      const offsetSign = i % 2 === 0 ? 1 : -1;
      acMesh.position.set(
        b.x + offsetSign * (b.w * 0.2),
        b.h + 0.75,
        b.z - offsetSign * (b.d * 0.18),
      );
      scene.add(acMesh);
    }

    const aoDecal = new THREE.Mesh(aoGeo, aoDecalMat);
    aoDecal.position.set(b.x, 0.01, b.z);
    scene.add(aoDecal);
  }

  // 2. Distant Cartoon Ocean Mountains & Coastal Islets
  const shoalGeo = new THREE.CylinderGeometry(1.0, 1.12, 0.45, 16);
  const footGeo = new THREE.ConeGeometry(0.92, 0.55, 8);
  const peakGeo = new THREE.ConeGeometry(0.68, 1.0, 7);
  const subPeakGeo = new THREE.ConeGeometry(0.46, 0.72, 7);
  const snowCapGeo = new THREE.ConeGeometry(0.24, 0.34, 7);
  geometries.push(shoalGeo, footGeo, peakGeo, subPeakGeo, snowCapGeo);

  const shoalMat = new THREE.MeshStandardMaterial({
    color: '#EBD399',
    roughness: 0.9,
    metalness: 0.02,
  });
  const foothillMats = [
    new THREE.MeshStandardMaterial({ color: '#5AB65C', roughness: 0.88, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: '#4EA452', roughness: 0.88, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: '#68C262', roughness: 0.88, flatShading: true }),
  ];
  const rockMats = [
    new THREE.MeshStandardMaterial({ color: '#5E6E8A', roughness: 0.84, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: '#6D7E9A', roughness: 0.84, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: '#52627C', roughness: 0.84, flatShading: true }),
  ];
  const snowMat = new THREE.MeshStandardMaterial({
    color: '#F4F8FF',
    roughness: 0.7,
    flatShading: true,
  });
  materials.push(shoalMat, ...foothillMats, ...rockMats, snowMat);

  for (const m of CITY_MOUNTAIN_DEFS) {
    const group = new THREE.Group();
    group.position.set(m.x, -0.35, m.z);
    group.rotation.y = m.yaw;

    const shoal = new THREE.Mesh(shoalGeo, shoalMat);
    shoal.scale.set(m.radius * 1.12, 1, m.radius * 1.02);
    shoal.position.y = 0.22;
    group.add(shoal);

    const foothill = new THREE.Mesh(footGeo, foothillMats[m.variant]);
    foothill.scale.set(m.radius, m.height * 0.48, m.radius * 0.92);
    foothill.position.y = m.height * 0.22;
    group.add(foothill);

    const mainPeak = new THREE.Mesh(peakGeo, rockMats[m.variant]);
    mainPeak.scale.set(m.radius * 0.92, m.height, m.radius * 0.88);
    mainPeak.position.set(-m.radius * 0.06, m.height * 0.5, 0);
    group.add(mainPeak);

    const snowCap = new THREE.Mesh(snowCapGeo, snowMat);
    snowCap.scale.set(m.radius * 0.86, m.height, m.radius * 0.82);
    snowCap.position.set(-m.radius * 0.06, m.height * 0.84, 0);
    group.add(snowCap);

    const sidePeak = new THREE.Mesh(subPeakGeo, rockMats[(m.variant + 1) % 3]);
    sidePeak.scale.set(m.radius * 0.78, m.height * 0.82, m.radius * 0.78);
    sidePeak.position.set(m.radius * 0.36, m.height * 0.34, m.radius * 0.12);
    group.add(sidePeak);

    scene.add(group);
  }

  // 3. Cartoon Park & Lawn Trees
  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.34, 2.0, 8);
  const foliageBotGeo = new THREE.IcosahedronGeometry(1.35, 1);
  const foliageTopGeo = new THREE.IcosahedronGeometry(1.02, 1);
  const treeAoGeo = new THREE.PlaneGeometry(2.6, 2.6);
  treeAoGeo.rotateX(-Math.PI / 2);
  geometries.push(trunkGeo, foliageBotGeo, foliageTopGeo, treeAoGeo);

  const trunkMat = new THREE.MeshStandardMaterial({
    color: '#8B5A3C',
    roughness: 0.9,
  });
  const treeLeafMats = [
    new THREE.MeshStandardMaterial({ color: '#45AD4B', roughness: 0.78, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: '#58BE55', roughness: 0.78, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: '#3B9C4C', roughness: 0.78, flatShading: true }),
  ];
  materials.push(trunkMat, ...treeLeafMats);

  for (const t of CITY_TREE_DEFS) {
    const tGroup = new THREE.Group();
    tGroup.position.set(t.x, 0, t.z);
    tGroup.scale.setScalar(t.scale);

    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 1.0;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tGroup.add(trunk);

    const leafMat = treeLeafMats[t.tintIndex];
    const botCrown = new THREE.Mesh(foliageBotGeo, leafMat);
    botCrown.position.y = 2.65;
    botCrown.castShadow = true;
    botCrown.receiveShadow = true;
    tGroup.add(botCrown);

    const topCrown = new THREE.Mesh(foliageTopGeo, leafMat);
    topCrown.position.set(0.18, 3.65, -0.14);
    topCrown.castShadow = true;
    tGroup.add(topCrown);

    scene.add(tGroup);

    const ao = new THREE.Mesh(treeAoGeo, aoDecalMat);
    ao.position.set(t.x, 0.01, t.z);
    ao.scale.setScalar(t.scale);
    scene.add(ao);
  }

  // 4. Stylized Cartoon Benches ("bancos")
  const benchLegGeo = new THREE.BoxGeometry(0.14, 0.42, 0.58);
  const benchSeatGeo = new THREE.BoxGeometry(2.0, 0.1, 0.62);
  const benchBackGeo = new THREE.BoxGeometry(2.0, 0.42, 0.1);
  const benchArmGeo = new THREE.BoxGeometry(0.1, 0.22, 0.58);
  const benchAoGeo = new THREE.PlaneGeometry(2.4, 1.1);
  benchAoGeo.rotateX(-Math.PI / 2);
  geometries.push(benchLegGeo, benchSeatGeo, benchBackGeo, benchArmGeo, benchAoGeo);

  const benchIronMat = new THREE.MeshStandardMaterial({
    color: '#2B3445',
    roughness: 0.45,
    metalness: 0.55,
  });
  const benchWoodMat = new THREE.MeshStandardMaterial({
    color: '#C68249',
    roughness: 0.72,
    metalness: 0.05,
  });
  materials.push(benchIronMat, benchWoodMat);

  for (const b of CITY_BENCH_DEFS) {
    const bGroup = new THREE.Group();
    bGroup.position.set(b.x, 0, b.z);
    bGroup.rotation.y = b.yaw ?? 0;

    const legL = new THREE.Mesh(benchLegGeo, benchIronMat);
    legL.position.set(-0.82, 0.21, 0);
    legL.castShadow = true;
    bGroup.add(legL);

    const legR = new THREE.Mesh(benchLegGeo, benchIronMat);
    legR.position.set(0.82, 0.21, 0);
    legR.castShadow = true;
    bGroup.add(legR);

    const seat = new THREE.Mesh(benchSeatGeo, benchWoodMat);
    seat.position.set(0, 0.44, 0.04);
    seat.castShadow = true;
    seat.receiveShadow = true;
    bGroup.add(seat);

    const back = new THREE.Mesh(benchBackGeo, benchWoodMat);
    back.position.set(0, 0.72, -0.24);
    back.rotation.x = -0.14;
    back.castShadow = true;
    bGroup.add(back);

    const armL = new THREE.Mesh(benchArmGeo, benchIronMat);
    armL.position.set(-0.92, 0.56, 0.02);
    bGroup.add(armL);

    const armR = new THREE.Mesh(benchArmGeo, benchIronMat);
    armR.position.set(0.92, 0.56, 0.02);
    bGroup.add(armR);

    scene.add(bGroup);

    const ao = new THREE.Mesh(benchAoGeo, aoDecalMat);
    ao.position.set(b.x, 0.01, b.z);
    ao.rotation.y = b.yaw ?? 0;
    scene.add(ao);
  }

  // 5. Flush Street Manhole Covers ("bueiros")
  const manholeRimGeo = new THREE.CylinderGeometry(0.82, 0.86, 0.045, 16);
  const manholeLidGeo = new THREE.CylinderGeometry(0.68, 0.68, 0.055, 16);
  const manholeBarGeo = new THREE.BoxGeometry(1.06, 0.06, 0.1);
  geometries.push(manholeRimGeo, manholeLidGeo, manholeBarGeo);

  const manholeRimMat = new THREE.MeshStandardMaterial({
    color: '#465063',
    roughness: 0.6,
    metalness: 0.55,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const manholeLidMat = new THREE.MeshStandardMaterial({
    color: '#637086',
    roughness: 0.52,
    metalness: 0.6,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  materials.push(manholeRimMat, manholeLidMat);

  for (const m of CITY_MANHOLE_DEFS) {
    const mGroup = new THREE.Group();
    mGroup.position.set(m.x, 0.01, m.z);

    const rim = new THREE.Mesh(manholeRimGeo, manholeRimMat);
    rim.receiveShadow = true;
    mGroup.add(rim);

    const lid = new THREE.Mesh(manholeLidGeo, manholeLidMat);
    lid.receiveShadow = true;
    mGroup.add(lid);

    const barA = new THREE.Mesh(manholeBarGeo, manholeRimMat);
    barA.position.z = -0.18;
    mGroup.add(barA);

    const barB = new THREE.Mesh(manholeBarGeo, manholeRimMat);
    barB.position.z = 0.18;
    mGroup.add(barB);

    scene.add(mGroup);
  }

  // 6. Interactive Lampposts ("postes")
  const lampBaseGeo = new THREE.CylinderGeometry(0.24, 0.3, 0.5, 10);
  const lampPoleGeo = new THREE.CylinderGeometry(0.09, 0.13, 3.45, 10);
  const lampArmGeo = new THREE.BoxGeometry(0.12, 0.12, 0.72);
  const lampHoodGeo = new THREE.ConeGeometry(0.32, 0.24, 8);
  const lampBulbGeo = new THREE.SphereGeometry(0.18, 10, 8);
  const propAoGeo = new THREE.PlaneGeometry(1.1, 1.1);
  propAoGeo.rotateX(-Math.PI / 2);
  geometries.push(lampBaseGeo, lampPoleGeo, lampArmGeo, lampHoodGeo, lampBulbGeo, propAoGeo);

  const lampMetalMat = new THREE.MeshStandardMaterial({
    color: '#2A3548',
    roughness: 0.42,
    metalness: 0.62,
  });
  const lampHoodMat = new THREE.MeshStandardMaterial({
    color: '#1F2838',
    roughness: 0.48,
    metalness: 0.58,
  });
  const sharedLampBulbMat = collectInteractive
    ? null
    : new THREE.MeshStandardMaterial({
        color: '#FFF4C2',
        emissive: '#FFCC55',
        emissiveIntensity: 0.85,
        roughness: 0.25,
      });
  materials.push(lampMetalMat, lampHoodMat);
  if (sharedLampBulbMat) materials.push(sharedLampBulbMat);

  for (const l of CITY_LAMP_DEFS) {
    const lGroup = new THREE.Group();
    lGroup.position.set(l.x, 0, l.z);
    lGroup.rotation.y = l.yaw ?? 0;

    const base = new THREE.Mesh(lampBaseGeo, lampMetalMat);
    base.position.y = 0.25;
    base.castShadow = true;
    lGroup.add(base);

    const pole = new THREE.Mesh(lampPoleGeo, lampMetalMat);
    pole.position.y = 2.15;
    pole.castShadow = true;
    lGroup.add(pole);

    const arm = new THREE.Mesh(lampArmGeo, lampMetalMat);
    arm.position.set(0, 3.85, 0.26);
    lGroup.add(arm);

    const hood = new THREE.Mesh(lampHoodGeo, lampHoodMat);
    hood.position.set(0, 3.78, 0.54);
    lGroup.add(hood);

    const bulbMat =
      sharedLampBulbMat ??
      new THREE.MeshStandardMaterial({
        color: '#FFF4C2',
        emissive: '#FFCC55',
        emissiveIntensity: 0.85,
        roughness: 0.25,
      });
    if (!sharedLampBulbMat) {
      materials.push(bulbMat);
    }

    const bulb = new THREE.Mesh(lampBulbGeo, bulbMat);
    bulb.position.set(0, 3.63, 0.54);
    lGroup.add(bulb);

    scene.add(lGroup);

    const ao = new THREE.Mesh(propAoGeo, aoDecalMat);
    ao.position.set(l.x, 0.01, l.z);
    scene.add(ao);

    if (collectInteractive) {
      interactive.push({
        id: l.id,
        kind: 'lamp',
        x: l.x,
        z: l.z,
        group: lGroup,
        bulbMat,
      });
    }
  }

  // 7. Interactive Fire Hydrants ("hidrantes")
  const hydBaseGeo = new THREE.CylinderGeometry(0.24, 0.28, 0.14, 10);
  const hydBodyGeo = new THREE.CylinderGeometry(0.18, 0.2, 0.62, 10);
  const hydDomeGeo = new THREE.SphereGeometry(0.19, 10, 8);
  const hydNozzleGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.5, 8);
  hydNozzleGeo.rotateZ(Math.PI * 0.5);
  const hydCapGeo = new THREE.CylinderGeometry(0.075, 0.09, 0.14, 8);
  geometries.push(hydBaseGeo, hydBodyGeo, hydDomeGeo, hydNozzleGeo, hydCapGeo);

  const hydRedMat = new THREE.MeshStandardMaterial({
    color: '#E53935',
    roughness: 0.36,
    metalness: 0.28,
  });
  const hydTrimMat = new THREE.MeshStandardMaterial({
    color: '#D7E2EE',
    roughness: 0.35,
    metalness: 0.65,
  });
  materials.push(hydRedMat, hydTrimMat);

  for (const h of CITY_HYDRANT_DEFS) {
    const hGroup = new THREE.Group();
    hGroup.position.set(h.x, 0, h.z);

    const base = new THREE.Mesh(hydBaseGeo, hydRedMat);
    base.position.y = 0.07;
    base.castShadow = true;
    hGroup.add(base);

    const body = new THREE.Mesh(hydBodyGeo, hydRedMat);
    body.position.y = 0.44;
    body.castShadow = true;
    hGroup.add(body);

    const dome = new THREE.Mesh(hydDomeGeo, hydRedMat);
    dome.position.y = 0.75;
    dome.castShadow = true;
    hGroup.add(dome);

    const nozzles = new THREE.Mesh(hydNozzleGeo, hydTrimMat);
    nozzles.position.y = 0.58;
    hGroup.add(nozzles);

    const cap = new THREE.Mesh(hydCapGeo, hydTrimMat);
    cap.position.y = 0.94;
    hGroup.add(cap);

    scene.add(hGroup);

    const ao = new THREE.Mesh(propAoGeo, aoDecalMat);
    ao.position.set(h.x, 0.01, h.z);
    scene.add(ao);

    if (collectInteractive) {
      interactive.push({
        id: h.id,
        kind: 'hydrant',
        x: h.x,
        z: h.z,
        group: hGroup,
        capMesh: cap,
      });
    }
  }

  return interactive;
}

// ============================================================================
// Interactive Lamppost (Fire Hazard) & Hydrant (Water Geyser + Knockback)
// ============================================================================

const LAMP_FIRE_DURATION_SEC = 6.0;
const HYDRANT_WATER_DURATION_SEC = 5.5;
const PROP_RETRIGGER_LOCK_SEC = 0.45;
const HAZARD_TICK_SEC = 0.45;
const FIRE_HAZARD_RADIUS = 3.2;
const WATER_HAZARD_RADIUS = 3.6;
const FIRE_DAMAGE_PER_TICK = 10;
const WATER_DAMAGE_PER_TICK = 12;

interface PropRuntimeState {
  id: string;
  targetId: string;
  kind: 'lamp' | 'hydrant';
  x: number;
  z: number;
  probe: CombatTargetProbe;
  desc: CityInteractivePropDescriptor;
  activeTimer: number;
  tickTimer: number;
  retriggerLock: number;
  triggeredByLocal: boolean;
  fxSlots: ActivePropFx[];
}

interface ActivePropFx {
  kind: 'lamp' | 'hydrant';
  prop: PropRuntimeState;
  group: THREE.Group;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  coreA: THREE.Mesh;
  coreB: THREE.Mesh;
  jetMesh: THREE.Mesh;
  droplets: THREE.Mesh[];
  phaseSeeds: Float32Array;
}

export interface CityPropHazardUpdateOptions {
  playerPos: THREE.Vector3;
  playerAlive: boolean;
  multiplayerControlled: boolean;
  onDamagePlayer: (amount: number, hitDir: THREE.Vector3, kind: 'lamp' | 'hydrant') => void;
  onKnockbackPlayer: (kx: number, ky: number, kz: number) => void;
  onBurnPlayer?: (durationSec: number, dps: number) => void;
  npcProbes: ReadonlyArray<CombatTargetProbe>;
  onDamageNpc: (
    targetId: string,
    amount: number,
    hitDir: THREE.Vector3,
    ragdollSec: number,
    knockback?: THREE.Vector3,
    burnSec?: number,
  ) => void;
  aiProbes: ReadonlyArray<CombatTargetProbe>;
  onDamageAi: (
    targetId: string,
    amount: number,
    hitDir: THREE.Vector3,
    ragdollSec: number,
    knockback?: THREE.Vector3,
    burnSec?: number,
  ) => void;
}

export class CityInteractivePropsSystem {
  public readonly group = new THREE.Group();
  private readonly props: PropRuntimeState[] = [];
  private readonly propByTargetId = new Map<string, PropRuntimeState>();
  private readonly propByRawId = new Map<string, PropRuntimeState>();
  private readonly cachedProbes: CombatTargetProbe[] = [];

  private readonly ownedGeos: THREE.BufferGeometry[] = [];
  private readonly ownedMats: THREE.Material[] = [];
  private readonly ownedTexs: THREE.Texture[] = [];

  private readonly firePool: ActivePropFx[] = [];
  private readonly waterPool: ActivePropFx[] = [];
  private readonly activeFx: ActivePropFx[] = [];

  private readonly fireOuterMat: THREE.MeshBasicMaterial;
  private readonly fireInnerMat: THREE.MeshBasicMaterial;
  private readonly fireEmberMat: THREE.MeshBasicMaterial;
  private readonly waterJetMat: THREE.MeshBasicMaterial;
  private readonly waterFoamMat: THREE.MeshBasicMaterial;
  private readonly waterDropMat: THREE.MeshBasicMaterial;

  private readonly hazardRingTex: THREE.CanvasTexture;
  private readonly _dir = new THREE.Vector3();
  private readonly _knock = new THREE.Vector3();

  private onLocalTriggered?: (propId: string, kind: 'lamp' | 'hydrant', x: number, z: number) => void;
  private animTime = 0;

  constructor(
    descriptors: ReadonlyArray<CityInteractivePropDescriptor>,
    onLocalTriggered?: (propId: string, kind: 'lamp' | 'hydrant', x: number, z: number) => void,
  ) {
    this.onLocalTriggered = onLocalTriggered;

    // Stylized hazard floor ring texture
    const ringCanvas = document.createElement('canvas');
    ringCanvas.width = 128;
    ringCanvas.height = 128;
    const rCtx = ringCanvas.getContext('2d')!;
    const grad = rCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
    grad.addColorStop(0.0, 'rgba(255,255,255,0.55)');
    grad.addColorStop(0.7, 'rgba(255,255,255,0.28)');
    grad.addColorStop(0.9, 'rgba(255,255,255,0.75)');
    grad.addColorStop(1.0, 'rgba(255,255,255,0)');
    rCtx.fillStyle = grad;
    rCtx.fillRect(0, 0, 128, 128);
    this.hazardRingTex = new THREE.CanvasTexture(ringCanvas);
    this.hazardRingTex.colorSpace = THREE.SRGBColorSpace;
    this.ownedTexs.push(this.hazardRingTex);

    // Shared VFX geometries & materials
    const ringGeo = new THREE.PlaneGeometry(2, 2);
    ringGeo.rotateX(-Math.PI / 2);
    const flameConeGeo = new THREE.ConeGeometry(0.95, 2.3, 8);
    flameConeGeo.translate(0, 1.15, 0);
    const emberGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
    const waterJetGeo = new THREE.CylinderGeometry(0.26, 0.42, 4.4, 10, 1, true);
    waterJetGeo.translate(0, 2.2, 0);
    const waterCapGeo = new THREE.ConeGeometry(1.15, 1.0, 10);
    const waterDropGeo = new THREE.BoxGeometry(0.24, 0.28, 0.24);
    this.ownedGeos.push(
      ringGeo,
      flameConeGeo,
      emberGeo,
      waterJetGeo,
      waterCapGeo,
      waterDropGeo,
    );

    this.fireOuterMat = new THREE.MeshBasicMaterial({
      color: '#FF5B1A',
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.fireInnerMat = new THREE.MeshBasicMaterial({
      color: '#FFE066',
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.fireEmberMat = new THREE.MeshBasicMaterial({
      color: '#FF9E2C',
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.waterJetMat = new THREE.MeshBasicMaterial({
      color: '#4CE0FF',
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.waterFoamMat = new THREE.MeshBasicMaterial({
      color: '#E6FAFF',
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    this.waterDropMat = new THREE.MeshBasicMaterial({
      color: '#7CEBFF',
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.ownedMats.push(
      this.fireOuterMat,
      this.fireInnerMat,
      this.fireEmberMat,
      this.waterJetMat,
      this.waterFoamMat,
      this.waterDropMat,
    );

    const createFxUnit = (kind: 'lamp' | 'hydrant'): ActivePropFx => {
      const fxGroup = new THREE.Group();
      fxGroup.visible = false;
      this.group.add(fxGroup);

      const ringMat = new THREE.MeshBasicMaterial({
        map: this.hazardRingTex,
        color: kind === 'lamp' ? '#FF5E1A' : '#35D4FF',
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
      this.ownedMats.push(ringMat);

      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.position.y = 0.04;
      const rScale = kind === 'lamp' ? FIRE_HAZARD_RADIUS : WATER_HAZARD_RADIUS;
      ringMesh.scale.setScalar(rScale);
      fxGroup.add(ringMesh);

      const coreA = new THREE.Mesh(
        kind === 'lamp' ? flameConeGeo : waterCapGeo,
        kind === 'lamp' ? this.fireOuterMat : this.waterFoamMat,
      );
      const coreB = new THREE.Mesh(
        kind === 'lamp' ? flameConeGeo : waterCapGeo,
        kind === 'lamp' ? this.fireInnerMat : this.waterFoamMat,
      );
      if (kind === 'lamp') {
        coreB.scale.set(0.62, 0.74, 0.62);
      } else {
        coreA.position.y = 4.1;
        coreA.rotation.x = Math.PI;
        coreB.position.y = 0.25;
        coreB.scale.set(1.15, 0.55, 1.15);
      }
      fxGroup.add(coreA, coreB);

      const jetMesh = new THREE.Mesh(
        kind === 'lamp' ? flameConeGeo : waterJetGeo,
        kind === 'lamp' ? this.fireOuterMat : this.waterJetMat,
      );
      if (kind === 'lamp') {
        jetMesh.position.y = 3.2;
        jetMesh.scale.set(0.55, 0.52, 0.55);
      } else {
        jetMesh.position.y = 0.65;
      }
      fxGroup.add(jetMesh);

      const droplets: THREE.Mesh[] = [];
      const phaseSeeds = new Float32Array(8);
      for (let i = 0; i < 8; i++) {
        phaseSeeds[i] = i / 8;
        const dm = new THREE.Mesh(
          kind === 'lamp' ? emberGeo : waterDropGeo,
          kind === 'lamp' ? this.fireEmberMat : this.waterDropMat,
        );
        fxGroup.add(dm);
        droplets.push(dm);
      }

      return {
        kind,
        prop: null as unknown as PropRuntimeState,
        group: fxGroup,
        ringMesh,
        ringMat,
        coreA,
        coreB,
        jetMesh,
        droplets,
        phaseSeeds,
      };
    };

    // Pre-allocate pooled VFX units (zero runtime heap allocations)
    for (let i = 0; i < 12; i++) this.firePool.push(createFxUnit('lamp'));
    for (let i = 0; i < 10; i++) this.waterPool.push(createFxUnit('hydrant'));

    for (const d of descriptors) {
      const targetId = `cityprop:${d.id}`;
      const state: PropRuntimeState = {
        id: d.id,
        targetId,
        kind: d.kind,
        x: d.x,
        z: d.z,
        probe: {
          id: targetId,
          position: new THREE.Vector3(d.x, 0, d.z),
          radius: d.kind === 'lamp' ? 0.72 : 0.85,
          height: d.kind === 'lamp' ? 4.0 : 1.35,
        },
        desc: d,
        activeTimer: 0,
        tickTimer: 0,
        retriggerLock: 0,
        triggeredByLocal: false,
        fxSlots: [],
      };
      this.props.push(state);
      this.propByTargetId.set(targetId, state);
      this.propByRawId.set(d.id, state);
      this.cachedProbes.push(state.probe);
    }
  }

  public getTargetProbes(): ReadonlyArray<CombatTargetProbe> {
    return this.cachedProbes;
  }

  public ownsTargetId(targetId: string): boolean {
    return targetId.startsWith('cityprop:') && this.propByTargetId.has(targetId);
  }

  public getPropHitPosition(targetId: string, out: THREE.Vector3): boolean {
    const p = this.propByTargetId.get(targetId);
    if (!p) return false;
    out.set(p.x, p.kind === 'lamp' ? 1.8 : 0.65, p.z);
    return true;
  }

  public triggerById(targetOrRawId: string, fromLocal = true): boolean {
    const prop =
      this.propByTargetId.get(targetOrRawId) ?? this.propByRawId.get(targetOrRawId);
    if (!prop) return false;
    return this.activateProp(prop, fromLocal);
  }

  public applyRemoteTrigger(propId: string): boolean {
    const prop = this.propByRawId.get(propId) ?? this.propByTargetId.get(propId);
    if (!prop) return false;
    return this.activateProp(prop, false);
  }

  public triggerInRadius(
    center: THREE.Vector3,
    radius: number,
    fromLocal = true,
  ): number {
    const effR = radius + 0.75;
    const rSq = effR * effR;
    let count = 0;
    for (let i = 0; i < this.props.length; i++) {
      const p = this.props[i];
      if (center.y > (p.kind === 'lamp' ? 5.5 : 3.2)) continue;
      const dx = p.x - center.x;
      const dz = p.z - center.z;
      if (dx * dx + dz * dz <= rSq) {
        if (this.activateProp(p, fromLocal)) {
          count += 1;
        }
      }
    }
    return count;
  }

  private activateProp(prop: PropRuntimeState, fromLocal: boolean): boolean {
    if (prop.retriggerLock > 0) return false;
    const wasInactive = prop.activeTimer <= 0;
    prop.retriggerLock = PROP_RETRIGGER_LOCK_SEC;
    prop.activeTimer =
      prop.kind === 'lamp' ? LAMP_FIRE_DURATION_SEC : HYDRANT_WATER_DURATION_SEC;
    if (wasInactive) {
      // Immediate first tick for crisp feedback
      prop.tickTimer = 0.02;
    }
    if (fromLocal) {
      prop.triggeredByLocal = true;
      this.onLocalTriggered?.(prop.id, prop.kind, prop.x, prop.z);
    }

    if (prop.fxSlots.length === 0) {
      const pool = prop.kind === 'lamp' ? this.firePool : this.waterPool;
      let unit = pool.pop();
      if (!unit) {
        // Recycle oldest matching active FX unit if pool exhausted
        for (let i = 0; i < this.activeFx.length; i++) {
          if (this.activeFx[i].kind === prop.kind) {
            unit = this.activeFx.splice(i, 1)[0];
            const prev = unit.prop;
            if (prev) {
              const idx = prev.fxSlots.indexOf(unit);
              if (idx >= 0) prev.fxSlots.splice(idx, 1);
            }
            break;
          }
        }
      }
      if (unit) {
        unit.prop = prop;
        unit.group.position.set(prop.x, 0, prop.z);
        unit.group.visible = true;
        prop.fxSlots.push(unit);
        this.activeFx.push(unit);
      }
    }
    return true;
  }

  private deactivateFxForProp(prop: PropRuntimeState): void {
    while (prop.fxSlots.length > 0) {
      const unit = prop.fxSlots.pop()!;
      unit.group.visible = false;
      const idx = this.activeFx.indexOf(unit);
      if (idx >= 0) this.activeFx.splice(idx, 1);
      if (unit.kind === 'lamp') this.firePool.push(unit);
      else this.waterPool.push(unit);
    }
    if (prop.desc.bulbMat) {
      prop.desc.bulbMat.emissive.setHex(0xffcc55);
      prop.desc.bulbMat.emissiveIntensity = 0.85;
    }
    if (prop.desc.capMesh) {
      prop.desc.capMesh.position.set(0, 0.94, 0);
      prop.desc.capMesh.rotation.set(0, 0, 0);
    }
    prop.triggeredByLocal = false;
  }

  public update(dt: number, opts: CityPropHazardUpdateOptions): void {
    this.animTime += dt;

    // 1. Update active prop timers & apply periodic fire / water hazards
    for (let i = 0; i < this.props.length; i++) {
      const p = this.props[i];
      if (p.retriggerLock > 0) {
        p.retriggerLock = Math.max(0, p.retriggerLock - dt);
      }
      if (p.activeTimer <= 0) continue;

      p.activeTimer = Math.max(0, p.activeTimer - dt);
      if (p.activeTimer <= 0) {
        this.deactivateFxForProp(p);
        continue;
      }

      if (p.desc.bulbMat) {
        p.desc.bulbMat.emissive.setHex(0xff5a1a);
        p.desc.bulbMat.emissiveIntensity = 1.6 + Math.sin(this.animTime * 22 + i) * 0.45;
      }
      if (p.desc.capMesh) {
        // Hydrant cap dancing near the top of the geyser
        p.desc.capMesh.position.set(
          Math.sin(this.animTime * 15 + i) * 0.14,
          4.1 + Math.sin(this.animTime * 19 + i) * 0.24,
          Math.cos(this.animTime * 13 + i) * 0.14,
        );
        p.desc.capMesh.rotation.y += dt * 9;
        p.desc.capMesh.rotation.x = Math.sin(this.animTime * 11) * 0.35;
      }

      p.tickTimer -= dt;
      if (p.tickTimer > 0) continue;
      p.tickTimer = HAZARD_TICK_SEC;

      const isFire = p.kind === 'lamp';
      const radius = isFire ? FIRE_HAZARD_RADIUS : WATER_HAZARD_RADIUS;
      const rSq = radius * radius;
      const maxVert = isFire ? 4.3 : 4.9;
      const dmg = isFire ? FIRE_DAMAGE_PER_TICK : WATER_DAMAGE_PER_TICK;

      // Damage + knockback local player
      if (opts.playerAlive && opts.playerPos.y <= maxVert) {
        const dx = opts.playerPos.x - p.x;
        const dz = opts.playerPos.z - p.z;
        const dSq = dx * dx + dz * dz;
        if (dSq <= rSq) {
          const dist = Math.max(0.05, Math.sqrt(dSq));
          this._dir.set(dx / dist, 0, dz / dist);
          if (dSq < 0.04) this._dir.set(0, 0, 1);
          opts.onDamagePlayer(dmg, this._dir, p.kind);
          if (isFire) {
            opts.onBurnPlayer?.(2.0, 4);
          } else {
            opts.onKnockbackPlayer(
              this._dir.x * 13.5,
              7.6,
              this._dir.z * 13.5,
            );
          }
        }
      }

      // In multiplayer, only the client that triggered this prop sends NPC/AI hits so damage doesn't multiply by N clients
      const allowNpcHazardDamage = !opts.multiplayerControlled || p.triggeredByLocal;
      if (!allowNpcHazardDamage) continue;

      for (let n = 0; n < opts.npcProbes.length; n++) {
        const probe = opts.npcProbes[n];
        if (probe.position.y > maxVert) continue;
        const dx = probe.position.x - p.x;
        const dz = probe.position.z - p.z;
        const dSq = dx * dx + dz * dz;
        if (dSq <= rSq) {
          const dist = Math.max(0.05, Math.sqrt(dSq));
          this._dir.set(dx / dist, 0, dz / dist);
          if (dSq < 0.04) this._dir.set(1, 0, 0);
          if (isFire) {
            opts.onDamageNpc(probe.id, dmg, this._dir, 0, undefined, 2.0);
          } else {
            this._knock.set(this._dir.x * 13.0, 7.2, this._dir.z * 13.0);
            opts.onDamageNpc(probe.id, dmg, this._dir, 0.9, this._knock);
          }
        }
      }

      for (let a = 0; a < opts.aiProbes.length; a++) {
        const probe = opts.aiProbes[a];
        if (probe.position.y > maxVert) continue;
        const dx = probe.position.x - p.x;
        const dz = probe.position.z - p.z;
        const dSq = dx * dx + dz * dz;
        if (dSq <= rSq) {
          const dist = Math.max(0.05, Math.sqrt(dSq));
          this._dir.set(dx / dist, 0, dz / dist);
          if (dSq < 0.04) this._dir.set(1, 0, 0);
          if (isFire) {
            opts.onDamageAi(probe.id, dmg, this._dir, 0, undefined, 2.0);
          } else {
            this._knock.set(this._dir.x * 13.0, 7.2, this._dir.z * 13.0);
            opts.onDamageAi(probe.id, dmg, this._dir, 0.9, this._knock);
          }
        }
      }
    }

    // 2. Animate pooled FX meshes (zero allocations)
    for (let i = 0; i < this.activeFx.length; i++) {
      const fx = this.activeFx[i];
      const fade = Math.min(1, fx.prop.activeTimer / 0.65);

      if (fx.kind === 'lamp') {
        const pulse = 1 + Math.sin(this.animTime * 18 + i) * 0.14;
        const ringPulse = 1 + Math.sin(this.animTime * 9 + i) * 0.05;
        fx.ringMesh.scale.setScalar(FIRE_HAZARD_RADIUS * ringPulse * fade);
        fx.ringMat.opacity = 0.62 * fade;

        fx.coreA.scale.set(1.05 * pulse * fade, (1.05 + Math.sin(this.animTime * 24) * 0.2) * fade, 1.05 * pulse * fade);
        fx.coreA.rotation.y += dt * 4.5;
        fx.coreB.scale.set(0.68 * pulse * fade, (0.8 + Math.cos(this.animTime * 26) * 0.16) * fade, 0.68 * pulse * fade);
        fx.coreB.rotation.y -= dt * 6.0;
        fx.jetMesh.scale.set(0.55 * pulse * fade, (0.55 + Math.sin(this.animTime * 21) * 0.14) * fade, 0.55 * pulse * fade);
        fx.jetMesh.rotation.y += dt * 5.2;

        for (let k = 0; k < fx.droplets.length; k++) {
          const t = (this.animTime * 1.45 + fx.phaseSeeds[k]) % 1;
          const ang = k * 0.785 + this.animTime * 2.2;
          const r = (0.35 + t * 1.85) * fade;
          const m = fx.droplets[k];
          m.position.set(Math.cos(ang) * r, 0.25 + t * 3.6, Math.sin(ang) * r);
          const s = (1 - t * 0.7) * fade;
          m.scale.setScalar(Math.max(0.01, s));
          m.rotation.set(this.animTime * 4, ang, this.animTime * 3);
        }
      } else {
        const pulse = 1 + Math.sin(this.animTime * 16 + i) * 0.08;
        const ringPulse = 1 + Math.sin(this.animTime * 11 + i) * 0.06;
        fx.ringMesh.scale.setScalar(WATER_HAZARD_RADIUS * ringPulse * fade);
        fx.ringMat.opacity = 0.64 * fade;

        fx.jetMesh.scale.set(pulse * fade, fade, pulse * fade);
        fx.jetMesh.rotation.y += dt * 8.5;

        fx.coreA.position.y = 4.25 * fade;
        fx.coreA.scale.set((1.15 + Math.sin(this.animTime * 20) * 0.14) * fade, 0.75 * fade, (1.15 + Math.cos(this.animTime * 20) * 0.14) * fade);
        fx.coreA.rotation.y -= dt * 7.0;

        fx.coreB.scale.set(1.25 * pulse * fade, 0.55 * fade, 1.25 * pulse * fade);
        fx.coreB.rotation.y += dt * 6.0;

        for (let k = 0; k < fx.droplets.length; k++) {
          const t = (this.animTime * 1.75 + fx.phaseSeeds[k]) % 1;
          const ang = k * 0.785 - this.animTime * 1.8;
          const r = 0.35 + t * 2.65;
          const y = (4.2 - (t * 2.0 - 0.55) * (t * 2.0 - 0.55) * 3.2) * fade;
          const m = fx.droplets[k];
          m.position.set(Math.cos(ang) * r, Math.max(0.12, y), Math.sin(ang) * r);
          m.scale.setScalar(Math.max(0.01, (1 - t * 0.45) * fade));
          m.rotation.set(ang, this.animTime * 5, t * 4);
        }
      }
    }
  }

  public dispose(): void {
    this.activeFx.length = 0;
    this.firePool.length = 0;
    this.waterPool.length = 0;
    this.props.length = 0;
    this.propByTargetId.clear();
    this.propByRawId.clear();
    this.cachedProbes.length = 0;
    this.ownedGeos.forEach((g) => g.dispose());
    this.ownedMats.forEach((m) => m.dispose());
    this.ownedTexs.forEach((t) => t.dispose());
    this.ownedGeos.length = 0;
    this.ownedMats.length = 0;
    this.ownedTexs.length = 0;
    this.group.clear();
  }
}

export { createGroundAoDecalTexture };
