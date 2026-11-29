/**
 * =========================================================================
 * MODULE: HD-2D FOREST FLOOR, ORGANIC PATHWAYS & ROADSIDE FOLIAGE
 * (js/hd2d_paths.js — V2.2: Opaque Alpha-Cutout so God Rays blend over paths)
 * 1. พื้นหญ้าป่าพิกเซล 128x128 ละเอียด (หญ้าหลายเฉด + มอส + ใบไม้แห้ง + โคลเวอร์)
 * 2. เคลียร์ต้นหญ้า/ดอกไม้เดิมที่โผล่กลางถนนออกอัตโนมัติ
 * 3. ใช้ Opaque Alpha-Cutout + แยกความสูง Y -> แสงรำไรสาดทับถนนได้และไม่กระพริบ
 * 4. เติมกอเฟิร์นและดอกไม้ป่าพิกเซลเฉพาะริมทางและพื้นที่โล่ง (60 FPS)
 * =========================================================================
 */
window.HD2DPaths = (() => {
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

  function makeRand(seed) {
    let s = seed * 9301 + 49297;
    return () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
  }

  /** เช็กว่าพิกัด (x, z) อยู่บนแนวถนนในป่าหรือไม่ */
  function isOnRoad(x, z, pad = 0) {
    if (z >= 27.2 && z <= 49.0 && Math.abs(x) <= 3.35 + pad) return true;
    if (z >= 57.0 && z <= 66.0 && Math.abs(x) <= 3.25 + pad) return true;
    if (x >= 2.5 && x <= 14.2 && Math.abs(z - 42.2) <= 2.15 + pad) return true;
    if (x >= -13.6 && x <= -2.5 && Math.abs(z - 42.0) <= 2.15 + pad) return true;
    if (z > 49.0 && z < 57.0) return true;
    return false;
  }

  /** 1. เท็กซ์เจอร์พื้นหญ้าป่าพิกเซล 128x128 */
  function createRichForestFloorTex(seed = 19) {
    const rand = makeRand(seed);
    return makePixelTex(128, 128, (g) => {
      g.fillStyle = '#2d4619';
      g.fillRect(0, 0, 128, 128);

      for (let i = 0; i < 48; i++) {
        const cx = Math.floor(rand() * 128);
        const cy = Math.floor(rand() * 128);
        const r = 6 + Math.floor(rand() * 14);
        g.fillStyle = rand() < 0.5 ? '#243a14' : '#37541e';
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (dx * dx + dy * dy <= r * r && rand() < 0.68) {
              g.fillRect((cx + dx + 128) % 128, (cy + dy + 128) % 128, 1, 1);
            }
          }
        }
      }

      const grassShades = ['#324d1b', '#3d5e21', '#486e26', '#263d15', '#527a2b'];
      for (let i = 0; i < 1600; i++) {
        const x = Math.floor(rand() * 128);
        const y = Math.floor(rand() * 128);
        g.fillStyle = grassShades[Math.floor(rand() * grassShades.length)];
        g.fillRect(x, y, 1, rand() < 0.5 ? 2 : 1);
      }

      for (let i = 0; i < 140; i++) {
        const x = Math.floor(rand() * 126);
        const y = Math.floor(rand() * 126);
        const t = rand();
        if (t < 0.45) {
          g.fillStyle = '#658f32';
          g.fillRect(x, y, 2, 1);
        } else if (t < 0.78) {
          g.fillStyle = '#754d26';
          g.fillRect(x, y, 2, 1);
        } else if (t < 0.92) {
          g.fillStyle = '#d4b44a';
          g.fillRect(x, y, 1, 1);
        } else {
          g.fillStyle = '#e2e8f0';
          g.fillRect(x, y, 1, 1);
        }
      }
    });
  }

  /** 2. ทางเดินดินป่าธรรมชาติขอบหยักฟุ้ง (64x64) */
  function createForestTrailTex(seed = 7) {
    const rand = makeRand(seed);
    return makePixelTex(64, 64, (g) => {
      g.clearRect(0, 0, 64, 64);

      const dirtPalette = ['#5b3c23', '#694629', '#775131', '#825b38', '#4d321c'];
      const pebblePalette = ['#8a7f6d', '#706758', '#9c907c'];
      const mossPalette = ['#38541c', '#466823', '#294014'];

      for (let y = 0; y < 64; y++) {
        const waveL = Math.sin((y / 64) * Math.PI * 2) * 3.0 + Math.sin((y / 64) * Math.PI * 4 + 1.2) * 1.8;
        const waveR = Math.cos((y / 64) * Math.PI * 2 + 0.7) * 3.0 + Math.sin((y / 64) * Math.PI * 4) * 1.8;
        const leftEdge = 9 + waveL;
        const rightEdge = 55 + waveR;

        for (let x = 0; x < 64; x++) {
          const edgeDist = Math.min(x - leftEdge, rightEdge - x);
          if (edgeDist < -2) continue;

          if (edgeDist < 4) {
            const keepChance = (edgeDist + 2) / 6.0;
            if (rand() > keepChance) continue;
            g.fillStyle = rand() < 0.42
              ? mossPalette[Math.floor(rand() * mossPalette.length)]
              : '#4a301b';
            g.fillRect(x, y, 1, 1);
            continue;
          }

          const centerDist = Math.abs(x - 32) / 24;
          const n = rand();
          let col;
          if (centerDist < 0.45) {
            col = n < 0.35 ? dirtPalette[3] : n < 0.75 ? dirtPalette[2] : dirtPalette[1];
          } else if (centerDist < 0.78) {
            col = n < 0.40 ? dirtPalette[2] : n < 0.82 ? dirtPalette[1] : dirtPalette[0];
          } else {
            col = n < 0.45 ? dirtPalette[0] : n < 0.80 ? dirtPalette[4] : dirtPalette[1];
          }

          if (n > 0.968) {
            col = pebblePalette[Math.floor(rand() * pebblePalette.length)];
          } else if (n < 0.032 && edgeDist < 10) {
            col = mossPalette[Math.floor(rand() * mossPalette.length)];
          }

          g.fillStyle = col;
          g.fillRect(x, y, 1, 1);
        }
      }

      for (let i = 0; i < 20; i++) {
        const px = 14 + Math.floor(rand() * 36);
        const py = Math.floor(rand() * 62);
        const isLeaf = rand() < 0.35;
        g.fillStyle = isLeaf ? '#8c550a' : '#786f60';
        g.fillRect(px, py, 2, 1);
      }
    });
  }

  /** 3. แผ่นหินปูทางแบนฝังดิน (32x32) */
  function createEmbeddedFlagstoneTex(variant = 0) {
    const rand = makeRand(41 + variant * 23);
    return makePixelTex(32, 32, (g) => {
      g.clearRect(0, 0, 32, 32);

      const stones = variant === 0
        ? [
            { x: 15, y: 16, rx: 10.5, ry: 7.2 },
            { x: 25, y: 21, rx: 4.0,  ry: 3.0 },
          ]
        : [
            { x: 16, y: 15, rx: 9.5,  ry: 8.0 },
            { x: 7,  y: 20, rx: 3.8,  ry: 3.0 },
          ];

      stones.forEach((st) => {
        for (let y = 2; y < 30; y++) {
          for (let x = 2; x < 30; x++) {
            const nx = (x - st.x) / st.rx;
            const ny = (y - st.y) / st.ry;
            const wobble = Math.sin(Math.atan2(ny, nx) * 5 + variant) * 0.08;
            const d = Math.hypot(nx, ny) + wobble;
            if (d > 1.0) continue;

            if (d > 0.86) {
              if (rand() < 0.35) continue;
              g.fillStyle = '#4f3b28';
            } else if (d > 0.72) {
              g.fillStyle = rand() < 0.25 ? '#4c5933' : '#5e5548';
            } else {
              const n = rand();
              if (ny < -0.25 && n > 0.45) g.fillStyle = '#857b6a';
              else if (n > 0.35) g.fillStyle = '#736a5b';
              else g.fillStyle = '#635b4e';
            }
            g.fillRect(x, y, 1, 1);
          }
        }
      });

      g.fillStyle = '#52493d';
      g.fillRect(13, 14, 5, 1);
      g.fillRect(17, 15, 2, 1);

      for (let i = 0; i < 6; i++) {
        const mx = 10 + Math.floor(rand() * 12);
        const my = 11 + Math.floor(rand() * 10);
        g.fillStyle = '#3f5922';
        g.fillRect(mx, my, 2, 1);
      }
    });
  }

  /** 4. รอยต่อหินโบราณหน้าประตู South City Gate (โทนอุ่นละมุน ไม่เป็นขีดดำตอนซูมออก) */
  function createGateTransitionTex() {
    const rand = makeRand(99);
    return makePixelTex(64, 64, (g) => {
      g.clearRect(0, 0, 64, 64);

      const rows = 8;
      const rowH = 8;
      for (let r = 0; r < rows; r++) {
        const y0 = r * rowH;
        const fadeOut = r / rows;
        const offset = (r % 2) * 8;
        for (let bx = -8 + offset; bx < 64; bx += 16) {
          if (rand() < fadeOut * 0.75) continue;
          const bw = 13 - Math.floor(rand() * 2);
          const bh = 6;
          const sx = Math.max(2, bx + 1);
          const sy = y0 + 1;

          // ขอบอิฐโทนน้ำตาลอุ่น (กลืนกับดิน ไม่ดำแข็ง)
          g.fillStyle = '#6b5338';
          g.fillRect(sx, sy, bw, bh);

          g.fillStyle = rand() < 0.5 ? '#967f5e' : '#877153';
          g.fillRect(sx + 1, sy + 1, bw - 2, bh - 2);

          g.fillStyle = '#ad9673';
          g.fillRect(sx + 1, sy + 1, bw - 3, 1);

          if (r >= 3 && rand() < 0.45) {
            g.fillStyle = '#486824';
            g.fillRect(sx + 2, sy + bh - 1, 3, 1);
          }
        }
      }
    });
  }

  /** 5. เท็กซ์เจอร์กอเฟิร์นและดอกไม้ป่าพิกเซลสำหรับเติมริมทาง */
  function createRoadsideFoliageTex(type = 'fern') {
    return makePixelTex(16, 16, (g) => {
      g.clearRect(0, 0, 16, 16);
      if (type === 'fern') {
        const fronds = [
          [7, 15, -1, 10], [8, 15, 1, 10], [7, 15, -2, 7], [8, 15, 2, 7], [7, 15, 0, 12],
        ];
        fronds.forEach(([sx, sy, dir, len]) => {
          for (let k = 0; k < len; k++) {
            const x = Math.round(sx + dir * (k * 0.48));
            const y = sy - k;
            g.fillStyle = k > len - 3 ? '#7cb32b' : k > 3 ? '#3e6b1e' : '#1e3a12';
            g.fillRect(x, y, 2, 1);
          }
        });
      } else {
        const blades = [[3, 15, 8], [6, 15, 10], [9, 15, 9], [12, 15, 7]];
        blades.forEach(([bx, by, h]) => {
          for (let k = 0; k < h; k++) {
            g.fillStyle = k > h - 3 ? '#5a8f28' : '#264616';
            g.fillRect(bx, by - k, 1, 1);
          }
        });
        const flowerCol = type === 'flower_yellow' ? '#facc15' : '#f8fafc';
        g.fillStyle = flowerCol;
        g.fillRect(5, 5, 2, 2);
        g.fillRect(9, 6, 2, 2);
        g.fillRect(3, 8, 2, 1);
      }
    });
  }

  function isOldForestSteppingStone(obj) {
    if (!obj.isMesh || !obj.geometry || !obj.visible) return false;
    if (obj.userData && obj.userData.isHD2DPath) return false;

    const wp = new THREE.Vector3();
    obj.getWorldPosition(wp);
    if (wp.z < 27.5 || wp.z > 68) return false;
    if (wp.z > 48.0 && wp.z < 58.0 && Math.abs(wp.x) < 4.5) return false;
    if (wp.y < -0.15 || wp.y > 0.28) return false;

    obj.geometry.computeBoundingBox();
    const bb = obj.geometry.boundingBox;
    if (!bb) return false;
    const size = new THREE.Vector3();
    bb.getSize(size);
    size.multiply(obj.scale);

    return size.y < 0.25 && size.x >= 0.45 && size.x <= 2.4 && size.z >= 0.45 && size.z <= 2.4;
  }

  function clearRoadWeeds(scene) {
    const wp = new THREE.Vector3();
    const size = new THREE.Vector3();

    scene.traverse((obj) => {
      if (!obj.isMesh || !obj.visible || !obj.geometry) return;
      if (obj.userData && (obj.userData.isHD2DPath || obj.userData.isHD2DTreePart)) return;

      let p = obj.parent;
      while (p) {
        if (p.name === 'hd2d_organic_paths' || p.name === 'hd2d_layered_trees') return;
        p = p.parent;
      }

      obj.getWorldPosition(wp);
      if (wp.z < 27.5 || wp.z > 66.0) return;
      if (wp.y < -0.1 || wp.y > 0.85) return;
      if (!isOnRoad(wp.x, wp.z, -0.15)) return;

      obj.geometry.computeBoundingBox();
      if (!obj.geometry.boundingBox) return;
      obj.geometry.boundingBox.getSize(size);
      size.multiply(obj.scale);

      if (size.x > 1.05 || size.y > 1.05 || size.z > 1.05) return;
      if (size.y < 0.08) return;

      const mat = obj.material;
      if (mat && mat.color) {
        const c = mat.color;
        const isFoliageColor = (c.g > 0.25 && c.g >= c.r * 0.85) || (c.r > 0.7 && c.g > 0.65);
        if (isFoliageColor) obj.visible = false;
      } else if (mat && mat.alphaTest > 0) {
        obj.visible = false;
      }
    });
  }

  function init(scene) {
    if (!scene) return;

    const pathRoot = new THREE.Group();
    pathRoot.name = 'hd2d_organic_paths';
    scene.add(pathRoot);

    // 1. พื้นหญ้าป่าพิกเซล (Layer 1: y = 0.015 — Opaque)
    const floorTex = createRichForestFloorTex(19);
    floorTex.wrapS = THREE.RepeatWrapping;
    floorTex.wrapT = THREE.RepeatWrapping;
    floorTex.repeat.set(9, 7);

    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.96,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    const floorNorth = new THREE.Mesh(new THREE.PlaneGeometry(54, 21.8), floorMat);
    floorNorth.userData.isHD2DPath = true;
    floorNorth.rotation.x = -Math.PI * 0.5;
    floorNorth.position.set(0, 0.015, 38.4);
    floorNorth.receiveShadow = true;
    pathRoot.add(floorNorth);

    const floorSouth = new THREE.Mesh(new THREE.PlaneGeometry(54, 15.5), floorMat);
    floorSouth.userData.isHD2DPath = true;
    floorSouth.rotation.x = -Math.PI * 0.5;
    floorSouth.position.set(0, 0.015, 64.5);
    floorSouth.receiveShadow = true;
    pathRoot.add(floorSouth);

    // 2. เคลียร์หญ้ากลางถนน + ซ่อนแผ่นหินสี่เหลี่ยมเดิม
    clearRoadWeeds(scene);
    scene.traverse((obj) => {
      if (isOldForestSteppingStone(obj)) obj.visible = false;
    });

    // 3. ทางเดินดินป่า (ใช้ Opaque Alpha-Cutout -> ไม่บัง God Rays + แยกความสูง Y กันกระพริบ)
    const trailTex = createForestTrailTex(7);
    trailTex.wrapS = THREE.ClampToEdgeWrapping;
    trailTex.wrapT = THREE.RepeatWrapping;

    const flagTexA = createEmbeddedFlagstoneTex(0);
    const flagTexB = createEmbeddedFlagstoneTex(1);
    const gateTex = createGateTransitionTex();

    const makeOpaqueCutoutMat = (tex, repeatY = 1, polyFactor = -2) => {
      const t = repeatY > 1 ? tex.clone() : tex;
      if (repeatY > 1) {
        t.needsUpdate = true;
        t.repeat.set(1, repeatY);
      }
      return new THREE.MeshStandardMaterial({
        map: t,
        transparent: false,
        alphaTest: 0.45,
        depthWrite: true,
        roughness: 0.95,
        metalness: 0.0,
        polygonOffset: true,
        polygonOffsetFactor: polyFactor,
        polygonOffsetUnits: polyFactor,
      });
    };

    const trailSegments = [
      // ทางแยกซ้าย-ขวา (Layer 2: y = 0.028)
      { x: 7.8,  z: 42.2, w: 4.8, len: 12.0, rotY: Math.PI * 0.5, repY: 1.9, y: 0.028, pf: -2 },
      { x: -7.5, z: 42.0, w: 4.8, len: 11.5, rotY: Math.PI * 0.5, repY: 1.8, y: 0.028, pf: -2 },
      // เส้นทางหลักแนวตั้ง (Layer 3: y = 0.042 — อยู่เหนือทางแยกไม่ตีกัน)
      { x: 0.0,  z: 38.2, w: 7.4, len: 21.6, rotY: 0, repY: 3.4, y: 0.042, pf: -3 },
      { x: 0.0,  z: 61.4, w: 7.2, len: 9.2,  rotY: 0, repY: 1.5, y: 0.042, pf: -3 },
    ];

    trailSegments.forEach((seg) => {
      const mat = makeOpaqueCutoutMat(trailTex, seg.repY, seg.pf);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(seg.w, seg.len), mat);
      m.userData.isHD2DPath = true;
      m.rotation.x = -Math.PI * 0.5;
      m.rotation.z = seg.rotY;
      m.position.set(seg.x, seg.y, seg.z);
      m.receiveShadow = true;
      pathRoot.add(m);
    });

    // รอยต่อหินโบราณหน้าประตู (Layer 4: y = 0.054)
    const gateMat = makeOpaqueCutoutMat(gateTex, 1, -4);
    const gateBlend = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 4.6), gateMat);
    gateBlend.userData.isHD2DPath = true;
    gateBlend.rotation.x = -Math.PI * 0.5;
    gateBlend.position.set(0, 0.054, 28.4);
    gateBlend.receiveShadow = true;
    pathRoot.add(gateBlend);

    // 4. หินปูทางแบนฝังดิน (Layer 5: y = 0.064)
    const flagMatA = makeOpaqueCutoutMat(flagTexA, 1, -5);
    const flagMatB = makeOpaqueCutoutMat(flagTexB, 1, -5);
    const flagGeo = new THREE.PlaneGeometry(1, 1);

    const steppingStones = [
      [-1.0, 31.6, 1.35], [1.1,  34.2, 1.25], [-0.9, 36.8, 1.40],
      [0.9,  39.5, 1.30], [-1.1, 42.4, 1.35], [1.0,  45.2, 1.30],
      [-0.6, 47.4, 1.40],
      [0.8,  59.2, 1.35], [-0.9, 61.8, 1.30], [0.5,  64.0, 1.25],
      [4.6,  42.0, 1.20], [8.2,  42.5, 1.25], [11.2, 41.9, 1.20],
      [-4.8, 41.8, 1.20], [-8.4, 42.2, 1.25],
    ];

    steppingStones.forEach(([sx, sz, sc], i) => {
      const m = new THREE.Mesh(flagGeo, i % 2 === 0 ? flagMatA : flagMatB);
      m.userData.isHD2DPath = true;
      m.rotation.x = -Math.PI * 0.5;
      m.rotation.z = ((i % 5) - 2) * 0.12;
      m.scale.set(sc, sc, 1);
      m.position.set(sx, 0.064, sz);
      m.receiveShadow = true;
      pathRoot.add(m);
    });

    // 5. กอเฟิร์นและดอกไม้ป่าพิกเซลเฉพาะริมทางและพื้นที่โล่ง
    const fernMat = new THREE.MeshStandardMaterial({
      map: createRoadsideFoliageTex('fern'),
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.92,
    });
    const flwYMat = new THREE.MeshStandardMaterial({
      map: createRoadsideFoliageTex('flower_yellow'),
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.90,
    });
    const flwWMat = new THREE.MeshStandardMaterial({
      map: createRoadsideFoliageTex('flower_white'),
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.90,
    });

    const tuftGeo = new THREE.PlaneGeometry(0.82, 0.72);
    tuftGeo.translate(0, 0.34, 0);
    const rand = makeRand(2026);
    const mats = [fernMat, fernMat, flwYMat, flwWMat];

    for (let i = 0; i < 64; i++) {
      const fx = (rand() - 0.5) * 32.0;
      const fz = 29.0 + rand() * 36.5;
      if (isOnRoad(fx, fz, 0.55)) continue;

      const mat = mats[i % mats.length];
      const grp = new THREE.Group();
      grp.position.set(fx, 0.02, fz);
      const sc = 0.78 + rand() * 0.45;
      grp.scale.setScalar(sc);

      const p1 = new THREE.Mesh(tuftGeo, mat);
      p1.userData.isHD2DPath = true;
      p1.rotation.y = rand() * Math.PI;
      const p2 = new THREE.Mesh(tuftGeo, mat);
      p2.userData.isHD2DPath = true;
      p2.rotation.y = p1.rotation.y + Math.PI * 0.5;

      grp.add(p1, p2);
      pathRoot.add(grp);
    }
  }

  return { init };
})();