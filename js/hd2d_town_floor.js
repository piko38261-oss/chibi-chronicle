/**
 * =========================================================================
 * MODULE: HD-2D TOWN FLOOR & COZY OASIS GARDEN (js/hd2d_town_floor.js V1.4)
 * 1. อัปเกรดพื้นหินลานตลาด โรงเตี๊ยม และลานวิหาร (y >= 0.9) เป็นหินทรายแผ่นใหญ่
 * 2. อัปเกรดสวนหญ้าโซนโอเอซิส (y ~ 0) ด้วยหญ้าพิกเซล 128x128 ชุ่มฉ่ำมีใบโคลเวอร์
 * 3. เติมวงดินใต้กองไฟ + แผ่นหินทางเดินในสวน + แปลงดอกไม้และกอเฟิร์นริมรั้ว (60 FPS)
 * =========================================================================
 */
window.HD2DTownFloor = (() => {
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
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.generateMipmaps = false;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function makeRand(seed) {
    let s = seed * 9301 + 49297;
    return () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
  }

  /** 1. เท็กซ์เจอร์แผ่นหินทรายขนาดใหญ่สำหรับลานเมือง (128x128) */
  function createSandstonePlazaTex(seed = 108) {
    const rand = makeRand(seed);
    return makePixelTex(128, 128, (g) => {
      g.fillStyle = '#7c6449';
      g.fillRect(0, 0, 128, 128);

      const stoneTones = [
        { base: '#b89c74', hi: '#cbb088', sh: '#a0845e' },
        { base: '#ad916a', hi: '#c0a47c', sh: '#957a56' },
        { base: '#a38761', hi: '#b69a73', sh: '#8c724e' },
        { base: '#bfa37c', hi: '#d1b790', sh: '#a88c66' },
      ];

      const rowH = 32;
      for (let row = 0; row < 4; row++) {
        const y0 = row * rowH;
        let x = (row % 2 === 0) ? 0 : -16;

        while (x < 128) {
          const w = [32, 32, 48, 32][Math.floor(rand() * 4)];
          const tone = stoneTones[Math.floor(rand() * stoneTones.length)];

          const drawBlock = (bx) => {
            const sx = bx + 1;
            const sy = y0 + 1;
            const bw = w - 2;
            const bh = rowH - 2;

            g.fillStyle = tone.sh;
            g.fillRect(sx, sy, bw, bh);

            g.fillStyle = tone.base;
            g.fillRect(sx, sy, bw - 1, bh - 1);

            g.fillStyle = tone.hi;
            g.fillRect(sx, sy, bw - 2, 1);
            g.fillRect(sx, sy, 1, bh - 2);

            g.fillStyle = '#7c6449';
            g.fillRect(sx, sy, 1, 1);
            g.fillRect(sx + bw - 1, sy, 1, 1);
            g.fillRect(sx, sy + bh - 1, 1, 1);
            g.fillRect(sx + bw - 1, sy + bh - 1, 1, 1);

            for (let k = 0; k < 24; k++) {
              const px = sx + 2 + Math.floor(rand() * Math.max(1, bw - 4));
              const py = sy + 2 + Math.floor(rand() * Math.max(1, bh - 4));
              g.fillStyle = rand() < 0.5 ? tone.hi : tone.sh;
              g.fillRect(px, py, 1, 1);
            }
          };

          drawBlock(x);
          if (x < 0) drawBlock(x + 128);
          if (x + w > 128) drawBlock(x - 128);

          x += w;
        }
      }
    });
  }

  /** 2. เท็กซ์เจอร์พื้นหญ้าสวนโอเอซิสชุ่มฉ่ำ (128x128) */
  function createCozyGardenGrassTex(seed = 204) {
    const rand = makeRand(seed);
    return makePixelTex(128, 128, (g) => {
      g.fillStyle = '#476b25';
      g.fillRect(0, 0, 128, 128);

      // หย่อมหญ้ารับแดดอุ่น & มอสนุ่ม
      for (let i = 0; i < 40; i++) {
        const cx = Math.floor(rand() * 128);
        const cy = Math.floor(rand() * 128);
        const r = 6 + Math.floor(rand() * 12);
        g.fillStyle = rand() < 0.5 ? '#557d2c' : '#3a591d';
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (dx * dx + dy * dy <= r * r && rand() < 0.65) {
              g.fillRect((cx + dx + 128) % 128, (cy + dy + 128) % 128, 1, 1);
            }
          }
        }
      }

      // ใบหญ้าพิกเซลสั้นๆ ทั่วสวน
      const shades = ['#4e7529', '#5c8730', '#6b9938', '#3e611f'];
      for (let i = 0; i < 1500; i++) {
        g.fillStyle = shades[Math.floor(rand() * shades.length)];
        g.fillRect(Math.floor(rand() * 128), Math.floor(rand() * 128), 1, rand() < 0.5 ? 2 : 1);
      }

      // ใบโคลเวอร์ & ดอกเดซี่จิ๋วบนพื้นหญ้า
      for (let i = 0; i < 95; i++) {
        const x = Math.floor(rand() * 126);
        const y = Math.floor(rand() * 126);
        const t = rand();
        if (t < 0.55) {
          g.fillStyle = '#7eb043';
          g.fillRect(x, y, 2, 1);
        } else if (t < 0.80) {
          g.fillStyle = '#fef08a'; // ดอกไม้เหลืองจิ๋ว
          g.fillRect(x, y, 1, 1);
        } else {
          g.fillStyle = '#f8fafc'; // ดอกเดซี่ขาวจิ๋ว
          g.fillRect(x, y, 1, 1);
        }
      }
    });
  }

  /** 3. วงดินอัดแน่นรองใต้กองไฟในสวน (64x64) */
  function createCampfireDirtRingTex() {
    const rand = makeRand(77);
    return makePixelTex(64, 64, (g) => {
      g.clearRect(0, 0, 64, 64);
      for (let y = 2; y < 62; y++) {
        for (let x = 2; x < 62; x++) {
          const d = Math.hypot(x - 32, y - 32) / 28;
          if (d > 1.0) continue;
          if (d > 0.78 && rand() > (1.0 - d) / 0.22) continue;
          const n = rand();
          g.fillStyle = d < 0.35
            ? (n < 0.5 ? '#4a3525' : '#3d2b1e')
            : (n < 0.5 ? '#6e5035' : '#5e432b');
          g.fillRect(x, y, 1, 1);
        }
      }
    });
  }

  /** 4. แผ่นหินทางเดินในสวน (24x24) */
  function createGardenStoneTex() {
    const rand = makeRand(88);
    return makePixelTex(24, 24, (g) => {
      g.clearRect(0, 0, 24, 24);
      for (let y = 2; y < 22; y++) {
        for (let x = 2; x < 22; x++) {
          const d = Math.hypot((x - 12) / 9, (y - 12) / 7.5);
          if (d > 1.0) continue;
          if (d > 0.85) g.fillStyle = '#5c4d3c';
          else g.fillStyle = rand() < 0.5 ? '#9c8f7a' : '#8a7e6a';
          g.fillRect(x, y, 1, 1);
        }
      }
    });
  }

  /** 5. ดอกไม้สวนและกอเฟิร์น (16x16) */
  function createGardenFlowerTex(flowerHex) {
    return makePixelTex(16, 16, (g) => {
      g.clearRect(0, 0, 16, 16);
      const blades = [[3, 15, 7], [6, 15, 9], [9, 15, 9], [12, 15, 7]];
      blades.forEach(([bx, by, h]) => {
        for (let k = 0; k < h; k++) {
          g.fillStyle = k > h - 3 ? '#65a30d' : '#2e5718';
          g.fillRect(bx, by - k, 2, 1);
        }
      });
      if (flowerHex) {
        g.fillStyle = flowerHex;
        g.fillRect(4, 6, 3, 2);
        g.fillRect(9, 5, 3, 2);
        g.fillRect(6, 9, 2, 2);
        g.fillStyle = '#fef9c3';
        g.fillRect(5, 6, 1, 1);
        g.fillRect(10, 5, 1, 1);
      }
    });
  }

  function createSandDriftTex(seed = 55) {
    const rand = makeRand(seed);
    return makePixelTex(64, 64, (g) => {
      g.clearRect(0, 0, 64, 64);
      for (let y = 4; y < 60; y++) {
        for (let x = 4; x < 60; x++) {
          const d = Math.hypot((x - 32) / 26, (y - 32) / 22);
          if (d > 1.0) continue;
          if (rand() < (1.0 - d) * 0.45) {
            g.fillStyle = rand() < 0.5 ? 'rgba(214, 184, 134, 0.30)' : 'rgba(186, 152, 102, 0.22)';
            g.fillRect(x, y, 1, 1);
          }
        }
      }
    });
  }

  const EXCLUDED_GROUPS = new Set([
    'living_world_group',
    'hd2d_octopath_rays',
    'hd2d_soft_clouds',
    'hd2d_emerald_water',
    'hd2d_organic_paths',
    'hd2d_layered_trees',
    'hd2d_town_sand_drifts',
    'hd2d_oasis_garden',
  ]);

  function isExcluded(obj) {
    let p = obj.parent;
    while (p) {
      if (EXCLUDED_GROUPS.has(p.name)) return true;
      p = p.parent;
    }
    return false;
  }

  function isGreenGrassMesh(obj) {
    const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    if (!mat) return false;
    if (mat.color) {
      const c = mat.color;
      if (c.g > c.r * 1.12 && c.g > c.b * 1.12) return true;
    }
    if (mat.map && mat.map.image && mat.map.image.getContext) {
      try {
        const img = mat.map.image;
        const ctx = img.getContext('2d');
        const d = ctx.getImageData(Math.floor(img.width * 0.5), Math.floor(img.height * 0.5), 1, 1).data;
        if (d[1] > d[0] + 10 && d[1] > d[2] + 10) return true;
      } catch (e) { /* ignore */ }
    }
    return false;
  }

  function init(scene) {
    if (!scene) return;

    const baseSandstoneTex = createSandstonePlazaTex(108);
    const gardenGrassTex = createCozyGardenGrassTex(204);
    const box = new THREE.Box3();
    const size = new THREE.Vector3();

    // 1. อัปเกรดพื้นหินลานเมือง (y >= 0.9) และพื้นหญ้าสวนโอเอซิส (y < 0.5, z ~ 11..27)
    scene.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry || !obj.visible || !obj.material) return;
      if (obj.userData && (obj.userData.isHD2DPath || obj.userData.isHD2DWater || obj.userData.isHD2DTreePart)) return;
      if (isExcluded(obj)) return;

      const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
      if (!mat || mat.transparent || mat.depthWrite === false || mat.isMeshBasicMaterial) return;

      obj.geometry.computeBoundingBox();
      if (!obj.geometry.boundingBox) return;
      box.copy(obj.geometry.boundingBox).applyMatrix4(obj.matrixWorld);
      box.getSize(size);

      const centerZ = (box.min.z + box.max.z) * 0.5;
      if (centerZ > 27.5) return;

      // กรณี A: พื้นหญ้าสวนโอเอซิสระดับล่าง (y ~ 0, z ~ 11..27)
      if (box.max.y >= -0.3 && box.max.y <= 0.45 && centerZ >= 11.0 && size.x >= 4.0 && size.z >= 4.0 && isGreenGrassMesh(obj)) {
        const gTex = gardenGrassTex.clone();
        gTex.needsUpdate = true;
        gTex.repeat.set(Math.max(1, size.x / 4.0), Math.max(1, size.z / 4.0));
        const newMat = mat.clone();
        newMat.map = gTex;
        if (newMat.color) newMat.color.setHex(0xffffff);
        newMat.roughness = 0.95;
        newMat.needsUpdate = true;
        obj.material = newMat;
        return;
      }

      // กรณี B: พื้นหินลานตลาด โรงเตี๊ยม และลานวิหาร (y >= 0.9 .. 3.6)
      if (box.max.y < 0.9 || box.max.y > 3.6) return;
      if (size.x < 9.5 || size.z < 9.5 || size.y > 4.2) return;
      if (mat.color && (mat.color.b > mat.color.r * 1.15 || (mat.color.g > mat.color.r * 1.15 && mat.color.g > mat.color.b * 1.15))) return;

      const tex = baseSandstoneTex.clone();
      tex.needsUpdate = true;
      tex.repeat.set(Math.max(1, size.x / 5.5), Math.max(1, size.z / 5.5));

      const makeFloorMat = (origMat) => {
        const m = origMat.clone();
        m.map = tex;
        if (m.color) m.color.setHex(0xffffff);
        m.roughness = 0.92;
        m.metalness = 0.02;
        m.needsUpdate = true;
        return m;
      };

      if (Array.isArray(obj.material)) {
        const mats = obj.material.slice();
        if (mats[2] && !mats[2].transparent) mats[2] = makeFloorMat(mats[2]);
        obj.material = mats;
      } else {
        obj.material = makeFloorMat(obj.material);
      }
    });

    // 2. คราบทรายพัดผ่านบนลานตลาดหลัก
    const driftGrp = new THREE.Group();
    driftGrp.name = 'hd2d_town_sand_drifts';
    scene.add(driftGrp);

    const driftTex = createSandDriftTex(55);
    const driftMat = new THREE.MeshStandardMaterial({
      map: driftTex, transparent: true, depthWrite: false, roughness: 0.96,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
    [
      [-6.5, 1.62,  4.5, 5.2, 4.0],
      [ 5.8, 1.62, -3.2, 4.8, 3.8],
      [-2.2, 1.62,  8.5, 5.5, 3.6],
      [ 8.2, 1.62,  6.4, 4.4, 3.8],
    ].forEach(([x, y, z, w, h], i) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), driftMat);
      m.rotation.x = -Math.PI * 0.5;
      m.rotation.z = i * 0.85;
      m.position.set(x, y, z);
      m.receiveShadow = true;
      driftGrp.add(m);
    });

    // 3. แต่งสวนโอเอซิสให้น่าอยู่ (วงดินกองไฟ + หินทางเดิน + แปลงดอกไม้ริมรั้ว)
    const gardenGrp = new THREE.Group();
    gardenGrp.name = 'hd2d_oasis_garden';
    scene.add(gardenGrp);

    // 3.1 วงดินอัดแน่นรองใต้กองไฟ (x ~ -11.5, z ~ 19.2)
    const campDirtMat = new THREE.MeshStandardMaterial({
      map: createCampfireDirtRingTex(),
      alphaTest: 0.45,
      roughness: 0.96,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    const campDirt = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 4.8), campDirtMat);
    campDirt.rotation.x = -Math.PI * 0.5;
    campDirt.position.set(-11.8, 0.024, 19.2);
    campDirt.receiveShadow = true;
    gardenGrp.add(campDirt);

    // 3.2 แผ่นหินทางเดินในสวนเชื่อมกองไฟ -> ทางเดินหลัก
    const stoneMat = new THREE.MeshStandardMaterial({
      map: createGardenStoneTex(),
      alphaTest: 0.45,
      roughness: 0.92,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    });
    const stoneGeo = new THREE.PlaneGeometry(0.95, 0.82);
    [
      [-15.2, 16.5], [-13.8, 17.0], [-12.4, 17.4],
      [-9.8, 18.6],  [-8.4, 18.2],  [-16.6, 15.8],
      [-14.5, 19.6], [-15.8, 20.4],
    ].forEach(([sx, sz], i) => {
      const st = new THREE.Mesh(stoneGeo, stoneMat);
      st.rotation.x = -Math.PI * 0.5;
      st.rotation.z = ((i % 3) - 1) * 0.18;
      st.position.set(sx, 0.032, sz);
      st.receiveShadow = true;
      gardenGrp.add(st);
    });

    // 3.3 แปลงดอกไม้หลากสีและกอหญ้าตามแนวรั้วไม้และขอบสวน
    const flwMats = [
      new THREE.MeshStandardMaterial({ map: createGardenFlowerTex('#facc15'), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ map: createGardenFlowerTex('#f472b6'), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ map: createGardenFlowerTex('#f8fafc'), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ map: createGardenFlowerTex(null),      alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9 }),
    ];
    const tuftGeo = new THREE.PlaneGeometry(0.75, 0.65);
    tuftGeo.translate(0, 0.30, 0);

    const flowerSpots = [
      // แนวริมรั้วไม้ด้านบน
      [-20.2, 14.2], [-18.8, 14.3], [-17.4, 14.2], [-16.0, 14.3],
      [-14.4, 14.2], [-13.0, 14.4], [-11.5, 14.2],
      // รอบพุ่มไม้และมุมสวนด้านซ้าย-ล่าง
      [-21.2, 16.5], [-20.5, 18.2], [-19.4, 20.8], [-17.8, 21.5],
      [-16.2, 22.0], [-14.2, 22.2], [-11.2, 22.0], [-9.6, 21.4],
      [-18.2, 17.4], [-16.4, 18.6],
    ];
    flowerSpots.forEach(([fx, fz], i) => {
      const mat = flwMats[i % flwMats.length];
      const g = new THREE.Group();
      g.position.set(fx, 0.02, fz);
      g.scale.setScalar(0.85 + (i % 3) * 0.14);
      const p1 = new THREE.Mesh(tuftGeo, mat);
      p1.rotation.y = i * 0.7;
      const p2 = new THREE.Mesh(tuftGeo, mat);
      p2.rotation.y = p1.rotation.y + Math.PI * 0.5;
      g.add(p1, p2);
      gardenGrp.add(g);
    });
  }

  return { init };
})();