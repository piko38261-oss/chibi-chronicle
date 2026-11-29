/**
 * =========================================================================
 * MODULE: HD-2D PIXEL ART INTERIORS (js/interiors.js V4.4 — ADJUST BED TO HERO)
 * - คงแอนิเมชั่นท่านอนตะแคงบนฟูกตามที่ชอบ + หลับตาพริ้ม + หายใจ + ปล่อย Zzz
 * - ขยับตำแหน่งเตียงทั้ง 2 เตียงบนชั้น 2 ให้มารับกับตัวละครที่นอนพอดี
 * - รองรับการนั่งเก้าอี้รอบโต๊ะอาหารชั้น 1 (8 ที่นั่ง) ผ่าน SitSystem
 * =========================================================================
 */
window.Interiors = (() => {
  const DOORS = [
    {
      id: 'tavern',
      nameTh: 'โรงเตี๊ยมแสงจันทร์ (WEST TAVERN)',
      enterX: -25.8, enterY: 2.8, enterZ: -1.5,
      returnX: -24.6, returnY: 2.8, returnZ: -1.5,
      returnAngle: Math.PI * 0.5,
      tag: 'TAVERN ENTRANCE',
      label: 'กด [F] เข้าไปในโรงเตี๊ยม',
      accent: '#fbbf24',
    },
    {
      id: 'blacksmith',
      nameTh: 'โรงตีเหล็กแห่งสุริยัน (BLACKSMITH)',
      enterX: 25.8, enterY: 2.8, enterZ: 1.2,
      returnX: 24.6, returnY: 2.8, returnZ: 1.2,
      returnAngle: -Math.PI * 0.5,
      tag: 'BLACKSMITH ENTRANCE',
      label: 'กด [F] เข้าไปในร้านตีเหล็ก',
      accent: '#fb923c',
    },
  ];

  const ROOM_BOUNDS = {
    tavern:     { minX: -10.2, maxX: 10.2, minZ: -6.4, maxZ: 6.2 },
    blacksmith: { minX: -6.8,  maxX: 6.8,  minZ: -4.2, maxZ: 4.8 },
  };

  const ROOM_COLLIDERS = {
    tavern: [
      { minX: -10.8, maxX: 6.9,  minZ: -2.55, maxZ: -1.85 },
      { minX: 6.6,   maxX: 7.1,  minZ: -2.2,  maxZ: 2.2 },
      { minX: -8.6,  maxX: -1.8, minZ: -0.9,  maxZ: 0.7 },
      { minX: -10.6, maxX: -9.1, minZ: 1.8,   maxZ: 4.6 },
      { minX: -6.2,  maxX: -3.4, minZ: 2.8,   maxZ: 4.6 },
      { minX: 1.4,   maxX: 4.2,  minZ: 1.6,   maxZ: 3.4 },
      { minX: -9.7,  maxX: -6.4, minZ: -6.2,  maxZ: -3.9 },
      { minX: -3.5,  maxX: -0.2, minZ: -6.2,  maxZ: -3.9 },
      { minX: 2.6,   maxX: 5.4,  minZ: -6.5,  maxZ: -5.4 },
    ],
    blacksmith: [
      { minX: -3.2, maxX: 3.2, minZ: -4.2, maxZ: -2.0 },
      { minX: -1.2, maxX: 1.2, minZ: -1.2, maxZ: 0.4 },
      { minX: 4.4,  maxX: 6.6, minZ: -3.8, maxZ: 1.6 },
    ],
  };

  const TAVERN_TABLES = [
    { x: -4.8, y: 0, z: 3.7, label: 'โต๊ะมุมซ้ายโรงเตี๊ยม' },
    { x:  2.8, y: 0, z: 2.5, label: 'โต๊ะมุมขวาโรงเตี๊ยม' },
  ];

  const TAVERN_BEDS = [
    { id: 'bed_red',  x: -8.2, y: 2.4, z: -5.0, label: 'เตียงผ้าห่มแดง (ชั้น 2)' },
    { id: 'bed_blue', x: -2.0, y: 2.4, z: -5.0, label: 'เตียงผ้าห่มน้ำเงิน (ชั้น 2)' },
  ];

  const STOOL_OFFSETS = [
    [-0.7, -1.05],
    [ 0.7, -1.05],
    [-0.7,  1.05],
    [ 0.7,  1.05],
  ];

  let sceneRef = null;
  let interiorRoot = null;
  let roomGroups = {};
  let hiddenOutdoorObjs = [];
  let fadeEl = null;
  let flameMeshes = [];
  let haloSprites = [];
  let chandeliers = [];
  let flickerLights = [];
  let dustSystem = null;
  let dustData = [];
  let zzzPool = [];
  let zzzTex = null;
  let zzzTimer = 0;

  let activeRoomId = null;
  let activeDoor = null;
  let isTransitioning = false;
  let sleepBlend = 0;
  let wasSleeping = false;
  let activeBed = null;

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function makeRand(seed) {
    let s = seed * 9301 + 49297;
    return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  }

  function makePixelTex(w, h, drawFn, rx = 1, ry = 1) {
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
    if (rx > 1 || ry > 1) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(rx, ry);
    }
    return tex;
  }

  function makeSmoothTex(w, h, drawFn) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    drawFn(g, w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function makePixelMat(tex, opts = {}) {
    return new THREE.MeshStandardMaterial(Object.assign({
      map: tex,
      bumpMap: tex,
      bumpScale: 0.045,
      roughness: 0.9,
      metalness: 0.06,
    }, opts));
  }

  function addBox(parent, w, h, d, x, y, z, mat, cast = true, receive = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = receive;
    parent.add(m);
    return m;
  }

  function addHalo(parent, x, y, z, size, tex, colorHex = 0xffb347, opacity = 0.85) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex,
      color: colorHex,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    sp.position.set(x, y, z);
    sp.scale.set(size, size, 1);
    parent.add(sp);
    haloSprites.push({ sp, base: size, phase: x * 0.8 + z * 0.5 });
    return sp;
  }

  function addFlickerLight(parent, colorHex, baseIntensity, distance, decay, x, y, z, amp = 0.14) {
    const pt = new THREE.PointLight(colorHex, baseIntensity, distance, decay);
    pt.position.set(x, y, z);
    parent.add(pt);
    flickerLights.push({ light: pt, base: baseIntensity, amp, phase: x * 1.1 + z * 0.7 });
    return pt;
  }

  function ensureFadeOverlay() {
    fadeEl = document.getElementById('interior-fade-overlay');
    if (!fadeEl) {
      fadeEl = document.createElement('div');
      fadeEl.id = 'interior-fade-overlay';
      Object.assign(fadeEl.style, {
        position: 'fixed',
        inset: '0',
        background: '#060403',
        opacity: '0',
        pointerEvents: 'none',
        zIndex: '999',
        transition: 'opacity 0.26s ease',
      });
      document.body.appendChild(fadeEl);
    }
  }

  function createRoomMaterials() {
    const rand = makeRand(77);

    const woodFloorTex = makePixelTex(64, 64, (g) => {
      g.fillStyle = '#1a0f07'; g.fillRect(0, 0, 64, 64);
      for (let y = 0; y < 64; y += 8) {
        const tone = (y % 16 === 0) ? '#442814' : '#382010';
        g.fillStyle = tone; g.fillRect(0, y + 1, 64, 6);
        g.fillStyle = 'rgba(255,215,155,0.10)'; g.fillRect(0, y + 1, 64, 1);
        g.fillStyle = 'rgba(0,0,0,0.30)'; g.fillRect(0, y + 6, 64, 1);
        const joint = ((y * 7) % 48) + 8;
        g.fillStyle = '#140b05'; g.fillRect(joint, y + 1, 1, 6);
      }
      for (let i = 0; i < 120; i++) {
        g.fillStyle = rand() < 0.5 ? 'rgba(0,0,0,0.16)' : 'rgba(255,210,145,0.07)';
        g.fillRect(Math.floor(rand() * 64), Math.floor(rand() * 64), 3, 1);
      }
    }, 7, 5);

    const checkeredTex = makePixelTex(64, 64, (g) => {
      g.fillStyle = '#1b1612'; g.fillRect(0, 0, 64, 64);
      for (let ty = 0; ty < 4; ty++) {
        for (let tx = 0; tx < 4; tx++) {
          const isLight = (tx + ty) % 2 === 0;
          const x = tx * 16, y = ty * 16;
          g.fillStyle = isLight ? '#968468' : '#352e26';
          g.fillRect(x + 1, y + 1, 14, 14);
          g.fillStyle = isLight ? '#b09d7f' : '#453c32';
          g.fillRect(x + 1, y + 1, 14, 2);
          g.fillStyle = 'rgba(0,0,0,0.28)';
          g.fillRect(x + 1, y + 13, 14, 2);
        }
      }
    }, 3, 2);

    const gothicWallTex = makePixelTex(64, 64, (g) => {
      g.fillStyle = '#201a16'; g.fillRect(0, 0, 64, 64);
      for (let y = 0; y < 44; y += 6) {
        const off = (y % 12 === 0) ? 0 : 6;
        for (let x = -6; x < 64; x += 12) {
          g.fillStyle = rand() < 0.5 ? '#382f28' : '#2e2620';
          g.fillRect(x + off + 1, y + 1, 10, 4);
          g.fillStyle = 'rgba(255,225,180,0.08)';
          g.fillRect(x + off + 1, y + 1, 10, 1);
        }
      }
      g.fillStyle = '#29180c'; g.fillRect(0, 44, 64, 20);
      g.fillStyle = '#422815'; g.fillRect(0, 44, 64, 3);
      for (let x = 2; x < 64; x += 8) {
        g.fillStyle = '#331f10'; g.fillRect(x, 48, 6, 14);
      }
      g.fillStyle = '#1a0f07'; g.fillRect(0, 0, 64, 4);
    }, 6, 2);

    const forgeFloorTex = makePixelTex(64, 64, (g) => {
      g.fillStyle = '#14161a'; g.fillRect(0, 0, 64, 64);
      for (let y = 0; y < 64; y += 16) {
        for (let x = 0; x < 64; x += 16) {
          g.fillStyle = rand() < 0.5 ? '#2a2e35' : '#22262c';
          g.fillRect(x + 1, y + 1, 14, 14);
          g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(x + 1, y + 1, 14, 2);
        }
      }
    }, 5, 4);

    const woodPropTex = makePixelTex(32, 32, (g) => {
      g.fillStyle = '#4d2e17'; g.fillRect(0, 0, 32, 32);
      for (let y = 0; y < 32; y += 4) {
        g.fillStyle = y % 8 === 0 ? '#5c371c' : '#3d2412';
        g.fillRect(0, y, 32, 3);
      }
      g.fillStyle = '#26150a'; g.strokeRect(0, 0, 32, 32);
    });

    const darkWoodTex = makePixelTex(32, 32, (g) => {
      g.fillStyle = '#2b180c'; g.fillRect(0, 0, 32, 32);
      for (let y = 0; y < 32; y += 4) {
        g.fillStyle = y % 8 === 0 ? '#361f10' : '#211208';
        g.fillRect(0, y, 32, 3);
      }
    });

    const stoneBrickTex = makePixelTex(32, 32, (g) => {
      g.fillStyle = '#262320'; g.fillRect(0, 0, 32, 32);
      for (let y = 0; y < 32; y += 8) {
        const off = (y % 16 === 0) ? 0 : 8;
        for (let x = -8; x < 32; x += 16) {
          g.fillStyle = rand() < 0.5 ? '#59534b' : '#4a453e';
          g.fillRect(x + off + 1, y + 1, 14, 6);
          g.fillStyle = 'rgba(255,240,210,0.12)'; g.fillRect(x + off + 1, y + 1, 14, 1);
        }
      }
    }, 2, 3);

    const archedWinTex = makePixelTex(32, 48, (g) => {
      g.clearRect(0, 0, 32, 48);
      g.fillStyle = '#26201c';
      g.fillRect(2, 12, 28, 36);
      g.beginPath(); g.arc(16, 14, 14, Math.PI, 0); g.fill();
      const gr = g.createLinearGradient(0, 4, 0, 46);
      gr.addColorStop(0, '#fff3c4'); gr.addColorStop(0.45, '#f59e0b'); gr.addColorStop(1, '#5c2406');
      g.fillStyle = gr;
      g.fillRect(5, 14, 22, 31);
      g.beginPath(); g.arc(16, 15, 11, Math.PI, 0); g.fill();
      g.fillStyle = '#1f1916';
      g.fillRect(15, 4, 2, 42);
      g.fillRect(5, 22, 22, 2);
      g.fillRect(5, 34, 22, 2);
      g.fillRect(10, 10, 2, 36);
      g.fillRect(20, 10, 2, 36);
    });

    const rugTex = makePixelTex(48, 32, (g) => {
      g.fillStyle = '#5c1414'; g.fillRect(0, 0, 48, 32);
      g.fillStyle = '#c89b3c'; g.fillRect(2, 2, 44, 28);
      g.fillStyle = '#7f1d1d'; g.fillRect(4, 4, 40, 24);
      g.fillStyle = '#991b1b'; g.fillRect(8, 8, 32, 16);
      g.fillStyle = '#eab308';
      g.fillRect(22, 13, 4, 6); g.fillRect(20, 15, 8, 2);
      for (let x = 2; x < 46; x += 4) {
        g.fillStyle = '#facc15'; g.fillRect(x, 0, 2, 1); g.fillRect(x, 31, 2, 1);
      }
    });

    const makeQuiltTex = (c1, c2, c3) => makePixelTex(16, 16, (g) => {
      g.fillStyle = c1; g.fillRect(0, 0, 16, 16);
      for (let y = 0; y < 16; y += 4) {
        for (let x = 0; x < 16; x += 4) {
          g.fillStyle = ((x + y) % 8 === 0) ? c2 : c1;
          g.fillRect(x, y, 4, 4);
        }
      }
      g.fillStyle = c3; g.fillRect(0, 0, 16, 2);
    });

    const bookshelfTex = makePixelTex(32, 32, (g) => {
      g.fillStyle = '#2b180b'; g.fillRect(0, 0, 32, 32);
      const colors = ['#b91c1c', '#1d4ed8', '#15803d', '#b45309', '#6d28d9', '#d6c5a3'];
      for (let row = 0; row < 4; row++) {
        const y = 2 + row * 8;
        g.fillStyle = '#170c06'; g.fillRect(2, y, 28, 6);
        for (let x = 3; x < 28; x += 3) {
          g.fillStyle = colors[(x + row * 2) % colors.length];
          g.fillRect(x, y + 1, 2, 5);
        }
      }
    });

    zzzTex = makePixelTex(16, 16, (g) => {
      g.clearRect(0, 0, 16, 16);
      g.fillStyle = '#bae6fd';
      g.fillRect(2, 2, 6, 1); g.fillRect(6, 3, 2, 1); g.fillRect(5, 4, 2, 1);
      g.fillRect(4, 5, 2, 1); g.fillRect(2, 6, 6, 1);
      g.fillStyle = '#fef08a';
      g.fillRect(9, 7, 5, 1); g.fillRect(12, 8, 2, 1); g.fillRect(11, 9, 2, 1);
      g.fillRect(9, 10, 5, 1);
    });

    const haloTex = makeSmoothTex(64, 64, (g) => {
      const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
      gr.addColorStop(0.0, 'rgba(255, 242, 190, 0.95)');
      gr.addColorStop(0.35, 'rgba(255, 168, 55, 0.42)');
      gr.addColorStop(1.0, 'rgba(200, 80, 10, 0.0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    });

    const beamTex = makeSmoothTex(64, 128, (g, w, h) => {
      const img = g.createImageData(w, h);
      const d = img.data;
      for (let y = 0; y < h; y++) {
        const ny = y / (h - 1);
        const vFade = ny < 0.18 ? (ny / 0.18) : Math.pow(1 - (ny - 0.18) / 0.82, 1.55);
        const halfW = 0.34 + ny * 0.16;
        for (let x = 0; x < w; x++) {
          const nx = Math.abs((x / (w - 1)) - 0.5);
          const hFade = nx >= halfW ? 0 : Math.pow(Math.cos((nx / halfW) * Math.PI * 0.5), 1.8);
          const alpha = Math.min(1, vFade * hFade * 0.34);
          const idx = (y * w + x) * 4;
          d[idx]     = 255;
          d[idx + 1] = 215;
          d[idx + 2] = 130;
          d[idx + 3] = Math.round(alpha * 255);
        }
      }
      g.putImageData(img, 0, 0);
    });

    const floorPoolTex = makeSmoothTex(64, 64, (g) => {
      const gr = g.createRadialGradient(32, 32, 4, 32, 32, 32);
      gr.addColorStop(0.0, 'rgba(255, 224, 140, 0.32)');
      gr.addColorStop(0.55, 'rgba(255, 185, 80, 0.12)');
      gr.addColorStop(1.0, 'rgba(255, 160, 50, 0.0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    });

    return {
      woodFloor:  makePixelMat(woodFloorTex, { bumpScale: 0.05 }),
      checkered:  makePixelMat(checkeredTex, { bumpScale: 0.04, roughness: 0.82 }),
      forgeFloor: makePixelMat(forgeFloorTex, { bumpScale: 0.05 }),
      wall:       makePixelMat(gothicWallTex, { bumpScale: 0.07 }),
      wood:       makePixelMat(woodPropTex, { bumpScale: 0.04 }),
      woodDark:   makePixelMat(darkWoodTex, { bumpScale: 0.04 }),
      stone:      makePixelMat(stoneBrickTex, { bumpScale: 0.07 }),
      iron:       new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.78 }),
      brass:      new THREE.MeshStandardMaterial({ color: 0xc89328, roughness: 0.35, metalness: 0.75 }),
      rug:        makePixelMat(rugTex, { bumpScale: 0.02 }),
      bookshelf:  makePixelMat(bookshelfTex, { bumpScale: 0.04 }),
      pillow:     new THREE.MeshStandardMaterial({ color: 0xefe3c8, roughness: 0.92 }),
      quiltRed:   makePixelMat(makeQuiltTex('#7f1d1d', '#991b1b', '#eab308'), { bumpScale: 0.03 }),
      quiltBlu:   makePixelMat(makeQuiltTex('#1e3a5f', '#1d4ed8', '#eab308'), { bumpScale: 0.03 }),
      archedWin:  new THREE.MeshBasicMaterial({ map: archedWinTex, transparent: true, alphaTest: 0.3 }),
      beamMat:    new THREE.MeshBasicMaterial({ map: beamTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      poolMat:    new THREE.MeshBasicMaterial({ map: floorPoolTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
      candleGlow: new THREE.MeshBasicMaterial({ color: 0xfef08a }),
      exitGlow:   new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.45 }),
      haloTex,
    };
  }

  function addChandelier(parent, x, y, z, mats) {
    const g = new THREE.Group();
    g.position.set(x, y, z);

    addBox(g, 0.10, 2.2, 0.10, 0, 1.1, 0, mats.brass);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.08, 6, 12), mats.brass);
    ring.rotation.x = Math.PI * 0.5;
    g.add(ring);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      const cx = Math.cos(a) * 1.1, cz = Math.sin(a) * 1.1;
      addBox(g, 0.11, 0.24, 0.11, cx, 0.17, cz, mats.pillow);
      const fl = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.13, 0.10), mats.candleGlow);
      fl.position.set(cx, 0.34, cz);
      g.add(fl);
      addHalo(g, cx, 0.36, cz, 1.25, mats.haloTex, 0xffb84d, 0.78);
    }

    addFlickerLight(g, 0xffa63d, 1.75, 19, 1.5, 0, -0.3, 0, 0.10);

    parent.add(g);
    chandeliers.push({ grp: g, phase: x * 0.5 });
  }

  function addDiningTable(parent, x, y, z, mats) {
    addBox(parent, 2.4, 0.14, 1.5, x, y + 0.80, z, mats.wood);
    addBox(parent, 0.24, 0.78, 0.24, x - 0.9, y + 0.39, z, mats.woodDark);
    addBox(parent, 0.24, 0.78, 0.24, x + 0.9, y + 0.39, z, mats.woodDark);
    STOOL_OFFSETS.forEach(([ox, oz]) => {
      addBox(parent, 0.52, 0.46, 0.52, x + ox, y + 0.23, z + oz, mats.woodDark);
    });
    addBox(parent, 0.18, 0.22, 0.18, x - 0.55, y + 0.98, z + 0.2, mats.brass);
    addBox(parent, 0.18, 0.22, 0.18, x + 0.55, y + 0.98, z - 0.2, mats.brass);
    addBox(parent, 0.10, 0.20, 0.10, x, y + 0.96, z, mats.pillow);
    const fl = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.12, 0.10), mats.candleGlow);
    fl.position.set(x, y + 1.12, z);
    parent.add(fl);
    flameMeshes.push({ mesh: fl, phase: x + z });
    addHalo(parent, x, y + 1.14, z, 0.95, mats.haloTex, 0xffc060, 0.8);
  }

  /** ขยับเตียงให้มารับกับตัวละครที่นอนอยู่พอดีโดยไม่เปลี่ยนท่าอนิเมชั่นของตัวละคร */
  function addGuestBed(parent, x, y, z, quiltMat, mats) {
    addBox(parent, 2.6, 0.42, 2.1, x, y + 0.21, z, mats.woodDark);
    addBox(parent, 2.7, 1.15, 0.22, x, y + 0.58, z - 1.02, mats.wood);
    addBox(parent, 2.38, 0.28, 1.9, x, y + 0.52, z, mats.pillow);
    addBox(parent, 2.42, 0.30, 1.25, x, y + 0.55, z + 0.32, quiltMat);
    addBox(parent, 0.85, 0.18, 0.48, x - 0.55, y + 0.72, z - 0.58, mats.pillow);
    addBox(parent, 0.85, 0.18, 0.48, x + 0.55, y + 0.72, z - 0.58, mats.pillow);

    addBox(parent, 0.75, 0.65, 0.75, x + 1.75, y + 0.32, z - 0.65, mats.wood);
    addBox(parent, 0.12, 0.22, 0.12, x + 1.75, y + 0.76, z - 0.65, mats.pillow);
    const fl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.12), mats.candleGlow);
    fl.position.set(x + 1.75, y + 0.94, z - 0.65);
    parent.add(fl);
    flameMeshes.push({ mesh: fl, phase: x * 0.7 });
    addHalo(parent, x + 1.75, y + 0.96, z - 0.65, 0.95, mats.haloTex, 0xffc060, 0.8);
  }

  function buildInteriorDust(parent, mats) {
    const count = 65;
    const pos = new Float32Array(count * 3);
    dustData = [];
    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * 19.0;
      const y = 0.6 + Math.random() * 5.6;
      const z = (Math.random() - 0.5) * 11.5;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      dustData.push({ bx: x, by: y, bz: z, spd: 0.35 + Math.random() * 0.45, phase: Math.random() * Math.PI * 2 });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.26,
      map: mats.haloTex,
      color: 0xffe4a0,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    dustSystem = new THREE.Points(geo, mat);
    parent.add(dustSystem);
  }

  function buildTavernRoom(mats) {
    const g = new THREE.Group();
    g.visible = false;

    const f2Y = 2.4;

    addBox(g, 22.0, 0.5, 14.0, 0, -0.25, 0, mats.woodFloor, false, true);
    const checkFloor = new THREE.Mesh(new THREE.PlaneGeometry(11.0, 6.2), mats.checkered);
    checkFloor.rotation.x = -Math.PI * 0.5; checkFloor.position.set(-1.0, 0.012, 2.6); checkFloor.receiveShadow = true;
    g.add(checkFloor);

    addBox(g, 22.4, 8.0, 0.5, 0, 4.0, -6.9, mats.wall);
    addBox(g, 0.5, 8.0, 14.0, -10.9, 4.0, 0, mats.wall);
    addBox(g, 0.5, 8.0, 14.0,  10.9, 4.0, 0, mats.wall);

    [-10.2, -5.0, 0.2, 5.4, 10.2].forEach((px) => {
      addBox(g, 0.75, 8.0, 0.75, px, 4.0, -6.55, mats.stone);
    });
    [-7.6, -2.4, 2.8].forEach((wx) => {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.6), mats.archedWin);
      win.position.set(wx, 5.4, -6.62);
      g.add(win);

      addHalo(g, wx, 5.5, -6.4, 4.2, mats.haloTex, 0xffc864, 0.35);

      const beam = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 6.4), mats.beamMat);
      beam.position.set(wx, 4.1, -4.6);
      beam.rotation.x = -0.58;
      g.add(beam);

      const pool = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 3.4), mats.poolMat);
      pool.rotation.x = -Math.PI * 0.5;
      pool.position.set(wx, f2Y + 0.025, -4.2);
      g.add(pool);
    });

    const rug = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 3.6), mats.rug);
    rug.rotation.x = -Math.PI * 0.5; rug.position.set(-1.0, 0.022, 2.6);
    g.add(rug);

    const exitMat = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.1), mats.exitGlow);
    exitMat.rotation.x = -Math.PI * 0.5; exitMat.position.set(0, 0.025, 6.0);
    g.add(exitMat);

    addBox(g, 6.8, 1.15, 1.3, -5.2, 0.58, -0.1, mats.wood);
    addBox(g, 7.1, 0.14, 1.5, -5.2, 1.20, -0.1, mats.woodDark);
    [-7.6, -6.4, -4.0, -2.8].forEach((bx) => {
      addBox(g, 0.18, 0.34, 0.18, bx, 1.44, -0.1, mats.brass);
    });
    [-9.6, -9.6].forEach((bx, i) => {
      const brl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 1.0, 8), mats.wood);
      brl.position.set(bx, 0.5, -0.8 + i * 1.1);
      brl.castShadow = true;
      g.add(brl);
    });

    const fpZ = 3.2;
    const sootMat = new THREE.MeshStandardMaterial({ color: 0x160f0c, roughness: 0.98 });
    const emberMat = new THREE.MeshBasicMaterial({ color: 0xd9381e });
    const flameOuterMat = new THREE.MeshBasicMaterial({ color: 0xff6b1a });
    const flameInnerMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    addBox(g, 1.85, 0.22, 3.3, -9.95, 0.11, fpZ, mats.stone);
    addBox(g, 0.35, 2.0, 2.2, -10.52, 1.12, fpZ, sootMat, false, true);
    addBox(g, 1.45, 2.0, 0.82, -10.05, 1.12, fpZ - 1.08, mats.stone);
    addBox(g, 1.45, 2.0, 0.82, -10.05, 1.12, fpZ + 1.08, mats.stone);
    addBox(g, 1.55, 0.45, 3.0, -10.02, 2.22, fpZ, mats.stone);
    addBox(g, 1.80, 0.22, 3.4, -9.92, 2.52, fpZ, mats.woodDark);
    addBox(g, 1.15, 5.2, 1.85, -10.22, 5.2, fpZ, mats.stone);

    [-0.95, 0.95].forEach((oz) => {
      addBox(g, 0.12, 0.24, 0.12, -9.35, 2.75, fpZ + oz, mats.pillow);
      const cfl = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.12, 0.10), mats.candleGlow);
      cfl.position.set(-9.35, 2.93, fpZ + oz);
      g.add(cfl);
      flameMeshes.push({ mesh: cfl, phase: oz * 2.1 });
      addHalo(g, -9.35, 2.95, fpZ + oz, 0.75, mats.haloTex, 0xffc060, 0.75);
    });

    addBox(g, 0.72, 0.12, 1.25, -9.95, 0.26, fpZ, emberMat, false, false);
    const log1 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 1.15, 6), mats.woodDark);
    log1.rotation.x = Math.PI * 0.5; log1.rotation.z = 0.25; log1.position.set(-9.92, 0.38, fpZ);
    const log2 = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.11, 1.05, 6), mats.wood);
    log2.rotation.x = Math.PI * 0.5; log2.rotation.z = -0.35; log2.position.set(-9.82, 0.44, fpZ + 0.08);
    g.add(log1, log2);

    const fireOuter = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), flameOuterMat);
    fireOuter.scale.set(0.85, 1.45, 1.35);
    fireOuter.position.set(-9.85, 0.72, fpZ);
    const fireInner = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), flameInnerMat);
    fireInner.scale.set(0.75, 1.35, 1.1);
    fireInner.position.set(-9.76, 0.66, fpZ);
    g.add(fireOuter, fireInner);
    flameMeshes.push({ mesh: fireOuter, phase: 0.4 }, { mesh: fireInner, phase: 1.9 });
    addHalo(g, -9.55, 0.85, fpZ, 2.6, mats.haloTex, 0xff7b29, 0.85);
    addFlickerLight(g, 0xff7020, 2.1, 15, 1.55, -8.3, 1.5, fpZ, 0.28);

    TAVERN_TABLES.forEach((tb) => addDiningTable(g, tb.x, tb.y, tb.z, mats));

    addBox(g, 21.6, 0.36, 4.7, 0, f2Y - 0.18, -4.55, mats.woodFloor, true, true);
    [-9.5, -3.5, 2.5, 6.8].forEach((px) => {
      addBox(g, 0.46, f2Y, 0.46, px, f2Y * 0.5, -2.3, mats.woodDark);
    });
    addBox(g, 17.5, 0.14, 0.18, -1.9, f2Y + 0.92, -2.25, mats.woodDark);
    for (let rx = -10.4; rx <= 6.8; rx += 1.2) {
      addBox(g, 0.12, 0.92, 0.12, rx, f2Y + 0.46, -2.25, mats.wood);
    }

    const steps = 8;
    const stepD = 4.4 / steps;
    for (let i = 0; i < steps; i++) {
      const h = ((i + 1) / steps) * f2Y;
      const sz = 2.2 - (i + 0.5) * stepD;
      addBox(g, 3.3, h, stepD + 0.04, 8.85, h * 0.5, sz, i % 2 === 0 ? mats.wood : mats.woodDark);
    }
    addBox(g, 0.16, 1.0, 4.5, 7.1, 1.6, 0.0, mats.woodDark);

    // ขยับเตียงทั้ง 2 เตียงให้มารับกับตำแหน่งที่ตัวละครนอนพอดี
    addGuestBed(g, -8.2, f2Y, -5.0, mats.quiltRed, mats);
    addGuestBed(g, -2.0, f2Y, -5.0, mats.quiltBlu, mats);
    addBox(g, 2.6, 2.4, 0.8, 4.0, f2Y + 1.2, -6.1, mats.bookshelf);

    addChandelier(g, -4.4, 6.1, 1.5, mats);
    addChandelier(g,  3.4, 6.1, 1.5, mats);

    return g;
  }

  function buildBlacksmithRoom(mats) {
    const g = new THREE.Group();
    g.visible = false;

    addBox(g, 15.2, 0.5, 11.0, 0, -0.25, 0, mats.forgeFloor, false, true);
    addBox(g, 15.4, 5.8, 0.5, 0, 2.9, -5.2, mats.wall);
    addBox(g, 0.5, 5.8, 11.0, -7.5, 2.9, 0, mats.wall);
    addBox(g, 0.5, 5.8, 11.0,  7.5, 2.9, 0, mats.wall);

    const exitMat = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.1), mats.exitGlow);
    exitMat.rotation.x = -Math.PI * 0.5; exitMat.position.set(0, 0.025, 4.6);
    g.add(exitMat);

    addBox(g, 5.4, 2.2, 2.0, 0, 1.1, -3.8, mats.stone);
    addBox(g, 2.8, 3.4, 1.6, 0, 3.7, -4.0, mats.stone);
    const forgeFire = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.0, 0.6), new THREE.MeshBasicMaterial({ color: 0xff6b1a }));
    forgeFire.position.set(0, 1.0, -2.75);
    g.add(forgeFire);
    flameMeshes.push({ mesh: forgeFire, phase: 1.7 });
    addHalo(g, 0, 1.2, -2.4, 3.2, mats.haloTex, 0xff6b1a, 0.88);
    addFlickerLight(g, 0xff6b1a, 2.5, 18, 1.4, 0, 2.2, -1.8, 0.30);

    addBox(g, 1.1, 0.65, 1.1, 0, 0.32, -0.4, mats.woodDark);
    addBox(g, 1.35, 0.38, 0.65, 0, 0.84, -0.4, mats.iron);

    addBox(g, 1.2, 2.2, 4.6, 5.6, 1.1, -1.2, mats.woodDark);
    [-2.4, -1.2, 0.0].forEach((sz) => {
      addBox(g, 0.12, 1.4, 0.16, 4.95, 1.2, sz, mats.iron);
      addBox(g, 0.16, 0.12, 0.42, 4.95, 1.5, sz, mats.brass);
    });
    addBox(g, 1.5, 0.6, 1.0, 5.4, 0.3, 2.4, mats.stone);
    addBox(g, 1.25, 0.1, 0.75, 5.4, 0.58, 2.4, new THREE.MeshBasicMaterial({ color: 0x0ea5e9 }), false, false);

    addChandelier(g, 0, 5.0, 1.4, mats);

    return g;
  }

  function init(scene) {
    sceneRef = scene;
    flameMeshes = [];
    haloSprites = [];
    chandeliers = [];
    flickerLights = [];
    zzzPool = [];
    dustSystem = null;
    dustData = [];
    activeRoomId = null;
    activeDoor = null;
    isTransitioning = false;
    sleepBlend = 0;
    wasSleeping = false;
    activeBed = null;
    hiddenOutdoorObjs = [];

    if (!scene) return;
    ensureFadeOverlay();

    interiorRoot = new THREE.Group();
    interiorRoot.name = 'hd2d_interiors_root';
    interiorRoot.visible = false;
    scene.add(interiorRoot);

    const mats = createRoomMaterials();
    roomGroups.tavern = buildTavernRoom(mats);
    roomGroups.blacksmith = buildBlacksmithRoom(mats);
    interiorRoot.add(roomGroups.tavern, roomGroups.blacksmith);
    buildInteriorDust(interiorRoot, mats);

    for (let i = 0; i < 5; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: zzzTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }));
      sp.scale.set(0.45, 0.45, 1);
      sp.visible = false;
      scene.add(sp);
      zzzPool.push({ sp, life: 0, maxLife: 1.6, vx: 0, vy: 0.58 });
    }
  }

  function runFadeTransition(midAction) {
    if (isTransitioning) return;
    isTransitioning = true;
    if (fadeEl) fadeEl.style.opacity = '1';

    setTimeout(() => {
      try { midAction(); } catch (e) { console.error(e); }
      setTimeout(() => {
        if (fadeEl) fadeEl.style.opacity = '0';
        isTransitioning = false;
      }, 120);
    }, 260);
  }

  function enterRoom(roomId, hero, doorCfg) {
    if (!sceneRef || !interiorRoot || !roomGroups[roomId]) return;
    runFadeTransition(() => {
      hiddenOutdoorObjs = [];
      sceneRef.children.forEach((child) => {
        if (child === interiorRoot) return;
        if (child.isLight) return;
        if (child.userData && child.userData.baseId) return;
        if (child.visible) {
          child.visible = false;
          hiddenOutdoorObjs.push(child);
        }
      });

      Object.keys(roomGroups).forEach((k) => { roomGroups[k].visible = (k === roomId); });
      interiorRoot.visible = true;
      activeRoomId = roomId;
      activeDoor = doorCfg;

      if (hero) {
        hero.isSleeping = false;
        hero.isSitting = false;
        activeBed = null;
        hero.x = 0;
        hero.y = 0;
        hero.z = roomId === 'tavern' ? 5.2 : 3.8;
        hero.vx = 0;
        hero.vz = 0;
        hero.moveTarget = null;
        hero.facingAngle = Math.PI;
      }
    });
  }

  function exitRoom(hero) {
    if (!activeRoomId) return;
    const door = activeDoor;
    runFadeTransition(() => {
      interiorRoot.visible = false;
      hiddenOutdoorObjs.forEach((obj) => { obj.visible = true; });
      hiddenOutdoorObjs = [];
      activeRoomId = null;
      activeDoor = null;
      activeBed = null;

      if (hero && door) {
        hero.isSleeping = false;
        hero.isSitting = false;
        hero.x = door.returnX;
        hero.y = door.returnY;
        hero.z = door.returnZ;
        hero.vx = 0;
        hero.vz = 0;
        hero.moveTarget = null;
        hero.facingAngle = door.returnAngle;
      }
    });
  }

  function isInside() { return activeRoomId !== null; }

  function getZoneName() {
    if (!activeRoomId || !activeDoor) return null;
    return activeDoor.nameTh;
  }

  function getRoomElevation(roomId, x, z) {
    if (roomId === 'tavern') {
      if (z <= -2.2) return 2.4;
      if (x >= 7.0 && z < 2.2) {
        const t = Math.max(0, Math.min(1, (2.2 - z) / 4.4));
        return t * 2.4;
      }
    }
    return 0.0;
  }

  function resolveCollision(hero) {
    if (!activeRoomId || !hero) return false;
    const r = hero.r || 0.45;
    const bnd = ROOM_BOUNDS[activeRoomId] || ROOM_BOUNDS.blacksmith;
    hero.x = Math.max(bnd.minX + r, Math.min(bnd.maxX - r, hero.x));
    hero.z = Math.max(bnd.minZ + r, Math.min(bnd.maxZ - r, hero.z));

    const cols = ROOM_COLLIDERS[activeRoomId] || [];
    for (let i = 0; i < cols.length; i++) {
      const b = cols[i];
      const cx = Math.max(b.minX, Math.min(hero.x, b.maxX));
      const cz = Math.max(b.minZ, Math.min(hero.z, b.maxZ));
      const dx = hero.x - cx, dz = hero.z - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < r * r) {
        const dist = Math.sqrt(dSq) || 0.0001;
        hero.x += (dx / dist) * (r - dist);
        hero.z += (dz / dist) * (r - dist);
      }
    }
    hero.y = getRoomElevation(activeRoomId, hero.x, hero.z);
    return true;
  }

  function getTavernSeatPrompt(hero) {
    if (activeRoomId !== 'tavern' || !hero || hero.isSitting || hero.isSleeping || hero.y >= 0.8) {
      return null;
    }
    let best = null;
    let bestD = 2.05;
    for (let t = 0; t < TAVERN_TABLES.length; t++) {
      const tb = TAVERN_TABLES[t];
      for (let s = 0; s < STOOL_OFFSETS.length; s++) {
        const [ox, oz] = STOOL_OFFSETS[s];
        const sx = tb.x + ox;
        const sz = tb.z + oz;
        const d = Math.hypot(hero.x - sx, hero.z - sz);
        if (d < bestD) {
          bestD = d;
          best = {
            id: `tavern_chair_${t}_${s}`,
            name: tb.label,
            tag: 'TAVERN CHAIR',
            x: sx,
            y: 0,
            z: sz,
            torsoSitY: 0.44,
            facingAngle: Math.atan2(tb.x - sx, tb.z - sz),
            toast: `นั่งพักที่${tb.label} (กด [WASD] หรือ [X] เพื่อลุก)`,
          };
        }
      }
    }
    if (!best) return null;
    return {
      type: 'seat',
      seat: best,
      tag: best.tag,
      label: `กด [F] หรือ [X] นั่งบนเก้าอี้ (${best.name})`,
      accent: '#6ee7b7',
      x: best.x,
      y: best.y,
      z: best.z,
    };
  }

  function findNearestBed(hero) {
    if (activeRoomId !== 'tavern' || !hero || hero.y < 2.0) return null;
    let best = null;
    let bestD = 2.65;
    for (let i = 0; i < TAVERN_BEDS.length; i++) {
      const b = TAVERN_BEDS[i];
      const d = Math.hypot(hero.x - b.x, hero.z - b.z);
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    return best;
  }

  function sleepOnBed(hero, bed) {
    if (!hero || !bed) return null;
    hero.isSleeping = true;
    hero.isSitting = false;
    hero.moveTarget = null;
    hero.vx = 0;
    hero.vz = 0;
    hero.isMoving = false;
    activeBed = bed;

    hero.x = bed.x;
    hero.y = bed.y;
    hero.z = bed.z + 0.15;
    hero.facingAngle = 0;
    hero.facingX = 0;
    hero.facingZ = 1;
    return `นอนหลับพักผ่อนบน${bed.label} 💤 (กด [F] ข้ามเวลา | กด [WASD] หรือ [X] เพื่อลุก)`;
  }

  function wakeUp(hero) {
    if (!hero || !hero.isSleeping) return false;
    hero.isSleeping = false;
    if (activeBed) {
      hero.z = Math.min(ROOM_BOUNDS.tavern.maxZ - 0.5, activeBed.z + 1.35);
      hero.y = getRoomElevation('tavern', hero.x, hero.z);
    }
    activeBed = null;
    return true;
  }

  function getInteractableState(hero) {
    if (!hero || isTransitioning) return null;

    if (!activeRoomId) {
      for (let i = 0; i < DOORS.length; i++) {
        const d = DOORS[i];
        if (Math.hypot(hero.x - d.enterX, hero.z - d.enterZ) <= 2.3) {
          return { type: 'enter_interior', door: d, tag: d.tag, label: d.label, accent: d.accent, x: d.enterX, y: d.enterY, z: d.enterZ };
        }
      }
      return null;
    }

    if (hero.isSleeping) {
      return {
        type: 'sleep_cycle_time',
        tag: 'SLEEPING (2F)',
        label: 'กด [F] ข้ามช่วงเวลา  •  กด [X] หรือ [WASD] เพื่อลุก',
        accent: '#93c5fd',
        x: hero.x, y: hero.y, z: hero.z,
      };
    }

    const exitZ = activeRoomId === 'tavern' ? 6.0 : 4.6;
    if (Math.hypot(hero.x, hero.z - exitZ) <= 1.9 && hero.y < 0.8) {
      return { type: 'exit_interior', tag: 'EXIT DOOR', label: 'กด [F] ออกจากอาคารกลับสู่เมือง', accent: '#fde68a', x: 0, y: 0, z: exitZ };
    }

    if (activeRoomId === 'tavern') {
      const nearBed = findNearestBed(hero);
      if (nearBed) {
        return {
          type: 'tavern_bed',
          bed: nearBed,
          tag: 'GUEST BED (2F)',
          label: `กด [F] นอนพักผ่อนบน${nearBed.label}`,
          accent: '#60a5fa',
          x: nearBed.x, y: nearBed.y, z: nearBed.z,
        };
      }
      if (hero.y < 0.8 && hero.x >= -8.8 && hero.x <= -1.5 && Math.abs(hero.z - 1.1) <= 1.6) {
        return { type: 'tavern_rest', tag: 'TAVERN BAR', label: 'กด [F] สั่งเครื่องดื่มฟื้นพลังเต็ม 100%', accent: '#fbbf24', x: -5.2, y: 0, z: 0.2 };
      }
    }

    if (activeRoomId === 'blacksmith' && Math.hypot(hero.x, hero.z + 0.2) <= 2.2) {
      return { type: 'blacksmith_repair', tag: 'BLACKSMITH ANVIL', label: 'กด [F] ซ่อมบำรุงและลับคมอาวุธ', accent: '#fb923c', x: 0, y: 0, z: -0.4 };
    }

    return null;
  }

  function triggerInteract(hero) {
    const target = getInteractableState(hero);
    if (!target) return null;

    if (target.type === 'enter_interior') {
      enterRoom(target.door.id, hero, target.door);
      return { type: 'interior', message: `กำลังเข้าสู่ ${target.door.nameTh}...`, color: 0xfde68a };
    }
    if (target.type === 'exit_interior') {
      exitRoom(hero);
      return { type: 'interior', message: 'กำลังออกจากอาคารกลับสู่ Golden Bazaar...', color: 0xfde68a };
    }
    if (target.type === 'tavern_bed') {
      const msg = sleepOnBed(hero, target.bed);
      return { type: 'campfire', message: msg, color: 0x60a5fa };
    }
    if (target.type === 'sleep_cycle_time') {
      runFadeTransition(() => {
        if (window.BazaarHD2DMap && typeof BazaarHD2DMap.toggleTimeOfDay === 'function') {
          BazaarHD2DMap.toggleTimeOfDay();
        }
      });
      return { type: 'campfire', message: 'นอนหลับข้ามช่วงเวลาเรียบร้อย — HP/MP เต็ม 100%!', color: 0x93c5fd };
    }
    if (target.type === 'tavern_rest') {
      return { type: 'campfire', message: 'ดื่มเครื่องดื่มอุ่นๆ หน้าบาร์โรงเตี๊ยม — พลังชีวิตและพลังเวทเต็ม 100%!', color: 0xfbbf24 };
    }
    if (target.type === 'blacksmith_repair') {
      return { type: 'chest', message: 'ช่างตีเหล็ก: "ลับคมและซ่อมบำรุงอาวุธให้เรียบร้อยแล้ว พร้อมลุยดันเจี้ยน!"', color: 0xfb923c };
    }
    return null;
  }

  function spawnZzz(hero) {
    for (let i = 0; i < zzzPool.length; i++) {
      const zItem = zzzPool[i];
      if (zItem.life <= 0) {
        zItem.life = zItem.maxLife;
        zItem.sp.visible = true;
        zItem.sp.position.set(hero.x - 0.35, hero.y + 1.05, hero.z + 0.15);
        zItem.vx = 0.22 + Math.random() * 0.14;
        zItem.vy = 0.55 + Math.random() * 0.18;
        break;
      }
    }
  }

  function update(dt, elapsed, hero, chibiMesh) {
    if (!activeRoomId) return;

    for (let i = 0; i < flameMeshes.length; i++) {
      const f = flameMeshes[i];
      f.mesh.scale.y = 0.88 + Math.sin(elapsed * 10 + f.phase) * 0.20;
    }
    for (let i = 0; i < haloSprites.length; i++) {
      const h = haloSprites[i];
      const sc = h.base * (0.94 + Math.sin(elapsed * 6.5 + h.phase) * 0.06);
      h.sp.scale.set(sc, sc, 1);
    }
    for (let i = 0; i < flickerLights.length; i++) {
      const fl = flickerLights[i];
      const wave = Math.sin(elapsed * 7.5 + fl.phase) * 0.6 + Math.sin(elapsed * 16.3 + fl.phase) * 0.4;
      fl.light.intensity = fl.base + wave * fl.amp;
    }
    for (let i = 0; i < chandeliers.length; i++) {
      const c = chandeliers[i];
      c.grp.rotation.z = Math.sin(elapsed * 1.1 + c.phase) * 0.02;
    }
    if (dustSystem) {
      const pos = dustSystem.geometry.attributes.position;
      for (let i = 0; i < dustData.length; i++) {
        const d = dustData[i];
        pos.setXYZ(
          i,
          d.bx + Math.sin(elapsed * d.spd + d.phase) * 0.7,
          d.by + Math.sin(elapsed * d.spd * 0.8 + d.phase) * 0.45,
          d.bz + Math.cos(elapsed * d.spd * 0.6 + d.phase) * 0.5
        );
      }
      pos.needsUpdate = true;
    }

    if (hero && hero.isSleeping) {
      zzzTimer -= dt;
      if (zzzTimer <= 0) {
        spawnZzz(hero);
        zzzTimer = 1.25;
      }
    }
    for (let i = 0; i < zzzPool.length; i++) {
      const zItem = zzzPool[i];
      if (zItem.life > 0) {
        zItem.life -= dt;
        if (zItem.life <= 0) {
          zItem.sp.visible = false;
          continue;
        }
        const u = 1 - zItem.life / zItem.maxLife;
        zItem.sp.position.x += zItem.vx * dt;
        zItem.sp.position.y += zItem.vy * dt;
        const sc = 0.38 + Math.sin(u * Math.PI) * 0.22;
        zItem.sp.scale.set(sc, sc, 1);
        zItem.sp.material.opacity = Math.sin(u * Math.PI) * 0.92;
      }
    }

    // ท่านอนตะแคงสบายๆ บนฟูก (คงท่าอนิเมชั่นเดิมตามที่ชอบ)
    if (hero && chibiMesh && chibiMesh.userData && chibiMesh.userData.rig) {
      const rig = chibiMesh.userData.rig;
      const targetSleep = hero.isSleeping ? 1.0 : 0.0;
      sleepBlend += (targetSleep - sleepBlend) * (1 - Math.exp(-10 * dt));
      if (sleepBlend < 0.004) sleepBlend = 0;

      if (sleepBlend > 0) {
        wasSleeping = true;
        const b = sleepBlend;
        const breath = Math.sin(elapsed * 2.0);

        if (rig.currentExpr !== 'blink') {
          rig.currentExpr = 'blink';
          const view = rig.currentDir === 0 ? 'front' : rig.currentDir === 3 ? 'back' : 'side';
          const blinkTex = view === 'back' ? rig.texSet.head.back.normal : rig.texSet.head[view].blink;
          if (blinkTex && rig.headMesh.material.map !== blinkTex) {
            rig.headMesh.material.map = blinkTex;
            rig.headMesh.material.needsUpdate = true;
            if (rig.headMesh.customDepthMaterial) {
              rig.headMesh.customDepthMaterial.map = blinkTex;
              rig.headMesh.customDepthMaterial.needsUpdate = true;
            }
          }
        }

        chibiMesh.position.set(hero.x - 0.12 * b, hero.y + 0.68 * b, hero.z + 0.04 * b);
        rig.puppetPivot.rotation.x = lerp(-0.14, -0.05, b);
        rig.puppetPivot.rotation.z = lerp(0, Math.PI * 0.44, b);
        rig.headPivot.rotation.z  = lerp(0, -0.14 + breath * 0.03, b);
        rig.torsoPivot.scale.set(1.0 + breath * 0.015 * b, 1.0 - breath * 0.012 * b, 1);
        rig.leftArmPivot.rotation.x  = lerp(0, -0.35, b);
        rig.rightArmPivot.rotation.x = lerp(0, -0.55, b);
        rig.leftArmPivot.rotation.z  = lerp(0, 0.22, b);
        rig.rightArmPivot.rotation.z = lerp(0, -0.18, b);
        rig.leftLegPivot.rotation.x  = lerp(0, -0.22, b);
        rig.rightLegPivot.rotation.x = lerp(0, -0.12, b);
        rig.shadowMesh.visible = false;
        rig.weaponPivot.visible = b < 0.65;
        if (rig.offhandMesh) rig.offhandMesh.visible = b < 0.65;
      } else if (wasSleeping) {
        rig.puppetPivot.rotation.x = -0.14;
        rig.puppetPivot.rotation.z = 0;
        rig.shadowMesh.visible = true;
        rig.weaponPivot.visible = true;
        if (rig.offhandMesh) rig.offhandMesh.visible = true;
        wasSleeping = false;
      }
    }
  }

  return {
    init,
    isInside,
    getZoneName,
    resolveCollision,
    getTavernSeatPrompt,
    sleepOnBed,
    wakeUp,
    getInteractableState,
    triggerInteract,
    update,
  };
})();