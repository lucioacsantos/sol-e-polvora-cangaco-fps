import * as THREE from 'three';
import { ColliderBox, CoverPoint } from '../types';

export function flatMat(color: number, roughness = 0.92, metalness = 0.04): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    flatShading: true
  });
}

// Reusable material palette
const MAT_CACTUS = flatMat(0x4d6b38, 0.88);
const MAT_CACTUS_DARK = flatMat(0x3a522a, 0.9);
const MAT_BARK = flatMat(0x5e4631, 0.95);
const MAT_LEAF = flatMat(0x5f6e39, 0.9);
const MAT_ROCK = flatMat(0x826c56, 0.96);
const MAT_ROCK_DARK = flatMat(0x6b5845, 0.96);
const MAT_SANDBAG = flatMat(0xb89d6e, 0.95);
const MAT_WOOD = flatMat(0x6e4a2b, 0.92);
const MAT_ROOF = flatMat(0x9e4b2c, 0.88);
const MAT_DARK_WOOD = flatMat(0x422a17, 0.9);

/**
 * Iconic Caatinga Mandacaru Cactus
 */
export function createMandacaru(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunkH = 3.8 * scale;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * scale, 0.3 * scale, trunkH, 6), MAT_CACTUS);
  trunk.position.y = trunkH / 2;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  const armConfigs = [
    { y: trunkH * 0.45, dir: 1, len: 1.5 * scale, rotY: 0.2 },
    { y: trunkH * 0.62, dir: -1, len: 1.3 * scale, rotY: 1.9 },
    { y: trunkH * 0.55, dir: 1, len: 1.1 * scale, rotY: 3.7 }
  ];

  for (const cfg of armConfigs) {
    const pivot = new THREE.Group();
    pivot.position.y = cfg.y;
    pivot.rotation.y = cfg.rotY;

    const horiz = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16 * scale, 0.18 * scale, 0.65 * scale, 6),
      MAT_CACTUS_DARK
    );
    horiz.rotation.z = Math.PI / 2;
    horiz.position.x = 0.35 * scale * cfg.dir;
    horiz.castShadow = true;
    pivot.add(horiz);

    const vert = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15 * scale, 0.17 * scale, cfg.len, 6),
      MAT_CACTUS
    );
    vert.position.set(0.62 * scale * cfg.dir, cfg.len / 2, 0);
    vert.castShadow = true;
    pivot.add(vert);

    g.add(pivot);
  }

  return g;
}

/**
 * Low sprawling Xique-Xique cactus cluster
 */
export function createXiqueXique(scale = 1): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2 + Math.random() * 0.4;
    const len = (0.9 + Math.random() * 0.5) * scale;
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11 * scale, 0.14 * scale, len, 5),
      i % 2 === 0 ? MAT_CACTUS : MAT_CACTUS_DARK
    );
    stem.position.set(Math.cos(angle) * 0.35 * scale, len * 0.36, Math.sin(angle) * 0.35 * scale);
    stem.rotation.z = Math.cos(angle) * 0.55;
    stem.rotation.x = Math.sin(angle) * 0.55;
    stem.castShadow = true;
    g.add(stem);
  }
  return g;
}

/**
 * Gnarled Sertão Tree (Juazeiro / Jurema)
 */
export function createJuazeiro(scale = 1, dry = false): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22 * scale, 0.38 * scale, 2.6 * scale, 6),
    MAT_BARK
  );
  trunk.position.y = 1.3 * scale;
  trunk.rotation.z = 0.08;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  const canopyMat = dry ? flatMat(0x7d6b44, 0.95) : MAT_LEAF;
  const blobs = [
    [0, 3.0, 0, 1.5],
    [1.1, 2.7, 0.4, 1.05],
    [-1.0, 2.6, -0.5, 1.1],
    [0.2, 2.8, -1.0, 0.95]
  ];
  for (const [bx, by, bz, r] of blobs) {
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(r * scale, 0), canopyMat);
    crown.position.set(bx * scale, by * scale, bz * scale);
    crown.scale.y = 0.62;
    crown.castShadow = true;
    crown.receiveShadow = true;
    g.add(crown);
  }
  return g;
}

/**
 * Faceted Granite Boulder (Lajedo) with physics collider & tactical cover points
 */
export function addBoulder(
  parent: THREE.Group,
  colliders: ColliderBox[],
  coverPoints: CoverPoint[],
  pos: THREE.Vector3,
  size: THREE.Vector3,
  rotY = 0,
  addCover = true
): THREE.Mesh {
  const geo = new THREE.DodecahedronGeometry(1, 0);
  const mesh = new THREE.Mesh(geo, Math.random() > 0.4 ? MAT_ROCK : MAT_ROCK_DARK);
  mesh.position.copy(pos);
  mesh.scale.copy(size);
  mesh.rotation.set(Math.random() * 0.2, rotY, Math.random() * 0.2);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);

  const halfX = size.x * 0.78;
  const halfY = size.y * 0.85;
  const halfZ = size.z * 0.78;
  colliders.push({
    min: new THREE.Vector3(pos.x - halfX, pos.y - halfY, pos.z - halfZ),
    max: new THREE.Vector3(pos.x + halfX, pos.y + halfY, pos.z + halfZ),
    blocksBullets: true,
    label: 'Lajedo'
  });

  if (addCover && size.y >= 1.05) {
    // North & South cover spots behind the rock
    coverPoints.push(
      {
        position: new THREE.Vector3(pos.x, pos.y - size.y * 0.5, pos.z + halfZ + 1.15),
        coverNormal: new THREE.Vector3(0, 0, -1),
        factionHint: 'ally'
      },
      {
        position: new THREE.Vector3(pos.x, pos.y - size.y * 0.5, pos.z - halfZ - 1.15),
        coverNormal: new THREE.Vector3(0, 0, 1),
        factionHint: 'enemy'
      }
    );
  }

  return mesh;
}

/**
 * Mossoró 1927 Street Trench / Sandbag Barricade
 */
export function addSandbagTrench(
  parent: THREE.Group,
  colliders: ColliderBox[],
  coverPoints: CoverPoint[],
  pos: THREE.Vector3,
  length: number,
  rotY = 0,
  factionHint: 'enemy' | 'ally' | 'any' = 'enemy'
): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(pos);
  g.rotation.y = rotY;

  const height = 1.25;
  const depth = 1.0;

  // Stacked stylized sandbags
  const cols = Math.max(3, Math.floor(length / 0.85));
  const bagW = length / cols;
  for (let row = 0; row < 3; row++) {
    const offset = row % 2 === 0 ? 0 : bagW * 0.25;
    for (let c = 0; c < cols; c++) {
      const bag = new THREE.Mesh(
        new THREE.BoxGeometry(bagW * 0.94, 0.38, depth * (1 - row * 0.1)),
        row === 1 ? flatMat(0xa88d60, 0.95) : MAT_SANDBAG
      );
      bag.position.set(
        -length / 2 + bagW * (c + 0.5) + offset * 0.3,
        0.2 + row * 0.36,
        (Math.random() - 0.5) * 0.08
      );
      bag.castShadow = true;
      bag.receiveShadow = true;
      g.add(bag);
    }
  }

  // Timber stakes reinforcing the trench
  for (let i = -1; i <= 1; i++) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.4, 0.14), MAT_WOOD);
    post.position.set((i * length) / 2.6, 0.7, -depth * 0.45);
    post.castShadow = true;
    g.add(post);
  }

  parent.add(g);

  // Axis-aligned bounding box collider (handles 0 or PI/2 cleanly)
  const cos = Math.abs(Math.cos(rotY));
  const sin = Math.abs(Math.sin(rotY));
  const halfX = (length * cos + depth * sin) * 0.5;
  const halfZ = (length * sin + depth * cos) * 0.5;

  colliders.push({
    min: new THREE.Vector3(pos.x - halfX, pos.y, pos.z - halfZ),
    max: new THREE.Vector3(pos.x + halfX, pos.y + height, pos.z + halfZ),
    blocksBullets: true,
    label: 'Trincheira'
  });

  // Cover points on both sides of the trench
  const normalBack = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
  const normalFront = normalBack.clone().negate();
  const right = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);

  const slots = length >= 5 ? [-length * 0.28, length * 0.28] : [0];
  for (const s of slots) {
    const base = pos.clone().addScaledVector(right, s);
    coverPoints.push({
      position: base.clone().addScaledVector(normalBack, 1.15),
      coverNormal: normalFront.clone(),
      factionHint
    });
    coverPoints.push({
      position: base.clone().addScaledVector(normalFront, 1.15),
      coverNormal: normalBack.clone(),
      factionHint: factionHint === 'enemy' ? 'ally' : 'enemy'
    });
  }

  return g;
}

/**
 * Modular Northeastern Colonial Adobe / Taipa House (Mossoró 1927)
 */
export function addColonialHouse(
  parent: THREE.Group,
  colliders: ColliderBox[],
  coverPoints: CoverPoint[],
  pos: THREE.Vector3,
  width: number,
  depth: number,
  height: number,
  facadeColor: number,
  rotY = 0
): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(pos);
  g.rotation.y = rotY;

  const wallMat = flatMat(facadeColor, 0.92);
  const trimMat = flatMat(0xe8dec6, 0.9);

  // Main body
  const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wallMat);
  body.position.y = height / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Colonial facade parapet (platibanda)
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(width + 0.16, 0.55, 0.35), trimMat);
  parapet.position.set(0, height + 0.22, depth / 2 - 0.1);
  parapet.castShadow = true;
  g.add(parapet);

  // Terracotta pitched roof behind parapet
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(Math.max(width, depth) * 0.68, 1.6, 4),
    MAT_ROOF
  );
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(width / Math.max(width, depth), 1, depth / Math.max(width, depth));
  roof.position.y = height + 0.72;
  roof.castShadow = true;
  g.add(roof);

  // Door & wooden shutters on front (+Z)
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.2, 0.14), MAT_DARK_WOOD);
  door.position.set(0, 1.1, depth / 2 + 0.03);
  g.add(door);

  const winOffsets = width >= 7 ? [-width * 0.32, width * 0.32] : [width * 0.28];
  for (const wx of winOffsets) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.35, 0.12), trimMat);
    frame.position.set(wx, 2.05, depth / 2 + 0.02);
    g.add(frame);
    const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.15, 0.15), MAT_WOOD);
    shutter.position.set(wx, 2.05, depth / 2 + 0.04);
    g.add(shutter);
  }

  parent.add(g);

  const cos = Math.abs(Math.cos(rotY));
  const sin = Math.abs(Math.sin(rotY));
  const halfX = (width * cos + depth * sin) * 0.5;
  const halfZ = (width * sin + depth * cos) * 0.5;

  colliders.push({
    min: new THREE.Vector3(pos.x - halfX, pos.y, pos.z - halfZ),
    max: new THREE.Vector3(pos.x + halfX, pos.y + height + 1.2, pos.z + halfZ),
    blocksBullets: true,
    label: 'Casario Colonial'
  });

  // Corner cover points near the street edge
  const forward = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
  const right = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
  coverPoints.push({
    position: pos.clone().addScaledVector(forward, depth * 0.5 + 1.2).addScaledVector(right, width * 0.42),
    coverNormal: forward.clone().negate(),
    factionHint: 'any'
  });

  return g;
}

/**
 * Landmark: Igreja de São Vicente (Mossoró, 1927) with elevated bell tower
 */
export function addChurchSaoVicente(
  parent: THREE.Group,
  colliders: ColliderBox[],
  coverPoints: CoverPoint[],
  pos: THREE.Vector3
): { group: THREE.Group; towerVantage: THREE.Vector3 } {
  const g = new THREE.Group();
  g.position.copy(pos);

  const whitePlaster = flatMat(0xf2ead7, 0.88);
  const ochreTrim = flatMat(0xc99c5b, 0.88);

  // Stone steps base
  const steps = new THREE.Mesh(new THREE.BoxGeometry(15, 0.7, 18), flatMat(0x9e8c72, 0.95));
  steps.position.y = 0.35;
  steps.receiveShadow = true;
  g.add(steps);

  // Main Nave
  const nave = new THREE.Mesh(new THREE.BoxGeometry(12.6, 7.6, 15.2), whitePlaster);
  nave.position.set(0, 4.5, -0.5);
  nave.castShadow = true;
  nave.receiveShadow = true;
  g.add(nave);

  // Pediment (Frontão colonial)
  const ped = new THREE.Mesh(new THREE.ConeGeometry(6.8, 3.4, 4), whitePlaster);
  ped.rotation.y = Math.PI / 4;
  ped.scale.set(1.3, 1, 0.25);
  ped.position.set(0, 9.6, 6.8);
  ped.castShadow = true;
  g.add(ped);

  // Central Bell Tower (Torre de São Vicente — historic sniper post!)
  const towerBase = new THREE.Mesh(new THREE.BoxGeometry(4.4, 13.5, 4.4), whitePlaster);
  towerBase.position.set(0, 7.45, 5.1);
  towerBase.castShadow = true;
  towerBase.receiveShadow = true;
  g.add(towerBase);

  // Belfry opening / parapet platform (where the Commander shoots from)
  const belfryPillars: [number, number][] = [
    [-1.7, -1.7],
    [1.7, -1.7],
    [-1.7, 1.7],
    [1.7, 1.7]
  ];
  for (const [px, pz] of belfryPillars) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.8, 0.65), ochreTrim);
    p.position.set(px, 15.6, 5.1 + pz);
    p.castShadow = true;
    g.add(p);
  }

  // Parapet railing around belfry
  const railFront = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.0, 0.35), ochreTrim);
  railFront.position.set(0, 14.7, 7.15);
  g.add(railFront);

  // Tower Spire + Cross
  const spire = new THREE.Mesh(new THREE.ConeGeometry(3.2, 4.2, 4), MAT_ROOF);
  spire.rotation.y = Math.PI / 4;
  spire.position.set(0, 19.0, 5.1);
  spire.castShadow = true;
  g.add(spire);

  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.8, 0.22), flatMat(0x2b2016, 0.6, 0.4));
  crossV.position.set(0, 21.8, 5.1);
  g.add(crossV);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 0.22), flatMat(0x2b2016, 0.6, 0.4));
  crossH.position.set(0, 22.1, 5.1);
  g.add(crossH);

  // Main arched wooden doors
  const mainDoor = new THREE.Mesh(new THREE.BoxGeometry(2.8, 4.0, 0.25), MAT_DARK_WOOD);
  mainDoor.position.set(0, 2.7, 7.25);
  g.add(mainDoor);

  // Side windows
  for (const sx of [-4.2, 4.2]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.2, 0.2), MAT_DARK_WOOD);
    win.position.set(sx, 4.6, 7.18);
    g.add(win);
  }

  parent.add(g);

  colliders.push({
    min: new THREE.Vector3(pos.x - 6.6, pos.y, pos.z - 8.3),
    max: new THREE.Vector3(pos.x + 6.6, pos.y + 18, pos.z + 7.4),
    blocksBullets: true,
    label: 'Igreja de São Vicente'
  });

  // Elevated sniper perch in the bell tower
  const towerVantage = new THREE.Vector3(pos.x, pos.y + 14.2, pos.z + 5.7);
  coverPoints.push({
    position: towerVantage.clone(),
    coverNormal: new THREE.Vector3(0, 0, 1),
    factionHint: 'enemy',
    elevated: true
  });

  return { group: g, towerVantage };
}

/**
 * Wooden Sertão Cart (Carroça) for street cover
 */
export function addWoodenCart(
  parent: THREE.Group,
  colliders: ColliderBox[],
  pos: THREE.Vector3,
  rotY = 0
): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(pos);
  g.rotation.y = rotY;

  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.75, 3.0), MAT_WOOD);
  bed.position.y = 1.05;
  bed.castShadow = true;
  bed.receiveShadow = true;
  g.add(bed);

  for (const side of [-1.05, 1.05]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.16, 10), MAT_DARK_WOOD);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(side, 0.7, 0);
    wheel.castShadow = true;
    g.add(wheel);
  }

  parent.add(g);

  colliders.push({
    min: new THREE.Vector3(pos.x - 1.35, pos.y, pos.z - 1.55),
    max: new THREE.Vector3(pos.x + 1.35, pos.y + 1.5, pos.z + 1.55),
    blocksBullets: true,
    label: 'Carroça'
  });

  return g;
}

/**
 * Rustic Wooden Fence (Cerca de Pau-a-Pique)
 */
export function addRusticFence(
  parent: THREE.Group,
  pos: THREE.Vector3,
  length: number,
  rotY = 0
): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(pos);
  g.rotation.y = rotY;

  const posts = Math.max(2, Math.floor(length / 2.2) + 1);
  for (let i = 0; i < posts; i++) {
    const x = -length / 2 + (i / (posts - 1)) * length;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.25, 5), MAT_BARK);
    post.position.set(x, 0.62, 0);
    post.castShadow = true;
    g.add(post);
  }
  for (const ry of [0.45, 0.92]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, length, 5), MAT_WOOD);
    rail.rotation.z = Math.PI / 2;
    rail.position.y = ry;
    g.add(rail);
  }
  parent.add(g);
  return g;
}
