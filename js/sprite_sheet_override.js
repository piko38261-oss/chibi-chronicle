/**
 * =========================================================================
 * MODULE: EXTERNAL SPRITE SHEET OVERRIDE (js/sprite_sheet_override.js)
 * โหลดไฟล์ Sprite Sheet .png (8x8 จาก sprite_studio.html หรือ 4x4) มาแสดงผล
 * บนตัวละคร 3D อัตโนมัติ ถ้าอาชีพไหนยังไม่มีไฟล์ .png จะกลับไปใช้ข้อต่อเดิม
 * =========================================================================
 */
window.SpriteSheetOverride = (() => {
  const sheetCache = new Map(); // key -> { status: 'loading'|'ready'|'none', tex, cols, rows }

  const ANIM_8X8 = {
    walk_down:  { row: 0, frames: 8, fps: 10 },
    walk_left:  { row: 1, frames: 8, fps: 10 },
    walk_right: { row: 2, frames: 8, fps: 10 },
    walk_up:    { row: 3, frames: 8, fps: 10 },
    idle:       { row: 4, frames: 6, fps: 6  },
    attack:     { row: 5, frames: 8, fps: 14 },
    dash:       { row: 6, frames: 4, fps: 14 },
    sit:        { row: 7, frames: 2, fps: 2.5 },
  };

  function getCandidatePaths(baseId, tier2Id) {
    const list = [];
    if (tier2Id) {
      list.push(`assets/sprites/${baseId}_${tier2Id}_sheet.png`);
      list.push(`assets/${baseId}_${tier2Id}_sheet.png`);
    }
    list.push(`assets/sprites/${baseId}_base_sheet.png`);
    list.push(`assets/sprites/${baseId}_sheet.png`);
    list.push(`assets/${baseId}_base_sheet.png`);
    list.push(`assets/${baseId}_sheet.png`);
    return list;
  }

  /** ตรวจว่าชีตเป็น 8x8 (มีพิกเซลในแถวล่าง) หรือ 4x4 */
  function detectGridLayout(img) {
    try {
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0);
      // เช็กครึ่งล่างของภาพ (Row 4..7 ของ 8x8)
      const halfY = Math.floor(img.height * 0.5);
      const data = g.getImageData(0, halfY, img.width, Math.max(1, img.height - halfY)).data;
      let hasBottomArt = false;
      for (let i = 3; i < data.length; i += 64) {
        if (data[i] > 20) { hasBottomArt = true; break; }
      }
      // ชีตจาก sprite_studio.html มีขนาด 512x512 (หรือคูณ 2, 4) และมีครบ 8 แถว
      if (img.width >= 512 && hasBottomArt) return { cols: 8, rows: 8 };
      return { cols: 4, rows: 4 };
    } catch (e) {
      return { cols: 8, rows: 8 };
    }
  }

  function loadSheetFor(baseId, tier2Id) {
    const key = `${baseId}__${tier2Id || 'base'}`;
    if (sheetCache.has(key)) return sheetCache.get(key);

    const entry = { status: 'loading', tex: null, cols: 8, rows: 8 };
    sheetCache.set(key, entry);

    const paths = getCandidatePaths(baseId, tier2Id);
    let idx = 0;

    function tryNext() {
      if (idx >= paths.length) {
        entry.status = 'none';
        return;
      }
      const img = new Image();
      img.onload = () => {
        const { cols, rows } = detectGridLayout(img);
        const tex = new THREE.Texture(img);
        tex.magFilter = THREE.NearestFilter;
        tex.minFilter = THREE.NearestFilter;
        tex.generateMipmaps = false;
        tex.encoding = THREE.sRGBEncoding;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.repeat.set(1 / cols, 1 / rows);
        tex.needsUpdate = true;

        entry.tex = tex;
        entry.cols = cols;
        entry.rows = rows;
        entry.status = 'ready';
      };
      img.onerror = () => {
        idx++;
        tryNext();
      };
      img.src = paths[idx];
    }

    tryNext();
    return entry;
  }

  function ensureSheetMesh(chibiMesh) {
    if (chibiMesh.userData.sheetMesh) return chibiMesh.userData.sheetMesh;

    // ขนาด 2.65x2.65 เพื่อให้ตัวละครจิบิในช่อง 64x64 มีสัดส่วนเท่ากับตัวข้อต่อเดิม
    const geo = new THREE.PlaneGeometry(2.65, 2.65);
    // เลื่อนแกนให้ปลายเท้า (y=58/64) แตะพื้น y=0 พอดี
    geo.translate(0, 1.12, 0);

    const mat = new THREE.MeshStandardMaterial({
      map: null,
      alphaTest: 0.45,
      transparent: false,
      side: THREE.DoubleSide,
      roughness: 0.72,
      metalness: 0.1,
      emissive: new THREE.Color('#2c2014'),
      emissiveIntensity: 0.08,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -0.14;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.visible = false;
    mesh.customDepthMaterial = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: null,
      alphaTest: 0.45,
    });

    chibiMesh.add(mesh);
    chibiMesh.userData.sheetMesh = mesh;
    chibiMesh.userData.sheetState = { animTime: 0, lastAnim: '' };
    return mesh;
  }

  function getDirKey(hero) {
    const ang = typeof hero.facingAngle === 'number' ? hero.facingAngle : 0;
    const dx = Math.sin(ang), dz = Math.cos(ang);
    if (Math.abs(dx) > Math.abs(dz)) return dx < 0 ? 'left' : 'right';
    return dz < 0 ? 'up' : 'down';
  }

  function update(dt, elapsed, hero, chibiMesh) {
    if (!hero || !chibiMesh || !chibiMesh.userData || !chibiMesh.userData.rig) return;

    const rig = chibiMesh.userData.rig;
    const entry = loadSheetFor(hero.classId || 'time_traveler', hero.tier2Id || null);
    const sheetMesh = ensureSheetMesh(chibiMesh);

    // ถ้ายังไม่มีไฟล์ .png ให้แสดงตัวละครข้อต่อเดิมตามปกติ
    if (entry.status !== 'ready' || !entry.tex) {
      sheetMesh.visible = false;
      rig.puppetPivot.visible = true;
      return;
    }

    // พบไฟล์ .png แล้ว -> ซ่อนข้อต่อเดิมแล้วแสดง Sprite Sheet แทน
    rig.puppetPivot.visible = false;
    sheetMesh.visible = true;

    if (sheetMesh.material.map !== entry.tex) {
      sheetMesh.material.map = entry.tex;
      sheetMesh.material.needsUpdate = true;
      sheetMesh.customDepthMaterial.map = entry.tex;
      sheetMesh.customDepthMaterial.needsUpdate = true;
    }

    const st = chibiMesh.userData.sheetState;
    const dir = getDirKey(hero);
    const isDashing = (hero.dashTimer || 0) > 0;
    const isAttacking = Boolean(rig.attackActive);
    const isSitting = Boolean(hero.isSitting);

    let row = 0;
    let frame = 0;
    let flipX = 1;

    if (entry.cols === 8 && entry.rows === 8) {
      // โหมด Pro 8x8 จาก sprite_studio.html
      let animKey = 'idle';
      if (isDashing) {
        animKey = 'dash';
        flipX = Math.sin(hero.facingAngle || 0) < -0.05 ? -1 : 1;
      } else if (isAttacking) {
        animKey = 'attack';
        flipX = Math.sin(rig.lastAttackAngle || hero.facingAngle || 0) < -0.05 ? -1 : 1;
      } else if (isSitting) {
        animKey = 'sit';
      } else if (hero.isMoving) {
        animKey = `walk_${dir}`;
      } else {
        animKey = dir === 'down' ? 'idle' : `walk_${dir}`;
      }

      if (st.lastAnim !== animKey) {
        st.lastAnim = animKey;
        st.animTime = 0;
      }
      st.animTime += dt;

      const def = ANIM_8X8[animKey] || ANIM_8X8.idle;
      row = def.row;

      if (!hero.isMoving && !isDashing && !isAttacking && !isSitting && dir !== 'down') {
        frame = 0; // ยืนนิ่งหันซ้าย/ขวา/ขึ้น
      } else if (isAttacking) {
        const t = Math.min(0.999, (rig.attackElapsed || 0) / Math.max(0.05, rig.attackDuration || 0.34));
        const step = rig.attackComboStep || 0;
        // แบ่ง 8 เฟรมของแถว Attack เป็น 3 คอมโบ: Hit1(0..2), Hit2(3..4), Finisher(5..7)
        if (step === 0) frame = Math.min(2, Math.floor(t * 3));
        else if (step === 1) frame = 3 + Math.min(1, Math.floor(t * 2));
        else frame = 5 + Math.min(2, Math.floor(t * 3));
      } else {
        const speedMul = (hero.isMoving && Math.hypot(hero.vx || 0, hero.vz || 0) > (hero.speed || 4.8) * 1.15) ? 1.35 : 1.0;
        frame = Math.floor(st.animTime * def.fps * speedMul) % def.frames;
      }
    } else {
      // โหมด 4x4 มาตรฐาน (Row 0: Down, 1: Left, 2: Right, 3: Up)
      row = dir === 'down' ? 0 : dir === 'left' ? 1 : dir === 'right' ? 2 : 3;
      if (hero.isMoving || isDashing) {
        st.animTime += dt;
        frame = Math.floor(st.animTime * 9) % entry.cols;
      } else {
        frame = 0;
      }
    }

    // อัปเดต UV ตัดเฉพาะช่อง (frame, row)
    entry.tex.offset.x = frame / entry.cols;
    entry.tex.offset.y = (entry.rows - 1 - row) / entry.rows;
    sheetMesh.scale.x = flipX;
  }

  return { update };
})();