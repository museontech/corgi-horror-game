import * as THREE from 'three';

export const ROOM_HALF = 7;
const WALL_HEIGHT = 4.2;

function createCarpetTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#9a8f82';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 6500; i++) {
    const x = (i * 97) % 512;
    const y = (i * 151) % 512;
    const tone = i % 3 === 0 ? 'rgba(255,248,238,0.06)' : 'rgba(40,34,28,0.06)';
    ctx.fillStyle = tone;
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  return tex;
}

function createCreamWallTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#cfc7bc';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 600; i++) {
    const px = (i * 61) % 256;
    const py = (i * 113) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,250,245,0.04)' : 'rgba(30,26,22,0.035)';
    ctx.fillRect(px, py, 4, 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  return tex;
}

function createRadialGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  grad.addColorStop(0.28, 'rgba(255,255,255,0.65)');
  grad.addColorStop(0.65, 'rgba(255,255,255,0.16)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addBoxMesh(parent, w, h, d, x, y, z, mat, castShadow = true, receiveShadow = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}

export function createRoom(scene) {
  const roomGroup = new THREE.Group();
  scene.add(roomGroup);

  const floorTex = createCarpetTexture();
  const wallTex = createCreamWallTexture();
  const glowTex = createRadialGlowTexture();

  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.94,
    metalness: 0.0,
  });

  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex,
    roughness: 0.92,
    metalness: 0.0,
  });

  const whiteWoodMat = new THREE.MeshStandardMaterial({
    color: 0xe6e2dc,
    roughness: 0.7,
    metalness: 0.02,
  });

  const whiteInnerMat = new THREE.MeshStandardMaterial({
    color: 0xd0ccc5,
    roughness: 0.8,
  });

  const baseboardMat = new THREE.MeshStandardMaterial({
    color: 0xdfd9d0,
    roughness: 0.72,
  });

  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0xd9d3ca,
    roughness: 0.95,
  });

  // Floor & Ceiling
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_HALF * 2, ROOM_HALF * 2), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  roomGroup.add(floor);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_HALF * 2, ROOM_HALF * 2), ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = WALL_HEIGHT;
  roomGroup.add(ceiling);

  // 4 Walls + White Baseboards
  const wallConfigs = [
    { w: ROOM_HALF * 2, x: 0, z: -ROOM_HALF, ry: 0 }, // North
    { w: ROOM_HALF * 2, x: 0, z: ROOM_HALF, ry: Math.PI }, // South
    { w: ROOM_HALF * 2, x: -ROOM_HALF, z: 0, ry: Math.PI / 2 }, // West
    { w: ROOM_HALF * 2, x: ROOM_HALF, z: 0, ry: -Math.PI / 2 }, // East
  ];

  for (const wc of wallConfigs) {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(wc.w, WALL_HEIGHT), wallMat);
    wall.position.set(wc.x, WALL_HEIGHT / 2, wc.z);
    wall.rotation.y = wc.ry;
    wall.receiveShadow = true;
    roomGroup.add(wall);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(wc.w, 0.16, 0.06), baseboardMat);
    trim.position.set(wc.x, 0.08, wc.z);
    trim.rotation.y = wc.ry;
    trim.receiveShadow = true;
    roomGroup.add(trim);
  }

  // White Nursery Door with dark lever handle on North-Left Wall (visible behind Corgi like video)
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1d1e22, roughness: 0.35, metalness: 0.7 });
  const doorGroup = new THREE.Group();
  doorGroup.position.set(-1.6, 1.32, -ROOM_HALF + 0.05);
  addBoxMesh(doorGroup, 1.56, 2.64, 0.08, 0, 0, 0, whiteInnerMat, false);
  addBoxMesh(doorGroup, 1.36, 2.52, 0.09, 0, -0.02, 0.02, whiteWoodMat, false);
  addBoxMesh(doorGroup, 0.06, 0.14, 0.04, 0.5, -0.08, 0.07, darkMetalMat, false);
  addBoxMesh(doorGroup, 0.22, 0.04, 0.04, 0.42, -0.08, 0.1, darkMetalMat, false);
  roomGroup.add(doorGroup);

  // Subtle Moonlit Window on West Wall
  const moonGlassMat = new THREE.MeshStandardMaterial({
    color: 0x1c2f4d,
    emissive: 0x3a64a1,
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });
  const winGroup = new THREE.Group();
  winGroup.position.set(-ROOM_HALF + 0.05, 2.35, 1.0);
  winGroup.rotation.y = Math.PI / 2;
  const winGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.5), moonGlassMat);
  winGroup.add(winGlass);
  addBoxMesh(winGroup, 2.26, 0.1, 0.09, 0, 0.78, 0.02, whiteWoodMat, false);
  addBoxMesh(winGroup, 2.26, 0.1, 0.12, 0, -0.78, 0.03, whiteWoodMat, false);
  addBoxMesh(winGroup, 0.09, 1.62, 0.09, -1.08, 0, 0.02, whiteWoodMat, false);
  addBoxMesh(winGroup, 0.09, 1.62, 0.09, 1.08, 0, 0.02, whiteWoodMat, false);
  addBoxMesh(winGroup, 0.06, 1.5, 0.06, 0, 0, 0.02, whiteWoodMat, false);
  addBoxMesh(winGroup, 2.1, 0.06, 0.06, 0, 0.04, 0.02, whiteWoodMat, false);
  roomGroup.add(winGroup);

  // Hanging Ceiling Lamp
  const cord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.016, 0.68, 8),
    darkMetalMat
  );
  cord.position.set(0, WALL_HEIGHT - 0.34, 0);
  roomGroup.add(cord);

  const shade = new THREE.Mesh(
    new THREE.ConeGeometry(0.4, 0.24, 20, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xded9d2, roughness: 0.6, side: THREE.DoubleSide })
  );
  shade.position.set(0, WALL_HEIGHT - 0.72, 0);
  roomGroup.add(shade);

  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff5db,
    emissive: 0xffd78c,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const bulbMesh = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 16), bulbMat);
  bulbMesh.position.set(0, WALL_HEIGHT - 0.78, 0);
  roomGroup.add(bulbMesh);

  // Single-source-of-truth furniture colliders (all corridors >= 2.0m)
  const obstacles = [
    { id: 'bed', minX: -6.7, maxX: -3.7, minZ: -6.4, maxZ: -2.8, height: 1.25 },
    { id: 'bookcase', minX: 1.8, maxX: 4.1, minZ: -6.7, maxZ: -5.7, height: 2.35 },
    { id: 'bench', minX: 4.5, maxX: 6.6, minZ: -6.7, maxZ: -5.6, height: 0.56 },
    { id: 'wardrobe', minX: 5.3, maxX: 6.7, minZ: -2.6, maxZ: -0.2, height: 2.8 },
    { id: 'center_table', minX: -1.1, maxX: 1.2, minZ: -0.7, maxZ: 0.9, height: 0.62 },
    { id: 'ottoman', minX: -3.6, maxX: -2.2, minZ: 2.3, maxZ: 3.6, height: 0.54 },
    { id: 'crate_sw', minX: -6.7, maxX: -5.2, minZ: 4.8, maxZ: 6.5, height: 1.0 },
    { id: 'crate_se', minX: 4.7, maxX: 6.6, minZ: 4.6, maxZ: 6.4, height: 1.1 },
  ];

  // 1. Bed with bright red blanket & white pillow (matches reference video)
  {
    const obs = obstacles[0];
    const cx = (obs.minX + obs.maxX) / 2;
    const cz = (obs.minZ + obs.maxZ) / 2;
    const w = obs.maxX - obs.minX;
    const d = obs.maxZ - obs.minZ;
    addBoxMesh(roomGroup, w, 0.32, d, cx, 0.25, cz, whiteWoodMat);
    addBoxMesh(roomGroup, w, 1.18, 0.16, cx, 0.59, obs.minZ + 0.08, whiteWoodMat);
    const mattressMat = new THREE.MeshStandardMaterial({ color: 0xebe6de, roughness: 0.9 });
    addBoxMesh(roomGroup, w - 0.16, 0.22, d - 0.22, cx, 0.5, cz + 0.05, mattressMat);
    const redBlanketMat = new THREE.MeshStandardMaterial({ color: 0xb22a2a, roughness: 0.88 });
    addBoxMesh(roomGroup, w - 0.08, 0.24, d * 0.62, cx, 0.52, cz + 0.55, redBlanketMat);
    const pillowMat = new THREE.MeshStandardMaterial({ color: 0xf7f4ee, roughness: 0.85 });
    addBoxMesh(roomGroup, 1.35, 0.14, 0.58, cx - 0.35, 0.66, obs.minZ + 0.56, pillowMat);
    addBoxMesh(roomGroup, 1.15, 0.14, 0.58, cx + 0.72, 0.66, obs.minZ + 0.56, pillowMat);
  }

  // 2. Tall White Open 4-Shelf Bookcase (matches reference video)
  {
    const obs = obstacles[1];
    const cx = (obs.minX + obs.maxX) / 2;
    const cz = (obs.minZ + obs.maxZ) / 2;
    const w = obs.maxX - obs.minX;
    const d = obs.maxZ - obs.minZ;
    // Backboard, side uprights, top, bottom
    addBoxMesh(roomGroup, w, obs.height, 0.08, cx, obs.height / 2, obs.minZ + 0.06, whiteInnerMat);
    addBoxMesh(roomGroup, 0.09, obs.height, d, obs.minX + 0.05, obs.height / 2, cz, whiteWoodMat);
    addBoxMesh(roomGroup, 0.09, obs.height, d, obs.maxX - 0.05, obs.height / 2, cz, whiteWoodMat);
    for (let s = 0; s < 5; s++) {
      const sy = 0.08 + s * 0.56;
      addBoxMesh(roomGroup, w, 0.08, d, cx, sy, cz, whiteWoodMat);
    }
  }

  // 3. Low White Side Bench
  {
    const obs = obstacles[2];
    const cx = (obs.minX + obs.maxX) / 2;
    const cz = (obs.minZ + obs.maxZ) / 2;
    const w = obs.maxX - obs.minX;
    const d = obs.maxZ - obs.minZ;
    addBoxMesh(roomGroup, w, 0.1, d, cx, 0.48, cz, whiteWoodMat);
    addBoxMesh(roomGroup, 0.12, 0.44, d - 0.08, obs.minX + 0.1, 0.22, cz, whiteWoodMat);
    addBoxMesh(roomGroup, 0.12, 0.44, d - 0.08, obs.maxX - 0.1, 0.22, cz, whiteWoodMat);
  }

  // 4. White Wardrobe
  {
    const obs = obstacles[3];
    const cx = (obs.minX + obs.maxX) / 2;
    const cz = (obs.minZ + obs.maxZ) / 2;
    const w = obs.maxX - obs.minX;
    const d = obs.maxZ - obs.minZ;
    addBoxMesh(roomGroup, w, obs.height, d, cx, obs.height / 2, cz, whiteWoodMat);
    addBoxMesh(roomGroup, 0.04, obs.height - 0.2, 0.04, obs.minX - 0.01, obs.height / 2, cz, whiteInnerMat, false);
  }

  // 5. Central Low Play Table (great for looping the Corgi)
  {
    const obs = obstacles[4];
    const cx = (obs.minX + obs.maxX) / 2;
    const cz = (obs.minZ + obs.maxZ) / 2;
    const w = obs.maxX - obs.minX;
    const d = obs.maxZ - obs.minZ;
    const woodTopMat = new THREE.MeshStandardMaterial({ color: 0xded5c8, roughness: 0.72 });
    addBoxMesh(roomGroup, w, 0.08, d, cx, 0.58, cz, woodTopMat);
    const lx = w / 2 - 0.12;
    const lz = d / 2 - 0.12;
    addBoxMesh(roomGroup, 0.1, 0.54, 0.1, cx - lx, 0.27, cz - lz, whiteWoodMat);
    addBoxMesh(roomGroup, 0.1, 0.54, 0.1, cx + lx, 0.27, cz - lz, whiteWoodMat);
    addBoxMesh(roomGroup, 0.1, 0.54, 0.1, cx - lx, 0.27, cz + lz, whiteWoodMat);
    addBoxMesh(roomGroup, 0.1, 0.54, 0.1, cx + lx, 0.27, cz + lz, whiteWoodMat);
  }

  // 6. Soft Ottoman
  {
    const obs = obstacles[5];
    const cx = (obs.minX + obs.maxX) / 2;
    const cz = (obs.minZ + obs.maxZ) / 2;
    const w = obs.maxX - obs.minX;
    const d = obs.maxZ - obs.minZ;
    addBoxMesh(roomGroup, w - 0.12, 0.22, d - 0.12, cx, 0.11, cz, whiteInnerMat);
    addBoxMesh(
      roomGroup,
      w,
      0.32,
      d,
      cx,
      0.38,
      cz,
      new THREE.MeshStandardMaterial({ color: 0x62737c, roughness: 0.9 })
    );
  }

  // 7 & 8. Toy Crates
  const crateMat = new THREE.MeshStandardMaterial({ color: 0xb6936c, roughness: 0.88 });
  const crateMatAlt = new THREE.MeshStandardMaterial({ color: 0x977653, roughness: 0.88 });
  for (const idx of [6, 7]) {
    const obs = obstacles[idx];
    const cx = (obs.minX + obs.maxX) / 2;
    const cz = (obs.minZ + obs.maxZ) / 2;
    const w = obs.maxX - obs.minX;
    const d = obs.maxZ - obs.minZ;
    addBoxMesh(roomGroup, w, 0.62, d, cx, 0.31, cz, crateMat);
    addBoxMesh(roomGroup, w * 0.66, obs.height - 0.62, d * 0.66, cx + 0.08, 0.62 + (obs.height - 0.62) / 2, cz - 0.08, crateMatAlt);
  }

  // Glowing Glass Jar Candle next to bed (matches reference video)
  const jarGroup = new THREE.Group();
  jarGroup.position.set(-3.15, 0, -2.9);
  const jarGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.44, 14),
    new THREE.MeshStandardMaterial({
      color: 0xdbe6f0,
      transparent: true,
      opacity: 0.38,
      roughness: 0.15,
    })
  );
  jarGlass.position.y = 0.22;
  const candleWax = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.24, 12),
    new THREE.MeshStandardMaterial({ color: 0xf4ead5, roughness: 0.85 })
  );
  candleWax.position.y = 0.12;
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffc65c });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.09, 8), flameMat);
  flame.position.y = 0.29;
  jarGroup.add(jarGlass, candleWax, flame);
  roomGroup.add(jarGroup);

  const jarCandleLight = new THREE.PointLight(0xffb154, 1.4, 3.8, 1.8);
  jarCandleLight.position.set(-3.15, 0.36, -2.9);
  scene.add(jarCandleLight);

  // --- 15 Scattered Colorful Floor Lightbulbs (signature look from reference video) ---
  const bulbSpecs = [
    { x: -1.65, z: 2.85, ry: 0.4, color: 0xffe49e, realLight: true },
    { x: -0.35, z: 3.15, ry: 2.1, color: 0x3888ff, realLight: true },
    { x: 1.05, z: 2.95, ry: -0.9, color: 0x2cff68, realLight: true },
    { x: 2.25, z: 2.15, ry: 1.4, color: 0xff3ba7, realLight: true },
    { x: -1.95, z: 1.25, ry: -2.4, color: 0x35f2ff, realLight: false },
    { x: 2.35, z: -0.95, ry: 0.8, color: 0xffa438, realLight: false },
    { x: -2.25, z: -1.95, ry: 1.9, color: 0xff3b4d, realLight: true },
    { x: -0.75, z: -2.45, ry: -0.5, color: 0xffe8a3, realLight: true },
    { x: 0.95, z: -2.75, ry: 2.6, color: 0x3b8bff, realLight: false },
    { x: 2.55, z: -3.25, ry: -1.7, color: 0x2eff70, realLight: false },
    { x: -1.25, z: -4.95, ry: 0.3, color: 0xff45b2, realLight: false },
    { x: 0.95, z: -4.85, ry: 2.8, color: 0xffcf70, realLight: false },
    { x: 3.15, z: 0.65, ry: -2.2, color: 0x45e6ff, realLight: false },
    { x: -4.35, z: 0.45, ry: 1.1, color: 0xff5a3c, realLight: false },
    { x: 1.85, z: 4.35, ry: -0.3, color: 0x52ff78, realLight: false },
  ];

  const socketMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.35, metalness: 0.8 });
  const floorBulbEntries = [];
  const floorPointLights = [];

  for (const spec of bulbSpecs) {
    const bulbAssembly = new THREE.Group();
    bulbAssembly.position.set(spec.x, 0.068, spec.z);
    bulbAssembly.rotation.y = spec.ry;

    const glassMat = new THREE.MeshStandardMaterial({
      color: spec.color,
      emissive: spec.color,
      emissiveIntensity: 1.5,
      roughness: 0.18,
      metalness: 0.05,
    });

    const glassSphere = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), glassMat);
    glassSphere.scale.set(1.0, 1.0, 1.35);
    glassSphere.position.set(0, 0, 0.045);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.045, 0.06, 10), socketMat);
    neck.rotation.x = Math.PI / 2;
    neck.position.set(0, 0, -0.045);

    bulbAssembly.add(glassSphere, neck);
    roomGroup.add(bulbAssembly);

    const glowDecalMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      color: spec.color,
      transparent: true,
      opacity: 0.25,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const glowDecal = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.45), glowDecalMat);
    glowDecal.rotation.x = -Math.PI / 2;
    glowDecal.position.set(spec.x, 0.014, spec.z);
    roomGroup.add(glowDecal);

    floorBulbEntries.push({ glassMat, glowDecalMat, phase: spec.x * 1.7 + spec.z });

    if (spec.realLight) {
      const pl = new THREE.PointLight(spec.color, 0.5, 4.4, 2.0);
      pl.position.set(spec.x, 0.26, spec.z);
      scene.add(pl);
      floorPointLights.push(pl);
    }
  }

  // --- Main Room Lighting Rig ---
  const hemiLight = new THREE.HemisphereLight(0xfff1dc, 0x6b6156, 1.08);
  scene.add(hemiLight);

  const overheadLight = new THREE.PointLight(0xfff0d6, 62, 28, 1.45);
  overheadLight.position.set(0, WALL_HEIGHT - 0.9, 0);
  overheadLight.castShadow = true;
  overheadLight.shadow.mapSize.set(1024, 1024);
  overheadLight.shadow.bias = -0.0015;
  scene.add(overheadLight);

  const moonLight = new THREE.SpotLight(0x6c9be0, 0, 22, Math.PI * 0.34, 0.72, 1.3);
  moonLight.position.set(-ROOM_HALF + 0.45, 2.75, 1.0);
  moonLight.target.position.set(1.2, 0, 0.5);
  scene.add(moonLight);
  scene.add(moonLight.target);

  const bearFlashlight = new THREE.SpotLight(0xfff2da, 0, 14.5, Math.PI * 0.26, 0.62, 1.35);
  bearFlashlight.castShadow = true;
  bearFlashlight.shadow.mapSize.set(1024, 1024);
  bearFlashlight.shadow.bias = -0.0012;
  scene.add(bearFlashlight);
  scene.add(bearFlashlight.target);

  const bearPersonalFill = new THREE.PointLight(0xd9e4f8, 0, 3.8, 1.7);
  scene.add(bearPersonalFill);

  const brightFogColor = new THREE.Color(0x28231e);
  const darkFogColor = new THREE.Color(0x060914);
  scene.background = brightFogColor.clone();
  scene.fog = new THREE.FogExp2(brightFogColor.getHex(), 0.015);

  let flickerSeed = 0;

  function updateLighting(phase, phaseTime, dt, bearTransform) {
    flickerSeed += dt * 36;

    if (phase === 'TITLE' || phase === 'INTRO_BRIGHT') {
      hemiLight.intensity = 1.08;
      hemiLight.color.setHex(0xfff1dc);
      hemiLight.groundColor.setHex(0x6b6156);
      overheadLight.intensity = 62;
      bulbMat.emissiveIntensity = 2.4;
      moonLight.intensity = 1.2;
      jarCandleLight.intensity = 1.2;
      bearFlashlight.intensity = 0;
      bearPersonalFill.intensity = 0;

      for (const b of floorBulbEntries) {
        b.glassMat.emissiveIntensity = 1.65;
        b.glowDecalMat.opacity = 0.26;
      }
      for (const pl of floorPointLights) {
        pl.intensity = 0.75;
      }

      scene.background.copy(brightFogColor);
      scene.fog.color.copy(brightFogColor);
      scene.fog.density = 0.015;
      return;
    }

    if (phase === 'FLICKER') {
      const wave =
        Math.sin(flickerSeed * 1.9) * 0.5 +
        Math.sin(flickerSeed * 4.7) * 0.3 +
        Math.cos(flickerSeed * 8.3) * 0.2;
      const dropOut = wave < -0.18 || (phaseTime > 0.72 && phaseTime < 0.92) || phaseTime > 1.15;
      const factor = dropOut ? 0.08 : 0.7 + Math.max(0, wave) * 0.45;
      overheadLight.intensity = 62 * factor;
      bulbMat.emissiveIntensity = 2.4 * factor;
      hemiLight.intensity = 0.28 + 0.75 * factor;
      moonLight.intensity = 5.5;
      jarCandleLight.intensity = 2.0;
      bearFlashlight.intensity = 0;
      bearPersonalFill.intensity = 0.5;
      bearPersonalFill.position.set(bearTransform.x, 0.7, bearTransform.z);

      for (const b of floorBulbEntries) {
        b.glassMat.emissiveIntensity = dropOut ? 2.9 : 1.9;
        b.glowDecalMat.opacity = dropOut ? 0.62 : 0.35;
      }
      for (const pl of floorPointLights) {
        pl.intensity = dropOut ? 2.4 : 1.1;
      }

      scene.background.copy(brightFogColor).lerp(darkFogColor, dropOut ? 0.86 : 0.42);
      scene.fog.color.copy(scene.background);
      scene.fog.density = dropOut ? 0.07 : 0.032;
      return;
    }

    // BLACKOUT_CHASE, CAPTURED, GAME_OVER
    overheadLight.intensity = 0;
    bulbMat.emissiveIntensity = 0.02;
    hemiLight.intensity = phase === 'CAPTURED' || phase === 'GAME_OVER' ? 0.16 : 0.24;
    hemiLight.color.setHex(0x3a4f7d);
    hemiLight.groundColor.setHex(0x0f1420);

    moonLight.intensity = 13;
    jarCandleLight.intensity = 2.6 + Math.sin(flickerSeed * 0.4) * 0.35;

    const fx = Math.sin(bearTransform.yaw);
    const fz = Math.cos(bearTransform.yaw);
    bearFlashlight.position.set(bearTransform.x + fx * 0.18, 0.48, bearTransform.z + fz * 0.18);
    bearFlashlight.target.position.set(bearTransform.x + fx * 5.2, 0.15, bearTransform.z + fz * 5.2);
    bearFlashlight.intensity = phase === 'CAPTURED' || phase === 'GAME_OVER' ? 8 : 38;

    bearPersonalFill.position.set(bearTransform.x, 0.82, bearTransform.z);
    bearPersonalFill.intensity = phase === 'CAPTURED' || phase === 'GAME_OVER' ? 1.5 : 2.8;

    for (const b of floorBulbEntries) {
      const shimmer = 0.92 + Math.sin(flickerSeed * 0.12 + b.phase) * 0.08;
      b.glassMat.emissiveIntensity = 3.5 * shimmer;
      b.glowDecalMat.opacity = 0.78 * shimmer;
    }
    for (const pl of floorPointLights) {
      pl.intensity = 3.1;
    }

    scene.background.copy(darkFogColor);
    scene.fog.color.copy(darkFogColor);
    scene.fog.density = phase === 'CAPTURED' || phase === 'GAME_OVER' ? 0.068 : 0.074;
  }

  return {
    obstacles,
    roomHalf: ROOM_HALF,
    spawnBear: new THREE.Vector3(0.2, 0, 4.2),
    spawnCorgi: new THREE.Vector3(-0.25, 0, -3.5),
    updateLighting,
  };
}
