import * as THREE from 'three';
import { sound } from './audio.js';
import { buildUnderwaterWorld } from './sceneBuilder.js';

// =========================================================
// Constants & State
// =========================================================
const ZOOM_MODES = [
  { name: '廣角', tag: '廣角 0.7x', fov: 78 },
  { name: '標準', tag: '標準 1.0x', fov: 62 },
  { name: '長焦', tag: '長焦 1.8x', fov: 36 },
];

const PHOTO_NOTES = {
  1: {
    locked: '尚未拍攝・棲息於西側海藻礁石後方',
    unlocked: '已收錄・背甲帶著微光的星光海龜，偏好在海藻叢後歇息。',
  },
  2: {
    locked: '尚未拍攝・東側海域不同高度漂浮',
    unlocked: '已收錄・粉藍雙色水母藉生物螢光在深層海域互傳訊號。',
  },
  3: {
    locked: '尚未拍攝・北側沉船鐘樓遺跡內',
    unlocked: '已收錄・守候於古鐘樓內的黃金海馬，只在探照燈下閃耀。',
  },
  4: {
    locked: '尚未拍攝・上層陽光海流中盤旋',
    unlocked: '已收錄・優雅滑翔於海面光柱間的鬼蝠魟，翼尖帶有微光。',
  },
  5: {
    locked: '尚未拍攝・東南沙溝，怕強光與近距離',
    unlocked: '已收錄・藍環發光花園鰻只在幽暗安靜的遠方才肯探頭搖曳。',
  },
};

const state = {
  started: false,
  finished: false,
  startTime: 0,
  hintsUsed: 0,
  spotlightOn: false,
  pearlsCollected: 0,
  albumOpen: false,
  guideOpen: false,
  zoomIdx: 1, // Default: 標準 62°
  sonarTimer: 0,
  eelRetract: 0,
  eelWarnCooldown: 0,
  updraftWarnCooldown: 0,
  capturedPhotos: {}, // { [id]: { dataUrl, grade } }
  tasks: {
    1: false, // Starlight Sea Turtle (Occlusion)
    2: false, // Twin Jellyfish (Wide/Framing)
    3: false, // Golden Seahorse (Depth + Spotlight ON)
    4: false, // Gliding Manta Ray (Updraft/Tracking)
    5: false, // Shy Garden Eels (Spotlight OFF + Distance/Telephoto)
  },
};

// =========================================================
// DOM Elements
// =========================================================
const startScreen = document.getElementById('start-screen');
const endScreen = document.getElementById('end-screen');
const hud = document.getElementById('hud');
const startBtn = document.getElementById('start-btn');
const restartBtn = document.getElementById('restart-btn');
const startMuteBtn = document.getElementById('start-mute-btn');
const hudMuteBtn = document.getElementById('hud-mute-btn');
const hintBtn = document.getElementById('hint-btn');
const albumBtn = document.getElementById('album-btn');
const albumModal = document.getElementById('album-modal');
const closeAlbumBtn = document.getElementById('close-album-btn');
const guideBtn = document.getElementById('guide-btn');
const guideModal = document.getElementById('guide-modal');
const closeGuideBtn = document.getElementById('close-guide-btn');
const progressCount = document.getElementById('progress-count');
const depthLabel = document.getElementById('depth-label');
const zoomStatus = document.getElementById('zoom-status');
const spotlightStatus = document.getElementById('spotlight-status');
const pearlStatus = document.getElementById('pearl-status');
const radarCanvas = document.getElementById('sonar-radar');
const radarCtx = radarCanvas.getContext('2d');
const radarTargetElev = document.getElementById('radar-target-elev');
const vfStatus = document.getElementById('vf-status');
const vfDist = document.getElementById('vf-dist');
const vfZoomTag = document.getElementById('vf-zoom-tag');
const contextAction = document.getElementById('context-action');
const contextActionBtn = document.getElementById('context-action-btn');
const toastContainer = document.getElementById('toast-container');
const shutterFlash = document.getElementById('shutter-flash');

const btnUp = document.getElementById('btn-up');
const btnDown = document.getElementById('btn-down');
const btnLight = document.getElementById('btn-light');
const btnSnap = document.getElementById('btn-snap');
const btnZoom = document.getElementById('btn-zoom');
const btnSonar = document.getElementById('btn-sonar');

// =========================================================
// Three.js Setup
// =========================================================
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 240);
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true,
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
container.appendChild(renderer.domElement);

const world = buildUnderwaterWorld(scene);

// Submarine Spotlight + Local Fill Light for high ON/OFF contrast
const spotlight = new THREE.SpotLight(0xfffbeb, 0, 58, Math.PI / 4.1, 0.42, 0.85);
const spotTarget = new THREE.Object3D();
scene.add(spotlight);
scene.add(spotTarget);
spotlight.target = spotTarget;

const subFillLight = new THREE.PointLight(0x7dd3fc, 0, 22, 1.2);
scene.add(subFillLight);

const BG_DARK = new THREE.Color(0x000308);
const BG_BRIGHT = new THREE.Color(0x032640);
let lightingMix = 1.0; // 1 = bright preview/ON, 0 = deep dark abyss/OFF

// Player 3D Swimming State
const sub = {
  pos: new THREE.Vector3(0, 5.5, 16.0),
  yaw: 0.2,
  pitch: -0.04,
  speed: 9.5,
  verticalSpeed: 4.8,
  turboTimer: 0,
};

const keys = new Set();
const holdButtons = { up: false, down: false };
const joystick = { active: false, dx: 0, dy: 0, pointerId: null };
let lookDrag = { active: false, pointerId: null, lastX: 0, lastY: 0 };
const raycaster = new THREE.Raycaster();

// =========================================================
// UI & Audio Helpers
// =========================================================
function showToast(msg, type = 'info', duration = 3600) {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  toastContainer.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.3s ease';
    setTimeout(() => el.remove(), 300);
  }, duration);
}

function updateMuteButtons() {
  const muted = sound.isMuted();
  startMuteBtn.textContent = muted ? '🔇 音效：靜音' : '🔊 音效：開啟';
  hudMuteBtn.textContent = muted ? '🔇' : '🔊';
}

function toggleMute() {
  sound.setMuted(!sound.isMuted());
  updateMuteButtons();
  if (!sound.isMuted()) sound.playClick();
}

startMuteBtn.addEventListener('click', toggleMute);
hudMuteBtn.addEventListener('click', toggleMute);

function applySpotlightUI() {
  btnLight.classList.toggle('active', state.spotlightOn);
  hud.classList.toggle('flashlight-off', !state.spotlightOn);
  spotlightStatus.textContent = state.spotlightOn ? '🔦 探照燈：開啟（高亮度）' : '🔦 探照燈：關閉（依賴羅盤）';
}

function toggleSpotlight() {
  state.spotlightOn = !state.spotlightOn;
  applySpotlightUI();
  sound.playClick(1 - sub.pos.y / 12);
  if (!state.spotlightOn && state.started && !state.finished) {
    showToast('🌑 探照燈已關閉！請依賴右上角大型聲納羅盤導航（按 F 可重新開燈）。', 'info', 2600);
  }
}

btnLight.addEventListener('click', toggleSpotlight);

function cycleZoom(dir = 1) {
  state.zoomIdx = (state.zoomIdx + dir + ZOOM_MODES.length) % ZOOM_MODES.length;
  const mode = ZOOM_MODES[state.zoomIdx];
  zoomStatus.textContent = `🔍 鏡頭：${mode.tag}`;
  vfZoomTag.textContent = mode.tag;
  btnZoom.innerHTML = `🔍<br/><span>${mode.name}</span>`;
  sound.playZoom(state.zoomIdx);
}

btnZoom.addEventListener('click', () => cycleZoom(1));

function triggerSonarPulse() {
  if (!state.started || state.finished || state.albumOpen || state.guideOpen) return;
  state.sonarTimer = 4.0;
  world.sonarRing.visible = true;
  world.sonarRing.position.set(sub.pos.x, Math.max(0.4, sub.pos.y - 0.5), sub.pos.z);
  world.sonarRing.scale.setScalar(1);
  sound.playSonarPulse();
  showToast('📡 聲納脈衝已發射！未拍攝生物與方位已在海域中高光標示 4 秒。', 'info', 2800);
}

btnSonar.addEventListener('click', triggerSonarPulse);

function setAlbumOpen(open) {
  state.albumOpen = open;
  if (open) {
    state.guideOpen = false;
    guideModal.classList.add('hidden');
  }
  albumModal.classList.toggle('hidden', !open);
  sound.playClick();
}

function setGuideOpen(open) {
  state.guideOpen = open;
  if (open) {
    state.albumOpen = false;
    albumModal.classList.add('hidden');
  }
  guideModal.classList.toggle('hidden', !open);
  sound.playClick();
}

albumBtn.addEventListener('click', () => setAlbumOpen(true));
closeAlbumBtn.addEventListener('click', () => setAlbumOpen(false));
albumModal.addEventListener('click', (e) => {
  if (e.target === albumModal) setAlbumOpen(false);
});

guideBtn.addEventListener('click', () => setGuideOpen(true));
closeGuideBtn.addEventListener('click', () => setGuideOpen(false));
guideModal.addEventListener('click', (e) => {
  if (e.target === guideModal) setGuideOpen(false);
});

function updatePearlHUD() {
  pearlStatus.textContent = `🫧 珍珠：${state.pearlsCollected} / 3`;
}

function updateBioluminescenceBloom() {
  const doneCount = Object.values(state.tasks).filter(Boolean).length;
  const ratio = doneCount / 5;
  // Blue tears plankton become brighter as player completes tasks
  world.tearsMat.opacity = 0.2 + ratio * 0.72;
  world.tearsMat.size = 0.12 + ratio * 0.09;
  world.glowingCorals.forEach((mat) => {
    mat.emissiveIntensity = 0.22 + ratio * 0.48;
  });
}

function updateTaskHUD() {
  const doneCount = Object.values(state.tasks).filter(Boolean).length;
  progressCount.textContent = String(doneCount);

  let foundFirstPending = false;
  for (let i = 1; i <= 5; i++) {
    const li = document.getElementById(`task-${i}`);
    const icon = li.querySelector('.task-icon');
    li.classList.remove('done', 'current');
    if (state.tasks[i]) {
      li.classList.add('done');
      icon.textContent = '✓';
    } else if (!foundFirstPending) {
      li.classList.add('current');
      icon.textContent = '◎';
      foundFirstPending = true;
    } else {
      icon.textContent = '○';
    }
  }
}

function completeTask(num, message) {
  if (state.tasks[num]) return;
  state.tasks[num] = true;
  sound.playTaskComplete();
  updateTaskHUD();
  updateBioluminescenceBloom();
  showToast(message, 'success', 4200);

  if ([1, 2, 3, 4, 5].every((k) => state.tasks[k]) && !state.finished) {
    triggerVictory();
  }
}

function computeAverageGrade() {
  const grades = Object.values(state.capturedPhotos).map((p) => p.grade);
  if (!grades.length) return 'A';
  const scores = { S: 3, A: 2, B: 1 };
  const avg = grades.reduce((acc, g) => acc + (scores[g] || 2), 0) / grades.length;
  if (avg >= 2.6) return 'S';
  if (avg >= 1.7) return 'A';
  return 'B';
}

function triggerVictory() {
  state.finished = true;
  state.albumOpen = false;
  state.guideOpen = false;
  albumModal.classList.add('hidden');
  guideModal.classList.add('hidden');
  sound.playVictory();
  showToast('🌟 全數五種海洋生物紀錄完成！藍眼淚螢光正照亮整座秘境！', 'success', 4000);

  const elapsed = Math.floor((Date.now() - state.startTime) / 1000);
  const mins = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const secs = String(elapsed % 60).padStart(2, '0');
  document.getElementById('stat-time').textContent = `${mins}:${secs}`;
  document.getElementById('stat-grade').textContent = computeAverageGrade();
  document.getElementById('stat-hints').textContent = `${state.hintsUsed} 次`;
  document.getElementById('stat-pearls').textContent = `${state.pearlsCollected} / 3`;

  const rankPill = document.getElementById('end-rank-pill');
  const rankTitle = document.getElementById('end-rank-title');
  if (state.pearlsCollected === 3) {
    rankPill.textContent = '全圖鑑＋全珍珠伴游達成・傳奇徽章';
    rankTitle.textContent = '傳奇深海生態典藏家';
  } else {
    rankPill.textContent = '全生態紀錄完成・獲得徽章';
    rankTitle.textContent = '深海微光攝影大師';
  }

  setTimeout(() => {
    hud.classList.add('hidden');
    endScreen.classList.remove('hidden');
  }, 1450);
}

// Download Helper for Captured Photos
function downloadPhoto(id) {
  const cap = state.capturedPhotos[id];
  if (!cap) return;
  const link = document.createElement('a');
  link.href = cap.dataUrl;
  link.download = `abyssal-glow-photo-${id}-${cap.grade}.png`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  sound.playClick();
  showToast(`💾 已下載第 ${id} 張生態明信片（評級 ${cap.grade}）！`, 'success', 2600);
}

for (let i = 1; i <= 5; i++) {
  document.getElementById(`dl-album-${i}`).addEventListener('click', () => downloadPhoto(i));
  document.getElementById(`dl-end-${i}`).addEventListener('click', () => downloadPhoto(i));
}

// =========================================================
// Nearby Interactive Objects (Beacons & Clams)
// =========================================================
function getNearestInteraction() {
  let nearest = null;
  let bestDist = 4.6;

  for (const clam of world.clams) {
    if (clam.collected) continue;
    const d = sub.pos.distanceTo(clam.pos);
    if (d < bestDist) {
      bestDist = d;
      nearest = { type: 'clam', obj: clam, label: '🫧 採集巨型硨磲貝夜明珠 (R)' };
    }
  }

  for (const beacon of world.beacons) {
    const d = sub.pos.distanceTo(beacon.pos);
    if (d < bestDist) {
      bestDist = d;
      nearest = { type: 'beacon', obj: beacon, label: `📡 讀取「${beacon.title}」(R)` };
    }
  }

  return nearest;
}

function triggerContextInteraction() {
  if (!state.started || state.finished || state.albumOpen || state.guideOpen) return;
  const near = getNearestInteraction();
  if (!near) return;

  if (near.type === 'clam') {
    near.obj.collected = true;
    near.obj.pearl.visible = false;
    state.pearlsCollected += 1;
    updatePearlHUD();
    sound.playTaskComplete();

    if (state.pearlsCollected === 3) {
      world.dolphinGroup.visible = true;
      showToast('🐬 集滿 3 顆記憶珍珠！發光伴游小海豚已出現並加入探索！', 'success', 5000);
    } else {
      showToast(`🫧 採集到第 ${state.pearlsCollected}/3 顆記憶珍珠！`, 'success', 3800);
    }
  } else if (near.type === 'beacon') {
    sound.playHint();
    showToast(near.obj.note, 'info', 5200);
  }
}

contextActionBtn.addEventListener('click', triggerContextInteraction);

// =========================================================
// 3D Sonar Radar Rendering
// =========================================================
function getTargetCatalog() {
  return [
    { id: 1, name: '星光海龜', pos: world.turtleGroup.position, color: '#2dd4bf' },
    { id: 2, name: '雙色水母', pos: world.jellyPink.position, color: '#f472b6' },
    { id: 3, name: '黃金海馬', pos: world.seahorseGroup.position, color: '#fbbf24' },
    { id: 4, name: '鬼蝠魟', pos: world.mantaGroup.position, color: '#5eead4' },
    { id: 5, name: '花園鰻', pos: world.eelZonePos, color: '#38bdf8' },
  ];
}

function drawSonarRadar(t) {
  const w = radarCanvas.width;
  const h = radarCanvas.height;
  const cx = w / 2;
  const cy = h / 2;
  const maxR = w * 0.4;
  const worldRange = 68.0;

  radarCtx.clearRect(0, 0, w, h);

  // Subtle crosshairs
  radarCtx.strokeStyle = 'rgba(125, 211, 252, 0.16)';
  radarCtx.lineWidth = 1;
  radarCtx.beginPath();
  radarCtx.moveTo(cx - maxR, cy);
  radarCtx.lineTo(cx + maxR, cy);
  radarCtx.moveTo(cx, cy - maxR);
  radarCtx.lineTo(cx, cy + maxR);
  radarCtx.stroke();

  // Concentric range rings
  radarCtx.strokeStyle = state.spotlightOn ? 'rgba(125, 211, 252, 0.28)' : 'rgba(94, 234, 212, 0.42)';
  radarCtx.lineWidth = 1.25;
  [0.33, 0.66, 1.0].forEach((f) => {
    radarCtx.beginPath();
    radarCtx.arc(cx, cy, maxR * f, 0, Math.PI * 2);
    radarCtx.stroke();
  });

  // Rotating sweeping sonar beam (more pronounced when flashlight is OFF)
  const sweepAngle = (t * (state.spotlightOn ? 0.9 : 1.45)) % (Math.PI * 2);
  radarCtx.fillStyle = state.spotlightOn ? 'rgba(94, 234, 212, 0.08)' : 'rgba(94, 234, 212, 0.16)';
  radarCtx.beginPath();
  radarCtx.moveTo(cx, cy);
  radarCtx.arc(cx, cy, maxR, sweepAngle - 0.55, sweepAngle);
  radarCtx.closePath();
  radarCtx.fill();

  // View cone wedge facing straight UP on radar
  radarCtx.fillStyle = state.spotlightOn ? 'rgba(254, 240, 138, 0.18)' : 'rgba(94, 234, 212, 0.2)';
  radarCtx.beginPath();
  radarCtx.moveTo(cx, cy);
  const coneHalf = THREE.MathUtils.degToRad(ZOOM_MODES[state.zoomIdx].fov * 0.5);
  radarCtx.arc(cx, cy, maxR, -Math.PI / 2 - coneHalf, -Math.PI / 2 + coneHalf);
  radarCtx.closePath();
  radarCtx.fill();

  // Helper to project world XZ into player-heading-up radar XY
  const cosY = Math.cos(sub.yaw);
  const sinY = Math.sin(sub.yaw);
  function toRadar(worldPos) {
    const dx = worldPos.x - sub.pos.x;
    const dz = worldPos.z - sub.pos.z;
    const localRight = dx * cosY - dz * sinY;
    const localForward = -dx * sinY - dz * cosY;
    const scale = maxR / worldRange;
    let rx = localRight * scale;
    let ry = -localForward * scale;
    const rLen = Math.hypot(rx, ry);
    if (rLen > maxR - 6) {
      rx = (rx / rLen) * (maxR - 6);
      ry = (ry / rLen) * (maxR - 6);
    }
    return { x: cx + rx, y: cy + ry };
  }

  // Cardinal Compass Markers (N / E / S / W) rotating accurately with player yaw
  radarCtx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "Noto Sans TC", sans-serif';
  radarCtx.textAlign = 'center';
  radarCtx.textBaseline = 'middle';
  const cardinals = [
    { label: 'N', dx: 0, dz: -1, color: '#fda4af' },
    { label: 'E', dx: 1, dz: 0, color: '#bae6fd' },
    { label: 'S', dx: 0, dz: 1, color: '#bae6fd' },
    { label: 'W', dx: -1, dz: 0, color: '#bae6fd' },
  ];
  const labelR = maxR + 12;
  cardinals.forEach((c) => {
    const localRight = c.dx * cosY - c.dz * sinY;
    const localForward = -c.dx * sinY - c.dz * cosY;
    const lx = cx + localRight * labelR;
    const ly = cy - localForward * labelR;
    radarCtx.fillStyle = c.color;
    radarCtx.fillText(c.label, lx, ly);
  });

  // Draw uncollected pearls
  world.clams.forEach((c) => {
    if (c.collected) return;
    const pt = toRadar(c.pos);
    radarCtx.fillStyle = '#fef08a';
    radarCtx.beginPath();
    radarCtx.arc(pt.x, pt.y, 4.0, 0, Math.PI * 2);
    radarCtx.fill();
  });

  // Draw uncompleted mission targets
  const catalog = getTargetCatalog();
  let activeTarget = null;
  for (const item of catalog) {
    if (state.tasks[item.id]) continue;
    if (!activeTarget) activeTarget = item;
    const pt = toRadar(item.pos);
    const isPrimary = item === activeTarget;

    if (isPrimary) {
      const pulse = 9 + Math.sin(t * 5) * 3.5;
      radarCtx.strokeStyle = item.color;
      radarCtx.lineWidth = 2.0;
      radarCtx.beginPath();
      radarCtx.arc(pt.x, pt.y, pulse, 0, Math.PI * 2);
      radarCtx.stroke();
    }

    radarCtx.fillStyle = item.color;
    radarCtx.beginPath();
    radarCtx.arc(pt.x, pt.y, isPrimary ? 6.2 : 4.6, 0, Math.PI * 2);
    radarCtx.fill();
    radarCtx.strokeStyle = 'rgba(255,255,255,0.85)';
    radarCtx.lineWidth = 1.1;
    radarCtx.stroke();
  }

  // Player heading arrow at center
  radarCtx.fillStyle = '#ffffff';
  radarCtx.beginPath();
  radarCtx.moveTo(cx, cy - 6.5);
  radarCtx.lineTo(cx + 4.8, cy + 5.2);
  radarCtx.lineTo(cx, cy + 2.8);
  radarCtx.lineTo(cx - 4.8, cy + 5.2);
  radarCtx.closePath();
  radarCtx.fill();

  // Elevation text for active target
  if (activeTarget) {
    const dy = activeTarget.pos.y - sub.pos.y;
    let elevLabel = '● 同水層';
    if (dy > 1.2) elevLabel = `▲ 上方 +${dy.toFixed(1)}m`;
    else if (dy < -1.2) elevLabel = `▼ 下方 ${dy.toFixed(1)}m`;
    radarTargetElev.textContent = `🎯 ${activeTarget.name}：${elevLabel}`;
  } else {
    radarTargetElev.textContent = '🌟 全目標拍攝完成';
  }
}

// =========================================================
// 3D Viewfinder, Occlusion & Composition Grading
// =========================================================
function checkPointStatus(targetPos, minDist, maxDist) {
  const dist = camera.position.distanceTo(targetPos);
  const ndc = targetPos.clone().project(camera);
  const inFront = ndc.z > -1 && ndc.z < 1;
  const inFrame = inFront && Math.abs(ndc.x) < 0.42 && Math.abs(ndc.y) < 0.4;

  const dir = new THREE.Vector3().subVectors(targetPos, camera.position).normalize();
  raycaster.set(camera.position, dir);
  const hits = raycaster.intersectObjects(world.occluders, false);
  const occluded = hits.length > 0 && hits[0].distance < dist - 0.6;

  // Composition accuracy score (0..1, higher is better centered & mid-sweet-spot)
  const centerErr = Math.hypot(ndc.x, ndc.y);
  const idealDist = (minDist + maxDist) * 0.5;
  const distErr = Math.abs(dist - idealDist) / Math.max(1, maxDist - minDist);
  const score = Math.max(0, 1 - centerErr * 1.4 - distErr * 0.45);

  return {
    dist,
    inFrame,
    occluded,
    distOk: dist >= minDist && dist <= maxDist,
    score,
  };
}

function scoreToGrade(score) {
  if (score >= 0.66) return 'S';
  if (score >= 0.4) return 'A';
  return 'B';
}

function evaluateViewfinder() {
  const isWide = state.zoomIdx === 0;
  const isTele = state.zoomIdx === 2;

  const t1 = !state.tasks[1] ? checkPointStatus(world.turtleGroup.position, 2.5, isTele ? 18.0 : 13.5) : null;
  const t2Pink = !state.tasks[2] ? checkPointStatus(world.jellyPink.position, 3.5, isWide ? 24.0 : 19.0) : null;
  const t2Cyan = !state.tasks[2] ? checkPointStatus(world.jellyCyan.position, 3.5, isWide ? 24.0 : 19.0) : null;
  const t3 = !state.tasks[3] ? checkPointStatus(world.seahorseGroup.position, 2.5, isTele ? 15.0 : 11.5) : null;
  const t4 = !state.tasks[4] ? checkPointStatus(world.mantaGroup.position, 4.0, isTele ? 28.0 : 20.0) : null;
  const t5 = !state.tasks[5] ? checkPointStatus(world.eelZonePos, 5.0, isTele ? 24.0 : 15.0) : null;

  if (t1 && t1.inFrame && !t1.occluded && t1.distOk) {
    return { readyId: 1, dist: t1.dist, grade: scoreToGrade(t1.score), text: '📸 星光海龜構圖完美！按下快門拍攝', cls: 'ready' };
  }
  if (t2Pink && t2Cyan && t2Pink.inFrame && t2Cyan.inFrame && !t2Pink.occluded && !t2Cyan.occluded && t2Pink.distOk && t2Cyan.distOk) {
    const avgScore = (t2Pink.score + t2Cyan.score) * 0.5 + (isWide ? 0.08 : 0);
    return { readyId: 2, dist: (t2Pink.dist + t2Cyan.dist) / 2, grade: scoreToGrade(avgScore), text: '📸 雙色水母完美同框！按下快門拍攝', cls: 'ready' };
  }
  if (t3 && t3.inFrame && !t3.occluded && t3.distOk && state.spotlightOn) {
    return { readyId: 3, dist: t3.dist, grade: scoreToGrade(t3.score), text: '📸 黃金海馬清晰對焦！按下快門拍攝', cls: 'ready' };
  }
  if (t4 && t4.inFrame && !t4.occluded && t4.distOk) {
    return { readyId: 4, dist: t4.dist, grade: scoreToGrade(t4.score), text: '📸 鬼蝠魟完美追焦！按下快門拍攝', cls: 'ready' };
  }
  if (t5 && t5.inFrame && !t5.occluded && t5.distOk && state.eelRetract < 0.25) {
    return { readyId: 5, dist: t5.dist, grade: scoreToGrade(t5.score + (isTele ? 0.1 : 0)), text: '📸 害羞花園鰻探頭搖曳中！按下快門拍攝', cls: 'ready' };
  }

  // Live Feedback Warnings
  if (t1 && t1.inFrame) {
    if (t1.occluded) return { readyId: null, dist: t1.dist, text: '⚠️ 星光海龜被珊瑚礁或海藻遮擋了，請繞行換個角度！', cls: 'warn' };
    if (t1.dist > 13.5) return { readyId: null, dist: t1.dist, text: '📏 距離海龜太遠了，再往前游近一點（或切長焦 Z）', cls: 'warn' };
    if (t1.dist < 2.5) return { readyId: null, dist: t1.dist, text: '📏 距離海龜太近了，稍微退後一點', cls: 'warn' };
  }

  if (t2Pink && t2Cyan && (t2Pink.inFrame || t2Cyan.inFrame)) {
    const avgD = (t2Pink.dist + t2Cyan.dist) / 2;
    if (!t2Pink.inFrame || !t2Cyan.inFrame) {
      return { readyId: null, dist: avgD, text: '📏 只有一隻水母入鏡！按 Z 切換「廣角鏡頭」或退後讓雙水母同框', cls: 'warn' };
    }
    return { readyId: null, dist: avgD, text: '📏 距離雙色水母太遠了，游近一點再構圖', cls: 'warn' };
  }

  if (t3 && t3.inFrame) {
    if (t3.occluded) return { readyId: null, dist: t3.dist, text: '⚠️ 黃金海馬被沉船石牆擋住了！下潛並從正面拱門對準', cls: 'warn' };
    if (!state.spotlightOn) return { readyId: null, dist: t3.dist, text: '🔦 鐘樓內部太暗了！請開啟探照燈 (F) 照明', cls: 'warn' };
    return { readyId: null, dist: t3.dist, text: '📏 距離黃金海馬太遠，再游近鐘樓拱門', cls: 'warn' };
  }

  if (t4 && t4.inFrame) {
    if (t4.dist > 20.0) return { readyId: null, dist: t4.dist, text: '📏 鬼蝠魟飛在高處！請按 Q / 搭上升流靠近，或切長焦 (Z)', cls: 'warn' };
    return { readyId: null, dist: t4.dist, text: '📏 距離鬼蝠魟太近，稍微拉開距離構圖', cls: 'warn' };
  }

  if (t5 && t5.inFrame) {
    if (state.eelRetract >= 0.25) {
      return { readyId: null, dist: t5.dist, text: '⚠️ 強光或太近嚇到花園鰻縮回沙裡！請關探照燈 (F) 並退到 5m 外用長焦 (Z)', cls: 'warn' };
    }
    if (t5.dist > 15.0 && !isTele) {
      return { readyId: null, dist: t5.dist, text: '🔍 距離花園鰻較遠，按 Z 切換「長焦鏡頭」就能清晰遠拍！', cls: 'warn' };
    }
    if (t5.dist < 5.0) {
      return { readyId: null, dist: t5.dist, text: '📏 離花園鰻太近了，請往後退至 5m 以外以免驚擾牠們', cls: 'warn' };
    }
  }

  return { readyId: null, dist: null, text: '參考右上羅盤方向，對準發光海洋生物以構圖', cls: '' };
}

function applyPhotoCardUI(id, dataUrl, grade) {
  const thumbEl = document.getElementById(`thumb-${id}`);
  if (thumbEl) thumbEl.innerHTML = `<img src="${dataUrl}" alt="Captured photo ${id}" />`;
  const albumThumbEl = document.getElementById(`album-thumb-${id}`);
  if (albumThumbEl) albumThumbEl.innerHTML = `<img src="${dataUrl}" alt="Album photo ${id}" />`;

  const albumNoteEl = document.getElementById(`album-note-${id}`);
  if (albumNoteEl) albumNoteEl.textContent = PHOTO_NOTES[id].unlocked;

  [`album-grade-${id}`, `end-grade-${id}`].forEach((gid) => {
    const el = document.getElementById(gid);
    if (el) {
      el.textContent = `${grade} 級`;
      el.className = `grade-badge grade-${grade}`;
    }
  });

  [`dl-album-${id}`, `dl-end-${id}`].forEach((bid) => {
    const btn = document.getElementById(bid);
    if (btn) btn.classList.remove('hidden');
  });
}

function takePhoto() {
  if (!state.started || state.finished || state.albumOpen || state.guideOpen) return;

  shutterFlash.classList.remove('hidden');
  shutterFlash.style.animation = 'none';
  void shutterFlash.offsetWidth;
  shutterFlash.style.animation = '';
  setTimeout(() => shutterFlash.classList.add('hidden'), 360);

  const evalRes = evaluateViewfinder();
  if (evalRes.readyId) {
    const id = evalRes.readyId;
    const grade = evalRes.grade || 'A';
    renderer.render(scene, camera);
    const dataUrl = renderer.domElement.toDataURL('image/png');
    state.capturedPhotos[id] = { dataUrl, grade };
    applyPhotoCardUI(id, dataUrl, grade);
    sound.playShutter();

    const names = {
      1: '🐢 成功拍下「星光海龜」',
      2: '🪼 成功拍下「雙色水母同框」',
      3: '🐎 成功拍下「沉船黃金海馬」',
      4: '🦈 成功拍下「滑翔鬼蝠魟」',
      5: '🐍 成功拍下「害羞花園鰻」',
    };
    completeTask(id, `${names[id]}！（構圖評級：${grade}）`);
  } else {
    sound.playError();
    showToast(
      evalRes.text.startsWith('參考右上羅盤')
        ? '📷 觀景窗內尚未鎖定目標！可參考右上羅盤或按 C 聲納掃描方位。'
        : evalRes.text,
      'warn',
      3300
    );
  }
}

btnSnap.addEventListener('click', takePhoto);

// =========================================================
// Hints
// =========================================================
hintBtn.addEventListener('click', () => {
  state.hintsUsed += 1;
  sound.playHint();

  if (!state.tasks[1]) {
    showToast('💡 提示 1：依右上羅盤往西側游，星光海龜在礁岩與高海藻後方，繞到側上方避開遮擋即可拍攝！', 'info', 5200);
  } else if (!state.tasks[2]) {
    showToast('💡 提示 2：雙色水母在東側不同水層，按 Z 切換「廣角鏡頭」更容易讓兩隻同時進框！', 'info', 5200);
  } else if (!state.tasks[3]) {
    showToast('💡 提示 3：沉船鐘樓在正北深處，下潛面對正面拱門並開啟探照燈 (F) 即可拍下黃金海馬。', 'info', 5500);
  } else if (!state.tasks[4]) {
    showToast('💡 提示 4：游進藍色氣泡上升流（或按 Q 上浮）到達淺水層，抬頭對準盤旋的鬼蝠魟即可追焦拍攝！', 'info', 5500);
  } else if (!state.tasks[5]) {
    showToast('💡 提示 5：害羞花園鰻在東南側沙溝！務必「關閉探照燈 (F)」、停在 5m 外並用「長焦鏡頭 (Z)」遠拍。', 'info', 5500);
  }
});

// =========================================================
// Input: Keyboard, Mouse/Touch Look, Wheel Zoom, Depth & Joystick
// =========================================================
window.addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (!state.started || state.finished) return;
  if (e.code === 'Space') {
    e.preventDefault();
    takePhoto();
  } else if (e.code === 'KeyF') {
    toggleSpotlight();
  } else if (e.code === 'KeyZ') {
    cycleZoom(1);
  } else if (e.code === 'KeyC') {
    triggerSonarPulse();
  } else if (e.code === 'KeyR') {
    triggerContextInteraction();
  } else if (e.code === 'Escape') {
    if (state.albumOpen) setAlbumOpen(false);
    if (state.guideOpen) setGuideOpen(false);
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));

renderer.domElement.addEventListener(
  'wheel',
  (e) => {
    if (!state.started || state.finished || state.albumOpen || state.guideOpen) return;
    e.preventDefault();
    cycleZoom(e.deltaY > 0 ? -1 : 1);
  },
  { passive: false }
);

renderer.domElement.addEventListener('pointerdown', (e) => {
  if (!state.started || state.finished || state.albumOpen || state.guideOpen) return;
  lookDrag = { active: true, pointerId: e.pointerId, lastX: e.clientX, lastY: e.clientY };
});

window.addEventListener('pointermove', (e) => {
  if (lookDrag.active && e.pointerId === lookDrag.pointerId) {
    const dx = e.clientX - lookDrag.lastX;
    const dy = e.clientY - lookDrag.lastY;
    lookDrag.lastX = e.clientX;
    lookDrag.lastY = e.clientY;
    sub.yaw -= dx * 0.0045;
    sub.pitch = THREE.MathUtils.clamp(sub.pitch - dy * 0.0045, -1.15, 1.15);
  }
  if (joystick.active && e.pointerId === joystick.pointerId) {
    updateJoystick(e.clientX, e.clientY);
  }
});

window.addEventListener('pointerup', (e) => {
  if (lookDrag.active && e.pointerId === lookDrag.pointerId) lookDrag.active = false;
  if (joystick.active && e.pointerId === joystick.pointerId) resetJoystick();
});

function bindHoldButton(btn, key) {
  btn.addEventListener('pointerdown', (e) => { e.stopPropagation(); holdButtons[key] = true; });
  btn.addEventListener('pointerup', () => { holdButtons[key] = false; });
  btn.addEventListener('pointerleave', () => { holdButtons[key] = false; });
}
bindHoldButton(btnUp, 'up');
bindHoldButton(btnDown, 'down');

const joystickBase = document.getElementById('joystick-base');
const joystickKnob = document.getElementById('joystick-knob');

joystickBase.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  joystick.active = true;
  joystick.pointerId = e.pointerId;
  updateJoystick(e.clientX, e.clientY);
});

function updateJoystick(cx, cy) {
  const rect = joystickBase.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  const maxR = rect.width * 0.38;
  let dx = cx - centerX;
  let dy = cy - centerY;
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) {
    dx = (dx / dist) * maxR;
    dy = (dy / dist) * maxR;
  }
  joystickKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  joystick.dx = dx / maxR;
  joystick.dy = dy / maxR;
}

function resetJoystick() {
  joystick.active = false;
  joystick.dx = 0;
  joystick.dy = 0;
  joystickKnob.style.transform = 'translate(-50%, -50%)';
}

// =========================================================
// Start / Restart Flow
// =========================================================
function resetAllProgress() {
  world.clams.forEach((c) => {
    c.collected = false;
    c.pearl.visible = true;
  });
  world.dolphinGroup.visible = false;
  state.capturedPhotos = {};

  const defaultIcons = { 1: '🐢', 2: '🪼', 3: '🐎', 4: '🦈', 5: '🐍' };
  for (let i = 1; i <= 5; i++) {
    const thumbEl = document.getElementById(`thumb-${i}`);
    if (thumbEl) thumbEl.textContent = defaultIcons[i];
    const albumThumbEl = document.getElementById(`album-thumb-${i}`);
    if (albumThumbEl) albumThumbEl.textContent = '🔒';
    const albumNoteEl = document.getElementById(`album-note-${i}`);
    if (albumNoteEl) albumNoteEl.textContent = PHOTO_NOTES[i].locked;

    [`album-grade-${i}`, `end-grade-${i}`].forEach((gid) => {
      const g = document.getElementById(gid);
      if (g) g.classList.add('hidden');
    });
    [`dl-album-${i}`, `dl-end-${i}`].forEach((bid) => {
      const b = document.getElementById(bid);
      if (b) b.classList.add('hidden');
    });
  }
}

function startGame() {
  sound.init();
  sound.playClick();
  startScreen.classList.add('hidden');
  endScreen.classList.add('hidden');
  hud.classList.remove('hidden');

  state.started = true;
  state.finished = false;
  state.startTime = Date.now();
  state.hintsUsed = 0;
  state.pearlsCollected = 0;
  state.spotlightOn = false;
  state.albumOpen = false;
  state.guideOpen = false;
  state.zoomIdx = 1;
  state.sonarTimer = 0;
  state.eelRetract = 0;
  state.eelWarnCooldown = 0;
  state.updraftWarnCooldown = 0;
  state.tasks = { 1: false, 2: false, 3: false, 4: false, 5: false };

  albumModal.classList.add('hidden');
  guideModal.classList.add('hidden');
  lightingMix = 0.0;
  applySpotlightUI();
  zoomStatus.textContent = `🔍 鏡頭：${ZOOM_MODES[1].tag}`;
  vfZoomTag.textContent = ZOOM_MODES[1].tag;
  btnZoom.innerHTML = `🔍<br/><span>${ZOOM_MODES[1].name}</span>`;
  camera.fov = ZOOM_MODES[1].fov;
  camera.updateProjectionMatrix();

  sub.pos.set(0, 5.5, 16.0);
  sub.yaw = 0.2;
  sub.pitch = -0.04;
  sub.turboTimer = 0;

  resetAllProgress();
  updatePearlHUD();
  updateTaskHUD();
  updateBioluminescenceBloom();
  showToast('🌑 已潛入深海暗域！探照燈預設關閉，請靠右上大型羅盤導航，或按 F 開啟強光探照燈。', 'info', 4800);
}

startBtn.addEventListener('click', startGame);
restartBtn.addEventListener('click', startGame);

// =========================================================
// Main Animation Loop
// =========================================================
let lastTime = performance.now();

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  const t = now * 0.001;

  // Ambient marine life animations
  world.bubbles.position.y = (world.bubbles.position.y + dt * 0.45) % 4;
  world.blueTears.rotation.y = t * 0.018;
  world.sunRays.forEach((r, idx) => {
    r.rotation.z = 0.14 + Math.sin(t * 0.5 + idx) * 0.04;
  });
  world.kelpStalks.forEach((k, idx) => {
    k.rotation.z = Math.sin(t * 1.3 + idx) * 0.06;
  });
  world.clams.forEach((c) => {
    c.topPivot.rotation.x = -0.35 - Math.abs(Math.sin(t * 0.65 + c.phase)) * 0.45;
  });
  world.beacons.forEach((b, idx) => {
    b.pod.rotation.y = t * 0.9 + idx;
    b.orb.position.y = 3.35 + Math.sin(t * 2.2 + idx) * 0.08;
  });
  world.updrafts.forEach((u) => {
    u.rings.forEach((ring, idx) => {
      ring.position.y = ((ring.position.y + dt * 2.8) % 14.5) + 0.5;
      ring.scale.setScalar(1 + Math.sin(t * 3 + idx) * 0.06);
    });
  });
  world.currentGates.forEach((g, idx) => {
    g.inner.rotation.z = t * 1.4 + idx;
  });

  world.fishList.forEach((f) => {
    const a = t * f.speed + f.phase;
    const nx = Math.cos(a) * f.radius;
    const nz = Math.sin(a) * f.radius;
    const dx = -Math.sin(a);
    const dz = Math.cos(a);
    f.mesh.position.set(nx, f.yBase + Math.sin(t * 2 + f.phase) * 0.25, nz);
    f.mesh.rotation.y = Math.atan2(dx, dz);
  });

  // Gliding Manta Ray in wide upper elliptical path
  const ma = t * 0.12;
  const mx = Math.cos(ma) * 34.0;
  const mz = Math.sin(ma) * 26.0 - 4.0;
  const mdx = -Math.sin(ma) * 34.0;
  const mdz = Math.cos(ma) * 26.0;
  world.mantaGroup.position.set(mx, 13.2 + Math.sin(t * 0.9) * 0.65, mz);
  world.mantaGroup.rotation.y = Math.atan2(mdx, mdz);
  const flap = Math.sin(t * 2.6) * 0.24;
  world.mantaWingL.rotation.x = flap;
  world.mantaWingR.rotation.x = -flap;

  // Companion Dolphin if unlocked
  if (world.dolphinGroup.visible) {
    const da = t * 0.45;
    const dx = sub.pos.x + Math.cos(da) * 6.5;
    const dz = sub.pos.z + Math.sin(da) * 6.5;
    world.dolphinGroup.position.set(dx, sub.pos.y + Math.sin(t * 2.2) * 0.75, dz);
    world.dolphinGroup.rotation.y = Math.atan2(-Math.sin(da), Math.cos(da));
  }

  world.turtleGroup.position.y = 5.2 + Math.sin(t * 1.4) * 0.25;
  world.flippers.forEach((f, idx) => {
    f.rotation.z = Math.sin(t * 3.0 + idx) * 0.22;
  });
  world.jellyPink.position.y = 9.8 + Math.sin(t * 1.8) * 0.4;
  world.jellyPink.rotation.y = t * 0.25;
  world.jellyCyan.position.y = 5.4 + Math.cos(t * 1.6) * 0.4;
  world.jellyCyan.rotation.y = -t * 0.25;
  world.seahorseGroup.position.y = 2.8 + Math.sin(t * 2.1) * 0.16;
  world.seahorseGroup.rotation.y = Math.sin(t * 0.8) * 0.22;

  // Shy Garden Eels animation & retraction logic
  if (state.started && !state.finished) {
    const distToEels = sub.pos.distanceTo(world.eelZonePos);
    const lookDir = new THREE.Vector3();
    camera.getWorldDirection(lookDir);
    const toEelsDir = new THREE.Vector3().subVectors(world.eelZonePos, camera.position).normalize();
    const scaredByLight = state.spotlightOn && distToEels < 24.0 && lookDir.dot(toEelsDir) > 0.72;
    const scaredByDist = distToEels < 4.8;
    const targetRetract = scaredByLight || scaredByDist ? 1 : 0;
    const prevRetract = state.eelRetract;
    state.eelRetract = THREE.MathUtils.lerp(state.eelRetract, targetRetract, dt * 4.5);

    if (targetRetract === 1 && prevRetract < 0.2 && state.eelWarnCooldown <= 0 && !state.tasks[5]) {
      sound.playShyRetract();
      state.eelWarnCooldown = 4.5;
    }
  }
  if (state.eelWarnCooldown > 0) state.eelWarnCooldown -= dt;
  if (state.updraftWarnCooldown > 0) state.updraftWarnCooldown -= dt;

  world.eelStalks.forEach((s) => {
    s.pivot.position.y = -state.eelRetract * 1.55;
    s.pivot.rotation.z = Math.sin(t * 2.0 + s.phase) * 0.08 * (1 - state.eelRetract);
  });

  // Sonar pulse ring & ping markers
  if (state.sonarTimer > 0) {
    state.sonarTimer = Math.max(0, state.sonarTimer - dt);
    const progress = 1 - state.sonarTimer / 4.0;
    world.sonarRing.scale.setScalar(1 + progress * 76);
    world.sonarRing.material.opacity = Math.max(0, (1 - progress) * 0.85);
    if (state.sonarTimer === 0) world.sonarRing.visible = false;

    const taskIds = [1, 2, 3, 4, 5];
    world.pingMarkers.forEach((pm, idx) => {
      const done = state.tasks[taskIds[idx]];
      pm.marker.position.copy(pm.target);
      pm.marker.rotation.y = t * 2.5;
      pm.marker.material.opacity = done ? 0 : Math.sin(progress * Math.PI) * 0.9;
    });
  } else {
    world.pingMarkers.forEach((pm) => {
      pm.marker.material.opacity = 0;
    });
  }

  // Dramatic Flashlight ON/OFF Ocean Lighting Transition
  const targetLightMix = !state.started || state.spotlightOn ? 1.0 : 0.0;
  lightingMix = THREE.MathUtils.lerp(lightingMix, targetLightMix, Math.min(1, dt * 6.5));
  scene.background.copy(BG_DARK).lerp(BG_BRIGHT, lightingMix);
  scene.fog.color.copy(scene.background);
  scene.fog.density = THREE.MathUtils.lerp(0.044, 0.0095, lightingMix);
  world.hemi.intensity = THREE.MathUtils.lerp(0.09, 1.15, lightingMix);
  world.sunDir.intensity = THREE.MathUtils.lerp(0.05, 1.25, lightingMix);
  world.rimLight.intensity = THREE.MathUtils.lerp(0.03, 0.55, lightingMix);
  world.rayMat.opacity = THREE.MathUtils.lerp(0.007, 0.072, lightingMix);

  if (state.started && !state.finished) {
    spotlight.intensity = state.spotlightOn ? 9.0 : 0;
    subFillLight.intensity = state.spotlightOn ? 1.45 : 0;
  } else {
    spotlight.intensity = 0;
    subFillLight.intensity = 0;
  }

  // Smooth camera FOV zoom interpolation
  const targetFov = ZOOM_MODES[state.zoomIdx].fov;
  if (Math.abs(camera.fov - targetFov) > 0.1) {
    camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, dt * 8.0);
    camera.updateProjectionMatrix();
  }

  if (state.started && !state.finished) {
    if (!state.albumOpen && !state.guideOpen) {
      let moveForward = 0;
      let moveRight = 0;
      let moveUp = 0;

      if (keys.has('KeyW') || keys.has('ArrowUp')) moveForward += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) moveForward -= 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) moveRight -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) moveRight += 1;
      if (keys.has('KeyQ') || holdButtons.up) moveUp += 1;
      if (keys.has('KeyE') || holdButtons.down) moveUp -= 1;

      if (joystick.active) {
        moveForward -= joystick.dy;
        moveRight += joystick.dx;
      }

      if (sub.turboTimer > 0) sub.turboTimer = Math.max(0, sub.turboTimer - dt);
      const isSprinting = keys.has('ShiftLeft') || keys.has('ShiftRight') || sub.turboTimer > 0;
      const curSpeed = isSprinting ? 15.5 : sub.speed;

      const forward = new THREE.Vector3(-Math.sin(sub.yaw), 0, -Math.cos(sub.yaw));
      const right = new THREE.Vector3(Math.cos(sub.yaw), 0, -Math.sin(sub.yaw));
      const moveVec = new THREE.Vector3()
        .addScaledVector(forward, moveForward)
        .addScaledVector(right, moveRight);

      if (moveVec.length() > 1) moveVec.normalize();

      const nx = sub.pos.x + moveVec.x * curSpeed * dt;
      const nz = sub.pos.z + moveVec.z * curSpeed * dt;
      if (Math.hypot(nx, nz) < 55.5) {
        sub.pos.x = nx;
        sub.pos.z = nz;
      }
      sub.pos.y = THREE.MathUtils.clamp(sub.pos.y + moveUp * sub.verticalSpeed * dt, 1.4, 15.6);

      // Speed Current Gate check
      for (const g of world.currentGates) {
        if (sub.pos.distanceTo(g.pos) < g.radius && sub.turboTimer < 2.0) {
          sub.turboTimer = 3.5;
          sound.playUpdraft();
          showToast('⚡ 穿過深海加速環！潛艇推進速度提升 3.5 秒！', 'info', 2400);
        }
      }

      // Bubble Updraft Current push
      for (const u of world.updrafts) {
        const horizDist = Math.hypot(sub.pos.x - u.pos.x, sub.pos.z - u.pos.z);
        if (horizDist < u.radius && sub.pos.y < 14.8) {
          sub.pos.y = Math.min(15.6, sub.pos.y + dt * 4.4);
          if (state.updraftWarnCooldown <= 0) {
            sound.playUpdraft();
            showToast(`🫧 乘上「${u.name}」正在快速上浮至淺水層！`, 'info', 2600);
            state.updraftWarnCooldown = 4.5;
          }
        }
      }
    }

    camera.position.copy(sub.pos);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = sub.yaw;
    camera.rotation.x = sub.pitch;

    spotlight.position.copy(camera.position);
    subFillLight.position.copy(camera.position);
    const lookDir = new THREE.Vector3();
    camera.getWorldDirection(lookDir);
    spotTarget.position.copy(camera.position).addScaledVector(lookDir, 12);

    const waterDepth = Math.max(0.5, 16.5 - sub.pos.y).toFixed(1);
    depthLabel.textContent = `🌊 水深：-${waterDepth} m`;

    const evalRes = evaluateViewfinder();
    vfStatus.textContent = evalRes.text;
    vfStatus.className = `vf-status ${evalRes.cls}`;
    vfDist.textContent = evalRes.dist !== null ? `對焦距離 ${evalRes.dist.toFixed(1)} m` : '';

    drawSonarRadar(t);

    const near = getNearestInteraction();
    if (near && !state.albumOpen && !state.guideOpen) {
      contextAction.classList.remove('hidden');
      contextActionBtn.textContent = near.label;
    } else {
      contextAction.classList.add('hidden');
    }
  } else if (!state.started) {
    camera.position.set(Math.sin(t * 0.12) * 28, 9.2, Math.cos(t * 0.12) * 28);
    camera.lookAt(0, 5.0, -8);
  }

  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

requestAnimationFrame(animate);
