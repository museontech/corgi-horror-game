import * as THREE from 'three';

function setShadows(obj) {
  obj.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

export function createProceduralBear() {
  const root = new THREE.Group();
  const modelRoot = new THREE.Group();
  root.add(modelRoot);

  const brownMat = new THREE.MeshStandardMaterial({ color: 0x8b5a3c, roughness: 0.92, metalness: 0.02 });
  const tanMat = new THREE.MeshStandardMaterial({ color: 0xcfa982, roughness: 0.9, metalness: 0.02 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x151211, roughness: 0.25, metalness: 0.15 });
  const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xaa2329, roughness: 0.55 });
  const seamMat = new THREE.MeshStandardMaterial({ color: 0x4f301e, roughness: 0.95 });

  // Torso
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 14), brownMat);
  torso.scale.set(0.95, 1.15, 0.85);
  torso.position.set(0, 0.31, 0);
  modelRoot.add(torso);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), tanMat);
  belly.scale.set(0.88, 1.08, 0.45);
  belly.position.set(0, 0.3, 0.13);
  modelRoot.add(belly);

  // Plush stitch line on belly
  for (let i = 0; i < 4; i++) {
    const stitch = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.008, 0.01), seamMat);
    stitch.position.set(0, 0.23 + i * 0.045, 0.195);
    modelRoot.add(stitch);
  }

  // Red bow at neck
  const bowLeft = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.08, 8), ribbonMat);
  bowLeft.rotation.z = -Math.PI / 2;
  bowLeft.position.set(-0.045, 0.48, 0.14);
  const bowRight = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.08, 8), ribbonMat);
  bowRight.rotation.z = Math.PI / 2;
  bowRight.position.set(0.045, 0.48, 0.14);
  const bowKnot = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 10), ribbonMat);
  bowKnot.position.set(0, 0.48, 0.15);
  modelRoot.add(bowLeft, bowRight, bowKnot);

  // Head group
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.56, 0.01);
  modelRoot.add(headPivot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 18, 16), brownMat);
  head.scale.set(1.06, 0.96, 1.0);
  headPivot.add(head);

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.078, 14, 12), tanMat);
  muzzle.scale.set(1.1, 0.85, 0.95);
  muzzle.position.set(0, -0.035, 0.135);
  headPivot.add(muzzle);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 10), darkMat);
  nose.scale.set(1.25, 0.85, 0.8);
  nose.position.set(0, -0.015, 0.205);
  headPivot.add(nose);

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.021, 10, 10), darkMat);
  eyeL.position.set(-0.068, 0.035, 0.145);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.068;
  headPivot.add(eyeL, eyeR);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 12), brownMat);
    ear.scale.set(1, 1, 0.55);
    ear.position.set(side * 0.135, 0.13, -0.01);
    const earInner = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), tanMat);
    earInner.scale.set(1, 1, 0.45);
    earInner.position.set(side * 0.135, 0.128, 0.012);
    headPivot.add(ear, earInner);
  }

  // Arms
  const armL = new THREE.Group();
  armL.position.set(-0.2, 0.42, 0.02);
  const armLMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.13, 6, 10), brownMat);
  armLMesh.position.set(-0.02, -0.08, 0.02);
  armLMesh.rotation.z = 0.28;
  armL.add(armLMesh);
  modelRoot.add(armL);

  const armR = new THREE.Group();
  armR.position.set(0.2, 0.42, 0.02);
  const armRMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.13, 6, 10), brownMat);
  armRMesh.position.set(0.02, -0.08, 0.02);
  armRMesh.rotation.z = -0.28;
  armR.add(armRMesh);
  modelRoot.add(armR);

  // Legs
  const legL = new THREE.Group();
  legL.position.set(-0.095, 0.16, 0.01);
  const legLMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.1, 6, 10), brownMat);
  legLMesh.position.set(0, -0.08, 0.01);
  const pawL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), tanMat);
  pawL.scale.set(1, 0.68, 1.2);
  pawL.position.set(0, -0.13, 0.035);
  legL.add(legLMesh, pawL);
  modelRoot.add(legL);

  const legR = new THREE.Group();
  legR.position.set(0.095, 0.16, 0.01);
  const legRMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.1, 6, 10), brownMat);
  legRMesh.position.set(0, -0.08, 0.01);
  const pawR = pawL.clone();
  legR.add(legRMesh, pawR);
  modelRoot.add(legR);

  setShadows(modelRoot);

  let walkPhase = 0;

  return {
    root,
    modelRoot,
    source: 'procedural',
    meta: {
      name: 'Procedural Plush Bear',
      bones: 5,
      clips: ['procedural_idle', 'procedural_run', 'procedural_flail'],
    },
    applyCalibration(scale = 1, yawDeg = 0) {
      modelRoot.scale.setScalar(scale);
      modelRoot.rotation.y = THREE.MathUtils.degToRad(yawDeg);
    },
    updateAnimation(dt, moveSpeed, mode, time) {
      if (mode === 'captured') {
        const flail = Math.sin(time * 24);
        armL.rotation.x = -1.2 + flail * 0.9;
        armR.rotation.x = -1.2 - flail * 0.9;
        armL.rotation.z = 0.65;
        armR.rotation.z = -0.65;
        legL.rotation.x = Math.sin(time * 28) * 0.95;
        legR.rotation.x = -Math.sin(time * 28) * 0.95;
        headPivot.rotation.z = Math.sin(time * 20) * 0.32;
        headPivot.rotation.x = 0.25;
        modelRoot.position.y = 0;
        return;
      }

      if (moveSpeed > 0.2) {
        walkPhase += dt * (4.2 + moveSpeed * 2.1);
        const swing = Math.min(1, moveSpeed / 4.2) * 0.85;
        legL.rotation.x = Math.sin(walkPhase) * swing;
        legR.rotation.x = -Math.sin(walkPhase) * swing;
        armL.rotation.x = -Math.sin(walkPhase) * swing * 0.85;
        armR.rotation.x = Math.sin(walkPhase) * swing * 0.85;
        armL.rotation.z = 0;
        armR.rotation.z = 0;
        headPivot.rotation.z = Math.sin(walkPhase) * 0.08;
        headPivot.rotation.x = 0.06;
        modelRoot.position.y = Math.abs(Math.sin(walkPhase)) * 0.045;
      } else {
        const breath = Math.sin(time * 2.6);
        legL.rotation.x *= 0.85;
        legR.rotation.x *= 0.85;
        armL.rotation.x = breath * 0.06;
        armR.rotation.x = -breath * 0.06;
        armL.rotation.z = 0;
        armR.rotation.z = 0;
        headPivot.rotation.z = breath * 0.04;
        headPivot.rotation.x = breath * 0.03;
        modelRoot.position.y = 0;
      }
    },
    getMouthAnchorWorld(outVec) {
      return root.getWorldPosition(outVec);
    },
    setHorrorEyes() {},
    setThrash() {},
  };
}

export function createProceduralCorgi() {
  const root = new THREE.Group();
  const modelRoot = new THREE.Group();
  root.add(modelRoot);

  const gingerMat = new THREE.MeshStandardMaterial({ color: 0xd9873d, roughness: 0.78 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.84 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x161210, roughness: 0.35 });
  const pinkMat = new THREE.MeshStandardMaterial({ color: 0xc97b84, roughness: 0.8 });
  const toothMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f0, roughness: 0.35 });
  const eyeNormalMat = new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 0.15, metalness: 0.2 });
  const eyeHorrorMat = new THREE.MeshStandardMaterial({
    color: 0xff1e1e,
    emissive: 0xff1515,
    emissiveIntensity: 3.4,
    roughness: 0.1,
  });

  // Elongated Corgi body (facing +Z)
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.72, 10, 16), gingerMat);
  body.rotation.x = Math.PI / 2;
  body.scale.set(1.04, 1.0, 0.96);
  body.position.set(0, 0.45, -0.06);
  modelRoot.add(body);

  const belly = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.64, 8, 12), whiteMat);
  belly.rotation.x = Math.PI / 2;
  belly.position.set(0, 0.37, -0.04);
  modelRoot.add(belly);

  // Fluffy white chest ruff
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 14), whiteMat);
  chest.scale.set(0.95, 1.05, 0.88);
  chest.position.set(0, 0.47, 0.34);
  modelRoot.add(chest);

  // Stubby Corgi tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.57, -0.58);
  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), gingerMat);
  tail.scale.set(0.85, 1.05, 1.35);
  tail.position.set(0, 0.03, -0.06);
  tailPivot.add(tail);
  modelRoot.add(tailPivot);

  // Head & Neck
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.63, 0.44);
  modelRoot.add(headPivot);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 16), gingerMat);
  cranium.scale.set(1.05, 0.95, 1.04);
  cranium.position.set(0, 0.05, 0.04);
  headPivot.add(cranium);

  // White face blaze
  const blaze = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.24, 0.08), whiteMat);
  blaze.position.set(0, 0.09, 0.25);
  blaze.rotation.x = -0.35;
  headPivot.add(blaze);

  // Upper snout
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.12, 0.27), whiteMat);
  snout.position.set(0, -0.01, 0.3);
  headPivot.add(snout);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 10), darkMat);
  nose.scale.set(1.15, 0.85, 0.9);
  nose.position.set(0, 0.025, 0.44);
  headPivot.add(nose);

  // Upper fangs
  const fangL = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.046, 6), toothMat);
  fangL.rotation.x = Math.PI;
  fangL.position.set(-0.058, -0.08, 0.37);
  const fangR = fangL.clone();
  fangR.position.x = 0.058;
  headPivot.add(fangL, fangR);

  // Hinged Lower Jaw
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.07, 0.16);
  const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.065, 0.24), whiteMat);
  lowerJaw.position.set(0, -0.015, 0.12);
  const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.02, 0.17), pinkMat);
  tongue.position.set(0, 0.02, 0.12);
  const lowFangL = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.038, 6), toothMat);
  lowFangL.position.set(-0.048, 0.03, 0.2);
  const lowFangR = lowFangL.clone();
  lowFangR.position.x = 0.048;
  jawPivot.add(lowerJaw, tongue, lowFangL, lowFangR);
  headPivot.add(jawPivot);

  // Mouth anchor right between jaws
  const mouthAnchor = new THREE.Object3D();
  mouthAnchor.position.set(0, -0.07, 0.44);
  headPivot.add(mouthAnchor);

  // Big Pointed Corgi Ears
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.115, 0.28, 4), gingerMat);
    ear.position.set(side * 0.17, 0.29, 0.02);
    ear.rotation.y = Math.PI / 4;
    ear.rotation.z = -side * 0.18;
    const earIn = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.2, 4), pinkMat);
    earIn.position.set(side * 0.165, 0.27, 0.055);
    earIn.rotation.y = Math.PI / 4;
    earIn.rotation.z = -side * 0.18;
    headPivot.add(ear, earIn);
  }

  // Eyes (cute dark vs glowing horror red)
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 12), eyeNormalMat);
  eyeL.position.set(-0.108, 0.095, 0.235);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 12), eyeNormalMat);
  eyeR.position.set(0.108, 0.095, 0.235);
  headPivot.add(eyeL, eyeR);

  const eyeGlowLight = new THREE.PointLight(0xff1e1e, 0, 2.8, 2);
  eyeGlowLight.position.set(0, 0.08, 0.34);
  headPivot.add(eyeGlowLight);

  // 4 Short Stubby Corgi Legs with white socks
  function makeLeg(x, z) {
    const legPivot = new THREE.Group();
    legPivot.position.set(x, 0.27, z);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.058, 0.2, 10), gingerMat);
    upper.position.set(0, -0.09, 0);
    const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.054, 0.1, 10), whiteMat);
    sock.position.set(0, -0.2, 0.01);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 10), whiteMat);
    paw.scale.set(1, 0.65, 1.3);
    paw.position.set(0, -0.245, 0.03);
    legPivot.add(upper, sock, paw);
    modelRoot.add(legPivot);
    return legPivot;
  }

  const legFL = makeLeg(-0.18, 0.28);
  const legFR = makeLeg(0.18, 0.28);
  const legBL = makeLeg(-0.18, -0.38);
  const legBR = makeLeg(0.18, -0.38);

  setShadows(modelRoot);

  let runPhase = 0;
  let horrorEyes = false;
  let thrashIntensity = 0;
  let thrashTime = 0;

  return {
    root,
    modelRoot,
    source: 'procedural',
    meta: {
      name: 'Procedural Horror Corgi',
      bones: 8,
      clips: ['procedural_idle', 'procedural_gallop', 'procedural_thrash'],
    },
    applyCalibration(scale = 1, yawDeg = 0) {
      modelRoot.scale.setScalar(scale);
      modelRoot.rotation.y = THREE.MathUtils.degToRad(yawDeg);
    },
    setHorrorEyes(active) {
      horrorEyes = Boolean(active);
      const mat = horrorEyes ? eyeHorrorMat : eyeNormalMat;
      eyeL.material = mat;
      eyeR.material = mat;
      eyeGlowLight.intensity = horrorEyes ? 2.4 : 0;
    },
    setThrash(intensity, time) {
      thrashIntensity = intensity;
      thrashTime = time;
    },
    getMouthAnchorWorld(outVec) {
      root.updateMatrixWorld(true);
      return mouthAnchor.getWorldPosition(outVec);
    },
    updateAnimation(dt, moveSpeed, mode, time) {
      if (mode === 'captured') {
        const whip = Math.sin(thrashTime * 22);
        const nod = Math.cos(thrashTime * 15);
        headPivot.rotation.y = whip * 0.65 * thrashIntensity;
        headPivot.rotation.z = whip * 0.45 * thrashIntensity;
        headPivot.rotation.x = -0.1 + nod * 0.25 * thrashIntensity;
        jawPivot.rotation.x = 0.48 + Math.abs(Math.sin(thrashTime * 18)) * 0.25;
        modelRoot.rotation.z = whip * 0.14 * thrashIntensity;
        legFL.rotation.x = -0.3;
        legFR.rotation.x = -0.3;
        legBL.rotation.x = 0.25;
        legBR.rotation.x = 0.25;
        tailPivot.rotation.y = Math.sin(thrashTime * 18) * 0.5;
        return;
      }

      modelRoot.rotation.z = 0;
      if (moveSpeed > 0.25) {
        runPhase += dt * (7 + moveSpeed * 2.5);
        const stride = Math.sin(runPhase) * 0.85;
        const opp = Math.sin(runPhase + Math.PI * 0.85) * 0.85;
        legFL.rotation.x = stride;
        legFR.rotation.x = stride * 0.85 + 0.15;
        legBL.rotation.x = opp;
        legBR.rotation.x = opp * 0.85 - 0.15;
        modelRoot.position.y = Math.abs(Math.cos(runPhase)) * 0.07;
        headPivot.rotation.x = 0.12 + Math.sin(runPhase * 2) * 0.08;
        headPivot.rotation.y = 0;
        headPivot.rotation.z = 0;
        jawPivot.rotation.x = 0.45 + Math.sin(runPhase * 2) * 0.12;
        tailPivot.rotation.y = Math.sin(time * 12) * 0.35;
      } else {
        const breath = Math.sin(time * 3.1);
        legFL.rotation.x *= 0.85;
        legFR.rotation.x *= 0.85;
        legBL.rotation.x *= 0.85;
        legBR.rotation.x *= 0.85;
        modelRoot.position.y = 0;
        headPivot.rotation.x = breath * 0.04;
        headPivot.rotation.y = Math.sin(time * 1.1) * 0.12;
        headPivot.rotation.z = 0;
        jawPivot.rotation.x = horrorEyes ? 0.28 : 0.08 + Math.max(0, breath) * 0.06;
        tailPivot.rotation.y = Math.sin(time * 6) * 0.4;
      }
    },
  };
}
