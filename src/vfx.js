import * as THREE from 'three';

const POOL_SIZE = 180;

export class CottonBurstSystem {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);

    this.items = [];
    this.activeCount = 0;

    const tuftGeo = new THREE.SphereGeometry(0.038, 8, 8);
    const tuftMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x363a45,
      emissiveIntensity: 0.48,
      roughness: 0.94,
      metalness: 0.0,
    });

    for (let i = 0; i < POOL_SIZE; i++) {
      const tuft = new THREE.Group();
      const s1 = new THREE.Mesh(tuftGeo, tuftMat);
      const s2 = new THREE.Mesh(tuftGeo, tuftMat);
      s2.position.set(0.026, 0.01, 0.008);
      s2.scale.setScalar(0.76);
      const s3 = new THREE.Mesh(tuftGeo, tuftMat);
      s3.position.set(-0.021, -0.008, 0.018);
      s3.scale.setScalar(0.68);
      tuft.add(s1, s2, s3);
      tuft.visible = false;
      this.group.add(tuft);

      this.items.push({
        mesh: tuft,
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        age: 0,
        settled: false,
        baseScale: 0.78 + (i % 5) * 0.17,
      });
    }

    // Shredded plush remains pile shown when bear is torn apart at end of capture
    this.remainsGroup = new THREE.Group();
    this.remainsGroup.visible = false;
    scene.add(this.remainsGroup);

    const remainCottonMat = new THREE.MeshStandardMaterial({
      color: 0xf7f5f0,
      emissive: 0x2c2e36,
      emissiveIntensity: 0.4,
      roughness: 0.96,
    });
    const scrapMat = new THREE.MeshStandardMaterial({
      color: 0x5c3c28,
      roughness: 0.92,
    });

    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2 + (i % 3) * 0.3;
      const dist = (i % 4) * 0.085;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.085 + (i % 3) * 0.024, 9, 8), remainCottonMat);
      puff.position.set(Math.cos(ang) * dist, 0.055 + (i % 2) * 0.025, Math.sin(ang) * dist);
      puff.scale.set(1.2, 0.7, 1.1);
      this.remainsGroup.add(puff);
    }
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.5;
      const scrap = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 0.08), scrapMat);
      scrap.position.set(Math.cos(ang) * 0.18, 0.03, Math.sin(ang) * 0.18);
      scrap.rotation.set(0.1 * i, ang, 0.2);
      this.remainsGroup.add(scrap);
    }
  }

  emitBurst(worldPos, count = 20, extraVel = { x: 0, y: 0, z: 0 }) {
    let spawned = 0;
    for (let i = 0; i < this.items.length && spawned < count; i++) {
      const item = this.items[i];
      if (item.active) continue;

      item.active = true;
      item.settled = false;
      item.age = 0;
      item.mesh.visible = true;
      item.mesh.position.set(
        worldPos.x + (Math.random() - 0.5) * 0.25,
        Math.max(0.16, worldPos.y + (Math.random() - 0.5) * 0.2),
        worldPos.z + (Math.random() - 0.5) * 0.25
      );
      item.mesh.scale.setScalar(item.baseScale);
      item.mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);

      const angle = Math.random() * Math.PI * 2;
      const horizSpeed = 1.4 + Math.random() * 3.5;
      item.vx = Math.cos(angle) * horizSpeed + (extraVel.x || 0) * 0.6;
      item.vy = 1.5 + Math.random() * 3.3 + (extraVel.y || 0) * 0.3;
      item.vz = Math.sin(angle) * horizSpeed + (extraVel.z || 0) * 0.6;

      item.rx = (Math.random() - 0.5) * 10;
      item.ry = (Math.random() - 0.5) * 10;
      item.rz = (Math.random() - 0.5) * 10;
      spawned++;
    }
    this._recount();
  }

  showRemains(worldPos) {
    this.remainsGroup.position.set(worldPos.x, 0, worldPos.z);
    this.remainsGroup.rotation.y = Math.random() * Math.PI * 2;
    this.remainsGroup.visible = true;
  }

  _recount() {
    let c = 0;
    for (let i = 0; i < this.items.length; i++) {
      if (this.items[i].active) c++;
    }
    this.activeCount = c;
  }

  getActiveCount() {
    return this.activeCount;
  }

  update(dt) {
    for (let i = 0; i < this.items.length; i++) {
      const item = this.items[i];
      if (!item.active) continue;
      item.age += dt;
      if (item.settled) continue;

      item.vy -= 6.8 * dt;
      const drag = Math.exp(-2.3 * dt);
      item.vx *= drag;
      item.vz *= drag;
      item.vy *= Math.exp(-1.1 * dt);

      item.vx += Math.sin(item.age * 9 + i) * 0.9 * dt;
      item.vz += Math.cos(item.age * 7 + i * 1.7) * 0.9 * dt;

      const m = item.mesh;
      m.position.x += item.vx * dt;
      m.position.y += item.vy * dt;
      m.position.z += item.vz * dt;
      m.rotation.x += item.rx * dt;
      m.rotation.y += item.ry * dt;
      m.rotation.z += item.rz * dt;

      if (m.position.y <= 0.048) {
        m.position.y = 0.048;
        if (Math.abs(item.vy) > 0.55) {
          item.vy = -item.vy * 0.28;
          item.vx *= 0.55;
          item.vz *= 0.55;
        } else {
          item.vy = 0;
          item.vx = 0;
          item.vz = 0;
          item.settled = true;
        }
      }
    }
  }

  reset() {
    for (let i = 0; i < this.items.length; i++) {
      const item = this.items[i];
      item.active = false;
      item.settled = false;
      item.mesh.visible = false;
    }
    this.remainsGroup.visible = false;
    this.activeCount = 0;
  }
}
