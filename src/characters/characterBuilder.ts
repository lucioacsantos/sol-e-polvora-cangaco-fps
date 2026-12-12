import * as THREE from 'three';
import { CharacterAppearance } from '../types';

export interface CharacterRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  muzzlePoint: THREE.Object3D;
  muzzleFlash: THREE.Mesh;
  hpBarBg: THREE.Mesh;
  hpBarFill: THREE.Mesh;
  hitMeshes: THREE.Mesh[];
  walkPhase: number;
  recoilTimer: number;
  hitFlashTimer: number;
  deadProgress: number;
}

function mat(hex: string | number, roughness = 0.9, metalness = 0.05): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: hex,
    roughness,
    metalness,
    flatShading: true
  });
}

/**
 * Builds a stylized low-poly articulated Cangaço or Mossoró Defender character
 */
export function createStylizedCharacter(
  entityId: string,
  team: 'ally' | 'enemy',
  appearance: CharacterAppearance,
  weaponId: string
): CharacterRig {
  const root = new THREE.Group();
  root.name = `Char_${entityId}`;

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const hitMeshes: THREE.Mesh[] = [];
  const registerHit = (mesh: THREE.Mesh, zone: 'head' | 'body') => {
    mesh.userData = { entityId, team, hitZone: zone };
    hitMeshes.push(mesh);
  };

  const coatMat = mat(appearance.coatColor, 0.88);
  const pantsMat = mat(appearance.pantsColor, 0.92);
  const skinMat = mat(appearance.skinColor, 0.86);
  const hatMat = mat(appearance.hatColor, 0.88);
  const trimMat = mat(appearance.hatTrim, 0.45, 0.55);
  const scarfMat = mat(appearance.scarfColor, 0.9);
  const leatherMat = mat('#3d2514', 0.85);
  const isCangaceiro = team === 'ally' || appearance.style === 'cangaceiro';

  // --- Legs ---
  const buildLeg = (xOffset: number): THREE.Group => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOffset, 0.82, 0);

    const legMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.72, 0.22), pantsMat);
    legMesh.position.y = -0.36;
    legMesh.castShadow = true;
    registerHit(legMesh, 'body');
    legPivot.add(legMesh);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.14, 0.3), leatherMat);
    boot.position.set(0, -0.75, 0.04);
    boot.castShadow = true;
    legPivot.add(boot);

    return legPivot;
  };

  const leftLeg = buildLeg(-0.15);
  const rightLeg = buildLeg(0.15);
  bodyGroup.add(leftLeg, rightLeg);

  // --- Torso (Gibão / Farda) ---
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.68, 0.3), coatMat);
  torso.position.y = 1.16;
  torso.castShadow = true;
  torso.receiveShadow = true;
  registerHit(torso, 'body');
  bodyGroup.add(torso);

  // Belt
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.57, 0.1, 0.33), leatherMat);
  belt.position.y = 0.86;
  bodyGroup.add(belt);

  if (isCangaceiro) {
    // Iconic crossed ammo bandoliers (cartucheiras cruzadas)
    const strap1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.78, 0.34), leatherMat);
    strap1.position.y = 1.18;
    strap1.rotation.z = 0.52;
    bodyGroup.add(strap1);

    const strap2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.78, 0.34), leatherMat);
    strap2.position.y = 1.18;
    strap2.rotation.z = -0.52;
    bodyGroup.add(strap2);

    // Side bornais (embroidered cangaceiro bags)
    for (const sx of [-0.33, 0.33]) {
      const bornal = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.24), mat('#6e4826'));
      bornal.position.set(sx, 0.82, -0.02);
      bornal.castShadow = true;
      bodyGroup.add(bornal);
    }
  } else if (appearance.style === 'volante' || appearance.style === 'officer') {
    // Military backpack
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.18), mat('#4f4a36'));
    pack.position.set(0, 1.18, -0.22);
    pack.castShadow = true;
    bodyGroup.add(pack);
  }

  // Neck scarf (Lenço de cangaceiro / collar)
  const scarf = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.21, 0.12, 6), scarfMat);
  scarf.position.y = 1.52;
  bodyGroup.add(scarf);

  // --- Head & Iconic Hat ---
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.66;
  bodyGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.32, 0.3), skinMat);
  head.castShadow = true;
  registerHit(head, 'head');
  headGroup.add(head);

  // Eyes / Lampião round glasses
  if (appearance.hasGlasses) {
    const rimMat = mat('#1a140e', 0.3, 0.7);
    for (const gx of [-0.065, 0.065]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.01, 6, 10), rimMat);
      rim.position.set(gx, 0.02, 0.158);
      headGroup.add(rim);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.012), rimMat);
    bridge.position.set(0, 0.02, 0.158);
    headGroup.add(bridge);
  }

  // Hat construction based on faction/role
  const hatGroup = new THREE.Group();
  hatGroup.position.y = 0.16;
  headGroup.add(hatGroup);

  if (isCangaceiro) {
    // Traditional Chapéu de Couro do Cangaço (turned-up half-moon front brim!)
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.16, 7), hatMat);
    crown.position.y = 0.06;
    crown.castShadow = true;
    hatGroup.add(crown);

    const brimBack = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.03, 8), hatMat);
    brimBack.position.y = 0.0;
    brimBack.castShadow = true;
    hatGroup.add(brimBack);

    // Iconic upturned front leather flap (aba dobrada)
    const frontFlap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.045), hatMat);
    frontFlap.position.set(0, 0.11, 0.22);
    frontFlap.rotation.x = -0.22;
    frontFlap.castShadow = true;
    hatGroup.add(frontFlap);

    // Leather trim & golden stars/coins
    if (appearance.hatStars) {
      for (const sx of [-0.13, 0, 0.13]) {
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), trimMat);
        star.position.set(sx, sx === 0 ? 0.14 : 0.1, 0.25);
        hatGroup.add(star);
      }
    }
  } else if (appearance.style === 'officer') {
    // Military officer cap / kepi
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.17, 0.15, 8), hatMat);
    crown.position.y = 0.06;
    hatGroup.add(crown);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.18), leatherMat);
    visor.position.set(0, 0.01, 0.16);
    hatGroup.add(visor);
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.02), trimMat);
    badge.position.set(0, 0.08, 0.18);
    hatGroup.add(badge);
  } else {
    // Wide felt/straw hat for Mossoró militia or Volante soldier
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.33, 0.03, 8), hatMat);
    brim.castShadow = true;
    hatGroup.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.16, 7), hatMat);
    crown.position.y = 0.08;
    hatGroup.add(crown);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.182, 0.182, 0.035, 7), trimMat);
    band.position.y = 0.03;
    hatGroup.add(band);
  }

  // --- Arms + Held Rifle/Weapon ---
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.34, 1.42, 0);
  const leftArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.54, 0.15), coatMat);
  leftArmMesh.position.y = -0.22;
  leftArmMesh.castShadow = true;
  leftArm.add(leftArmMesh);
  bodyGroup.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.34, 1.42, 0);
  const rightArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.54, 0.15), coatMat);
  rightArmMesh.position.y = -0.22;
  rightArmMesh.castShadow = true;
  rightArm.add(rightArmMesh);

  // Stylized 3rd-person weapon held in right arm
  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(-0.08, -0.34, 0.34);
  const gunWood = mat('#59371d', 0.85);
  const gunMetal = mat('#2a2a2c', 0.45, 0.7);
  const gunBrass = mat('#c7973c', 0.35, 0.8);

  const isLongGun = weaponId !== 'revolver38' && weaponId !== 'peixeira';
  if (isLongGun) {
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 0.45), gunWood);
    stock.position.z = -0.15;
    weaponGroup.add(stock);

    const receiver = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.1, 0.22),
      weaponId === 'winchester44' ? gunBrass : gunMetal
    );
    receiver.position.z = 0.12;
    weaponGroup.add(receiver);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.78, 6), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, 0.56);
    weaponGroup.add(barrel);
  } else {
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.07), gunWood);
    grip.position.set(0, -0.05, 0);
    weaponGroup.add(grip);
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.3), gunMetal);
    barrel.position.set(0, 0.03, 0.15);
    weaponGroup.add(barrel);
  }

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.02, isLongGun ? 0.98 : 0.34);
  weaponGroup.add(muzzlePoint);

  const muzzleFlash = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.18, 0),
    new THREE.MeshBasicMaterial({ color: 0xffd26a, transparent: true, opacity: 0.9 })
  );
  muzzleFlash.position.copy(muzzlePoint.position);
  muzzleFlash.visible = false;
  weaponGroup.add(muzzleFlash);

  rightArm.add(weaponGroup);
  bodyGroup.add(rightArm);

  // Aim posture default
  rightArm.rotation.x = -1.25;
  leftArm.rotation.x = -1.05;
  leftArm.rotation.z = -0.25;

  // Floating minimal health bar above allies/enemies when damaged
  const hpBarBg = new THREE.Mesh(
    new THREE.PlaneGeometry(0.75, 0.08),
    new THREE.MeshBasicMaterial({ color: 0x1a120b, side: THREE.DoubleSide })
  );
  hpBarBg.position.set(0, 2.25, 0);
  hpBarBg.visible = false;
  root.add(hpBarBg);

  const hpBarFill = new THREE.Mesh(
    new THREE.PlaneGeometry(0.71, 0.05),
    new THREE.MeshBasicMaterial({
      color: team === 'ally' ? 0xd9a441 : 0xc93b24,
      side: THREE.DoubleSide
    })
  );
  hpBarFill.position.set(0, 2.25, 0.01);
  hpBarFill.visible = false;
  root.add(hpBarFill);

  return {
    root,
    bodyGroup,
    headGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    muzzlePoint,
    muzzleFlash,
    hpBarBg,
    hpBarFill,
    hitMeshes,
    walkPhase: Math.random() * 6,
    recoilTimer: 0,
    hitFlashTimer: 0,
    deadProgress: 0
  };
}

export function updateCharacterAnimation(
  rig: CharacterRig,
  dt: number,
  movingSpeed: number,
  crouching: boolean,
  alive: boolean,
  hpRatio: number,
  cameraPos: THREE.Vector3
): void {
  if (!alive) {
    rig.deadProgress = Math.min(1, rig.deadProgress + dt * 3.2);
    rig.bodyGroup.rotation.x = -rig.deadProgress * (Math.PI / 2);
    rig.bodyGroup.position.y = -rig.deadProgress * 0.65;
    rig.muzzleFlash.visible = false;
    rig.hpBarBg.visible = false;
    rig.hpBarFill.visible = false;
    return;
  }

  // Walking cycle
  if (movingSpeed > 0.25) {
    rig.walkPhase += dt * (4.2 + movingSpeed * 1.4);
    const swing = Math.sin(rig.walkPhase) * 0.55;
    rig.leftLeg.rotation.x = swing;
    rig.rightLeg.rotation.x = -swing;
    rig.bodyGroup.position.y = (crouching ? -0.35 : 0) + Math.abs(Math.cos(rig.walkPhase)) * 0.045;
  } else {
    rig.leftLeg.rotation.x *= 0.82;
    rig.rightLeg.rotation.x *= 0.82;
    const targetY = crouching ? -0.38 : 0;
    rig.bodyGroup.position.y += (targetY - rig.bodyGroup.position.y) * Math.min(1, dt * 10);
  }

  // Recoil & muzzle flash decay
  if (rig.recoilTimer > 0) {
    rig.recoilTimer = Math.max(0, rig.recoilTimer - dt);
    rig.muzzleFlash.visible = rig.recoilTimer > 0.08;
    rig.rightArm.rotation.x = -1.25 - rig.recoilTimer * 1.8;
  } else {
    rig.muzzleFlash.visible = false;
    rig.rightArm.rotation.x = -1.25;
  }

  // Hit flash tint
  if (rig.hitFlashTimer > 0) {
    rig.hitFlashTimer = Math.max(0, rig.hitFlashTimer - dt);
  }

  // Health bar billboard when damaged
  const showBar = hpRatio < 0.99;
  rig.hpBarBg.visible = showBar;
  rig.hpBarFill.visible = showBar;
  if (showBar) {
    rig.hpBarBg.lookAt(cameraPos);
    rig.hpBarFill.lookAt(cameraPos);
    rig.hpBarFill.scale.x = Math.max(0.01, hpRatio);
  }
}
