/**
 * =========================================================================
 * MODULE: ANCIENT GIANTWOOD FOREST BIOME (V2 — HIGH-DETAIL HD-2D ATMOSPHERE)
 * อัปเกรดเส้นทางดินขอบธรรมชาติ + แผ่นหินก้าว 3D + พุ่มหญ้า/เฟิร์น/ดอกไม้พลิ้วตามลม
 * + ก้อนหินมอส/กำแพงหินเตี้ย/รั้วไม้/เสาโทเท็ม + ผีเสื้อ/หิ่งห้อย/แสงแดดลอดใบไม้
 * =========================================================================
 */
window.BiomeForest = (() => {
  const EXTENDED_MAX_Z = 84.5;
  const SHRINE_POS = { x: 0.0, y: 0.0, z: 71.8 };
  const OUTPOST_FIRE_POS = { x: 18.2, y: 0.0, z: 42.5 };
  const SIGNPOST_POS = { x: 4.9, y: 0.0, z: 30.8 };

  const BIOME_TINTS = {
    day:   { bg: 0x0f1c12, hemiSky: 0xbef264, hemiGround: 0x162916, sunCol: 0xfef08a, beamColor: 0xbef264 },
    dusk:  { bg: 0x16121c, hemiSky: 0xfdba74, hemiGround: 0x18211b, sunCol: 0xfb923c, beamColor: 0xfde047 },
    night: { bg: 0x050d16, hemiSky: 0x38bdf8, hemiGround: 0x06151e, sunCol: 0x67e8f9, beamColor: 0x2dd4bf },
  };

  let forestColliders = [];
  let forestChests = [];
  let forestNpcs = [];
  let forestLights = [];
  let forestHalos = [];
  let forestBeams = [];
  let sunPools = [];
  let swayFoliage = [];
  let butterflies = [];
  let creekWaterMesh = null;
  let shrineCrystal = null;
  let leafPoints = null;
  let leafVel = [];
  let sporePoints = null;
  let sporeVel = [];

  function getBiomeBlend(z) {
    if (z <= 26.0) return 0.0;
    if (z >= 38.0) return 1.0;
    const t = (z - 26.0) / 12.0;
    return t * t * (3 - 2 * t);
  }

  function getBiomeTint(timeId) {
    return BIOME_TINTS[timeId] || BIOME_TINTS.day;
  }

  function getElevation(x, z) {
    if (z >= 48.8 && z <= 57.2 && Math.abs(x) <= 2.85) {
      if (z < 50.0) return 0.42 * ((z - 48.8) / 1.2);
      if (z > 56.0) return 0.42 * ((57.2 - z) / 1.2);
      return 0.42;
    }
    if (z > 26.0) return 0.0;
    return null;
  }

  function getZoneName(x, z) {
    if (z < 26.2) return null;
    if (z < 31.5) return 'SOUTH CITY GATE';
    if (z >= 66.5) return 'ANCIENT GREAT TREE SANCTUARY';
    if (z >= 48.5 && z <= 57.5) return 'EMERALD CREEK CROSSING';
    if (x <= -11.5) return 'MOSSY RUINS GROVE (WEST)';
    if (x >= 11.5) return 'RANGER WATCH OUTPOST (EAST)';
    return 'GIANTWOOD FOREST TRAIL';
  }

  // -----------------------------------------------------------------------
  // 1. สร้าง Pixel Art Textures ละเอียดสำหรับไบโอมป่า
  // -----------------------------------------------------------------------
  function createForestTextures(makePixelTex) {
    // พื้นหญ้ามอสป่าระเอียดมีใบโคลเวอร์และก้อนกรวดเล็กๆ
    const forestGrass = makePixelTex(64, 64, (g) => {
      g.fillStyle = '#203618';
      g.fillRect(0, 0, 64, 64);
      for (let i = 0; i < 240; i++) {
        const x = (i * 19 + (i % 7) * 3) % 62;
        const y = (i * 29 + (i % 5) * 2) % 62;
        g.fillStyle = i % 7 === 0 ? '#426626' : i % 4 === 0 ? '#2f4d20' : i % 3 === 0 ? '#182b12' : '#28421d';
        g.fillRect(x, y, 2, 2);
      }
      // จุดใบไม้ร่วงและดอกหญ้าจิ๋ว
      [[8, 12, '#a16207'], [46, 36, '#65a30d'], [24, 52, '#ca8a04'], [54, 10, '#4d7c0f']].forEach(([x, y, c]) => {
        g.fillStyle = c;
        g.fillRect(x, y, 2, 1);
      });
    }, 16, 14);

    // ทางเดินดินขอบฟุ้งหยักธรรมชาติ (ไม่เป็นขอบสี่เหลี่ยมแข็ง!)
    const organicPathTex = makePixelTex(64, 64, (g) => {
      g.clearRect(0, 0, 64, 64);
      for (let y = 0; y < 64; y++) {
        const edgeJitterL = 8 + Math.sin(y * 0.25) * 3.5 + Math.cos(y * 0.6) * 2;
        const edgeJitterR = 56 - Math.sin(y * 0.28 + 1.2) * 3.5 - Math.cos(y * 0.55) * 2;
        for (let x = 0; x < 64; x++) {
          const distL = x - edgeJitterL;
          const distR = edgeJitterR - x;
          const minDist = Math.min(distL, distR);
          if (minDist < 0) continue;

          const noise = ((x * 37 + y * 17) % 19) / 19;
          if (minDist < 4 && noise < (4 - minDist) * 0.24) continue;

          if (minDist < 5) {
            g.fillStyle = noise > 0.5 ? '#3d341f' : '#4a3a22';
          } else {
            const centerGlow = Math.abs(x - 32) < 12 ? 1 : 0;
            g.fillStyle = noise > 0.72
              ? (centerGlow ? '#7d5e3a' : '#6b4f30')
              : noise > 0.35
                ? '#5c4328'
                : '#4b3620';
          }
          g.fillRect(x, y, 1, 1);
        }
      }
      // กรวดหินเล็กๆ ตามขอบทางเดิน
      for (let i = 0; i < 40; i++) {
        const px = 11 + ((i * 17) % 42);
        const py = (i * 23) % 62;
        g.fillStyle = i % 2 === 0 ? '#78716c' : '#9c8668';
        g.fillRect(px, py, 2, 1);
      }
    }, 1, 4);

    // ลายใบไม้พิกเซลสำหรับเรือนยอดต้นไม้ยักษ์ (แทนสีเรียบแบน)
    const foliageTex = (cDark, cMid, cHi) => makePixelTex(32, 32, (g) => {
      g.fillStyle = cDark;
      g.fillRect(0, 0, 32, 32);
      for (let i = 0; i < 64; i++) {
        const x = (i * 11) % 28;
        const y = (i * 13) % 28;
        g.fillStyle = i % 4 === 0 ? cHi : cMid;
        g.fillRect(x, y, 4, 3);
        g.fillRect(x + 1, y - 1, 2, 1);
      }
    }, 2, 2);

    const barkTex = makePixelTex(32, 32, (g) => {
      g.fillStyle = '#362113';
      g.fillRect(0, 0, 32, 32);
      for (let x = 0; x < 32; x += 4) {
        g.fillStyle = x % 8 === 0 ? '#4d311d' : '#26170c';
        g.fillRect(x, 0, 2, 32);
      }
      g.fillStyle = '#3f6212';
      g.fillRect(3, 21, 7, 9);
      g.fillRect(17, 17, 6, 11);
      g.fillStyle = '#65a30d';
      g.fillRect(4, 22, 4, 3);
    }, 2, 3);

    const mossyStone = makePixelTex(32, 32, (g) => {
      g.fillStyle = '#2d3330';
      g.fillRect(0, 0, 32, 32);
      [[1, 1, 14, 14, '#525a55'], [17, 1, 14, 14, '#444b47'], [1, 17, 18, 14, '#4b524d'], [21, 17, 10, 14, '#5c6660']]
        .forEach(([x, y, w, h, c]) => {
          g.fillStyle = c; g.fillRect(x, y, w, h);
          g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x, y, w, 2);
        });
      g.fillStyle = '#4d7c0f'; g.fillRect(2, 1, 11, 4); g.fillRect(18, 17, 9, 4);
      g.fillStyle = '#84cc16'; g.fillRect(3, 1, 5, 2);
    }, 2, 2);

    // พุ่มหญ้าพิกเซลแบบโปร่งใส (วางไขว้ 2 แผ่นให้ดูหนาทุกมุมกล้อง)
    const grassTuftTex = makePixelTex(16, 16, (g) => {
      g.clearRect(0, 0, 16, 16);
      const blades = [
        [3, 15, 2, 8, '#264219'], [5, 15, 2, 11, '#3f6212'], [7, 15, 2, 13, '#65a30d'],
        [9, 15, 2, 10, '#4d7c0f'], [11, 15, 2, 7, '#2d4a1e'],
      ];
      blades.forEach(([x, y, w, h, c]) => {
        g.fillStyle = c;
        g.fillRect(x, y - h, w, h);
      });
      g.fillStyle = '#a3e635';
      g.fillRect(7, 2, 2, 2); g.fillRect(5, 4, 1, 2);
    });

    // กอเฟิร์นป่าสีเขียวมรกต
    const fernTex = makePixelTex(20, 16, (g) => {
      g.clearRect(0, 0, 20, 16);
      g.fillStyle = '#1e3a1a';
      g.fillRect(8, 10, 4, 6);
      [[-6, 9, '#2e5924'], [-4, 6, '#4d7c0f'], [0, 4, '#65a30d'], [4, 6, '#4d7c0f'], [6, 9, '#2e5924']]
        .forEach(([ox, y, c]) => {
          g.fillStyle = c;
          g.fillRect(9 + ox - 2, y, 5, 3);
          g.fillRect(9 + ox - 1, y - 2, 3, 2);
        });
      g.fillStyle = '#bef264';
      g.fillRect(9, 2, 2, 2);
    });

    // กอดอกไม้ป่าหลากสี (เหลืองทอง / ขาว / ฟ้ามรกต)
    const flowerTex = (petalCol, coreCol) => makePixelTex(16, 16, (g) => {
      g.clearRect(0, 0, 16, 16);
      g.fillStyle = '#2e521d';
      g.fillRect(4, 10, 2, 6); g.fillRect(7, 8, 2, 8); g.fillRect(10, 11, 2, 5);
      g.fillStyle = '#4d7c0f';
      g.fillRect(2, 12, 12, 3);
      [[4, 8], [7, 5], [11, 9]].forEach(([fx, fy]) => {
        g.fillStyle = petalCol;
        g.fillRect(fx - 1, fy, 3, 3);
        g.fillRect(fx, fy - 1, 1, 5);
        g.fillStyle = coreCol;
        g.fillRect(fx, fy + 1, 1, 1);
      });
    });

    // เห็ดเรืองแสงป่า
    const mushroomTex = makePixelTex(16, 16, (g) => {
      g.clearRect(0, 0, 16, 16);
      g.fillStyle = '#e7e5e4'; g.fillRect(6, 10, 3, 6); g.fillRect(11, 12, 2, 4);
      g.fillStyle = '#10b981'; g.fillRect(3, 6, 9, 4); g.fillRect(5, 4, 5, 2);
      g.fillStyle = '#34d399'; g.fillRect(9, 10, 6, 2);
      g.fillStyle = '#ecfdf5'; g.fillRect(5, 6, 2, 2); g.fillRect(9, 7, 1, 1); g.fillRect(11, 10, 1, 1);
    });

    // เงาพุ่มไม้ใต้ต้นไม้ (สร้างคอนทราสต์แสง-เงาเหมือนภาพเรฟ 3-4)
    const canopyShadowTex = makePixelTex(32, 32, (g) => {
      const gr = g.createRadialGradient(16, 16, 3, 16, 16, 16);
      gr.addColorStop(0, 'rgba(6, 14, 8, 0.56)');
      gr.addColorStop(0.65, 'rgba(8, 18, 10, 0.28)');
      gr.addColorStop(1, 'rgba(8, 18, 10, 0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 32, 32);
    });

    // วงแสงแดดลอดช่องไม้ลงพื้น (Dappled Sunlight Pool)
    const sunPoolTex = makePixelTex(32, 32, (g) => {
      const gr = g.createRadialGradient(16, 16, 2, 16, 16, 15);
      gr.addColorStop(0, 'rgba(255, 244, 190, 0.34)');
      gr.addColorStop(0.5, 'rgba(253, 224, 130, 0.14)');
      gr.addColorStop(1, 'rgba(253, 224, 130, 0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 32, 32);
    });

    // ผีเสื้อพิกเซลเรืองแสง
    const butterflyTex = makePixelTex(12, 12, (g) => {
      g.clearRect(0, 0, 12, 12);
      g.fillStyle = '#fef08a';
      g.fillRect(1, 3, 4, 4); g.fillRect(7, 3, 4, 4);
      g.fillStyle = '#38bdf8';
      g.fillRect(2, 7, 3, 3); g.fillRect(7, 7, 3, 3);
      g.fillStyle = '#ffffff';
      g.fillRect(5, 4, 2, 5);
    });

    const creekWater = makePixelTex(32, 32, (g) => {
      g.fillStyle = '#0c4347'; g.fillRect(0, 0, 32, 32);
      g.fillStyle = '#14b8a6';
      for (let i = 0; i < 16; i++) g.fillRect((i * 7) % 28, (i * 5) % 28, 5, 2);
      g.fillStyle = '#ccfbf1';
      for (let i = 0; i < 8; i++) g.fillRect((i * 11 + 3) % 28, (i * 9 + 2) % 28, 3, 1);
    }, 10, 2);

    const sanctuaryRing = makePixelTex(64, 64, (g) => {
      g.clearRect(0, 0, 64, 64);
      g.strokeStyle = '#34d399'; g.lineWidth = 2;
      g.beginPath(); g.arc(32, 32, 28, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = '#a7f3d0';
      g.beginPath(); g.arc(32, 32, 22, 0, Math.PI * 2); g.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        g.fillStyle = '#6ee7b7';
        g.fillRect(31 + Math.cos(a) * 25, 31 + Math.sin(a) * 25, 2, 2);
      }
    });

    const leafTex = makePixelTex(8, 8, (g) => {
      g.clearRect(0, 0, 8, 8);
      g.fillStyle = '#a3e635'; g.fillRect(2, 1, 4, 5);
      g.fillStyle = '#fde047'; g.fillRect(3, 2, 2, 2);
    });

    const sporeTex = makePixelTex(16, 16, (g) => {
      const gr = g.createRadialGradient(8, 8, 1, 8, 8, 8);
      gr.addColorStop(0, 'rgba(209,250,229,1)');
      gr.addColorStop(0.45, 'rgba(52,211,153,0.72)');
      gr.addColorStop(1, 'rgba(16,185,129,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 16, 16);
    });

    const runeBarkStrip = makePixelTex(8, 32, (g) => {
      g.fillStyle = '#1b140d'; g.fillRect(0, 0, 8, 32);
      g.fillStyle = '#34d399';
      [[2, 3, 4, 1], [3, 3, 2, 6], [2, 12, 4, 4], [3, 19, 2, 5], [1, 21, 6, 1], [2, 27, 4, 2]]
        .forEach(([x, y, w, h]) => g.fillRect(x, y, w, h));
      g.fillStyle = '#ecfdf5';
      [5, 13, 21, 27].forEach((y) => g.fillRect(3, y, 2, 1));
    });

    return {
      forestGrass, organicPathTex, foliageTex, barkTex, mossyStone,
      grassTuftTex, fernTex, flowerTex, mushroomTex, canopyShadowTex, sunPoolTex,
      butterflyTex, creekWater, sanctuaryRing, leafTex, sporeTex, runeBarkStrip,
    };
  }

  // -----------------------------------------------------------------------
  // 2. ตัวช่วยสร้างพร็อพละเอียดระดับพื้นดิน (ก้อนหิน, พุ่มหญ้า, แผ่นหินก้าว, โทเท็ม)
  // -----------------------------------------------------------------------
  function addForestLantern(parent, x, y, z, helpers, opts = {}) {
    const { withLight = false, colorHex = 0xffa838, intensity = 2.0, distance = 16, haloSize = 2.2 } = opts;
    const bulb = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.36, 0.28),
      new THREE.MeshBasicMaterial({ color: colorHex === 0x34d399 ? 0xd1fae5 : 0xffe8a3 })
    );
    bulb.position.set(x, y, z);
    parent.add(bulb);

    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: helpers.tex.haloTex, color: colorHex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    halo.position.set(x, y, z);
    halo.scale.set(haloSize, haloSize, 1);
    parent.add(halo);

    const phase = Math.random() * Math.PI * 2;
    forestHalos.push({ halo, baseScale: haloSize, phase });
    if (withLight) {
      const light = new THREE.PointLight(colorHex, intensity, distance, 1.5);
      light.position.set(x, y, z);
      parent.add(light);
      forestLights.push({ light, baseIntensity: intensity, phase });
    }
  }

  /** พุ่มหญ้า/เฟิร์น/ดอกไม้/เห็ดแบบแผ่นไขว้ X-Plane ที่พลิ้วตามลมจริง */
  function addCrossFoliage(parent, x, y, z, size, mat, swayAmp = 0.08) {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    const geo = new THREE.PlaneGeometry(size, size);
    geo.translate(0, size * 0.48, 0);

    const p1 = new THREE.Mesh(geo, mat);
    p1.rotation.y = (x * 1.7 + z * 0.9) % Math.PI;
    p1.receiveShadow = true;

    const p2 = new THREE.Mesh(geo, mat);
    p2.rotation.y = p1.rotation.y + Math.PI * 0.5;
    p2.receiveShadow = true;

    grp.add(p1, p2);
    parent.add(grp);
    swayFoliage.push({ grp, amp: swayAmp, phase: x * 0.6 + z * 0.4 });
  }

  /** กลุ่มก้อนหินมอส + กรวดเล็กๆ + กอเฟิร์นข้างหิน */
  function addMossyBoulderCluster(parent, x, y, z, scale, mats, withCollider = false) {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);

    const r1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68 * scale, 0), mats.mossyStoneMat);
    r1.scale.set(1.25, 0.72, 1.05);
    r1.position.set(0, 0.34 * scale, 0);
    r1.rotation.y = x * 0.8;
    r1.castShadow = true;
    r1.receiveShadow = true;
    grp.add(r1);

    const r2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42 * scale, 0), mats.mossyStoneMat);
    r2.scale.set(1.1, 0.68, 1.15);
    r2.position.set(0.58 * scale, 0.20 * scale, 0.32 * scale);
    r2.rotation.y = z * 0.5;
    r2.castShadow = true;
    r2.receiveShadow = true;
    grp.add(r2);

    // กรวดเล็กๆ 2-3 ก้อนรอบโคน
    [[-0.55, 0.35, 0.18], [0.22, -0.52, 0.15]].forEach(([ox, oz, s]) => {
      const peb = new THREE.Mesh(new THREE.DodecahedronGeometry(s * scale, 0), mats.mossyStoneMat);
      peb.scale.set(1.2, 0.6, 1.1);
      peb.position.set(ox * scale, s * 0.35 * scale, oz * scale);
      grp.add(peb);
    });

    parent.add(grp);
    addCrossFoliage(parent, x - 0.52 * scale, y, z + 0.42 * scale, 0.72 * scale, mats.fernMat, 0.06);

    if (withCollider) {
      const cr = 0.75 * scale;
      forestColliders.push({ minX: x - cr, maxX: x + cr, minZ: z - cr, maxZ: z + cr, label: 'mossy_boulder' });
    }
  }

  /** วางแผ่นหินก้าว 3D คดเคี้ยวตามทางเดิน (สไตล์เรฟภาพที่ 4) */
  function addSteppingStoneTrail(parent, points, mats) {
    for (let i = 0; i < points.length - 1; i++) {
      const [x0, z0] = points[i];
      const [x1, z1] = points[i + 1];
      const dist = Math.hypot(x1 - x0, z1 - z0);
      const count = Math.max(2, Math.floor(dist / 1.45));

      for (let k = 0; k < count; k++) {
        const t = k / count;
        const wiggle = Math.sin(i * 3.1 + k * 1.4) * 0.58;
        const sx = x0 + (x1 - x0) * t + wiggle;
        const sz = z0 + (z1 - z0) * t;
        const sw = 0.95 + ((k * 7 + i * 3) % 5) * 0.16;
        const sd = 0.72 + ((k * 5 + i * 2) % 4) * 0.14;
        const slab = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.08, sd), mats.steppingStoneMat);
        slab.position.set(sx, 0.04, sz);
        slab.rotation.y = Math.sin(k * 2.3 + i) * 0.25;
        slab.receiveShadow = true;
        parent.add(slab);
      }
    }
  }

  /** กำแพงหินเตี้ยผุพัง + รั้วไม้ริมทางเดิน (สไตล์เรฟภาพที่ 3) */
  function addLowMossyWall(parent, x, z, len, rotY, mats) {
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);
    grp.rotation.y = rotY;

    const segs = Math.max(2, Math.floor(len / 1.4));
    for (let i = 0; i < segs; i++) {
      const ox = (i - (segs - 1) * 0.5) * 1.38;
      const h = 0.62 + ((i * 5) % 3) * 0.14;
      const blk = new THREE.Mesh(new THREE.BoxGeometry(1.32, h, 0.56), mats.mossyStoneMat);
      blk.position.set(ox, h * 0.5, 0);
      blk.castShadow = true;
      blk.receiveShadow = true;
      grp.add(blk);
    }
    parent.add(grp);
  }

  function addRusticFence(parent, x1, z1, x2, z2, yBase, woodMat) {
    const dist = Math.hypot(x2 - x1, z2 - z1);
    const posts = Math.max(2, Math.floor(dist / 0.95));
    const ang = Math.atan2(x2 - x1, z2 - z1);
    for (let i = 0; i <= posts; i++) {
      const t = i / posts;
      const h = 0.85 + (i % 3) * 0.12;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, h, 0.14), woodMat);
      post.position.set(x1 + (x2 - x1) * t, yBase + h * 0.5, z1 + (z2 - z1) * t);
      post.rotation.z = Math.sin(i * 1.7) * 0.06;
      post.castShadow = true;
      parent.add(post);
    }
    [0.42, 0.72].forEach((ry) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.10, dist), woodMat);
      rail.position.set((x1 + x2) * 0.5, yBase + ry, (z1 + z2) * 0.5);
      rail.rotation.y = ang;
      parent.add(rail);
    });
  }

  /** ขอนไม้ล้มมีเห็ดเรืองแสงและเฟิร์นขึ้นข้างๆ */
  function addFallenLog(parent, x, z, rotY, mats) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 2.8, 7), mats.barkMat);
    log.rotation.z = Math.PI * 0.5;
    log.rotation.y = rotY;
    log.position.set(x, 0.30, z);
    log.castShadow = true;
    log.receiveShadow = true;
    parent.add(log);
    addCrossFoliage(parent, x + 0.5, 0, z + 0.55, 0.78, mats.mushroomMat, 0.03);
    addCrossFoliage(parent, x - 0.7, 0, z - 0.45, 0.85, mats.fernMat, 0.06);
  }

  /** เสาโทเท็มหินโบราณมีคบไฟ/ผลึกนำทาง (สไตล์เรฟภาพที่ 4) */
  function addRuneTotem(parent, x, z, helpers, mats, colorHex = 0xffb84d) {
    const { addBox } = helpers;
    addBox(parent, 0.92, 0.28, 0.92, x, 0.14, z, mats.mossyStoneMat);
    addBox(parent, 0.62, 1.95, 0.62, x, 1.18, z, mats.mossyStoneMat);
    addBox(parent, 0.78, 0.24, 0.78, x, 2.24, z, mats.mossyStoneMat);
    addForestLantern(parent, x, 2.55, z, helpers, { withLight: false, colorHex, haloSize: 2.1 });
    forestColliders.push({ minX: x - 0.55, maxX: x + 0.55, minZ: z - 0.55, maxZ: z + 0.55, label: 'rune_totem' });
  }

  /** วงแสงแดดลอดใบไม้ตกกระทบพื้น */
  function addSunlightPool(parent, x, y, z, radius, sunPoolTex) {
    const mat = new THREE.MeshBasicMaterial({
      map: sunPoolTex,
      color: 0xffe9a3,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), mat);
    m.rotation.x = -Math.PI * 0.5;
    m.position.set(x, y + 0.045, z);
    parent.add(m);
    sunPools.push({ mat, baseOpacity: 0.78, phase: x * 0.4 + z * 0.2 });
  }

  /** ต้นไม้ยักษ์สไตล์ HD-2D: เปลือกไม้มีมอส + พุ่มใบเท็กซ์เจอร์พิกเซล + เงาใต้ต้น + หญ้าโคนราก */
  function buildGiantTree(parent, x, z, scale, mats, addCollider = true) {
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);

    const trunkR = 0.85 * scale;
    const trunkH = 5.4 * scale;

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(trunkR * 0.68, trunkR * 1.15, trunkH, 8), mats.barkMat);
    trunk.position.y = trunkH * 0.5;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    grp.add(trunk);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + (x * 0.2);
      const root = new THREE.Mesh(new THREE.BoxGeometry(0.48 * scale, 0.75 * scale, 1.65 * scale), mats.barkMat);
      root.position.set(Math.cos(a) * trunkR * 1.12, 0.30 * scale, Math.sin(a) * trunkR * 1.12);
      root.rotation.y = -a + Math.PI * 0.5;
      root.rotation.x = 0.34;
      root.castShadow = true;
      grp.add(root);
    }

    // พุ่มใบไม้ยักษ์ใช้ Texture พิกเซลใบไม้ซ้อน 5 ก้อน
    [
      [0,            trunkH + 1.0 * scale, 0,            2.55 * scale, mats.leafDark],
      [-1.4 * scale, trunkH + 0.3 * scale, 0.7 * scale,  1.85 * scale, mats.leafMid],
      [1.45 * scale, trunkH + 0.5 * scale, -0.5 * scale, 1.95 * scale, mats.leafMid],
      [0.2 * scale,  trunkH + 1.9 * scale, 0.4 * scale,  1.75 * scale, mats.leafHi],
      [-0.5 * scale, trunkH + 0.2 * scale, -1.3 * scale, 1.65 * scale, mats.leafDark],
    ].forEach(([ox, oy, oz, r, m]) => {
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), m);
      bush.position.set(ox, oy, oz);
      bush.scale.set(1.14, 0.76, 1.14);
      bush.castShadow = true;
      bush.receiveShadow = true;
      grp.add(bush);
    });

    // เถาวัลย์ห้อยลงจากกิ่งไม้
    for (let v = 0; v < 2; v++) {
      const vx = (v === 0 ? -1.4 : 1.5) * scale;
      const vz = (v === 0 ? 0.9 : -0.7) * scale;
      const vine = new THREE.Mesh(new THREE.BoxGeometry(0.10, 2.2 * scale, 0.10), mats.leafMid);
      vine.position.set(vx, trunkH - 0.8 * scale, vz);
      grp.add(vine);
    }

    // เงาพุ่มไม้บนพื้นใต้ต้น (สร้างความลึกและคอนทราสต์แบบ HD-2D)
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(7.2 * scale, 7.2 * scale), mats.canopyShadowMat);
    sh.rotation.x = -Math.PI * 0.5;
    sh.position.set(0.3, 0.032, 0.3);
    grp.add(sh);

    parent.add(grp);

    // พุ่มหญ้าและเห็ดเรืองแสงรอบโคนต้นไม้
    if (addCollider) {
      addCrossFoliage(parent, x + 1.25 * scale, 0, z + 0.95 * scale, 0.85, mats.mushroomMat, 0.03);
      addCrossFoliage(parent, x - 1.35 * scale, 0, z + 0.75 * scale, 0.95, mats.fernMat, 0.06);
      const cr = 1.1 * scale;
      forestColliders.push({ minX: x - cr, maxX: x + cr, minZ: z - cr, maxZ: z + cr, label: 'giant_tree' });
    }
  }

  /** ต้นไม้ยักษ์ศักดิ์สิทธิ์ใจกลางป่าลึก */
  function buildAncientGreatTree(parent, helpers, mats, ftex) {
    const { addBox } = helpers;
    const tx = 0, tz = 78.2;

    const ring = new THREE.Mesh(
      new THREE.PlaneGeometry(14.5, 14.5),
      new THREE.MeshBasicMaterial({
        map: ftex.sanctuaryRing, transparent: true, opacity: 0.75,
        blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
      })
    );
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.set(0, 0.055, 72.0);
    parent.add(ring);

    const megaTrunk = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 3.6, 12.5, 10), mats.barkMat);
    megaTrunk.position.set(tx, 6.25, tz); megaTrunk.castShadow = true; megaTrunk.receiveShadow = true;
    parent.add(megaTrunk);

    const runeStripFront = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 5.2), new THREE.MeshBasicMaterial({ map: ftex.runeBarkStrip }));
    runeStripFront.position.set(tx, 3.8, tz - 3.28);
    parent.add(runeStripFront);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.35;
      const root = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.45, 4.8), mats.barkMat);
      root.position.set(tx + Math.cos(a) * 3.8, 0.55, tz + Math.sin(a) * 3.8);
      root.rotation.y = -a + Math.PI * 0.5; root.rotation.x = 0.25; root.castShadow = true;
      parent.add(root);
    }

    [
      [0, 12.6, 0, 6.4, mats.leafDark], [-4.2, 10.8, -1.8, 4.5, mats.leafMid],
      [4.4, 11.0, -1.4, 4.6, mats.leafMid], [0, 14.5, -1.2, 4.2, mats.leafHi],
      [-2.8, 10.4, 2.5, 4.0, mats.leafDark], [3.0, 10.6, 2.2, 4.0, mats.leafDark],
    ].forEach(([ox, oy, oz, r, m]) => {
      const b = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), m);
      b.position.set(tx + ox, oy, tz + oz); b.scale.set(1.18, 0.72, 1.18); b.castShadow = true;
      parent.add(b);
    });

    addBox(parent, 2.2, 0.35, 2.2, SHRINE_POS.x, 0.17, SHRINE_POS.z, mats.mossyStoneMat);
    addBox(parent, 1.1, 1.35, 1.1, SHRINE_POS.x, 0.92, SHRINE_POS.z, mats.mossyStoneMat);

    shrineCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 0), new THREE.MeshBasicMaterial({ color: 0x34d399 }));
    shrineCrystal.scale.set(0.75, 1.4, 0.75);
    shrineCrystal.position.set(SHRINE_POS.x, 2.35, SHRINE_POS.z);
    parent.add(shrineCrystal);

    addForestLantern(parent, SHRINE_POS.x, 2.35, SHRINE_POS.z, helpers, { withLight: true, colorHex: 0x34d399, intensity: 2.8, distance: 24, haloSize: 3.6 });

    [[-8.5, 68.5], [8.5, 68.5], [-9.5, 76.0], [9.5, 76.0]].forEach(([px, pz]) => {
      addRuneTotem(parent, px, pz, helpers, mats, 0x34d399);
    });

    forestColliders.push({ minX: tx - 3.6, maxX: tx + 3.6, minZ: tz - 3.4, maxZ: tz + 3.8, label: 'ancient_great_tree' });
    forestColliders.push({ minX: SHRINE_POS.x - 1.1, maxX: SHRINE_POS.x + 1.1, minZ: SHRINE_POS.z - 1.1, maxZ: SHRINE_POS.z + 1.1, label: 'forest_shrine' });
  }

  /** ซุ้มประตูเมืองทิศใต้พร้อมพร็อพขอบทางเข้า-ออก (ลัง ถัง พุ่มไม้ ป้ายบอกทาง) */
  function buildSouthCityGate(parent, helpers, mats) {
    const { addBox } = helpers;
    const gz = 27.2;

    [-5.6, 5.6].forEach((px) => {
      addBox(parent, 2.4, 5.8, 3.2, px, 2.9, gz, mats.wallShortMat);
      addBox(parent, 2.75, 0.35, 3.55, px, 5.95, gz, mats.trimStoneMat);
      addBox(parent, 2.55, 0.28, 3.35, px, 3.1, gz, mats.trimStoneMat);
      addForestLantern(parent, px, 3.85, gz + 1.85, helpers, { withLight: false, colorHex: 0xffa838, haloSize: 2.3 });
    });

    addBox(parent, 13.6, 1.45, 3.0, 0, 5.25, gz, mats.wallShortMat);
    addBox(parent, 14.0, 0.30, 3.3, 0, 6.10, gz, mats.trimStoneMat);
    for (let bx = -5.4; bx <= 5.41; bx += 1.8) addBox(parent, 0.9, 0.65, 0.6, bx, 6.55, gz + 1.25, mats.trimStoneMat);

    [-4.35, 4.35].forEach((dx, idx) => {
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.2, 2.2), mats.woodDarkMat);
      door.position.set(dx, 2.1, gz + 1.9);
      door.rotation.y = idx === 0 ? 0.35 : -0.35;
      door.castShadow = true;
      parent.add(door);
    });

    // ป้ายบอกทาง + ถังไม้หน้าด่าน (สไตล์ภาพเรฟที่ 3)
    addBox(parent, 0.22, 2.1, 0.22, SIGNPOST_POS.x, 1.05, SIGNPOST_POS.z, mats.woodDarkMat);
    addBox(parent, 1.45, 0.42, 0.12, SIGNPOST_POS.x, 1.82, SIGNPOST_POS.z + 0.08, mats.woodPlankMat);
    addBox(parent, 1.25, 0.36, 0.12, SIGNPOST_POS.x - 0.15, 1.32, SIGNPOST_POS.z + 0.08, mats.woodPlankMat);

    const barrelMat = new THREE.MeshStandardMaterial({ color: 0x5c381c, roughness: 0.9 });
    [[-6.4, 29.5], [-5.6, 30.1], [6.8, 29.6]].forEach(([bx, bz]) => {
      const brl = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.38, 0.85, 8), barrelMat);
      brl.position.set(bx, 0.42, bz); brl.castShadow = true;
      parent.add(brl);
    });
  }

  /** ลำธารกลางป่า & สะพานไม้ข้ามลำธารพร้อมหินตลิ่งและกอเฟิร์น */
  function buildForestCreekAndBridge(parent, helpers, mats, ftex) {
    const { addBox } = helpers;

    addBox(parent, 84, 0.16, 6.4, 0, 0.01, 53.0, mats.mossyStoneMat, false, true);
    creekWaterMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(84, 5.6),
      new THREE.MeshStandardMaterial({ map: ftex.creekWater, emissive: 0x0f766e, emissiveIntensity: 0.28, roughness: 0.22, metalness: 0.25 })
    );
    creekWaterMesh.rotation.x = -Math.PI * 0.5;
    creekWaterMesh.position.set(0, 0.13, 53.0);
    parent.add(creekWaterMesh);

    // สะพานไม้ข้ามลำธารตรงกลาง
    addBox(parent, 5.4, 0.22, 6.2, 0, 0.31, 53.0, mats.woodPlankMat);
    const rampN = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.18, 1.45), mats.woodPlankMat);
    rampN.position.set(0, 0.18, 49.4); rampN.rotation.x = -0.28; rampN.receiveShadow = true;
    parent.add(rampN);
    const rampS = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.18, 1.45), mats.woodPlankMat);
    rampS.position.set(0, 0.18, 56.6); rampS.rotation.x = 0.28; rampS.receiveShadow = true;
    parent.add(rampS);

    [-2.65, 2.65].forEach((rx) => {
      [50.0, 53.0, 56.0].forEach((rz) => addBox(parent, 0.24, 1.15, 0.24, rx, 0.72, rz, mats.woodDarkMat));
      addBox(parent, 0.14, 0.12, 6.2, rx, 1.18, 53.0, mats.woodDarkMat);
      addBox(parent, 0.10, 0.08, 6.2, rx, 0.72, 53.0, mats.woodDarkMat);
      addForestLantern(parent, rx, 1.45, 50.0, helpers, { withLight: false, colorHex: 0xffb84d, haloSize: 1.7 });
      addForestLantern(parent, rx, 1.45, 56.0, helpers, { withLight: false, colorHex: 0xffb84d, haloSize: 1.7 });
    });

    // หินตลิ่งและกอเฟิร์นเลียบริมลำธารสองฝั่ง
    [-6.5, -13.5, -20.5, 6.8, 14.0, 21.5].forEach((bx) => {
      addMossyBoulderCluster(parent, bx, 0, 49.5, 1.15, mats, false);
      addMossyBoulderCluster(parent, bx + 1.4, 0, 56.6, 1.05, mats, false);
    });

    forestColliders.push({ minX: -34.0, maxX: -2.9, minZ: 49.8, maxZ: 56.2, label: 'creek_left' });
    forestColliders.push({ minX: 2.9,   maxX: 34.0, minZ: 49.8, maxZ: 56.2, label: 'creek_right' });
  }

  function buildMossyRuins(parent, helpers, mats) {
    const { addBox } = helpers;
    const rx = -17.5, rz = 41.5;
    addBox(parent, 9.5, 0.28, 8.5, rx, 0.14, rz, mats.mossyStoneMat, false, true);
    [[-3.6, -3.2, 4.2], [3.6, -3.2, 3.4], [-3.6, 3.0, 2.6]].forEach(([ox, oz, h]) => {
      addBox(parent, 1.1, h, 1.1, rx + ox, h * 0.5 + 0.25, rz + oz, mats.mossyStoneMat);
      forestColliders.push({ minX: rx + ox - 0.65, maxX: rx + ox + 0.65, minZ: rz + oz - 0.65, maxZ: rz + oz + 0.65, label: 'ruin_pillar' });
    });
    const fallen = new THREE.Mesh(new THREE.BoxGeometry(1.05, 4.6, 1.05), mats.mossyStoneMat);
    fallen.position.set(rx + 2.4, 1.4, rz + 2.2); fallen.rotation.z = 0.68; fallen.rotation.x = 0.25; fallen.castShadow = true;
    parent.add(fallen);
    addForestLantern(parent, rx, 1.65, rz - 2.4, helpers, { withLight: true, colorHex: 0x38bdf8, intensity: 1.9, distance: 16, haloSize: 2.3 });
  }

  function buildRangerOutpost(parent, helpers, mats) {
    const { addBox } = helpers;
    const cx = OUTPOST_FIRE_POS.x, cz = OUTPOST_FIRE_POS.z;
    const tentMat = new THREE.MeshStandardMaterial({ color: 0x2f4f2f, roughness: 0.92, side: THREE.DoubleSide });
    const tent = new THREE.Mesh(new THREE.ConeGeometry(2.6, 2.9, 4), tentMat);
    tent.rotation.y = Math.PI * 0.25; tent.position.set(cx + 3.2, 1.45, cz - 3.6); tent.castShadow = true;
    parent.add(tent);
    forestColliders.push({ minX: cx + 1.2, maxX: cx + 5.2, minZ: cz - 5.6, maxZ: cz - 1.6, label: 'ranger_tent' });

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      addBox(parent, 0.34, 0.22, 0.34, cx + Math.cos(a) * 0.72, 0.11, cz + Math.sin(a) * 0.72, mats.mossyStoneMat);
    }
    addBox(parent, 0.55, 0.38, 0.55, cx, 0.20, cz, new THREE.MeshBasicMaterial({ color: 0xff7b1c }), false, false);
    addBox(parent, 0.32, 0.52, 0.32, cx, 0.32, cz, new THREE.MeshBasicMaterial({ color: 0xfef08a }), false, false);
    addForestLantern(parent, cx, 0.72, cz, helpers, { withLight: true, colorHex: 0xff8c2b, intensity: 2.3, distance: 17, haloSize: 2.5 });
    addBox(parent, 0.9, 0.75, 0.9, cx + 2.2, 0.37, cz + 1.8, mats.woodPlankMat);
    forestColliders.push({ minX: cx - 0.9, maxX: cx + 0.9, minZ: cz - 0.9, maxZ: cz + 0.9, label: 'outpost_fire' });
  }

  function addForestChest(parent, cfg, helpers) {
    const { addBox } = helpers;
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3618, roughness: 0.78 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.35, metalness: 0.65 });
    const grp = new THREE.Group();
    grp.position.set(cfg.x, 0, cfg.z); grp.rotation.y = cfg.rotY || 0;
    addBox(grp, 0.96, 0.48, 0.68, 0, 0.24, 0, woodMat);
    addBox(grp, 1.0, 0.10, 0.72, 0, 0.44, 0, goldMat);

    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.48, -0.34);
    addBox(lidPivot, 0.98, 0.28, 0.68, 0, 0.14, 0.34, woodMat);
    addBox(lidPivot, 0.18, 0.30, 0.72, 0, 0.14, 0.34, goldMat);
    grp.add(lidPivot);

    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.25, 0.4), new THREE.MeshBasicMaterial({ color: 0x6ee7b7, transparent: true, opacity: 0 }));
    glow.position.set(0, 0.45, 0);
    grp.add(glow);
    parent.add(grp);

    forestChests.push({ id: cfg.id, x: cfg.x, y: 0, z: cfg.z, rewardText: cfg.rewardText, opened: false, openProgress: 0, lidPivot, glow });
  }

  /** เติมพร็อพเล็กๆ (พุ่มหญ้า ดอกไม้ ก้อนหิน ถังไม้) เชื่อมรอยต่อในเมืองและโอเอซิสให้ดูมีชีวิตขึ้นด้วย */
  function decorateCityEdgeMicroProps(parent, mats) {
    const barrelMat = new THREE.MeshStandardMaterial({ color: 0x5c381c, roughness: 0.9 });
    // กอหญ้า/เฟิร์น/ดอกไม้ข้างบึงโอเอซิสและรั้วไม้ทิศใต้
    [[-16.2, 0, 16.0], [-14.2, 0, 22.8], [-8.8, 0, 22.2], [9.2, 0, 22.4], [15.5, 0, 16.4], [-19.5, 0, 15.6]].forEach(([x, y, z], i) => {
      addCrossFoliage(parent, x, y, z, 0.95, i % 2 === 0 ? mats.grassTuftMat : mats.flowerGoldMat, 0.07);
    });
    // ถังไม้และกอดอกไม้แต่งมุมแผงลอยในลานตลาด (y = 1.6)
    [[-13.4, 1.6, 2.2], [13.4, 1.6, 2.2], [-13.4, 1.6, -8.1], [13.4, 1.6, -8.1]].forEach(([bx, by, bz]) => {
      const brl = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.35, 0.78, 8), barrelMat);
      brl.position.set(bx, by + 0.39, bz); brl.castShadow = true;
      parent.add(brl);
      addCrossFoliage(parent, bx + (bx < 0 ? 0.65 : -0.65), by, bz + 0.35, 0.68, mats.flowerGoldMat, 0.05);
    });
  }

  // -----------------------------------------------------------------------
  // 3. ฟังก์ชันหลักสร้างไบโอมป่าและรายละเอียดทั้งหมด
  // -----------------------------------------------------------------------
  function init(scene, helpers) {
    forestColliders = []; forestChests = []; forestNpcs = [];
    forestLights = []; forestHalos = []; forestBeams = [];
    sunPools = []; swayFoliage = []; butterflies = [];

    const { makePixelTex, addBox, createChibiPixelTexture, createSpriteBillboard, tex } = helpers;
    const ftex = createForestTextures(makePixelTex);
    const group = new THREE.Group();
    scene.add(group);

    const mats = {
      addBox,
      grassMat:         new THREE.MeshStandardMaterial({ map: ftex.forestGrass, roughness: 0.92 }),
      organicPathMat:   new THREE.MeshStandardMaterial({ map: ftex.organicPathTex, transparent: true, alphaTest: 0.25, roughness: 0.94, polygonOffset: true, polygonOffsetFactor: -1 }),
      steppingStoneMat: new THREE.MeshStandardMaterial({ map: ftex.mossyStone, color: 0xc2b8a3, roughness: 0.88 }),
      barkMat:          new THREE.MeshStandardMaterial({ map: ftex.barkTex, roughness: 0.94 }),
      mossyStoneMat:    new THREE.MeshStandardMaterial({ map: ftex.mossyStone, roughness: 0.9 }),
      woodPlankMat:     new THREE.MeshStandardMaterial({ map: tex.woodPlanks(2, 3), roughness: 0.9 }),
      woodDarkMat:      new THREE.MeshStandardMaterial({ color: 0x3b2211, roughness: 0.95 }),
      wallShortMat:     helpers.wallShortMat,
      trimStoneMat:     helpers.trimStoneMat,
      leafDark:         new THREE.MeshStandardMaterial({ map: ftex.foliageTex('#142e16', '#1e4220', '#2d5c2a'), roughness: 0.9 }),
      leafMid:          new THREE.MeshStandardMaterial({ map: ftex.foliageTex('#1f421d', '#2f6127', '#4a8532'), roughness: 0.86 }),
      leafHi:           new THREE.MeshStandardMaterial({ map: ftex.foliageTex('#2d5922', '#4a8029', '#74b035'), roughness: 0.84 }),
      canopyShadowMat:  new THREE.MeshBasicMaterial({ map: ftex.canopyShadowTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
      grassTuftMat:     new THREE.MeshStandardMaterial({ map: ftex.grassTuftTex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9 }),
      fernMat:          new THREE.MeshStandardMaterial({ map: ftex.fernTex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.88 }),
      flowerGoldMat:    new THREE.MeshStandardMaterial({ map: ftex.flowerTex('#fde047', '#f59e0b'), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85 }),
      flowerGlowMat:    new THREE.MeshStandardMaterial({ map: ftex.flowerTex('#a7f3d0', '#34d399'), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.8, emissive: 0x10b981, emissiveIntensity: 0.35 }),
      mushroomMat:      new THREE.MeshStandardMaterial({ map: ftex.mushroomTex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.8, emissive: 0x10b981, emissiveIntensity: 0.45 }),
    };

    // 1. พื้นหญ้าป่าต่อเนื่อง (z: 27.2 .. 96.0)
    addBox(group, 96, 1.0, 68.8, 0, -0.5, 61.6, mats.grassMat, false, true);

    // 2. เส้นทางดินขอบฟุ้งธรรมชาติ + แผ่นหินก้าว 3 มิติ (แทนแถบสี่เหลี่ยมแข็งๆ)
    const addOrganicPath = (cx, cz, w, l, rotY = 0) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), mats.organicPathMat);
      m.rotation.x = -Math.PI * 0.5;
      m.rotation.z = rotY;
      m.position.set(cx, 0.022, cz);
      m.receiveShadow = true;
      group.add(m);
    };
    addOrganicPath(0, 38.6, 8.2, 23.0, 0);
    addOrganicPath(0, 65.0, 8.6, 17.5, 0);
    addOrganicPath(-10.2, 41.5, 4.8, 15.5, Math.PI * 0.5);
    addOrganicPath(10.5,  42.5, 4.8, 15.5, Math.PI * 0.5);

    // วางแผ่นหินก้าวคดเคี้ยวตามแนวทางเดินหลักและทางแยก
    addSteppingStoneTrail(group, [[0, 28.0], [-0.4, 34.0], [0.5, 41.5], [0, 48.2]], mats);
    addSteppingStoneTrail(group, [[0, 57.8], [0.5, 63.0], [-0.3, 68.5]], mats);
    addSteppingStoneTrail(group, [[-3.5, 41.5], [-13.5, 41.5]], mats);
    addSteppingStoneTrail(group, [[3.5, 42.5], [14.5, 42.5]], mats);

    // 3. แลนด์มาร์กหลักทั้ง 5 จุดของป่า
    buildSouthCityGate(group, helpers, mats);
    buildForestCreekAndBridge(group, helpers, mats, ftex);
    buildMossyRuins(group, helpers, mats);
    buildRangerOutpost(group, helpers, mats);
    buildAncientGreatTree(group, helpers, mats, ftex);

    // 4. รั้วไม้ + กำแพงหินเตี้ยผุพัง + เสาโทเท็มนำทาง + ขอนไม้ล้ม (เรฟภาพที่ 3-4)
    addRusticFence(group, -14.5, 31.2, -7.2, 31.2, 0, mats.woodDarkMat);
    addRusticFence(group, 7.2,   31.2, 15.0, 31.2, 0, mats.woodDarkMat);
    addRusticFence(group, 13.5,  37.2, 21.5, 37.2, 0, mats.woodDarkMat);
    addLowMossyWall(group, -5.8, 36.2, 4.2, Math.PI * 0.48, mats);
    addLowMossyWall(group, 5.8,  36.8, 4.2, -Math.PI * 0.46, mats);
    addLowMossyWall(group, -6.2, 62.5, 4.4, Math.PI * 0.42, mats);
    addLowMossyWall(group, 6.2,  62.5, 4.4, -Math.PI * 0.42, mats);

    addRuneTotem(group, -4.6, 46.8, helpers, mats, 0xffb84d);
    addRuneTotem(group, 4.6,  46.8, helpers, mats, 0xffb84d);
    addRuneTotem(group, -5.2, 59.5, helpers, mats, 0x34d399);
    addRuneTotem(group, 5.2,  59.5, helpers, mats, 0x34d399);

    addFallenLog(group, -8.8, 38.2, 0.45, mats);
    addFallenLog(group, 11.2, 64.5, -0.55, mats);
    addFallenLog(group, -13.5, 67.2, 0.35, mats);

    // 5. กลุ่มก้อนหินมอสกระจายตามขอบทางเดินและแนวป่า
    [
      [-5.2, 32.5, 1.0, false], [6.4, 33.8, 0.9, false],
      [-7.6, 44.8, 1.25, true], [7.8, 45.4, 1.15, true],
      [-14.5, 35.8, 1.35, true], [14.8, 34.5, 1.25, true],
      [-8.5, 60.2, 1.2, true],  [9.2, 60.8, 1.3, true],
      [-15.2, 74.5, 1.4, true], [15.6, 73.8, 1.35, true],
    ].forEach(([bx, bz, sc, col]) => addMossyBoulderCluster(group, bx, 0, bz, sc, mats, col));

    // 6. หว่านพุ่มหญ้า เฟิร์น ดอกไม้ป่า และเห็ดเรืองแสง 95 จุดทั่วป่า (เว้นทางเดินตรงกลาง)
    for (let i = 0; i < 95; i++) {
      const fx = ((i * 37.3) % 52) - 26;
      const fz = 29.5 + ((i * 23.7) % 52);
      // เว้นช่องทางเดินกลาง ลำธาร และโคนต้นไม้ยักษ์
      if (Math.abs(fx) < 3.6 && fz < 69) continue;
      if (fz >= 49.0 && fz <= 57.0) continue;
      if (Math.hypot(fx, fz - 78.2) < 5.0) continue;

      const pick = i % 7;
      const mat = pick < 3 ? mats.grassTuftMat
        : pick < 5 ? mats.fernMat
        : pick === 5 ? mats.flowerGoldMat
        : (fz > 58 ? mats.flowerGlowMat : mats.mushroomMat);
      const sz = 0.68 + ((i * 11) % 5) * 0.14;
      addCrossFoliage(group, fx, 0, fz, sz, mat, pick < 5 ? 0.08 : 0.05);
    }

    // เติมพุ่มหญ้าริมขอบทางเดินหลักให้ขอบทางดูนุ่มเป็นธรรมชาติเหมือนภาพเรฟ 3-4
    for (let z = 30; z <= 68; z += 3.2) {
      if (z >= 48.5 && z <= 57.5) continue;
      const jitter = Math.sin(z * 1.3) * 0.55;
      addCrossFoliage(group, -3.7 + jitter, 0, z, 0.88, (Math.floor(z) % 2 === 0) ? mats.grassTuftMat : mats.fernMat, 0.08);
      addCrossFoliage(group,  3.7 - jitter, 0, z + 1.2, 0.86, (Math.floor(z) % 3 === 0) ? mats.flowerGoldMat : mats.grassTuftMat, 0.08);
    }

    // 7. ต้นไม้ยักษ์ในป่าและแนวป่าทึบรอบขอบ
    [
      [-9.5, 34.5, 1.20], [10.0, 35.0, 1.15], [-23.5, 34.0, 1.45], [23.8, 34.2, 1.35],
      [-10.2, 46.8, 1.10], [10.8, 47.0, 1.25], [-24.5, 47.5, 1.50], [25.0, 47.2, 1.40],
      [-12.5, 60.5, 1.35], [13.0, 61.2, 1.30], [-22.8, 63.5, 1.55], [23.5, 62.5, 1.48],
      [-16.8, 72.5, 1.42], [17.2, 72.8, 1.45], [-23.5, 79.5, 1.60], [23.5, 79.5, 1.60],
    ].forEach(([x, z, s]) => buildGiantTree(group, x, z, s, mats, true));

    for (let z = 32; z <= 88; z += 8.5) {
      buildGiantTree(group, -32.5, z, 1.55 + (z % 3) * 0.12, mats, false);
      buildGiantTree(group,  32.5, z, 1.55 + ((z + 1) % 3) * 0.12, mats, false);
    }
    for (let x = -28; x <= 28; x += 8.0) buildGiantTree(group, x, 88.5, 1.65, mats, false);

    // เติมพร็อพเชื่อมต่อเมืองและโอเอซิส
    decorateCityEdgeMicroProps(group, mats);

    // 8. หีบสมบัติ 3 ใบ + NPC 2 คนในป่า
    [
      { id: 'chest_ruins',   x: -18.0, z: 39.8, rotY: 0.3,  rewardText: 'ได้รับ ศิลามรกตโบราณ +1 จากซากวิหารมอส!' },
      { id: 'chest_outpost', x: 21.8,  z: 45.2, rotY: -0.6, rewardText: 'ได้รับ ธนูไม้เอลฟ์ & ลูกธนู +20 จากแคมป์พรานป่า!' },
      { id: 'chest_tree',    x: 10.5,  z: 75.5, rotY: -0.9, rewardText: 'ได้รับ น้ำค้างพฤกษาศักดิ์สิทธิ์ +3 จากลานต้นไม้ยักษ์!' },
    ].forEach((c) => addForestChest(group, c, helpers));

    [
      {
        name: 'พรานลาดตระเวนป่าลึก', x: 15.8, z: 42.8,
        msg: 'พรานป่า: "ข้ามสะพานลำธารไปทางใต้จะเป็นลานต้นไม้ยักษ์ศักดิ์สิทธิ์ ระวังมอนสเตอร์ป่าที่กำลังจะตื่นขึ้นด้วยล่ะ!"',
        pal: { hair: '#854d0e', hairLight: '#ca8a04', cloak: '#166534', accent: '#4ade80', boots: '#3f2210' },
      },
      {
        name: 'นักบวชแห่งพฤกษา', x: -3.2, z: 70.5,
        msg: 'นักบวชพฤกษา: "แตะแท่นหินมรกตตรงหน้ามหาพฤกษาสิ พลังชีวิตและจิตวิญญาณของเจ้าจะได้รับการชำระล้าง"',
        pal: { hair: '#a7f3d0', hairLight: '#ecfdf5', cloak: '#065f46', accent: '#34d399', boots: '#1e293b' },
      },
    ].forEach((cfg) => {
      const sp = createSpriteBillboard(createChibiPixelTexture(cfg.pal, 0), 1.38, 1.85);
      sp.position.set(cfg.x, 0.92, cfg.z);
      group.add(sp);
      const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.speechBubbleTex, transparent: true, opacity: 0.92, depthWrite: false }));
      bubble.scale.set(0.86, 0.58, 1); bubble.position.set(cfg.x, 2.28, cfg.z);
      group.add(bubble);
      forestNpcs.push({ name: cfg.name, msg: cfg.msg, x: cfg.x, y: 0, z: cfg.z, mesh: sp, bubble, baseY: 0.92, phase: Math.random() * Math.PI * 2 });
    });

    // 9. เอฟเฟกต์แสงแดดลอดใบไม้ (Dappled Pools + God-Rays) + ผีเสื้อ/ดวงไฟ + ใบไม้ร่วง + สปอร์
    [[0, 33.5, 4.6], [-1.2, 42.0, 5.2], [1.5, 53.0, 4.8], [-0.8, 63.5, 5.4], [0, 71.5, 6.2], [-16.0, 41.0, 4.4], [17.0, 42.5, 4.4]]
      .forEach(([sx, sz, rad]) => addSunlightPool(group, sx, 0, sz, rad, ftex.sunPoolTex));

    const rayTex = makePixelTex(64, 64, (g) => {
      g.clearRect(0, 0, 64, 64);
      for (let y = 0; y < 64; y++) {
        const vy = Math.pow(1 - y / 64, 1.35);
        for (let x = 0; x < 64; x++) {
          const hx = Math.sin((x / 63) * Math.PI);
          const a = vy * hx * hx * 0.22;
          if (a > 0.005) { g.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`; g.fillRect(x, y, 1, 1); }
        }
      }
    });
    [[0.0, 35.5], [-14.0, 42.0], [2.5, 53.0], [-2.0, 65.0], [0.0, 72.5]].forEach(([rx, rz], i) => {
      const mat = new THREE.MeshBasicMaterial({
        map: rayTex, color: 0xbef264, transparent: true, opacity: 0.82,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      });
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 14.5), mat);
      beam.position.set(rx, 6.9, rz); beam.rotation.z = -0.25;
      group.add(beam);
      forestBeams.push({ mat, baseOpacity: 0.82, phase: i * 1.3 });
    });

    // ผีเสื้อป่าบินวนเหนือดอกไม้และลำธาร (14 ตัว)
    for (let i = 0; i < 14; i++) {
      const bx = ((i * 19) % 36) - 18;
      const bz = 32 + ((i * 13) % 44);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: ftex.butterflyTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.92,
      }));
      sp.scale.set(0.42, 0.42, 1);
      sp.position.set(bx, 1.4, bz);
      group.add(sp);
      butterflies.push({ sp, bx, bz, rad: 1.5 + (i % 3) * 0.8, spd: 1.1 + (i % 4) * 0.35, phase: i * 1.7 });
    }

    // ใบไม้ร่วง
    const leafCount = 125;
    const leafPos = new Float32Array(leafCount * 3);
    leafVel = [];
    for (let i = 0; i < leafCount; i++) {
      leafPos[i * 3] = (Math.random() - 0.5) * 56;
      leafPos[i * 3 + 1] = 0.8 + Math.random() * 9.5;
      leafPos[i * 3 + 2] = 30 + Math.random() * 54;
      leafVel.push({ vy: 0.42 + Math.random() * 0.42, sway: 0.6 + Math.random() * 0.9, phase: Math.random() * Math.PI * 2 });
    }
    const leafGeo = new THREE.BufferGeometry();
    leafGeo.setAttribute('position', new THREE.BufferAttribute(leafPos, 3));
    leafPoints = new THREE.Points(leafGeo, new THREE.PointsMaterial({ size: 0.34, map: ftex.leafTex, transparent: true, depthWrite: false, opacity: 0.9 }));
    group.add(leafPoints);

    // สปอร์มรกตเรืองแสง
    const sporeCount = 105;
    const sporePos = new Float32Array(sporeCount * 3);
    sporeVel = [];
    for (let i = 0; i < sporeCount; i++) {
      const sx = (Math.random() - 0.5) * 48, sy = 0.6 + Math.random() * 5.2, sz = 32 + Math.random() * 50;
      sporePos[i * 3] = sx; sporePos[i * 3 + 1] = sy; sporePos[i * 3 + 2] = sz;
      sporeVel.push({ bx: sx, by: sy, bz: sz, spd: 0.6 + Math.random() * 0.8, phase: Math.random() * Math.PI * 2 });
    }
    const sporeGeo = new THREE.BufferGeometry();
    sporeGeo.setAttribute('position', new THREE.BufferAttribute(sporePos, 3));
    sporePoints = new THREE.Points(sporeGeo, new THREE.PointsMaterial({
      size: 0.46, map: ftex.sporeTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.6,
    }));
    group.add(sporePoints);
  }

  // -----------------------------------------------------------------------
  // 4. ระบบโต้ตอบ [F], มินิแมพ และลูปอัปเดตเอฟเฟกต์ป่า
  // -----------------------------------------------------------------------
  function getInteractableState(hero) {
    if (!hero || hero.z < 26.0) return null;
    if (Math.hypot(hero.x - SIGNPOST_POS.x, hero.z - SIGNPOST_POS.z) <= 2.4) {
      return { type: 'sign', tag: 'WOODEN SIGNPOST', label: 'กด [F] อ่านป้ายบอกทาง', accent: '#fde68a', x: SIGNPOST_POS.x, y: 0, z: SIGNPOST_POS.z };
    }
    if (Math.hypot(hero.x - SHRINE_POS.x, hero.z - SHRINE_POS.z) <= 3.0) {
      return { type: 'shrine', tag: 'ANCIENT TREE SHRINE', label: 'กด [F] รับพรแห่งมหาพฤกษา', accent: '#34d399', x: SHRINE_POS.x, y: 0, z: SHRINE_POS.z };
    }
    if (Math.hypot(hero.x - OUTPOST_FIRE_POS.x, hero.z - OUTPOST_FIRE_POS.z) <= 2.8) {
      return { type: 'outpost_fire', tag: 'RANGER CAMPFIRE', label: 'กด [F] พักฟื้นที่แคมป์พรานป่า', accent: '#fb923c', x: OUTPOST_FIRE_POS.x, y: 0, z: OUTPOST_FIRE_POS.z };
    }
    for (let i = 0; i < forestChests.length; i++) {
      const c = forestChests[i];
      if (!c.opened && Math.hypot(hero.x - c.x, hero.z - c.z) <= 2.4) {
        return { type: 'forest_chest', ref: c, tag: 'FOREST TREASURE', label: 'กด [F] เปิดหีบสมบัติป่า', accent: '#34d399', x: c.x, y: 0, z: c.z };
      }
    }
    for (let i = 0; i < forestNpcs.length; i++) {
      const n = forestNpcs[i];
      if (Math.hypot(hero.x - n.x, hero.z - n.z) <= 2.5) {
        return { type: 'forest_npc', ref: n, tag: n.name, label: `กด [F] พูดคุยกับ ${n.name}`, accent: '#a7f3d0', x: n.x, y: 0, z: n.z };
      }
    }
    return null;
  }

  function triggerInteract(hero) {
    const target = getInteractableState(hero);
    if (!target) return null;
    if (target.type === 'sign') {
      return { type: 'sign', message: 'ป้ายบอกทาง: ← ซากวิหารมอสโบราณ | ↓ ลานมหาพฤกษาศักดิ์สิทธิ์ | → แคมป์พรานลาดตระเวน', x: target.x, y: 0, z: target.z, color: 0xfde68a };
    }
    if (target.type === 'shrine') {
      return { type: 'shrine', message: 'ได้รับ "พรแห่งมหาพฤกษา" — ฟื้นฟูพลังชีวิตเต็มเปี่ยม และเพิ่มความเร็วการฟื้นฟูแดช!', x: target.x, y: 0, z: target.z, color: 0x34d399 };
    }
    if (target.type === 'outpost_fire') {
      return { type: 'campfire', message: 'พักผ่อนที่แคมป์พรานป่า — พลังชีวิตและพลังเวทฟื้นฟูเต็ม 100%!', x: target.x, y: 0, z: target.z, color: 0xfb923c };
    }
    if (target.type === 'forest_chest' && target.ref && !target.ref.opened) {
      target.ref.opened = true;
      return { type: 'chest', message: target.ref.rewardText, x: target.x, y: 0, z: target.z, color: 0x34d399 };
    }
    if (target.type === 'forest_npc' && target.ref) {
      return { type: 'npc', message: target.ref.msg, x: target.x, y: 0, z: target.z, color: 0xa7f3d0 };
    }
    return null;
  }

  function getMinimapData() {
    return {
      chests: forestChests.map((c) => ({ x: c.x, z: c.z, opened: c.opened })),
      npcs: forestNpcs.map((n) => ({ x: n.x, z: n.z })),
      shrine: SHRINE_POS,
      outpostFire: OUTPOST_FIRE_POS,
    };
  }

  function update(dt, elapsed, hero, curLampScale, timePreset) {
    const tId = timePreset ? timePreset.id : 'day';
    const isNight = tId === 'night';

    if (creekWaterMesh && creekWaterMesh.material.map) {
      creekWaterMesh.material.map.offset.x = (elapsed * 0.14) % 1;
    }

    if (shrineCrystal) {
      shrineCrystal.rotation.y += dt * 1.4;
      shrineCrystal.position.y = 2.35 + Math.sin(elapsed * 2.5) * 0.16;
    }

    // พุ่มหญ้าและเฟิร์นโอนเอนตามลมเบาๆ
    for (let i = 0; i < swayFoliage.length; i++) {
      const f = swayFoliage[i];
      f.grp.rotation.z = Math.sin(elapsed * 2.2 + f.phase) * f.amp;
    }

    // ผีเสื้อบินวน (กลางคืนเรืองแสงสีมรกตเหมือนหิ่งห้อยวิญญาณ)
    for (let i = 0; i < butterflies.length; i++) {
      const b = butterflies[i];
      const ang = elapsed * b.spd + b.phase;
      b.sp.position.set(
        b.bx + Math.cos(ang) * b.rad,
        1.15 + Math.sin(ang * 2.4) * 0.45,
        b.bz + Math.sin(ang * 0.85) * b.rad
      );
      const wingFlap = 0.34 + Math.abs(Math.sin(elapsed * 14 + b.phase)) * 0.18;
      b.sp.scale.set(wingFlap, 0.40, 1);
      b.sp.material.color.setHex(isNight ? 0x34d399 : 0xffffff);
    }

    // วงแสงแดด/จันทร์บนพื้น
    const poolColor = isNight ? 0x38bdf8 : tId === 'dusk' ? 0xfdba74 : 0xffe9a3;
    const poolScale = isNight ? 0.55 : tId === 'dusk' ? 0.72 : 1.0;
    for (let i = 0; i < sunPools.length; i++) {
      const sp = sunPools[i];
      sp.mat.color.setHex(poolColor);
      sp.mat.opacity = sp.baseOpacity * poolScale * (0.9 + Math.sin(elapsed * 1.8 + sp.phase) * 0.1);
    }

    for (let i = 0; i < forestChests.length; i++) {
      const c = forestChests[i];
      if (c.opened && c.openProgress < 1) {
        c.openProgress = Math.min(1, c.openProgress + dt * 3.8);
        c.lidPivot.rotation.x = -c.openProgress * 1.65;
        c.glow.material.opacity = Math.sin(c.openProgress * Math.PI) * 0.9;
      }
    }

    for (let i = 0; i < forestNpcs.length; i++) {
      const n = forestNpcs[i];
      n.mesh.position.y = n.baseY + Math.sin(elapsed * 2.4 + n.phase) * 0.025;
      n.bubble.position.y = 2.28 + Math.sin(elapsed * 3.2 + n.phase) * 0.07;
      if (hero) {
        const bs = Math.hypot(hero.x - n.x, hero.z - n.z) <= 3.2 ? 1.15 : 0.86;
        n.bubble.scale.set(bs, bs * 0.67, 1);
      }
    }

    for (let i = 0; i < forestLights.length; i++) {
      const fl = forestLights[i];
      fl.light.intensity = fl.baseIntensity * curLampScale * (1 + Math.sin(elapsed * 4.2 + fl.phase) * 0.06);
    }
    for (let i = 0; i < forestHalos.length; i++) {
      const fh = forestHalos[i];
      const sc = fh.baseScale * (0.85 + curLampScale * 0.22) * (1 + Math.sin(elapsed * 4.2 + fh.phase) * 0.07);
      fh.halo.scale.set(sc, sc, 1);
    }

    const tint = getBiomeTint(tId);
    const bCol = new THREE.Color(tint.beamColor);
    for (let i = 0; i < forestBeams.length; i++) {
      const fb = forestBeams[i];
      fb.mat.color.lerp(bCol, 1 - Math.exp(-3 * dt));
      fb.mat.opacity = fb.baseOpacity * (0.88 + Math.sin(elapsed * 1.6 + fb.phase) * 0.12);
    }

    if (leafPoints) {
      const pos = leafPoints.geometry.attributes.position;
      for (let i = 0; i < leafVel.length; i++) {
        const lv = leafVel[i];
        let y = pos.getY(i) - lv.vy * dt;
        let x = pos.getX(i) + Math.sin(elapsed * lv.sway + lv.phase) * 0.55 * dt;
        if (y < 0.2) y = 9.8;
        pos.setXY(i, x, y);
      }
      pos.needsUpdate = true;
    }

    if (sporePoints) {
      const targetOp = isNight ? 0.98 : 0.55;
      sporePoints.material.opacity += (targetOp - sporePoints.material.opacity) * (1 - Math.exp(-3 * dt));
      const pos = sporePoints.geometry.attributes.position;
      for (let i = 0; i < sporeVel.length; i++) {
        const s = sporeVel[i];
        pos.setXYZ(
          i,
          s.bx + Math.sin(elapsed * s.spd + s.phase) * 1.4,
          s.by + Math.sin(elapsed * s.spd * 1.3 + s.phase) * 0.65,
          s.bz + Math.cos(elapsed * s.spd * 0.8 + s.phase) * 1.4
        );
      }
      pos.needsUpdate = true;
    }
  }

  return {
    EXTENDED_MAX_Z,
    init,
    getColliders: () => forestColliders,
    getElevation,
    getZoneName,
    getBiomeBlend,
    getBiomeTint,
    getInteractableState,
    triggerInteract,
    getMinimapData,
    update,
  };
})();