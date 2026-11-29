/**
 * =========================================================================
 * MODULE: LIVING WORLD & DYNAMIC ATMOSPHERE (js/living_world.js — V1.1)
 * ยกระดับรายละเอียดแมพแรกให้มีชีวิต:
 * 1. Dynamic Zone Fog (หมอกเปลี่ยนสีตามโซน ตลาด/ป่า/วิหาร และกลางวัน/คืน)
 * 2. Drifting Cloud Shadows (เงาเมฆลอยผ่านพื้นตอนกลางวัน)
 * 3. Wandering Market Cats (แมวพิกเซลเดินเล่น + เช็กกรอบชนสิ่งของ + หลบกำแพงอัตโนมัติ)
 * 4. Reactive Birds (ฝูงนกจิกพื้น บินหนีเมื่อผู้เล่นวิ่งเข้าใกล้)
 * 5. Ambient Particles (ละอองแดดทอง / ใบไม้ร่วง / หิ่งห้อยกลางคืน)
 * 6. Interactive Grass Tufts (พุ่มหญ้าเอนแหวกเวลาเดินลุยผ่าน)
 * =========================================================================
 */
window.LivingWorld = (() => {
  let sceneRef = null;
  let rootGroup = null;
  let cloudMeshes = [];
  let cats = [];
  let birds = [];
  let grassTufts = [];
  let particles = [];
  let heartTex = null;

  const currentFogColor = new THREE.Color(0x2a1d12);
  const targetFogColor = new THREE.Color(0x2a1d12);

  function makePixelTex(w, h, drawFn) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    drawFn(g, w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createCloudShadowTex() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 10, 64, 64, 60);
    gr.addColorStop(0, 'rgba(12, 8, 18, 0.24)');
    gr.addColorStop(0.55, 'rgba(12, 8, 18, 0.12)');
    gr.addColorStop(1, 'rgba(12, 8, 18, 0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createCatTexture(bodyHex, bellyHex, stripeHex) {
    return makePixelTex(16, 16, (g) => {
      g.clearRect(0, 0, 16, 16);
      // หางตั้งโค้ง
      g.fillStyle = bodyHex;
      g.fillRect(2, 6, 2, 5);
      g.fillRect(1, 5, 2, 2);
      // ลำตัว
      g.fillRect(4, 9, 8, 4);
      g.fillStyle = stripeHex;
      g.fillRect(6, 9, 1, 2);
      g.fillRect(8, 9, 1, 2);
      // ท้อง + ขา
      g.fillStyle = bellyHex;
      g.fillRect(5, 12, 6, 1);
      g.fillRect(4, 13, 2, 2);
      g.fillRect(10, 13, 2, 2);
      // หัว + หู
      g.fillStyle = bodyHex;
      g.fillRect(10, 6, 5, 5);
      g.fillRect(10, 4, 2, 2);
      g.fillRect(13, 4, 2, 2);
      // ตา + จมูก
      g.fillStyle = '#181014';
      g.fillRect(13, 8, 1, 1);
      g.fillStyle = '#fca5a5';
      g.fillRect(14, 9, 1, 1);
    });
  }

  function createBirdTexture(wingHex, bodyHex, flying) {
    return makePixelTex(12, 12, (g) => {
      g.clearRect(0, 0, 12, 12);
      g.fillStyle = bodyHex;
      g.fillRect(4, 6, 5, 3);
      g.fillRect(7, 4, 3, 3);
      g.fillStyle = '#f59e0b';
      g.fillRect(10, 5, 2, 1);
      g.fillStyle = '#140c0a';
      g.fillRect(8, 5, 1, 1);
      g.fillStyle = wingHex;
      if (flying) {
        g.fillRect(3, 2, 4, 3);
        g.fillRect(2, 1, 2, 2);
      } else {
        g.fillRect(4, 6, 3, 2);
        g.fillStyle = '#b45309';
        g.fillRect(5, 9, 1, 2);
        g.fillRect(7, 9, 1, 2);
      }
    });
  }

  function createGrassTuftTex(tintHex) {
    return makePixelTex(16, 16, (g) => {
      g.clearRect(0, 0, 16, 16);
      const blades = [[3, 15, 7], [6, 15, 11], [9, 15, 10], [12, 15, 8]];
      blades.forEach(([bx, by, h], idx) => {
        for (let k = 0; k < h; k++) {
          const lean = idx < 2 ? -Math.floor(k * 0.25) : Math.floor(k * 0.25);
          g.fillStyle = k > h - 3 ? tintHex : (k > 3 ? '#3f6212' : '#1e3a12');
          g.fillRect(bx + lean, by - k, 2, 1);
        }
      });
    });
  }

  function init(scene) {
    sceneRef = scene;
    cloudMeshes = [];
    cats = [];
    birds = [];
    grassTufts = [];
    particles = [];

    if (!scene) return;

    rootGroup = new THREE.Group();
    rootGroup.name = 'living_world_group';
    scene.add(rootGroup);

    if (!scene.fog) {
      scene.fog = new THREE.FogExp2(0x2a1d12, 0.011);
    }

    heartTex = makePixelTex(12, 12, (g) => {
      g.clearRect(0, 0, 12, 12);
      g.fillStyle = '#fb7185';
      g.fillRect(2, 3, 3, 3); g.fillRect(7, 3, 3, 3);
      g.fillRect(2, 5, 8, 3); g.fillRect(4, 8, 4, 2); g.fillRect(5, 10, 2, 1);
      g.fillStyle = '#fff1f2';
      g.fillRect(3, 4, 1, 1);
    });

    // 1. เงาเมฆลอยผ่านพื้น
    const cloudTex = createCloudShadowTex();
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: cloudTex,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      });
      const size = 14 + (i % 3) * 6;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size * 0.72), mat);
      m.rotation.x = -Math.PI * 0.5;
      m.position.set(-36 + i * 15, 3.35, -18 + (i % 4) * 20);
      rootGroup.add(m);
      cloudMeshes.push({ mesh: m, speed: 1.1 + (i % 3) * 0.35, baseOpacity: 0.55 });
    }

    // 2. น้องแมวเดินเล่นในตลาดและย่านโรงเตี๊ยม (มีกรอบชน r: 0.32 ไม่เดินทะลุของ)
    const catConfigs = [
      { x: -3.2, z: 3.5,   y: 1.6, body: '#f59e0b', belly: '#fef3c7', stripe: '#b45309', minX: -8.5, maxX: 8.5,  minZ: -4.5, maxZ: 7.5 },
      { x: -18.5, z: 1.5,  y: 2.8, body: '#27272a', belly: '#f8fafc', stripe: '#18181b', minX: -21.5, maxX: -17.0, minZ: -5.5, maxZ: 5.5 },
      { x: 3.8,  z: 18.5,  y: 0.0, body: '#e2e8f0', belly: '#ffffff', stripe: '#94a3b8', minX: -7.5, maxX: 8.5,  minZ: 15.0, maxZ: 23.5 },
    ];
    catConfigs.forEach((cfg, idx) => {
      const tex = createCatTexture(cfg.body, cfg.belly, cfg.stripe);
      const mat = new THREE.MeshStandardMaterial({
        map: tex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.88), mat);
      mesh.rotation.x = -0.14;
      mesh.position.set(cfg.x, cfg.y + 0.42, cfg.z);
      mesh.castShadow = true;
      rootGroup.add(mesh);

      const heart = new THREE.Sprite(new THREE.SpriteMaterial({
        map: heartTex, transparent: true, opacity: 0, depthWrite: false,
      }));
      heart.scale.set(0.42, 0.42, 1);
      heart.position.set(cfg.x, cfg.y + 1.1, cfg.z);
      rootGroup.add(heart);

      cats.push({
        mesh, heart, cfg,
        x: cfg.x, y: cfg.y, z: cfg.z,
        r: 0.32,
        tx: cfg.x, tz: cfg.z,
        waitTimer: 1.5 + idx * 1.2,
        stuckTimer: 0,
        heartTimer: 0,
        phase: idx * 2.1,
      });
    });

    // 3. ฝูงนกเกาะพื้น-บินหนีเวลาวิ่งเข้าใกล้
    const birdRestTex = createBirdTexture('#7dd3fc', '#f8fafc', false);
    const birdFlyTex = createBirdTexture('#38bdf8', '#f8fafc', true);
    const birdSpots = [
      { x: -6.5, y: 1.6, z: -2.0 },
      { x: -5.4, y: 1.6, z: -1.4 },
      { x:  6.8, y: 1.6, z:  6.2 },
      { x:  7.8, y: 1.6, z:  5.5 },
      { x: -2.5, y: 0.0, z: 33.5 },
      { x:  3.2, y: 0.0, z: 36.2 },
      { x: -4.2, y: 0.0, z: 45.5 },
    ];
    birdSpots.forEach((sp, i) => {
      const mat = new THREE.MeshStandardMaterial({
        map: birdRestTex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.56), mat);
      mesh.position.set(sp.x, sp.y + 0.28, sp.z);
      mesh.castShadow = true;
      rootGroup.add(mesh);
      birds.push({
        mesh, mat, restTex: birdRestTex, flyTex: birdFlyTex,
        homeX: sp.x, homeY: sp.y, homeZ: sp.z,
        x: sp.x, y: sp.y, z: sp.z,
        vx: 0, vy: 0, vz: 0,
        state: 'idle',
        timer: 0,
        phase: i * 1.3,
      });
    });

    // 4. พุ่มหญ้าพิกเซลแหวกตามตัวละคร
    const grassTexA = createGrassTuftTex('#84cc16');
    const grassTexB = createGrassTuftTex('#a3e635');
    const grassCoords = [
      [-8.5, 0, 24.5], [-6.2, 0, 26.2], [6.4, 0, 25.4], [8.8, 0, 23.8],
      [-5.2, 0, 30.2], [5.0, 0, 31.4], [-3.8, 0, 35.0], [4.5, 0, 38.2],
      [-6.5, 0, 41.0], [6.2, 0, 42.8], [-4.2, 0, 46.8], [4.8, 0, 47.4],
      [-7.2, 0, 58.2], [6.8, 0, 59.0], [-3.5, 0, 62.0], [3.8, 0, 63.2],
    ];
    grassCoords.forEach(([gx, gy, gz], i) => {
      const grp = new THREE.Group();
      grp.position.set(gx, gy, gz);
      const mat = new THREE.MeshStandardMaterial({
        map: i % 2 === 0 ? grassTexA : grassTexB,
        alphaTest: 0.45,
        side: THREE.DoubleSide,
        roughness: 0.9,
      });
      const geo = new THREE.PlaneGeometry(0.92, 0.78);
      geo.translate(0, 0.36, 0);
      const p1 = new THREE.Mesh(geo, mat);
      const p2 = new THREE.Mesh(geo, mat);
      p2.rotation.y = Math.PI * 0.5;
      grp.add(p1, p2);
      rootGroup.add(grp);
      grassTufts.push({ grp, x: gx, z: gz, bendX: 0, bendZ: 0, phase: i * 0.9 });
    });

    // 5. ละอองบรรยากาศ
    const pGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    for (let i = 0; i < 42; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      });
      const m = new THREE.Mesh(pGeo, mat);
      m.position.set((Math.random() - 0.5) * 26, 0.8 + Math.random() * 4.2, (Math.random() - 0.5) * 26);
      rootGroup.add(m);
      particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 0.45,
        vy: -0.18 + Math.random() * 0.36,
        vz: (Math.random() - 0.5) * 0.45,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  function update(dt, elapsed, hero, timeId = 'day') {
    if (!sceneRef || !rootGroup || !hero) return;
    const z = hero.z || 0;
    const inForest = z > 27.2;
    const inSanctum = z < -12.0;
    const isNight = timeId === 'night';

    // 1. Dynamic Zone Fog
    if (sceneRef.fog) {
      if (isNight) {
        targetFogColor.setHex(inForest ? 0x071816 : inSanctum ? 0x130b24 : 0x0d1224);
      } else {
        targetFogColor.setHex(inForest ? 0x182b18 : inSanctum ? 0x22182b : 0x2f2114);
      }
      currentFogColor.lerp(targetFogColor, 1 - Math.exp(-2.2 * dt));
      sceneRef.fog.color.copy(currentFogColor);
      const targetDensity = inForest ? (isNight ? 0.015 : 0.012) : (isNight ? 0.013 : 0.0085);
      sceneRef.fog.density += (targetDensity - sceneRef.fog.density) * (1 - Math.exp(-2.5 * dt));
    }

    // 2. Drifting Cloud Shadows
    const cloudAlpha = isNight ? 0.0 : 0.55;
    for (let i = 0; i < cloudMeshes.length; i++) {
      const c = cloudMeshes[i];
      c.mesh.position.x += c.speed * dt;
      if (c.mesh.position.x > 46) c.mesh.position.x = -46;
      c.mesh.material.opacity += (cloudAlpha - c.mesh.material.opacity) * (1 - Math.exp(-2.0 * dt));
    }

    // 3. น้องแมวเดินเล่น + เช็กกรอบชนสิ่งของ + หลบกำแพง/ผู้เล่น
    for (let i = 0; i < cats.length; i++) {
      const c = cats[i];
      const distHero = Math.hypot(hero.x - c.x, hero.z - c.z);
      if (distHero < 2.2 && c.heartTimer <= 0) {
        c.heartTimer = 1.6;
      }
      if (c.heartTimer > 0) {
        c.heartTimer -= dt;
        const u = 1 - Math.max(0, c.heartTimer) / 1.6;
        c.heart.material.opacity = Math.sin(u * Math.PI) * 0.95;
        c.heart.position.set(c.x, c.y + 1.0 + u * 0.55, c.z);
      } else {
        c.heart.material.opacity = 0;
      }

      const dx = c.tx - c.x;
      const dz = c.tz - c.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.15) {
        const spd = 1.15;
        const prevX = c.x;
        const prevZ = c.z;

        c.x += (dx / d) * spd * dt;
        c.z += (dz / d) * spd * dt;

        // เช็กกรอบชนแมพ + โต๊ะโรงเตี๊ยม
        if (window.BazaarHD2DMap && BazaarHD2DMap.resolveCollision) {
          BazaarHD2DMap.resolveCollision(c);
        }
        if (window.SitSystem && SitSystem.resolveExtraCollision) {
          SitSystem.resolveExtraCollision(c);
        }

        // เว้นระยะไม่เดินทะลุตัวผู้เล่น
        const hdx = c.x - hero.x;
        const hdz = c.z - hero.z;
        const hDist = Math.hypot(hdx, hdz);
        if (hDist > 0.001 && hDist < 0.72 && Math.abs((hero.y || 0) - c.y) < 0.9) {
          const push = 0.72 - hDist;
          c.x += (hdx / hDist) * push;
          c.z += (hdz / hDist) * push;
        }

        // คุมให้อยู่ในขอบเขตโซนของแมวแต่ละตัว
        c.x = Math.max(c.cfg.minX, Math.min(c.cfg.maxX, c.x));
        c.z = Math.max(c.cfg.minZ, Math.min(c.cfg.maxZ, c.z));

        // ตรวจจับถ้าเดินติดสิ่งของ -> หยุดแล้วสุ่มเป้าหมายใหม่
        const moved = Math.hypot(c.x - prevX, c.z - prevZ);
        if (moved < spd * dt * 0.35) {
          c.stuckTimer += dt;
          if (c.stuckTimer > 0.4) {
            c.tx = c.x;
            c.tz = c.z;
            c.waitTimer = 0.8 + Math.random() * 1.4;
            c.stuckTimer = 0;
          }
        } else {
          c.stuckTimer = 0;
        }

        c.mesh.scale.x = dx < 0 ? -1 : 1;
        c.mesh.position.set(c.x, c.y + 0.42 + Math.abs(Math.sin(elapsed * 8 + c.phase)) * 0.08, c.z);
      } else {
        c.waitTimer -= dt;
        c.mesh.position.set(c.x, c.y + 0.40 + Math.sin(elapsed * 2.5 + c.phase) * 0.02, c.z);
        if (c.waitTimer <= 0) {
          c.tx = c.cfg.minX + Math.random() * (c.cfg.maxX - c.cfg.minX);
          c.tz = c.cfg.minZ + Math.random() * (c.cfg.maxZ - c.cfg.minZ);
          c.waitTimer = 2.5 + Math.random() * 3.5;
          c.stuckTimer = 0;
        }
      }
    }

    // 4. ฝูงนกจิกพื้นและบินหนีเมื่อผู้เล่นเข้าใกล้
    for (let i = 0; i < birds.length; i++) {
      const b = birds[i];
      const distHero = Math.hypot(hero.x - b.x, hero.z - b.z);

      if (b.state === 'idle') {
        const peck = Math.sin(elapsed * 6.5 + b.phase) > 0.65 ? -0.05 : 0;
        b.mesh.position.set(b.x, b.y + 0.28 + peck, b.z);
        b.mesh.rotation.z = peck * 2.2;
        if (distHero < 3.8 && Math.abs((hero.y || 0) - b.y) < 1.8) {
          b.state = 'flying';
          b.timer = 2.8 + Math.random() * 1.4;
          const ang = Math.atan2(b.x - hero.x, b.z - hero.z) + (Math.random() - 0.5) * 0.8;
          b.vx = Math.sin(ang) * 5.2;
          b.vz = Math.cos(ang) * 5.2;
          b.vy = 3.6 + Math.random() * 1.2;
          b.mat.map = b.flyTex;
          b.mat.needsUpdate = true;
          b.mesh.scale.x = b.vx < 0 ? -1 : 1;
        }
      } else if (b.state === 'flying') {
        b.timer -= dt;
        b.x += b.vx * dt;
        b.z += b.vz * dt;
        b.y += b.vy * dt;
        b.vy = Math.max(0.4, b.vy - 1.2 * dt);
        b.mesh.position.set(b.x, b.y + 0.28 + Math.sin(elapsed * 22 + b.phase) * 0.14, b.z);
        b.mesh.rotation.z = Math.sin(elapsed * 22 + b.phase) * 0.18;
        if (b.timer <= 0 && distHero > 7.5) {
          b.state = 'returning';
        }
      } else if (b.state === 'returning') {
        const dx = b.homeX - b.x;
        const dy = b.homeY - b.y;
        const dz = b.homeZ - b.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist < 0.25) {
          b.x = b.homeX; b.y = b.homeY; b.z = b.homeZ;
          b.state = 'idle';
          b.mat.map = b.restTex;
          b.mat.needsUpdate = true;
        } else {
          const spd = 4.6;
          b.x += (dx / dist) * spd * dt;
          b.y += (dy / dist) * spd * dt;
          b.z += (dz / dist) * spd * dt;
          b.mesh.scale.x = dx < 0 ? -1 : 1;
          b.mesh.position.set(b.x, b.y + 0.28 + Math.sin(elapsed * 18 + b.phase) * 0.08, b.z);
        }
      }
    }

    // 5. พุ่มหญ้าเอนแหวกตามตัวละครเวลาเดินลุยผ่าน
    for (let i = 0; i < grassTufts.length; i++) {
      const g = grassTufts[i];
      const dx = g.x - hero.x;
      const dz = g.z - hero.z;
      const d = Math.hypot(dx, dz);
      let targetBX = Math.sin(elapsed * 2.2 + g.phase) * 0.07;
      let targetBZ = Math.cos(elapsed * 1.8 + g.phase) * 0.05;
      if (d < 1.25 && d > 0.01) {
        const push = (1 - d / 1.25) * 0.65;
        targetBX += (dz / d) * push;
        targetBZ -= (dx / d) * push;
      }
      g.bendX += (targetBX - g.bendX) * (1 - Math.exp(-10 * dt));
      g.bendZ += (targetBZ - g.bendZ) * (1 - Math.exp(-10 * dt));
      g.grp.rotation.x = g.bendX;
      g.grp.rotation.z = g.bendZ;
    }

    // 6. ละอองแดดทอง / ใบไม้ร่วง / หิ่งห้อยรอบตัวผู้เล่น
    const pColor = isNight ? (inForest ? 0x6ee7b7 : 0x93c5fd) : (inForest ? 0xa3e635 : 0xfde68a);
    for (let i = 0; i < particles.length; i++) {
      const pt = particles[i];
      const m = pt.mesh;
      m.position.x += (pt.vx + Math.sin(elapsed * 1.4 + pt.phase) * 0.25) * dt;
      m.position.y += (isNight ? Math.sin(elapsed * 2.0 + pt.phase) * 0.22 : pt.vy) * dt;
      m.position.z += pt.vz * dt;
      m.material.color.setHex(pColor);
      m.material.opacity = isNight
        ? 0.35 + Math.abs(Math.sin(elapsed * 3.2 + pt.phase)) * 0.65
        : 0.28 + Math.abs(Math.sin(elapsed * 1.8 + pt.phase)) * 0.35;

      if (Math.abs(m.position.x - hero.x) > 16 || Math.abs(m.position.z - hero.z) > 16 || m.position.y < hero.y + 0.1 || m.position.y > hero.y + 6.0) {
        m.position.set(
          hero.x + (Math.random() - 0.5) * 26,
          hero.y + 0.6 + Math.random() * 4.5,
          hero.z + (Math.random() - 0.5) * 26
        );
      }
    }
  }

  return { init, update };
})();