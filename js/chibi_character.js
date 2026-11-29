/**
 * =========================================================================
 * MODULE: 2.5D ARTICULATED HD-2D CHIBI PIXEL PUPPET (V3.6 — BESPOKE 9-CLASS ART)
 * ดีเทลพิกเซลอาร์ตเฉพาะตัวทั้ง 9 อาชีพ + อัปเกรดชุด/อาวุธคลาส 2:
 * - ทรงผม & หมวก 9 แบบ | เกราะ/โค้ท/ชุดคลุม 9 แบบ | แขน/ขา 3 สาย (เกราะ/หนัง/ผ้าคลุม)
 * - ผ้าคลุม 3 ทรง + ซองลูกธนูเรนเจอร์ + อาวุธละเอียดพร้อมอัปเกรดคลาส 2
 * - คงระบบความสมูธ V3.5 ครบ: Card-Flip, Spring Physics, Blink/Focus, Footstep Dust, Kiting
 * =========================================================================
 */
window.ChibiCharacter = (() => {
  const texCache = new Map();
  const auxCache = new Map();

  const sharedDustGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  const sharedArrowShaftGeo = new THREE.BoxGeometry(0.06, 0.06, 0.85);
  const sharedArrowHeadGeo = new THREE.BoxGeometry(0.14, 0.06, 0.20);
  const sharedOrbGeo = new THREE.OctahedronGeometry(0.20, 0);
  const sharedRingGeo = new THREE.RingGeometry(0.32, 0.56, 22);

  // -----------------------------------------------------------------------
  // 1. ยูทิลิตี้คณิตศาสตร์, สปริง & พาเลตต์สี Hue-Shifting 5 ระดับ
  // -----------------------------------------------------------------------
  function lerpExp(cur, target, speed, dt) {
    return cur + (target - cur) * (1 - Math.exp(-speed * dt));
  }
  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
  function easeInOutQuad(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

  function stepSpring(sp, target, stiffness, damping, dt) {
    const stepDt = Math.min(dt, 0.035);
    const force = (target - sp.val) * stiffness;
    sp.vel = (sp.vel + force * stepDt) * Math.exp(-damping * stepDt);
    sp.val += sp.vel * stepDt;
    return sp.val;
  }

  function hexToRgb(hex) {
    const h = (hex || '#ffffff').replace('#', '');
    return [
      parseInt(h.slice(0, 2), 16) || 0,
      parseInt(h.slice(2, 4), 16) || 0,
      parseInt(h.slice(4, 6), 16) || 0,
    ];
  }

  function clamp255(v) { return Math.max(0, Math.min(255, Math.round(v))); }

  function makeRamp(hex, isSkin = false) {
    const [r, g, b] = hexToRgb(hex);
    if (isSkin) {
      return [
        [clamp255(r * 0.68), clamp255(g * 0.50), clamp255(b * 0.46), 255],
        [clamp255(r * 0.87), clamp255(g * 0.74), clamp255(b * 0.68), 255],
        [r, g, b, 255],
        [clamp255(r + 14), clamp255(g + 12), clamp255(b + 8), 255],
        [clamp255(r + 26), clamp255(g + 22), clamp255(b + 16), 255],
      ];
    }
    return [
      [clamp255(r * 0.38 + 6),  clamp255(g * 0.33 + 2),  clamp255(b * 0.46 + 14), 255],
      [clamp255(r * 0.66 + 4),  clamp255(g * 0.62 + 2),  clamp255(b * 0.72 + 8),  255],
      [r, g, b, 255],
      [clamp255(r * 1.22 + 22), clamp255(g * 1.18 + 16), clamp255(b * 1.08 + 8),  255],
      [clamp255(r * 0.44 + 150), clamp255(g * 0.44 + 144), clamp255(b * 0.42 + 132), 255],
    ];
  }

  function createPixelPainter(w, h) {
    const buf = new Uint8ClampedArray(w * h * 4);

    function put(x, y, col) {
      const ix = Math.round(x), iy = Math.round(y);
      if (ix < 0 || ix >= w || iy < 0 || iy >= h || col[3] <= 0) return;
      const idx = (iy * w + ix) * 4;
      if (col[3] < 255 && buf[idx + 3] > 0) {
        const a = col[3] / 255;
        buf[idx]     = clamp255(col[0] * a + buf[idx] * (1 - a));
        buf[idx + 1] = clamp255(col[1] * a + buf[idx + 1] * (1 - a));
        buf[idx + 2] = clamp255(col[2] * a + buf[idx + 2] * (1 - a));
        buf[idx + 3] = Math.min(255, Math.max(buf[idx + 3], col[3]));
      } else {
        buf[idx] = col[0]; buf[idx + 1] = col[1]; buf[idx + 2] = col[2]; buf[idx + 3] = col[3];
      }
    }

    function fillEllipse(cx, cy, rx, ry, ramp, brightBias = 0) {
      const lx = -0.38, ly = -0.52;
      for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
        for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
          const nx = (x - cx) / Math.max(0.5, rx);
          const ny = (y - cy) / Math.max(0.5, ry);
          const d2 = nx * nx + ny * ny;
          if (d2 <= 1.0) {
            const nz = Math.sqrt(Math.max(0, 1 - d2));
            const dot = nx * lx + ny * ly + nz * 0.68 + brightBias;
            const col = dot > 0.90 ? ramp[4] : dot > 0.72 ? ramp[3] : dot > 0.38 ? ramp[2] : dot > 0.14 ? ramp[1] : ramp[0];
            put(x, y, col);
          }
        }
      }
    }

    function fillRect(x0, y0, rw, rh, ramp) {
      for (let j = 0; j < rh; j++) {
        for (let i = 0; i < rw; i++) {
          const col = (j === 0 && i > 0 && i < rw - 1) ? ramp[3]
            : (i === 0 && j < rh * 0.6) ? ramp[3]
            : (i === rw - 1 || j >= rh - 1) ? ramp[1]
            : ramp[2];
          put(x0 + i, y0 + j, col);
        }
      }
    }

    function addOutline(tint = [24, 13, 10]) {
      const copy = new Uint8ClampedArray(buf);
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const idx = (y * w + x) * 4;
          if (copy[idx + 3] > 0) continue;
          let count = 0, sr = 0, sg = 0, sb = 0;
          for (let d = 0; d < 4; d++) {
            const nx = x + dirs[d][0], ny = y + dirs[d][1];
            if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
              const ni = (ny * w + nx) * 4;
              if (copy[ni + 3] >= 240) { sr += copy[ni]; sg += copy[ni + 1]; sb += copy[ni + 2]; count++; }
            }
          }
          if (count > 0) {
            buf[idx]     = clamp255((sr / count) * 0.22 + tint[0] * 0.78);
            buf[idx + 1] = clamp255((sg / count) * 0.20 + tint[1] * 0.80);
            buf[idx + 2] = clamp255((sb / count) * 0.24 + tint[2] * 0.76);
            buf[idx + 3] = 255;
          }
        }
      }
    }

    function toTexture() {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const g = c.getContext('2d');
      const imgData = g.createImageData(w, h);
      imgData.data.set(buf);
      g.putImageData(imgData, 0, 0);
      const tex = new THREE.CanvasTexture(c);
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      tex.encoding = THREE.sRGBEncoding;
      tex.needsUpdate = true;
      return tex;
    }

    return { put, fillEllipse, fillRect, addOutline, toTexture };
  }

  function makeAuxTex(key, w, h, drawFn, pixelated = true) {
    if (auxCache.has(key)) return auxCache.get(key);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = !pixelated;
    drawFn(g, w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.magFilter = pixelated ? THREE.NearestFilter : THREE.LinearFilter;
    tex.minFilter = pixelated ? THREE.NearestFilter : THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.encoding = THREE.sRGBEncoding;
    tex.needsUpdate = true;
    auxCache.set(key, tex);
    return tex;
  }

  // -----------------------------------------------------------------------
  // 2. วาดชิ้นส่วนพิกเซลอาร์ตเฉพาะแต่ละอาชีพทั้ง 9 สาย
  // -----------------------------------------------------------------------
  function getEyeColor(baseId) {
    const map = {
      time_traveler: '#2563eb', plague: '#a855f7', priest: '#2563eb',
      knight: '#2563eb', bard: '#16a34a', wizard: '#0284c7',
      ranger: '#15803d', templar: '#e11d48', necromancer: '#14b8a6',
    };
    return map[baseId] || '#2563eb';
  }

  /** วาดทรงผมด้านหน้าเฉพาะแต่ละอาชีพ (ไม่ซ้ำกัน!) */
  function paintFrontHairByClass(p, id, cx, cy, hair, skin) {
    p.fillEllipse(cx, cy - 5, 9.8, 4.6, hair, 0.1);

    if (id === 'priest') {
      // ผมประบ่าแสกกลางสลวย + ปอยผมยาวกรอบหน้า
      [[-8, 12], [-6, 6], [-4, 5], [-2, 4], [2, 4], [4, 5], [6, 6], [8, 12]].forEach(([bx, bh]) => {
        for (let dy = 0; dy < bh; dy++) {
          const col = dy === 1 ? hair[4] : dy < bh - 2 ? hair[2] : hair[1];
          p.put(cx + bx, cy - 5 + dy, col);
          p.put(cx + bx + (bx < 0 ? 1 : -1), cy - 5 + dy, col);
        }
      });
      [-1, 1].forEach((side) => {
        for (let dy = -2; dy < 13; dy++) {
          p.put(cx + side * 9, cy + dy, dy < 7 ? hair[2] : hair[1]);
          p.put(cx + side * 10, cy + dy, dy < 8 ? hair[1] : hair[0]);
        }
      });
    } else if (id === 'knight') {
      // ผมแดงชี้ๆ ทรงนักรบออกด้านข้าง
      [[-9, 8], [-7, 6], [-5, 5], [-2, 4], [1, 5], [4, 4], [6, 6], [9, 8]].forEach(([bx, bh]) => {
        for (let dy = 0; dy < bh; dy++) p.put(cx + bx, cy - 5 + dy, dy < 2 ? hair[3] : hair[2]);
      });
      [-1, 1].forEach((s) => {
        p.put(cx + s * 10, cy + 2, hair[2]); p.put(cx + s * 11, cy + 3, hair[1]);
        p.put(cx + s * 10, cy + 5, hair[1]); p.put(cx + s * 9, cy + 7, hair[0]);
      });
    } else if (id === 'templar') {
      // ผมเงินทรงอัศวินตั้งเท่ๆ มีปอยแหลมตรงกลางและด้านข้าง
      [[-8, 9], [-6, 6], [-3, 5], [0, 6], [3, 5], [6, 6], [8, 9]].forEach(([bx, bh]) => {
        for (let dy = 0; dy < bh; dy++) {
          const col = dy === 0 ? hair[4] : dy < bh - 2 ? hair[3] : hair[1];
          p.put(cx + bx, cy - 5 + dy, col);
          p.put(cx + bx + (bx <= 0 ? 1 : -1), cy - 5 + dy, hair[2]);
        }
      });
      // ปอยตั้งเหนือหน้าผาก
      p.put(cx - 2, cy - 10, hair[4]); p.put(cx, cy - 11, hair[4]); p.put(cx + 2, cy - 10, hair[3]);
    } else if (id === 'bard') {
      // ผมดำซอยปัดเฉียงเท่ๆ ปิดข้างหนึ่งยาวกว่าอีกข้าง
      [[-8, 10], [-6, 7], [-4, 6], [-2, 5], [0, 4], [2, 3], [4, 4], [6, 6], [8, 8]].forEach(([bx, bh]) => {
        for (let dy = 0; dy < bh; dy++) {
          p.put(cx + bx, cy - 5 + dy, dy === 1 ? hair[4] : hair[2]);
          p.put(cx + bx + 1, cy - 5 + dy, hair[1]);
        }
      });
    } else if (id === 'wizard') {
      // ผมเงินยาวปรกหน้าผากและข้างแก้ม
      [[-9, 11], [-7, 7], [-4, 6], [-1, 5], [2, 6], [5, 6], [7, 8], [9, 11]].forEach(([bx, bh]) => {
        for (let dy = 0; dy < bh; dy++) {
          p.put(cx + bx, cy - 5 + dy, dy < 2 ? hair[4] : dy < bh - 2 ? hair[2] : hair[1]);
          p.put(cx + bx + (bx < 0 ? 1 : -1), cy - 5 + dy, hair[2]);
        }
      });
    } else if (id === 'ranger') {
      // ผมน้ำตาลยุ่งๆ แบบนักผจญภัยโผล่พ้นฮู้ด
      [[-8, 8], [-6, 6], [-3, 5], [-1, 4], [1, 6], [4, 4], [6, 7], [8, 9]].forEach(([bx, bh]) => {
        for (let dy = 0; dy < bh; dy++) {
          p.put(cx + bx, cy - 5 + dy, dy === 1 ? hair[3] : hair[2]);
          p.put(cx + bx + (bx < 0 ? 1 : -1), cy - 5 + dy, hair[1]);
        }
      });
    } else {
      // Time Traveler & อื่นๆ: ผมแสกข้างมีปอยยุ่งมีมิติ
      [[-8, 8], [-6, 6], [-4, 5], [-2, 4], [0, 3], [2, 5], [4, 4], [6, 6], [8, 8]].forEach(([bx, bh]) => {
        for (let dy = 0; dy < bh; dy++) {
          const col = dy === 1 ? hair[3] : dy < bh - 1 ? hair[2] : hair[1];
          p.put(cx + bx, cy - 5 + dy, col);
          p.put(cx + bx + (bx < 0 ? 1 : -1), cy - 5 + dy, col);
        }
      });
    }

    // ไฮไลต์เงาผมโค้งรับแสง
    for (let dx = -5; dx <= 5; dx++) {
      if (Math.abs(dx) >= 2) p.put(cx + dx, cy - 6, hair[4]);
    }
    // ปอยผมข้างแก้มเก็บขอบ
    [-1, 1].forEach((side) => {
      for (let dy = -1; dy < 9; dy++) {
        const px = cx + side * (9 - Math.floor(dy / 5));
        p.put(px, cy + dy, dy < 5 ? hair[2] : hair[1]);
      }
    });
  }

  function buildHeadTexture(base, pal, style, view, expr = 'normal', isTier2 = false) {
    const key = `head_v36_${base.id}_${style.hair}_${style.cloak}_${style.accent}_${view}_${expr}_${isTier2}`;
    if (texCache.has(key)) return texCache.get(key);

    const p = createPixelPainter(36, 40);
    const cx = 18, cy = 26;
    const skin  = makeRamp(pal.skin || '#ffe0c2', true);
    const hair  = makeRamp(style.hair);
    const cloak = makeRamp(style.cloak);
    const acc   = makeRamp(style.accent);
    const gold  = makeRamp('#e8ae2a');
    const steel = makeRamp('#a4b3c7');
    const dark  = makeRamp('#2a2535');
    const eyeRgb = hexToRgb(getEyeColor(base.id));
    const eyeDark = [clamp255(eyeRgb[0] * 0.4), clamp255(eyeRgb[1] * 0.4), clamp255(eyeRgb[2] * 0.4), 255];
    const eyeMid  = [eyeRgb[0], eyeRgb[1], eyeRgb[2], 255];
    const eyeHi   = [clamp255(eyeRgb[0] * 0.6 + 100), clamp255(eyeRgb[1] * 0.6 + 100), clamp255(eyeRgb[2] * 0.6 + 100), 255];

    const isPlague = pal.hatType === 'plague_mask';
    p.fillEllipse(cx, cy, 8.8, 8.4, isPlague ? dark : skin, isPlague ? 0 : 0.22);

    if (view === 'front') {
      if (isPlague) {
        [cx - 4, cx + 4].forEach((ex) => {
          p.fillEllipse(ex, cy + 1, 2.8, 2.8, gold, 0.15);
          p.fillEllipse(ex, cy + 1, 1.8, 1.8, acc, expr === 'focus' ? 0.35 : 0.15);
          p.put(ex - 1, cy, [255, 255, 255, 255]);
          if (expr === 'focus') { p.put(ex, cy + 1, [255, 255, 255, 255]); p.put(ex + 1, cy + 1, acc[4]); }
        });
        // จะงอยหน้ากากพร้อมรอยเย็บและหมุดทองเหลือง
        for (let dy = 0; dy < 7; dy++) {
          const bw = Math.max(1, 3 - Math.floor(dy / 2));
          for (let dx = -bw; dx <= bw; dx++) {
            p.put(cx + dx, cy + 3 + dy, dx < 0 ? [78, 68, 96, 255] : [36, 28, 48, 255]);
          }
          if (dy % 2 === 1) p.put(cx, cy + 3 + dy, gold[3]);
        }
      } else {
        for (let dx = -4; dx <= 4; dx++) p.put(cx + dx, cy + 7, skin[1]);
        p.put(cx - 6, cy + 4, [240, 145, 138, 175]);
        p.put(cx + 6, cy + 4, [240, 145, 138, 175]);

        [[-1, cx - 4], [1, cx + 4]].forEach(([side, ex]) => {
          if (expr === 'blink') {
            for (let dx = -2; dx <= 2; dx++) p.put(ex + dx, cy + 2, [34, 18, 14, 255]);
            p.put(ex - 2, cy + 1, [54, 30, 22, 180]); p.put(ex + 2, cy + 1, [54, 30, 22, 180]);
          } else {
            for (let dx = -2; dx <= 2; dx++) {
              const browShift = expr === 'focus' && ((side < 0 && dx > 0) || (side > 0 && dx < 0)) ? 1 : 0;
              p.put(ex + dx, cy - 1 + browShift, [30, 16, 12, 255]);
            }
            const startY = expr === 'focus' ? 1 : 0;
            for (let dy = startY; dy < 4; dy++) {
              for (let dx = -1; dx <= 1; dx++) p.put(ex + dx, cy + dy, dy === startY ? eyeDark : dy < 3 ? eyeMid : eyeHi);
            }
            p.put(ex + (side < 0 ? -2 : 2), cy + 1, [252, 248, 244, 255]);
            p.put(ex + (side < 0 ? -2 : 2), cy + 2, [238, 230, 222, 255]);
            p.put(ex - 1, cy + startY, [255, 255, 255, 255]);
            p.put(ex + 1, cy + 2, [255, 255, 255, expr === 'focus' ? 255 : 220]);
          }
        });

        p.put(cx, cy + 4, skin[1]);
        if (expr === 'focus') {
          p.put(cx - 1, cy + 6, [135, 62, 54, 255]); p.put(cx, cy + 5, [155, 76, 64, 255]); p.put(cx + 1, cy + 6, [135, 62, 54, 255]);
        } else {
          p.put(cx - 1, cy + 6, [152, 78, 66, 255]); p.put(cx, cy + 6, [175, 92, 76, 255]); p.put(cx + 1, cy + 6, [152, 78, 66, 255]);
        }

        if (base.id === 'time_traveler') {
          for (let dx = -2; dx <= 2; dx++) { p.put(cx - 4 + dx, cy - 2, gold[4]); p.put(cx - 4 + dx, cy + 4, gold[2]); }
          p.put(cx - 7, cy + 1, gold[3]); p.put(cx - 7, cy + 2, gold[4]); p.put(cx - 8, cy + 4, gold[2]); p.put(cx - 8, cy + 6, gold[3]);
        }

        paintFrontHairByClass(p, base.id, cx, cy, hair, skin);
      }
    } else if (view === 'back') {
      p.fillEllipse(cx, cy - 1, 9.8, 9.2, isPlague ? dark : hair, 0.08);
      for (let dx = -6; dx <= 6; dx++) {
        if (Math.abs(dx) < 5) p.put(cx + dx, cy - 5, isPlague ? dark[3] : hair[3]);
        if (Math.abs(dx) >= 2 && Math.abs(dx) <= 4) p.put(cx + dx, cy - 6, isPlague ? dark[4] : hair[4]);
      }
      if (!isPlague) {
        const backLen = (base.id === 'priest' || base.id === 'wizard') ? 12 : 9;
        [-6, -3, 0, 3, 6].forEach((sx) => {
          for (let dy = 4; dy < backLen; dy++) p.put(cx + sx, cy + dy, dy > backLen - 3 ? hair[0] : hair[1]);
        });
        // หางม้าเล็กด้านหลังของบาร์ด
        if (base.id === 'bard') {
          p.fillRect(cx - 1, cy + 6, 3, 2, acc);
          p.fillRect(cx - 2, cy + 8, 4, 5, hair);
        }
      }
    } else {
      if (isPlague) {
        for (let k = 0; k < 9; k++) {
          const bx = cx + 8 + k, bh = Math.max(1, 3 - Math.floor(k / 3));
          for (let dy = -bh; dy <= bh; dy++) p.put(bx, cy + 2 + dy + Math.floor(k / 4), dy < 0 ? [78, 68, 96, 255] : [36, 28, 48, 255]);
        }
        p.fillEllipse(cx + 5, cy, 2.5, 2.5, gold, 0.15);
        p.fillEllipse(cx + 5, cy, 1.5, 1.5, acc, expr === 'focus' ? 0.35 : 0.15);
        p.put(cx + 5, cy - 1, [255, 255, 255, 255]);
      } else {
        p.fillEllipse(cx - 2, cy - 2, 9.2, 8.4, hair, 0.08);
        p.fillEllipse(cx + 4, cy + 2, 4.9, 6.0, skin, 0.22);
        const ex = cx + 5;
        if (expr === 'blink') {
          p.put(ex - 1, cy + 2, [34, 18, 14, 255]); p.put(ex, cy + 2, [34, 18, 14, 255]); p.put(ex + 1, cy + 2, [34, 18, 14, 255]);
        } else {
          const topY = expr === 'focus' ? 0 : -1;
          for (let dy = topY; dy < 4; dy++) {
            p.put(ex, cy + dy, dy === topY ? [30, 16, 12, 255] : eyeMid);
            p.put(ex + 1, cy + dy, dy === topY ? [30, 16, 12, 255] : [250, 246, 240, 255]);
          }
          p.put(ex, cy + (expr === 'focus' ? 1 : 0), [255, 255, 255, 255]);
        }
        p.put(cx + 9, cy + 3, skin[3]);
        p.put(cx + 4, cy + 4, [240, 145, 138, 150]);
        p.fillEllipse(cx, cy - 6, 9.4, 3.8, hair, 0.1);
        for (let dx = -4; dx <= 4; dx++) p.put(cx + dx, cy - 7, hair[3]);
        const tailLen = (base.id === 'priest' || base.id === 'wizard' || base.id === 'bard') ? 13 : 10;
        for (let dy = 2; dy < tailLen; dy++) {
          p.put(cx - 9 - Math.floor(dy / 4), cy + dy, hair[1]);
          p.put(cx - 10 - Math.floor(dy / 4), cy + dy, hair[0]);
        }
      }
    }

    // หมวก / เกราะหัว / มงกุฎเฉพาะแต่ละอาชีพ
    const hy = cy - 8;
    const hat = pal.hatType;
    if (hat === 'tophat') {
      p.fillEllipse(cx, hy + 1, 13.2, 2.5, dark, 0.08);
      for (let y = hy - 10; y <= hy; y++) {
        const wt = 7 + Math.floor((hy - y) * 0.16);
        for (let x = cx - wt; x <= cx + wt; x++) {
          const nx = (x - cx) / Math.max(1, wt);
          let col = nx < -0.35 ? dark[3] : nx < 0.35 ? dark[2] : dark[1];
          if (y >= hy - 2) col = nx < 0 ? gold[4] : gold[2];
          p.put(x, y, col);
        }
      }
      for (let x = cx - 8; x <= cx + 8; x++) p.put(x, hy - 10, dark[4]);
      if (view !== 'back') {
        const gxOff = view === 'front' ? 0 : 4;
        [cx - 3 + gxOff, cx + 3 + gxOff].forEach((gx) => {
          p.fillEllipse(gx, hy - 3, 2.2, 2.0, gold, 0.15);
          p.put(gx, hy - 3, [125, 211, 252, 255]); p.put(gx - 1, hy - 4, [255, 255, 255, 255]);
        });
        // ฟันเฟืองทองข้างหมวก
        p.put(cx + 8, hy - 5, gold[4]); p.put(cx + 9, hy - 4, gold[3]); p.put(cx + 8, hy - 3, gold[2]);
      }
    } else if (hat === 'plague_mask') {
      p.fillEllipse(cx, hy + 1, 14.2, 2.6, dark, 0.08);
      p.fillEllipse(cx, hy - 3, 8.2, 5.0, dark, 0.08);
      for (let x = cx - 8; x <= cx + 8; x++) p.put(x, hy - 1, x < cx ? acc[4] : acc[2]);
      // ขวดน้ำยาพิษเสียบข้างหมวก
      p.fillRect(cx + 6, hy - 5, 3, 4, acc);
      p.put(cx + 7, hy - 6, gold[3]); p.put(cx + 7, hy - 4, [255, 255, 255, 255]);
    } else if (hat === 'wizard_hat') {
      p.fillEllipse(cx, hy + 2, 14.8, 2.9, cloak, 0.1);
      for (let dy = 0; dy < 14; dy++) {
        const rad = Math.max(1.2, 8.2 * (1 - dy / 14.5));
        const shiftX = Math.floor(Math.pow(dy / 14, 2) * (view === 'side' ? -6 : 6));
        for (let dx = -Math.floor(rad); dx <= Math.floor(rad); dx++) {
          const nx = dx / Math.max(1, rad);
          let col = nx < -0.25 ? cloak[3] : nx < 0.35 ? cloak[2] : cloak[1];
          if (dy === 1 || dy === 2) col = nx < 0 ? acc[4] : acc[2];
          p.put(cx + shiftX + dx, hy - dy, col);
        }
      }
      // หัวเข็มขัดทองและลายดาวบนหมวกเวท
      if (view !== 'back') {
        const bx = view === 'front' ? cx : cx + 4;
        p.fillRect(bx - 1, hy - 2, 3, 3, gold);
        p.put(cx - 2, hy - 7, [255, 250, 180, 255]); p.put(cx + 3, hy - 9, acc[4]);
      }
      p.put(cx + (view === 'side' ? -6 : 6), hy - 13, [255, 250, 180, 255]);
    } else if (hat === 'knight_helm') {
      p.fillEllipse(cx, cy - 5, 10.4, 6.2, steel, 0.16);
      // ขอบกระบังหน้า + หมุดทอง
      for (let x = cx - 9; x <= cx + 9; x++) {
        p.put(x, cy - 3, steel[0]);
        p.put(x, cy - 4, x < cx ? steel[4] : steel[2]);
        if (Math.abs(x - cx) === 6) p.put(x, cy - 5, gold[4]);
      }
      // การ์ดแก้มเหล็กข้างหมวก
      if (view === 'front') {
        p.fillRect(cx - 10, cy - 3, 2, 7, steel); p.fillRect(cx + 9, cy - 3, 2, 7, steel);
      }
      // พู่ขนอัศวินโค้งฟู
      for (let k = 0; k < 11; k++) {
        const px = cx + (view === 'side' ? -Math.floor(k * 0.55) : 0);
        p.fillEllipse(px, hy - 6 + Math.floor(k * 0.45), 2.3, 2.0, acc, 0.15);
      }
    } else if (hat === 'bard_hat') {
      p.fillEllipse(cx - 1, hy, 11.0, 4.2, cloak, 0.12);
      for (let x = cx - 9; x <= cx + 7; x++) p.put(x, hy + 2, gold[3]);
      p.fillRect(cx + 4, hy, 3, 3, gold); // เข็มกลัดทองติดขนนก
      const fDir = view === 'side' ? -1 : 1;
      for (let k = 0; k < 11; k++) {
        p.put(cx + fDir * (5 + Math.floor(k / 2)), hy - 1 - k, k > 6 ? acc[4] : acc[3]);
        p.put(cx + fDir * (6 + Math.floor(k / 2)), hy - 1 - k, acc[2]);
        if (k > 2 && k < 9) p.put(cx + fDir * (7 + Math.floor(k / 2)), hy - k, acc[3]);
      }
    } else if (hat === 'hood') {
      p.fillEllipse(cx, cy - 7, 10.8, 5.2, cloak, 0.12);
      p.fillEllipse(cx + (view === 'side' ? -4 : 0), hy - 4, 6.0, 3.2, cloak, 0.1);
      for (let x = cx - 8; x <= cx + 8; x++) p.put(x, cy - 4, x < cx ? acc[4] : acc[2]);
      // ใบไม้เล็กปักข้างฮู้ดเรนเจอร์
      p.put(cx + 7, cy - 6, acc[4]); p.put(cx + 8, cy - 7, acc[3]);
    } else if (hat === 'necro_hood') {
      p.fillEllipse(cx, cy - 4, 11.0, 7.2, cloak, 0.05);
      if (view === 'front') {
        for (let x = cx - 8; x <= cx + 8; x++) p.put(x, cy - 8, x % 2 === 0 ? acc[4] : acc[2]);
        p.fillEllipse(cx, cy + 1, 7.4, 6.0, makeRamp('#100e18'));
        [cx - 4, cx + 4].forEach((ex) => {
          if (expr === 'blink') { p.put(ex, cy + 1, acc[2]); }
          else {
            p.put(ex, cy + 1, [255, 255, 255, 255]); p.put(ex + 1, cy + 1, acc[4]);
            p.put(ex, cy + 2, expr === 'focus' ? [255, 255, 255, 255] : acc[2]);
          }
        });
      }
      p.fillEllipse(cx + (view === 'side' ? -4 : 0), hy - 3, 5.6, 3.0, cloak);
    } else if (base.id === 'templar') {
      // มงกุฎรบสีทองมีหนามมงกุฎและอัญมณีกลางหน้าผาก
      for (let x = cx - 8; x <= cx + 8; x++) { p.put(x, cy - 6, x < cx ? gold[4] : gold[2]); p.put(x, cy - 5, gold[1]); }
      [-6, -3, 0, 3, 6].forEach((ox) => {
        const hSp = ox === 0 ? 4 : Math.abs(ox) === 3 ? 2 : 3;
        for (let dy = 1; dy <= hSp; dy++) p.put(cx + ox, cy - 6 - dy, dy === hSp ? gold[4] : gold[3]);
      });
      if (view !== 'back') {
        const gx = view === 'front' ? cx : cx + 6;
        p.put(gx, cy - 7, [255, 255, 255, 255]); p.put(gx, cy - 6, acc[4]);
      }
    } else {
      // พรีสต์: รัดเกล้าทองมีปีกนางฟ้าเล็กๆ ข้างหู
      for (let x = cx - 8; x <= cx + 8; x++) { p.put(x, cy - 6, x < cx ? gold[4] : gold[2]); p.put(x, cy - 5, gold[1]); }
      if (view !== 'back') {
        const gx = view === 'front' ? cx : cx + 6;
        p.put(gx, cy - 6, [255, 255, 255, 255]); p.put(gx, cy - 5, acc[4]);
      }
      if (view === 'front') {
        [-1, 1].forEach((s) => {
          p.put(cx + s * 9, cy - 6, [255, 255, 255, 255]); p.put(cx + s * 10, cy - 7, gold[4]); p.put(cx + s * 10, cy - 5, acc[4]);
        });
      }
    }

    // คลาส 2 เพิ่มประกายออร่าเล็กที่ขอบหมวก/มงกุฎ
    if (isTier2 && view !== 'back') {
      p.put(cx - 7, hy - 1, acc[4]); p.put(cx + 7, hy - 1, acc[4]);
    }

    p.addOutline();
    const tex = p.toTexture();
    texCache.set(key, tex);
    return tex;
  }

  /** วาดชุดเกราะ / โค้ท / ชุดคลุมลำตัวเฉพาะตัวทั้ง 9 อาชีพ (30x26 px) */
  function buildTorsoTexture(base, style, view, isTier2 = false) {
    const key = `torso_v36_${base.id}_${style.cloak}_${style.accent}_${view}_${isTier2}`;
    if (texCache.has(key)) return texCache.get(key);

    const p = createPixelPainter(30, 26);
    const cx = 15;
    const id = base.id;
    const cloak = makeRamp(style.cloak);
    const acc   = makeRamp(style.accent);
    const steel = makeRamp(id === 'templar' ? '#526075' : '#9eb0c4');
    const gold  = makeRamp('#e8ae2a');
    const leather = makeRamp('#5e371b');
    const belt  = makeRamp('#2f1b10');
    const white = [255, 255, 255, 255];

    // 1. รูปทรงลำตัวพื้นฐานแยกตามสายอาชีพ
    for (let y = 4; y <= 22; y++) {
      const t = (y - 4) / 18;
      const hw = view === 'side' ? Math.floor(4.6 + t * 2.5) : Math.floor(6.2 + t * 3.4);
      for (let x = cx - hw; x <= cx + hw; x++) {
        // โค้ทผ่าหน้าสำหรับ Time Traveler / Plague / Bard
        if (view === 'front' && (id === 'time_traveler' || id === 'plague' || id === 'bard') && y >= 18 && Math.abs(x - cx) <= 1) continue;
        // ชายชุดคลุมขาดวิ่นสำหรับ Necromancer
        if (id === 'necromancer' && y >= 21 && ((x + y) % 3 === 0)) continue;

        const nx = (x - cx) / Math.max(1, hw);
        const bodyRamp = (id === 'knight' || id === 'templar') && y <= 14 ? steel : cloak;
        let col = nx < -0.35 ? bodyRamp[3] : nx < 0.35 ? bodyRamp[2] : nx < 0.72 ? bodyRamp[1] : bodyRamp[0];

        if (view === 'back' && (x - cx === -3 || x - cx === 0 || x - cx === 3) && y > 8) col = bodyRamp[0];
        if (y >= 20) col = nx < 0 ? acc[3] : nx < 0.45 ? acc[2] : acc[1];
        p.put(x, y, col);
      }
    }

    // 2. ดีเทลชุดเกราะ / เสื้อผ้าเฉพาะอาชีพทั้ง 9 สาย
    if (id === 'knight') {
      // เกราะอกเหล็กเงา + เกราะไหล่เหล็กตอกหมุด + ผ้าพันคอและแทบาร์ดสีฟ้า
      p.fillEllipse(cx - 6, 6, 3.8, 2.8, steel, 0.18);
      p.fillEllipse(cx + 6, 6, 3.8, 2.8, steel, 0.10);
      p.put(cx - 7, 6, gold[4]); p.put(cx + 7, 6, gold[3]);
      if (view === 'front') {
        p.fillRect(cx - 2, 6, 5, 16, acc);
        p.put(cx, 8, white); p.put(cx, 9, gold[4]); p.put(cx - 1, 9, gold[3]); p.put(cx + 1, 9, gold[3]); p.put(cx, 10, gold[3]);
        // รอยต่อแผ่นเกราะหน้าอก + สนับสะโพก
        for (let dx = -5; dx <= 5; dx++) p.put(cx + dx, 12, steel[0]);
        p.fillRect(cx - 7, 16, 4, 5, steel); p.fillRect(cx + 4, 16, 4, 5, steel);
      }
    } else if (id === 'templar') {
      // เกราะเข้ม + เกราะไหล่ปีกทอง + ผ้าพันคอแดงพริ้ว + ตรากางเขนเพลิง
      p.fillEllipse(cx - 7, 6, 4.2, 3.0, steel, 0.16);
      p.fillEllipse(cx + 7, 6, 4.2, 3.0, steel, 0.08);
      for (let dx = -9; dx <= -4; dx++) p.put(cx + dx, 8, gold[4]);
      for (let dx = 4; dx <= 9; dx++) p.put(cx + dx, 8, gold[3]);
      // ผ้าพันคอแดงรอบคอ
      for (let dx = -5; dx <= 5; dx++) { p.put(cx + dx, 4, acc[3]); p.put(cx + dx, 5, acc[2]); }
      if (view === 'front') {
        for (let dy = 7; dy <= 14; dy++) p.put(cx, dy, dy < 10 ? gold[4] : acc[4]);
        for (let dx = -3; dx <= 3; dx++) p.put(cx + dx, 10, gold[4]);
        // กระโปรงเกราะขลิบทอง
        p.fillRect(cx - 7, 16, 5, 6, steel); p.fillRect(cx + 3, 16, 5, 6, steel);
        for (let dx = -7; dx <= 7; dx++) p.put(cx + dx, 21, gold[3]);
      }
    } else if (id === 'time_traveler') {
      // โค้ทวิกตอเรียนกระดุมสองแถว + ผ้าผูกคอสีขาว + โซ่นาฬิกาพกทอง
      for (let dx = -4; dx <= 4; dx++) { p.put(cx + dx, 4, gold[3]); p.put(cx + dx, 5, cloak[3]); }
      if (view === 'front') {
        p.fillRect(cx - 1, 5, 3, 5, makeRamp('#f5ecd8'));
        p.put(cx, 7, gold[4]);
        // กระดุมทอง 2 แถว
        [8, 11, 14].forEach((by) => { p.put(cx - 3, by, gold[4]); p.put(cx + 3, by, gold[3]); });
        // โซ่นาฬิกาพกโค้งที่เอว
        p.put(cx + 1, 15, gold[4]); p.put(cx + 2, 16, gold[3]); p.put(cx + 4, 16, gold[4]); p.put(cx + 5, 15, gold[3]);
      }
    } else if (id === 'plague') {
      // โค้ทหนังหมอผี + สายคาดเฉียงเสียบขวดน้ำยาพิษเรืองแสง 3 ขวด
      p.fillEllipse(cx, 6, 8.2, 2.6, cloak, 0.06);
      if (view === 'front') {
        for (let k = 0; k < 8; k++) p.put(cx - 4 + k, 6 + k, leather[3]);
        // ขวดน้ำยาพิษ 3 ขวดบนสายคาด
        [[-3, 7], [0, 10], [3, 13]].forEach(([ox, oy]) => {
          p.put(cx + ox, oy - 1, gold[3]);
          p.put(cx + ox, oy, acc[4]);
          p.put(cx + ox, oy + 1, white);
        });
      }
    } else if (id === 'priest') {
      // ชุดนักบวชขาว + สโตลสีมรกตขลิบทองสองข้าง + ตรากางเขนกลางอก
      for (let dx = -5; dx <= 5; dx++) { p.put(cx + dx, 4, gold[4]); p.put(cx + dx, 5, acc[3]); }
      if (view === 'front') {
        for (let y = 6; y <= 21; y++) {
          p.put(cx - 3, y, acc[3]); p.put(cx - 2, y, gold[4]);
          p.put(cx + 2, y, gold[3]); p.put(cx + 3, y, acc[2]);
        }
        p.put(cx, 8, gold[4]); p.put(cx, 9, gold[4]); p.put(cx, 10, gold[3]);
        p.put(cx - 1, 9, gold[4]); p.put(cx + 1, 9, gold[3]);
      }
    } else if (id === 'bard') {
      // แจ็กเก็ตนักดนตรีระบายลูกไม้หน้าอก + ปกตั้ง + กระดุมทอง
      for (let dx = -5; dx <= 5; dx++) { p.put(cx + dx, 4, acc[4]); p.put(cx + dx, 5, gold[3]); }
      if (view === 'front') {
        p.fillRect(cx - 2, 6, 5, 7, makeRamp('#fdf4ff'));
        p.put(cx, 7, acc[4]); p.put(cx, 10, acc[3]);
        p.put(cx - 4, 8, gold[4]); p.put(cx - 4, 11, gold[3]);
        p.put(cx + 4, 8, gold[3]); p.put(cx + 4, 11, gold[2]);
      }
    } else if (id === 'wizard') {
      // ชุดจอมเวทปักอักขระรูนเพชรเรืองแสง + คัมภีร์ห้อยเอว
      p.fillEllipse(cx, 6, 8.8, 2.8, cloak, 0.12);
      for (let dx = -6; dx <= 6; dx++) p.put(cx + dx, 7, dx < 0 ? acc[4] : acc[2]);
      if (view === 'front') {
        p.put(cx, 9, white); p.put(cx - 1, 10, acc[4]); p.put(cx + 1, 10, acc[4]); p.put(cx, 11, acc[3]);
        // คัมภีร์เวทห้อยเอวซ้าย
        p.fillRect(cx - 6, 15, 3, 4, leather); p.put(cx - 5, 16, gold[4]);
      }
    } else if (id === 'ranger') {
      // เกราะหนังตอกหมุด + เกราะไหล่หนังข้างเดียว + กระเป๋าคาดเอว
      p.fillEllipse(cx - 6, 6, 3.8, 2.8, leather, 0.14);
      if (view === 'front') {
        p.fillRect(cx - 4, 6, 9, 9, leather);
        // สายสะพายเฉียงและกระเป๋าหนังที่เอว
        for (let k = 0; k < 8; k++) p.put(cx - 4 + k, 6 + k, gold[3]);
        p.fillRect(cx - 6, 15, 3, 3, leather); p.fillRect(cx + 4, 15, 3, 3, leather);
        p.put(cx - 5, 16, gold[4]); p.put(cx + 5, 16, gold[4]);
      }
    } else if (id === 'necromancer') {
      // โครงกระดูกซี่โครงสีซีดกลางอก + โซ่ตรวนเอว + ผ้าคลุมไหล่รูน
      const bone = makeRamp('#d6d3d1');
      for (let dx = -5; dx <= 5; dx++) p.put(cx + dx, 5, dx % 2 === 0 ? acc[4] : cloak[3]);
      if (view === 'front') {
        for (let y = 7; y <= 13; y += 2) {
          p.put(cx - 3, y, bone[3]); p.put(cx - 2, y, bone[2]); p.put(cx, y, bone[4]); p.put(cx + 2, y, bone[2]); p.put(cx + 3, y, bone[1]);
        }
        p.put(cx, 15, acc[4]); p.put(cx, 16, white);
      }
    }

    // เข็มขัดเอว + หัวเข็มขัด (ทุกอาชีพ)
    const bw = view === 'side' ? 5 : 6;
    for (let dx = -bw; dx <= bw; dx++) { p.put(cx + dx, 14, belt[0]); p.put(cx + dx, 15, belt[1]); }
    if (view === 'front') {
      p.put(cx - 1, 14, gold[3]); p.put(cx, 14, gold[4]); p.put(cx + 1, 14, gold[2]);
      p.put(cx, 15, isTier2 ? acc[4] : gold[3]);
    } else if (view === 'side') {
      p.put(cx + 4, 14, gold[4]); p.put(cx + 4, 15, gold[2]);
    }

    // คลาส 2 เพิ่มเส้นขอบทอง/รูนเรืองแสงพิเศษ
    if (isTier2) {
      for (let dx = -6; dx <= 6; dx += 2) p.put(cx + dx, 20, gold[4]);
    }

    p.addOutline();
    const tex = p.toTexture();
    texCache.set(key, tex);
    return tex;
  }

  /** ผ้าคลุมหลัง 3 ทรงเฉพาะอาชีพ (ขาดวิ่น / ราชวงศ์ขลิบทอง / อสมมาตร) */
  function buildCapeTexture(base, style, view, isTier2 = false) {
    const key = `cape_v36_${base.id}_${style.cloak}_${style.accent}_${view}_${isTier2}`;
    if (texCache.has(key)) return texCache.get(key);

    const p = createPixelPainter(30, 26);
    const id = base.id;
    const isTattered = (id === 'necromancer' || id === 'plague' || id === 'ranger');
    const isRegal = (id === 'knight' || id === 'templar' || id === 'priest');
    const cloak = makeRamp(isRegal ? style.accent : style.cloak);
    const trim = makeRamp(isTier2 ? '#f5b82e' : style.accent);

    if (view === 'side') {
      for (let y = 2; y <= 22; y++) {
        const t = (y - 2) / 20;
        const xRight = 19 - Math.floor(t * 2);
        const xLeft = Math.floor(14 - t * 10);
        for (let x = xLeft; x <= xRight; x++) {
          if (isTattered && y >= 20 && ((x * 3 + y) % 3 === 0)) continue;
          let col = x < xLeft + 3 ? cloak[3] : x > xRight - 3 ? cloak[0] : cloak[1];
          if (y >= 20 && !isTattered) col = trim[3];
          p.put(x, y, col);
        }
      }
    } else {
      const cx = 15;
      for (let y = 2; y <= 22; y++) {
        const t = (y - 2) / 20;
        const hwL = Math.floor(6 + t * (id === 'bard' ? 6.5 : 5.4));
        const hwR = Math.floor(6 + t * (id === 'bard' ? 3.2 : 5.4));
        for (let x = cx - hwL; x <= cx + hwR; x++) {
          if (isTattered && y >= 20 && ((x + y) % 3 === 0)) continue;
          const fold = (Math.abs(x - cx) === 3 || Math.abs(x - cx) === 7);
          let col = fold ? cloak[0] : (x < cx - 2 ? cloak[2] : cloak[1]);
          if (y >= 20 && !isTattered) col = x < cx ? trim[4] : trim[2];
          else if (y === 19 && isTattered) col = trim[3];
          p.put(x, y, col);
        }
      }
    }

    p.addOutline();
    const tex = p.toTexture();
    texCache.set(key, tex);
    return tex;
  }

  /** แขนแยก 3 สไตล์: เกราะเหล็ก (Knight/Templar) / แขนผ้าคลุมกว้าง (Mage/Priest/Necro) / แขนเสื้อหนัง (อื่น) */
  function buildArmTexture(base, pal, style, isDarkBack = false) {
    const key = `arm_v36_${base.id}_${style.cloak}_${style.accent}_${pal.skin}_${isDarkBack}`;
    if (texCache.has(key)) return texCache.get(key);

    const p = createPixelPainter(14, 20);
    const id = base.id;
    const isArmored = (id === 'knight' || id === 'templar');
    const isRobe = (id === 'priest' || id === 'wizard' || id === 'necromancer');
    const cloak = makeRamp(style.cloak);
    const steel = makeRamp(id === 'templar' ? '#526075' : '#9eb0c4');
    const acc   = makeRamp(style.accent);
    const gold  = makeRamp('#e8ae2a');
    const skin  = makeRamp(pal.skin || '#ffe0c2', true);

    const baseRamp = isArmored ? steel : cloak;
    const armRamp = isDarkBack ? [baseRamp[0], baseRamp[0], baseRamp[1], baseRamp[2], baseRamp[2]] : baseRamp;

    p.fillEllipse(7, 4, 3.0, 3.0, armRamp, 0.1);
    if (isRobe) {
      // แขนเสื้อผ้าคลุมกว้างปลายบานขลิบรูน/ทอง
      p.fillRect(4, 5, 6, 8, armRamp);
      for (let x = 3; x <= 10; x++) p.put(x, 12, isDarkBack ? acc[1] : acc[4]);
      for (let x = 4; x <= 9; x++) p.put(x, 13, gold[3]);
    } else if (isArmored) {
      // ปลอกแขนเกราะเหล็ก + ขอบทอง + ถุงมือเกราะ
      p.fillRect(5, 5, 5, 8, armRamp);
      for (let x = 4; x <= 9; x++) p.put(x, 9, gold[4]);
      p.fillRect(4, 10, 6, 4, armRamp);
      p.fillEllipse(7, 15, 2.2, 2.2, steel, 0.14);
    } else {
      // แขนเสื้อมีพับข้อมือหนัง + มือ
      p.fillRect(5, 5, 5, 7, armRamp);
      for (let x = 5; x < 10; x++) p.put(x, 11, isDarkBack ? acc[1] : acc[3]);
      for (let x = 5; x < 10; x++) p.put(x, 12, gold[3]);
      p.fillEllipse(7, 14.5, 2.1, 2.1, isDarkBack ? [skin[0], skin[0], skin[1], skin[2], skin[2]] : skin, 0.15);
    }

    if (isRobe) {
      p.fillEllipse(7, 15, 2.0, 2.0, isDarkBack ? [skin[0], skin[0], skin[1], skin[2], skin[2]] : skin, 0.15);
    }

    p.addOutline();
    const tex = p.toTexture();
    texCache.set(key, tex);
    return tex;
  }

  /** ขาแยกสไตล์: สนับแข้งเกราะเหล็ก vs รองเท้าบู๊ตหนังพับขอบ */
  function buildLegTexture(base, pal, style, isDarkBack = false) {
    const key = `leg_v36_${base.id}_${pal.boots}_${style.accent}_${isDarkBack}`;
    if (texCache.has(key)) return texCache.get(key);

    const p = createPixelPainter(14, 18);
    const id = base.id;
    const isArmored = (id === 'knight' || id === 'templar');
    const pants = makeRamp('#2b242c');
    const boots = makeRamp(isArmored ? (id === 'templar' ? '#526075' : '#9eb0c4') : (pal.boots || '#3a2216'));
    const gold  = makeRamp('#e8ae2a');
    const bRamp = isDarkBack ? [boots[0], boots[0], boots[1], boots[2], boots[2]] : boots;

    p.fillRect(5, 2, 4, 6, pants);
    p.fillRect(4, 7, 6, 8, bRamp);
    // สนับเข่าทองสำหรับเกราะ / ขอบพับรองเท้าสำหรับสายอื่น
    if (isArmored) {
      p.fillRect(4, 7, 6, 2, gold);
      p.put(6, 13, bRamp[4]); p.put(7, 13, bRamp[3]);
    } else {
      p.put(5, 8, gold[3]); p.put(6, 8, gold[4]);
      p.put(6, 13, bRamp[3]); p.put(7, 13, bRamp[3]);
    }

    p.addOutline();
    const tex = p.toTexture();
    texCache.set(key, tex);
    return tex;
  }

  /** ซองลูกธนูพาดหลังสำหรับเรนเจอร์ */
  function buildQuiverTexture(style) {
    const key = `quiver_v36_${style.accent}`;
    if (texCache.has(key)) return texCache.get(key);
    const p = createPixelPainter(16, 22);
    const wood = makeRamp('#6b3b1a'), acc = makeRamp(style.accent);
    for (let k = 0; k < 12; k++) {
      p.put(5 + Math.floor(k * 0.3), 16 - k, wood[2]);
      p.put(6 + Math.floor(k * 0.3), 16 - k, wood[3]);
      p.put(7 + Math.floor(k * 0.3), 16 - k, wood[1]);
    }
    [[8, 4], [10, 3], [11, 5]].forEach(([fx, fy]) => { p.put(fx, fy, [255, 245, 215, 255]); p.put(fx + 1, fy, acc[4]); });
    p.addOutline();
    const tex = p.toTexture();
    texCache.set(key, tex);
    return tex;
  }

  /** อาวุธละเอียดสูง (34x52 px) พร้อมอัปเกรดดีไซน์เมื่อเลื่อนเป็นคลาส 2 */
  function buildWeaponTexture(propType, style, isTier2) {
    const key = `wpn_v36_${propType}_${style.accent}_${isTier2}`;
    if (texCache.has(key)) return texCache.get(key);

    const p = createPixelPainter(34, 52);
    const cx = 17;
    const acc   = makeRamp(style.accent);
    const gold  = makeRamp('#e8ae2a');
    const steel = makeRamp('#a8b8cc');
    const wood  = makeRamp('#824b22');
    const white = [255, 255, 255, 255];

    if (propType === 'greatsword') {
      for (let y = 5; y <= 34; y++) {
        p.put(cx - 2, y, y < 18 ? white : steel[4]);
        p.put(cx - 1, y, isTier2 ? acc[4] : steel[3]);
        p.put(cx,     y, isTier2 ? white : acc[3]);
        p.put(cx + 1, y, steel[2]);
        p.put(cx + 2, y, steel[0]);
      }
      p.put(cx - 1, 4, steel[4]); p.put(cx, 3, white); p.put(cx + 1, 4, steel[3]);
      // โกร่งดาบปีกทอง
      for (let dx = -6; dx <= 6; dx++) {
        const wing = Math.abs(dx) >= 4 ? -1 : 0;
        p.put(cx + dx, 34 + wing, gold[4]); p.put(cx + dx, 35 + wing, gold[2]); p.put(cx + dx, 36 + wing, gold[1]);
      }
      p.put(cx, 35, isTier2 ? white : acc[4]);
      for (let y = 37; y <= 44; y++) { p.put(cx - 1, y, wood[2]); p.put(cx, y, wood[3]); p.put(cx + 1, y, wood[1]); }
      p.fillEllipse(cx, 46, 2.3, 2.1, gold, 0.18);
    } else if (propType === 'shield') {
      for (let y = 10; y <= 34; y++) {
        p.put(cx - 1, y, y < 20 ? white : steel[4]);
        p.put(cx,     y, isTier2 ? acc[4] : steel[3]);
        p.put(cx + 1, y, steel[1]);
      }
      p.put(cx, 9, white);
      for (let dx = -5; dx <= 5; dx++) { p.put(cx + dx, 34, gold[4]); p.put(cx + dx, 35, gold[2]); }
      p.put(cx, 34, acc[4]);
      for (let y = 36; y <= 43; y++) { p.put(cx, y, wood[2]); p.put(cx + 1, y, wood[1]); }
      p.fillEllipse(cx, 44, 1.9, 1.9, gold, 0.14);
    } else if (propType === 'clock') {
      for (let y = 18; y <= 47; y++) { p.put(cx - 1, y, y % 3 === 0 ? gold[4] : gold[2]); p.put(cx, y, gold[1]); }
      // ฟันเฟือง 8 ทิศรอบหน้าปัดนาฬิกา
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        p.put(cx + Math.cos(a) * 7.4, 12 + Math.sin(a) * 7.4, gold[4]);
      }
      p.fillEllipse(cx, 12, 6.2, 6.2, gold, 0.16);
      p.fillEllipse(cx, 12, 4.2, 4.2, acc, 0.22);
      for (let k = 0; k < 4; k++) p.put(cx, 12 - k, white);
      for (let k = 0; k < 3; k++) p.put(cx + k, 12, [40, 22, 10, 255]);
      if (isTier2) { p.put(cx - 8, 12, acc[4]); p.put(cx + 8, 12, acc[4]); p.put(cx, 3, white); }
    } else if (propType === 'lantern_poison') {
      for (let y = 13; y <= 47; y++) { p.put(cx - 1, y, wood[3]); p.put(cx, y, wood[1]); }
      for (let dx = 0; dx <= 7; dx++) { p.put(cx + dx, 13, gold[3]); p.put(cx + dx, 12, gold[4]); }
      p.put(cx + 7, 14, gold[2]); p.put(cx + 7, 15, gold[1]);
      // โคมพิษกรงเหล็ก
      p.fillRect(cx + 4, 16, 7, 9, acc);
      p.put(cx + 7, 19, white); p.put(cx + 6, 20, acc[4]);
      for (let dx = 4; dx <= 10; dx++) { p.put(cx + dx, 16, gold[3]); p.put(cx + dx, 24, gold[1]); }
      p.put(cx + 7, 16, gold[4]); p.put(cx + 7, 25, isTier2 ? acc[4] : gold[2]);
    } else if (propType === 'cross') {
      for (let y = 6; y <= 47; y++) { p.put(cx - 1, y, gold[4]); p.put(cx, y, gold[2]); p.put(cx + 1, y, gold[1]); }
      for (let dx = -7; dx <= 7; dx++) { p.put(cx + dx, 13, gold[4]); p.put(cx + dx, 14, gold[3]); p.put(cx + dx, 15, gold[1]); }
      // ปีกนางฟ้าเล็กๆ ใต้คานกางเขน
      [-1, 1].forEach((s) => {
        p.put(cx + s * 3, 17, white); p.put(cx + s * 4, 18, white); p.put(cx + s * 5, 19, acc[4]);
      });
      p.fillEllipse(cx, 14, 2.3, 2.3, acc, 0.28); p.put(cx, 13, white);
      if (isTier2) { p.put(cx, 5, white); p.put(cx - 8, 14, acc[4]); p.put(cx + 8, 14, acc[4]); }
    } else if (propType === 'staff_ice') {
      for (let y = 17; y <= 47; y++) { p.put(cx - 1, y, wood[3]); p.put(cx, y, wood[2]); p.put(cx + 1, y, wood[0]); }
      p.put(cx - 5, 13, gold[4]); p.put(cx - 4, 15, gold[3]); p.put(cx - 2, 17, gold[2]);
      p.put(cx + 5, 13, gold[4]); p.put(cx + 4, 15, gold[3]); p.put(cx + 2, 17, gold[2]);
      p.fillEllipse(cx, 10, 4.0, 6.0, acc, 0.25);
      p.put(cx - 1, 8, white); p.put(cx, 9, white); p.put(cx + 1, 11, acc[4]);
      if (isTier2) {
        p.put(cx - 6, 10, acc[4]); p.put(cx + 6, 10, acc[4]); p.put(cx, 3, white);
      }
    } else if (propType === 'bow') {
      for (let y = 12; y <= 41; y++) { p.put(cx, y, wood[3]); p.put(cx + 1, y, wood[1]); }
      p.put(cx, 8, white);
      p.put(cx - 1, 9, acc[4]); p.put(cx, 9, white); p.put(cx + 1, 9, acc[4]);
      p.put(cx - 2, 10, acc[3]); p.put(cx - 1, 10, acc[4]); p.put(cx, 10, white); p.put(cx + 1, 10, acc[4]); p.put(cx + 2, 10, acc[3]);
      p.put(cx - 2, 38, [255, 245, 210, 255]); p.put(cx - 1, 39, [255, 245, 210, 255]);
      p.put(cx + 2, 38, [255, 245, 210, 255]); p.put(cx + 1, 39, [255, 245, 210, 255]);
    } else if (propType === 'lute') {
      p.fillEllipse(cx, 33, 3.3, 2.8, acc, 0.28); p.put(cx, 32, white);
    } else if (propType === 'soul_orb') {
      const bone = makeRamp('#cbc5be');
      for (let y = 11; y <= 47; y++) { p.put(cx - 1, y, y < 17 ? bone[3] : [68, 63, 84, 255]); p.put(cx, y, [38, 34, 48, 255]); }
      // หัวกะโหลกเล็กตรงคอเคียว
      p.fillRect(cx - 1, 11, 4, 4, bone); p.put(cx, 12, acc[4]); p.put(cx + 2, 12, acc[4]);
      for (let k = 0; k < 13; k++) {
        const bx = cx + k, by = 10 + Math.floor(k * k * 0.065);
        p.put(bx, by, white); p.put(bx, by + 1, isTier2 ? white : acc[4]); p.put(bx, by + 2, acc[2]);
        if (k < 10) p.put(bx, by + 3, steel[1]);
      }
      p.fillEllipse(cx + 6, 20, 3.3, 3.3, acc, 0.28); p.put(cx + 5, 19, white);
    }

    p.addOutline();
    const tex = p.toTexture();
    texCache.set(key, tex);
    return tex;
  }

  function buildOffhandTexture(propType, style, drawn = false, isTier2 = false) {
    const key = `off_v36_${propType}_${style.accent}_${drawn ? 'drawn' : 'rest'}_${isTier2}`;
    if (texCache.has(key)) return texCache.get(key);

    const p = createPixelPainter(30, 38);
    const cx = 15, cy = 19;
    const acc = makeRamp(style.accent), steel = makeRamp('#a4b4c8'), gold = makeRamp('#e8ae2a'), wood = makeRamp('#854c22');

    if (propType === 'shield') {
      p.fillRect(cx - 6, cy - 9, 13, 15, steel);
      for (let dx = -5; dx <= 5; dx++) p.put(cx + dx, cy + 6, steel[1]);
      for (let dx = -3; dx <= 3; dx++) p.put(cx + dx, cy + 7, steel[1]);
      for (let dx = -1; dx <= 1; dx++) p.put(cx + dx, cy + 8, steel[0]);
      // ขอบทอง + หมุดมุม
      for (let dx = -6; dx <= 6; dx++) p.put(cx + dx, cy - 9, gold[4]);
      p.put(cx - 5, cy - 7, gold[4]); p.put(cx + 5, cy - 7, gold[3]);
      for (let dy = -6; dy <= 5; dy++) p.put(cx, cy + dy, isTier2 ? [255, 255, 255, 255] : acc[4]);
      for (let dx = -4; dx <= 4; dx++) p.put(cx + dx, cy - 1, acc[4]);
    } else if (propType === 'bow') {
      const bend = drawn ? 8.0 : 6.4;
      for (let dy = -14; dy <= 14; dy++) {
        const curve = Math.round((1 - Math.pow(dy / 14.5, 2)) * bend);
        p.put(cx + curve, cy + dy, Math.abs(dy) > 10 ? gold[3] : (dy < 0 ? wood[3] : wood[2]));
        p.put(cx + curve + 1, cy + dy, wood[1]);
      }
      for (let dy = -13; dy <= 13; dy++) {
        const pull = drawn ? Math.round((1 - Math.abs(dy) / 13.5) * 6.8) : 0;
        p.put(cx - pull, cy + dy, drawn ? [255, 245, 195, 255] : [238, 224, 190, 225]);
      }
      p.put(cx + Math.round(bend), cy, isTier2 ? acc[4] : gold[4]);
      if (drawn) p.put(cx - 6, cy, acc[4]);
    } else if (propType === 'lute') {
      p.fillEllipse(cx - 2, cy + 4, 6.4, 7.0, wood, 0.14);
      p.fillEllipse(cx - 2, cy + 4, 2.2, 2.2, makeRamp('#3b1e0d'));
      // สายพิณทอง
      for (let k = -2; k < 12; k++) {
        p.put(cx + 2 + k, cy - 1 - k, wood[3]);
        p.put(cx + 3 + k, cy - 1 - k, k % 2 === 0 ? gold[4] : wood[1]);
      }
      p.put(cx + 13, cy - 12, acc[4]);
      if (isTier2) p.put(cx - 2, cy + 4, acc[4]);
    } else {
      return null;
    }

    p.addOutline();
    const tex = p.toTexture();
    texCache.set(key, tex);
    return tex;
  }

  // -----------------------------------------------------------------------
  // 3. ชิ้นส่วน Mesh & เอฟเฟกต์อิสระในฉาก
  // -----------------------------------------------------------------------
  function createPixelPartMesh(tex, width, height, offsetX, offsetY, emissiveHex = null, emissiveInt = 0) {
    const geo = new THREE.PlaneGeometry(width, height);
    geo.translate(offsetX, offsetY, 0);
    const mat = new THREE.MeshStandardMaterial({
      map: tex, alphaTest: 0.45, transparent: false, side: THREE.DoubleSide,
      roughness: 0.72, metalness: 0.10,
      emissive: new THREE.Color(emissiveHex || '#2c2014'),
      emissiveIntensity: emissiveHex ? emissiveInt : 0.08,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.45 });
    return mesh;
  }

  function swapPartTexture(mesh, tex) {
    if (!mesh || !tex || mesh.material.map === tex) return;
    mesh.material.map = tex;
    mesh.material.needsUpdate = true;
    if (mesh.customDepthMaterial) { mesh.customDepthMaterial.map = tex; mesh.customDepthMaterial.needsUpdate = true; }
  }

  function getContactShadowTex() {
    return makeAuxTex('puppet_shadow_v36', 64, 64, (g) => {
      g.clearRect(0, 0, 64, 64);
      const gr = g.createRadialGradient(32, 32, 4, 32, 32, 28);
      gr.addColorStop(0, 'rgba(8, 4, 2, 0.82)'); gr.addColorStop(0.55, 'rgba(12, 6, 3, 0.44)'); gr.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    }, false);
  }

  function getAuraRingTex(accentHex) {
    return makeAuxTex(`puppet_ring_v36_${accentHex}`, 48, 48, (g) => {
      g.clearRect(0, 0, 48, 48);
      for (let y = 0; y < 48; y++) {
        for (let x = 0; x < 48; x++) {
          const d = Math.hypot(x - 23.5, y - 23.5);
          if (d >= 19.2 && d <= 21.5) {
            g.fillStyle = Math.sin(Math.atan2(y - 23.5, x - 23.5) * 8) > -0.3 ? accentHex : '#ffffff';
            g.fillRect(x, y, 1, 1);
          } else if (d >= 14.5 && d <= 15.8 && (x + y) % 2 === 0) {
            g.fillStyle = accentHex; g.fillRect(x, y, 1, 1);
          }
        }
      }
    }, true);
  }

  function getSlashArcTex(accentHex) {
    return makeAuxTex(`puppet_slash_v36_${accentHex}`, 48, 48, (g) => {
      g.clearRect(0, 0, 48, 48);
      for (let y = 0; y < 48; y++) {
        for (let x = 0; x < 48; x++) {
          const dx = x - 24, dy = y - 24, d = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
          if (d >= 10 && d <= 22 && ang > -Math.PI * 0.52 && ang < Math.PI * 0.52) {
            g.fillStyle = (d >= 16.5 && d <= 21.0 && Math.abs(ang) < 1.05) ? '#ffffff' : accentHex;
            g.fillRect(x, y, 1, 1);
          }
        }
      }
    }, true);
  }

  function getWingHalfTex(accentHex) {
    return makeAuxTex(`puppet_wing_v36_${accentHex}`, 24, 24, (g) => {
      g.clearRect(0, 0, 24, 24);
      ['............AAAA', '.........AAAWWAA', '.......AAWWWWWAA', '.....AAAWWWAA...', '....AAAWWAA.....', '...AAAWAA.......', '....AAAA........', '.....AA.........']
        .forEach((row, r) => {
          for (let c = 0; c < row.length; c++) {
            if (row[c] === '.') continue;
            g.fillStyle = row[c] === 'W' ? '#ffffff' : accentHex;
            g.fillRect(2 + c, 4 + r * 2, 1, 2);
          }
        });
    }, true);
  }

  function getNoteTex(accentHex) {
    return makeAuxTex(`puppet_note_v36_${accentHex}`, 16, 16, (g) => {
      g.clearRect(0, 0, 16, 16);
      g.fillStyle = accentHex;
      g.fillRect(3, 10, 4, 4); g.fillRect(6, 3, 2, 9); g.fillRect(6, 3, 7, 2); g.fillRect(11, 4, 2, 7); g.fillRect(9, 9, 4, 4);
      g.fillStyle = '#ffffff'; g.fillRect(4, 11, 2, 1); g.fillRect(10, 10, 2, 1);
    }, true);
  }

  function cleanupWorldVfx(rig) {
    if (!rig || !rig.worldVfx) return;
    for (let i = 0; i < rig.worldVfx.length; i++) {
      const v = rig.worldVfx[i];
      if (v.mesh && v.mesh.parent) v.mesh.parent.remove(v.mesh);
    }
    rig.worldVfx = [];
  }

  function spawnArrowProjectile(root, rig, hero, angleOffset = 0, isPower = false) {
    if (!root.parent) return;
    const ang = rig.lastAttackAngle + angleOffset;
    const grp = new THREE.Group();
    const shaft = new THREE.Mesh(sharedArrowShaftGeo, new THREE.MeshBasicMaterial({ color: 0xfef3c7 }));
    const head = new THREE.Mesh(sharedArrowHeadGeo, new THREE.MeshBasicMaterial({ color: rig.accentColor }));
    head.position.z = 0.45;
    grp.add(shaft, head);
    if (isPower) grp.scale.setScalar(1.35);

    const dx = Math.sin(ang), dz = Math.cos(ang);
    grp.position.set(hero.x + dx * 0.75, hero.y + 1.05, hero.z + dz * 0.75);
    grp.rotation.y = ang;
    root.parent.add(grp);

    const speed = isPower ? 21.5 : 18.5;
    rig.worldVfx.push({ type: 'projectile', mesh: grp, vx: dx * speed, vz: dz * speed, life: 0.55, maxLife: 0.55 });
  }

  function spawnMagicBolt(root, rig, hero, angleOffset = 0, scale = 1.0, isNote = false) {
    if (!root.parent) return;
    const ang = rig.lastAttackAngle + angleOffset;
    const dx = Math.sin(ang), dz = Math.cos(ang);
    const mesh = isNote
      ? new THREE.Mesh(new THREE.PlaneGeometry(0.68 * scale, 0.68 * scale), new THREE.MeshBasicMaterial({ map: getNoteTex(rig.accentColor), transparent: true, opacity: 0.95, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }))
      : new THREE.Mesh(sharedOrbGeo, new THREE.MeshBasicMaterial({ color: rig.accentColor, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
    if (!isNote) mesh.scale.setScalar(scale);
    mesh.position.set(hero.x + dx * 0.85, hero.y + 1.08, hero.z + dz * 0.85);
    root.parent.add(mesh);

    const speed = isNote ? 12.5 : 14.5;
    rig.worldVfx.push({ type: isNote ? 'note' : 'orb', mesh, vx: dx * speed, vz: dz * speed, life: 0.52, maxLife: 0.52, phase: Math.random() * Math.PI * 2 });
  }

  function spawnShockwaveRing(root, rig, x, y, z, colorHex, startScale, endScale, duration) {
    if (!root.parent) return;
    const mesh = new THREE.Mesh(sharedRingGeo, new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false }));
    mesh.rotation.x = -Math.PI * 0.5; mesh.position.set(x, y + 0.08, z); mesh.scale.setScalar(startScale);
    root.parent.add(mesh);
    rig.worldVfx.push({ type: 'ring', mesh, startScale, endScale, life: duration, maxLife: duration });
  }

  function spawnDashGhost(root, rig, hero) {
    if (!root.parent) return;
    const ghost = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 1.85),
      new THREE.MeshBasicMaterial({ map: rig.headMesh.material.map, color: rig.accentColor, transparent: true, opacity: 0.52, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    ghost.position.set(hero.x, hero.y + 1.05, hero.z);
    ghost.scale.x = rig.flipGroup.scale.x;
    ghost.rotation.x = -0.14;
    root.parent.add(ghost);
    rig.worldVfx.push({ type: 'ghost', mesh: ghost, life: 0.22, maxLife: 0.22 });
  }

  function updateWorldVfx(rig, dt, elapsed) {
    for (let i = rig.worldVfx.length - 1; i >= 0; i--) {
      const v = rig.worldVfx[i];
      v.life -= dt;
      if (v.life <= 0) {
        if (v.mesh.parent) v.mesh.parent.remove(v.mesh);
        if (v.mesh.material) v.mesh.material.dispose();
        rig.worldVfx.splice(i, 1);
        continue;
      }
      const u = 1 - v.life / v.maxLife;
      if (v.type === 'projectile' || v.type === 'orb' || v.type === 'note') {
        v.mesh.position.x += v.vx * dt; v.mesh.position.z += v.vz * dt;
        if (v.type === 'orb') { v.mesh.rotation.y += dt * 10; v.mesh.rotation.x += dt * 7; v.mesh.material.opacity = (1 - u * u) * 0.95; }
        else if (v.type === 'note') { v.mesh.position.y += Math.sin(elapsed * 18 + v.phase) * dt * 1.4; v.mesh.material.opacity = (1 - u) * 0.95; }
      } else if (v.type === 'ring') {
        v.mesh.scale.setScalar(v.startScale + (v.endScale - v.startScale) * easeOutCubic(u));
        v.mesh.material.opacity = (1 - u) * 0.88;
      } else if (v.type === 'ghost') {
        v.mesh.material.opacity = (1 - u) * 0.50;
        v.mesh.scale.y = 1.0 - u * 0.12;
      }
    }
  }

  // -----------------------------------------------------------------------
  // 4. ประกอบโครงข้อต่อ Chibi Puppet ครบทุกชิ้นส่วน
  // -----------------------------------------------------------------------
  function buildPuppetIntoGroup(root, baseId, tier2Id = null) {
    if (root.userData && root.userData.rig) cleanupWorldVfx(root.userData.rig);
    while (root.children.length > 0) root.remove(root.children[0]);

    const base = window.ChibiClassesData.getBaseClass(baseId);
    const t2 = tier2Id ? window.ChibiClassesData.getTier2Class(baseId, tier2Id) : null;
    const isT2 = Boolean(t2);
    const pal = base.palette;
    const style = { hair: t2 ? t2.hair : pal.hair, cloak: t2 ? t2.cloak : pal.cloak, accent: t2 ? t2.accent : pal.accent };

    const texSet = {
      head: {
        front: {
          normal: buildHeadTexture(base, pal, style, 'front', 'normal', isT2),
          blink:  buildHeadTexture(base, pal, style, 'front', 'blink',  isT2),
          focus:  buildHeadTexture(base, pal, style, 'front', 'focus',  isT2),
        },
        side: {
          normal: buildHeadTexture(base, pal, style, 'side', 'normal', isT2),
          blink:  buildHeadTexture(base, pal, style, 'side', 'blink',  isT2),
          focus:  buildHeadTexture(base, pal, style, 'side', 'focus',  isT2),
        },
        back: { normal: buildHeadTexture(base, pal, style, 'back', 'normal', isT2) },
      },
      torso: {
        front: buildTorsoTexture(base, style, 'front', isT2),
        side:  buildTorsoTexture(base, style, 'side',  isT2),
        back:  buildTorsoTexture(base, style, 'back',  isT2),
      },
      cape: {
        front: buildCapeTexture(base, style, 'front', isT2),
        side:  buildCapeTexture(base, style, 'side',  isT2),
        back:  buildCapeTexture(base, style, 'back',  isT2),
      },
      armFront:     buildArmTexture(base, pal, style, false),
      armBack:      buildArmTexture(base, pal, style, true),
      legFront:     buildLegTexture(base, pal, style, false),
      legBack:      buildLegTexture(base, pal, style, true),
      weapon:       buildWeaponTexture(pal.propType, style, isT2),
      offhandRest:  buildOffhandTexture(pal.propType, style, false, isT2),
      offhandDrawn: pal.propType === 'bow' ? buildOffhandTexture(pal.propType, style, true, isT2) : null,
      quiver:       pal.propType === 'bow' ? buildQuiverTexture(style) : null,
    };

    const shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.44, 0.98),
      new THREE.MeshBasicMaterial({ map: getContactShadowTex(), transparent: true, opacity: 0.9, depthWrite: false })
    );
    shadowMesh.rotation.x = -Math.PI * 0.5; shadowMesh.position.y = 0.03;
    root.add(shadowMesh);

    const ring = new THREE.Mesh(
      new THREE.PlaneGeometry(1.48, 1.48),
      new THREE.MeshBasicMaterial({ map: getAuraRingTex(style.accent), transparent: true, opacity: isT2 ? 0.88 : 0.46, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI * 0.5; ring.position.y = 0.045;
    root.add(ring);

    const charLight = new THREE.PointLight(style.accent, isT2 ? 1.2 : 0.6, 4.6, 1.9);
    charLight.position.set(0, 1.75, 0.85);
    root.add(charLight);

    const puppetPivot = new THREE.Group();
    puppetPivot.rotation.x = -0.14;
    root.add(puppetPivot);

    const flipGroup = new THREE.Group();
    puppetPivot.add(flipGroup);

    const leftLegPivot = new THREE.Group();
    leftLegPivot.position.set(-0.17, 0.54, -0.02);
    const leftLegMesh = createPixelPartMesh(texSet.legFront, 0.48, 0.62, 0, -0.25);
    leftLegPivot.add(leftLegMesh);
    flipGroup.add(leftLegPivot);

    const rightLegPivot = new THREE.Group();
    rightLegPivot.position.set(0.17, 0.54, -0.01);
    const rightLegMesh = createPixelPartMesh(texSet.legFront, 0.48, 0.62, 0, -0.25);
    rightLegPivot.add(rightLegMesh);
    flipGroup.add(rightLegPivot);

    const torsoPivot = new THREE.Group();
    torsoPivot.position.set(0, 0.50, 0);
    flipGroup.add(torsoPivot);

    const torsoMesh = createPixelPartMesh(texSet.torso.front, 1.14, 0.98, 0, 0.36, isT2 ? style.accent : null, isT2 ? 0.14 : 0);
    torsoPivot.add(torsoMesh);

    const capePivot = new THREE.Group();
    capePivot.position.set(0, 0.72, -0.10);
    const capeMesh = createPixelPartMesh(texSet.cape.front, 1.22, 1.04, 0, -0.44);
    capePivot.add(capeMesh);
    torsoPivot.add(capePivot);

    let quiverMesh = null;
    if (texSet.quiver) {
      quiverMesh = createPixelPartMesh(texSet.quiver, 0.58, 0.82, 0, 0);
      quiverMesh.position.set(-0.28, 0.66, -0.07);
      torsoPivot.add(quiverMesh);
    }

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.76, 0.04);
    const headMesh = createPixelPartMesh(texSet.head.front.normal, 1.48, 1.64, 0, 0.56);
    headPivot.add(headMesh);
    torsoPivot.add(headPivot);

    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-0.37, 0.62, 0.05);
    const leftArmMesh = createPixelPartMesh(texSet.armFront, 0.48, 0.70, 0, -0.22);
    leftArmPivot.add(leftArmMesh);

    const leftHandPivot = new THREE.Group();
    leftHandPivot.position.set(0, -0.36, 0.03);
    leftArmPivot.add(leftHandPivot);

    let offhandMesh = null;
    if (texSet.offhandRest) {
      const ow = pal.propType === 'bow' ? 1.06 : 0.94;
      const oh = pal.propType === 'bow' ? 1.40 : 1.18;
      offhandMesh = createPixelPartMesh(texSet.offhandRest, ow, oh, 0.05, 0.02);
      leftHandPivot.add(offhandMesh);
    }
    torsoPivot.add(leftArmPivot);

    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(0.37, 0.62, 0.09);
    const rightArmMesh = createPixelPartMesh(texSet.armFront, 0.48, 0.70, 0, -0.22);
    rightArmPivot.add(rightArmMesh);

    const weaponPivot = new THREE.Group();
    weaponPivot.position.set(0.02, -0.36, 0.04);
    rightArmPivot.add(weaponPivot);

    const wGripOffsetY = pal.propType === 'lute' ? 0.05 : pal.propType === 'bow' ? 0.36 : 0.50;
    const weaponMesh = createPixelPartMesh(texSet.weapon, 1.32, 2.00, 0, wGripOffsetY, style.accent, isT2 ? 0.36 : 0.16);
    weaponPivot.add(weaponMesh);
    torsoPivot.add(rightArmPivot);

    let wingLeftPivot = null, wingRightPivot = null;
    const wingGroup = new THREE.Group();
    wingGroup.position.set(0, 0.66, -0.16);
    torsoPivot.add(wingGroup);

    if (isT2) {
      const wMat = new THREE.MeshBasicMaterial({ map: getWingHalfTex(style.accent), transparent: true, opacity: 0.92, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
      const makeWing = (sign) => {
        const piv = new THREE.Group();
        piv.position.set(sign * 0.12, 0, 0);
        const geo = new THREE.PlaneGeometry(1.18, 1.18); geo.translate(0.56, 0.12, 0);
        const mesh = new THREE.Mesh(geo, wMat);
        if (sign < 0) mesh.scale.x = -1;
        piv.add(mesh);
        return piv;
      };
      wingLeftPivot = makeWing(-1); wingRightPivot = makeWing(1);
      wingGroup.add(wingLeftPivot, wingRightPivot);
    }

    const orbitGroup = new THREE.Group();
    orbitGroup.position.y = 1.25;
    root.add(orbitGroup);

    const orbCount = isT2 ? 3 : (baseId === 'time_traveler' || baseId === 'wizard' || baseId === 'necromancer' ? 2 : 0);
    for (let i = 0; i < orbCount; i++) {
      const ang = (i / orbCount) * Math.PI * 2;
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.10, 0), new THREE.MeshBasicMaterial({ color: style.accent }));
      orb.position.set(Math.cos(ang) * 0.88, Math.sin(i * 1.4) * 0.18, Math.sin(ang) * 0.88);
      orbitGroup.add(orb);
    }

    const slashPivot = new THREE.Group();
    slashPivot.position.y = 0.84;
    root.add(slashPivot);

    const slashMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.65, 2.65),
      new THREE.MeshBasicMaterial({ map: getSlashArcTex(style.accent), transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    slashMesh.rotation.x = -Math.PI * 0.5; slashMesh.rotation.z = -Math.PI * 0.5;
    slashMesh.position.set(0, 0, 0.82); slashMesh.visible = false;
    slashPivot.add(slashMesh);

    const dustPool = [];
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(sharedDustGeo, new THREE.MeshBasicMaterial({ color: 0xe7d2a8, transparent: true, opacity: 0, depthWrite: false }));
      m.visible = false;
      root.add(m);
      dustPool.push({ mesh: m, life: 0, maxLife: 0.34, vx: 0, vy: 0, vz: 0 });
    }

    const rig = {
      baseId, propType: pal.propType, accentColor: style.accent, texSet,
      shadowMesh, ring, puppetPivot, flipGroup, torsoPivot, torsoMesh,
      capePivot, capeMesh, quiverMesh, headPivot, headMesh,
      leftLegPivot, leftLegMesh, rightLegPivot, rightLegMesh,
      leftArmPivot, leftArmMesh, leftHandPivot, offhandMesh,
      rightArmPivot, rightArmMesh, weaponPivot, weaponMesh,
      wingGroup, wingLeftPivot, wingRightPivot, orbitGroup,
      slashPivot, slashMesh, dustPool, worldVfx: [],

      currentDir: -1, flipScaleX: 1, targetFlipX: 1, turnPulse: 0,
      blinkWait: 2.8 + Math.random() * 2.2, blinkHold: 0, currentExpr: 'normal',
      prevWalkSin: 0, prevVx: 0, prevVz: 0, stepSquash: 0,
      wasSprinting: false, wasDashing: false, skidTimer: 0, landSquashTimer: 0, dashDustTimer: 0, ghostTimer: 0,
      springs: {
        headRotZ:  { val: 0, vel: 0 },
        headY:     { val: 0.76, vel: 0 },
        capeRotZ:  { val: 0, vel: 0 },
        capeRotX:  { val: 0.08, vel: 0 },
        weaponRot: { val: -0.22, vel: 0 },
      },
      attackActive: false, attackElapsed: 0, attackDuration: 0.36,
      attackComboStep: 0, comboResetTimer: 0, attackFired: false,
      captureAttackAngle: false, lastAttackAngle: 0,
      pose: {
        torsoY: 0.50, torsoRotZ: 0, scaleX: 1, scaleY: 1,
        leftLegRot: 0, rightLegRot: 0, leftLegY: 0.54, rightLegY: 0.54,
        leftArmRot: 0, rightArmRot: 0, weaponOffX: 0.02, weaponOffY: -0.36,
        offhandWorldRot: 0, leanZ: 0, lungeX: 0, lungeZ: 0,
      },
    };

    applyDirectionLayout(rig, 0);
    root.userData.baseId = baseId;
    root.userData.tier2Id = tier2Id;
    root.userData.rig = rig;
  }

  function getHeadTextureForState(rig, dir, expr) {
    const view = dir === 0 ? 'front' : dir === 3 ? 'back' : 'side';
    if (view === 'back') return rig.texSet.head.back.normal;
    return rig.texSet.head[view][expr] || rig.texSet.head[view].normal;
  }

  function applyDirectionLayout(rig, dir) {
    if (rig.currentDir === dir) return;
    const prevDir = rig.currentDir;
    rig.currentDir = dir;

    const view = dir === 0 ? 'front' : dir === 3 ? 'back' : 'side';
    swapPartTexture(rig.headMesh, getHeadTextureForState(rig, dir, rig.currentExpr));
    swapPartTexture(rig.torsoMesh, rig.texSet.torso[view]);
    swapPartTexture(rig.capeMesh, rig.texSet.cape[view]);

    const nextFlip = dir === 1 ? -1 : 1;
    if (prevDir !== -1 && rig.targetFlipX === nextFlip) rig.turnPulse = 1.0;
    rig.targetFlipX = nextFlip;
    if (prevDir === -1) { rig.flipScaleX = nextFlip; rig.flipGroup.scale.x = nextFlip; }

    if (dir === 0) {
      rig.leftLegPivot.position.set(-0.17, 0.54, -0.02);
      rig.rightLegPivot.position.set(0.17, 0.54, -0.01);
      swapPartTexture(rig.leftLegMesh, rig.texSet.legFront);
      swapPartTexture(rig.rightLegMesh, rig.texSet.legFront);
      rig.capePivot.position.set(0, 0.72, -0.10);
      rig.wingGroup.position.set(0, 0.66, -0.16);
      rig.headPivot.position.set(0, 0.76, 0.04);
      rig.leftArmPivot.position.set(-0.37, 0.62, 0.06);
      rig.rightArmPivot.position.set(0.37, 0.62, 0.11);
      swapPartTexture(rig.leftArmMesh, rig.texSet.armFront);
      swapPartTexture(rig.rightArmMesh, rig.texSet.armFront);
      if (rig.quiverMesh) rig.quiverMesh.position.set(-0.28, 0.66, -0.07);
    } else if (dir === 3) {
      rig.leftLegPivot.position.set(-0.17, 0.54, -0.02);
      rig.rightLegPivot.position.set(0.17, 0.54, -0.01);
      swapPartTexture(rig.leftLegMesh, rig.texSet.legFront);
      swapPartTexture(rig.rightLegMesh, rig.texSet.legFront);
      rig.capePivot.position.set(0, 0.72, 0.06);
      rig.wingGroup.position.set(0, 0.66, 0.12);
      rig.headPivot.position.set(0, 0.76, 0.04);
      rig.leftArmPivot.position.set(-0.37, 0.62, -0.06);
      rig.rightArmPivot.position.set(0.37, 0.62, -0.06);
      swapPartTexture(rig.leftArmMesh, rig.texSet.armBack);
      swapPartTexture(rig.rightArmMesh, rig.texSet.armBack);
      if (rig.quiverMesh) rig.quiverMesh.position.set(0.20, 0.66, 0.09);
    } else {
      rig.leftLegPivot.position.set(-0.02, 0.54, -0.05);
      rig.rightLegPivot.position.set(0.02, 0.54, 0.04);
      swapPartTexture(rig.leftLegMesh, rig.texSet.legBack);
      swapPartTexture(rig.rightLegMesh, rig.texSet.legFront);
      rig.capePivot.position.set(-0.14, 0.72, -0.06);
      rig.wingGroup.position.set(-0.16, 0.66, -0.10);
      rig.headPivot.position.set(0.02, 0.76, 0.04);
      rig.leftArmPivot.position.set(0.18, 0.62, rig.propType === 'bow' ? 0.06 : -0.06);
      rig.rightArmPivot.position.set(-0.04, 0.62, 0.11);
      swapPartTexture(rig.leftArmMesh, rig.propType === 'bow' ? rig.texSet.armFront : rig.texSet.armBack);
      swapPartTexture(rig.rightArmMesh, rig.texSet.armFront);
      if (rig.quiverMesh) rig.quiverMesh.position.set(-0.22, 0.66, -0.04);
    }
  }

  function getDirectionIndex(hero) {
    const ang = typeof hero.facingAngle === 'number' ? hero.facingAngle : 0;
    const dx = Math.sin(ang), dz = Math.cos(ang);
    if (Math.abs(dx) > Math.abs(dz)) return dx < 0 ? 1 : 2;
    return dz < 0 ? 3 : 0;
  }

  function spawnStepDust(rig, hero, count = 1, footOffsetX = 0) {
    const inForest = (hero.z || 0) > 27.2;
    let spawned = 0;
    for (let i = 0; i < rig.dustPool.length && spawned < count; i++) {
      const p = rig.dustPool[i];
      if (p.life <= 0) {
        p.life = p.maxLife; p.mesh.visible = true;
        p.mesh.material.color.setHex(inForest ? (spawned % 2 === 0 ? 0x7ca356 : 0xa38b68) : 0xe7d2a8);
        p.mesh.position.set(footOffsetX + (Math.random() - 0.5) * 0.28, 0.10, (Math.random() - 0.5) * 0.24);
        p.vx = -(hero.vx || 0) * 0.15 + (Math.random() - 0.5) * 0.65;
        p.vy = 0.72 + Math.random() * 0.60;
        p.vz = -(hero.vz || 0) * 0.15 + (Math.random() - 0.5) * 0.65;
        p.mesh.scale.setScalar(0.75);
        spawned++;
      }
    }
  }

  function createCharacterMesh(baseId, tier2Id = null) {
    const root = new THREE.Group();
    root.userData = { baseId, tier2Id, rig: null };
    buildPuppetIntoGroup(root, baseId, tier2Id);
    return root;
  }

  function setCharacterClass(root, baseId, tier2Id = null) {
    if (!root) return;
    buildPuppetIntoGroup(root, baseId, tier2Id);
  }

  function triggerAttackAnim(root) {
    if (!root || !root.userData || !root.userData.rig) return;
    const rig = root.userData.rig;
    rig.attackComboStep = rig.comboResetTimer > 0 ? (rig.attackComboStep + 1) % 3 : 0;
    const isFinisher = rig.attackComboStep === 2;
    rig.attackActive = true;
    rig.attackElapsed = 0;
    rig.attackDuration = rig.propType === 'bow' ? (isFinisher ? 0.44 : 0.36) : (isFinisher ? 0.46 : 0.34);
    rig.comboResetTimer = 1.15;
    rig.attackFired = false;
    rig.captureAttackAngle = true;
  }

  // -----------------------------------------------------------------------
  // 5. ลูปอัปเดตมูฟเมนต์, สปริง, สีหน้า และท่าโจมตีทั้ง 5 สาย
  // -----------------------------------------------------------------------
  function updateCharacterMesh(root, hero, elapsed, dt = 0.016) {
    if (!root || !hero) return;
    const baseId = hero.classId || 'time_traveler';
    const tier2Id = hero.tier2Id || null;
    if (root.userData.baseId !== baseId || root.userData.tier2Id !== tier2Id) setCharacterClass(root, baseId, tier2Id);

    const rig = root.userData.rig;
    if (!rig) return;
    root.position.set(hero.x, hero.y, hero.z);

    const dir = getDirectionIndex(hero);
    applyDirectionLayout(rig, dir);
    const isSide = (dir === 1 || dir === 2);

    rig.flipScaleX = lerpExp(rig.flipScaleX, rig.targetFlipX, 24, dt);
    if (rig.turnPulse > 0) rig.turnPulse = Math.max(0, rig.turnPulse - dt * 7.5);
    const safeFlip = Math.abs(rig.flipScaleX) < 0.08 ? (rig.flipScaleX >= 0 ? 0.08 : -0.08) : rig.flipScaleX;
    rig.flipGroup.scale.x = safeFlip * (1 - Math.sin(rig.turnPulse * Math.PI) * 0.22);

    const speedNow = Math.hypot(hero.vx || 0, hero.vz || 0);
    const isDashing = (hero.dashTimer || 0) > 0;
    const isSprinting = !isDashing && hero.isMoving && speedNow > (hero.speed || 4.8) * 1.15;

    let nextExpr = 'normal';
    if (rig.attackActive || isDashing) {
      nextExpr = 'focus'; rig.blinkHold = 0;
    } else if (rig.blinkHold > 0) {
      rig.blinkHold = Math.max(0, rig.blinkHold - dt); nextExpr = 'blink';
    } else {
      rig.blinkWait -= dt;
      if (rig.blinkWait <= 0) { rig.blinkHold = 0.11; rig.blinkWait = 2.6 + Math.random() * 2.6; nextExpr = 'blink'; }
    }
    if (nextExpr !== rig.currentExpr) {
      rig.currentExpr = nextExpr;
      swapPartTexture(rig.headMesh, getHeadTextureForState(rig, dir, nextExpr));
    }

    const safeDt = Math.max(0.004, Math.min(dt, 0.05));
    const ax = ((hero.vx || 0) - rig.prevVx) / safeDt;
    rig.prevVx = hero.vx || 0; rig.prevVz = hero.vz || 0;

    const faceX = Math.sin(hero.facingAngle || 0), faceZ = Math.cos(hero.facingAngle || 0);
    const moveDotFace = speedNow > 0.25 ? ((hero.vx * faceX + hero.vz * faceZ) / speedNow) : 1;
    const isKitingBack = hero.isMoving && !isDashing && moveDotFace < -0.25;
    const strideSign = isKitingBack ? -1 : 1;

    const walkWave = Math.sin(hero.walkPhase || 0) * strideSign;
    const walkCos = Math.cos(hero.walkPhase || 0);

    if (hero.isMoving && !isDashing) {
      if (rig.prevWalkSin * walkWave <= 0 && Math.abs(walkWave - rig.prevWalkSin) > 0.05) {
        spawnStepDust(rig, hero, isSprinting ? 2 : 1, walkCos >= 0 ? 0.16 : -0.16);
        rig.stepSquash = isSprinting ? 1.0 : 0.65;
      }
    }
    rig.prevWalkSin = hero.isMoving ? walkWave : 0;
    if (rig.stepSquash > 0) rig.stepSquash = Math.max(0, rig.stepSquash - dt * 8.5);

    if (rig.wasSprinting && !hero.isMoving && !isDashing) {
      rig.skidTimer = 0.20; spawnStepDust(rig, hero, 3, 0);
      rig.springs.capeRotZ.vel += isSide ? 4.8 : 0;
      rig.springs.weaponRot.vel -= 5.2;
      rig.springs.headRotZ.vel -= isSide ? 2.4 : 0;
    }
    if (rig.wasDashing && !isDashing) {
      rig.landSquashTimer = 0.18; spawnStepDust(rig, hero, 3, 0); rig.springs.headY.vel -= 1.6;
    }
    rig.wasSprinting = isSprinting; rig.wasDashing = isDashing;
    if (rig.skidTimer > 0) rig.skidTimer = Math.max(0, rig.skidTimer - dt);
    if (rig.landSquashTimer > 0) rig.landSquashTimer = Math.max(0, rig.landSquashTimer - dt);
    if (rig.comboResetTimer > 0 && !rig.attackActive) rig.comboResetTimer = Math.max(0, rig.comboResetTimer - dt);

    const breath = Math.sin(elapsed * 2.8);
    const accelImpulse = -Math.max(-18, Math.min(18, ax * rig.targetFlipX)) * 0.012;

    const tgt = {
      torsoY: 0.50, torsoRotZ: 0, scaleX: 1.0, scaleY: 1.0, headY: 0.76, headRotZ: 0,
      leftLegRot: 0, rightLegRot: 0, leftLegY: 0.54, rightLegY: 0.54,
      leftArmRot: 0, rightArmRot: 0, weaponWorldRot: -0.22,
      weaponOffX: 0.02, weaponOffY: -0.36, offhandWorldRot: 0,
      capeRotZ: 0, capeRotX: 0.08, leanZ: 0, lungeX: 0, lungeZ: 0,
    };

    let blendSpeed = 16;

    if (isDashing) {
      blendSpeed = 28;
      tgt.torsoY = 0.58; tgt.scaleX = 1.24; tgt.scaleY = 0.84;
      tgt.torsoRotZ = isSide ? -0.24 : 0; tgt.headRotZ = isSide ? -0.16 : 0;
      tgt.leftLegRot = -0.78; tgt.rightLegRot = 0.58;
      tgt.leftArmRot = isSide ? -1.05 : -0.58; tgt.rightArmRot = isSide ? -1.15 : 0.62;
      tgt.weaponWorldRot = isSide ? 0.98 : -0.68;
      tgt.capeRotZ = isSide ? -0.88 : 0; tgt.capeRotX = 0.66;

      rig.ghostTimer -= dt;
      if (rig.ghostTimer <= 0) { spawnDashGhost(root, rig, hero); rig.ghostTimer = 0.045; }
      rig.dashDustTimer -= dt;
      if (rig.dashDustTimer <= 0) { spawnStepDust(rig, hero, 1, 0); rig.dashDustTimer = 0.032; }
    } else if (isSprinting) {
      blendSpeed = 20;
      const stride = Math.abs(walkWave);
      tgt.torsoY = 0.47 + stride * 0.15; tgt.scaleX = 1.05 - stride * 0.04; tgt.scaleY = 0.96 + stride * 0.06;
      tgt.torsoRotZ = isSide ? (-0.18 * strideSign) : walkWave * 0.07;
      tgt.headY = 0.76 + Math.abs(Math.sin((hero.walkPhase || 0) - 0.4)) * 0.06;
      tgt.headRotZ = (isSide ? -0.09 * strideSign : walkWave * 0.06) + accelImpulse * 0.6;
      if (isSide) {
        tgt.leftLegRot = walkWave * 0.96; tgt.rightLegRot = -walkWave * 0.96;
        tgt.leftArmRot = -walkWave * 0.85; tgt.rightArmRot = -0.55 + walkWave * 0.42;
        tgt.weaponWorldRot = 0.65 + walkCos * 0.28 + accelImpulse; tgt.offhandWorldRot = 0.22 + walkCos * 0.14;
        tgt.capeRotZ = -0.76 - stride * 0.24 + accelImpulse * 1.4;
      } else {
        tgt.leftLegY = 0.54 + Math.max(0, walkWave) * 0.18; tgt.rightLegY = 0.54 + Math.max(0, -walkWave) * 0.18;
        tgt.leftLegRot = walkWave * 0.20; tgt.rightLegRot = walkWave * 0.20;
        tgt.leftArmRot = -0.28 + walkWave * 0.42; tgt.rightArmRot = 0.28 + walkWave * 0.42;
        tgt.weaponWorldRot = -0.28 + walkCos * 0.26; tgt.capeRotZ = walkCos * 0.24; tgt.capeRotX = 0.48 + stride * 0.18;
      }
    } else if (hero.isMoving) {
      blendSpeed = 18;
      tgt.torsoY = 0.50 + Math.abs(walkWave) * 0.11;
      tgt.torsoRotZ = isSide ? (-0.07 * strideSign) : walkWave * 0.05;
      tgt.headY = 0.76 + Math.abs(Math.sin((hero.walkPhase || 0) - 0.35)) * 0.04;
      tgt.headRotZ = walkWave * 0.05 + accelImpulse * 0.5;
      if (isSide) {
        tgt.leftLegRot = walkWave * 0.66; tgt.rightLegRot = -walkWave * 0.66;
        tgt.leftArmRot = -walkWave * 0.58; tgt.rightArmRot = walkWave * 0.50;
        tgt.weaponWorldRot = -0.24 + walkCos * 0.26 + accelImpulse; tgt.offhandWorldRot = -0.05 + walkCos * 0.12;
        tgt.capeRotZ = (isKitingBack ? 0.22 : -0.34) - Math.abs(walkWave) * 0.20 + accelImpulse * 1.2;
      } else {
        tgt.leftLegY = 0.54 + Math.max(0, walkWave) * 0.14; tgt.rightLegY = 0.54 + Math.max(0, -walkWave) * 0.14;
        tgt.leftLegRot = walkWave * 0.14; tgt.rightLegRot = walkWave * 0.14;
        tgt.leftArmRot = -0.16 + walkWave * 0.30; tgt.rightArmRot = 0.16 + walkWave * 0.30;
        tgt.weaponWorldRot = -0.18 + walkCos * 0.20; tgt.capeRotZ = walkCos * 0.15; tgt.capeRotX = 0.26 + Math.abs(walkWave) * 0.14;
      }
    } else {
      blendSpeed = 14;
      tgt.torsoY = 0.50 + breath * 0.025; tgt.scaleY = 1.0 + breath * 0.02; tgt.scaleX = 1.0 - breath * 0.014;
      tgt.headY = 0.76 + Math.sin(elapsed * 2.8 - 0.45) * 0.022; tgt.headRotZ = Math.sin(elapsed * 1.4) * 0.032;
      tgt.leftArmRot = (isSide ? 0.10 : -0.10) + breath * 0.06;
      tgt.rightArmRot = (isSide ? -0.06 : 0.10) - breath * 0.06;
      tgt.weaponWorldRot = -0.18 + Math.sin(elapsed * 2.8 - 0.55) * 0.09;
      tgt.capeRotZ = isSide ? (-0.12 + Math.sin(elapsed * 2.3) * 0.08) : Math.sin(elapsed * 2.1) * 0.05;
      tgt.capeRotX = 0.08 + Math.sin(elapsed * 2.3) * 0.05;

      if (rig.skidTimer > 0) {
        const sk = rig.skidTimer / 0.20;
        tgt.torsoRotZ += isSide ? 0.18 * sk : 0; tgt.torsoY -= 0.05 * sk;
        tgt.scaleX += 0.09 * sk; tgt.scaleY -= 0.08 * sk;
        tgt.rightLegRot = isSide ? 0.45 * sk : 0; tgt.leftLegRot = isSide ? -0.30 * sk : 0;
        tgt.weaponWorldRot -= 0.35 * sk;
      }
    }

    if (rig.stepSquash > 0 && !rig.attackActive) {
      const sq = Math.sin(rig.stepSquash * Math.PI);
      tgt.scaleX += 0.055 * sq; tgt.scaleY -= 0.048 * sq; tgt.torsoY -= 0.028 * sq;
    }
    if (rig.landSquashTimer > 0) {
      const lq = Math.sin((rig.landSquashTimer / 0.18) * Math.PI);
      tgt.scaleX += 0.16 * lq; tgt.scaleY -= 0.13 * lq; tgt.torsoY -= 0.06 * lq;
    }

    let showDrawnBow = false;
    rig.slashMesh.visible = false;

    if (rig.attackActive) {
      if (rig.captureAttackAngle) { rig.lastAttackAngle = typeof hero.facingAngle === 'number' ? hero.facingAngle : 0; rig.captureAttackAngle = false; }
      rig.attackElapsed += dt;
      const t = Math.min(1, rig.attackElapsed / rig.attackDuration);
      if (t >= 1) rig.attackActive = false;

      blendSpeed = 32;
      const prop = rig.propType, step = rig.attackComboStep, isFinisher = step === 2;
      const dirX = Math.sin(rig.lastAttackAngle), dirZ = Math.cos(rig.lastAttackAngle);

      if (prop === 'bow') {
        const releasePoint = isFinisher ? 0.48 : 0.40;
        if (t < releasePoint) {
          const u = easeOutCubic(t / releasePoint);
          showDrawnBow = u > 0.25;
          tgt.leftArmRot = isSide ? 1.48 * u : -0.95 * u; tgt.offhandWorldRot = 0;
          tgt.rightArmRot = isSide ? (1.05 - 0.72 * u) : (0.55 + 0.35 * u);
          tgt.weaponWorldRot = isSide ? -1.57 : -0.55;
          tgt.weaponOffX = isSide ? (0.14 - 0.34 * u) : 0.02; tgt.weaponOffY = -0.34 + 0.14 * u;
          tgt.torsoRotZ = isSide ? 0.12 * u : 0; tgt.headRotZ = isSide ? -0.06 * u : 0;
          tgt.weaponMeshVisible = true;
        } else {
          if (!rig.attackFired) {
            rig.attackFired = true; rig.springs.headRotZ.vel += isSide ? 2.2 : 0;
            if (isFinisher) {
              spawnArrowProjectile(root, rig, hero, -0.22, true);
              spawnArrowProjectile(root, rig, hero,  0.00, true);
              spawnArrowProjectile(root, rig, hero,  0.22, true);
            } else { spawnArrowProjectile(root, rig, hero, 0, false); }
          }
          const u = (t - releasePoint) / (1 - releasePoint);
          const recoil = Math.sin(Math.min(1, u * 1.8) * Math.PI);
          tgt.leftArmRot = isSide ? (1.48 - 0.35 * u + 0.16 * recoil) : -0.75 * (1 - u);
          tgt.offhandWorldRot = 0.22 * recoil;
          tgt.rightArmRot = isSide ? (-0.52 * recoil) : (0.45 * (1 - u));
          tgt.weaponWorldRot = isSide ? -1.1 : -0.3;
          tgt.torsoRotZ = isSide ? (0.16 * recoil) : 0;
          tgt.lungeX = -dirX * 0.14 * recoil; tgt.lungeZ = -dirZ * 0.14 * recoil;
          tgt.weaponMeshVisible = u > 0.65;
        }
      } else if (prop === 'greatsword' || prop === 'shield') {
        const windEnd = isFinisher ? 0.34 : 0.24, strikeEnd = isFinisher ? 0.64 : 0.56;
        if (step === 0) {
          if (t < windEnd) {
            const u = easeOutCubic(t / windEnd);
            tgt.rightArmRot = isSide ? 2.55 * u : 1.35 * u; tgt.weaponWorldRot = isSide ? 0.95 * u : 0.85 * u;
            tgt.leftArmRot = prop === 'shield' ? (isSide ? 0.95 * u : -0.55 * u) : -0.45 * u;
            tgt.torsoRotZ = isSide ? 0.16 * u : -0.10 * u;
          } else if (t < strikeEnd) {
            const u = easeOutCubic((t - windEnd) / (strikeEnd - windEnd));
            tgt.rightArmRot = isSide ? (2.55 - 1.95 * u) : (1.35 - 2.15 * u);
            tgt.weaponWorldRot = isSide ? (0.95 - 3.55 * u) : (0.85 - 2.75 * u);
            tgt.leftArmRot = prop === 'shield' ? (isSide ? 1.15 : -0.65) : -0.55;
            tgt.torsoRotZ = isSide ? (0.16 - 0.38 * u) : (-0.10 + 0.26 * u);
            tgt.lungeX = dirX * 0.28 * u; tgt.lungeZ = dirZ * 0.28 * u;
          } else {
            const u = (t - strikeEnd) / (1 - strikeEnd);
            tgt.rightArmRot = isSide ? 0.60 * (1 - u) : -0.80 * (1 - u);
            tgt.weaponWorldRot = isSide ? (-2.60 + 2.38 * u) : (-1.90 + 1.68 * u);
            tgt.lungeX = dirX * 0.28 * (1 - u); tgt.lungeZ = dirZ * 0.28 * (1 - u);
          }
        } else if (step === 1) {
          if (t < windEnd) {
            const u = easeOutCubic(t / windEnd);
            tgt.rightArmRot = isSide ? -0.55 * u : -0.95 * u; tgt.weaponWorldRot = isSide ? (-0.22 - 2.35 * u) : (-0.22 - 1.75 * u);
            tgt.torsoRotZ = isSide ? -0.14 * u : 0.12 * u;
          } else if (t < strikeEnd) {
            const u = easeOutCubic((t - windEnd) / (strikeEnd - windEnd));
            tgt.rightArmRot = isSide ? (-0.55 + 2.90 * u) : (-0.95 + 2.30 * u);
            tgt.weaponWorldRot = isSide ? (-2.57 + 3.05 * u) : (-1.97 + 2.65 * u);
            tgt.leftArmRot = prop === 'shield' ? (isSide ? 1.05 : -0.55) : -0.65 * u;
            tgt.torsoRotZ = isSide ? (-0.14 + 0.34 * u) : (0.12 - 0.28 * u);
            tgt.lungeX = dirX * 0.26 * u; tgt.lungeZ = dirZ * 0.26 * u;
          } else {
            const u = (t - strikeEnd) / (1 - strikeEnd);
            tgt.rightArmRot = isSide ? 2.35 * (1 - u) : 1.35 * (1 - u);
            tgt.weaponWorldRot = isSide ? (0.48 - 0.70 * u) : (0.68 - 0.90 * u);
            tgt.lungeX = dirX * 0.26 * (1 - u); tgt.lungeZ = dirZ * 0.26 * (1 - u);
          }
        } else {
          if (t < windEnd) {
            const u = easeOutCubic(t / windEnd);
            tgt.torsoY = 0.50 + 0.34 * u; tgt.scaleY = 1.0 + 0.14 * u; tgt.scaleX = 1.0 - 0.10 * u;
            tgt.rightArmRot = isSide ? 2.95 * u : 1.65 * u; tgt.leftArmRot = isSide ? 2.35 * u : -1.25 * u;
            tgt.weaponWorldRot = isSide ? 1.20 * u : 0.95 * u; tgt.torsoRotZ = isSide ? 0.22 * u : 0;
          } else if (t < strikeEnd) {
            const u = easeOutCubic((t - windEnd) / (strikeEnd - windEnd));
            tgt.torsoY = 0.50 + 0.34 * (1 - u) - 0.08 * u; tgt.scaleY = 1.14 - 0.30 * u; tgt.scaleX = 0.90 + 0.32 * u;
            tgt.rightArmRot = isSide ? (2.95 - 2.45 * u) : (1.65 - 2.45 * u);
            tgt.leftArmRot = isSide ? (2.35 - 1.45 * u) : (-1.25 + 0.85 * u);
            tgt.weaponWorldRot = isSide ? (1.20 - 3.95 * u) : (0.95 - 3.10 * u);
            tgt.torsoRotZ = isSide ? (0.22 - 0.48 * u) : 0;
            tgt.lungeX = dirX * 0.42 * u; tgt.lungeZ = dirZ * 0.42 * u;
            if (!rig.attackFired && u > 0.65) {
              rig.attackFired = true;
              const ix = hero.x + dirX * 1.35, iz = hero.z + dirZ * 1.35;
              const iy = window.BazaarHD2DMap ? window.BazaarHD2DMap.getElevation(ix, iz) : hero.y;
              spawnShockwaveRing(root, rig, ix, iy, iz, rig.accentColor, 0.6, 3.2, 0.34);
              spawnStepDust(rig, hero, 4, 0);
            }
          } else {
            const u = (t - strikeEnd) / (1 - strikeEnd);
            tgt.torsoY = 0.42 + 0.08 * u; tgt.scaleY = 0.84 + 0.16 * u; tgt.scaleX = 1.22 - 0.22 * u;
            tgt.rightArmRot = isSide ? 0.50 * (1 - u) : -0.80 * (1 - u);
            tgt.weaponWorldRot = isSide ? (-2.75 + 2.53 * u) : (-2.15 + 1.93 * u);
            tgt.lungeX = dirX * 0.42 * (1 - u); tgt.lungeZ = dirZ * 0.42 * (1 - u);
          }
        }
        if (t >= windEnd && t <= strikeEnd + 0.18) {
          const su = (t - windEnd) / (strikeEnd - windEnd + 0.18);
          rig.slashPivot.rotation.y = rig.lastAttackAngle;
          rig.slashMesh.visible = true;
          rig.slashMesh.material.opacity = Math.sin(su * Math.PI) * 0.95;
          const sc = (isFinisher ? 1.15 : 0.82) + su * (isFinisher ? 0.72 : 0.52);
          rig.slashMesh.scale.set(sc * (step === 1 ? -1 : 1), sc, 1);
        }
      } else if (prop === 'lute') {
        const strum = Math.sin(t * Math.PI * (isFinisher ? 4 : 6));
        tgt.leftArmRot = isSide ? 0.95 : -0.55; tgt.offhandWorldRot = isSide ? -0.35 : 0.25;
        tgt.rightArmRot = (isSide ? 0.85 : -0.55) + strum * 0.52; tgt.weaponWorldRot = strum * 0.65;
        tgt.headRotZ = Math.sin(t * Math.PI * 4) * 0.16;
        tgt.torsoY = 0.50 + Math.abs(Math.sin(t * Math.PI * 2)) * (isFinisher ? 0.18 : 0.08);
        if (!rig.attackFired && t >= 0.30) {
          rig.attackFired = true;
          if (isFinisher) {
            spawnMagicBolt(root, rig, hero, -0.30, 1.25, true);
            spawnMagicBolt(root, rig, hero,  0.00, 1.35, true);
            spawnMagicBolt(root, rig, hero,  0.30, 1.25, true);
            spawnShockwaveRing(root, rig, hero.x, hero.y, hero.z, rig.accentColor, 0.6, 3.0, 0.36);
          } else { spawnMagicBolt(root, rig, hero, 0, 1.0, true); }
        }
      } else if (prop === 'soul_orb' || prop === 'lantern_poison') {
        const windEnd = 0.28, strikeEnd = 0.62;
        if (t < windEnd) {
          const u = easeOutCubic(t / windEnd);
          tgt.rightArmRot = isSide ? (step === 1 ? -0.65 * u : 2.35 * u) : 1.25 * u;
          tgt.weaponWorldRot = isSide ? (step === 1 ? -2.2 * u : 1.05 * u) : 0.85 * u;
          tgt.leftArmRot = isSide ? 0.95 * u : -0.85 * u; tgt.torsoRotZ = isSide ? 0.15 * u : 0;
        } else if (t < strikeEnd) {
          const u = easeOutCubic((t - windEnd) / (strikeEnd - windEnd));
          tgt.rightArmRot = isSide ? (step === 1 ? -0.65 + 2.55 * u : 2.35 - 1.65 * u) : (1.25 - 1.95 * u);
          tgt.weaponWorldRot = isSide ? (step === 1 ? -2.2 + 2.85 * u : 1.05 - 3.35 * u) : (0.85 - 2.65 * u);
          tgt.torsoRotZ = isSide ? (0.15 - 0.35 * u) : 0;
          tgt.lungeX = dirX * 0.28 * u; tgt.lungeZ = dirZ * 0.28 * u;
          if (!rig.attackFired && u > 0.35) {
            rig.attackFired = true;
            if (isFinisher) {
              const ix = hero.x + dirX * 1.4, iz = hero.z + dirZ * 1.4;
              const iy = window.BazaarHD2DMap ? window.BazaarHD2DMap.getElevation(ix, iz) : hero.y;
              spawnShockwaveRing(root, rig, ix, iy, iz, rig.accentColor, 0.5, 3.4, 0.38);
              spawnMagicBolt(root, rig, hero, 0, 1.4, false);
            } else { spawnMagicBolt(root, rig, hero, 0, 0.95, false); }
          }
        } else {
          const u = (t - strikeEnd) / (1 - strikeEnd);
          tgt.rightArmRot = isSide ? 0.70 * (1 - u) : -0.70 * (1 - u); tgt.weaponWorldRot = -0.22;
        }
        if (t >= windEnd && t <= strikeEnd + 0.15) {
          const su = (t - windEnd) / (strikeEnd - windEnd + 0.15);
          rig.slashPivot.rotation.y = rig.lastAttackAngle;
          rig.slashMesh.visible = true;
          rig.slashMesh.material.opacity = Math.sin(su * Math.PI) * 0.85;
          const sc = (isFinisher ? 1.1 : 0.85) + su * 0.55;
          rig.slashMesh.scale.set(sc * (step === 1 ? -1 : 1), sc, 1);
        }
      } else {
        const castEnd = isFinisher ? 0.42 : 0.32;
        if (t < castEnd) {
          const u = easeInOutQuad(t / castEnd);
          tgt.rightArmRot = isSide ? (isFinisher ? 2.65 * u : 1.75 * u) : 1.45 * u;
          tgt.leftArmRot = isSide ? 1.25 * u : -1.15 * u;
          tgt.weaponWorldRot = isSide ? (isFinisher ? 0.35 * u : -0.45 * u) : 0.25 * u;
          tgt.torsoY = 0.50 + (isFinisher ? 0.18 * u : 0.06 * u); tgt.torsoRotZ = isSide ? 0.12 * u : 0;
        } else {
          const u = easeOutCubic((t - castEnd) / (1 - castEnd));
          if (!rig.attackFired) {
            rig.attackFired = true;
            if (isFinisher) {
              spawnShockwaveRing(root, rig, hero.x, hero.y, hero.z, rig.accentColor, 0.55, 3.6, 0.40);
              spawnMagicBolt(root, rig, hero, -0.25, 1.15, false);
              spawnMagicBolt(root, rig, hero,  0.00, 1.45, false);
              spawnMagicBolt(root, rig, hero,  0.25, 1.15, false);
            } else { spawnMagicBolt(root, rig, hero, 0, 1.05, false); }
          }
          if (isFinisher) {
            tgt.rightArmRot = isSide ? (2.65 - 1.95 * u) : (1.45 - 1.15 * u);
            tgt.weaponWorldRot = isSide ? (0.35 - 0.55 * u) : 0;
            tgt.torsoY = 0.50 - 0.06 * Math.sin(u * Math.PI);
            tgt.scaleX = 1.0 + 0.14 * Math.sin(u * Math.PI); tgt.scaleY = 1.0 - 0.12 * Math.sin(u * Math.PI);
          } else {
            const thrust = Math.sin(Math.min(1, u * 1.4) * Math.PI);
            tgt.rightArmRot = isSide ? (1.55 * thrust) : (0.95 * thrust);
            tgt.weaponWorldRot = isSide ? (-1.45 * thrust - 0.22 * (1 - thrust)) : (-0.65 * thrust);
            tgt.lungeX = dirX * 0.16 * thrust; tgt.lungeZ = dirZ * 0.16 * thrust;
          }
        }
      }
    }

    if (rig.propType === 'bow' && rig.offhandMesh && rig.texSet.offhandDrawn) {
      swapPartTexture(rig.offhandMesh, showDrawnBow ? rig.texSet.offhandDrawn : rig.texSet.offhandRest);
      rig.weaponMesh.visible = rig.attackActive ? (tgt.weaponMeshVisible !== false) : true;
    }

    tgt.leanZ = hero.isMoving ? Math.max(-0.18, Math.min(0.18, -(hero.vx || 0) * (isSprinting ? 0.028 : 0.020))) : 0;

    const p = rig.pose;
    p.torsoY          = lerpExp(p.torsoY, tgt.torsoY, blendSpeed, dt);
    p.torsoRotZ       = lerpExp(p.torsoRotZ, tgt.torsoRotZ, blendSpeed, dt);
    p.scaleX          = lerpExp(p.scaleX, tgt.scaleX, blendSpeed, dt);
    p.scaleY          = lerpExp(p.scaleY, tgt.scaleY, blendSpeed, dt);
    p.leftLegRot      = lerpExp(p.leftLegRot, tgt.leftLegRot, blendSpeed, dt);
    p.rightLegRot     = lerpExp(p.rightLegRot, tgt.rightLegRot, blendSpeed, dt);
    p.leftLegY        = lerpExp(p.leftLegY, tgt.leftLegY, blendSpeed, dt);
    p.rightLegY       = lerpExp(p.rightLegY, tgt.rightLegY, blendSpeed, dt);
    p.leftArmRot      = lerpExp(p.leftArmRot, tgt.leftArmRot, blendSpeed, dt);
    p.rightArmRot     = lerpExp(p.rightArmRot, tgt.rightArmRot, blendSpeed, dt);
    p.weaponOffX      = lerpExp(p.weaponOffX, tgt.weaponOffX, blendSpeed + 4, dt);
    p.weaponOffY      = lerpExp(p.weaponOffY, tgt.weaponOffY, blendSpeed + 4, dt);
    p.offhandWorldRot = lerpExp(p.offhandWorldRot, tgt.offhandWorldRot, blendSpeed + 4, dt);
    p.leanZ           = lerpExp(p.leanZ, tgt.leanZ, 14, dt);
    p.lungeX          = lerpExp(p.lungeX, tgt.lungeX, 24, dt);
    p.lungeZ          = lerpExp(p.lungeZ, tgt.lungeZ, 24, dt);

    const sp = rig.springs;
    const headYSpring    = stepSpring(sp.headY,    tgt.headY,          240, 15, dt);
    const headRotSpring  = stepSpring(sp.headRotZ, tgt.headRotZ,       190, 12, dt);
    const capeRotZSpring = stepSpring(sp.capeRotZ, tgt.capeRotZ,       120, 9.5, dt);
    const capeRotXSpring = stepSpring(sp.capeRotX, tgt.capeRotX,       130, 10, dt);
    const weaponRotSp    = stepSpring(sp.weaponRot, tgt.weaponWorldRot, rig.attackActive ? 420 : 210, rig.attackActive ? 19 : 12, dt);

    rig.leftLegPivot.position.y = p.leftLegY; rig.rightLegPivot.position.y = p.rightLegY;
    rig.leftLegPivot.rotation.z = p.leftLegRot; rig.rightLegPivot.rotation.z = p.rightLegRot;
    rig.torsoPivot.position.y = p.torsoY; rig.torsoPivot.rotation.z = p.torsoRotZ;
    rig.torsoPivot.scale.set(p.scaleX, p.scaleY, 1);
    rig.headPivot.position.y = headYSpring; rig.headPivot.rotation.z = headRotSpring;
    rig.leftArmPivot.rotation.z = p.leftArmRot;
    rig.leftHandPivot.rotation.z = p.offhandWorldRot - p.leftArmRot;
    rig.rightArmPivot.rotation.z = p.rightArmRot;
    rig.weaponPivot.position.x = p.weaponOffX; rig.weaponPivot.position.y = p.weaponOffY;
    rig.weaponPivot.rotation.z = weaponRotSp - p.rightArmRot;
    rig.capePivot.rotation.z = capeRotZSpring; rig.capePivot.rotation.x = capeRotXSpring;
    rig.puppetPivot.rotation.z = p.leanZ;
    rig.puppetPivot.position.x = p.lungeX; rig.puppetPivot.position.z = p.lungeZ;

    const shScale = Math.max(0.72, 1.0 - (p.torsoY - 0.50) * 1.15);
    rig.shadowMesh.scale.set(shScale, shScale, 1);

    for (let i = 0; i < rig.dustPool.length; i++) {
      const d = rig.dustPool[i];
      if (d.life > 0) {
        d.life -= dt;
        if (d.life <= 0) { d.mesh.visible = false; continue; }
        const u = 1 - d.life / d.maxLife;
        d.mesh.position.x += d.vx * dt; d.mesh.position.y += d.vy * dt; d.mesh.position.z += d.vz * dt;
        d.mesh.scale.setScalar(0.7 + u * 1.15); d.mesh.material.opacity = (1 - u) * 0.68;
      }
    }
    updateWorldVfx(rig, dt, elapsed);

    rig.ring.rotation.z = elapsed * 0.95;
    rig.orbitGroup.rotation.y = elapsed * 2.4;
    if (rig.wingLeftPivot && rig.wingRightPivot) {
      const flapFreq = isDashing ? 14 : isSprinting ? 9.5 : 6.2;
      const flap = Math.sin(elapsed * flapFreq) * (isSprinting ? 0.34 : 0.24);
      rig.wingLeftPivot.rotation.z = -flap; rig.wingRightPivot.rotation.z = flap;
      rig.wingLeftPivot.rotation.y = 0.22 + flap * 0.8; rig.wingRightPivot.rotation.y = -0.22 - flap * 0.8;
    }
  }

  return { createCharacterMesh, setCharacterClass, triggerAttackAnim, updateCharacterMesh };
})();