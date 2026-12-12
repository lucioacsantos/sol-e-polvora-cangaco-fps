import * as THREE from 'three';
import { ArenaBuildResult, ColliderBox, CoverPoint } from '../types';
import {
  addBoulder,
  addRusticFence,
  addWoodenCart,
  createJuazeiro,
  createMandacaru,
  createXiqueXique
} from './props';

function caatingaHeight(x: number, z: number): number {
  // Creates a natural Sertão gully (grota) running along the Z axis with raised rocky flanks
  const roadDist = Math.abs(x + Math.sin(z * 0.06) * 4.5);
  const valleyWalls = Math.max(0, (roadDist - 12) * 0.28);
  const ridge =
    Math.sin(x * 0.075) * Math.cos(z * 0.065) * 1.15 +
    Math.sin(x * 0.19 + z * 0.14) * 0.35;
  const clampedWalls = Math.min(8.5, valleyWalls * valleyWalls * 0.12 + valleyWalls * 0.55);
  return Math.max(0, clampedWalls + ridge * (roadDist > 7 ? 0.85 : 0.25));
}

export function buildCaatingaArena(ambushAdvantage = false): ArenaBuildResult {
  const group = new THREE.Group();
  group.name = 'Arena_Caatinga_Grota';

  const colliders: ColliderBox[] = [];
  const coverPoints: CoverPoint[] = [];

  // 1. Sculpted Low-Poly Caatinga Terrain
  const terrainSize = 140;
  const segs = 56;
  const geo = new THREE.PlaneGeometry(terrainSize, terrainSize, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const cRoad = new THREE.Color(0xb88b58);
  const cEarth = new THREE.Color(0xa67443);
  const cRockSlope = new THREE.Color(0x82674c);
  const cDryGrass = new THREE.Color(0x8f7a49);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = caatingaHeight(x, z);
    posAttr.setY(i, y);

    const roadDist = Math.abs(x + Math.sin(z * 0.06) * 4.5);
    if (roadDist < 4.8) {
      tmpColor.copy(cRoad);
    } else if (y > 2.8) {
      tmpColor.copy(cRockSlope);
    } else if ((Math.sin(x * 0.4) + Math.cos(z * 0.4)) > 0.5) {
      tmpColor.copy(cDryGrass);
    } else {
      tmpColor.copy(cEarth);
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.96,
    metalness: 0.02,
    flatShading: true
  });
  const terrain = new THREE.Mesh(geo, terrainMat);
  terrain.receiveShadow = true;
  group.add(terrain);

  // 2. Strategic Granite Boulders (Lajedos) forming tactical FPS lanes & cover
  const boulderLayout: [number, number, number, number, number, number][] = [
    [-7.5, 22, 2.3, 1.5, 1.8, 0.3],
    [6.5, 20, 2.6, 1.6, 2.0, 1.1],
    [-11, 10, 2.8, 2.0, 2.2, 0.7],
    [1.5, 9, 2.1, 1.35, 1.7, 2.2],
    [10.5, 6, 3.0, 2.2, 2.4, 0.4],
    [-6.5, -2, 2.5, 1.6, 1.9, 1.8],
    [7.2, -5, 2.4, 1.5, 2.1, 0.5],
    [-12, -13, 3.1, 2.3, 2.5, 1.4],
    [0.5, -14, 2.2, 1.45, 1.7, 0.9],
    [11, -17, 2.7, 1.9, 2.2, 2.5],
    [-5.5, -25, 2.6, 1.7, 2.0, 0.2],
    [6.5, -27, 2.8, 1.8, 2.1, 1.7],
    // Outer canyon wall boulders
    [-22, 14, 5.2, 4.5, 4.8, 0.6],
    [22, 12, 5.0, 4.2, 4.6, 1.3],
    [-23, -8, 5.5, 4.8, 5.0, 2.1],
    [23, -12, 5.4, 4.6, 4.8, 0.8]
  ];

  for (const [bx, bz, sx, sy, sz, rot] of boulderLayout) {
    const by = caatingaHeight(bx, bz) + sy * 0.45;
    addBoulder(group, colliders, coverPoints, new THREE.Vector3(bx, by, bz), new THREE.Vector3(sx, sy, sz), rot, sx < 4);
  }

  // Abandoned supply cart & rustic fence along the dirt road
  const cartPos = new THREE.Vector3(-4.2, caatingaHeight(-4.2, 14), 14);
  addWoodenCart(group, colliders, cartPos, 0.42);
  addRusticFence(group, new THREE.Vector3(9.5, caatingaHeight(9.5, 15), 15), 11, 1.42);
  addRusticFence(group, new THREE.Vector3(-10.5, caatingaHeight(-10.5, -20), -20), 10, 1.65);

  // 3. Caatinga Flora (Mandacarus, Xique-Xiques, Juazeiros)
  const seededRand = (seed: number) => {
    const x = Math.sin(seed * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  };

  for (let i = 0; i < 42; i++) {
    const rx = (seededRand(i + 1) - 0.5) * 92;
    const rz = (seededRand(i + 101) - 0.5) * 92;
    const roadDist = Math.abs(rx + Math.sin(rz * 0.06) * 4.5);
    if (roadDist < 5.5) continue;

    const ry = caatingaHeight(rx, rz);
    const kind = seededRand(i + 201);
    if (kind < 0.42) {
      const m = createMandacaru(0.85 + seededRand(i + 301) * 0.55);
      m.position.set(rx, ry, rz);
      m.rotation.y = seededRand(i + 401) * Math.PI * 2;
      group.add(m);
    } else if (kind < 0.72) {
      const xq = createXiqueXique(0.8 + seededRand(i + 301) * 0.6);
      xq.position.set(rx, ry, rz);
      group.add(xq);
    } else {
      const tree = createJuazeiro(0.85 + seededRand(i + 301) * 0.5, seededRand(i + 501) > 0.45);
      tree.position.set(rx, ry, rz);
      tree.rotation.y = seededRand(i + 401) * Math.PI * 2;
      group.add(tree);
    }
  }

  // 4. Spawn Points (Ambush grants elevated ridge position!)
  const spawnX = ambushAdvantage ? -13.5 : 0;
  const spawnZ = ambushAdvantage ? 16 : 31;
  const playerSpawn = new THREE.Vector3(spawnX, caatingaHeight(spawnX, spawnZ), spawnZ);
  const playerLookAt = new THREE.Vector3(0, caatingaHeight(0, -18) + 1.5, -18);

  const allySpawns = [
    new THREE.Vector3(spawnX - 3.5, caatingaHeight(spawnX - 3.5, spawnZ + 2), spawnZ + 2),
    new THREE.Vector3(spawnX + 3.5, caatingaHeight(spawnX + 3.5, spawnZ + 2), spawnZ + 2),
    new THREE.Vector3(spawnX - 6.0, caatingaHeight(spawnX - 6.0, spawnZ + 4), spawnZ + 4),
    new THREE.Vector3(spawnX + 6.0, caatingaHeight(spawnX + 6.0, spawnZ + 4), spawnZ + 4)
  ];

  const enemyRaw: [number, number, string][] = [
    [-6, -24, 'soldado_volante'],
    [6, -26, 'soldado_volante'],
    [0, -16, 'defensor_trincheira'],
    [-10, -14, 'soldado_volante'],
    [10, -18, 'defensor_trincheira'],
    [2, -31, 'oficial_resistencia'],
    [-9, -30, 'soldado_volante'],
    [9, -9, 'defensor_trincheira']
  ];

  const enemySpawns = enemyRaw.map(([ex, ez, archetype]) => ({
    pos: new THREE.Vector3(ex, caatingaHeight(ex, ez), ez),
    archetype
  }));

  return {
    group,
    colliders,
    coverPoints,
    playerSpawn,
    playerLookAt,
    allySpawns,
    enemySpawns,
    getTerrainHeight: caatingaHeight,
    bounds: { minX: -40, maxX: 40, minZ: -42, maxZ: 42 },
    arenaName: 'Grota da Caatinga — Estrada de Apodi (1927)'
  };
}
