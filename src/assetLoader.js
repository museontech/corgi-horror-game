import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { TGALoader } from 'three/addons/loaders/TGALoader.js';
import { createProceduralBear, createProceduralCorgi } from './proceduralModels.js';

const BEAR_TARGET_HEIGHT = 0.54;
const CORGI_TARGET_HEIGHT = 1.15;

function getBasename(pathOrUrl) {
  const clean = String(pathOrUrl || '').split('?')[0].split('#')[0];
  const parts = clean.split(/[/\\]/);
  return decodeURIComponent(parts[parts.length - 1] || '');
}

function classifyTextureRole(filename) {
  const lower = filename.toLowerCase();
  if (/(normal|nrm|norm|_n\.|_nor\b)/.test(lower)) return 'normal';
  if (/(roughness|rough|_r\.|_rough)/.test(lower)) return 'roughness';
  if (/(metallic|metal|_m\.|_met)/.test(lower)) return 'metalness';
  if (/(ambient|occlusion|_ao\b)/.test(lower)) return 'ao';
  if (/(emissive|emit|_e\.)/.test(lower)) return 'emissive';
  return 'albedo';
}

function buildTextureLookup(textureEntries) {
  const lookup = new Map();
  let firstAlbedoUrl = '';
  for (const entry of textureEntries) {
    const base = getBasename(entry.name || entry.url).toLowerCase();
    if (!base) continue;
    if (!lookup.has(base)) {
      lookup.set(base, entry.url);
    }
    if (!firstAlbedoUrl && classifyTextureRole(base) === 'albedo') {
      firstAlbedoUrl = entry.url;
    }
  }
  // Common Meshy FBX internal base color filename alias
  if (firstAlbedoUrl && !lookup.has('material_basecolor.png')) {
    lookup.set('material_basecolor.png', firstAlbedoUrl);
  }
  return lookup;
}

function pickBestUrl(urls, keywords) {
  if (!urls || urls.length === 0) return '';
  for (const kw of keywords) {
    const match = urls.find((u) => getBasename(u).toLowerCase().includes(kw));
    if (match) return match;
  }
  return urls[0];
}

function createLoadingManager(textureLookup) {
  const manager = new THREE.LoadingManager();
  manager.addHandler(/\.tga$/i, new TGALoader(manager));

  manager.setURLModifier((url) => {
    if (!url || url.startsWith('data:')) return url;
    const base = getBasename(url).toLowerCase();
    if (base && textureLookup.has(base)) {
      return textureLookup.get(base);
    }
    return url;
  });
  return manager;
}

function loadTextureAsync(manager, url) {
  return new Promise((resolve) => {
    const isTga = /\.tga($|\?)/i.test(url);
    const loader = isTga ? new TGALoader(manager) : new THREE.TextureLoader(manager);
    loader.load(
      url,
      (tex) => resolve(tex),
      undefined,
      () => resolve(null)
    );
  });
}

async function applyTexturesAndMatPolish(rootObj, textureEntries, manager) {
  const grouped = { albedo: [], normal: [], roughness: [], metalness: [], ao: [] };
  for (const entry of textureEntries || []) {
    const name = entry.name || getBasename(entry.url);
    const role = classifyTextureRole(name);
    if (grouped[role]) grouped[role].push(entry.url);
  }

  let needsAlbedo = false;
  rootObj.traverse((child) => {
    if (!child.isMesh) return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    for (const m of mats) {
      if (!m) continue;
      if (!m.map || !m.map.image) needsAlbedo = true;
      if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
      if ('shininess' in m) {
        m.shininess = 12;
        m.specular?.setHex(0x222222);
      }
      if ('roughness' in m && m.roughness !== undefined) {
        m.roughness = Math.max(m.roughness, 0.78);
      }
    }
  });

  if (!needsAlbedo || textureEntries.length === 0) return;

  const albedoUrl = grouped.albedo[0] || '';
  const normalUrl = grouped.normal[0] || '';
  const roughUrl = grouped.roughness[0] || '';
  const metalUrl = grouped.metalness[0] || '';

  const [albedoTex, normalTex, roughTex, metalTex] = await Promise.all([
    albedoUrl ? loadTextureAsync(manager, albedoUrl) : Promise.resolve(null),
    normalUrl ? loadTextureAsync(manager, normalUrl) : Promise.resolve(null),
    roughUrl ? loadTextureAsync(manager, roughUrl) : Promise.resolve(null),
    metalUrl ? loadTextureAsync(manager, metalUrl) : Promise.resolve(null),
  ]);

  if (albedoTex) albedoTex.colorSpace = THREE.SRGBColorSpace;

  rootObj.traverse((child) => {
    if (!child.isMesh) return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    for (const m of mats) {
      if (!m) continue;
      if ((!m.map || !m.map.image) && albedoTex) {
        m.map = albedoTex;
        m.color?.setHex(0xffffff);
      }
      if (!m.normalMap && normalTex) m.normalMap = normalTex;
      if (!m.roughnessMap && roughTex) m.roughnessMap = roughTex;
      if (!m.metalnessMap && metalTex) m.metalnessMap = metalTex;
      m.needsUpdate = true;
    }
  });
}

function normalizeModelPivot(model, targetHeight) {
  const pivot = new THREE.Group();
  pivot.add(model);
  model.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  box.getSize(size);

  const rawHeight = size.y > 1e-4 ? size.y : Math.max(size.x, size.z, 1);
  const normScale = THREE.MathUtils.clamp(targetHeight / rawHeight, 0.0005, 500);

  model.scale.multiplyScalar(normScale);
  model.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(model);
  const scaledCenter = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);

  model.position.x -= scaledCenter.x;
  model.position.z -= scaledCenter.z;
  model.position.y -= scaledBox.min.y;
  model.updateMatrixWorld(true);

  return {
    pivot,
    size: scaledBox.getSize(new THREE.Vector3()),
  };
}

function selectAnimationClips(animations) {
  if (!animations || animations.length === 0) return {};
  const byRegex = (re) => animations.find((c) => re.test(c.name.toLowerCase()));
  const walkClip = byRegex(/(walk|stroll|patrol|move)/) || animations[0];
  const runClip = byRegex(/(run|chase|gallop|sprint|rush)/) || walkClip;
  const idleClip = byRegex(/(idle|stand|breath|wait|rest)/) || null;
  const attackClip = byRegex(/(bite|attack|catch|snap|thrash|shake)/) || null;
  return { idleClip, walkClip, runClip, attackClip };
}

function rotateBoneInRootAxis(bone, rootAxisLocal, modelRoot, angleRad) {
  if (!bone || Math.abs(angleRad) < 1e-5) return;
  const rootWorldQuat = new THREE.Quaternion();
  const boneWorldQuat = new THREE.Quaternion();
  modelRoot.getWorldQuaternion(rootWorldQuat);
  bone.getWorldQuaternion(boneWorldQuat);

  const worldAxis = rootAxisLocal.clone().applyQuaternion(rootWorldQuat).normalize();
  const invBoneQuat = boneWorldQuat.clone().invert();
  const localAxis = worldAxis.applyQuaternion(invBoneQuat).normalize();

  const qDelta = new THREE.Quaternion().setFromAxisAngle(localAxis, angleRad);
  bone.quaternion.multiply(qDelta);
}

function createExternalRig({
  object3d,
  animations,
  sourceName,
  targetHeight,
  isCorgi,
  showHorrorEyes = true,
  preferredMouthBone = '',
}) {
  const root = new THREE.Group();
  const modelRoot = new THREE.Group();
  root.add(modelRoot);

  const { pivot, size } = normalizeModelPivot(object3d, targetHeight);
  modelRoot.add(pivot);

  let boneCount = 0;
  let headBone = null;
  let neckBone = null;
  let jawBone = null;
  let eyeRightBone = null;
  let eyeLeftBone = null;
  let snoutTipBone = null;

  const bonesByLower = new Map();
  object3d.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m?.map) m.map.colorSpace = THREE.SRGBColorSpace;
      }
    }
    if (obj.isBone) {
      boneCount++;
      bonesByLower.set(obj.name.toLowerCase(), obj);
    }
  });

  if (preferredMouthBone && bonesByLower.has(preferredMouthBone.toLowerCase())) {
    jawBone = bonesByLower.get(preferredMouthBone.toLowerCase());
  }
  for (const [lname, bone] of bonesByLower.entries()) {
    if (!jawBone && (lname === 'jaw' || /jaw/.test(lname))) jawBone = bone;
    if (!headBone && (lname === 'head' || lname === 'mixamorig:head' || /^head$/.test(lname))) headBone = bone;
    if (!neckBone && (lname === 'neck1' || lname === 'neck_01' || /neck/.test(lname))) neckBone = bone;
    if (!eyeRightBone && (lname === 'head_01' || lname === 'head_02')) eyeRightBone = bone;
    if (!eyeLeftBone && (lname === 'head_03' || lname === 'head_04')) eyeLeftBone = bone;
    if (!snoutTipBone && (lname === 'head_12' || lname === 'head_11' || lname === 'headfront')) snoutTipBone = bone;
  }
  if (!headBone) {
    for (const [lname, bone] of bonesByLower.entries()) {
      if (/(head|neck)/.test(lname)) {
        headBone = bone;
        break;
      }
    }
  }

  const mixer = new THREE.AnimationMixer(object3d);
  const { idleClip, walkClip, runClip, attackClip } = selectAnimationClips(animations);
  const actions = {};
  if (idleClip) actions.idle = mixer.clipAction(idleClip);
  if (walkClip) actions.walk = mixer.clipAction(walkClip);
  if (runClip) actions.run = mixer.clipAction(runClip);
  if (attackClip) actions.attack = mixer.clipAction(attackClip);

  let activeAction = null;

  function playAction(action, { timeScale = 1, paused = false, freezeTime = 0 } = {}) {
    if (!action) return;
    if (action !== activeAction) {
      action.reset();
      action.setEffectiveWeight(1);
      action.play();
      if (activeAction) {
        activeAction.crossFadeTo(action, 0.16, false);
      }
      activeAction = action;
    }
    action.paused = paused;
    if (paused) {
      action.time = freezeTime;
      action.timeScale = 0;
    } else {
      action.timeScale = timeScale;
    }
  }

  // Initial non-T-pose neutral stance
  if (actions.idle) {
    playAction(actions.idle, { timeScale: 1, paused: false });
  } else if (actions.walk) {
    playAction(actions.walk, { paused: true, freezeTime: isCorgi ? 0.0 : 0.26 });
    mixer.update(0.001);
  }

  // Snapshot neutral bone quaternions so paused clips & post-mixer overrides never accumulate drift
  const restBoneQuats = new Map();
  object3d.traverse((obj) => {
    if (obj.isBone) restBoneQuats.set(obj, obj.quaternion.clone());
  });
  const restHeadQuat = headBone ? headBone.quaternion.clone() : null;
  const restNeckQuat = neckBone ? neckBone.quaternion.clone() : null;
  const restJawQuat = jawBone ? jawBone.quaternion.clone() : null;

  function restoreAllRestBones() {
    for (const [bone, quat] of restBoneQuats.entries()) {
      bone.quaternion.copy(quat);
    }
  }

  function restoreHeadChainRest() {
    if (neckBone && restNeckQuat) neckBone.quaternion.copy(restNeckQuat);
    if (headBone && restHeadQuat) headBone.quaternion.copy(restHeadQuat);
    if (jawBone && restJawQuat) jawBone.quaternion.copy(restJawQuat);
  }

  // Horror Glowing Pale-White Eyes for Corgi (sized from actual inter-eye distance)
  let horrorEyeMeshes = [];
  let eyeGlowLight = null;
  const fallbackMouthLocal = new THREE.Object3D();
  fallbackMouthLocal.position.set(0, size.y * 0.56, Math.max(0.35, size.z * 0.45));
  modelRoot.add(fallbackMouthLocal);

  if (isCorgi && showHorrorEyes) {
    root.updateMatrixWorld(true);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xf4f9ff });
    if (eyeLeftBone && eyeRightBone) {
      const pL = new THREE.Vector3();
      const pR = new THREE.Vector3();
      const boneScale = new THREE.Vector3();
      eyeLeftBone.getWorldPosition(pL);
      eyeRightBone.getWorldPosition(pR);
      eyeLeftBone.getWorldScale(boneScale);
      const eyeSpanWorld = Math.max(0.08, pL.distanceTo(pR));
      const worldRadius = eyeSpanWorld * 0.115;
      const localRadius = worldRadius / Math.max(0.001, boneScale.x);

      // Model faces +Z in local space; nudge eye spheres slightly forward onto cornea surface to avoid z-fighting.
      const eyeGeo = new THREE.SphereGeometry(localRadius, 12, 12);
      const rootQuat = new THREE.Quaternion();
      modelRoot.getWorldQuaternion(rootQuat);
      const worldFwd = new THREE.Vector3(0, 0, 1).applyQuaternion(rootQuat).normalize();

      for (const eBone of [eyeLeftBone, eyeRightBone]) {
        const mesh = new THREE.Mesh(eyeGeo, eyeMat);
        const boneWorldQuat = new THREE.Quaternion();
        eBone.getWorldQuaternion(boneWorldQuat);
        const localFwd = worldFwd.clone().applyQuaternion(boneWorldQuat.invert()).normalize();
        const fwdOffset = (eyeSpanWorld * 0.16) / Math.max(0.001, boneScale.x);
        mesh.position.copy(localFwd.multiplyScalar(fwdOffset));
        mesh.visible = false;
        eBone.add(mesh);
        horrorEyeMeshes.push(mesh);
      }

      if (headBone) {
        const headScale = new THREE.Vector3();
        headBone.getWorldScale(headScale);
        eyeGlowLight = new THREE.PointLight(0xeef6ff, 1.8, 2.2, 2);
        eyeGlowLight.visible = false;
        headBone.add(eyeGlowLight);
      }
    } else {
      const eyeGeo = new THREE.SphereGeometry(0.032, 8, 8);
      const eL = new THREE.Mesh(eyeGeo, eyeMat);
      eL.position.set(-0.085, size.y * 0.68, size.z * 0.36);
      const eR = new THREE.Mesh(eyeGeo, eyeMat);
      eR.position.set(0.085, size.y * 0.68, size.z * 0.36);
      eL.visible = false;
      eR.visible = false;
      modelRoot.add(eL, eR);
      horrorEyeMeshes.push(eL, eR);
    }
  }

  let baseScale = 1;
  let baseYawRad = 0;
  let thrashIntensity = 0;
  let thrashTime = 0;

  const axisUp = new THREE.Vector3(0, 1, 0);
  const axisFwd = new THREE.Vector3(0, 0, 1);
  const axisRight = new THREE.Vector3(1, 0, 0);

  return {
    root,
    modelRoot,
    source: 'external',
    meta: {
      name: sourceName,
      bones: boneCount,
      clips: (animations || []).map((c) => c.name || 'unnamed'),
      mouthBone: jawBone?.name || headBone?.name || 'fallback_front',
    },
    applyCalibration(scale = 1, yawDeg = 0) {
      baseScale = scale;
      baseYawRad = THREE.MathUtils.degToRad(yawDeg);
      modelRoot.scale.setScalar(baseScale);
      modelRoot.rotation.y = baseYawRad;
    },
    setHorrorEyes(active) {
      const on = Boolean(active);
      for (const m of horrorEyeMeshes) {
        m.visible = on;
      }
      if (eyeGlowLight) eyeGlowLight.visible = on;
    },
    setThrash(intensity, time) {
      thrashIntensity = intensity;
      thrashTime = time;
    },
    resetPose() {
      thrashIntensity = 0;
      thrashTime = 0;
      restoreAllRestBones();
      modelRoot.rotation.y = baseYawRad;
      modelRoot.rotation.z = 0;
      modelRoot.scale.setScalar(baseScale);
      object3d.updateMatrixWorld(true);
    },
    getPoseDebug() {
      const deg = (bone, restQuat) =>
        bone && restQuat
          ? Number(THREE.MathUtils.radToDeg(bone.quaternion.angleTo(restQuat)).toFixed(1))
          : 0;
      return {
        headAngleDeg: deg(headBone, restHeadQuat),
        neckAngleDeg: deg(neckBone, restNeckQuat),
        jawAngleDeg: deg(jawBone, restJawQuat),
      };
    },
    getMouthAnchorWorld(outVec) {
      root.updateMatrixWorld(true);
      if (jawBone && snoutTipBone) {
        const pJaw = new THREE.Vector3();
        const pSnout = new THREE.Vector3();
        jawBone.getWorldPosition(pJaw);
        snoutTipBone.getWorldPosition(pSnout);
        outVec.copy(pJaw).lerp(pSnout, 0.5);
        const fwd = new THREE.Vector3(0, 0.02, 0.14).applyQuaternion(root.quaternion);
        outVec.add(fwd);
        return outVec;
      }
      const anchor = jawBone || headBone || fallbackMouthLocal;
      anchor.getWorldPosition(outVec);
      if (anchor === headBone) {
        const fwd = new THREE.Vector3(0, -0.05, 0.25).applyQuaternion(root.quaternion);
        outVec.add(fwd);
      }
      return outVec;
    },
    updateAnimation(dt, moveSpeed, mode, time) {
      if (mode === 'captured') {
        if (isCorgi) {
          if (actions.attack) {
            playAction(actions.attack, { timeScale: 1.35, paused: false });
          } else if (actions.walk) {
            playAction(actions.walk, { paused: true, freezeTime: 0.0 });
          }
        } else {
          // Bear flails frantically with Running clip at 2.4x
          const flailAction = actions.run || actions.walk;
          if (flailAction) playAction(flailAction, { timeScale: 2.4, paused: false });
        }
      } else {
        modelRoot.rotation.y = baseYawRad;
        modelRoot.rotation.z = 0;

        if (moveSpeed > 4.7) {
          playAction(actions.run || actions.walk, {
            timeScale: isCorgi ? 2.15 : 1.25,
            paused: false,
          });
        } else if (moveSpeed > 0.25) {
          playAction(actions.walk || actions.run, {
            timeScale: isCorgi ? 1.95 : 1.15,
            paused: false,
          });
        } else if (actions.idle) {
          playAction(actions.idle, { timeScale: 1.0, paused: false });
        } else if (actions.walk) {
          playAction(actions.walk, { paused: true, freezeTime: isCorgi ? 0.0 : 0.26 });
        }

        // Subtle alive breathing when standing still without an explicit idle clip
        if (!actions.idle && moveSpeed <= 0.25) {
          const breath = Math.sin(time * 2.8) * 0.02;
          modelRoot.scale.set(baseScale, baseScale * (1 + breath), baseScale);
        } else {
          modelRoot.scale.setScalar(baseScale);
        }
      }

      const isPausedPose = !activeAction || activeAction.paused;
      restoreHeadChainRest();
      if (isPausedPose) {
        restoreAllRestBones();
      } else if (animations.length > 0) {
        mixer.update(dt);
      }

      // Post-mixer real bone overrides (non-accumulating, anatomically clamped)
      object3d.updateMatrixWorld(true);
      if (isCorgi && mode === 'captured' && thrashIntensity > 0.25) {
        const tInt = THREE.MathUtils.clamp(thrashIntensity, 0, 1);
        const whip = Math.sin(thrashTime * 22);
        const nod = Math.cos(thrashTime * 15);
        modelRoot.rotation.y = baseYawRad + whip * 0.16 * tInt;
        modelRoot.rotation.z = whip * 0.07 * tInt;
        if (neckBone) {
          object3d.updateMatrixWorld(true);
          rotateBoneInRootAxis(
            neckBone,
            axisUp,
            modelRoot,
            THREE.MathUtils.clamp(whip * 0.16 * tInt, -0.22, 0.22)
          );
        }
        if (headBone) {
          object3d.updateMatrixWorld(true);
          rotateBoneInRootAxis(
            headBone,
            axisUp,
            modelRoot,
            THREE.MathUtils.clamp(whip * 0.34 * tInt, -0.42, 0.42)
          );
          object3d.updateMatrixWorld(true);
          rotateBoneInRootAxis(
            headBone,
            axisFwd,
            modelRoot,
            THREE.MathUtils.clamp(whip * 0.22 * tInt, -0.28, 0.28)
          );
          object3d.updateMatrixWorld(true);
          rotateBoneInRootAxis(
            headBone,
            axisRight,
            modelRoot,
            THREE.MathUtils.clamp(nod * 0.12 * tInt, -0.18, 0.18)
          );
        }
        if (jawBone) {
          object3d.updateMatrixWorld(true);
          rotateBoneInRootAxis(
            jawBone,
            axisRight,
            modelRoot,
            THREE.MathUtils.clamp(0.24 + Math.abs(Math.sin(thrashTime * 18)) * 0.16, 0, 0.45)
          );
        }
      } else if (isCorgi && mode === 'captured') {
        // Post-drop menacing glare: calm idle stance without violent shake
        modelRoot.rotation.y = baseYawRad;
        modelRoot.rotation.z = 0;
        if (headBone) {
          object3d.updateMatrixWorld(true);
          rotateBoneInRootAxis(headBone, axisFwd, modelRoot, Math.sin(time * 1.5) * 0.06);
          object3d.updateMatrixWorld(true);
          rotateBoneInRootAxis(headBone, axisRight, modelRoot, 0.05);
        }
        if (jawBone) {
          object3d.updateMatrixWorld(true);
          rotateBoneInRootAxis(jawBone, axisRight, modelRoot, 0.18);
        }
      } else if (isCorgi && mode === 'normal' && moveSpeed <= 0.25 && headBone) {
        // Subtle eerie/curious head tilt while watching the bear before blackout
        object3d.updateMatrixWorld(true);
        rotateBoneInRootAxis(headBone, axisFwd, modelRoot, Math.sin(time * 1.4) * 0.08);
      }
      object3d.updateMatrixWorld(true);
    },
  };
}

export async function discoverServerAssets(config) {
  const result = {
    corgiFbxUrl: '',
    bearGlbUrl: '',
    textureEntries: [],
    discovered: false,
  };

  if (config.autoDiscover) {
    try {
      const resp = await fetch('/api/discover-assets');
      if (resp.ok) {
        const data = await resp.json();
        if (data?.ok) {
          result.discovered = true;
          if (Array.isArray(data.fbx) && data.fbx.length > 0) {
            result.corgiFbxUrl = pickBestUrl(data.fbx, ['corgi', 'dog', 'puppy']);
          }
          if (Array.isArray(data.glb) && data.glb.length > 0) {
            result.bearGlbUrl = pickBestUrl(data.glb, ['bear', 'plush', 'teddy']);
          }
          if (Array.isArray(data.textures)) {
            for (const url of data.textures) {
              result.textureEntries.push({ name: getBasename(url), url });
            }
          }
        }
      }
    } catch {
      // Static server without /api/discover-assets
    }
  }

  // Fallback to bundled/configured defaults in assets-config.json
  if (!result.corgiFbxUrl && config.corgiFbx) result.corgiFbxUrl = config.corgiFbx;
  if (!result.bearGlbUrl && config.bearGlb) result.bearGlbUrl = config.bearGlb;
  if (result.textureEntries.length === 0 && Array.isArray(config.textures)) {
    for (const url of config.textures) {
      result.textureEntries.push({ name: getBasename(url), url });
    }
  }

  return result;
}

export function extractFromFileList(fileList) {
  const fbxItems = [];
  const glbItems = [];
  const textureEntries = [];
  const objectUrls = [];

  for (const file of Array.from(fileList || [])) {
    const rel = file.webkitRelativePath || file.name;
    const parts = rel.split(/[/\\]/);
    if (parts.some((p) => p.toLowerCase() === 'edit' || p.startsWith('.'))) {
      continue;
    }
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.fbx')) {
      const url = URL.createObjectURL(file);
      objectUrls.push(url);
      fbxItems.push({ name: file.name, url });
    } else if (lower.endsWith('.glb') || lower.endsWith('.gltf')) {
      const url = URL.createObjectURL(file);
      objectUrls.push(url);
      glbItems.push({ name: file.name, url });
    } else if (/\.(png|jpe?g|webp|tga)$/i.test(lower)) {
      const url = URL.createObjectURL(file);
      objectUrls.push(url);
      textureEntries.push({ name: file.name, url });
    }
  }

  const pickItem = (items, kws) => {
    if (items.length === 0) return null;
    for (const kw of kws) {
      const found = items.find((i) => i.name.toLowerCase().includes(kw));
      if (found) return found;
    }
    return items[0];
  };

  const corgi = pickItem(fbxItems, ['corgi', 'dog', 'puppy']);
  const bear = pickItem(glbItems, ['bear', 'plush', 'teddy']);

  return {
    corgiFbxUrl: corgi?.url || '',
    corgiName: corgi?.name || '',
    bearGlbUrl: bear?.url || '',
    bearName: bear?.name || '',
    textureEntries,
    cleanup() {
      for (const u of objectUrls) URL.revokeObjectURL(u);
    },
  };
}

export async function loadCharacters({
  corgiFbxUrl = '',
  corgiName = '',
  bearGlbUrl = '',
  bearName = '',
  textureEntries = [],
  config = {},
}) {
  const lookup = buildTextureLookup(textureEntries);
  const manager = createLoadingManager(lookup);
  const fbxLoader = new FBXLoader(manager);
  const gltfLoader = new GLTFLoader(manager);

  const warnings = [];
  let bearRig = null;
  let corgiRig = null;

  if (bearGlbUrl) {
    try {
      const gltf = await gltfLoader.loadAsync(bearGlbUrl);
      await applyTexturesAndMatPolish(gltf.scene, [], manager);
      bearRig = createExternalRig({
        object3d: gltf.scene,
        animations: gltf.animations || [],
        sourceName: bearName || getBasename(bearGlbUrl),
        targetHeight: BEAR_TARGET_HEIGHT,
        isCorgi: false,
      });
    } catch (err) {
      warnings.push(`Failed to load Bear GLB, falling back to procedural model: ${err?.message || err}`);
    }
  }

  if (corgiFbxUrl) {
    try {
      const fbxObj = await fbxLoader.loadAsync(corgiFbxUrl);
      await applyTexturesAndMatPolish(fbxObj, textureEntries, manager);
      corgiRig = createExternalRig({
        object3d: fbxObj,
        animations: fbxObj.animations || [],
        sourceName: corgiName || getBasename(corgiFbxUrl),
        targetHeight: CORGI_TARGET_HEIGHT,
        isCorgi: true,
        showHorrorEyes: config.showHorrorEyesOnExternal !== false,
        preferredMouthBone: config.corgiMouthBone || '',
      });
    } catch (err) {
      warnings.push(`Failed to load Corgi FBX, falling back to procedural model: ${err?.message || err}`);
    }
  }

  if (!bearRig) bearRig = createProceduralBear();
  if (!corgiRig) corgiRig = createProceduralCorgi();

  bearRig.applyCalibration(config.bearScale ?? 1, config.bearYawDeg ?? 0);
  corgiRig.applyCalibration(config.corgiScale ?? 1, config.corgiYawDeg ?? 0);

  return {
    bear: bearRig,
    corgi: corgiRig,
    warnings,
    loadersReady: {
      FBXLoader: typeof FBXLoader === 'function',
      GLTFLoader: typeof GLTFLoader === 'function',
      TGALoader: typeof TGALoader === 'function',
    },
  };
}
