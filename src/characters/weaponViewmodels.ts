import * as THREE from 'three';

export interface ViewmodelController {
  group: THREE.Group;
  setWeapon: (weaponId: string) => void;
  triggerFire: (isMelee?: boolean) => void;
  setReloading: (reloading: boolean) => void;
  update: (dt: number, moveSpeed: number, isAds: boolean, isSprinting: boolean) => void;
}

function vmMat(hex: number, roughness = 0.8, metalness = 0.1): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: hex,
    roughness,
    metalness,
    flatShading: true
  });
}

function buildHands(): THREE.Group {
  const g = new THREE.Group();
  const sleeve = vmMat(0x8c5830, 0.9); // Lampião's leather gibão sleeve
  const skin = vmMat(0xb8825a, 0.88);
  const cuff = vmMat(0x523118, 0.88);

  const rightSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.34), sleeve);
  rightSleeve.position.set(0.06, -0.1, 0.28);
  g.add(rightSleeve);

  const rightCuff = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.118, 0.04), cuff);
  rightCuff.position.set(0.06, -0.1, 0.12);
  g.add(rightCuff);

  const rightHand = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.085, 0.11), skin);
  rightHand.position.set(0.02, -0.07, 0.05);
  g.add(rightHand);

  return g;
}

function buildWeaponMesh(weaponId: string): { mesh: THREE.Group; flash: THREE.Mesh } {
  const g = new THREE.Group();
  const wood = vmMat(0x633b1d, 0.82);
  const steel = vmMat(0x2d2e30, 0.38, 0.78);
  const brass = vmMat(0xd49d3b, 0.3, 0.85);
  const blade = vmMat(0xc8cfd4, 0.22, 0.92);

  g.add(buildHands());

  const flash = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.11, 0),
    new THREE.MeshBasicMaterial({ color: 0xffd56e, transparent: true, opacity: 0.9 })
  );
  flash.visible = false;

  if (weaponId === 'winchester44') {
    // Winchester .44 "Papo Amarelo" (iconic brass receiver + lever loop + octagonal barrel)
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.09, 0.32), wood);
    stock.position.set(0, -0.04, 0.22);
    g.add(stock);

    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.088, 0.2), brass);
    receiver.position.set(0, -0.01, -0.02);
    g.add(receiver);

    // Lever loop under receiver
    const lever = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 6, 10), steel);
    lever.scale.set(0.4, 0.9, 1.5);
    lever.rotation.y = Math.PI / 2;
    lever.position.set(0, -0.075, 0.04);
    g.add(lever);

    const forend = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.065, 0.34), wood);
    forend.position.set(0, -0.022, -0.28);
    g.add(forend);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.72, 8), steel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.022, -0.46);
    g.add(barrel);

    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.64, 6), steel);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, -0.006, -0.43);
    g.add(tube);

    // Metallic iron sights (alça e massa de mira)
    const rearSight = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.024, 0.015), steel);
    rearSight.position.set(0, 0.045, -0.14);
    g.add(rearSight);
    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.032, 0.016), brass);
    frontSight.position.set(0, 0.048, -0.78);
    g.add(frontSight);

    flash.position.set(0, 0.022, -0.88);
    g.add(flash);
  } else if (weaponId === 'mauser7mm') {
    // Fuzil Mauser 1908 (7mm) — long bolt-action military rifle
    const fullStock = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.085, 0.78), wood);
    fullStock.position.set(0, -0.03, -0.14);
    g.add(fullStock);

    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.068, 0.22), steel);
    receiver.position.set(0, 0.015, -0.02);
    g.add(receiver);

    // Bolt handle sticking out to the right
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.09, 6), steel);
    bolt.rotation.z = Math.PI / 2;
    bolt.position.set(0.055, 0.018, 0.02);
    g.add(bolt);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.9, 8), steel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.026, -0.52);
    g.add(barrel);

    const rearSight = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.028, 0.03), steel);
    rearSight.position.set(0, 0.052, -0.2);
    g.add(rearSight);

    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.036, 0.016), steel);
    frontSight.position.set(0, 0.054, -0.92);
    g.add(frontSight);

    flash.position.set(0, 0.026, -1.02);
    g.add(flash);
  } else if (weaponId === 'revolver38') {
    // Smith & Wesson / Colt Revolver
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.14, 0.075), wood);
    grip.position.set(0, -0.07, 0.02);
    grip.rotation.x = 0.25;
    g.add(grip);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.072, 0.16), steel);
    frame.position.set(0, 0.0, -0.05);
    g.add(frame);

    const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.075, 8), steel);
    cylinder.rotation.x = Math.PI / 2;
    cylinder.position.set(0, 0.008, -0.06);
    g.add(cylinder);

    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.038, 0.26), steel);
    barrel.position.set(0, 0.026, -0.24);
    g.add(barrel);

    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.024, 0.018), brass);
    frontSight.position.set(0, 0.052, -0.35);
    g.add(frontSight);

    flash.position.set(0, 0.026, -0.44);
    g.add(flash);
  } else {
    // Punhal / Peixeira de Cangaceiro
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.18, 6), wood);
    handle.rotation.x = Math.PI / 4;
    handle.position.set(0, -0.04, 0.02);
    g.add(handle);

    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.022, 0.03), brass);
    guard.position.set(0, 0.02, -0.05);
    g.add(guard);

    const daggerBlade = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.42, 4), blade);
    daggerBlade.scale.set(0.35, 1, 1.15);
    daggerBlade.rotation.x = -Math.PI / 2.6;
    daggerBlade.position.set(0, 0.14, -0.22);
    g.add(daggerBlade);
  }

  return { mesh: g, flash };
}

export function createViewmodelController(): ViewmodelController {
  const group = new THREE.Group();
  group.name = 'FPS_Viewmodel';

  const weaponMap: Record<string, { mesh: THREE.Group; flash: THREE.Mesh }> = {
    winchester44: buildWeaponMesh('winchester44'),
    mauser7mm: buildWeaponMesh('mauser7mm'),
    revolver38: buildWeaponMesh('revolver38'),
    peixeira: buildWeaponMesh('peixeira')
  };

  for (const key of Object.keys(weaponMap)) {
    weaponMap[key].mesh.visible = false;
    group.add(weaponMap[key].mesh);
  }

  let activeId = 'winchester44';
  weaponMap[activeId].mesh.visible = true;

  let bobPhase = 0;
  let recoilKick = 0;
  let meleeSlash = 0;
  let flashTimer = 0;
  let reloading = false;
  let adsBlend = 0;

  const hipPos = new THREE.Vector3(0.24, -0.21, -0.34);
  const adsPos = new THREE.Vector3(0.0, -0.105, -0.25);

  return {
    group,
    setWeapon(weaponId: string) {
      if (!weaponMap[weaponId]) return;
      weaponMap[activeId].mesh.visible = false;
      activeId = weaponId;
      weaponMap[activeId].mesh.visible = true;
      recoilKick = 0.2;
    },
    triggerFire(isMelee = false) {
      if (isMelee) {
        meleeSlash = 1.0;
      } else {
        recoilKick = 1.0;
        flashTimer = 0.065;
        weaponMap[activeId].flash.visible = true;
        weaponMap[activeId].flash.rotation.z = Math.random() * Math.PI;
      }
    },
    setReloading(r: boolean) {
      reloading = r;
    },
    update(dt: number, moveSpeed: number, isAds: boolean, isSprinting: boolean) {
      const targetAds = isAds && activeId !== 'peixeira' && !reloading && !isSprinting ? 1 : 0;
      adsBlend += (targetAds - adsBlend) * Math.min(1, dt * 13);

      bobPhase += dt * (moveSpeed > 0.3 ? (isSprinting ? 12.5 : 8.2) : 1.6);
      const bobAmp = (moveSpeed > 0.3 ? 0.012 : 0.0025) * (1 - adsBlend * 0.8);

      recoilKick = Math.max(0, recoilKick - dt * 5.8);
      meleeSlash = Math.max(0, meleeSlash - dt * 4.5);

      if (flashTimer > 0) {
        flashTimer -= dt;
        if (flashTimer <= 0) {
          weaponMap[activeId].flash.visible = false;
        }
      }

      const pos = hipPos.clone().lerp(adsPos, adsBlend);
      pos.x += Math.cos(bobPhase * 0.5) * bobAmp;
      pos.y += Math.abs(Math.sin(bobPhase)) * bobAmp - (reloading ? 0.09 : 0);
      pos.z += recoilKick * 0.07 - Math.sin(meleeSlash * Math.PI) * 0.24;

      group.position.copy(pos);

      let rotX = recoilKick * 0.16 - (reloading ? 0.45 : 0) - (isSprinting ? 0.22 : 0);
      let rotY = isSprinting ? 0.35 : 0;
      let rotZ = reloading ? 0.32 : 0;

      if (meleeSlash > 0) {
        rotX -= Math.sin(meleeSlash * Math.PI) * 0.85;
        rotZ += Math.sin(meleeSlash * Math.PI) * 0.65;
      }

      group.rotation.set(rotX, rotY, rotZ);
    }
  };
}
