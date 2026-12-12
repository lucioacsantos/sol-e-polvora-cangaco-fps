import * as THREE from 'three';

interface ActiveTracer {
  line: THREE.Line;
  life: number;
  maxLife: number;
}

interface ActivePuff {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

export class CombatEffectsManager {
  private group = new THREE.Group();
  private tracers: ActiveTracer[] = [];
  private puffs: ActivePuff[] = [];
  private puffGeo = new THREE.DodecahedronGeometry(0.16, 0);

  constructor(scene: THREE.Scene) {
    this.group.name = 'CombatEffects';
    scene.add(this.group);
  }

  public spawnTracer(from: THREE.Vector3, to: THREE.Vector3, color = 0xffe296): void {
    const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
    const mat = new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity: 0.85
    });
    const line = new THREE.Line(geo, mat);
    this.group.add(line);
    this.tracers.push({ line, life: 0.09, maxLife: 0.09 });
  }

  public spawnImpact(pos: THREE.Vector3, isFlesh = false): void {
    const count = isFlesh ? 5 : 4;
    const col = isFlesh ? 0x9e221b : 0xc7a372;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.85
      });
      const mesh = new THREE.Mesh(this.puffGeo, mat);
      mesh.position.copy(pos);
      const scale = isFlesh ? 0.55 : 0.85;
      mesh.scale.setScalar(scale);
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 3.4,
        Math.random() * 2.4 + 0.6,
        (Math.random() - 0.5) * 3.4
      );
      this.group.add(mesh);
      this.puffs.push({ mesh, vel, life: 0.36, maxLife: 0.36 });
    }
  }

  public spawnGunpowderSmoke(pos: THREE.Vector3): void {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xd8d2c7,
      transparent: true,
      opacity: 0.48
    });
    const mesh = new THREE.Mesh(this.puffGeo, mat);
    mesh.position.copy(pos);
    mesh.scale.setScalar(0.95);
    this.group.add(mesh);
    this.puffs.push({
      mesh,
      vel: new THREE.Vector3((Math.random() - 0.5) * 0.6, 0.9, (Math.random() - 0.5) * 0.6),
      life: 0.55,
      maxLife: 0.55
    });
  }

  public update(dt: number): void {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.group.remove(t.line);
        t.line.geometry.dispose();
        (t.line.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      } else {
        (t.line.material as THREE.LineBasicMaterial).opacity = t.life / t.maxLife;
      }
    }

    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.group.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.puffs.splice(i, 1);
      } else {
        p.mesh.position.addScaledVector(p.vel, dt);
        p.vel.y -= dt * 2.5;
        const ratio = p.life / p.maxLife;
        p.mesh.scale.setScalar(0.6 + (1 - ratio) * 1.4);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = ratio * 0.65;
      }
    }
  }

  public dispose(scene: THREE.Scene): void {
    for (const t of this.tracers) {
      t.line.geometry.dispose();
      (t.line.material as THREE.Material).dispose();
    }
    for (const p of this.puffs) {
      (p.mesh.material as THREE.Material).dispose();
    }
    this.puffGeo.dispose();
    scene.remove(this.group);
  }
}
