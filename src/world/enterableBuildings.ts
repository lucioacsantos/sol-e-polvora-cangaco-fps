import * as THREE from 'three';
import { ColliderBox, CoverPoint, InteractiveProp } from '../types';
import { flatMat } from './props';

const MAT_FLOOR_WOOD = flatMat(0x6b4b30, 0.94);
const MAT_FLOOR_TILE = flatMat(0x9c7b5c, 0.92);
const MAT_ROOF = flatMat(0x9e4b2c, 0.88);
const MAT_WOOD = flatMat(0x633e22, 0.9);
const MAT_DARK_WOOD = flatMat(0x3d2413, 0.92);
const MAT_BRASS = flatMat(0xc99438, 0.35, 0.78);
const MAT_PAPER = flatMat(0xede0c2, 0.92);
const MAT_RAIL = flatMat(0x45474a, 0.5, 0.72);

/**
 * Adds a wall segment in world coordinates + exact AABB collider
 */
function addWallBox(
  parent: THREE.Group,
  colliders: ColliderBox[],
  center: THREE.Vector3,
  size: THREE.Vector3,
  mat: THREE.Material,
  label: string,
  blocksBullets = true
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), mat);
  mesh.position.copy(center);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);

  colliders.push({
    min: new THREE.Vector3(center.x - size.x / 2, center.y - size.y / 2, center.z - size.z / 2),
    max: new THREE.Vector3(center.x + size.x / 2, center.y + size.y / 2, center.z + size.z / 2),
    blocksBullets,
    label
  });
  return mesh;
}

/**
 * Helper to build a wall along X or Z with either a centered doorway or a firing window opening.
 * Doorway opening: width 2.2m, height 2.55m (walkable!)
 * Window opening: width 2.2m, sill height 1.05m (crouch cover, stand & shoot through!), top 2.4m
 */
function addSegmentedWall(
  parent: THREE.Group,
  colliders: ColliderBox[],
  axis: 'x' | 'z',
  cx: number,
  cz: number,
  length: number,
  height: number,
  thickness: number,
  opening: 'solid' | 'door' | 'window',
  mat: THREE.Material,
  label: string
): void {
  const makeSize = (len: number, h: number) =>
    axis === 'x' ? new THREE.Vector3(len, h, thickness) : new THREE.Vector3(thickness, h, len);
  const makePos = (offset: number, y: number) =>
    axis === 'x' ? new THREE.Vector3(cx + offset, y, cz) : new THREE.Vector3(cx, y, cz + offset);

  if (opening === 'solid') {
    addWallBox(parent, colliders, makePos(0, height / 2), makeSize(length, height), mat, label);
    return;
  }

  const openW = Math.min(2.3, length * 0.42);
  const sideLen = (length - openW) / 2;

  if (sideLen > 0.2) {
    // Left and right wall piers
    addWallBox(
      parent,
      colliders,
      makePos(-(openW / 2 + sideLen / 2), height / 2),
      makeSize(sideLen, height),
      mat,
      label
    );
    addWallBox(
      parent,
      colliders,
      makePos(openW / 2 + sideLen / 2, height / 2),
      makeSize(sideLen, height),
      mat,
      label
    );
  }

  if (opening === 'door') {
    const doorH = 2.65;
    const lintelH = Math.max(0.4, height - doorH);
    addWallBox(
      parent,
      colliders,
      makePos(0, doorH + lintelH / 2),
      makeSize(openW, lintelH),
      mat,
      label
    );
    // Decorative wooden door frame posts
    const frameSize =
      axis === 'x' ? new THREE.Vector3(0.14, doorH, thickness + 0.08) : new THREE.Vector3(thickness + 0.08, doorH, 0.14);
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(frameSize.x, frameSize.y, frameSize.z), MAT_DARK_WOOD);
      post.position.copy(makePos(s * (openW / 2), doorH / 2));
      parent.add(post);
    }
  } else if (opening === 'window') {
    const sillH = 1.05;
    const winTop = 2.45;
    // Lower sill (provides cover while allowing shooting over it!)
    addWallBox(parent, colliders, makePos(0, sillH / 2), makeSize(openW, sillH), mat, `${label} (Peitoril)`);
    // Upper header
    const topH = Math.max(0.4, height - winTop);
    addWallBox(parent, colliders, makePos(0, winTop + topH / 2), makeSize(openW, topH), mat, label);

    // Wooden windowsill ledge
    const ledgeSize =
      axis === 'x'
        ? new THREE.Vector3(openW + 0.2, 0.12, thickness + 0.2)
        : new THREE.Vector3(thickness + 0.2, 0.12, openW + 0.2);
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(ledgeSize.x, ledgeSize.y, ledgeSize.z), MAT_WOOD);
    ledge.position.copy(makePos(0, sillH));
    parent.add(ledge);
  }
}

export interface EnterableHouseOptions {
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  facadeColor: number;
  north: 'solid' | 'door' | 'window';
  south: 'solid' | 'door' | 'window';
  east: 'solid' | 'door' | 'window';
  west: 'solid' | 'door' | 'window';
  label: string;
  signText?: string;
  hasAmmoCrate?: boolean;
  hasTelegraph?: boolean;
  hasHqMaps?: boolean;
}

/**
 * Builds a fully enterable Mossoró 1927 building with shoot-through windows, interior furniture,
 * warm lantern illumination, cover points inside, and optional interactive props!
 */
export function addEnterableBuilding(
  parent: THREE.Group,
  colliders: ColliderBox[],
  coverPoints: CoverPoint[],
  interactives: InteractiveProp[],
  opts: EnterableHouseOptions
): THREE.Group {
  const g = new THREE.Group();
  const { x, z, width, depth, height, facadeColor, label } = opts;
  const wallMat = flatMat(facadeColor, 0.9);
  const trimMat = flatMat(0xeae0c8, 0.88);
  const t = 0.42;

  // Interior floor
  const floor = new THREE.Mesh(new THREE.BoxGeometry(width - 0.2, 0.12, depth - 0.2), MAT_FLOOR_TILE);
  floor.position.set(x, 0.06, z);
  floor.receiveShadow = true;
  g.add(floor);

  // Four walls with openings
  addSegmentedWall(g, colliders, 'x', x, z - depth / 2, width, height, t, opts.north, wallMat, label);
  addSegmentedWall(g, colliders, 'x', x, z + depth / 2, width, height, t, opts.south, wallMat, label);
  addSegmentedWall(g, colliders, 'z', x + width / 2, z, depth, height, t, opts.east, wallMat, label);
  addSegmentedWall(g, colliders, 'z', x - width / 2, z, depth, height, t, opts.west, wallMat, label);

  // Ceiling slab + pitched colonial roof (above head height)
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(width + 0.3, 0.24, depth + 0.3), MAT_FLOOR_WOOD);
  ceiling.position.set(x, height + 0.12, z);
  ceiling.castShadow = true;
  ceiling.receiveShadow = true;
  g.add(ceiling);

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(Math.max(width, depth) * 0.7, 1.8, 4),
    MAT_ROOF
  );
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(width / Math.max(width, depth), 1, depth / Math.max(width, depth));
  roof.position.set(x, height + 1.05, z);
  roof.castShadow = true;
  g.add(roof);

  // Colonial platibanda trim facing street
  const trim = new THREE.Mesh(new THREE.BoxGeometry(width + 0.35, 0.4, depth + 0.35), trimMat);
  trim.position.set(x, height + 0.32, z);
  g.add(trim);

  // Interior warm lantern glow so interiors feel atmospheric and readable
  const lantern = new THREE.PointLight(0xffb85c, 1.35, Math.max(width, depth) * 1.4);
  lantern.position.set(x, height - 0.8, z);
  g.add(lantern);

  const lampBulb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.16, 0),
    new THREE.MeshBasicMaterial({ color: 0xffdf94 })
  );
  lampBulb.position.set(x, height - 0.55, z);
  g.add(lampBulb);

  // Interior wooden crates / counter furniture
  const crate = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 1.1), MAT_WOOD);
  crate.position.set(x - width * 0.28, 0.52, z - depth * 0.26);
  crate.castShadow = true;
  crate.receiveShadow = true;
  g.add(crate);

  // Interior cover point near window/center
  coverPoints.push({
    position: new THREE.Vector3(x, 0, z),
    coverNormal: new THREE.Vector3(0, 0, 1),
    factionHint: 'any'
  });

  // Optional Interactive: Ammo Crate
  if (opts.hasAmmoCrate) {
    const ammoGroup = new THREE.Group();
    ammoGroup.position.set(x + width * 0.24, 0.12, z + depth * 0.2);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.45, 0.55), flatMat(0x52452b, 0.9));
    box.position.y = 0.22;
    box.castShadow = true;
    ammoGroup.add(box);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.57), MAT_BRASS);
    stripe.position.y = 0.32;
    ammoGroup.add(stripe);
    g.add(ammoGroup);

    interactives.push({
      id: `ammo_${label.replace(/\s+/g, '_').toLowerCase()}`,
      kind: 'ammo',
      label: 'Caixa de Cartuchos (+18 Munição)',
      position: ammoGroup.position.clone().add(new THREE.Vector3(0, 0.5, 0)),
      radius: 2.6,
      mesh: ammoGroup,
      used: false
    });
  }

  // Optional Interactive: Telegraph Machine (Objective 2 in Correios e Telégrafos!)
  if (opts.hasTelegraph) {
    const teleGroup = new THREE.Group();
    teleGroup.position.set(x - width * 0.15, 0.12, z);
    const desk = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.95, 0.95), MAT_DARK_WOOD);
    desk.position.y = 0.48;
    desk.castShadow = true;
    teleGroup.add(desk);
    const keyBase = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.35), MAT_BRASS);
    keyBase.position.set(0, 1.02, 0);
    teleGroup.add(keyBase);
    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22, 0),
      new THREE.MeshBasicMaterial({ color: 0xffd15c })
    );
    beacon.position.set(0, 1.55, 0);
    teleGroup.add(beacon);
    g.add(teleGroup);

    interactives.push({
      id: 'prop_telegrafo',
      kind: 'objective',
      objectiveId: 'obj_telegrafo',
      label: 'Sabotar Telégrafo dos Correios (Impedir Reforços)',
      position: teleGroup.position.clone().add(new THREE.Vector3(0, 1.0, 0)),
      radius: 3.0,
      mesh: teleGroup,
      used: false
    });
  }

  // Optional Interactive: Rodolfo Fernandes HQ Defense Map Table (Objective 4!)
  if (opts.hasHqMaps) {
    const hqGroup = new THREE.Group();
    hqGroup.position.set(x, 0.12, z);
    const table = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.95, 1.4), MAT_DARK_WOOD);
    table.position.y = 0.48;
    table.castShadow = true;
    hqGroup.add(table);
    const mapSheet = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.04, 0.95), MAT_PAPER);
    mapSheet.position.y = 0.98;
    hqGroup.add(mapSheet);
    const goldBox = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.35, 0.45), MAT_BRASS);
    goldBox.position.set(0.65, 1.15, -0.2);
    hqGroup.add(goldBox);
    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      new THREE.MeshBasicMaterial({ color: 0xffd15c })
    );
    beacon.position.set(0, 1.75, 0);
    hqGroup.add(beacon);
    g.add(hqGroup);

    interactives.push({
      id: 'prop_hq_rodolfo',
      kind: 'objective',
      objectiveId: 'obj_palacio',
      label: 'Tomar Mapas das Trincheiras na Casa de Rodolfo Fernandes',
      position: hqGroup.position.clone().add(new THREE.Vector3(0, 1.0, 0)),
      radius: 3.4,
      mesh: hqGroup,
      used: false
    });
  }

  parent.add(g);
  return g;
}

/**
 * Historic Capela de São Vicente de Paulo (1919) — Mossoró 1927
 * Authentic traits: compact white nave, rounded apse ("fundo redondo"),
 * ENTERABLE nave with pews & altar, side door, and iconic front bell tower with sniper perch!
 */
export function addEnterableCapelaSaoVicente(
  parent: THREE.Group,
  colliders: ColliderBox[],
  coverPoints: CoverPoint[],
  interactives: InteractiveProp[],
  pos: THREE.Vector3
): { group: THREE.Group; towerVantage: THREE.Vector3 } {
  const g = new THREE.Group();
  const x = pos.x;
  const z = pos.z;

  const whitePlaster = flatMat(0xf4ecda, 0.88);
  const ochreTrim = flatMat(0xc99c5b, 0.88);
  const naveW = 12.0;
  const naveD = 15.0;
  const naveH = 6.6;
  const t = 0.55;

  // Stone nave floor
  const floor = new THREE.Mesh(new THREE.BoxGeometry(naveW + 1.4, 0.22, naveD + 2.0), flatMat(0xa6947a, 0.94));
  floor.position.set(x, 0.11, z);
  floor.receiveShadow = true;
  g.add(floor);

  // Enterable Nave Walls:
  // South front wall with wide open arched entrance!
  addSegmentedWall(g, colliders, 'x', x, z + naveD / 2, naveW, naveH, t, 'door', whitePlaster, 'Capela de São Vicente');
  // West wall with window overlooking the plaza flank
  addSegmentedWall(g, colliders, 'z', x - naveW / 2, z, naveD, naveH, t, 'window', whitePlaster, 'Capela de São Vicente');
  // East wall with side doorway facing Rodolfo Fernandes' Residence (Palácio da Resistência)!
  addSegmentedWall(g, colliders, 'z', x + naveW / 2, z, naveD, naveH, t, 'door', whitePlaster, 'Capela de São Vicente');
  // North apse wall (solid backing behind the altar)
  addSegmentedWall(g, colliders, 'x', x, z - naveD / 2, naveW, naveH, t, 'solid', whitePlaster, 'Capela de São Vicente');

  // Authentic rounded apse ("fundo redondo") architectural dome at rear (-Z)
  const apse = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, naveH, 12, 1, false, 0, Math.PI), whitePlaster);
  apse.rotation.y = Math.PI;
  apse.position.set(x, naveH / 2, z - naveD / 2);
  apse.castShadow = true;
  g.add(apse);

  const apseRoof = new THREE.Mesh(new THREE.ConeGeometry(4.8, 2.2, 12), MAT_ROOF);
  apseRoof.position.set(x, naveH + 1.1, z - naveD / 2);
  g.add(apseRoof);

  // Nave ceiling + pitched colonial roof
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(naveW + 0.5, 0.35, naveD + 0.5), MAT_FLOOR_WOOD);
  ceiling.position.set(x, naveH + 0.18, z);
  g.add(ceiling);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(10.5, 2.8, 4), MAT_ROOF);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(0.85, 1, 1.08);
  roof.position.set(x, naveH + 1.65, z);
  roof.castShadow = true;
  g.add(roof);

  // Iconic Central Bell Tower above the South Entrance (z + naveD/2 - 1.2)
  const towerZ = z + naveD / 2 - 1.0;
  const towerUpper = new THREE.Mesh(new THREE.BoxGeometry(4.4, 7.6, 4.4), whitePlaster);
  towerUpper.position.set(x, naveH + 3.8, towerZ);
  towerUpper.castShadow = true;
  g.add(towerUpper);

  // Belfry parapet & 4 corner pillars (at y = 14.2)
  for (const [px, pz] of [
    [-1.7, -1.7],
    [1.7, -1.7],
    [-1.7, 1.7],
    [1.7, 1.7]
  ]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.9, 0.65), ochreTrim);
    p.position.set(x + px, naveH + 9.0, towerZ + pz);
    p.castShadow = true;
    g.add(p);
  }
  const belfryRail = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.0, 0.35), ochreTrim);
  belfryRail.position.set(x, naveH + 8.1, towerZ + 2.05);
  g.add(belfryRail);

  // Spire + Cross
  const spire = new THREE.Mesh(new THREE.ConeGeometry(3.2, 4.2, 4), MAT_ROOF);
  spire.rotation.y = Math.PI / 4;
  spire.position.set(x, naveH + 12.5, towerZ);
  spire.castShadow = true;
  g.add(spire);

  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.9, 0.22), flatMat(0x2b2016, 0.6, 0.4));
  crossV.position.set(x, naveH + 15.3, towerZ);
  g.add(crossV);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.22, 0.22), flatMat(0x2b2016, 0.6, 0.4));
  crossH.position.set(x, naveH + 15.6, towerZ);
  g.add(crossH);

  // Interior Pews (Bancos de madeira) & Altar with warm candle glow
  for (let row = -1; row <= 1; row++) {
    for (const side of [-3.1, 3.1]) {
      const pew = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.72, 0.55), MAT_DARK_WOOD);
      pew.position.set(x + side, 0.58, z + row * 2.6 + 1.0);
      pew.castShadow = true;
      pew.receiveShadow = true;
      g.add(pew);
    }
  }

  // Altar at North end
  const altar = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.15, 1.5), flatMat(0xe8dcc2, 0.85));
  altar.position.set(x, 0.8, z - naveD / 2 + 2.0);
  g.add(altar);

  const altarLight = new THREE.PointLight(0xffbd66, 2.0, 18);
  altarLight.position.set(x, 3.2, z - 2.0);
  g.add(altarLight);

  // Medkit / Supply crate near the sacristy corner inside the church
  const medGroup = new THREE.Group();
  medGroup.position.set(x - 4.0, 0.22, z - 4.8);
  const medBox = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.42, 0.55), flatMat(0xd9cfb8, 0.85));
  medBox.position.y = 0.21;
  medGroup.add(medBox);
  const redCross1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.1), flatMat(0xb5261e));
  redCross1.position.y = 0.44;
  medGroup.add(redCross1);
  const redCross2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.32), flatMat(0xb5261e));
  redCross2.position.y = 0.44;
  medGroup.add(redCross2);
  g.add(medGroup);

  interactives.push({
    id: 'medkit_capela',
    kind: 'medkit',
    label: 'Caixa de Curativos da Capela (+45 Saúde)',
    position: medGroup.position.clone().add(new THREE.Vector3(0, 0.5, 0)),
    radius: 2.8,
    mesh: medGroup,
    used: false
  });

  parent.add(g);

  // Elevated sniper perch in the front bell tower (historic decisive vantage point!)
  const towerVantage = new THREE.Vector3(x, naveH + 7.6, towerZ + 0.8);
  coverPoints.push({
    position: towerVantage.clone(),
    coverNormal: new THREE.Vector3(0, 0, 1),
    factionHint: 'enemy',
    elevated: true
  });

  return { group: g, towerVantage };
}

/**
 * Adds historic Mossoró railway track bed (Estação Ferroviária flank, South Sector)
 */
export function addRailwayTrack(parent: THREE.Group, zPos: number, length = 86): THREE.Group {
  const g = new THREE.Group();
  const gravel = new THREE.Mesh(new THREE.BoxGeometry(length, 0.14, 3.6), flatMat(0x786858, 0.96));
  gravel.position.set(0, 0.07, zPos);
  gravel.receiveShadow = true;
  g.add(gravel);

  // Wooden sleepers (dormentes)
  const count = Math.floor(length / 1.4);
  for (let i = 0; i < count; i++) {
    const sx = -length / 2 + i * 1.4 + 0.7;
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 2.5), MAT_DARK_WOOD);
    tie.position.set(sx, 0.15, zPos);
    g.add(tie);
  }

  // Two steel rails
  for (const dz of [-0.72, 0.72]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(length, 0.12, 0.11), MAT_RAIL);
    rail.position.set(0, 0.24, zPos + dz);
    g.add(rail);
  }

  parent.add(g);
  return g;
}
