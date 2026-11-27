import * as THREE from 'three';
import { createRoom } from './room.js';
import { resolveCollisions } from './physics.js';
import { CorgiAI } from './ai.js';
import { CottonBurstSystem } from './vfx.js';
import { HorrorAudio } from './audio.js';
import {
  discoverServerAssets,
  extractFromFileList,
  loadCharacters,
} from './assetLoader.js';

const BEAR_RADIUS = 0.34;
const BEAR_WALK_SPEED = 4.3;
const BEAR_SPRINT_SPEED = 5.8;
const CAPTURE_DISTANCE = 1.08;
const CAPTURE_DURATION = 2.55;

const canvasContainer = document.getElementById('canvas-container');
const hudEl = document.getElementById('hud');
const titleOverlay = document.getElementById('title-overlay');
const gameoverOverlay = document.getElementById('gameover-overlay');
const phasePill = document.getElementById('phase-pill');
const timerText = document.getElementById('timer-text');
const staminaFill = document.getElementById('stamina-fill');
const warningBanner = document.getElementById('warning-banner');
const assetStatusEl = document.getElementById('asset-status');
const dangerOverlay = document.getElementById('danger-overlay');
const statsSummary = document.getElementById('stats-summary');

const btnStart = document.getElementById('btn-start');
const btnRetry = document.getElementById('btn-retry');
const btnMute = document.getElementById('btn-mute');
const btnCalibrate = document.getElementById('btn-calibrate');
const folderInput = document.getElementById('folder-input');
const btnPickFolderTitle = document.getElementById('btn-pick-folder-title');
const btnPickFolderHud = document.getElementById('btn-pick-folder-hud');

const calibDrawer = document.getElementById('calibration-drawer');
const calibClose = document.getElementById('calib-close');
const calibReset = document.getElementById('calib-reset');
const bearMetaEl = document.getElementById('bear-meta');
const corgiMetaEl = document.getElementById('corgi-meta');
const bearScaleInput = document.getElementById('bear-scale');
const bearYawInput = document.getElementById('bear-yaw');
const corgiScaleInput = document.getElementById('corgi-scale');
const corgiYawInput = document.getElementById('corgi-yaw');
const bearScaleVal = document.getElementById('bear-scale-val');
const bearYawVal = document.getElementById('bear-yaw-val');
const corgiScaleVal = document.getElementById('corgi-scale-val');
const corgiYawVal = document.getElementById('corgi-yaw-val');

let runtimeErrorCount = 0;
window.addEventListener('error', () => {
  runtimeErrorCount++;
});
window.addEventListener('unhandledrejection', () => {
  runtimeErrorCount++;
});

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
canvasContainer.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 2.35, 6.9);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const room = createRoom(scene);
const ai = new CorgiAI(room.roomHalf, room.obstacles);
const vfx = new CottonBurstSystem(scene);
const audio = new HorrorAudio();

let phase = 'TITLE'; // TITLE | INTRO_BRIGHT | FLICKER | BLACKOUT_CHASE | CAPTURED | GAME_OVER
let phaseTime = 0;
let survivalTime = 0;
let totalTime = 0;
let hasPlayedOnce = false;
let stamina = 100;
let lastFlickerBeep = -1;
let lastWhipSign = 1;
let captureStartTime = 0;
let remainsDropped = false;
let hudHidden = false;
let localCleanupFn = null;
let loadersReady = { FBXLoader: false, GLTFLoader: false, TGALoader: false };

const bearTransform = { x: room.spawnBear.x, z: room.spawnBear.z, yaw: Math.PI };
const corgiTransform = { x: room.spawnCorgi.x, z: room.spawnCorgi.z, yaw: 0 };

let bearRig = null;
let corgiRig = null;
let config = {
  autoDiscover: true,
  corgiFbx: '',
  bearGlb: '',
  textures: [],
  bearScale: 1,
  bearYawDeg: 0,
  corgiScale: 1,
  corgiYawDeg: 15,
  corgiMouthBone: 'jaw',
  showHorrorEyesOnExternal: true,
};

const keys = new Set();
window.addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'KeyM') {
    toggleMute();
  } else if (e.code === 'KeyH') {
    hudHidden = !hudHidden;
    hudEl.classList.toggle('hidden', hudHidden);
    if (hudHidden) warningBanner.classList.add('hidden');
  } else if (e.code === 'F2') {
    e.preventDefault();
    calibDrawer.classList.toggle('hidden');
  } else if (e.code === 'KeyR' && (phase === 'GAME_OVER' || phase === 'BLACKOUT_CHASE')) {
    startRun();
  } else if ((e.code === 'Enter' || e.code === 'Space') && phase === 'GAME_OVER') {
    e.preventDefault();
    startRun();
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));

function toggleMute() {
  audio.setMuted(!audio.muted);
  btnMute.textContent = audio.muted ? '🔇 Muted (M)' : '🔊 Audio (M)';
}

function syncCalibrationUI() {
  bearScaleInput.value = String(config.bearScale);
  bearYawInput.value = String(config.bearYawDeg);
  corgiScaleInput.value = String(config.corgiScale);
  corgiYawInput.value = String(config.corgiYawDeg);
  bearScaleVal.textContent = `${Number(config.bearScale).toFixed(2)}x`;
  bearYawVal.textContent = `${Math.round(config.bearYawDeg)}°`;
  corgiScaleVal.textContent = `${Number(config.corgiScale).toFixed(2)}x`;
  corgiYawVal.textContent = `${Math.round(config.corgiYawDeg)}°`;
}

function applyCalibrationFromInputs() {
  config.bearScale = parseFloat(bearScaleInput.value) || 1;
  config.bearYawDeg = parseFloat(bearYawInput.value) || 0;
  config.corgiScale = parseFloat(corgiScaleInput.value) || 1;
  config.corgiYawDeg = parseFloat(corgiYawInput.value) || 0;
  bearRig?.applyCalibration(config.bearScale, config.bearYawDeg);
  corgiRig?.applyCalibration(config.corgiScale, config.corgiYawDeg);
  syncCalibrationUI();
}

for (const el of [bearScaleInput, bearYawInput, corgiScaleInput, corgiYawInput]) {
  el.addEventListener('input', applyCalibrationFromInputs);
}
calibReset.addEventListener('click', () => {
  config.bearScale = 1;
  config.bearYawDeg = 0;
  config.corgiScale = 1;
  config.corgiYawDeg = 15;
  applyCalibrationFromInputs();
});
btnCalibrate.addEventListener('click', () => calibDrawer.classList.toggle('hidden'));
calibClose.addEventListener('click', () => calibDrawer.classList.add('hidden'));
btnMute.addEventListener('click', toggleMute);

function mountCharacters(loaded) {
  if (bearRig) scene.remove(bearRig.root);
  if (corgiRig) scene.remove(corgiRig.root);
  bearRig = loaded.bear;
  corgiRig = loaded.corgi;
  loadersReady = loaded.loadersReady;
  scene.add(bearRig.root);
  scene.add(corgiRig.root);

  bearRig.root.position.set(bearTransform.x, 0, bearTransform.z);
  bearRig.root.rotation.set(0, bearTransform.yaw, 0);
  corgiRig.root.position.set(corgiTransform.x, 0, corgiTransform.z);
  corgiRig.root.rotation.set(0, corgiTransform.yaw, 0);
  corgiRig.setHorrorEyes(phase === 'BLACKOUT_CHASE' || phase === 'CAPTURED' || phase === 'GAME_OVER');

  const bearExt = bearRig.source === 'external';
  const corgiExt = corgiRig.source === 'external';
  if (bearExt || corgiExt) {
    assetStatusEl.textContent = `Assets: Bear (${bearExt ? 'GLB' : 'Built-in'}) · Corgi (${corgiExt ? 'FBX' : 'Built-in'})`;
    assetStatusEl.classList.add('external');
  } else {
    assetStatusEl.textContent = 'Assets: Procedural Fallback (Load Local Folder)';
    assetStatusEl.classList.remove('external');
  }

  bearMetaEl.textContent = `${bearRig.meta.name} | Bones: ${bearRig.meta.bones} | Clips: ${bearRig.meta.clips.join(', ') || 'None'}`;
  corgiMetaEl.textContent = `${corgiRig.meta.name} | Bones: ${corgiRig.meta.bones} | Mouth: ${corgiRig.meta.mouthBone || 'Default'} | Clips: ${corgiRig.meta.clips.join(', ') || 'None'}`;
  if (loaded.warnings?.length) {
    assetStatusEl.title = loaded.warnings.join('\n');
  } else {
    assetStatusEl.removeAttribute('title');
  }
  btnStart.disabled = false;
  btnStart.textContent = 'Play Now';
}

function b64ToBlobUrl(b64, mime = 'application/octet-stream') {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return URL.createObjectURL(new Blob([bytes], { type: mime }));
}

async function initAssets() {
  const embedded = window.__EMBEDDED_ASSETS__;
  if (embedded) {
    if (embedded.config) {
      config = { ...config, ...embedded.config };
    }
    syncCalibrationUI();

    const bearGlbUrl = embedded.bearGlbB64 ? b64ToBlobUrl(embedded.bearGlbB64, 'model/gltf-binary') : '';
    const corgiFbxUrl = embedded.corgiFbxB64 ? b64ToBlobUrl(embedded.corgiFbxB64, 'application/octet-stream') : '';
    const corgiPngUrl = embedded.corgiPngB64 ? b64ToBlobUrl(embedded.corgiPngB64, 'image/png') : '';

    const loaded = await loadCharacters({
      corgiFbxUrl,
      corgiName: embedded.corgiName || 'corgi.fbx',
      bearGlbUrl,
      bearName: embedded.bearName || 'bear.glb',
      textureEntries: corgiPngUrl ? [{ name: embedded.corgiPngName || 'Material_baseColor.png', url: corgiPngUrl }] : [],
      config,
    });
    mountCharacters(loaded);
    return;
  }

  try {
    const resp = await fetch('./assets-config.json');
    if (resp.ok) {
      const parsed = await resp.json();
      config = { ...config, ...parsed };
    }
  } catch {}
  syncCalibrationUI();

  const discovered = await discoverServerAssets(config);
  const loaded = await loadCharacters({
    corgiFbxUrl: discovered.corgiFbxUrl,
    bearGlbUrl: discovered.bearGlbUrl,
    textureEntries: discovered.textureEntries,
    config,
  });
  mountCharacters(loaded);
}

for (const btn of [btnPickFolderTitle, btnPickFolderHud]) {
  btn.addEventListener('click', () => folderInput.click());
}
folderInput.addEventListener('change', async (e) => {
  const files = e.target.files;
  if (!files || files.length === 0) return;
  if (localCleanupFn) localCleanupFn();
  const extracted = extractFromFileList(files);
  localCleanupFn = extracted.cleanup;
  assetStatusEl.textContent = 'Loading local assets...';
  const loaded = await loadCharacters({
    corgiFbxUrl: extracted.corgiFbxUrl,
    corgiName: extracted.corgiName,
    bearGlbUrl: extracted.bearGlbUrl,
    bearName: extracted.bearName,
    textureEntries: extracted.textureEntries,
    config,
  });
  mountCharacters(loaded);
});

function setPhase(next) {
  phase = next;
  phaseTime = 0;

  if (next === 'TITLE') {
    phasePill.textContent = 'Ready';
    phasePill.className = 'pill bright';
    warningBanner.classList.add('hidden');
    dangerOverlay.style.opacity = '0';
  } else if (next === 'INTRO_BRIGHT') {
    phasePill.textContent = 'Lights On · Memorize Room';
    phasePill.className = 'pill bright';
    warningBanner.classList.add('hidden');
    dangerOverlay.style.opacity = '0';
    corgiRig?.setHorrorEyes(false);
  } else if (next === 'FLICKER') {
    phasePill.textContent = 'Power Flickering...';
    phasePill.className = 'pill flicker';
    if (!hudHidden) {
      warningBanner.textContent = '⚠️ Lights are flickering! Find cover!';
      warningBanner.classList.remove('hidden');
    }
    lastFlickerBeep = -1;
  } else if (next === 'BLACKOUT_CHASE') {
    phasePill.textContent = 'Blackout Chase';
    phasePill.className = 'pill danger';
    if (!hudHidden) {
      warningBanner.textContent = 'BLACKOUT! The Corgi is chasing you!';
      warningBanner.classList.remove('hidden');
    }
    corgiRig?.setHorrorEyes(true);
    audio.playBlackoutSnap();
  } else if (next === 'CAPTURED') {
    phasePill.textContent = 'Caught!';
    phasePill.className = 'pill danger';
    warningBanner.classList.add('hidden');
    captureStartTime = totalTime;
    remainsDropped = false;
    lastWhipSign = 1;
    audio.playCaptureBite();
    const mouthPos = new THREE.Vector3();
    corgiRig?.getMouthAnchorWorld(mouthPos);
    vfx.emitBurst(mouthPos, 30, { x: 0, y: 1.5, z: 0 });
  } else if (next === 'GAME_OVER') {
    phasePill.textContent = 'Game Over';
    phasePill.className = 'pill danger';
    gameoverOverlay.classList.remove('hidden');
    statsSummary.textContent = `You survived ${survivalTime.toFixed(1)}s in the dark · ${vfx.getActiveCount()} cotton puffs scattered`;
    audio.playDefeatChord();
  }
}

function startRun() {
  audio.ensureInit();
  audio.stopDrone();
  titleOverlay.classList.add('hidden');
  gameoverOverlay.classList.add('hidden');

  bearTransform.x = room.spawnBear.x;
  bearTransform.z = room.spawnBear.z;
  bearTransform.yaw = Math.PI;
  corgiTransform.x = room.spawnCorgi.x;
  corgiTransform.z = room.spawnCorgi.z;
  corgiTransform.yaw = 0;

  if (bearRig) {
    bearRig.root.visible = true;
    bearRig.root.position.set(bearTransform.x, 0, bearTransform.z);
    bearRig.root.rotation.set(0, bearTransform.yaw, 0);
    bearRig.resetPose?.();
  }
  if (corgiRig) {
    corgiRig.root.position.set(corgiTransform.x, 0, corgiTransform.z);
    corgiRig.root.rotation.set(0, corgiTransform.yaw, 0);
    corgiRig.setThrash(0, 0);
    corgiRig.resetPose?.();
  }

  ai.reset();
  vfx.reset();
  remainsDropped = false;
  survivalTime = 0;
  stamina = 100;
  timerText.textContent = '0.0s';
  staminaFill.style.width = '100%';
  setPhase('INTRO_BRIGHT');
  hasPlayedOnce = true;
}

btnStart.addEventListener('click', startRun);
btnRetry.addEventListener('click', startRun);

const tempMouth = new THREE.Vector3();
const prevMouth = new THREE.Vector3();
const camGoal = new THREE.Vector3();
const camLookGoal = new THREE.Vector3();
const camLookCurr = new THREE.Vector3(0, 0.65, 0);
let fpsSmooth = 60;

function updateBearPlayer(dt) {
  let mx = 0;
  let mz = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) mz -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) mz += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;

  const moving = mx !== 0 || mz !== 0;
  const wantSprint = moving && (keys.has('ShiftLeft') || keys.has('ShiftRight')) && stamina > 4;
  if (wantSprint) {
    stamina = Math.max(0, stamina - 36 * dt);
  } else {
    stamina = Math.min(100, stamina + (moving ? 14 : 26) * dt);
  }
  staminaFill.style.width = `${Math.round(stamina)}%`;

  if (!moving) return 0;

  const len = Math.hypot(mx, mz);
  const nx = mx / len;
  const nz = mz / len;
  const speed = wantSprint ? BEAR_SPRINT_SPEED : BEAR_WALK_SPEED;

  bearTransform.x += nx * speed * dt;
  bearTransform.z += nz * speed * dt;
  resolveCollisions(bearTransform, BEAR_RADIUS, room.roomHalf, room.obstacles);

  const desiredYaw = Math.atan2(nx, nz);
  let diff = desiredYaw - bearTransform.yaw;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  bearTransform.yaw += diff * Math.min(1, dt * 14);
  return speed;
}

function updateCamera(dt) {
  if (phase === 'TITLE') {
    const angle = Math.sin(totalTime * 0.3) * 0.35;
    camGoal.set(Math.sin(angle) * 5.2, 2.35, 6.45);
    camLookGoal.set(0, 0.72, -1.3);
    camera.position.lerp(camGoal, Math.min(1, dt * 4));
    camLookCurr.lerp(camLookGoal, Math.min(1, dt * 4));
    camera.lookAt(camLookCurr);
    camera.rotation.z = 0;
    return;
  }

  if (phase === 'CAPTURED' || phase === 'GAME_OVER') {
    const fwdX = Math.sin(corgiTransform.yaw);
    const fwdZ = Math.cos(corgiTransform.yaw);
    const sideX = Math.cos(corgiTransform.yaw);
    const sideZ = -Math.sin(corgiTransform.yaw);
    camGoal.set(
      THREE.MathUtils.clamp(corgiTransform.x + fwdX * 2.15 + sideX * 1.15, -6.5, 6.5),
      0.92,
      THREE.MathUtils.clamp(corgiTransform.z + fwdZ * 2.15 + sideZ * 1.15, -6.5, 6.5)
    );
    const shake = phase === 'CAPTURED' && !remainsDropped ? 0.06 * Math.sin(totalTime * 48) : 0;
    camLookGoal.set(corgiTransform.x + fwdX * 0.38, 0.56, corgiTransform.z + fwdZ * 0.38);
    camera.position.lerp(camGoal, Math.min(1, dt * 6.5));
    camera.position.x += shake;
    camera.position.y += shake * 0.55;
    camLookCurr.lerp(camLookGoal, Math.min(1, dt * 8));
    camera.lookAt(camLookCurr);
    camera.rotation.z = phase === 'CAPTURED' && !remainsDropped ? 0.07 * Math.sin(totalTime * 24) : 0.03;
    return;
  }

  // Smooth third-person follow camera showing floor bulbs, Bear, and looming Corgi clearly
  camGoal.set(
    THREE.MathUtils.clamp(bearTransform.x * 0.72, -4.8, 4.8),
    3.15,
    THREE.MathUtils.clamp(bearTransform.z + 4.95, -1.8, 6.45)
  );
  camLookGoal.set(bearTransform.x, 0.65, bearTransform.z - 2.2);
  camera.position.lerp(camGoal, Math.min(1, dt * 6.5));
  camLookCurr.lerp(camLookGoal, Math.min(1, dt * 8));
  camera.lookAt(camLookCurr);
  camera.rotation.z = 0;
}

let lastNow = performance.now();

function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;
  totalTime += dt;
  phaseTime += dt;
  fpsSmooth = fpsSmooth * 0.92 + (1 / dt) * 0.08;

  let bearSpeed = 0;
  let corgiSpeed = 0;
  const distToBear = Math.hypot(corgiTransform.x - bearTransform.x, corgiTransform.z - bearTransform.z);

  if (phase === 'INTRO_BRIGHT') {
    bearSpeed = updateBearPlayer(dt);
    corgiSpeed = ai.update(dt, corgiTransform, bearTransform, 0, false);
    const introDuration = hasPlayedOnce ? 2.5 : 3.5;
    if (phaseTime >= introDuration) {
      setPhase('FLICKER');
    }
  } else if (phase === 'FLICKER') {
    bearSpeed = updateBearPlayer(dt);
    corgiSpeed = ai.update(dt, corgiTransform, bearTransform, 0, false);
    const stepIdx = Math.floor(phaseTime * 6);
    if (stepIdx !== lastFlickerBeep) {
      lastFlickerBeep = stepIdx;
      audio.playFlickerBuzz();
    }
    if (phaseTime >= 1.3) {
      setPhase('BLACKOUT_CHASE');
    }
  } else if (phase === 'BLACKOUT_CHASE') {
    survivalTime += dt;
    timerText.textContent = `${survivalTime.toFixed(1)}s`;
    if (phaseTime > 2.2) {
      warningBanner.classList.add('hidden');
    }

    bearSpeed = updateBearPlayer(dt);
    corgiSpeed = ai.update(dt, corgiTransform, bearTransform, survivalTime, true);

    const prox = Math.max(0, Math.min(1, 1 - (distToBear - 1.1) / 5.2));
    dangerOverlay.style.opacity = String((prox * 0.65).toFixed(2));

    corgiRig?.getMouthAnchorWorld(tempMouth);
    const mouthDist = Math.hypot(tempMouth.x - bearTransform.x, tempMouth.z - bearTransform.z);
    if (Math.min(distToBear, mouthDist) <= CAPTURE_DISTANCE) {
      setPhase('CAPTURED');
    }
  } else if (phase === 'CAPTURED') {
    const capAge = totalTime - captureStartTime;
    const whipWave = Math.sin(capAge * 24);

    if (capAge < 1.85) {
      corgiRig?.setThrash(1.0, capAge);
      if (corgiRig && bearRig) {
        corgiRig.getMouthAnchorWorld(tempMouth);
        const whipVel = {
          x: (tempMouth.x - prevMouth.x) / dt,
          y: (tempMouth.y - prevMouth.y) / dt,
          z: (tempMouth.z - prevMouth.z) / dt,
        };
        prevMouth.copy(tempMouth);

        // Clamp bear directly in Corgi's jaws & thrash violently
        bearRig.root.position.set(tempMouth.x, Math.max(0.24, tempMouth.y - 0.08), tempMouth.z);
        bearRig.root.rotation.set(
          Math.PI * 0.42 + whipWave * 0.42,
          corgiTransform.yaw + Math.PI * 0.5 + whipWave * 0.65,
          whipWave * 0.78
        );

        const sign = whipWave >= 0 ? 1 : -1;
        if (sign !== lastWhipSign) {
          lastWhipSign = sign;
          vfx.emitBurst(tempMouth, 22, whipVel);
          audio.playFabricRip();
        }
      }
    } else {
      // Tear bear apart into shredded cotton remains pile while Corgi glares
      if (!remainsDropped && corgiRig && bearRig) {
        remainsDropped = true;
        corgiRig.getMouthAnchorWorld(tempMouth);
        bearRig.root.visible = false;
        vfx.showRemains(tempMouth);
        vfx.emitBurst(tempMouth, 42, { x: 0, y: 2.0, z: 0 });
        audio.playFabricRip();
      }
      corgiRig?.setThrash(0.18, capAge);
    }

    dangerOverlay.style.opacity = '0.72';
    if (phaseTime >= CAPTURE_DURATION) {
      corgiRig?.setThrash(0.1, capAge);
      setPhase('GAME_OVER');
    }
  } else if (phase === 'GAME_OVER') {
    const capAge = totalTime - captureStartTime;
    corgiRig?.setThrash(0.08, capAge);
  }

  if (phase !== 'CAPTURED' && phase !== 'GAME_OVER') {
    bearRig?.root.position.set(bearTransform.x, 0, bearTransform.z);
    bearRig?.root.rotation.set(0, bearTransform.yaw, 0);
  }
  corgiRig?.root.position.set(corgiTransform.x, 0, corgiTransform.z);
  corgiRig?.root.rotation.set(0, corgiTransform.yaw, 0);

  const animMode = phase === 'CAPTURED' || phase === 'GAME_OVER' ? 'captured' : 'normal';
  bearRig?.updateAnimation(dt, bearSpeed, animMode, totalTime);
  corgiRig?.updateAnimation(dt, corgiSpeed, animMode, totalTime);

  room.updateLighting(phase, phaseTime, dt, bearTransform, corgiTransform);
  vfx.update(dt);
  audio.update(dt, phase, bearSpeed, corgiSpeed, distToBear);
  updateCamera(dt);

  renderer.render(scene, camera);
}

window.__GAME__ = {
  getState() {
    return {
      phase,
      phaseTime: Number(phaseTime.toFixed(2)),
      survivalTime: Number(survivalTime.toFixed(2)),
      bearPos: { x: Number(bearTransform.x.toFixed(3)), z: Number(bearTransform.z.toFixed(3)) },
      corgiPos: { x: Number(corgiTransform.x.toFixed(3)), z: Number(corgiTransform.z.toFixed(3)) },
      distance: Number(Math.hypot(corgiTransform.x - bearTransform.x, corgiTransform.z - bearTransform.z).toFixed(3)),
      cottonActive: vfx.getActiveCount(),
      remainsVisible: vfx.remainsGroup.visible,
      bearVisible: bearRig?.root.visible ?? false,
      bearSource: bearRig?.source || 'none',
      corgiSource: corgiRig?.source || 'none',
      bearClips: bearRig?.meta?.clips || [],
      corgiClips: corgiRig?.meta?.clips || [],
      bearBones: bearRig?.meta?.bones || 0,
      corgiBones: corgiRig?.meta?.bones || 0,
      stamina: Math.round(stamina),
      isBlackout: phase === 'BLACKOUT_CHASE' || phase === 'CAPTURED' || phase === 'GAME_OVER',
      corgiPose: corgiRig?.getPoseDebug?.() || null,
      loadersReady,
      fps: Math.round(fpsSmooth),
      errorCount: runtimeErrorCount,
    };
  },
  start: startRun,
  restart: startRun,
  skipToBlackout() {
    if (phase === 'TITLE') startRun();
    if (phase === 'INTRO_BRIGHT' || phase === 'FLICKER') {
      setPhase('BLACKOUT_CHASE');
    }
  },
};

initAssets().finally(() => {
  if (btnStart.disabled) {
    btnStart.disabled = false;
    btnStart.textContent = 'Play Now';
  }
  requestAnimationFrame(tick);
});
