import * as THREE from 'three';

// =========================================================
// Procedural Canvas Textures
// =========================================================
function createCausticSandTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#124559';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(186, 230, 253, 0.08)' : 'rgba(8, 47, 73, 0.16)';
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = 'rgba(125, 211, 252, 0.17)';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 48; i++) {
    const cx = (i * 73) % 512;
    const cy = (i * 137) % 512;
    const r = 24 + (i % 5) * 14;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r, r * 0.72, (i % 6) * 0.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(24, 24);
  return tex;
}

function createMossyStoneTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#243447';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.lineWidth = 3;
  for (let y = 0; y < 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
    const offset = (y / 32) % 2 === 0 ? 0 : 32;
    for (let x = offset; x < 256; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 32);
      ctx.stroke();
    }
  }

  for (let i = 0; i < 80; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(20, 184, 166, 0.14)' : 'rgba(21, 128, 61, 0.16)';
    ctx.beginPath();
    ctx.arc(Math.random() * 256, Math.random() * 256, 4 + Math.random() * 14, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createSculptedRockGeometry(radius, detail = 1, seed = 1) {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n =
      1 +
      0.18 * Math.sin(vx * 2.1 + seed) * Math.cos(vz * 2.3 - seed) +
      0.12 * Math.sin(vy * 3.4 + seed * 1.7);
    pos.setXYZ(i, vx * n, vy * n * 0.85, vz * n);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildUnderwaterWorld(scene) {
  const occluders = [];
  const glowingCorals = [];

  // Vast Ocean Atmosphere
  scene.background = new THREE.Color(0x02172a);
  scene.fog = new THREE.FogExp2(0x02172a, 0.0115);

  // Lighting
  const hemi = new THREE.HemisphereLight(0x5eead4, 0x06243b, 0.95);
  scene.add(hemi);

  const sunDir = new THREE.DirectionalLight(0x7dd3fc, 1.05);
  sunDir.position.set(22, 42, 22);
  scene.add(sunDir);

  const rimLight = new THREE.DirectionalLight(0x2dd4bf, 0.42);
  rimLight.position.set(-28, 18, -28);
  scene.add(rimLight);

  // Procedural Textures & Shared Materials
  const sandTex = createCausticSandTexture();
  const stoneTex = createMossyStoneTexture();

  const rockMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    color: 0x3b4d63,
    roughness: 0.88,
    metalness: 0.08,
  });
  const ruinMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    color: 0x475569,
    roughness: 0.82,
    metalness: 0.1,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.32,
    metalness: 0.82,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x5c3a21,
    roughness: 0.9,
  });

  // 12 Towering Sunbeam God-Rays across the vast ocean
  const rayMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.048,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const sunRays = [];
  [
    [-22, 16, -12],
    [22, 16, -14],
    [0, 16, 8],
    [-32, 16, 12],
    [26, 16, 22],
    [-8, 16, -32],
    [12, 16, 32],
    [34, 16, 4],
    [-34, 16, -24],
    [0, 16, -14],
    [-16, 16, 26],
    [24, 16, -30],
  ].forEach(([rx, ry, rz]) => {
    const ray = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 5.2, 34, 14, 1, true), rayMat);
    ray.position.set(rx, ry, rz);
    ray.rotation.z = 0.14;
    ray.rotation.x = -0.08;
    scene.add(ray);
    sunRays.push(ray);
  });

  // Giant Textured Caustic Seabed (220m x 220m)
  const floorGeo = new THREE.PlaneGeometry(220, 220, 96, 96);
  floorGeo.rotateX(-Math.PI / 2);
  const pos = floorGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const dune =
      Math.sin(x * 0.12) * 0.6 +
      Math.cos(z * 0.11) * 0.6 +
      Math.sin((x + z) * 0.07) * 0.35;
    pos.setY(i, dune);
  }
  floorGeo.computeVertexNormals();
  const seabed = new THREE.Mesh(
    floorGeo,
    new THREE.MeshStandardMaterial({
      map: sandTex,
      roughness: 0.85,
      metalness: 0.05,
    })
  );
  scene.add(seabed);

  // =========================================================
  // Flora Builders
  // =========================================================
  function createBranchingCoral(colorHex, scale = 1) {
    const group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.24,
      roughness: 0.5,
    });
    glowingCorals.push(mat);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * scale, 0.18 * scale, 0.7 * scale, 8), mat);
    trunk.position.y = 0.35 * scale;
    group.add(trunk);

    for (let b = 0; b < 5; b++) {
      const a = (b / 5) * Math.PI * 2;
      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.045 * scale, 0.09 * scale, 0.7 * scale, 7), mat);
      branch.position.set(Math.cos(a) * 0.2 * scale, 0.76 * scale, Math.sin(a) * 0.2 * scale);
      branch.rotation.z = -Math.cos(a) * 0.58;
      branch.rotation.x = Math.sin(a) * 0.58;
      group.add(branch);

      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.075 * scale, 8, 8), mat);
      tip.position.set(Math.cos(a) * 0.4 * scale, 1.02 * scale, Math.sin(a) * 0.4 * scale);
      group.add(tip);
    }
    return group;
  }

  function createTableCoral(colorHex, scale = 1) {
    const group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.2,
      roughness: 0.55,
    });
    glowingCorals.push(mat);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * scale, 0.2 * scale, 0.6 * scale, 8), mat);
    stem.position.y = 0.3 * scale;
    group.add(stem);
    [
      [0, 0.58, 0, 0.72],
      [0.25, 0.76, 0.18, 0.48],
      [-0.22, 0.42, -0.18, 0.42],
    ].forEach(([dx, dy, dz, r]) => {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * scale, r * 0.7 * scale, 0.1 * scale, 14), mat);
      disc.position.set(dx * scale, dy * scale, dz * scale);
      group.add(disc);
    });
    return group;
  }

  function createTubeSponge(colorHex, scale = 1) {
    const group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.22,
      roughness: 0.6,
    });
    glowingCorals.push(mat);
    const rimMat = new THREE.MeshBasicMaterial({ color: 0x091526 });
    [
      [0, 0.9, 0, 0.14],
      [-0.22, 0.65, 0.14, 0.11],
      [0.2, 0.75, -0.12, 0.12],
    ].forEach(([tx, h, tz, r]) => {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(r * scale, r * 0.8 * scale, h * scale, 10), mat);
      tube.position.set(tx * scale, (h * scale) / 2, tz * scale);
      group.add(tube);
      const hole = new THREE.Mesh(new THREE.CircleGeometry(r * 0.68 * scale, 10), rimMat);
      hole.rotation.x = -Math.PI / 2;
      hole.position.set(tx * scale, h * scale + 0.01, tz * scale);
      group.add(hole);
    });
    return group;
  }

  function createLeafyKelp(height = 8.5, seed = 0) {
    const group = new THREE.Group();
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.65 });
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x14532d,
      emissiveIntensity: 0.25,
      side: THREE.DoubleSide,
      roughness: 0.55,
    });

    const pts = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      pts.push(new THREE.Vector3(Math.sin(t * Math.PI * 1.6 + seed) * 0.35, t * height, Math.cos(t * Math.PI + seed) * 0.2));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.11, 6, false), stemMat);
    group.add(stem);

    for (let l = 1; l <= 9; l++) {
      const t = l / 10;
      const p = curve.getPoint(t);
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.95, 4), leafMat);
      leaf.scale.set(1.25, 1, 0.18);
      leaf.position.copy(p);
      leaf.rotation.z = (l % 2 === 0 ? 1 : -1) * 1.05;
      leaf.rotation.y = l * 0.9;
      group.add(leaf);
    }
    return group;
  }

  // Huge Outer Reef Ridge & Coral Clusters (r = 52..68m)
  const coralColors = [0xf43f5e, 0xfb923c, 0x2dd4bf, 0xa855f7, 0xfbbf24];
  for (let i = 0; i < 68; i++) {
    const angle = (i / 68) * Math.PI * 2;
    const rad = 52.0 + (i % 5) * 3.8;
    const rx = Math.cos(angle) * rad;
    const rz = Math.sin(angle) * rad;

    const rock = new THREE.Mesh(createSculptedRockGeometry(2.2 + (i % 4) * 0.85, 1, i), rockMat);
    rock.position.set(rx, 1.1, rz);
    scene.add(rock);
    occluders.push(rock);

    const cColor = coralColors[i % coralColors.length];
    let coral;
    if (i % 3 === 0) coral = createBranchingCoral(cColor, 1.35 + (i % 2) * 0.4);
    else if (i % 3 === 1) coral = createTableCoral(cColor, 1.45);
    else coral = createTubeSponge(cColor, 1.5);

    coral.position.set(rx * 0.89, 0.25, rz * 0.89);
    coral.rotation.y = i * 1.1;
    scene.add(coral);
  }

  // Mid-Ocean Reef Outcrops & Gardens
  [
    [-12, 0.3, 18, 0xfb923c],
    [14, 0.3, 8, 0xf43f5e],
    [-36, 0.3, -2, 0x2dd4bf],
    [34, 0.3, 6, 0xa855f7],
    [-18, 0.3, -32, 0xfbbf24],
    [18, 0.3, -30, 0x2dd4bf],
    [0, 0.3, 28, 0xf43f5e],
    [-22, 0.3, 34, 0x2dd4bf],
  ].forEach(([cx, cy, cz, col], idx) => {
    const mRock = new THREE.Mesh(createSculptedRockGeometry(1.6, 1, idx + 30), rockMat);
    mRock.position.set(cx, 0.7, cz);
    scene.add(mRock);
    const mCoral = idx % 2 === 0 ? createTableCoral(col, 1.55) : createBranchingCoral(col, 1.6);
    mCoral.position.set(cx, 1.5, cz);
    scene.add(mCoral);
  });

  // Three Giant Coral Rock Arches
  [
    [15.0, 0, 12.0, -0.55],
    [-20.0, 0, -24.0, 0.7],
    [22.0, 0, -26.0, -0.8],
  ].forEach(([ax, ay, az, rotY], idx) => {
    const archGroup = new THREE.Group();
    archGroup.position.set(ax, ay, az);
    archGroup.rotation.y = rotY;
    const archRing = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.9, 8, 20, Math.PI), rockMat);
    archGroup.add(archRing);
    const ac1 = createTableCoral(coralColors[idx], 1.3);
    ac1.position.set(-3.8, 2.7, 0.5);
    const ac2 = createBranchingCoral(coralColors[(idx + 2) % coralColors.length], 1.4);
    ac2.position.set(0, 5.2, 0);
    archGroup.add(ac1, ac2);
    scene.add(archGroup);
    occluders.push(archRing);
  });

  // =========================================================
  // 4 Bubble Updraft Currents
  // =========================================================
  const updrafts = [];
  [
    [-14.0, 0, 5.0, '西側氣泡上升流'],
    [17.0, 0, -14.0, '東側氣泡上升流'],
    [0.0, 0, -8.0, '中央深淵上升流'],
    [-16.0, 0, -28.0, '北礁氣泡上升流'],
  ].forEach(([ux, uy, uz, name]) => {
    const ug = new THREE.Group();
    ug.position.set(ux, uy, uz);

    const base = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.3, 8, 20), rockMat);
    base.rotation.x = Math.PI / 2;
    base.position.y = 0.25;
    ug.add(base);

    const stream = new THREE.Mesh(
      new THREE.CylinderGeometry(1.6, 1.2, 16.0, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.08,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    stream.position.y = 8.0;
    ug.add(stream);

    const rings = [];
    for (let r = 0; r < 6; r++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.15, 0.05, 6, 20),
        new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.55 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 1.0 + r * 2.5;
      ug.add(ring);
      rings.push(ring);
    }

    scene.add(ug);
    updrafts.push({
      pos: new THREE.Vector3(ux, 0, uz),
      radius: 2.5,
      name,
      rings,
    });
  });

  // =========================================================
  // 4 Glowing Speed Current Gates (swim through for turbo boost!)
  // =========================================================
  const currentGates = [];
  [
    [-8.0, 5.5, 4.0, 0.6],
    [10.0, 6.2, -2.0, -0.5],
    [0.0, 4.5, -24.0, 0.0],
    [12.0, 4.2, 16.0, 0.8],
  ].forEach(([gx, gy, gz, rotY]) => {
    const gate = new THREE.Group();
    gate.position.set(gx, gy, gz);
    gate.rotation.y = rotY;
    const outer = new THREE.Mesh(
      new THREE.TorusGeometry(2.1, 0.1, 10, 28),
      new THREE.MeshBasicMaterial({ color: 0x2dd4bf, transparent: true, opacity: 0.72 })
    );
    const inner = new THREE.Mesh(
      new THREE.TorusGeometry(1.65, 0.06, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.65 })
    );
    gate.add(outer, inner);
    scene.add(gate);
    currentGates.push({
      mesh: gate,
      inner,
      pos: new THREE.Vector3(gx, gy, gz),
      radius: 2.4,
    });
  });

  // =========================================================
  // 3 Giant Clams with Collectible Memory Pearls
  // =========================================================
  const clams = [];
  [
    [-8.5, 0.25, 11.0, 0.4],
    [16.0, 0.3, -2.0, -0.7],
    [-26.0, 0.3, 18.0, 1.2],
  ].forEach(([cx, cy, cz, rotY], idx) => {
    const clam = new THREE.Group();
    clam.position.set(cx, cy, cz);
    clam.rotation.y = rotY;
    const shellMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.45 });
    const bot = new THREE.Mesh(new THREE.SphereGeometry(0.68, 12, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), shellMat);
    bot.scale.set(1.2, 0.5, 1.0);
    const topPivot = new THREE.Group();
    topPivot.position.set(0, 0, -0.56);
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.68, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), shellMat);
    top.scale.set(1.2, 0.5, 1.0);
    top.position.set(0, 0, 0.56);
    topPivot.add(top);
    topPivot.rotation.x = -0.55;
    const pearl = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    pearl.position.set(0, 0.2, 0.06);
    clam.add(bot, topPivot, pearl);
    scene.add(clam);
    clams.push({
      id: idx + 1,
      topPivot,
      pearl,
      pos: new THREE.Vector3(cx, cy + 0.6, cz),
      collected: false,
      phase: idx * 1.5,
    });
  });

  // =========================================================
  // 4 Underwater Research Sonar Beacons
  // =========================================================
  const beaconLogs = [
    {
      title: '西側海藻林聲納站',
      note: '📡 聲納日誌 01：星光海龜位於西側深海藻林後方（約 -29m），繞到側上方避開巨岩與高海藻即可拍下！',
    },
    {
      title: '東側深海懸崖站',
      note: '📡 聲納日誌 02：雙色水母在東側遠處雙層水柱間漂浮，建議切換「廣角鏡頭 (Z)」讓粉藍兩隻同時入框！',
    },
    {
      title: '北側古鐘樓大道站',
      note: '📡 聲納日誌 03：順著破敗石柱大道向北前進即可抵達沉船鐘樓；下潛並開探照燈 (F) 就能拍出黃金海馬！',
    },
    {
      title: '東南沙溝生態站',
      note: '📡 聲納日誌 04：害羞花園鰻聚落就在東南側沙溝！務必關掉探照燈 (F) 並用「長焦鏡頭 (Z)」從 5m 外遠拍。',
    },
  ];
  const beacons = [];
  [
    [-14.5, 0.1, -4.5, 0x14b8a6],
    [16.0, 0.1, -5.0, 0xf472b6],
    [5.5, 0.1, -28.0, 0xfbbf24],
    [13.5, 0.1, 14.0, 0x38bdf8],
  ].forEach(([bx, by, bz, colorHex], idx) => {
    const bg = new THREE.Group();
    bg.position.set(bx, by, bz);
    const anchor = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.46, 0.4, 8), ruinMat);
    anchor.position.y = 0.2;
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 3.2, 6), brassMat);
    cable.position.y = 1.8;
    const pod = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 1), brassMat);
    pod.position.y = 3.55;
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 12, 12),
      new THREE.MeshBasicMaterial({ color: colorHex })
    );
    orb.position.y = 4.02;
    const light = new THREE.PointLight(colorHex, 1.3, 9);
    light.position.y = 4.02;
    bg.add(anchor, cable, pod, orb, light);
    scene.add(bg);
    beacons.push({
      orb,
      pod,
      pos: new THREE.Vector3(bx, by + 3.4, bz),
      title: beaconLogs[idx].title,
      note: beaconLogs[idx].note,
    });
  });

  // Grand Sunken Wooden Shipwreck (South-West Area)
  const wreckGroup = new THREE.Group();
  wreckGroup.position.set(-28.0, 0.2, 22.0);
  wreckGroup.rotation.y = 0.65;
  const keel = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 9.6), woodMat);
  wreckGroup.add(keel);
  for (let r = -3; r <= 3; r++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.14, 6, 14, Math.PI), woodMat);
    rib.rotation.z = Math.PI;
    rib.position.set(0, 1.65, r * 1.3);
    wreckGroup.add(rib);
  }
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 7.5, 8), woodMat);
  mast.position.set(0, 3.6, -1.0);
  mast.rotation.z = 0.16;
  wreckGroup.add(mast);
  scene.add(wreckGroup);

  // Scattered Starfish across wider seabed
  const starMat = new THREE.MeshStandardMaterial({ color: 0xfb7185, emissive: 0x881337, emissiveIntensity: 0.28 });
  for (let s = 0; s < 40; s++) {
    const a = (s / 40) * Math.PI * 2 + 0.3;
    const r = 7.0 + (s % 8) * 5.5;
    const star = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.09, 5), starMat);
    star.position.set(Math.cos(a) * r, 0.3, Math.sin(a) * r);
    star.rotation.y = s;
    scene.add(star);
  }

  // =========================================================
  // Animated Tropical Fish Schools & Gliding Manta Ray
  // =========================================================
  const fishList = [];
  const fishMat1 = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.35 });
  const fishMat2 = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.35 });
  for (let f = 0; f < 55; f++) {
    const fg = new THREE.Group();
    const mat = f % 2 === 0 ? fishMat1 : fishMat2;
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), mat);
    body.scale.set(0.65, 0.85, 1.55);
    const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.15, 3), mat);
    dorsal.position.set(0, 0.14, -0.02);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 4), mat);
    tail.rotation.x = Math.PI / 2;
    tail.position.z = -0.25;
    fg.add(body, dorsal, tail);
    scene.add(fg);
    fishList.push({
      mesh: fg,
      radius: 8.0 + (f % 8) * 5.5,
      speed: 0.2 + (f % 4) * 0.06,
      phase: (f / 55) * Math.PI * 2,
      yBase: 2.2 + (f % 6) * 1.7,
    });
  }

  // TARGET 4: Majestic Gliding Manta Ray overhead
  const mantaGroup = new THREE.Group();
  mantaGroup.scale.setScalar(1.35);
  const mantaMat = new THREE.MeshStandardMaterial({
    color: 0x0f766e,
    emissive: 0x134e4a,
    emissiveIntensity: 0.38,
    roughness: 0.4,
    side: THREE.DoubleSide,
  });
  const mantaBody = new THREE.Mesh(new THREE.ConeGeometry(0.62, 2.2, 4), mantaMat);
  mantaBody.rotation.x = Math.PI / 2;
  mantaBody.scale.set(1.2, 1.0, 0.25);
  mantaGroup.add(mantaBody);

  const mantaWingL = new THREE.Mesh(new THREE.ConeGeometry(1.25, 1.9, 3), mantaMat);
  mantaWingL.rotation.z = Math.PI / 2;
  mantaWingL.scale.set(0.12, 1.0, 0.7);
  mantaWingL.position.set(-0.85, 0, 0);
  const mantaWingR = mantaWingL.clone();
  mantaWingR.rotation.z = -Math.PI / 2;
  mantaWingR.position.set(0.85, 0, 0);
  const mantaTail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.008, 2.0, 6), mantaMat);
  mantaTail.rotation.x = Math.PI / 2;
  mantaTail.position.z = -1.75;
  const mantaGlowMat = new THREE.MeshBasicMaterial({ color: 0x5eead4 });
  [-1.3, 1.3].forEach((wx) => {
    const wingTip = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), mantaGlowMat);
    wingTip.position.set(wx, 0, -0.18);
    mantaGroup.add(wingTip);
  });
  mantaGroup.add(mantaWingL, mantaWingR, mantaTail);
  scene.add(mantaGroup);

  // Bonus Companion Dolphin
  const dolphinGroup = new THREE.Group();
  const dMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x0284c7,
    emissiveIntensity: 0.45,
    roughness: 0.25,
  });
  const dBody = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), dMat);
  dBody.scale.set(0.85, 0.9, 2.4);
  const dSnout = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.45, 10), dMat);
  dSnout.rotation.x = Math.PI / 2;
  dSnout.position.z = 0.8;
  const dFin = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.38, 4), dMat);
  dFin.position.set(0, 0.32, -0.05);
  dFin.rotation.x = -0.3;
  const dTail = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.07, 0.26), dMat);
  dTail.position.z = -0.82;
  dolphinGroup.add(dBody, dSnout, dFin, dTail);
  dolphinGroup.visible = false;
  scene.add(dolphinGroup);

  // Rising Bubble Particles & Bioluminescent "Blue Tears" Plankton
  const bubbleGeo = new THREE.BufferGeometry();
  const bubbleCount = 720;
  const bubblePos = new Float32Array(bubbleCount * 3);
  for (let i = 0; i < bubbleCount; i++) {
    bubblePos[i * 3] = (Math.random() - 0.5) * 124;
    bubblePos[i * 3 + 1] = Math.random() * 18;
    bubblePos[i * 3 + 2] = (Math.random() - 0.5) * 124;
  }
  bubbleGeo.setAttribute('position', new THREE.BufferAttribute(bubblePos, 3));
  const bubbles = new THREE.Points(
    bubbleGeo,
    new THREE.PointsMaterial({ color: 0xbae6fd, size: 0.14, transparent: true, opacity: 0.65 })
  );
  scene.add(bubbles);

  const tearsGeo = new THREE.BufferGeometry();
  const tearsCount = 960;
  const tearsPos = new Float32Array(tearsCount * 3);
  for (let i = 0; i < tearsCount; i++) {
    tearsPos[i * 3] = (Math.random() - 0.5) * 120;
    tearsPos[i * 3 + 1] = 0.6 + Math.random() * 15;
    tearsPos[i * 3 + 2] = (Math.random() - 0.5) * 120;
  }
  tearsGeo.setAttribute('position', new THREE.BufferAttribute(tearsPos, 3));
  const tearsMat = new THREE.PointsMaterial({
    color: 0x2dd4bf,
    size: 0.16,
    transparent: true,
    opacity: 0.25,
  });
  const blueTears = new THREE.Points(tearsGeo, tearsMat);
  scene.add(blueTears);

  // =========================================================
  // TARGET 1: Starlight Sea Turtle (West Kelp Forest)
  // =========================================================
  const turtleGroup = new THREE.Group();
  turtleGroup.position.set(-29.0, 5.2, -16.0);
  turtleGroup.scale.setScalar(1.25);
  turtleGroup.rotation.y = Math.PI * 0.25;

  const shellMat = new THREE.MeshStandardMaterial({
    color: 0x0f766e,
    emissive: 0x115e59,
    emissiveIntensity: 0.6,
    roughness: 0.3,
  });
  const scuteMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    emissive: 0xd97706,
    emissiveIntensity: 0.6,
    roughness: 0.25,
  });
  const turtleBodyMat = new THREE.MeshStandardMaterial({
    color: 0x5eead4,
    emissive: 0x0d9488,
    emissiveIntensity: 0.38,
  });

  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.95, 20, 14), shellMat);
  shell.scale.set(1.0, 0.5, 1.28);
  turtleGroup.add(shell);

  const shellRim = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.08, 8, 24), turtleBodyMat);
  shellRim.rotation.x = Math.PI / 2;
  shellRim.scale.set(0.96, 1.22, 1);
  turtleGroup.add(shellRim);

  [
    [0, 0.46, 0],
    [0, 0.39, 0.56],
    [0, 0.39, -0.56],
    [-0.46, 0.35, 0.24],
    [0.46, 0.35, 0.24],
    [-0.46, 0.35, -0.26],
    [0.46, 0.35, -0.26],
  ].forEach(([sx, sy, sz]) => {
    const scute = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.22, 0.08, 6), scuteMat);
    scute.position.set(sx, sy, sz);
    turtleGroup.add(scute);
  });

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.25, 0.36, 10), turtleBodyMat);
  neck.rotation.x = Math.PI / 2;
  neck.position.set(0, 0.06, 1.02);
  turtleGroup.add(neck);

  const turtleHead = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), turtleBodyMat);
  turtleHead.scale.set(0.9, 0.85, 1.15);
  turtleHead.position.set(0, 0.12, 1.28);
  turtleGroup.add(turtleHead);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  [-0.17, 0.17].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), eyeMat);
    eye.position.set(ex, 0.2, 1.48);
    turtleGroup.add(eye);
  });

  const flippers = [];
  [
    [-0.95, -0.04, 0.58, 0.35, 0.96, 0.4],
    [0.95, -0.04, 0.58, -0.35, 0.96, 0.4],
    [-0.68, -0.04, -0.85, 0.25, 0.58, 0.3],
    [0.68, -0.04, -0.85, -0.25, 0.58, 0.3],
  ].forEach(([fx, fy, fz, rot, len, wid]) => {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), turtleBodyMat);
    f.scale.set(len, 0.14, wid);
    f.position.set(fx, fy, fz);
    f.rotation.y = rot;
    turtleGroup.add(f);
    flippers.push(f);
  });
  scene.add(turtleGroup);

  // Occluding Giant Kelp Forest & Sculpted Boulders in front of Turtle
  const kelpStalks = [];
  const blockerPositions = [
    [-22.5, 4.4, -10.5, 1.85],
    [-25.5, 5.4, -9.2, 1.65],
    [-20.5, 3.2, -12.0, 1.75],
    [-24.0, 2.5, -13.0, 1.5],
  ];
  blockerPositions.forEach(([bx, by, bz, br], idx) => {
    const reefBlock = new THREE.Mesh(createSculptedRockGeometry(br, 1, idx + 10), rockMat);
    reefBlock.position.set(bx, by, bz);
    scene.add(reefBlock);
    occluders.push(reefBlock);

    const reefCoral = createBranchingCoral(coralColors[idx % coralColors.length], 1.2);
    reefCoral.position.set(bx, by + br * 0.72, bz);
    scene.add(reefCoral);

    const kelp = createLeafyKelp(9.2, idx * 1.4);
    kelp.position.set(bx + 1.0, 0.0, bz + 0.5);
    scene.add(kelp);
    occluders.push(kelp.children[0]);
    kelpStalks.push(kelp);
  });

  // =========================================================
  // TARGET 2: Twin Bioluminescent Jellyfish (East Deep Drop)
  // =========================================================
  function createJellyfish(colorHex, coreHex, x, y, z) {
    const jGroup = new THREE.Group();
    jGroup.position.set(x, y, z);
    jGroup.scale.setScalar(1.25);

    const bell = new THREE.Mesh(
      new THREE.SphereGeometry(0.78, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.62),
      new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.75,
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
      })
    );
    jGroup.add(bell);

    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.3, 14, 14),
      new THREE.MeshBasicMaterial({ color: coreHex })
    );
    core.position.y = 0.16;
    jGroup.add(core);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.7, 0.045, 8, 28),
      new THREE.MeshBasicMaterial({ color: coreHex })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -0.2;
    jGroup.add(rim);

    for (let t = 0; t < 7; t++) {
      const a = (t / 7) * Math.PI * 2;
      const rad = t % 2 === 0 ? 0.28 : 0.54;
      const tCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(a) * rad, -0.15, Math.sin(a) * rad),
        new THREE.Vector3(Math.cos(a) * (rad + 0.12), -0.65, Math.sin(a) * (rad - 0.1)),
        new THREE.Vector3(Math.cos(a) * (rad - 0.08), -1.15, Math.sin(a) * (rad + 0.12)),
        new THREE.Vector3(Math.cos(a) * rad, -1.6, Math.sin(a) * rad),
      ]);
      const tentacle = new THREE.Mesh(
        new THREE.TubeGeometry(tCurve, 12, t % 2 === 0 ? 0.032 : 0.018, 5, false),
        new THREE.MeshBasicMaterial({ color: coreHex })
      );
      jGroup.add(tentacle);
    }

    const jLight = new THREE.PointLight(colorHex, 2.0, 12);
    jGroup.add(jLight);
    scene.add(jGroup);
    return jGroup;
  }

  const jellyPink = createJellyfish(0xf472b6, 0xfbcfe8, 27.0, 9.8, -8.0);
  const jellyCyan = createJellyfish(0x38bdf8, 0xbae6fd, 34.5, 5.4, -17.5);

  // =========================================================
  // TARGET 3: Grand Sunken Clocktower & Golden Seahorse (North Avenue)
  // =========================================================
  // Colonnade avenue guiding north to the clocktower
  for (let c = 1; c <= 3; c++) {
    [-3.6, 3.6].forEach((cx) => {
      const colPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 3.2 - c * 0.3, 10), ruinMat);
      colPillar.position.set(cx, (3.2 - c * 0.3) / 2, -20.0 - c * 4.8);
      scene.add(colPillar);
    });
  }

  const ruinGroup = new THREE.Group();
  ruinGroup.position.set(0, 0, -42.0);
  ruinGroup.scale.setScalar(1.3);

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.45, 4.6), ruinMat);
  plinth.position.y = 0.22;
  ruinGroup.add(plinth);

  [
    [-1.7, -1.7],
    [1.7, -1.7],
    [-1.7, 1.7],
    [1.7, 1.7],
  ].forEach(([px, pz]) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 4.2, 10), ruinMat);
    col.position.set(px, 2.3, pz);
    ruinGroup.add(col);
    occluders.push(col);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.25, 0.74), ruinMat);
    cap.position.set(px, 4.4, pz);
    ruinGroup.add(cap);
  });

  const frontArch = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.22, 8, 18, Math.PI), ruinMat);
  frontArch.position.set(0, 2.9, 1.7);
  ruinGroup.add(frontArch);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.1, 1.75, 4), ruinMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 5.35;
  ruinGroup.add(roof);
  occluders.push(roof);

  const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), brassMat);
  finial.position.y = 6.35;
  ruinGroup.add(finial);

  const clockDial = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.12, 24), brassMat);
  clockDial.rotation.x = Math.PI / 2;
  clockDial.position.set(0, 4.7, 1.82);
  ruinGroup.add(clockDial);

  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.5, 24),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 })
  );
  clockFace.position.set(0, 4.7, 1.89);
  ruinGroup.add(clockFace);

  const handHour = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.28, 0.03), new THREE.MeshBasicMaterial({ color: 0x0f172a }));
  handHour.position.set(0.08, 4.77, 1.91);
  handHour.rotation.z = -0.6;
  const handMin = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.38, 0.03), new THREE.MeshBasicMaterial({ color: 0x0f172a }));
  handMin.position.set(-0.08, 4.81, 1.91);
  handMin.rotation.z = 0.5;
  ruinGroup.add(handHour, handMin);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.9, 0.4), ruinMat);
  backWall.position.set(0, 2.15, -1.7);
  ruinGroup.add(backWall);
  occluders.push(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.9, 3.6), ruinMat);
  leftWall.position.set(-1.7, 2.15, 0);
  ruinGroup.add(leftWall);
  occluders.push(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.9, 3.6), ruinMat);
  rightWall.position.set(1.7, 2.15, 0);
  ruinGroup.add(rightWall);
  occluders.push(rightWall);

  [
    [-5.5, 0.5, -39.5, 0.25, 1.3],
    [5.8, 0.6, -40.2, -0.35, 1.2],
  ].forEach(([cx, cy, cz, rz, rotY]) => {
    const brokenCol = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 3.0, 10), ruinMat);
    brokenCol.position.set(cx, cy, cz);
    brokenCol.rotation.z = rz;
    brokenCol.rotation.y = rotY;
    scene.add(brokenCol);
  });

  scene.add(ruinGroup);

  const seahorseGroup = new THREE.Group();
  seahorseGroup.position.set(0, 2.8, -42.0);
  seahorseGroup.scale.setScalar(1.3);
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0x78350f,
    emissiveIntensity: 0.32,
    metalness: 0.82,
    roughness: 0.22,
  });

  const shSpine = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.05, 0.48, 0),
    new THREE.Vector3(-0.08, 0.22, 0),
    new THREE.Vector3(0.08, -0.05, 0),
    new THREE.Vector3(-0.05, -0.34, 0),
    new THREE.Vector3(0.14, -0.5, 0),
    new THREE.Vector3(0.24, -0.36, 0),
    new THREE.Vector3(0.12, -0.28, 0),
  ]);
  const shBody = new THREE.Mesh(new THREE.TubeGeometry(shSpine, 24, 0.12, 10, false), goldMat);
  seahorseGroup.add(shBody);

  const shBelly = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 12), goldMat);
  shBelly.scale.set(1.1, 1.35, 0.85);
  shBelly.position.set(0.08, 0.0, 0);
  seahorseGroup.add(shBelly);

  const shFin = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 4), goldMat);
  shFin.rotation.z = Math.PI / 2;
  shFin.position.set(-0.22, 0.05, 0);
  seahorseGroup.add(shFin);

  const shHead = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 12), goldMat);
  shHead.position.set(0.06, 0.48, 0);
  seahorseGroup.add(shHead);

  const shCrown = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.18, 5), goldMat);
  shCrown.position.set(0.04, 0.7, 0);
  seahorseGroup.add(shCrown);

  const shSnout = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 0.3, 8), goldMat);
  shSnout.rotation.z = Math.PI / 2;
  shSnout.position.set(0.26, 0.46, 0);
  seahorseGroup.add(shSnout);

  scene.add(seahorseGroup);

  // =========================================================
  // TARGET 5: Shy Blue-Ringed Garden Eels Colony (South-East Sandy Trench)
  // =========================================================
  const eelZonePos = new THREE.Vector3(24.0, 1.6, 26.0);
  const eelGroup = new THREE.Group();
  eelGroup.position.set(24.0, 0.3, 26.0);

  const eelBurrowsMat = new THREE.MeshStandardMaterial({ color: 0x0f3b4c, roughness: 0.9 });
  const eelMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.65,
    roughness: 0.35,
  });
  const eelRingMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });

  const eelStalks = [];
  [
    [0, 0, 1.75],
    [-1.1, 0.6, 1.45],
    [1.1, 0.5, 1.55],
    [-0.6, -1.0, 1.38],
    [0.9, -0.9, 1.48],
    [-1.7, -0.3, 1.3],
    [1.8, -0.2, 1.35],
    [0.1, 1.3, 1.42],
  ].forEach(([ex, ez, h], idx) => {
    const mound = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.28, 10), eelBurrowsMat);
    mound.position.set(ex, 0.12, ez);
    eelGroup.add(mound);

    const stalkPivot = new THREE.Group();
    stalkPivot.position.set(ex, 0.0, ez);

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.45, 0),
      new THREE.Vector3(0.06, h * 0.45, 0),
      new THREE.Vector3(-0.05, h * 0.8, 0.05),
      new THREE.Vector3(0.1, h, 0.08),
    ]);
    const body = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.095, 8, false), eelMat);
    stalkPivot.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), eelMat);
    head.position.set(0.1, h, 0.08);
    stalkPivot.add(head);

    [0.4, 0.7, 0.92].forEach((frac) => {
      const p = curve.getPoint(frac);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.022, 6, 12), eelRingMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.copy(p);
      stalkPivot.add(ring);
    });

    eelGroup.add(stalkPivot);
    eelStalks.push({ pivot: stalkPivot, baseY: 0, height: h, phase: idx * 1.1 });
  });

  const eelLight = new THREE.PointLight(0x38bdf8, 1.6, 11);
  eelLight.position.set(0, 2.2, 0);
  eelGroup.add(eelLight);
  scene.add(eelGroup);

  // =========================================================
  // Sonar Pulse Ring Effect & Ping Markers
  // =========================================================
  const sonarRing = new THREE.Mesh(
    new THREE.RingGeometry(0.8, 1.35, 56),
    new THREE.MeshBasicMaterial({
      color: 0x5eead4,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  sonarRing.rotation.x = Math.PI / 2;
  sonarRing.visible = false;
  scene.add(sonarRing);

  const pingMarkers = [];
  function addPingMarker(targetVecOrObj, colorHex) {
    const marker = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.85, 0),
      new THREE.MeshBasicMaterial({ color: colorHex, wireframe: true, transparent: true, opacity: 0 })
    );
    scene.add(marker);
    pingMarkers.push({ marker, target: targetVecOrObj });
  }
  addPingMarker(turtleGroup.position, 0x2dd4bf);
  addPingMarker(jellyPink.position, 0xf472b6);
  addPingMarker(seahorseGroup.position, 0xfbbf24);
  addPingMarker(mantaGroup.position, 0x5eead4);
  addPingMarker(eelZonePos, 0x38bdf8);

  return {
    hemi,
    sunDir,
    rimLight,
    rayMat,
    occluders,
    glowingCorals,
    sunRays,
    kelpStalks,
    updrafts,
    currentGates,
    clams,
    beacons,
    fishList,
    mantaGroup,
    mantaWingL,
    mantaWingR,
    dolphinGroup,
    bubbles,
    blueTears,
    tearsMat,
    turtleGroup,
    flippers,
    jellyPink,
    jellyCyan,
    seahorseGroup,
    eelGroup,
    eelZonePos,
    eelStalks,
    sonarRing,
    pingMarkers,
  };
}
