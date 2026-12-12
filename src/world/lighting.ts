import * as THREE from 'three';
import { TimeOfDay } from '../types';

export interface AtmosphereHandle {
  group: THREE.Group;
  update: (dt: number, playerPos: THREE.Vector3) => void;
}

interface LightingPreset {
  skyColor: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  rain: boolean;
}

const PRESETS: Record<TimeOfDay, LightingPreset> = {
  manha: {
    skyColor: 0xe8c796,
    fogColor: 0xe3be88,
    fogDensity: 0.0085,
    sunColor: 0xffe4b5,
    sunIntensity: 2.0,
    sunPos: [48, 34, 24],
    hemiSky: 0xfff1d6,
    hemiGround: 0x875f3c,
    hemiIntensity: 0.9,
    rain: false
  },
  meiodia: {
    skyColor: 0xe7c58a,
    fogColor: 0xdfb97a,
    fogDensity: 0.0075,
    sunColor: 0xfff3d4,
    sunIntensity: 2.5,
    sunPos: [18, 64, 14],
    hemiSky: 0xfff7e2,
    hemiGround: 0x9c6e42,
    hemiIntensity: 1.0,
    rain: false
  },
  entardecer: {
    skyColor: 0xc96c3e,
    fogColor: 0xc46b3b,
    fogDensity: 0.0105,
    sunColor: 0xff9a52,
    sunIntensity: 2.1,
    sunPos: [-56, 20, -28],
    hemiSky: 0xffb878,
    hemiGround: 0x5c3621,
    hemiIntensity: 0.78,
    rain: false
  },
  noite: {
    skyColor: 0x161b29,
    fogColor: 0x1a2030,
    fogDensity: 0.015,
    sunColor: 0x9eb4d9,
    sunIntensity: 0.75,
    sunPos: [-25, 45, 30],
    hemiSky: 0x3b4a6e,
    hemiGround: 0x1f1914,
    hemiIntensity: 0.52,
    rain: false
  },
  tempestade: {
    skyColor: 0x5e605d,
    fogColor: 0x6c685f,
    fogDensity: 0.0125,
    sunColor: 0xd9d2c1,
    sunIntensity: 1.25,
    sunPos: [20, 46, -24],
    hemiSky: 0x9aa09e,
    hemiGround: 0x4f4335,
    hemiIntensity: 0.85,
    rain: true
  }
};

export function setupSertaoAtmosphere(
  scene: THREE.Scene,
  timeOfDay: TimeOfDay,
  mobileOptimized = false
): AtmosphereHandle {
  const preset = PRESETS[timeOfDay] ?? PRESETS.meiodia;
  const group = new THREE.Group();
  group.name = 'AtmosphereGroup';

  scene.background = new THREE.Color(preset.skyColor);
  scene.fog = new THREE.FogExp2(preset.fogColor, preset.fogDensity);

  // Hemisphere ambient light
  const hemi = new THREE.HemisphereLight(preset.hemiSky, preset.hemiGround, preset.hemiIntensity);
  group.add(hemi);

  // Directional Sun / Moon light with shadow map
  const sun = new THREE.DirectionalLight(preset.sunColor, preset.sunIntensity);
  sun.position.set(...preset.sunPos);
  sun.castShadow = true;
  const shadowRes = mobileOptimized ? 1024 : 2048;
  sun.shadow.mapSize.width = shadowRes;
  sun.shadow.mapSize.height = shadowRes;
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 180;
  const d = 62;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  sun.shadow.bias = -0.0008;
  group.add(sun);

  // Stylized Sun or Moon disc in sky
  if (!preset.rain) {
    const discGeo = new THREE.CircleGeometry(timeOfDay === 'noite' ? 4.5 : 7.5, 16);
    const discMat = new THREE.MeshBasicMaterial({
      color: timeOfDay === 'noite' ? 0xe8f0ff : 0xfff0c2,
      fog: false
    });
    const disc = new THREE.Mesh(discGeo, discMat);
    const dir = new THREE.Vector3(...preset.sunPos).normalize().multiplyScalar(140);
    disc.position.copy(dir);
    disc.lookAt(0, 0, 0);
    group.add(disc);
  }

  // Stylized drifting Sertão dust OR June 13 Mossoró rain
  const count = preset.rain ? (mobileOptimized ? 360 : 750) : mobileOptimized ? 140 : 280;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 90;
    positions[i * 3 + 1] = Math.random() * 26 + 0.5;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 90;
  }

  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const pMat = new THREE.PointsMaterial({
    color: preset.rain ? 0xcad6db : 0xe3c38c,
    size: preset.rain ? 0.22 : 0.28,
    transparent: true,
    opacity: preset.rain ? 0.58 : 0.38,
    depthWrite: false
  });
  const particles = new THREE.Points(pGeo, pMat);
  group.add(particles);

  scene.add(group);

  const update = (dt: number, playerPos: THREE.Vector3) => {
    const posAttr = pGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < count; i++) {
      let x = posAttr.getX(i);
      let y = posAttr.getY(i);
      let z = posAttr.getZ(i);

      if (preset.rain) {
        y -= dt * 24;
        x -= dt * 3.5;
        if (y < 0.2) {
          y = 24 + Math.random() * 4;
          x = playerPos.x + (Math.random() - 0.5) * 75;
          z = playerPos.z + (Math.random() - 0.5) * 75;
        }
      } else {
        x += dt * 1.4;
        y += Math.sin(i + performance.now() * 0.001) * dt * 0.25;
        if (x > playerPos.x + 48) x = playerPos.x - 48;
        if (x < playerPos.x - 48) x = playerPos.x + 48;
        if (z > playerPos.z + 48) z = playerPos.z - 48;
        if (z < playerPos.z - 48) z = playerPos.z + 48;
      }

      posAttr.setXYZ(i, x, y, z);
    }
    posAttr.needsUpdate = true;
  };

  return { group, update };
}
