import * as THREE from 'three';
import {
  ArenaBuildResult,
  ArenaEnemySpawn,
  ColliderBox,
  CoverPoint,
  FpsObjectiveDef,
  InteractiveProp
} from '../types';
import {
  addBoulder,
  addColonialHouse,
  addRusticFence,
  addSandbagTrench,
  addWoodenCart,
  createJuazeiro,
  createMandacaru,
  flatMat
} from './props';
import {
  addEnterableBuilding,
  addEnterableCapelaSaoVicente,
  addRailwayTrack
} from './enterableBuildings';

function mossoroHeight(_x: number, _z: number): number {
  return 0;
}

/**
 * Expanded Arena: Mossoró de 1927 (13 de Junho)
 * Av. Alberto Maranhão corridor: Estação Ferroviária (Sul) -> Rua Comercial & Correios (Centro)
 * -> Adro da Capela de São Vicente & Casa de Rodolfo Fernandes / Palácio da Resistência (Norte).
 * Features 6 fully enterable buildings with interior rooms, firing windows, pickups & 4 staged FPS objectives.
 */
export function buildMossoroArena(): ArenaBuildResult {
  const group = new THREE.Group();
  group.name = 'Arena_Mossoro_1927_Expanded';

  const colliders: ColliderBox[] = [];
  const coverPoints: CoverPoint[] = [];
  const interactives: InteractiveProp[] = [];

  // 1. Expanded Ground: Beaten-earth avenue + cobbled plaza at São Vicente
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(190, 210, 20, 20),
    flatMat(0xa57d50, 0.96)
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Main Avenue dirt track running North-South (Av. Alberto Maranhão)
  const avenue = new THREE.Mesh(new THREE.BoxGeometry(22, 0.05, 118), flatMat(0xb68e61, 0.95));
  avenue.position.set(0, 0.025, 2);
  avenue.receiveShadow = true;
  group.add(avenue);

  // Cobbled Plaza (Adro da Capela de São Vicente & Palácio da Resistência)
  const plaza = new THREE.Mesh(new THREE.BoxGeometry(44, 0.08, 34), flatMat(0xbca076, 0.93));
  plaza.position.set(4, 0.04, -31);
  plaza.receiveShadow = true;
  group.add(plaza);

  // 2. SOUTH SECTOR: Historic Railway Crossing (Estação Ferroviária flank, z = +44)
  addRailwayTrack(group, 44, 90);

  // Enterable #1: Armazém da Estação Ferroviária (West, z = +34)
  addEnterableBuilding(group, colliders, coverPoints, interactives, {
    x: -18,
    z: 33,
    width: 11,
    depth: 12,
    height: 4.5,
    facadeColor: 0xb8764f,
    south: 'door',
    north: 'door',
    east: 'window',
    west: 'solid',
    label: 'Armazém da Estação Ferroviária',
    hasAmmoCrate: true
  });

  // Enterable #2: Casa do Agente Ferroviário (East, z = +32)
  addEnterableBuilding(group, colliders, coverPoints, interactives, {
    x: 18,
    z: 32,
    width: 10,
    depth: 10,
    height: 4.3,
    facadeColor: 0xdcc599,
    south: 'door',
    west: 'door',
    north: 'window',
    east: 'solid',
    label: 'Casa da Linha Férrea',
    hasAmmoCrate: true
  });

  // Sector 1 Trenches (Barreira da Estação Ferroviária)
  addSandbagTrench(group, colliders, coverPoints, new THREE.Vector3(-6.8, 0, 23), 7.2, 0.14, 'enemy');
  addSandbagTrench(group, colliders, coverPoints, new THREE.Vector3(6.8, 0, 21), 7.2, -0.14, 'enemy');

  // 3. CENTRAL SECTOR: Rua Comercial, Correios e Telégrafos & Bodega (z = +5 to -14)
  // Enterable #3: Correios e Telégrafos de Mossoró (West, z = +5) — Objective 2 inside!
  addEnterableBuilding(group, colliders, coverPoints, interactives, {
    x: -18,
    z: 5,
    width: 11,
    depth: 12,
    height: 4.7,
    facadeColor: 0x89a0a3,
    south: 'door',
    east: 'door',
    north: 'window',
    west: 'window',
    label: 'Correios e Telégrafos',
    hasTelegraph: true,
    hasAmmoCrate: true
  });

  // Enterable #4: Empório / Bodega do Sal (East, z = +4) — Flanking building!
  addEnterableBuilding(group, colliders, coverPoints, interactives, {
    x: 18,
    z: 4,
    width: 11,
    depth: 12,
    height: 4.6,
    facadeColor: 0xd69a63,
    south: 'door',
    west: 'window',
    north: 'door',
    east: 'solid',
    label: 'Bodega do Centro',
    hasAmmoCrate: true
  });

  // Central Street Trenches & Cover
  addSandbagTrench(group, colliders, coverPoints, new THREE.Vector3(0, 0, 3), 8.2, 0, 'enemy');
  addSandbagTrench(group, colliders, coverPoints, new THREE.Vector3(-8.5, 0, -10), 6.5, 0.28, 'enemy');
  addSandbagTrench(group, colliders, coverPoints, new THREE.Vector3(8.5, 0, -10), 6.5, -0.28, 'enemy');
  addWoodenCart(group, colliders, new THREE.Vector3(5.5, 0, 12), -0.4);
  addWoodenCart(group, colliders, new THREE.Vector3(-5.8, 0, -3), 0.35);

  // 4. NORTH SECTOR: Capela de São Vicente (1919) & Casa de Rodolfo Fernandes (Palácio da Resistência)
  // Enterable #5: Capela de São Vicente de Paulo (Center-West, x = -6, z = -44)
  const { towerVantage } = addEnterableCapelaSaoVicente(
    group,
    colliders,
    coverPoints,
    interactives,
    new THREE.Vector3(-6, 0, -44)
  );

  // Enterable #6: Residência de Rodolfo Fernandes / Palácio da Resistência (North-East, x = +16, z = -42)
  addEnterableBuilding(group, colliders, coverPoints, interactives, {
    x: 16,
    z: -42,
    width: 13,
    depth: 13,
    height: 5.4,
    facadeColor: 0xe6d4af,
    south: 'door',
    west: 'door',
    north: 'window',
    east: 'window',
    label: 'Casa de Rodolfo Fernandes (Palácio da Resistência)',
    hasHqMaps: true,
    hasAmmoCrate: true
  });

  // Veranda pillars in front of Rodolfo Fernandes' Residence
  const pillarMat = flatMat(0xf0e6ce, 0.88);
  for (const px of [11.2, 14.4, 17.6, 20.8]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.6, 0.42), pillarMat);
    col.position.set(px, 2.3, -34.4);
    col.castShadow = true;
    group.add(col);
  }
  const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.32, 2.6), flatMat(0x9e4b2c, 0.88));
  porchRoof.position.set(16, 4.7, -34.6);
  porchRoof.castShadow = true;
  group.add(porchRoof);

  // Plaza Defensive Trenches guarding Capela & Palácio
  addSandbagTrench(group, colliders, coverPoints, new THREE.Vector3(-6, 0, -26), 9.5, 0, 'enemy');
  addSandbagTrench(group, colliders, coverPoints, new THREE.Vector3(12, 0, -25), 8.5, -0.18, 'enemy');
  addSandbagTrench(group, colliders, coverPoints, new THREE.Vector3(-18, 0, -22), 5.5, 0.45, 'enemy');

  // 5. Outer Perimeter Framing Houses (gives authentic town skyline & encloses side alleys)
  const backdropHouses: [number, number, number, number, number, number, number][] = [
    [-34, 24, 9, 13, 4.5, 0xd8b47f, Math.PI / 2],
    [-34, -4, 9, 14, 4.8, 0xc77e58, Math.PI / 2],
    [-34, -30, 9, 14, 4.6, 0xdfd0ad, Math.PI / 2],
    [34, 22, 9, 13, 4.5, 0xa2ae94, -Math.PI / 2],
    [34, -6, 9, 14, 5.0, 0xd49d6a, -Math.PI / 2],
    [34, -30, 9, 14, 4.7, 0xc97b5d, -Math.PI / 2]
  ];
  for (const [hx, hz, w, d, h, col, rot] of backdropHouses) {
    addColonialHouse(group, colliders, coverPoints, new THREE.Vector3(hx, 0, hz), w, d, h, col, rot);
  }

  // Initial cover for Lampião's Band near the Southern Entry (z = 47..56)
  addWoodenCart(group, colliders, new THREE.Vector3(-6.2, 0, 48), 0.3);
  addWoodenCart(group, colliders, new THREE.Vector3(7.0, 0, 47), -0.45);
  addSandbagTrench(group, colliders, coverPoints, new THREE.Vector3(0, 0, 49), 6.4, 0, 'ally');
  addBoulder(group, colliders, coverPoints, new THREE.Vector3(-12, 0.9, 41), new THREE.Vector3(2.2, 1.3, 1.6), 0.4, true);
  addBoulder(group, colliders, coverPoints, new THREE.Vector3(12, 0.9, 40), new THREE.Vector3(2.1, 1.35, 1.7), 1.0, true);

  // Streetlamps, Juazeiros & Outskirts Mandacarus
  const postMat = flatMat(0x2b241d, 0.7, 0.4);
  const lampGlow = new THREE.MeshBasicMaterial({ color: 0xffd584 });
  for (const [lx, lz] of [
    [-11, 36],
    [11, 36],
    [-11, 14],
    [11, 14],
    [-11, -14],
    [11, -14],
    [-16, -34],
    [6, -34]
  ]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 4.2, 6), postMat);
    pole.position.set(lx, 2.1, lz);
    pole.castShadow = true;
    group.add(pole);
    const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), lampGlow);
    lantern.position.set(lx, 4.3, lz);
    group.add(lantern);
  }

  for (const [tx, tz] of [
    [-19, -34],
    [25, -24],
    [-25, 18],
    [25, 16]
  ]) {
    const tree = createJuazeiro(1.08, false);
    tree.position.set(tx, 0, tz);
    group.add(tree);
  }

  for (const [mx, mz] of [
    [-26, 56],
    [26, 55],
    [-18, 60],
    [19, 59]
  ]) {
    const cactus = createMandacaru(1.05);
    cactus.position.set(mx, 0, mz);
    group.add(cactus);
  }

  addRusticFence(group, new THREE.Vector3(-14, 0, 58), 16, 0);
  addRusticFence(group, new THREE.Vector3(14, 0, 58), 16, 0);

  // 6. Spawns (Tagged by sector for progressive FPS intermediate objectives!)
  const playerSpawn = new THREE.Vector3(0, 0, 54);
  const playerLookAt = new THREE.Vector3(-4, 4.5, -40);

  const allySpawns = [
    new THREE.Vector3(-4.5, 0, 52),
    new THREE.Vector3(4.5, 0, 52),
    new THREE.Vector3(-8.5, 0, 50),
    new THREE.Vector3(8.5, 0, 50)
  ];

  const enemySpawns: ArenaEnemySpawn[] = [
    // Sector 1: Barreira da Estação Ferroviária (3 defenders)
    { pos: new THREE.Vector3(-6.8, 0, 21.5), archetype: 'defensor_trincheira', sectorTag: 'estacao' },
    { pos: new THREE.Vector3(6.8, 0, 19.5), archetype: 'defensor_trincheira', sectorTag: 'estacao' },
    { pos: new THREE.Vector3(0, 0, 15.0), archetype: 'soldado_volante', sectorTag: 'estacao' },

    // Sector 2: Rua Comercial & Correios (3 defenders — including guard inside Correios!)
    { pos: new THREE.Vector3(-17.5, 0, 5.5), archetype: 'defensor_trincheira', sectorTag: 'centro' },
    { pos: new THREE.Vector3(0.5, 0, 1.4), archetype: 'soldado_volante', sectorTag: 'centro' },
    { pos: new THREE.Vector3(17.5, 0, 3.0), archetype: 'defensor_trincheira', sectorTag: 'centro' },

    // Sector 3: Capela de São Vicente Bell Tower Sniper (Decisive Objective 3!)
    { pos: towerVantage.clone(), archetype: 'oficial_resistencia', elevated: true, sectorTag: 'torre' },

    // Sector 4: Adro da Capela & Casa de Rodolfo Fernandes guards
    { pos: new THREE.Vector3(-6, 0, -27.5), archetype: 'soldado_volante', sectorTag: 'adro' },
    { pos: new THREE.Vector3(12, 0, -26.5), archetype: 'defensor_trincheira', sectorTag: 'adro' },
    { pos: new THREE.Vector3(16, 0, -39.5), archetype: 'soldado_volante', sectorTag: 'adro' }
  ];

  // 7. 4 Staged Intermediate FPS Objectives across Mossoró (13 de Junho de 1927)
  const objectives: FpsObjectiveDef[] = [
    {
      id: 'obj_estacao',
      title: '1/4 — Romper a Barreira da Estação',
      description: 'Use o Armazém Ferroviário entrável para flanquear e eliminar os defensores da linha férrea.',
      type: 'eliminate_tag',
      targetTag: 'estacao',
      markerPos: new THREE.Vector3(0, 2.6, 21)
    },
    {
      id: 'obj_telegrafo',
      title: '2/4 — Sabotar o Telégrafo nos Correios',
      description: 'Entre nos Correios (lado oeste da rua central) e aperte [F] para cortar a comunicação.',
      type: 'interact',
      interactPropId: 'prop_telegrafo',
      markerPos: new THREE.Vector3(-19.5, 2.1, 5)
    },
    {
      id: 'obj_torre',
      title: '3/4 — Abater o Atirador da Torre de São Vicente',
      description: 'Avance ao adro (ou entre na Capela de São Vicente) e neutralize o comandante no campanário!',
      type: 'eliminate_tag',
      targetTag: 'torre',
      markerPos: towerVantage.clone().add(new THREE.Vector3(0, 2.2, 0))
    },
    {
      id: 'obj_palacio',
      title: '4/4 — Invadir a Casa de Rodolfo Fernandes',
      description: 'Entre no Palácio da Resistência ao lado da Capela e tome os mapas das trincheiras [F] (ou recue com [G]).',
      type: 'interact',
      interactPropId: 'prop_hq_rodolfo',
      markerPos: new THREE.Vector3(16, 2.2, -42)
    }
  ];

  return {
    group,
    colliders,
    coverPoints,
    playerSpawn,
    playerLookAt,
    allySpawns,
    enemySpawns,
    interactives,
    objectives,
    getTerrainHeight: mossoroHeight,
    bounds: { minX: -30, maxX: 30, minZ: -52, maxZ: 60 },
    arenaName: 'Mossoró (13/06/1927) — Estação, Correios, Capela de São Vicente e Palácio'
  };
}
