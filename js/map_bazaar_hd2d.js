/**
 * =========================================================================
 * MODULE: LIVING HD-2D GOLDEN BAZAAR (V2.2 — MOBILE PERFORMANCE OPTIMIZED)
 * - ขยายพื้นที่เมืองฝั่งซ้าย-ขวา (BOUNDS ±33.5) พร้อมจัดผังและกรอบชนใหม่ไม่ทับซ้อน
 * - อัปเกรดอาคารเป็นบ้านไม้โครงปูนหลังคากระเบื้อง + หน้าต่างเรืองแสงอุ่น
 * - อัปเกรดหลังคาโรงเตี๊ยมเป็นทรงจั่วสองด้าน + หน้าต่างห้องใต้หลังคา (Dormer)
 * - อัปเกรดธงพิธีสีแดงขลิบทอง + ต้นไม้ใบส้ม-แดง (Autumn) + สนไซเปรส + กระถางคบเพลิง
 * - เพิ่มโหมดประหยัดทรัพยากรบนมือถืออัตโนมัติ (ลด pixelRatio, ปิดเงา, ลดพาร์ติเคิล)
 * - เชื่อมต่อ js/biome_forest.js ไร้รอยต่อ, Day/Dusk/Night [T], โต้ตอบ [F]
 * =========================================================================
 */
window.BazaarHD2DMap = (() => {
  const BOUNDS = { minX: -33.5, maxX: 33.5, minZ: -29.2, maxZ: 25.5 };
  const DUNGEON_PORTAL = { x: 0, y: 3.2, z: -29.4, triggerRadius: 4.8 };
  const campfirePos = { x: -12.0, y: 0.0, z: 19.2 };
  const pedestalPos = { x: 0.0, y: 1.6, z: 6.2 };

  const TIME_PRESETS = [
    {
      id: 'day', nameTh: 'กลางวัน (GOLDEN DAY)', icon: '☀',
      bg: 0x1a1109, fogDensity: 0.017, exposure: 0.94,
      hemiSky: 0xffcf88, hemiGround: 0x2e1c10, hemiInt: 0.46,
      sunCol: 0xffc675, sunInt: 1.18, fillCol: 0x8bb4d9, fillInt: 0.24,
      lampScale: 0.85, beamColor: 0xffd478, beamOpacity: 0.85, fireflyOpacity: 0.0,
    },
    {
      id: 'dusk', nameTh: 'ยามเย็น (AMBER DUSK)', icon: '🌇',
      bg: 0x1c0d14, fogDensity: 0.020, exposure: 0.92,
      hemiSky: 0xff8c5a, hemiGround: 0x24101c, hemiInt: 0.40,
      sunCol: 0xff7b42, sunInt: 0.92, fillCol: 0x6b5fa8, fillInt: 0.28,
      lampScale: 1.25, beamColor: 0xff9a52, beamOpacity: 0.72, fireflyOpacity: 0.45,
    },
    {
      id: 'night', nameTh: 'กลางคืน (MOONLIT NIGHT)', icon: '🌙',
      bg: 0x090c1a, fogDensity: 0.023, exposure: 0.95,
      hemiSky: 0x6085d8, hemiGround: 0x0d1124, hemiInt: 0.36,
      sunCol: 0x7ba4f7, sunInt: 0.56, fillCol: 0x3b4d8a, fillInt: 0.32,
      lampScale: 1.65, beamColor: 0x7cc4ff, beamOpacity: 0.92, fireflyOpacity: 0.95,
    },
  ];

  const BASE_COLLIDERS = [
    // กำแพงกั้นต่างระดับทิศใต้ & เหนือ (ขยายคลุมพื้นที่ใหม่)
    { minX: -38.0, maxX: -6.5,  minZ: 9.8,   maxZ: 12.8,  label: 'south_wall_left' },
    { minX: 6.5,   maxX: 38.0,  minZ: 9.8,   maxZ: 12.8,  label: 'south_wall_right' },
    { minX: -38.0, maxX: -23.0, minZ: -14.8, maxZ: -11.8, label: 'north_wall_fl' },
    { minX: -18.0, maxX: -7.5,  minZ: -14.8, maxZ: -11.8, label: 'north_wall_ml' },
    { minX: 7.5,   maxX: 18.0,  minZ: -14.8, maxZ: -11.8, label: 'north_wall_mr' },
    { minX: 23.0,  maxX: 38.0,  minZ: -14.8, maxZ: -11.8, label: 'north_wall_fr' },

    // กำแพงต่างระดับซ้าย-ขวา
    { minX: -16.8, maxX: -13.8, minZ: 6.5,   maxZ: 10.2,  label: 'west_wall_s' },
    { minX: -16.8, maxX: -13.8, minZ: -4.0,  maxZ: 2.0,   label: 'west_wall_m' },
    { minX: -16.8, maxX: -13.8, minZ: -12.2, maxZ: -8.5,  label: 'west_wall_n' },
    { minX: 13.8,  maxX: 16.8,  minZ: 6.5,   maxZ: 10.2,  label: 'east_wall_s' },
    { minX: 13.8,  maxX: 16.8,  minZ: -4.0,  maxZ: 2.0,   label: 'east_wall_m' },
    { minX: 13.8,  maxX: 16.8,  minZ: -12.2, maxZ: -8.5,  label: 'east_wall_n' },

    // แผงลอย เกวียนพ่อค้า แท่นบันทึก
    { minX: -13.0, maxX: -9.8,  minZ: -1.4,  maxZ: 1.8,   label: 'stall_lf' },
    { minX: 9.8,   maxX: 13.0,  minZ: -1.4,  maxZ: 1.8,   label: 'stall_rf' },
    { minX: -13.0, maxX: -9.8,  minZ: -11.6, maxZ: -8.6,  label: 'stall_lb' },
    { minX: 9.8,   maxX: 13.0,  minZ: -11.6, maxZ: -8.6,  label: 'stall_rb' },
    { minX: -10.8, maxX: -6.8,  minZ: -6.5,  maxZ: -3.7,  label: 'merchant_wagon' },
    { minX: -0.7,  maxX: 0.7,   minZ: 5.5,   maxZ: 6.9,   label: 'save_pedestal' },

    // อาคารโรงเตี๊ยมฝั่งตะวันตก + บ้านชาวเมืองทิศตะวันตกเฉียงใต้
    { minX: -36.0, maxX: -26.5, minZ: -9.5,  maxZ: 4.5,   label: 'west_tavern' },
    { minX: -35.5, maxX: -27.5, minZ: 5.6,   maxZ: 10.2,  label: 'west_cottage' },

    // อาคารโรงตีเหล็กฝั่งตะวันออก + บ้านพ่อค้าทิศตะวันออกเฉียงใต้ + เตาหลอม
    { minX: 26.5,  maxX: 36.0,  minZ: -9.5,  maxZ: 5.5,   label: 'east_building' },
    { minX: 27.5,  maxX: 35.5,  minZ: 5.8,   maxZ: 10.2,  label: 'east_cottage' },
    { minX: 23.2,  maxX: 26.4,  minZ: -7.0,  maxZ: -4.0,  label: 'blacksmith_forge' },

    // บึงน้ำโอเอซิส (เว้นช่องสะพานตรงกลาง) + กองไฟ + เสา
    { minX: -7.9,  maxX: -2.35, minZ: 16.5,  maxZ: 22.1,  label: 'oasis_pond_l' },
    { minX: 2.35,  maxX: 7.9,   minZ: 16.5,  maxZ: 22.1,  label: 'oasis_pond_r' },
    { minX: -13.1, maxX: -10.9, minZ: 18.1,  maxZ: 20.3,  label: 'campfire_pit' },
    { minX: 11.8,  maxX: 14.2,  minZ: 18.0,  maxZ: 20.4,  label: 'south_pillar_r' },

    // เสาคบเพลิงลานประลอง & เสาประตูดันเจี้ยน
    { minX: -12.3, maxX: -10.7, minZ: -19.3, maxZ: -17.7, label: 'arena_sw' },
    { minX: 10.7,  maxX: 12.3,  minZ: -19.3, maxZ: -17.7, label: 'arena_se' },
    { minX: -12.3, maxX: -10.7, minZ: -27.0, maxZ: -25.4, label: 'arena_nw' },
    { minX: 10.7,  maxX: 12.3,  minZ: -27.0, maxZ: -25.4, label: 'arena_ne' },
    { minX: -8.6,  maxX: -5.4,  minZ: -32.4, maxZ: -28.6, label: 'gate_l' },
    { minX: 5.4,   maxX: 8.6,   minZ: -32.4, maxZ: -28.6, label: 'gate_r' },
  ];

  const CAMERA_PRESETS = [
    { name: 'HD-2D DIORAMA (WIDE)', fov: 31, offsetY: 9.6,  offsetZ: 16.2, lookY: 1.0, lookZ: -1.6 },
    { name: 'CLOSE ACTION ARPG',    fov: 34, offsetY: 6.4,  offsetZ: 11.2, lookY: 1.0, lookZ: -0.9 },
    { name: 'HIGH TACTICAL ARENA',  fov: 33, offsetY: 14.5, offsetZ: 19.8, lookY: 0.8, lookZ: -2.0 },
  ];

  let colliders = [];
  let scene, camera, renderer;
  let isMobilePerf = false;
  let hemiLight = null, sunLight = null, fillLight = null, heroLight = null;
  let timeIdx = 0;
  let curBgCol, curHemiSky, curHemiGnd, curSunCol, curFillCol, curBeamCol;
  let tmpBg = new THREE.Color(), tmpSky = new THREE.Color(), tmpGnd = new THREE.Color(), tmpSun = new THREE.Color(), tmpBeam = new THREE.Color();
  let curLampScale = 0.85;

  let flickeringLights = [], flickeringHalos = [], bannerMeshes = [];
  let lightBeams = [], npcList = [], chestList = [], managedMaterials = [];
  let oasisWaterMesh = null, saveBookMesh = null;
  let dustPoints = null, dustVel = [], activeDustCount = 240;
  let smokePoints = null, smokeVel = [];
  let fireflyPoints = null, fireflyVel = [], activeFireflyCount = 70;
  let debugGroup = null, heroMesh = null, heroFrames = [];

  let dungeonGateFx = {
    vortexBack: null, vortexMid: null, runeRing: null, floorRune: null,
    light: null, crystals: [], sparks: null, sparkData: [], proximityBlend: 0,
  };

  let camPresetIdx = 0, zoomScale = 1.0;
  const camTarget = new THREE.Vector3(0, 2.5, 0);
  const camPosCurrent = new THREE.Vector3(0, 11, 18);

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const upVec = new THREE.Vector3(0, 1, 0);
  const groundPlane = new THREE.Plane(upVec, 0);
  const hitPoint = new THREE.Vector3();

  function detectMobilePerf() {
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const hasTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    const narrow = window.innerWidth <= 768;
    return Boolean((coarse && (hasTouch || narrow)) || (hasTouch && narrow));
  }

  // -----------------------------------------------------------------------
  // 1. ตัวช่วยสร้าง Pixel Art Textures & เชื่อมต่อ AssetLoader
  // -----------------------------------------------------------------------
  function makePixelTex(w, h, drawFn, repeatX = 1, repeatY = 1) {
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
    if (repeatX > 1 || repeatY > 1) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX, repeatY);
    }
    return tex;
  }

  function createAssetMaterial(url, opts, fallbackDraw, matProps = {}) {
    const repeatX = opts.repeatX || 1;
    const repeatY = opts.repeatY || 1;
    const bumpStrength = opts.bumpStrength || 1.25;
    const bumpScale = matProps.bumpScale !== undefined ? matProps.bumpScale : 0.065;

    if (window.AssetLoader && typeof window.AssetLoader.loadImageTexture === 'function') {
      const bundle = window.AssetLoader.loadImageTexture(
        url,
        { repeatX, repeatY, pixelated: true, fallbackSize: opts.fallbackSize || 64, bumpStrength },
        fallbackDraw
      );
      const mat = new THREE.MeshStandardMaterial(Object.assign({
        map: bundle.map, bumpMap: bundle.bumpMap, bumpScale, roughness: 0.9, metalness: 0.06,
      }, matProps));
      managedMaterials.push({ mat, bundle, synced: bundle.loadedFromFile });
      return mat;
    }

    const fbTex = makePixelTex(64, 64, fallbackDraw, repeatX, repeatY);
    return new THREE.MeshStandardMaterial(Object.assign({ map: fbTex, roughness: 0.9, metalness: 0.06 }, matProps));
  }

  function syncLoadedAssets() {
    for (let i = 0; i < managedMaterials.length; i++) {
      const item = managedMaterials[i];
      if (!item.synced && item.bundle && item.bundle.loadedFromFile) {
        item.mat.map = item.bundle.map;
        item.mat.bumpMap = item.bundle.bumpMap;
        item.mat.needsUpdate = true;
        item.synced = true;
      }
    }
  }

  function drawFallbackCobble(g, w, h) {
    g.fillStyle = '#2c1d11'; g.fillRect(0, 0, w, h);
    [
      [1, 1, 30, 14, '#7d633e'], [33, 1, 30, 14, '#6e5635'],
      [1, 17, 14, 14, '#654f30'], [17, 17, 30, 14, '#856a44'], [49, 17, 14, 14, '#735b39'],
      [1, 33, 30, 14, '#705837'], [33, 33, 30, 14, '#806641'],
      [1, 49, 20, 14, '#856a44'], [23, 49, 24, 14, '#685132'], [49, 49, 14, 14, '#755c3a'],
    ].forEach(([x, y, sw, sh, col]) => {
      g.fillStyle = col; g.fillRect(x, y, sw, sh);
      g.fillStyle = 'rgba(255,232,175,0.18)'; g.fillRect(x, y, sw, 2);
      g.fillStyle = 'rgba(18,9,3,0.45)'; g.fillRect(x, y + sh - 2, sw, 2);
    });
  }

  function drawFallbackArena(g, w, h) {
    g.fillStyle = '#21150d'; g.fillRect(0, 0, w, h);
    [[2, 2, 28, 28, '#5c472e'], [34, 2, 28, 28, '#503d27'], [2, 34, 28, 28, '#544029'], [34, 34, 28, 28, '#614b31']]
      .forEach(([x, y, sw, sh, col]) => { g.fillStyle = col; g.fillRect(x, y, sw, sh); });
  }

  function drawFallbackWall(g, w, h) {
    g.fillStyle = '#967c54'; g.fillRect(0, 0, w, h * 0.35);
    g.fillStyle = '#422c18'; g.fillRect(0, h * 0.35, w, h * 0.1);
    g.fillStyle = '#301f12'; g.fillRect(0, h * 0.45, w, h * 0.55);
    for (let y = Math.floor(h * 0.48); y < h; y += 10) {
      for (let x = 2; x < w; x += 20) { g.fillStyle = '#785e3c'; g.fillRect(x, y, 18, 8); }
    }
  }

  function drawFallbackObsidian(g, w, h) {
    g.fillStyle = '#14101b'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#251e30'; g.fillRect(2, 2, 28, 28); g.fillRect(34, 2, 28, 28); g.fillRect(2, 34, 60, 28);
    g.fillStyle = '#a855f7'; g.fillRect(14, 10, 4, 12);
  }

  function drawFallbackMosaic(g, w, h) {
    g.fillStyle = '#5c4428'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#b08e52'; g.lineWidth = 3; g.strokeRect(4, 4, w - 8, h - 8);
  }

  function createTextures() {
    const sandRipples = makePixelTex(64, 64, (g) => {
      g.fillStyle = '#997b4b'; g.fillRect(0, 0, 64, 64);
      for (let y = 0; y < 64; y++) {
        for (let x = 0; x < 64; x++) {
          const wave = Math.sin(y * 0.34 + Math.sin(x * 0.12) * 1.4);
          if (wave > 0.55) { g.fillStyle = 'rgba(255,232,175,0.16)'; g.fillRect(x, y, 1, 1); }
          else if (wave < -0.55) { g.fillStyle = 'rgba(65,42,16,0.24)'; g.fillRect(x, y, 1, 1); }
        }
      }
    }, 6, 4);

    const grassTex = makePixelTex(32, 32, (g) => {
      g.fillStyle = '#3c5222'; g.fillRect(0, 0, 32, 32);
      for (let i = 0; i < 42; i++) {
        g.fillStyle = i % 3 === 0 ? '#57752f' : '#2d4018';
        g.fillRect((i * 7) % 30, (i * 11) % 30, 2, 3);
      }
    }, 7, 4);

    // ผนังบ้านไม้โครงปูนสไตล์ Octopath (Half-Timbered)
    const timberWallTex = (rx, ry) => makePixelTex(64, 64, (g) => {
      g.fillStyle = '#cbb694'; g.fillRect(0, 0, 64, 64);
      for (let i = 0; i < 240; i++) {
        g.fillStyle = i % 2 === 0 ? '#bda682' : '#d9c6a5';
        g.fillRect((i * 19) % 64, (i * 13) % 48, 1, 1);
      }
      g.fillStyle = '#6e5c4b'; g.fillRect(0, 48, 64, 16);
      for (let y = 48; y < 64; y += 4) {
        g.fillStyle = '#4a3d31'; g.fillRect(0, y, 64, 1);
        const off = (y % 8 === 0) ? 0 : 4;
        for (let x = off; x < 64; x += 8) g.fillRect(x, y, 1, 4);
      }
      g.fillStyle = '#473020';
      g.fillRect(0, 0, 64, 4); g.fillRect(0, 26, 64, 4); g.fillRect(0, 45, 64, 4);
      g.fillRect(0, 0, 4, 49); g.fillRect(30, 0, 4, 49); g.fillRect(60, 0, 4, 49);
      g.fillStyle = '#63442e'; g.fillRect(0, 0, 64, 1); g.fillRect(0, 26, 64, 1);
    }, rx, ry);

    // หลังคากระเบื้องเกล็ดปลาสีเทาเข้ม (Slate Roof)
    const slateRoofTex = (rx, ry) => makePixelTex(32, 32, (g) => {
      g.fillStyle = '#313840'; g.fillRect(0, 0, 32, 32);
      for (let y = 0; y < 32; y += 4) {
        const off = (y % 8 === 0) ? 0 : 2;
        for (let x = 0; x < 32; x += 4) {
          const sx = (x + off) % 32;
          g.fillStyle = ((x + y) % 8 === 0) ? '#3e4752' : '#2a3038';
          g.fillRect(sx, y, 3, 3);
          g.fillStyle = '#525d6b'; g.fillRect(sx, y, 3, 1);
        }
        g.fillStyle = '#1d2228'; g.fillRect(0, y + 3, 32, 1);
      }
    }, rx, ry);

    // ช่อใบไม้ฤดูใบไม้ร่วงสีส้ม-แดง (Autumn Leaf Cluster)
    const autumnLeafTex = makePixelTex(32, 32, (g) => {
      g.clearRect(0, 0, 32, 32);
      let s = 5 * 9301 + 49297;
      const rand = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
      const puffs = [];
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2 + rand() * 0.4;
        const dist = 3 + rand() * 7;
        puffs.push({ x: 16 + Math.cos(ang) * dist, y: 16 + Math.sin(ang) * dist * 0.85, r: 3.4 + rand() * 3.2 });
      }
      puffs.push({ x: 16, y: 15, r: 7.2 });
      g.fillStyle = '#3b1106';
      puffs.forEach((p) => {
        for (let y = Math.floor(p.y - p.r); y <= Math.ceil(p.y + p.r); y++) {
          for (let x = Math.floor(p.x - p.r); x <= Math.ceil(p.x + p.r); x++) {
            if (x < 1 || x > 30 || y < 1 || y > 30) continue;
            if (Math.hypot(x - p.x, y - p.y) <= p.r) g.fillRect(x, y, 1, 1);
          }
        }
      });
      for (let y = 1; y < 31; y++) {
        for (let x = 1; x < 31; x++) {
          let inside = false;
          for (let i = 0; i < puffs.length; i++) {
            if (Math.hypot(x - puffs[i].x, y - puffs[i].y) <= puffs[i].r - 0.85) { inside = true; break; }
          }
          if (!inside) continue;
          const l = (32 - y) * 0.65 + (32 - x) * 0.35 + (rand() - 0.5) * 6;
          g.fillStyle = l > 22.5 ? '#fb923c' : l > 16.5 ? '#ea580c' : l > 11.0 ? '#b91c1c' : '#7f1d1d';
          g.fillRect(x, y, 1, 1);
        }
      }
    });

    const woodPlanks = (rx, ry) => makePixelTex(32, 32, (g) => {
      g.fillStyle = '#2d1a0d'; g.fillRect(0, 0, 32, 32);
      for (let y = 0; y < 32; y += 8) {
        g.fillStyle = y % 16 === 0 ? '#6e4526' : '#5e391f';
        g.fillRect(0, y + 1, 32, 6);
        g.fillStyle = 'rgba(255,220,165,0.16)';
        g.fillRect(0, y + 1, 32, 1);
      }
    }, rx, ry);

    const stairStoneTex = (baseHex, hiHex, darkHex) => makePixelTex(32, 16, (g) => {
      g.fillStyle = darkHex; g.fillRect(0, 0, 32, 16);
      [[1, 1, 14, 14], [17, 1, 14, 14]].forEach(([x, y, w, h]) => {
        g.fillStyle = baseHex; g.fillRect(x, y, w, h);
        g.fillStyle = hiHex; g.fillRect(x, y, w, 2);
        g.fillStyle = 'rgba(20,10,4,0.32)'; g.fillRect(x, y + h - 2, w, 2);
      });
    }, 3, 1);

    const sunStripTex = makePixelTex(128, 64, (g) => {
      g.clearRect(0, 0, 128, 64);
      [{ x: 14, w: 22, a: 0.10 }, { x: 46, w: 14, a: 0.07 }, { x: 72, w: 28, a: 0.11 }, { x: 108, w: 12, a: 0.06 }]
        .forEach((b) => {
          for (let y = 0; y < 64; y++) {
            const vFade = Math.sin((y / 63) * Math.PI);
            for (let dx = 0; dx < b.w; dx++) {
              const alpha = b.a * vFade * Math.sin((dx / Math.max(1, b.w - 1)) * Math.PI);
              if (alpha > 0.006) { g.fillStyle = `rgba(255,222,150,${alpha.toFixed(3)})`; g.fillRect(b.x + dx, y, 1, 1); }
            }
          }
        });
    });

    const speechBubbleTex = makePixelTex(24, 16, (g) => {
      g.clearRect(0, 0, 24, 16);
      g.fillStyle = '#1f1610'; g.fillRect(2, 1, 20, 11); g.fillRect(9, 12, 6, 3);
      g.fillStyle = '#f5ecd8'; g.fillRect(3, 2, 18, 9); g.fillRect(10, 11, 4, 2);
      g.fillStyle = '#291c12';
      g.fillRect(6, 6, 2, 2); g.fillRect(11, 6, 2, 2); g.fillRect(16, 6, 2, 2);
    });

    // ธงพิธีสีแดงขลิบทองสไตล์ Octopath
    const crimsonBanner = makePixelTex(24, 48, (g) => {
      g.clearRect(0, 0, 24, 48);
      g.fillStyle = '#d9a036'; g.fillRect(2, 2, 20, 3);
      g.fillStyle = '#7f1d1d'; g.fillRect(3, 5, 18, 32);
      g.fillStyle = '#a82020'; g.fillRect(5, 7, 14, 28);
      g.fillStyle = '#eab308';
      g.fillRect(3, 5, 2, 32); g.fillRect(19, 5, 2, 32);
      g.fillStyle = '#fde047';
      g.fillRect(11, 13, 2, 14); g.fillRect(8, 17, 8, 2); g.fillRect(9, 15, 6, 1);
      for (let x = 4; x < 20; x += 2) {
        g.fillStyle = '#facc15'; g.fillRect(x, 37, 1, 7);
      }
    });

    const bronzeTrim = (rx, ry) => makePixelTex(16, 16, (g) => {
      g.fillStyle = '#5c3b16'; g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#9a6728'; g.fillRect(0, 2, 16, 12);
      g.fillStyle = '#d9a036'; g.fillRect(0, 3, 16, 2);
      g.fillStyle = '#2d1a08'; g.fillRect(0, 13, 16, 2);
      g.fillStyle = '#fde68a'; g.fillRect(3, 7, 2, 2); g.fillRect(11, 7, 2, 2);
    }, rx, ry);

    const aoStripTex = makePixelTex(16, 32, (g) => {
      const gr = g.createLinearGradient(0, 0, 0, 32);
      gr.addColorStop(0, 'rgba(14,8,3,0.50)');
      gr.addColorStop(0.45, 'rgba(20,11,5,0.18)');
      gr.addColorStop(1, 'rgba(20,11,5,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 16, 32);
    });

    const windowTex = makePixelTex(24, 24, (g) => {
      g.fillStyle = '#3b2516'; g.fillRect(0, 0, 24, 24);
      g.fillStyle = '#f59e0b'; g.fillRect(3, 3, 18, 17);
      g.fillStyle = '#fde047'; g.fillRect(4, 4, 16, 12);
      g.fillStyle = '#fef9c3'; g.fillRect(5, 5, 14, 6);
      g.fillStyle = '#3b2516'; g.fillRect(11, 3, 2, 17); g.fillRect(3, 10, 18, 2);
      g.fillStyle = '#8a6d45'; g.fillRect(0, 21, 24, 3);
    });

    const pillarRuneStrip = makePixelTex(8, 32, (g) => {
      g.fillStyle = '#181020'; g.fillRect(0, 0, 8, 32);
      g.fillStyle = '#c084fc';
      [[2, 2, 4, 1], [3, 2, 2, 5], [2, 6, 4, 1], [2, 10, 4, 1], [2, 11, 1, 4], [5, 11, 1, 4],
       [2, 14, 4, 1], [3, 18, 2, 5], [1, 20, 6, 1], [2, 25, 4, 1], [2, 27, 4, 1], [3, 25, 2, 5]]
        .forEach(([x, y, w, h]) => g.fillRect(x, y, w, h));
      g.fillStyle = '#fdf4ff';
      [4, 12, 20, 27].forEach((y) => g.fillRect(3, y, 2, 1));
    });

    const portalVortexBack = makePixelTex(64, 64, (g) => {
      g.clearRect(0, 0, 64, 64);
      for (let y = 0; y < 64; y++) {
        for (let x = 0; x < 64; x++) {
          const dx = x - 32, dy = y - 32, r = Math.hypot(dx, dy);
          if (r > 31) continue;
          const swirl = Math.sin(Math.atan2(dy, dx) * 5 + r * 0.42);
          g.fillStyle = r < 6 ? '#090212' : r < 14 ? (swirl > 0.2 ? '#e879f9' : '#581c87')
            : r < 24 ? (swirl > 0.35 ? '#c026d3' : swirl > -0.25 ? '#4c1d95' : '#1e0b36')
            : (swirl > 0.2 ? '#7e22ce' : '#160726');
          g.fillRect(x, y, 1, 1);
        }
      }
    });

    const portalVortexMid = makePixelTex(64, 64, (g) => {
      g.clearRect(0, 0, 64, 64);
      for (let y = 0; y < 64; y++) {
        for (let x = 0; x < 64; x++) {
          const dx = x - 32, dy = y - 32, r = Math.hypot(dx, dy);
          if (r > 29 || r < 4) continue;
          const arm = Math.sin(Math.atan2(dy, dx) * 4 - r * 0.48);
          if (arm > 0.62) { g.fillStyle = r < 14 ? '#fef08a' : r < 22 ? '#f472b6' : '#a855f7'; g.fillRect(x, y, 1, 1); }
          else if (arm > 0.45 && (x + y) % 2 === 0) { g.fillStyle = '#c084fc'; g.fillRect(x, y, 1, 1); }
        }
      }
    });

    const portalRuneRing = makePixelTex(64, 64, (g) => {
      g.clearRect(0, 0, 64, 64);
      for (let y = 0; y < 64; y++) {
        for (let x = 0; x < 64; x++) {
          const d = Math.hypot(x - 32, y - 32);
          if ((d >= 26.5 && d <= 28.0) || (d >= 21.0 && d <= 22.0)) { g.fillStyle = '#f59e0b'; g.fillRect(x, y, 1, 1); }
          else if (d > 22.5 && d < 26.0) {
            const seg = Math.floor(((Math.atan2(y - 32, x - 32) + Math.PI) / (Math.PI * 2)) * 24);
            if (seg % 2 === 0 && ((x + y) % 2 === 0)) { g.fillStyle = '#fde68a'; g.fillRect(x, y, 1, 1); }
          }
        }
      }
    });

    const sunSeal = makePixelTex(64, 64, (g) => {
      g.clearRect(0, 0, 64, 64);
      g.strokeStyle = '#c89b4f'; g.lineWidth = 2;
      g.beginPath(); g.arc(32, 32, 28, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = '#8f6024';
      g.beginPath(); g.arc(32, 32, 22, 0, Math.PI * 2); g.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.beginPath(); g.moveTo(32 + Math.cos(a) * 10, 32 + Math.sin(a) * 10);
        g.lineTo(32 + Math.cos(a) * 28, 32 + Math.sin(a) * 28); g.stroke();
      }
      g.fillStyle = 'rgba(245,158,11,0.18)'; g.beginPath(); g.arc(32, 32, 9, 0, Math.PI * 2); g.fill();
    });

    const waterTex = makePixelTex(32, 32, (g) => {
      g.fillStyle = '#0c4a6e'; g.fillRect(0, 0, 32, 32);
      g.fillStyle = '#0284c7';
      for (let i = 0; i < 16; i++) g.fillRect((i * 7) % 28, (i * 5) % 28, 4, 2);
      g.fillStyle = '#bae6fd';
      for (let i = 0; i < 8; i++) g.fillRect((i * 11 + 2) % 28, (i * 9 + 3) % 28, 2, 1);
    }, 3, 2);

    const redDoor = makePixelTex(16, 24, (g) => {
      g.fillStyle = '#2d110a'; g.fillRect(0, 0, 16, 24);
      g.fillStyle = '#6d2316'; g.fillRect(2, 2, 12, 22);
      g.fillStyle = '#862d1c'; g.fillRect(3, 3, 4, 20); g.fillRect(9, 3, 4, 20);
      g.fillStyle = '#47150c'; g.fillRect(2, 8, 12, 2); g.fillRect(2, 16, 12, 2);
      g.fillStyle = '#eab308'; g.fillRect(11, 12, 2, 2);
    });

    const awning = (c1, c2) => makePixelTex(16, 16, (g) => {
      g.fillStyle = c1; g.fillRect(0, 0, 16, 16);
      g.fillStyle = c2; g.fillRect(0, 0, 8, 16);
      g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(0, 14, 16, 2);
    }, 3, 1);

    const roofTiles = makePixelTex(16, 16, (g) => {
      g.fillStyle = '#5c2012'; g.fillRect(0, 0, 16, 16);
      for (let y = 0; y < 16; y += 4) {
        for (let x = 0; x < 16; x += 4) { g.fillStyle = (x + y) % 8 === 0 ? '#8c341d' : '#732917'; g.fillRect(x, y, 3, 3); }
      }
    }, 4, 2);

    const innSign = makePixelTex(24, 24, (g) => {
      g.clearRect(0, 0, 24, 24);
      g.fillStyle = '#1f1610'; g.beginPath(); g.arc(12, 12, 10, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#c89b4f'; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#fde68a'; g.beginPath(); g.arc(11, 12, 5, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#1f1610'; g.beginPath(); g.arc(13, 11, 4, 0, Math.PI * 2); g.fill();
    });

    const plateTex = makePixelTex(16, 16, (g) => {
      g.clearRect(0, 0, 16, 16);
      g.fillStyle = '#e7dec8'; g.beginPath(); g.arc(8, 8, 7, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#5c4b37'; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = '#2d6a78'; g.beginPath(); g.arc(8, 8, 3, 0, Math.PI * 2); g.fill();
    });

    const haloTex = makePixelTex(32, 32, (g) => {
      const gr = g.createRadialGradient(16, 16, 1, 16, 16, 16);
      gr.addColorStop(0, 'rgba(255,230,160,0.9)');
      gr.addColorStop(0.4, 'rgba(255,150,40,0.38)');
      gr.addColorStop(1, 'rgba(255,120,20,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
    });

    return {
      sandRipples, grassTex, timberWallTex, slateRoofTex, autumnLeafTex,
      woodPlanks, stairStoneTex, sunStripTex, speechBubbleTex,
      crimsonBanner, bronzeTrim, aoStripTex, windowTex, pillarRuneStrip,
      portalVortexBack, portalVortexMid, portalRuneRing, sunSeal, waterTex,
      redDoor, awning, roofTiles, innSign, plateTex, haloTex,
    };
  }

  // -----------------------------------------------------------------------
  // 2. NPC Sprite & ชิ้นส่วนสถาปัตยกรรม + แลนด์มาร์กเล่าเรื่อง
  // -----------------------------------------------------------------------
  function createChibiPixelTexture(palette, stepFrame = 0) {
    return makePixelTex(24, 32, (g) => {
      g.clearRect(0, 0, 24, 32);
      const bob = stepFrame === 0 ? 0 : -1;
      const lY = 26 + (stepFrame === 1 ? -2 : 0), rY = 26 + (stepFrame === 2 ? -2 : 0);
      g.fillStyle = '#1c100b'; g.fillRect(7, lY - 1, 4, 6); g.fillRect(13, rY - 1, 4, 6);
      g.fillStyle = palette.boots; g.fillRect(8, lY, 2, 4); g.fillRect(14, rY, 2, 4);
      g.fillStyle = '#1c100b'; g.fillRect(5, 16 + bob, 14, 11);
      g.fillStyle = palette.cloak; g.fillRect(6, 17 + bob, 12, 9);
      g.fillStyle = palette.accent; g.fillRect(10, 17 + bob, 4, 9);
      g.fillStyle = '#d9a036'; g.fillRect(6, 22 + bob, 12, 1);
      g.fillStyle = palette.cloak; g.fillRect(4, 18 + bob, 2, 6); g.fillRect(18, 18 + bob, 2, 6);
      g.fillStyle = '#f5cba7'; g.fillRect(4, 23 + bob, 2, 2); g.fillRect(18, 23 + bob, 2, 2);
      g.fillStyle = '#1c100b'; g.fillRect(5, 4 + bob, 14, 13);
      g.fillStyle = '#f8d4b4'; g.fillRect(7, 8 + bob, 10, 8);
      g.fillStyle = '#1f120b'; g.fillRect(8, 11 + bob, 2, 3); g.fillRect(14, 11 + bob, 2, 3);
      g.fillStyle = '#ffffff'; g.fillRect(8, 11 + bob, 1, 1); g.fillRect(14, 11 + bob, 1, 1);
      g.fillStyle = palette.hair; g.fillRect(6, 4 + bob, 12, 5); g.fillRect(5, 6 + bob, 2, 7); g.fillRect(17, 6 + bob, 2, 7);
      g.fillStyle = palette.hairLight; g.fillRect(8, 5 + bob, 8, 2);
    });
  }

  function createSpriteBillboard(tex, w = 1.45, h = 1.95) {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85, metalness: 0.05 })
    );
    mesh.castShadow = !isMobilePerf;
    mesh.receiveShadow = !isMobilePerf;
    mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5 });
    return mesh;
  }

  function addBox(parent, w, h, d, x, y, z, mat, cast = true, receive = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = cast && !isMobilePerf;
    m.receiveShadow = receive && !isMobilePerf;
    parent.add(m);
    return m;
  }

  function addLantern(parent, x, y, z, tex, opts = {}) {
    const { withLight = false, colorHex = 0xffa838, intensity = 1.8, distance = 15, haloSize = 2.0 } = opts;
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.32), new THREE.MeshBasicMaterial({ color: 0xffe8a3 }));
    bulb.position.set(x, y, z);
    parent.add(bulb);

    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex.haloTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    halo.position.set(x, y, z);
    halo.scale.set(haloSize, haloSize, 1);
    parent.add(halo);

    const phase = Math.random() * Math.PI * 2;
    flickeringHalos.push({ halo, baseScale: haloSize, phase });
    if (withLight) {
      const light = new THREE.PointLight(colorHex, intensity, distance, 1.55);
      light.position.set(x, y - 0.1, z);
      parent.add(light);
      flickeringLights.push({ light, baseIntensity: intensity, phase });
    }
  }

  function addGroundSunlightPatch(parent, x, y, z, width, depth, sunStripTex, rotZ = -0.25) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(width, depth),
      new THREE.MeshBasicMaterial({
        map: sunStripTex, transparent: true, blending: THREE.AdditiveBlending,
        depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
      })
    );
    m.rotation.x = -Math.PI * 0.5; m.rotation.z = rotZ; m.position.set(x, y + 0.08, z);
    parent.add(m);
    return m;
  }

  function addGroundAoStrip(parent, x, y, z, width, depth, aoMat, rotY = 0) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(width, depth),
      new THREE.MeshBasicMaterial({
        map: aoMat.map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
      })
    );
    m.rotation.x = -Math.PI * 0.5; m.rotation.z = rotY; m.position.set(x, y + 0.045, z);
    parent.add(m);
    return m;
  }

  /** บ้านไม้โครงปูนหลังคากระเบื้องสไตล์ Octopath สำหรับขยายขอบเมือง */
  function buildTimberCottage(parent, x, baseY, z, rotY, timberMat, slateMat, windowMat, woodMat, trimMat, tex) {
    const g = new THREE.Group();
    g.position.set(x, baseY, z);
    g.rotation.y = rotY;

    addBox(g, 6.2, 4.4, 4.2, 0, 2.2, 0, timberMat);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.6, 2.8, 4), slateMat);
    roof.rotation.y = Math.PI * 0.25;
    roof.scale.set(1.12, 1.0, 0.85);
    roof.position.set(0, 5.7, 0);
    roof.castShadow = !isMobilePerf;
    g.add(roof);

    addBox(g, 0.75, 2.2, 0.75, 1.8, 6.0, -0.6, trimMat);
    addBox(g, 1.2, 2.1, 0.16, 0, 1.05, 2.12, woodMat);

    [[-1.85, 1.75, 2.14], [1.85, 1.75, 2.14], [0, 3.35, 2.14]].forEach(([wx, wy, wz]) => {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), windowMat);
      w.position.set(wx, wy, wz);
      g.add(w);
    });
    addLantern(g, -1.2, 2.5, 2.45, tex, { withLight: false, haloSize: 1.85 });
    parent.add(g);
  }

  /** ต้นไม้ใบสีส้ม-แดง (Autumn Tree) */
  function addAutumnTree(parent, x, baseY, z, scale, autumnMat, woodMat) {
    const g = new THREE.Group();
    g.position.set(x, baseY, z);
    g.scale.setScalar(scale);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 2.8, 6), woodMat);
    trunk.position.y = 1.4;
    trunk.castShadow = !isMobilePerf;
    g.add(trunk);

    const leafGeo = new THREE.PlaneGeometry(2.7, 2.35);
    [
      [0, 3.2, 0, 0], [-0.9, 2.7, 0.4, 0.25], [0.9, 2.8, -0.3, -0.22], [0.1, 3.85, 0.2, 0.1],
    ].forEach(([lx, ly, lz, ry]) => {
      const card = new THREE.Mesh(leafGeo, autumnMat);
      card.position.set(lx, ly, lz);
      card.rotation.set(-0.2, ry, 0);
      card.castShadow = !isMobilePerf;
      g.add(card);
    });
    parent.add(g);
  }

  /** ต้นสนไซเปรสทรงสูงสไตล์ Octopath */
  function addCypressTree(parent, x, baseY, z, scale, woodMat) {
    const g = new THREE.Group();
    g.position.set(x, baseY, z);
    g.scale.setScalar(scale);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x1e4424, roughness: 0.92 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 1.2, 6), woodMat);
    trunk.position.y = 0.6;
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.6, 7), leafMat); c1.position.y = 2.0; c1.castShadow = !isMobilePerf;
    const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.74, 2.2, 7), leafMat); c2.position.y = 3.2; c2.castShadow = !isMobilePerf;
    const c3 = new THREE.Mesh(new THREE.ConeGeometry(0.48, 1.6, 7), leafMat); c3.position.y = 4.2; c3.castShadow = !isMobilePerf;
    g.add(trunk, c1, c2, c3);
    parent.add(g);
  }

  /** กระถางคบเพลิงหินเตี้ยสไตล์ Octopath */
  function addLowBrazier(parent, x, baseY, z, trimMat, darkMat, tex) {
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.85, 6), trimMat);
    ped.position.set(x, baseY + 0.42, z); ped.castShadow = !isMobilePerf;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.28, 0.32, 6), darkMat);
    bowl.position.set(x, baseY + 0.96, z);
    parent.add(ped, bowl);
    addLantern(parent, x, baseY + 1.28, z, tex, { withLight: false, haloSize: 2.0 });
  }

  function buildStringLightArch(parent, x1, x2, baseY, z, tex) {
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 0.6, metalness: 0.7 });
    [x1, x2].forEach((px) => {
      addBox(parent, 0.22, 4.6, 0.22, px, baseY + 2.3, z, ironMat);
      addBox(parent, 0.55, 0.3, 0.55, px, baseY + 0.15, z, ironMat);
    });
    const segs = 9;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const sx = x1 + (x2 - x1) * t;
      const sy = baseY + 4.45 - Math.sin(t * Math.PI) * 0.85;
      addBox(parent, (x2 - x1) / segs + 0.12, 0.06, 0.06, sx, sy, z, ironMat, false, false);
      if (i > 0 && i < segs && i % 2 === 1) addLantern(parent, sx, sy - 0.34, z, tex, { withLight: false, haloSize: 1.55 });
    }
  }

  function buildMerchantWagon(parent, x, baseY, z, tex) {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c361a, roughness: 0.9 });
    const darkWood = new THREE.MeshStandardMaterial({ color: 0x331c0d, roughness: 0.95 });
    const clothMat = new THREE.MeshStandardMaterial({ color: 0xd6c7a9, roughness: 0.92, side: THREE.DoubleSide });

    addBox(parent, 3.4, 0.72, 1.9, x, baseY + 0.92, z, woodMat);
    addBox(parent, 3.6, 0.16, 2.0, x, baseY + 0.56, z, darkWood);
    [[-1.1, -1.0], [1.1, -1.0], [-1.1, 1.0], [1.1, 1.0]].forEach(([ox, oz]) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.16, 10), darkWood);
      wheel.rotation.x = Math.PI * 0.5; wheel.position.set(x + ox, baseY + 0.55, z + oz); wheel.castShadow = !isMobilePerf;
      parent.add(wheel);
    });
    const hood = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.08, 3.2, 10, 1, true, 0, Math.PI), clothMat);
    hood.rotation.z = Math.PI * 0.5; hood.position.set(x, baseY + 1.32, z); hood.castShadow = !isMobilePerf;
    parent.add(hood);

    addBox(parent, 0.75, 0.65, 0.75, x + 2.0, baseY + 0.32, z + 0.5, woodMat);
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 0.92, 8), new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.68 }));
    jar.position.set(x - 1.95, baseY + 0.46, z + 0.65); jar.castShadow = !isMobilePerf;
    parent.add(jar);
    addLantern(parent, x + 1.65, baseY + 1.65, z + 1.05, tex, { withLight: false, haloSize: 1.9 });
  }

  function buildSavePedestal(parent, x, baseY, z, trimMat, darkMat, tex) {
    addBox(parent, 1.15, 0.25, 1.15, x, baseY + 0.12, z, darkMat);
    addBox(parent, 0.62, 0.95, 0.62, x, baseY + 0.68, z, trimMat);
    addBox(parent, 0.92, 0.16, 0.82, x, baseY + 1.2, z, trimMat);

    const bookGrp = new THREE.Group();
    bookGrp.position.set(x, baseY + 1.52, z);
    const cover = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.48), new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.7 }));
    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.09, 0.42), new THREE.MeshBasicMaterial({ color: 0xfef3c7 }));
    pages.position.y = 0.04;
    bookGrp.add(cover, pages); bookGrp.rotation.x = 0.35;
    parent.add(bookGrp);
    saveBookMesh = bookGrp;
    addLantern(parent, x, baseY + 1.65, z, tex, { withLight: false, haloSize: 1.7 });
  }

  function buildBlacksmithForge(parent, x, baseY, z, brickMat, trimMat, darkMat, tex) {
    addBox(parent, 2.8, 2.2, 2.6, x, baseY + 1.1, z, brickMat);
    addBox(parent, 3.0, 0.25, 2.8, x, baseY + 2.25, z, trimMat);
    addBox(parent, 1.6, 3.2, 1.6, x + 0.35, baseY + 3.9, z, brickMat);
    addBox(parent, 1.85, 0.25, 1.85, x + 0.35, baseY + 5.55, z, trimMat);
    addBox(parent, 0.25, 1.15, 1.35, x - 1.35, baseY + 0.95, z, new THREE.MeshBasicMaterial({ color: 0xff6b1a }), false, false);
    addBox(parent, 0.30, 0.75, 0.85, x - 1.38, baseY + 0.85, z, new THREE.MeshBasicMaterial({ color: 0xfef08a }), false, false);

    const ironMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.8 });
    const stumpMat = new THREE.MeshStandardMaterial({ color: 0x4b2e18, roughness: 0.92 });
    addBox(parent, 0.85, 0.65, 0.85, x - 2.3, baseY + 0.32, z + 0.8, stumpMat);
    addBox(parent, 1.05, 0.32, 0.55, x - 2.3, baseY + 0.80, z + 0.8, ironMat);

    const barrelMat = new THREE.MeshStandardMaterial({ color: 0x5c381c, roughness: 0.9 });
    [[x - 2.2, z - 1.5], [x - 1.4, z - 1.9]].forEach(([bx, bz]) => {
      const brl = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.88, 8), barrelMat);
      brl.position.set(bx, baseY + 0.44, bz); brl.castShadow = !isMobilePerf;
      parent.add(brl);
    });
    addLantern(parent, x - 1.65, baseY + 1.1, z, tex, { withLight: true, colorHex: 0xff7b29, intensity: 2.5, distance: 17, haloSize: 2.7 });
  }

  function buildCampfireSite(parent, x, baseY, z, darkMat, tex) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      addBox(parent, 0.38, 0.24, 0.38, x + Math.cos(a) * 0.85, baseY + 0.12, z + Math.sin(a) * 0.85, darkMat);
    }
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x4b2e18, roughness: 0.92 });
    addBox(parent, 0.14, 1.65, 0.14, x - 0.95, baseY + 0.82, z, woodMat);
    addBox(parent, 0.14, 1.65, 0.14, x + 0.95, baseY + 0.82, z, woodMat);
    addBox(parent, 2.1, 0.12, 0.12, x, baseY + 1.55, z, woodMat);

    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.52, 8), new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.5, metalness: 0.7 }));
    pot.position.set(x, baseY + 0.95, z); pot.castShadow = !isMobilePerf;
    parent.add(pot);

    addBox(parent, 0.65, 0.42, 0.65, x, baseY + 0.22, z, new THREE.MeshBasicMaterial({ color: 0xff7b1c }), false, false);
    addBox(parent, 0.38, 0.62, 0.38, x, baseY + 0.36, z, new THREE.MeshBasicMaterial({ color: 0xfef08a }), false, false);

    const log1 = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 2.0, 7), woodMat);
    log1.rotation.z = Math.PI * 0.5; log1.rotation.y = 0.25; log1.position.set(x - 0.4, baseY + 0.24, z + 1.95); log1.castShadow = !isMobilePerf;
    parent.add(log1);

    const log2 = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.8, 7), woodMat);
    log2.rotation.x = Math.PI * 0.5; log2.rotation.z = 0.3; log2.position.set(x - 2.1, baseY + 0.24, z - 0.3); log2.castShadow = !isMobilePerf;
    parent.add(log2);

    addLantern(parent, x, baseY + 0.75, z, tex, { withLight: true, colorHex: 0xff8c2b, intensity: 2.6, distance: 18, haloSize: 2.8 });
  }

  function buildOasisBridge(parent, woodPlankMat, woodDarkMat, tex) {
    addBox(parent, 4.4, 0.22, 5.2, 0, 0.24, 19.3, woodPlankMat);
    const rampN = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.18, 1.25), woodPlankMat);
    rampN.position.set(0, 0.14, 16.25); rampN.rotation.x = -0.26; rampN.receiveShadow = !isMobilePerf;
    parent.add(rampN);
    const rampS = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.18, 1.25), woodPlankMat);
    rampS.position.set(0, 0.14, 22.35); rampS.rotation.x = 0.26; rampS.receiveShadow = !isMobilePerf;
    parent.add(rampS);

    [-2.15, 2.15].forEach((rx) => {
      [16.8, 19.3, 21.8].forEach((rz) => addBox(parent, 0.22, 1.05, 0.22, rx, 0.65, rz, woodDarkMat));
      addBox(parent, 0.14, 0.12, 5.2, rx, 1.08, 19.3, woodDarkMat);
      addBox(parent, 0.10, 0.10, 5.2, rx, 0.68, 19.3, woodDarkMat);
      addLantern(parent, rx, 1.32, 16.8, tex, { withLight: false, haloSize: 1.5 });
      addLantern(parent, rx, 1.32, 21.8, tex, { withLight: false, haloSize: 1.5 });
    });
  }

  function addTreasureChest(parent, cfg) {
    const baseY = getElevation(cfg.x, cfg.z);
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b3e1b, roughness: 0.78 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.35, metalness: 0.75 });
    const grp = new THREE.Group();
    grp.position.set(cfg.x, baseY, cfg.z); grp.rotation.y = cfg.rotY || 0;
    addBox(grp, 0.96, 0.48, 0.68, 0, 0.24, 0, woodMat);
    addBox(grp, 1.0, 0.10, 0.72, 0, 0.44, 0, goldMat);

    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.48, -0.34);
    addBox(lidPivot, 0.98, 0.28, 0.68, 0, 0.14, 0.34, woodMat);
    addBox(lidPivot, 0.18, 0.30, 0.72, 0, 0.14, 0.34, goldMat);
    grp.add(lidPivot);

    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.25, 0.4), new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0 }));
    glow.position.set(0, 0.45, 0);
    grp.add(glow);
    parent.add(grp);

    chestList.push({ id: cfg.id, x: cfg.x, y: baseY, z: cfg.z, rewardText: cfg.rewardText, opened: false, openProgress: 0, lidPivot, glow });
  }

  function addPineTree(parent, x, baseY, z, scale = 1.0) {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a2c16, roughness: 0.95 });
    const leafDark = new THREE.MeshStandardMaterial({ color: 0x1e3a1e, roughness: 0.9 });
    const leafMid  = new THREE.MeshStandardMaterial({ color: 0x2f5226, roughness: 0.86 });
    addBox(parent, 0.55 * scale, 1.6 * scale, 0.55 * scale, x, baseY + 0.8 * scale, z, trunkMat);
    for (let tier = 0; tier < 3; tier++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry((1.65 - tier * 0.38) * scale, (1.55 - tier * 0.15) * scale, 6), tier % 2 === 0 ? leafDark : leafMid);
      cone.position.set(x, baseY + (2.0 + tier * 1.05) * scale, z); cone.castShadow = !isMobilePerf;
      parent.add(cone);
    }
  }

  function addWoodenFenceRow(parent, x1, z1, x2, z2, baseY, woodMat) {
    const dist = Math.hypot(x2 - x1, z2 - z1);
    const posts = Math.max(2, Math.floor(dist / 0.85));
    const ang = Math.atan2(x2 - x1, z2 - z1);
    for (let i = 0; i <= posts; i++) {
      const t = i / posts;
      addBox(parent, 0.14, 0.95, 0.14, x1 + (x2 - x1) * t, baseY + 0.48, z1 + (z2 - z1) * t, woodMat);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, dist), woodMat);
    rail.position.set((x1 + x2) * 0.5, baseY + 0.72, (z1 + z2) * 0.5); rail.rotation.y = ang;
    parent.add(rail);
  }

  function addWallDetailing(parent, opts, trimMat, darkMat, windowMat, tex, lanternSide = 0) {
    const { x, y, z, width, height, depth, facing = 'south', windows = 2, buttresses = 2 } = opts;
    const isZ = facing === 'north' || facing === 'south';
    const sign = (facing === 'south' || facing === 'east') ? 1 : -1;
    const faceOffset = (isZ ? depth * 0.5 : width * 0.5) + 0.06;
    const rotY = facing === 'south' ? 0 : facing === 'north' ? Math.PI : facing === 'east' ? Math.PI * 0.5 : -Math.PI * 0.5;

    addBox(parent, width + 0.24, 0.24, depth + 0.24, x, y + height * 0.5 + 0.08, z, trimMat);
    const span = isZ ? width : depth;

    for (let i = 0; i < buttresses; i++) {
      const frac = buttresses === 1 ? 0 : (i / (buttresses - 1) - 0.5) * 0.78;
      const bx = isZ ? x + frac * span : x + sign * (width * 0.5 + 0.22);
      const bz = isZ ? z + sign * (depth * 0.5 + 0.22) : z + frac * span;
      const bw = isZ ? 0.52 : 0.44, bd = isZ ? 0.44 : 0.52;
      addBox(parent, bw, height * 0.92, bd, bx, y - height * 0.04, bz, trimMat);
      addBox(parent, bw + 0.14, 0.22, bd + 0.14, bx, y + height * 0.42, bz, darkMat);
    }

    if (windows > 0 && height >= 2.4) {
      const winY = y + 0.12;
      for (let i = 0; i < windows; i++) {
        const frac = windows === 1 ? 0 : (i / (windows - 1) - 0.5) * 0.68;
        const wx = isZ ? x + frac * span : x + sign * faceOffset;
        const wz = isZ ? z + sign * faceOffset : z + frac * span;
        const winMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.18), windowMat);
        winMesh.rotation.y = rotY; winMesh.position.set(wx, winY, wz);
        parent.add(winMesh);

        if (isZ) {
          addBox(parent, 1.38, 0.14, 0.22, wx, winY - 0.64, wz + sign * 0.09, trimMat);
          addBox(parent, 1.38, 0.12, 0.18, wx, winY + 0.64, wz + sign * 0.07, darkMat);
        } else {
          addBox(parent, 0.22, 0.14, 1.38, wx + sign * 0.09, winY - 0.64, wz, trimMat);
          addBox(parent, 0.18, 0.12, 1.38, wx + sign * 0.07, winY + 0.64, wz, darkMat);
        }
      }
    }

    if (lanternSide !== 0) {
      const lx = isZ ? x + lanternSide * (width * 0.28) : x + sign * (width * 0.5 + 0.55);
      const lz = isZ ? z + sign * (depth * 0.5 + 0.55) : z + lanternSide * (depth * 0.28);
      addBox(parent, isZ ? 0.55 : 0.12, 0.1, isZ ? 0.12 : 0.55, lx - sign * 0.2, y + 0.55, lz - sign * 0.2, darkMat);
      addLantern(parent, lx, y + 0.25, lz, tex, { withLight: false, haloSize: 2.0 });
    }
  }

  /** เสาธงพิธีสีแดงขลิบทองทรงสูง (อัปเกรดแทนเสาธงเดิม ไม่ซ้อนกัน) */
  function addCrimsonBannerPole(parent, x, baseY, z, trimMat, bannerMat) {
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x2c3036, roughness: 0.55, metalness: 0.5 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.35, metalness: 0.7 });
    addBox(parent, 0.62, 0.38, 0.62, x, baseY + 0.19, z, trimMat);
    addBox(parent, 0.14, 4.5, 0.14, x, baseY + 2.45, z, ironMat);
    addBox(parent, 1.32, 0.10, 0.10, x, baseY + 4.35, z + 0.1, goldMat);
    const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), goldMat);
    tip.position.set(x, baseY + 4.82, z);
    parent.add(tip);

    const bannerGeo = new THREE.PlaneGeometry(1.18, 2.45);
    bannerGeo.translate(0, -1.22, 0);
    const banner = new THREE.Mesh(bannerGeo, bannerMat);
    banner.position.set(x, baseY + 4.3, z + 0.14);
    banner.castShadow = !isMobilePerf;
    parent.add(banner);
    bannerMeshes.push({ mesh: banner, phase: x * 0.7 + z * 0.3 });
  }

  function addBrazierPillar(parent, x, baseY, z, height, trimMat, brickMat, darkMat, tex, withLight = false) {
    addBox(parent, 1.45, 0.45, 1.45, x, baseY + 0.22, z, trimMat);
    addBox(parent, 1.05, height, 1.05, x, baseY + 0.45 + height * 0.5, z, brickMat);
    addBox(parent, 1.4, 0.35, 1.4, x, baseY + 0.45 + height + 0.17, z, trimMat);
    addBox(parent, 0.9, 0.38, 0.9, x, baseY + 0.45 + height + 0.52, z, darkMat);
    const flame = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.46), new THREE.MeshBasicMaterial({ color: 0xffb830 }));
    flame.position.set(x, baseY + 0.45 + height + 0.95, z);
    parent.add(flame);
    addLantern(parent, x, baseY + 0.45 + height + 1.0, z, tex, { withLight, colorHex: 0xff8c2b, intensity: 2.2, distance: 18, haloSize: 2.5 });
  }

  function buildDungeonGate(parent, baseY, gateZ, tex) {
    const obsMat = createAssetMaterial('assets/map/wall_obsidian.png', { repeatX: 1, repeatY: 3, bumpStrength: 1.35 }, drawFallbackObsidian, { roughness: 0.84, metalness: 0.22, bumpScale: 0.08 });
    const obsWideMat = createAssetMaterial('assets/map/wall_obsidian.png', { repeatX: 4, repeatY: 1, bumpStrength: 1.35 }, drawFallbackObsidian, { roughness: 0.84, metalness: 0.22, bumpScale: 0.08 });
    const bronzeMat = new THREE.MeshStandardMaterial({ map: tex.bronzeTrim(3, 1), roughness: 0.48, metalness: 0.65 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e1b24, roughness: 0.58, metalness: 0.8 });
    const runeStripMat = new THREE.MeshBasicMaterial({ map: tex.pillarRuneStrip });

    addBox(parent, 14.8, 0.24, 3.2, 0, baseY + 0.12, gateZ + 1.4, obsWideMat);
    addBox(parent, 15.2, 0.12, 0.35, 0, baseY + 0.25, gateZ + 2.95, bronzeMat);

    const floorRune = new THREE.Mesh(
      new THREE.PlaneGeometry(5.8, 5.8),
      new THREE.MeshBasicMaterial({
        map: tex.portalRuneRing, color: 0xd8b4fe, transparent: true, opacity: 0.52,
        blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
      })
    );
    floorRune.rotation.x = -Math.PI * 0.5; floorRune.position.set(0, baseY + 0.28, gateZ + 2.0);
    parent.add(floorRune);
    dungeonGateFx.floorRune = floorRune;

    dungeonGateFx.crystals = [];
    [-6.8, 6.8].forEach((px, idx) => {
      addBox(parent, 3.0, 0.9, 3.2, px, baseY + 0.45, gateZ + 0.6, obsMat);
      addBox(parent, 2.5, 0.5, 2.7, px, baseY + 1.15, gateZ + 0.6, bronzeMat);
      addBox(parent, 2.2, 6.6, 2.3, px, baseY + 4.7, gateZ + 0.5, obsMat);
      addBox(parent, 2.48, 0.42, 2.55, px, baseY + 3.4, gateZ + 0.5, bronzeMat);
      addBox(parent, 2.48, 0.42, 2.55, px, baseY + 6.4, gateZ + 0.5, bronzeMat);
      addBox(parent, 2.9, 0.85, 3.0, px, baseY + 8.35, gateZ + 0.55, obsMat);
      addBox(parent, 3.1, 0.28, 3.2, px, baseY + 8.9, gateZ + 0.55, bronzeMat);

      const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 4.4), runeStripMat);
      strip.position.set(px, baseY + 4.85, gateZ + 1.72);
      parent.add(strip);

      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), new THREE.MeshBasicMaterial({ color: 0xe879f9 }));
      crystal.scale.set(0.75, 1.35, 0.75); crystal.position.set(px, baseY + 10.1, gateZ + 0.55);
      parent.add(crystal);
      dungeonGateFx.crystals.push({ mesh: crystal, baseY: baseY + 10.1, phase: idx * Math.PI });

      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: tex.haloTex, color: 0xd946ef, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      halo.position.set(px, baseY + 10.1, gateZ + 0.55); halo.scale.set(3.0, 3.0, 1);
      parent.add(halo);
      flickeringHalos.push({ halo, baseScale: 3.0, phase: idx * 2.1 });
    });

    [-4.8, 4.8].forEach((sx) => {
      addBox(parent, 1.9, 1.2, 2.6, sx, baseY + 6.9, gateZ + 0.4, obsMat);
      addBox(parent, 2.0, 0.22, 2.75, sx, baseY + 6.3, gateZ + 0.45, bronzeMat);
    });
    [-3.3, 3.3].forEach((sx) => addBox(parent, 1.6, 1.1, 2.7, sx, baseY + 7.75, gateZ + 0.45, obsMat));

    addBox(parent, 15.6, 1.85, 3.0, 0, baseY + 8.95, gateZ + 0.35, obsWideMat);
    addBox(parent, 16.0, 0.34, 3.2, 0, baseY + 7.95, gateZ + 0.42, bronzeMat);
    addBox(parent, 16.2, 0.42, 3.3, 0, baseY + 10.0, gateZ + 0.42, bronzeMat);
    addBox(parent, 4.4, 2.1, 3.3, 0, baseY + 10.8, gateZ + 0.5, obsMat);
    addBox(parent, 2.6, 1.2, 3.4, 0, baseY + 12.1, gateZ + 0.55, obsMat);
    addBox(parent, 4.7, 0.28, 3.5, 0, baseY + 9.75, gateZ + 0.55, bronzeMat);

    const keystoneGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), new THREE.MeshBasicMaterial({ color: 0xf472b6 }));
    keystoneGem.position.set(0, baseY + 10.2, gateZ + 2.25); keystoneGem.scale.set(0.9, 1.25, 0.5);
    parent.add(keystoneGem);
    dungeonGateFx.crystals.push({ mesh: keystoneGem, baseY: baseY + 10.2, phase: 1.1 });

    addBox(parent, 11.4, 0.28, 0.32, 0, baseY + 6.95, gateZ + 0.9, ironMat);
    addBox(parent, 11.4, 0.22, 0.28, 0, baseY + 6.1,  gateZ + 0.9, ironMat);
    for (let bx = -4.8; bx <= 4.81; bx += 1.2) {
      addBox(parent, 0.20, 2.25, 0.22, bx, baseY + 6.85, gateZ + 0.9, ironMat);
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.48, 4), bronzeMat);
      spike.rotation.x = Math.PI; spike.position.set(bx, baseY + 5.55, gateZ + 0.9);
      parent.add(spike);
    }

    addBox(parent, 12.8, 8.6, 0.5, 0, baseY + 4.3, gateZ - 1.15, new THREE.MeshBasicMaterial({ color: 0x07020c }), false, false);

    const portalY = baseY + 3.85;
    const vortexBack = new THREE.Mesh(new THREE.PlaneGeometry(11.4, 8.0), new THREE.MeshBasicMaterial({ map: tex.portalVortexBack, transparent: true, opacity: 0.92 }));
    vortexBack.position.set(0, portalY, gateZ - 0.55);
    parent.add(vortexBack);

    const vortexMid = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 7.6), new THREE.MeshBasicMaterial({ map: tex.portalVortexMid, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false }));
    vortexMid.position.set(0, portalY, gateZ - 0.25);
    parent.add(vortexMid);

    const runeRing = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 7.6), new THREE.MeshBasicMaterial({ map: tex.portalRuneRing, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }));
    runeRing.position.set(0, portalY, gateZ + 0.05);
    parent.add(runeRing);

    const portalLight = new THREE.PointLight(0xd946ef, 2.8, 20, 1.4);
    portalLight.position.set(0, portalY + 0.3, gateZ + 2.8);
    parent.add(portalLight);

    const sparkCount = isMobilePerf ? 18 : 48;
    const sparkPos = new Float32Array(sparkCount * 3);
    const sparkData = [];
    for (let i = 0; i < sparkCount; i++) {
      const sx = (Math.random() - 0.5) * 9.8;
      sparkPos[i * 3] = sx;
      sparkPos[i * 3 + 1] = baseY + 0.4 + Math.random() * 6.8;
      sparkPos[i * 3 + 2] = gateZ + (Math.random() - 0.5) * 2.0 + 0.5;
      sparkData.push({ baseX: sx, vy: 0.7 + Math.random() * 1.3, phase: Math.random() * Math.PI * 2 });
    }
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    const sparkTex = makePixelTex(8, 8, (g) => { g.fillStyle = '#f5d0fe'; g.fillRect(2, 2, 4, 4); g.fillStyle = '#ffffff'; g.fillRect(3, 3, 2, 2); });
    const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ size: 0.30, map: sparkTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.85 }));
    parent.add(sparks);

    dungeonGateFx.vortexBack = vortexBack;
    dungeonGateFx.vortexMid = vortexMid;
    dungeonGateFx.runeRing = runeRing;
    dungeonGateFx.light = portalLight;
    dungeonGateFx.sparks = sparks;
    dungeonGateFx.sparkData = sparkData;
  }

  function addPixelPalm(parent, x, baseY, z) {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.95 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.88 });
    const leafHi = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.85 });
    for (let i = 0; i < 6; i++) {
      const lean = Math.sin(i * 0.28) * 0.35;
      addBox(parent, 0.46 - i * 0.03, 0.72, 0.46 - i * 0.03, x + lean, baseY + 0.36 + i * 0.68, z, trunkMat);
    }
    const topX = x + Math.sin(5 * 0.28) * 0.35, topY = baseY + 4.3;
    for (let a = 0; a < 6; a++) {
      const ang = (a / 6) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 0.56), a % 2 === 0 ? leafMat : leafHi);
      frond.position.set(topX + Math.cos(ang) * 1.15, topY - 0.12, z + Math.sin(ang) * 1.15);
      frond.rotation.y = -ang; frond.rotation.z = -0.25; frond.castShadow = !isMobilePerf;
      parent.add(frond);
    }
  }

  function buildStaircase(parent, opts, stepMatA, stepMatB) {
    const { cx, cz, width, depth, steps, yStart, yEnd, axis } = opts;
    for (let i = 0; i < steps; i++) {
      const frac = (i + 0.5) / steps;
      const boxH = Math.max(0.14, yStart + (yEnd - yStart) * frac);
      const mat = i % 2 === 0 ? stepMatA : stepMatB;
      if (axis === 'z') {
        const segD = depth / steps;
        addBox(parent, width, boxH, segD, cx, boxH * 0.5, (cz - depth * 0.5) + (i + 0.5) * segD, mat);
      } else {
        const segW = width / steps;
        addBox(parent, segW, boxH, depth, (cx - width * 0.5) + (i + 0.5) * segW, boxH * 0.5, cz, mat);
      }
    }
  }

  function buildMarketStall(parent, x, baseY, z, awningMat, isPottery, tex) {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x4b2e18, roughness: 0.92 });
    const darkWood = new THREE.MeshStandardMaterial({ color: 0x331d0e, roughness: 0.95 });
    const px = 1.25, pz = 1.2, h = 2.8;
    [[-px, -pz], [px, -pz], [-px, pz], [px, pz]].forEach(([ox, oz]) => addBox(parent, 0.16, h, 0.16, x + ox, baseY + h * 0.5, z + oz, darkWood));
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.12, 2.85), awningMat);
    roof.position.set(x, baseY + h + 0.05, z); roof.rotation.x = 0.14; roof.castShadow = !isMobilePerf; roof.receiveShadow = !isMobilePerf;
    parent.add(roof);
    addBox(parent, 2.4, 0.92, 2.2, x, baseY + 0.46, z, woodMat);

    if (isPottery) {
      addBox(parent, 2.2, 0.1, 0.65, x, baseY + 1.55, z + 0.55, darkWood);
      const plateMat = new THREE.MeshStandardMaterial({ map: tex.plateTex, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.5 });
      for (let i = -1; i <= 1; i++) {
        const p1 = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.55), plateMat);
        p1.position.set(x + i * 0.68, baseY + 1.92, z + 0.85);
        parent.add(p1);
      }
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.9, 8), new THREE.MeshStandardMaterial({ color: 0xb88446, roughness: 0.55, metalness: 0.35 }));
      jar.position.set(x - 1.45, baseY + 0.45, z + 0.55); jar.castShadow = !isMobilePerf;
      parent.add(jar);
    } else {
      [0xd97706, 0xdc2626, 0x84cc16, 0xf59e0b].forEach((col, i) => {
        const bx = x - 0.72 + (i % 2) * 1.44, bz = z - 0.42 + Math.floor(i / 2) * 0.96;
        addBox(parent, 0.74, 0.28, 0.70, bx, baseY + 1.04, bz, darkWood);
        addBox(parent, 0.50, 0.32, 0.48, bx, baseY + 1.24, bz, new THREE.MeshStandardMaterial({ color: col, roughness: 0.8 }));
      });
    }
    addLantern(parent, x, baseY + h - 0.38, z + 1.0, tex, { withLight: false, haloSize: 2.0 });
  }

  // -----------------------------------------------------------------------
  // 3. ประกอบโลกทั้ง 5 โซนในเมือง (อัปเกรดสถาปัตยกรรม + ขยายพื้นที่) + ป่าทิศใต้
  // -----------------------------------------------------------------------
  function buildWorld(tex) {
    const world = new THREE.Group();
    scene.add(world);
    const hasForest = Boolean(window.BiomeForest);

    const floorSouthMat   = createAssetMaterial('assets/map/floor_plaza.png', { repeatX: 22, repeatY: 6 }, drawFallbackCobble, { roughness: 0.9, bumpScale: 0.055 });
    const floorPlazaMat   = createAssetMaterial('assets/map/floor_plaza.png', { repeatX: 10, repeatY: 8 }, drawFallbackCobble, { roughness: 0.88, bumpScale: 0.06 });
    const floorWingMat    = createAssetMaterial('assets/map/floor_plaza.png', { repeatX: 6, repeatY: 8 },  drawFallbackCobble, { roughness: 0.9, bumpScale: 0.055 });
    const floorArenaMat   = createAssetMaterial('assets/map/floor_arena.png', { repeatX: 20, repeatY: 6 }, drawFallbackArena,  { roughness: 0.88, bumpScale: 0.065 });
    const wallLongMat     = createAssetMaterial('assets/map/wall_sandstone.png', { repeatX: 6, repeatY: 1, bumpStrength: 1.35 }, drawFallbackWall, { roughness: 0.92, bumpScale: 0.08 });
    const wallShortMat    = createAssetMaterial('assets/map/wall_sandstone.png', { repeatX: 2, repeatY: 1, bumpStrength: 1.3 },  drawFallbackWall, { roughness: 0.92, bumpScale: 0.075 });
    const mosaicMat       = createAssetMaterial('assets/map/rug_mosaic.png', { repeatX: 1, repeatY: 1, bumpStrength: 1.0 }, drawFallbackMosaic, { roughness: 0.88, bumpScale: 0.03 });

    const timberWallWide  = new THREE.MeshStandardMaterial({ map: tex.timberWallTex(3, 1), roughness: 0.92 });
    const timberWallSmall = new THREE.MeshStandardMaterial({ map: tex.timberWallTex(2, 1), roughness: 0.92 });
    const slateRoofMat    = new THREE.MeshStandardMaterial({ map: tex.slateRoofTex(4, 2), roughness: 0.88 });
    const autumnLeafMat   = new THREE.MeshStandardMaterial({ map: tex.autumnLeafTex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9 });

    const woodPlankMat = new THREE.MeshStandardMaterial({ map: tex.woodPlanks(2, 3), roughness: 0.9 });
    const stairMatA    = new THREE.MeshStandardMaterial({ map: tex.stairStoneTex('#a38659', '#c4a674', '#4a351e'), roughness: 0.86 });
    const stairMatB    = new THREE.MeshStandardMaterial({ map: tex.stairStoneTex('#8c7047', '#ab8e5e', '#3d2b17'), roughness: 0.88 });
    const sandMat      = new THREE.MeshStandardMaterial({ map: tex.sandRipples, roughness: 0.94 });
    const grassMat     = new THREE.MeshStandardMaterial({ map: tex.grassTex, roughness: 0.94 });
    const bannerMat    = new THREE.MeshStandardMaterial({ map: tex.crimsonBanner, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.85 });
    const trimStoneMat = new THREE.MeshStandardMaterial({ color: 0x9c7f54, roughness: 0.88 });
    const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x473420, roughness: 0.94 });
    const woodDarkMat  = new THREE.MeshStandardMaterial({ color: 0x3d2312, roughness: 0.95 });
    const windowMat    = new THREE.MeshBasicMaterial({ map: tex.windowTex });
    const aoMat        = new THREE.MeshBasicMaterial({ map: tex.aoStripTex, transparent: true, depthWrite: false });

    // ฐานรองพื้นอยู่ต่ำชัดเจน (-3.2) คลุมยาวไปถึงปลายป่า
    addBox(world, 170, 1.0, 210, 0, -3.2, 26.0, floorSouthMat, false, true);

    // --- โซน 1: ลานโอเอซิสทิศใต้ (ขยายกว้าง 76m) ---
    addBox(world, 76, 1.0, 14.6, 0, -0.5, 19.9, floorSouthMat, false, true);
    const grassL = new THREE.Mesh(new THREE.PlaneGeometry(21, 13), grassMat);
    grassL.rotation.x = -Math.PI * 0.5; grassL.position.set(-21.5, 0.03, 19.5); grassL.receiveShadow = !isMobilePerf;
    world.add(grassL);

    const sandR = new THREE.Mesh(new THREE.PlaneGeometry(21, 13), sandMat);
    sandR.rotation.x = -Math.PI * 0.5; sandR.position.set(21.5, 0.03, 19.5); sandR.receiveShadow = !isMobilePerf;
    world.add(sandR);

    addGroundAoStrip(world, 0, 0, 13.1, 74, 1.1, aoMat, 0);
    addGroundSunlightPatch(world, -6.5, 0, 17.5, 12, 8, tex.sunStripTex, -0.22);
    addGroundSunlightPatch(world, 7.0,  0, 19.5, 12, 8, tex.sunStripTex, -0.22);

    addBox(world, 15.6, 0.24, 5.8, 0, 0.02, 19.3, darkStoneMat, false, true);
    oasisWaterMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(14.8, 5.1),
      new THREE.MeshStandardMaterial({ map: tex.waterTex, emissive: 0x075985, emissiveIntensity: 0.28, roughness: 0.22, metalness: 0.25 })
    );
    oasisWaterMesh.rotation.x = -Math.PI * 0.5; oasisWaterMesh.position.set(0, 0.16, 19.3);
    world.add(oasisWaterMesh);

    buildOasisBridge(world, woodPlankMat, woodDarkMat, tex);
    buildCampfireSite(world, campfirePos.x, 0, campfirePos.z, darkStoneMat, tex);

    addWoodenFenceRow(world, -31.0, 14.5, -16.5, 14.5, 0, woodDarkMat);
    addWoodenFenceRow(world, 16.5,  14.5, 31.0,  14.5, 0, woodDarkMat);
    addPineTree(world, -26.5, 0, 17.5, 1.25);
    addPineTree(world, -22.5, 0, 23.2, 1.1);
    addPineTree(world, -17.5, 0, 24.0, 0.95);
    addBrazierPillar(world, 13.0, 0, 19.2, 3.0, trimStoneMat, wallShortMat, darkStoneMat, tex, false);
    addPixelPalm(world, 25.5, 0, 16.5);
    addPixelPalm(world, 23.5, 0, 23.2);

    // กำแพงเมืองด้านใต้ (ขยายคลุมถึง ±38)
    if (hasForest) {
      addBox(world, 34.0, 2.8, 2.4, -23.8, 1.4, 27.2, wallLongMat);
      addWallDetailing(world, { x: -23.8, y: 1.4, z: 27.2, width: 34.0, height: 2.8, depth: 2.4, facing: 'north', windows: 2, buttresses: 3 }, trimStoneMat, darkStoneMat, windowMat, tex, 0);
      addBox(world, 34.0, 2.8, 2.4, 23.8, 1.4, 27.2, wallLongMat);
      addWallDetailing(world, { x: 23.8, y: 1.4, z: 27.2, width: 34.0, height: 2.8, depth: 2.4, facing: 'north', windows: 2, buttresses: 3 }, trimStoneMat, darkStoneMat, windowMat, tex, 0);
    } else {
      addBox(world, 80, 2.8, 2.4, 0, 1.4, 27.2, wallLongMat);
      addWallDetailing(world, { x: 0, y: 1.4, z: 27.2, width: 72, height: 2.8, depth: 2.4, facing: 'north', windows: 6, buttresses: 6 }, trimStoneMat, darkStoneMat, windowMat, tex, 0);
    }

    // --- โซน 2: ลานตลาดกลาง (โปร่งโล่ง ไม่มีผ้าใบบัง + ธงพิธีสีแดงขลิบทอง) ---
    addBox(world, 28.0, 1.6, 22.0, 0, 0.8, -1.0, floorPlazaMat, true, true);
    addGroundAoStrip(world, 0, 1.6, 9.5, 27, 1.0, aoMat, 0);
    addGroundAoStrip(world, 0, 1.6, -11.5, 27, 1.0, aoMat, Math.PI);
    addGroundSunlightPatch(world, -2.5, 1.6, 1.2, 14, 9, tex.sunStripTex, -0.24);
    addGroundSunlightPatch(world, 3.8,  1.6, -5.8, 12, 8, tex.sunStripTex, -0.24);

    const mosaicMesh = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 5.6), mosaicMat);
    mosaicMesh.rotation.x = -Math.PI * 0.5; mosaicMesh.position.set(0, 1.64, 0.8); mosaicMesh.receiveShadow = !isMobilePerf;
    world.add(mosaicMesh);

    buildStringLightArch(world, -9.2, 9.2, 1.6, 4.8, tex);
    buildStringLightArch(world, -9.2, 9.2, 1.6, -3.2, tex);
    buildMerchantWagon(world, -8.8, 1.6, -5.1, tex);
    buildSavePedestal(world, pedestalPos.x, 1.6, pedestalPos.z, trimStoneMat, darkStoneMat, tex);

    buildStaircase(world, { cx: 0, cz: 11.3, width: 13.0, depth: 2.6, steps: 6, yStart: 1.6, yEnd: 0.0, axis: 'z' }, stairMatA, stairMatB);

    // ธงพิธีสีแดงขลิบทองทรงสูง 4 มุมลาน (แทนเสาธงเดิม ไม่ซ้อนกัน)
    addCrimsonBannerPole(world, -6.8, 1.6, 7.6, trimStoneMat, bannerMat);
    addCrimsonBannerPole(world, 6.8,  1.6, 7.6, trimStoneMat, bannerMat);
    addCrimsonBannerPole(world, -6.8, 1.6, -9.2, trimStoneMat, bannerMat);
    addCrimsonBannerPole(world, 6.8,  1.6, -9.2, trimStoneMat, bannerMat);

    // กระถางคบเพลิงหินอุ่นๆ ขนาบหัวบันไดทิศเหนือและทิศใต้
    addLowBrazier(world, -8.4, 1.6, -11.0, trimStoneMat, darkStoneMat, tex);
    addLowBrazier(world,  8.4, 1.6, -11.0, trimStoneMat, darkStoneMat, tex);
    addLowBrazier(world, -8.8, 1.6,   9.2, trimStoneMat, darkStoneMat, tex);
    addLowBrazier(world,  8.8, 1.6,   9.2, trimStoneMat, darkStoneMat, tex);

    addBox(world, 31.5, 2.6, 2.6, -22.25, 1.3, 11.3, wallLongMat);
    addWallDetailing(world, { x: -22.25, y: 1.3, z: 11.3, width: 31.5, height: 2.6, depth: 2.6, facing: 'south', windows: 3, buttresses: 3 }, trimStoneMat, darkStoneMat, windowMat, tex, 0.5);
    addBox(world, 31.5, 2.6, 2.6, 22.25, 1.3, 11.3, wallLongMat);
    addWallDetailing(world, { x: 22.25, y: 1.3, z: 11.3, width: 31.5, height: 2.6, depth: 2.6, facing: 'south', windows: 3, buttresses: 3 }, trimStoneMat, darkStoneMat, windowMat, tex, -0.5);

    [-6.9, 6.9].forEach((px) => {
      addBox(world, 1.1, 3.0, 1.1, px, 1.5, 10.2, trimStoneMat);
      addLantern(world, px, 3.35, 10.2, tex, { withLight: false, haloSize: 2.0 });
    });

    const awningDark  = new THREE.MeshStandardMaterial({ map: tex.awning('#473b2c', '#362c20'), roughness: 0.95 });
    const awningGreen = new THREE.MeshStandardMaterial({ map: tex.awning('#3e4e35', '#2d3b27'), roughness: 0.95 });
    const awningRed   = new THREE.MeshStandardMaterial({ map: tex.awning('#8c2a1e', '#6d1e15'), roughness: 0.92 });
    buildMarketStall(world, -11.4, 1.6, 0.2,   awningDark,  false, tex);
    buildMarketStall(world, 11.4,  1.6, 0.2,   awningRed,   true,  tex);
    buildMarketStall(world, -11.4, 1.6, -10.1, awningGreen, false, tex);
    buildMarketStall(world, 11.4,  1.6, -10.1, awningGreen, true,  tex);

    const plazaLight = new THREE.PointLight(0xffbe66, 1.85, 26, 1.45);
    plazaLight.position.set(0, 6.8, -0.5);
    world.add(plazaLight);
    flickeringLights.push({ light: plazaLight, baseIntensity: 1.85, phase: 0.4 });

    // --- โซน 3: ย่านโรงเตี๊ยมฝั่งตะวันตก (ขยายกว้างขึ้น + หลังคาจั่วสองด้าน + Dormer) ---
    addBox(world, 21.0, 2.8, 22.0, -27.1, 1.4, -1.0, floorWingMat, true, true);
    addGroundSunlightPatch(world, -21.5, 2.8, -2.5, 9, 8, tex.sunStripTex, -0.20);
    buildStaircase(world, { cx: -15.3, cz: 4.25,  width: 2.6, depth: 4.5, steps: 5, yStart: 2.8, yEnd: 1.6, axis: 'x' }, stairMatA, stairMatB);
    buildStaircase(world, { cx: -15.3, cz: -6.25, width: 2.6, depth: 4.5, steps: 5, yStart: 2.8, yEnd: 1.6, axis: 'x' }, stairMatA, stairMatB);

    [[8.25, 3.5], [-1.0, 6.0], [-10.25, 3.5]].forEach(([cz, d]) => {
      addBox(world, 2.6, 3.1, d, -15.3, 1.55, cz, wallShortMat);
      addBox(world, 2.8, 0.22, d + 0.1, -15.3, 3.15, cz, trimStoneMat);
    });
    addGroundAoStrip(world, -17.1, 2.8, -1.0, 1.0, 21, aoMat, Math.PI * 0.5);

    const tavY = 2.8;
    // โรงเตี๊ยมหลักสไตล์ Half-Timbered
    addBox(world, 8.6, 5.2, 14.2, -30.8, tavY + 2.6, -2.5, timberWallWide);
    addWallDetailing(world, { x: -30.8, y: tavY + 2.6, z: -2.5, width: 8.6, height: 5.2, depth: 14.2, facing: 'east', windows: 3, buttresses: 3 }, trimStoneMat, darkStoneMat, windowMat, tex, 0.45);
    addBox(world, 8.9, 0.36, 14.6, -30.8, tavY + 5.3, -2.5, trimStoneMat);

    // หลังคาจั่วสองด้านสไตล์ยุโรป + หน้าต่างห้องใต้หลังคา (Dormer)
    const roofBaseY = tavY + 5.45;
    const roofRise = 3.2;
    const halfSpan = 4.9;
    const slopeLen = Math.hypot(halfSpan, roofRise);
    const slopeAng = Math.atan2(roofRise, halfSpan);

    const gableShape = new THREE.Shape();
    gableShape.moveTo(-4.3, 0);
    gableShape.lineTo(4.3, 0);
    gableShape.lineTo(0, roofRise - 0.05);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 14.2, bevelEnabled: false });
    gableGeo.translate(0, 0, -7.1);
    const gableBody = new THREE.Mesh(gableGeo, timberWallWide);
    gableBody.position.set(-30.8, roofBaseY, -2.5);
    gableBody.castShadow = !isMobilePerf;
    gableBody.receiveShadow = !isMobilePerf;
    world.add(gableBody);

    const roofEast = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.24, 15.0), slateRoofMat);
    roofEast.position.set(-30.8 + halfSpan * 0.5, roofBaseY + roofRise * 0.5, -2.5);
    roofEast.rotation.z = -slopeAng;
    roofEast.castShadow = !isMobilePerf;
    roofEast.receiveShadow = !isMobilePerf;
    world.add(roofEast);

    const roofWest = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.24, 15.0), slateRoofMat);
    roofWest.position.set(-30.8 - halfSpan * 0.5, roofBaseY + roofRise * 0.5, -2.5);
    roofWest.rotation.z = slopeAng;
    roofWest.castShadow = !isMobilePerf;
    roofWest.receiveShadow = !isMobilePerf;
    world.add(roofWest);

    addBox(world, 0.42, 0.42, 15.2, -30.8, roofBaseY + roofRise + 0.08, -2.5, woodDarkMat);

    // หน้าต่างห้องใต้หลังคา (Dormer) หันหน้าเข้าลานโรงเตี๊ยม
    addBox(world, 2.2, 1.5, 2.4, -28.4, roofBaseY + 1.55, -1.5, timberWallSmall);
    addBox(world, 2.5, 0.22, 2.8, -28.4, roofBaseY + 2.38, -1.5, slateRoofMat);
    const dormerWin = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.05), windowMat);
    dormerWin.rotation.y = Math.PI * 0.5;
    dormerWin.position.set(-27.28, roofBaseY + 1.55, -1.5);
    world.add(dormerWin);

    // ปล่องไฟอิฐ (ความสูงพ้นสันหลังคาใหม่)
    addBox(world, 1.3, 3.2, 1.3, -29.8, roofBaseY + 2.6, -6.5, wallShortMat);

    const wDoor = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.6), new THREE.MeshStandardMaterial({ map: tex.redDoor, roughness: 0.85 }));
    wDoor.rotation.y = Math.PI * 0.5; wDoor.position.set(-26.46, tavY + 1.3, -1.5);
    world.add(wDoor);
    addBox(world, 0.75, 0.18, 2.4, -26.15, tavY + 2.8, -1.5, slateRoofMat);
    addBox(world, 1.5, 0.12, 0.12, -25.85, tavY + 3.8, 1.8, woodDarkMat);
    const signBoard = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.05), new THREE.MeshStandardMaterial({ map: tex.innSign, alphaTest: 0.4, side: THREE.DoubleSide }));
    signBoard.position.set(-25.35, tavY + 3.15, 1.8);
    world.add(signBoard);
    addLantern(world, -25.9, tavY + 2.4, -3.2, tex, { withLight: true, colorHex: 0xffa63d, intensity: 2.0, distance: 16, haloSize: 2.3 });

    // บ้านชาวเมืองฝั่งตะวันตกเฉียงใต้ + ต้นไม้ใบส้ม-แดง & สนไซเปรส
    buildTimberCottage(world, -31.2, tavY, 7.8, Math.PI * 0.5, timberWallSmall, slateRoofMat, windowMat, woodDarkMat, trimStoneMat, tex);
    addAutumnTree(world, -26.2, tavY, 6.6, 1.05, autumnLeafMat, woodDarkMat);
    addCypressTree(world, -25.8, tavY, -10.5, 1.05, woodDarkMat);

    // --- โซน 4: ย่านช่างตีเหล็กตะวันออก (ขยายกว้างขึ้น + บ้านไม้โครงปูน Octopath) ---
    addBox(world, 21.0, 2.8, 22.0, 27.1, 1.4, -1.0, floorWingMat, true, true);
    addGroundSunlightPatch(world, 21.5, 2.8, 0.5, 9, 9, tex.sunStripTex, -0.25);
    buildStaircase(world, { cx: 15.3, cz: 4.25,  width: 2.6, depth: 4.5, steps: 5, yStart: 1.6, yEnd: 2.8, axis: 'x' }, stairMatA, stairMatB);
    buildStaircase(world, { cx: 15.3, cz: -6.25, width: 2.6, depth: 4.5, steps: 5, yStart: 1.6, yEnd: 2.8, axis: 'x' }, stairMatA, stairMatB);

    [[8.25, 3.5], [-1.0, 6.0], [-10.25, 3.5]].forEach(([cz, d]) => {
      addBox(world, 2.6, 3.1, d, 15.3, 1.55, cz, wallShortMat);
      addBox(world, 2.8, 0.22, d + 0.1, 15.3, 3.15, cz, trimStoneMat);
    });
    addGroundAoStrip(world, 17.1, 2.8, -1.0, 1.0, 21, aoMat, -Math.PI * 0.5);

    const eastY = 2.8;
    addBox(world, 8.6, 4.8, 15.2, 30.8, eastY + 2.4, -2.0, timberWallWide);
    addWallDetailing(world, { x: 30.8, y: eastY + 2.4, z: -2.0, width: 8.6, height: 4.8, depth: 15.2, facing: 'west', windows: 3, buttresses: 3 }, trimStoneMat, darkStoneMat, windowMat, tex, -0.45);
    addBox(world, 8.9, 0.34, 15.6, 30.8, eastY + 4.9, -2.0, trimStoneMat);

    buildBlacksmithForge(world, 24.8, eastY, -5.5, wallShortMat, trimStoneMat, darkStoneMat, tex);

    addBox(world, 2.2, 0.18, 6.2, 25.4, eastY + 4.95, 2.2, woodPlankMat);
    addBox(world, 0.14, 4.8, 0.14, 24.5, eastY + 2.4, 4.8, woodDarkMat);
    addBox(world, 0.14, 4.8, 0.14, 24.5, eastY + 2.4, -0.4, woodDarkMat);
    addBox(world, 0.12, 5.1, 0.12, 24.4, eastY + 2.55, 3.6, woodDarkMat);
    addBox(world, 0.12, 5.1, 0.12, 24.4, eastY + 2.55, 4.3, woodDarkMat);
    for (let r = 0; r < 8; r++) addBox(world, 0.10, 0.09, 0.78, 24.4, eastY + 0.55 + r * 0.58, 3.95, woodDarkMat);

    const pagodaRoof = new THREE.Mesh(new THREE.ConeGeometry(7.2, 2.5, 4), slateRoofMat);
    pagodaRoof.rotation.y = Math.PI * 0.25; pagodaRoof.position.set(30.6, eastY + 6.1, -2.0); pagodaRoof.castShadow = !isMobilePerf;
    world.add(pagodaRoof);

    addBox(world, 6.6, 3.8, 9.6, 31.4, eastY + 6.9, -3.5, timberWallSmall);
    addWallDetailing(world, { x: 31.4, y: eastY + 6.9, z: -3.5, width: 6.6, height: 3.8, depth: 9.6, facing: 'west', windows: 2, buttresses: 2 }, trimStoneMat, darkStoneMat, windowMat, tex, 0);
    addBox(world, 6.9, 0.30, 9.9, 31.4, eastY + 8.9, -3.5, trimStoneMat);

    const eDoor = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.5), new THREE.MeshStandardMaterial({ map: tex.redDoor, roughness: 0.85 }));
    eDoor.rotation.y = -Math.PI * 0.5; eDoor.position.set(26.46, eastY + 1.25, 1.2);
    world.add(eDoor);
    addBox(world, 0.75, 0.18, 2.4, 26.15, eastY + 2.7, 1.2, slateRoofMat);

    // บ้านพ่อค้าฝั่งตะวันออกเฉียงใต้ + ต้นไม้ใบส้ม-แดง & สนไซเปรส
    buildTimberCottage(world, 31.2, eastY, 8.0, -Math.PI * 0.5, timberWallSmall, slateRoofMat, windowMat, woodDarkMat, trimStoneMat, tex);
    addAutumnTree(world, 25.8, eastY, 7.0, 1.05, autumnLeafMat, woodDarkMat);
    addCypressTree(world, 25.4, eastY, -10.5, 1.05, woodDarkMat);

    // --- โซน 5: ลานประลองโบราณทิศเหนือ + ประตูดันเจี้ยน (ขยายกว้าง 76m) ---
    addBox(world, 76.0, 3.2, 19.0, 0, 1.6, -24.1, floorArenaMat, true, true);
    addGroundAoStrip(world, 0, 3.2, -30.0, 74, 1.4, aoMat, 0);
    addGroundSunlightPatch(world, -4.5, 3.2, -21.5, 11, 8, tex.sunStripTex, -0.22);
    addGroundSunlightPatch(world, 5.2,  3.2, -23.0, 11, 8, tex.sunStripTex, -0.22);

    const sealMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(11.5, 11.5),
      new THREE.MeshBasicMaterial({ map: tex.sunSeal, transparent: true, opacity: 0.72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 })
    );
    sealMesh.rotation.x = -Math.PI * 0.5; sealMesh.position.set(0, 3.25, -22.2);
    world.add(sealMesh);

    buildStaircase(world, { cx: 0,     cz: -13.3, width: 15.0, depth: 2.6, steps: 6, yStart: 3.2, yEnd: 1.6, axis: 'z' }, stairMatA, stairMatB);
    buildStaircase(world, { cx: -20.5, cz: -13.3, width: 5.0,  depth: 2.6, steps: 3, yStart: 3.2, yEnd: 2.8, axis: 'z' }, stairMatA, stairMatB);
    buildStaircase(world, { cx: 20.5,  cz: -13.3, width: 5.0,  depth: 2.6, steps: 3, yStart: 3.2, yEnd: 2.8, axis: 'z' }, stairMatA, stairMatB);

    [[-30.5, 15.0], [-12.75, 10.5], [12.75, 10.5], [30.5, 15.0]].forEach(([wx, w]) => {
      addBox(world, w, 3.5, 2.6, wx, 1.75, -13.3, wallShortMat);
      addBox(world, w + 0.1, 0.22, 2.8, wx, 3.55, -13.3, trimStoneMat);
    });

    // สนไซเปรสและต้นไม้ใบส้ม-แดงประดับมุมลานประลองทิศเหนือ
    addCypressTree(world, -9.2, 3.2, -15.6, 1.05, woodDarkMat);
    addCypressTree(world,  9.2, 3.2, -15.6, 1.05, woodDarkMat);
    addAutumnTree(world, -28.5, 3.2, -16.8, 1.15, autumnLeafMat, woodDarkMat);
    addAutumnTree(world,  28.5, 3.2, -16.8, 1.15, autumnLeafMat, woodDarkMat);

    [[-11.5, -18.5], [11.5, -18.5], [-11.5, -26.2], [11.5, -26.2]].forEach(([bx, bz]) => {
      addBrazierPillar(world, bx, 3.2, bz, 3.6, trimStoneMat, wallShortMat, darkStoneMat, tex, false);
    });

    const arenaLight = new THREE.PointLight(0xffb454, 1.9, 24, 1.45);
    arenaLight.position.set(0, 8.8, -21.8);
    world.add(arenaLight);
    flickeringLights.push({ light: arenaLight, baseIntensity: 1.9, phase: 1.5 });

    addBox(world, 29.0, 9.8, 3.4, -21.5, 8.1, -31.8, wallLongMat);
    addWallDetailing(world, { x: -21.5, y: 8.1, z: -31.8, width: 28.0, height: 9.8, depth: 3.4, facing: 'south', windows: 2, buttresses: 3 }, trimStoneMat, darkStoneMat, windowMat, tex, 0.5);
    addBox(world, 29.0, 9.8, 3.4, 21.5, 8.1, -31.8, wallLongMat);
    addWallDetailing(world, { x: 21.5, y: 8.1, z: -31.8, width: 28.0, height: 9.8, depth: 3.4, facing: 'south', windows: 2, buttresses: 3 }, trimStoneMat, darkStoneMat, windowMat, tex, -0.5);
    addBox(world, 3.0, 7.2, 20.5, -35.5, 6.7, -22.5, wallLongMat);
    addWallDetailing(world, { x: -35.5, y: 6.7, z: -22.5, width: 3.0, height: 7.2, depth: 19.5, facing: 'east', windows: 2, buttresses: 3 }, trimStoneMat, darkStoneMat, windowMat, tex, 0);
    addBox(world, 3.0, 7.2, 20.5, 35.5, 6.7, -22.5, wallLongMat);
    addWallDetailing(world, { x: 35.5, y: 6.7, z: -22.5, width: 3.0, height: 7.2, depth: 19.5, facing: 'west', windows: 2, buttresses: 3 }, trimStoneMat, darkStoneMat, windowMat, tex, 0);

    buildDungeonGate(world, 3.2, -31.6, tex);

    // --- หีบสมบัติ 4 จุดในเมือง ---
    [
      { id: 'chest_west',  x: -22.2, z: 7.4,   rotY: 0.4,  rewardText: 'ได้รับ เหรียญทองโบราณ +150G จากซอกโรงเตี๊ยม!' },
      { id: 'chest_east',  x: 21.6,  z: 7.4,   rotY: -0.4, rewardText: 'ได้รับ แร่เหล็กตีดาบ +3 จากคลังช่างตีเหล็ก!' },
      { id: 'chest_south', x: -6.4,  z: 24.4,  rotY: 0.4,  rewardText: 'ได้รับ โพชั่นโอเอซิสฟื้นพลัง +2!' },
      { id: 'chest_north', x: -24.5, z: -26.5, rotY: 0.6,  rewardText: 'ได้รับ ผลึกอาร์เคนโบราณ +1 จากลานประลอง!' },
    ].forEach((c) => addTreasureChest(world, c));

    // --- เชื่อมต่อไบโอมป่าพฤกษาโบราณ (js/biome_forest.js) ---
    if (hasForest) {
      window.BiomeForest.init(scene, {
        makePixelTex,
        addBox,
        createChibiPixelTexture,
        createSpriteBillboard,
        tex,
        wallShortMat,
        trimStoneMat,
      });
      colliders.push(
        { minX: -40.0, maxX: -4.3, minZ: 25.8, maxZ: 28.8, label: 'south_outer_wall_l' },
        { minX: 4.3,   maxX: 40.0, minZ: 25.8, maxZ: 28.8, label: 'south_outer_wall_r' }
      );
      const fCols = window.BiomeForest.getColliders();
      for (let i = 0; i < fCols.length; i++) colliders.push(fCols[i]);
    }

    // --- ลำแสงแดด/จันทร์ + ควันเตาหลอม + ฝุ่นทอง + หิ่งห้อย ---
    const rayTex = makePixelTex(64, 64, (g) => {
      g.clearRect(0, 0, 64, 64);
      for (let y = 0; y < 64; y++) {
        const vy = Math.pow(1 - y / 64, 1.45);
        for (let x = 0; x < 64; x++) {
          const hx = Math.sin((x / 63) * Math.PI);
          const a = vy * hx * hx * 0.16;
          if (a > 0.005) { g.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`; g.fillRect(x, y, 1, 1); }
        }
      }
    });
    if (!isMobilePerf) {
      [[-1.8, -4.0], [2.4, 1.5], [-4.5, -21.5], [-11.5, 18.5]].forEach(([rx, rz]) => {
        const mat = new THREE.MeshBasicMaterial({ map: rayTex, color: 0xffd478, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
        const beam = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 12.0), mat);
        beam.position.set(rx, 6.4, rz); beam.rotation.z = -0.22;
        world.add(beam);
        lightBeams.push({ mat, baseOpacity: 0.85 });
      });
    }

    const smokeCount = isMobilePerf ? 18 : 44;
    const smokePos = new Float32Array(smokeCount * 3);
    smokeVel = [];
    for (let i = 0; i < smokeCount; i++) {
      const isForge = i < Math.floor(smokeCount * 0.55);
      const sx = isForge ? 25.15 : campfirePos.x, sy = isForge ? 8.5 : 0.8, sz = isForge ? -5.5 : campfirePos.z;
      smokePos[i * 3] = sx + (Math.random() - 0.5) * 0.8;
      smokePos[i * 3 + 1] = sy + Math.random() * 4.5;
      smokePos[i * 3 + 2] = sz + (Math.random() - 0.5) * 0.8;
      smokeVel.push({ ox: sx, oy: sy, oz: sz, vy: isForge ? (0.85 + Math.random() * 0.5) : (0.65 + Math.random() * 0.6), maxH: isForge ? 5.2 : 3.2, phase: Math.random() * Math.PI * 2 });
    }
    const smokeGeo = new THREE.BufferGeometry();
    smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
    const smokeTex = makePixelTex(16, 16, (g) => {
      const gr = g.createRadialGradient(8, 8, 1, 8, 8, 8);
      gr.addColorStop(0, 'rgba(226,232,240,0.52)'); gr.addColorStop(0.6, 'rgba(148,163,184,0.22)'); gr.addColorStop(1, 'rgba(148,163,184,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 16, 16);
    });
    smokePoints = new THREE.Points(smokeGeo, new THREE.PointsMaterial({ size: 0.95, map: smokeTex, transparent: true, depthWrite: false, opacity: 0.65 }));
    scene.add(smokePoints);

    const dustCount = 240;
    activeDustCount = isMobilePerf ? 65 : dustCount;
    const dustPositions = new Float32Array(dustCount * 3);
    dustVel = [];
    for (let i = 0; i < dustCount; i++) {
      dustPositions[i * 3] = (Math.random() - 0.5) * 66;
      dustPositions[i * 3 + 1] = 1.2 + Math.random() * 8.5;
      dustPositions[i * 3 + 2] = -30 + Math.random() * 56;
      dustVel.push({ vx: (Math.random() - 0.4) * 0.28, vy: 0.12 + Math.random() * 0.24, phase: Math.random() * Math.PI * 2 });
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    dustGeo.setDrawRange(0, activeDustCount);
    const dustTex = makePixelTex(16, 16, (g) => {
      const gr = g.createRadialGradient(8, 8, 1, 8, 8, 8);
      gr.addColorStop(0, 'rgba(255,235,175,0.9)'); gr.addColorStop(0.5, 'rgba(255,185,85,0.35)'); gr.addColorStop(1, 'rgba(255,170,70,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 16, 16);
    });
    dustPoints = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 0.24, map: dustTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.72 }));
    scene.add(dustPoints);

    const ffCount = 70;
    activeFireflyCount = isMobilePerf ? 20 : ffCount;
    const ffPos = new Float32Array(ffCount * 3);
    fireflyVel = [];
    for (let i = 0; i < ffCount; i++) {
      const fx = (Math.random() - 0.5) * 60, fy = 0.8 + Math.random() * 4.2, fz = -24 + Math.random() * 48;
      ffPos[i * 3] = fx; ffPos[i * 3 + 1] = fy; ffPos[i * 3 + 2] = fz;
      fireflyVel.push({ bx: fx, by: fy, bz: fz, phase: Math.random() * Math.PI * 2, spd: 0.8 + Math.random() * 0.9 });
    }
    const ffGeo = new THREE.BufferGeometry();
    ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
    ffGeo.setDrawRange(0, activeFireflyCount);
    const ffTex = makePixelTex(16, 16, (g) => {
      const gr = g.createRadialGradient(8, 8, 1, 8, 8, 8);
      gr.addColorStop(0, 'rgba(255,255,210,1)'); gr.addColorStop(0.4, 'rgba(125,211,252,0.7)'); gr.addColorStop(1, 'rgba(56,189,248,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 16, 16);
    });
    fireflyPoints = new THREE.Points(ffGeo, new THREE.PointsMaterial({ size: 0.42, map: ffTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.0 }));
    scene.add(fireflyPoints);

    // --- NPC ชาวเมือง 5 จุด (ปรับพิกัดให้ตรงกับอาคารใหม่) ---
    [
      { name: 'พ่อค้าเกวียนคาราวาน', x: -7.5, z: -2.4, msg: 'พ่อค้า: "ประตูเมืองทิศใต้เปิดออกสู่ป่าต้นไม้ยักษ์แล้วนะ ลองเดินข้ามสะพานโอเอซิสออกไปสำรวจสิ!"', pal: { hair: '#cbd5e1', hairLight: '#f8fafc', cloak: '#785e3c', accent: '#d6c19b', boots: '#3a2314' } },
      { name: 'แม่ค้าเครื่องปั้นดินเผา', x: 8.4, z: 0.6, msg: 'แม่ค้า: "ได้ยินว่ามีหีบสมบัติซ่อนอยู่ทั้งในเมืองและในป่าพฤกษาโบราณด้านใต้ด้วยล่ะ"', pal: { hair: '#9a3412', hairLight: '#ea580c', cloak: '#6b4226', accent: '#eab308', boots: '#2d1a0d' } },
      { name: 'เจ้าสำนักโรงเตี๊ยม', x: -23.6, z: -1.4, msg: 'เจ้าสำนัก: "เหนื่อยจากการเดินทางก็แวะพักที่กองไฟริมบึงโอเอซิสด้านใต้ได้เสมอนะนักผจญภัย"', pal: { hair: '#8b5e34', hairLight: '#c29058', cloak: '#475569', accent: '#cbd5e1', boots: '#2b1b12' } },
      { name: 'ช่างตีเหล็กแห่งสุริยัน', x: 21.4, z: -4.2, msg: 'ช่างตีเหล็ก: "เตาหลอมพร้อมตีอาวุธระดับคลาส 2 แล้ว! ก่อนเข้าประตูดันเจี้ยนทิศเหนืออย่าลืมเตรียมตัวให้ดี"', pal: { hair: '#334155', hairLight: '#94a3b8', cloak: '#7c2d12', accent: '#fb923c', boots: '#1c1917' } },
      { name: 'นักเดินทางรอบกองไฟ', x: -9.2, z: 18.4, msg: 'นักเดินทาง: "เดินตรงผ่านสะพานไม้ไปทางใต้จะเจอซุ้มประตูเมืองออกสู่ป่าต้นไม้ยักษ์เลย!"', pal: { hair: '#0f766e', hairLight: '#5eead4', cloak: '#1e3a5f', accent: '#38bdf8', boots: '#1e293b' } },
    ].forEach((cfg) => {
      const sp = createSpriteBillboard(createChibiPixelTexture(cfg.pal, 0), 1.38, 1.85);
      const elev = getElevation(cfg.x, cfg.z);
      sp.position.set(cfg.x, elev + 0.92, cfg.z);
      scene.add(sp);
      const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.speechBubbleTex, transparent: true, opacity: 0.92, depthWrite: false }));
      bubble.scale.set(0.86, 0.58, 1); bubble.position.set(cfg.x, elev + 2.25, cfg.z);
      scene.add(bubble);
      npcList.push({ name: cfg.name, msg: cfg.msg, x: cfg.x, y: elev, z: cfg.z, mesh: sp, bubble, baseY: elev + 0.92, phase: Math.random() * Math.PI * 2 });
    });

    const heroPal = { hair: '#7c2d12', hairLight: '#c2410c', cloak: '#991b1b', accent: '#f59e0b', boots: '#29150b' };
    heroFrames = [0, 1, 2].map((f) => createChibiPixelTexture(heroPal, f));
    heroMesh = createSpriteBillboard(heroFrames[0], 1.48, 1.98);
    scene.add(heroMesh);

    heroLight = new THREE.PointLight(0xffcb7d, 0.9, 7.2, 1.75);
    heroLight.position.set(0, 2.8, 2.8);
    scene.add(heroLight);

    debugGroup = new THREE.Group();
    debugGroup.visible = false;
    const dbgMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true });
    colliders.forEach((b) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(b.maxX - b.minX, 3.0, b.maxZ - b.minZ), dbgMat);
      m.position.set((b.minX + b.maxX) * 0.5, 2.2, (b.minZ + b.maxZ) * 0.5);
      debugGroup.add(m);
    });
    scene.add(debugGroup);
  }

  // -----------------------------------------------------------------------
  // 4. ระบบความสูงต่างระดับ, ชนสิ่งกีดขวาง, โต้ตอบ [F] และมินิแมพ (รวมป่า)
  // -----------------------------------------------------------------------
  function getElevation(x, z) {
    if (window.BiomeForest) {
      const fe = window.BiomeForest.getElevation(x, z);
      if (fe !== null) return fe;
    }
    if (z >= 15.8 && z <= 22.8 && Math.abs(x) <= 2.35) {
      if (z < 16.8) return 0.35 * ((z - 15.8) / 1.0);
      if (z > 21.8) return 0.35 * ((22.8 - z) / 1.0);
      return 0.35;
    }
    if (z >= 12.6) return 0.0;
    if (z > 10.0) return 1.6 * Math.max(0, Math.min(1, (12.6 - z) / 2.6));
    if (z <= -14.6) return 3.2;
    if (z < -12.0) {
      const t = Math.max(0, Math.min(1, (-12.0 - z) / 2.6));
      return (x <= -16.6 || x >= 16.6) ? (2.8 + 0.4 * t) : (1.6 + 1.6 * t);
    }
    if (x <= -16.6) return 2.8;
    if (x < -14.0) return 1.6 + 1.2 * Math.max(0, Math.min(1, (-14.0 - x) / 2.6));
    if (x >= 16.6) return 2.8;
    if (x > 14.0) return 1.6 + 1.2 * Math.max(0, Math.min(1, (x - 14.0) / 2.6));
    return 1.6;
  }

  function getZoneName(x, z) {
    if (window.BiomeForest) {
      const fz = window.BiomeForest.getZoneName(x, z);
      if (fz) return fz;
    }
    if (z <= -14.0) return 'ANCIENT SANCTUM ARENA (NORTH)';
    if (z >= 12.0)  return 'OASIS BRIDGE & CAMPFIRE (SOUTH)';
    if (x <= -15.5) return 'WEST TAVERN QUARTER';
    if (x >= 15.5)  return 'EAST BLACKSMITH FORGE';
    return 'GOLDEN BAZAAR PLAZA';
  }

  function getDungeonPortalState(hero) {
    if (!hero) return { isNear: false, distance: 999, portal: DUNGEON_PORTAL };
    const dist = Math.hypot(hero.x - DUNGEON_PORTAL.x, hero.z - DUNGEON_PORTAL.z);
    return { isNear: dist <= DUNGEON_PORTAL.triggerRadius, distance: dist, portal: DUNGEON_PORTAL };
  }

  function getInteractableState(hero) {
    if (!hero) return null;
    if (window.BiomeForest && hero.z >= 26.0) {
      const fi = window.BiomeForest.getInteractableState(hero);
      if (fi) return fi;
    }
    if (getDungeonPortalState(hero).isNear) {
      return { type: 'portal', tag: 'ABYSSAL SANCTUM RIFT', label: 'กด [F] เพื่อเข้าสู่ดันเจี้ยน', accent: '#e879f9', x: DUNGEON_PORTAL.x, y: DUNGEON_PORTAL.y, z: DUNGEON_PORTAL.z };
    }
    for (let i = 0; i < chestList.length; i++) {
      const c = chestList[i];
      if (!c.opened && Math.hypot(hero.x - c.x, hero.z - c.z) <= 2.4) {
        return { type: 'chest', ref: c, tag: 'TREASURE CHEST', label: 'กด [F] เปิดหีบสมบัติ', accent: '#facc15', x: c.x, y: c.y, z: c.z };
      }
    }
    if (Math.hypot(hero.x - campfirePos.x, hero.z - campfirePos.z) <= 2.9) {
      return { type: 'campfire', tag: 'OASIS CAMPFIRE', label: 'กด [F] นั่งพักฟื้นฟูพลังรอบกองไฟ', accent: '#fb923c', x: campfirePos.x, y: campfirePos.y, z: campfirePos.z };
    }
    if (Math.hypot(hero.x - pedestalPos.x, hero.z - pedestalPos.z) <= 2.4) {
      return { type: 'pedestal', tag: 'CHRONICLE PEDESTAL', label: 'กด [F] บันทึกการเดินทาง', accent: '#38bdf8', x: pedestalPos.x, y: pedestalPos.y, z: pedestalPos.z };
    }
    for (let i = 0; i < npcList.length; i++) {
      const n = npcList[i];
      if (Math.hypot(hero.x - n.x, hero.z - n.z) <= 2.5) {
        return { type: 'npc', ref: n, tag: n.name, label: `กด [F] พูดคุยกับ ${n.name}`, accent: '#fde68a', x: n.x, y: n.y, z: n.z };
      }
    }
    return null;
  }

  function triggerInteract(hero) {
    if (window.BiomeForest && hero && hero.z >= 26.0) {
      const fr = window.BiomeForest.triggerInteract(hero);
      if (fr) return fr;
    }
    const target = getInteractableState(hero);
    if (!target) return null;
    if (target.type === 'chest' && target.ref && !target.ref.opened) {
      target.ref.opened = true;
      return { type: 'chest', message: target.ref.rewardText, x: target.x, y: target.y, z: target.z, color: 0xfacc15 };
    }
    if (target.type === 'campfire') {
      return { type: 'campfire', message: 'พักผ่อนริมกองไฟโอเอซิส — พลังชีวิตและพลังเวทฟื้นฟูเต็ม 100%!', x: target.x, y: target.y, z: target.z, color: 0xfb923c };
    }
    if (target.type === 'pedestal') {
      const cityOpened = chestList.filter((c) => c.opened).length;
      const fmd = window.BiomeForest ? window.BiomeForest.getMinimapData() : { chests: [] };
      const forestOpened = fmd.chests.filter((c) => c.opened).length;
      const total = chestList.length + fmd.chests.length;
      return { type: 'pedestal', message: `บันทึกความคืบหน้าเรียบร้อย! (เก็บหีบสมบัติแล้ว ${cityOpened + forestOpened}/${total} ใบ)`, x: target.x, y: target.y, z: target.z, color: 0x38bdf8 };
    }
    if (target.type === 'npc' && target.ref) {
      return { type: 'npc', message: target.ref.msg, x: target.x, y: target.y, z: target.z, color: 0xfde68a };
    }
    return target;
  }

  function getMinimapData() {
    const chests = chestList.map((c) => ({ x: c.x, z: c.z, opened: c.opened }));
    const npcs = npcList.map((n) => ({ x: n.x, z: n.z }));
    if (window.BiomeForest) {
      const fmd = window.BiomeForest.getMinimapData();
      fmd.chests.forEach((c) => chests.push(c));
      fmd.npcs.forEach((n) => npcs.push(n));
    }
    return {
      bounds: BOUNDS, portal: DUNGEON_PORTAL, campfire: campfirePos, pedestal: pedestalPos,
      chests, npcs, timeIcon: TIME_PRESETS[timeIdx].icon, timeId: TIME_PRESETS[timeIdx].id,
    };
  }

  function resolveCollision(entity) {
    const r = entity.r || 0.45;
    entity.x = Math.max(BOUNDS.minX + r, Math.min(BOUNDS.maxX - r, entity.x));
    entity.z = Math.max(BOUNDS.minZ + r, Math.min(BOUNDS.maxZ - r, entity.z));
    for (let i = 0; i < colliders.length; i++) {
      const box = colliders[i];
      const cx = Math.max(box.minX, Math.min(entity.x, box.maxX));
      const cz = Math.max(box.minZ, Math.min(entity.z, box.maxZ));
      const dx = entity.x - cx, dz = entity.z - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < r * r) {
        const dist = Math.sqrt(dSq) || 0.0001;
        const push = r - dist;
        entity.x += (dx / dist) * push;
        entity.z += (dz / dist) * push;
      }
    }
    entity.y = getElevation(entity.x, entity.z);
  }

  function screenToWorld(clientX, clientY, planeY = 1.6) {
    if (!camera || !renderer) return null;
    const rect = renderer.domElement.getBoundingClientRect();
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    groundPlane.set(upVec, -planeY);
    const hit = raycaster.ray.intersectPlane(groundPlane, hitPoint);
    if (!hit) return null;
    return { x: hit.x, y: getElevation(hit.x, hit.z), z: hit.z };
  }

  function addEntityMesh(mesh) {
    if (!scene || !mesh) return;
    scene.add(mesh);
    if (heroMesh && mesh.userData && mesh.userData.baseId) heroMesh.visible = false;
  }

  function removeEntityMesh(mesh) { if (scene && mesh) scene.remove(mesh); }
  function toggleTimeOfDay() { timeIdx = (timeIdx + 1) % TIME_PRESETS.length; return TIME_PRESETS[timeIdx]; }
  function getTimeOfDay() { return TIME_PRESETS[timeIdx]; }
  function cycleCameraPreset() { camPresetIdx = (camPresetIdx + 1) % CAMERA_PRESETS.length; return CAMERA_PRESETS[camPresetIdx].name; }
  function adjustZoom(delta) { zoomScale = Math.max(0.68, Math.min(1.65, zoomScale + delta)); return zoomScale; }
  function setDebugColliders(enabled) { if (debugGroup) debugGroup.visible = Boolean(enabled); }

  // -----------------------------------------------------------------------
  // 5. เริ่มต้นเอนจิน & ลูปอัปเดตเฟรม
  // -----------------------------------------------------------------------
  function init(canvas) {
    colliders = BASE_COLLIDERS.map((b) => Object.assign({}, b));
    BOUNDS.maxZ = window.BiomeForest ? window.BiomeForest.EXTENDED_MAX_Z : 25.5;
    isMobilePerf = detectMobilePerf();

    flickeringLights = []; flickeringHalos = []; bannerMeshes = [];
    lightBeams = []; npcList = []; chestList = []; managedMaterials = [];

    const tp = TIME_PRESETS[timeIdx];
    curBgCol = new THREE.Color(tp.bg);
    curHemiSky = new THREE.Color(tp.hemiSky);
    curHemiGnd = new THREE.Color(tp.hemiGround);
    curSunCol = new THREE.Color(tp.sunCol);
    curFillCol = new THREE.Color(tp.fillCol);
    curBeamCol = new THREE.Color(tp.beamColor);
    curLampScale = tp.lampScale;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(tp.bg);
    scene.fog = new THREE.FogExp2(tp.bg, tp.fogDensity);

    camera = new THREE.PerspectiveCamera(
      CAMERA_PRESETS[0].fov,
      window.innerWidth / window.innerHeight,
      0.5,
      isMobilePerf ? 115 : 160
    );
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobilePerf, powerPreference: 'high-performance' });
    renderer.setPixelRatio(isMobilePerf ? Math.min(window.devicePixelRatio || 1, 1.0) : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = !isMobilePerf;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = tp.exposure;
    renderer.outputEncoding = THREE.sRGBEncoding;

    hemiLight = new THREE.HemisphereLight(tp.hemiSky, tp.hemiGround, tp.hemiInt);
    scene.add(hemiLight);

    fillLight = new THREE.DirectionalLight(tp.fillCol, tp.fillInt);
    fillLight.position.set(-14, 12, 12);
    scene.add(fillLight);

    sunLight = new THREE.DirectionalLight(tp.sunCol, tp.sunInt);
    sunLight.position.set(15, 22, -8);
    sunLight.castShadow = !isMobilePerf;
    sunLight.shadow.mapSize.width = isMobilePerf ? 1024 : 2048;
    sunLight.shadow.mapSize.height = isMobilePerf ? 1024 : 2048;
    sunLight.shadow.camera.left = -16; sunLight.shadow.camera.right = 16;
    sunLight.shadow.camera.top = 16;   sunLight.shadow.camera.bottom = -16;
    sunLight.shadow.camera.near = 2;   sunLight.shadow.camera.far = 68;
    sunLight.shadow.bias = -0.0018;
    sunLight.shadow.normalBias = 0.06;
    scene.add(sunLight);
    scene.add(sunLight.target);

    buildWorld(createTextures());

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  function update(dt, elapsed, hero) {
    if (!renderer || !scene || !camera) return;
    syncLoadedAssets();

    const tp = TIME_PRESETS[timeIdx];
    const tLerp = 1 - Math.exp(-3.2 * dt);

    const fBlend = (hero && window.BiomeForest) ? window.BiomeForest.getBiomeBlend(hero.z) : 0;
    const fTint = (fBlend > 0.001 && window.BiomeForest) ? window.BiomeForest.getBiomeTint(tp.id) : null;

    tmpBg.setHex(tp.bg);
    tmpSky.setHex(tp.hemiSky);
    tmpGnd.setHex(tp.hemiGround);
    tmpSun.setHex(tp.sunCol);
    tmpBeam.setHex(tp.beamColor);

    if (fTint) {
      tmpBg.lerp(new THREE.Color(fTint.bg), fBlend);
      tmpSky.lerp(new THREE.Color(fTint.hemiSky), fBlend);
      tmpGnd.lerp(new THREE.Color(fTint.hemiGround), fBlend);
      tmpSun.lerp(new THREE.Color(fTint.sunCol), fBlend);
      tmpBeam.lerp(new THREE.Color(fTint.beamColor), fBlend);
    }

    curBgCol.lerp(tmpBg, tLerp);
    scene.background.copy(curBgCol);
    scene.fog.color.copy(curBgCol);
    scene.fog.density += (tp.fogDensity - scene.fog.density) * tLerp;
    renderer.toneMappingExposure += (tp.exposure - renderer.toneMappingExposure) * tLerp;

    curHemiSky.lerp(tmpSky, tLerp);
    curHemiGnd.lerp(tmpGnd, tLerp);
    hemiLight.color.copy(curHemiSky);
    hemiLight.groundColor.copy(curHemiGnd);
    hemiLight.intensity += (tp.hemiInt - hemiLight.intensity) * tLerp;

    curSunCol.lerp(tmpSun, tLerp);
    sunLight.color.copy(curSunCol);
    sunLight.intensity += (tp.sunInt - sunLight.intensity) * tLerp;

    curFillCol.lerp(new THREE.Color(tp.fillCol), tLerp);
    fillLight.color.copy(curFillCol);
    fillLight.intensity += (tp.fillInt - fillLight.intensity) * tLerp;

    curLampScale += (tp.lampScale - curLampScale) * tLerp;
    curBeamCol.lerp(tmpBeam, tLerp);
    for (let i = 0; i < lightBeams.length; i++) {
      lightBeams[i].mat.color.copy(curBeamCol);
      lightBeams[i].mat.opacity += (lightBeams[i].baseOpacity * tp.beamOpacity - lightBeams[i].mat.opacity) * tLerp;
    }

    if (hero) {
      if (heroLight) { heroLight.position.set(hero.x, hero.y + 1.6, hero.z + 0.65); heroLight.intensity = 0.85 * curLampScale; }
      if (!isMobilePerf && sunLight && sunLight.castShadow) {
        sunLight.target.position.set(hero.x, hero.y, hero.z);
        sunLight.position.set(hero.x + 15, hero.y + 22, hero.z - 8);
        sunLight.target.updateMatrixWorld();
      }
      if (heroMesh && heroMesh.visible) {
        const bob = hero.isMoving ? Math.abs(Math.sin(hero.walkPhase)) * 0.14 : 0;
        heroMesh.position.set(hero.x, hero.y + 0.96 + bob, hero.z);
        const frameIdx = hero.isMoving ? (Math.floor(hero.walkPhase / 1.5) % 2) + 1 : 0;
        if (heroMesh.material.map !== heroFrames[frameIdx]) {
          heroMesh.material.map = heroFrames[frameIdx];
          heroMesh.customDepthMaterial.map = heroFrames[frameIdx];
        }
        if (hero.facingX < -0.1) heroMesh.scale.x = -1;
        else if (hero.facingX > 0.1) heroMesh.scale.x = 1;
      }
    }

    if (window.BiomeForest) {
      window.BiomeForest.update(dt, elapsed, hero, curLampScale, tp);
    }

    for (let i = 0; i < chestList.length; i++) {
      const c = chestList[i];
      if (c.opened && c.openProgress < 1) {
        c.openProgress = Math.min(1, c.openProgress + dt * 3.8);
        c.lidPivot.rotation.x = -c.openProgress * 1.65;
        c.glow.material.opacity = Math.sin(c.openProgress * Math.PI) * 0.9;
      }
    }
    if (saveBookMesh) {
      saveBookMesh.rotation.y = elapsed * 1.1;
      saveBookMesh.position.y = 3.12 + Math.sin(elapsed * 2.6) * 0.08;
    }

    const pState = getDungeonPortalState(hero);
    dungeonGateFx.proximityBlend += ((pState.isNear ? 1.0 : 0.0) - dungeonGateFx.proximityBlend) * (1 - Math.exp(-5 * dt));
    const boost = 1 + dungeonGateFx.proximityBlend * 1.45;
    if (dungeonGateFx.vortexBack) dungeonGateFx.vortexBack.rotation.z -= dt * 0.45 * boost;
    if (dungeonGateFx.vortexMid) {
      dungeonGateFx.vortexMid.rotation.z += dt * 0.85 * boost;
      const pulse = 1 + Math.sin(elapsed * 4.2) * 0.035 + dungeonGateFx.proximityBlend * 0.06;
      dungeonGateFx.vortexMid.scale.set(pulse, pulse, 1);
    }
    if (dungeonGateFx.runeRing) {
      dungeonGateFx.runeRing.rotation.z -= dt * 0.55 * boost;
      dungeonGateFx.runeRing.material.opacity = 0.65 + Math.sin(elapsed * 3.2) * 0.15 + dungeonGateFx.proximityBlend * 0.2;
    }
    if (dungeonGateFx.floorRune) {
      dungeonGateFx.floorRune.rotation.z += dt * 0.4 * boost;
      dungeonGateFx.floorRune.material.opacity = 0.42 + dungeonGateFx.proximityBlend * 0.45;
    }
    if (dungeonGateFx.light) dungeonGateFx.light.intensity = (2.8 + Math.sin(elapsed * 5.0) * 0.35) * (1 + dungeonGateFx.proximityBlend * 0.4);
    for (let i = 0; i < dungeonGateFx.crystals.length; i++) {
      const c = dungeonGateFx.crystals[i];
      c.mesh.rotation.y += dt * 1.6 * boost;
      c.mesh.position.y = c.baseY + Math.sin(elapsed * 2.6 + c.phase) * 0.18;
    }
    if (dungeonGateFx.sparks) {
      const pos = dungeonGateFx.sparks.geometry.attributes.position;
      for (let i = 0; i < dungeonGateFx.sparkData.length; i++) {
        const sd = dungeonGateFx.sparkData[i];
        let y = pos.getY(i) + sd.vy * boost * dt;
        if (y > 10.6) y = 3.5;
        pos.setXY(i, sd.baseX + Math.sin(elapsed * 2.2 + sd.phase) * 0.35, y);
      }
      pos.needsUpdate = true;
    }

    if (oasisWaterMesh && oasisWaterMesh.material.map) {
      oasisWaterMesh.material.map.offset.x = (elapsed * 0.06) % 1;
      oasisWaterMesh.material.map.offset.y = (elapsed * 0.04) % 1;
    }
    for (let i = 0; i < bannerMeshes.length; i++) {
      bannerMeshes[i].mesh.rotation.x = 0.06 + Math.sin(elapsed * 2.4 + bannerMeshes[i].phase) * 0.065;
    }
    for (let i = 0; i < npcList.length; i++) {
      const n = npcList[i];
      n.mesh.position.y = n.baseY + Math.sin(elapsed * 2.4 + n.phase) * 0.025;
      n.bubble.position.y = n.y + 2.28 + Math.sin(elapsed * 3.2 + n.phase) * 0.07;
      if (hero) {
        const bs = Math.hypot(hero.x - n.x, hero.z - n.z) <= 3.2 ? 1.15 : 0.86;
        n.bubble.scale.set(bs, bs * 0.67, 1);
      }
    }
    for (let i = 0; i < flickeringLights.length; i++) {
      const fl = flickeringLights[i];
      fl.light.intensity = fl.baseIntensity * curLampScale * (1 + Math.sin(elapsed * 4.5 + fl.phase) * 0.05);
    }
    for (let i = 0; i < flickeringHalos.length; i++) {
      const fh = flickeringHalos[i];
      const sc = fh.baseScale * (0.85 + curLampScale * 0.22) * (1 + Math.sin(elapsed * 4.5 + fh.phase) * 0.06);
      fh.halo.scale.set(sc, sc, 1);
    }

    if (smokePoints) {
      const pos = smokePoints.geometry.attributes.position;
      for (let i = 0; i < smokeVel.length; i++) {
        const sv = smokeVel[i];
        let y = pos.getY(i) + sv.vy * dt;
        if (y > sv.oy + sv.maxH) y = sv.oy;
        const drift = (y - sv.oy) * 0.25;
        pos.setXYZ(i, sv.ox + Math.sin(elapsed * 1.8 + sv.phase) * 0.35 - drift, y, sv.oz + Math.cos(elapsed * 1.5 + sv.phase) * 0.28);
      }
      pos.needsUpdate = true;
    }
    if (dustPoints) {
      const pos = dustPoints.geometry.attributes.position;
      for (let i = 0; i < activeDustCount; i++) {
        const v = dustVel[i];
        let x = pos.getX(i) + (v.vx + Math.sin(elapsed + v.phase) * 0.12) * dt;
        let y = pos.getY(i) + v.vy * dt;
        if (y > 9.8) y = 1.2;
        if (x > 34) x = -34;
        if (x < -34) x = 34;
        pos.setXYZ(i, x, y, pos.getZ(i));
      }
      pos.needsUpdate = true;
    }
    if (fireflyPoints) {
      fireflyPoints.material.opacity += (tp.fireflyOpacity - fireflyPoints.material.opacity) * tLerp;
      if (fireflyPoints.material.opacity > 0.02) {
        const pos = fireflyPoints.geometry.attributes.position;
        for (let i = 0; i < activeFireflyCount; i++) {
          const f = fireflyVel[i];
          pos.setXYZ(i, f.bx + Math.sin(elapsed * f.spd + f.phase) * 1.6, f.by + Math.sin(elapsed * f.spd * 1.4 + f.phase) * 0.55, f.bz + Math.cos(elapsed * f.spd * 0.9 + f.phase) * 1.6);
        }
        pos.needsUpdate = true;
      }
    }

    const preset = CAMERA_PRESETS[camPresetIdx];
    if (Math.abs(camera.fov - preset.fov) > 0.05) {
      camera.fov += (preset.fov - camera.fov) * (1 - Math.exp(-6 * dt));
      camera.updateProjectionMatrix();
    }
    if (hero) {
      const maxCamZ = window.BiomeForest ? (window.BiomeForest.EXTENDED_MAX_Z - 4.0) : 23.5;
      const cx = Math.max(-29.5, Math.min(29.5, hero.x));
      const cz = Math.max(-26.5, Math.min(maxCamZ, hero.z));
      const smooth = 1 - Math.exp(-6.5 * dt);
      camPosCurrent.lerp(new THREE.Vector3(cx, hero.y + preset.offsetY * zoomScale, cz + preset.offsetZ * zoomScale), smooth);
      camTarget.lerp(new THREE.Vector3(cx, hero.y + preset.lookY, cz + preset.lookZ), smooth);
    }
    camera.position.copy(camPosCurrent);
    camera.lookAt(camTarget);
    renderer.render(scene, camera);
  }

  return {
    init, update, resolveCollision, getElevation, getZoneName,
    getDungeonPortalState, getInteractableState, triggerInteract, getMinimapData,
    toggleTimeOfDay, getTimeOfDay, getBounds: () => BOUNDS,
    screenToWorld, addEntityMesh, removeEntityMesh,
    getScene: () => scene, getCamera: () => camera, getRenderer: () => renderer,
    cycleCameraPreset, adjustZoom, setDebugColliders,
    getCameraName: () => CAMERA_PRESETS[camPresetIdx].name,
  };
})();