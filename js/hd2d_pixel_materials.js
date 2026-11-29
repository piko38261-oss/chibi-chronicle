/**
 * =========================================================================
 * MODULE: HD-2D GLOBAL PIXEL-ART MATERIALIZER (js/hd2d_pixel_materials.js)
 * เปลี่ยนวัตถุสีเรียบ (Flat/Untextured) ทั้งฉากให้มีลายพิกเซลอาร์ตคมๆ:
 * - หิน/ปูน/ขอบระเบียง/กระถาง -> ลายหินทรายพิกเซล
 * - ไม้/ท่อนซุง/รั้ว/โต๊ะ/สะพาน -> ลายเสี้ยนไม้พิกเซล
 * - ผ้าใบ/หลังคาร้าน/ธง -> ลายผ้าทอพิกเซล
 * - โลหะ/กรอบโคม -> ลายเหล็กตีพิกเซล
 * รันครั้งเดียวตอน init (Zero Per-Frame Cost, 60 FPS)
 * =========================================================================
 */
window.HD2DPixelMaterials = (() => {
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

  /** 1. ลายหิน/ปูนพิกเซล (Grayscale สำหรับคูณกับสีเดิมของวัตถุ) */
  function createStoneGrainTex() {
    const rand = makeRand(11);
    return makePixelTex(32, 32, (g) => {
      g.fillStyle = '#e8e8e8';
      g.fillRect(0, 0, 32, 32);

      // รอยต่อหินจางๆ 2 แถว
      g.fillStyle = '#c4c4c4';
      g.fillRect(0, 15, 32, 1);
      g.fillRect(0, 31, 32, 1);
      g.fillRect(15, 0, 1, 15);
      g.fillRect(7, 16, 1, 15);
      g.fillRect(23, 16, 1, 15);

      // ไฮไลต์ขอบบน
      g.fillStyle = '#f8f8f8';
      g.fillRect(0, 0, 32, 1);
      g.fillRect(0, 16, 32, 1);

      // เม็ดทรายและรอยสึกกร่อนพิกเซล
      for (let i = 0; i < 160; i++) {
        const x = Math.floor(rand() * 32);
        const y = Math.floor(rand() * 32);
        const r = rand();
        g.fillStyle = r < 0.45 ? '#d4d4d4' : r < 0.8 ? '#f4f4f4' : '#bdbdbd';
        g.fillRect(x, y, 1, 1);
      }
    });
  }

  /** 2. ลายเสี้ยนไม้พิกเซล (ใช้กับท่อนซุง โต๊ะ รั้ว เสาไม้) */
  function createWoodGrainTex() {
    const rand = makeRand(22);
    return makePixelTex(32, 32, (g) => {
      g.fillStyle = '#e2e2e2';
      g.fillRect(0, 0, 32, 32);

      // แนวเสี้ยนไม้แนวนอน
      for (let y = 0; y < 32; y++) {
        const isSeam = (y % 8 === 0);
        g.fillStyle = isSeam ? '#a8a8a8' : (y % 2 === 0 ? '#dcdcdc' : '#ececec');
        g.fillRect(0, y, 32, 1);
      }

      // ลายตาไม้และเส้นเสี้ยนสั้นๆ
      for (let i = 0; i < 65; i++) {
        const x = Math.floor(rand() * 28);
        const y = Math.floor(rand() * 32);
        const len = 2 + Math.floor(rand() * 5);
        g.fillStyle = rand() < 0.55 ? '#c4c4c4' : '#f5f5f5';
        g.fillRect(x, y, len, 1);
      }
    });
  }

  /** 3. ลายผ้าทอพิกเซล (ใช้กับผ้าใบแผงร้าน ธง หลังคาผ้า) */
  function createClothWeaveTex() {
    return makePixelTex(16, 16, (g) => {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const weave = (x + y) % 2 === 0;
          const stripe = x % 4 === 0;
          g.fillStyle = stripe ? '#d8d8d8' : (weave ? '#f0f0f0' : '#e2e2e2');
          g.fillRect(x, y, 1, 1);
        }
      }
    });
  }

  /** 4. ลายเหล็กตีพิกเซล (ใช้กับโคมไฟ อาวุธ หรือขอบโลหะเข้ม) */
  function createMetalTex() {
    const rand = makeRand(44);
    return makePixelTex(16, 16, (g) => {
      g.fillStyle = '#dadada';
      g.fillRect(0, 0, 16, 16);
      for (let i = 0; i < 45; i++) {
        g.fillStyle = rand() < 0.5 ? '#c2c2c2' : '#f2f2f2';
        g.fillRect(Math.floor(rand() * 16), Math.floor(rand() * 16), 2, 1);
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
    let p = obj;
    while (p) {
      if (EXCLUDED_GROUPS.has(p.name)) return true;
      if (p.userData && (p.userData.rig || p.userData.isHero || p.userData.isChibi)) return true;
      p = p.parent;
    }
    return false;
  }

  /** แยกประเภทวัสดุจากค่าสี HSL เดิม */
  function pickTexType(color) {
    const hsl = { h: 0, s: 0, l: 0 };
    color.getHSL(hsl);

    // สีเข้มจัดหรือเมทัลลิก -> เหล็ก
    if (hsl.l < 0.22) return 'metal';
    // สีสดจัด (แดง น้ำเงิน เขียวสด ม่วง) -> ผ้าใบ/ธง/พุ่มไม้
    if (hsl.s > 0.45 && (hsl.h < 0.04 || hsl.h > 0.14)) return 'cloth';
    // โทนน้ำตาลกลาง-เข้ม -> ไม้
    if (hsl.h >= 0.04 && hsl.h <= 0.13 && hsl.s >= 0.22 && hsl.l >= 0.22 && hsl.l <= 0.52) return 'wood';
    // โทนครีม เบจ เทา ขาวนวล -> หิน/ปูน
    return 'stone';
  }

  function init(scene) {
    if (!scene) return;

    const baseTextures = {
      stone: createStoneGrainTex(),
      wood: createWoodGrainTex(),
      cloth: createClothWeaveTex(),
      metal: createMetalTex(),
    };

    const box = new THREE.Box3();
    const size = new THREE.Vector3();

    scene.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry || !obj.material) return;
      if (obj.userData && (obj.userData.isHD2DPath || obj.userData.isHD2DWater || obj.userData.isHD2DTreePart)) return;
      if (isExcluded(obj)) return;

      // คำนวณขนาดวัตถุเพื่อตั้งค่า repeat ไม่ให้ลายพิกเซลยืด
      obj.geometry.computeBoundingBox();
      let repX = 1;
      let repY = 1;
      if (obj.geometry.boundingBox) {
        box.copy(obj.geometry.boundingBox).applyMatrix4(obj.matrixWorld);
        box.getSize(size);
        const maxSide = Math.max(size.x, size.z);
        repX = Math.max(1, Math.min(12, Math.round(maxSide / 1.4)));
        repY = Math.max(1, Math.min(8, Math.round(Math.max(size.y, Math.min(size.x, size.z)) / 1.4)));
      }

      const processMat = (mat) => {
        if (!mat || mat.isMeshBasicMaterial || mat.transparent) return mat;

        // ถ้ามีเท็กซ์เจอร์อยู่แล้ว -> บังคับให้คมเป็น NearestFilter เฉยๆ
        if (mat.map) {
          mat.map.magFilter = THREE.NearestFilter;
          mat.map.minFilter = THREE.NearestFilter;
          mat.map.needsUpdate = true;
          return mat;
        }

        // ถ้าเป็นวัตถุสีเรียบ (ไม่มี map) -> ใส่ลายพิกเซลตามประเภทสี
        if (!mat.color) return mat;
        const type = pickTexType(mat.color);
        const tex = baseTextures[type].clone();
        tex.needsUpdate = true;
        tex.repeat.set(repX, repY);

        const cloned = mat.clone();
        cloned.map = tex;
        cloned.roughness = type === 'metal' ? 0.55 : 0.92;
        cloned.needsUpdate = true;
        return cloned;
      };

      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map(processMat);
      } else {
        obj.material = processMat(obj.material);
      }
    });
  }

  return { init };
})();