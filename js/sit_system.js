/**
 * =========================================================================
 * MODULE: SITTING & RELAXATION SYSTEM (js/sit_system.js — V2 GROUNDED FIX)
 * - แก้ตัวละครลอยเหนือเก้าอี้/ขอนไม้/ม้านั่ง ให้ก้นแนบผิวที่นั่งและเท้าหย่อนลงพอดีพื้น
 * - กด [X] นั่งพื้นตรงไหนก็ได้ / กด [F] หรือ [X] ใกล้ที่นั่งเพื่อขึ้นนั่งพอดีจุด
 * - เพิ่มกรอบชนโต๊ะเบียร์หน้าโรงเตี๊ยม + ม้านั่งลานตลาด/ลานประลอง + ขอนไม้ในป่า
 * =========================================================================
 */
window.SitSystem = (() => {
  let seats = [];
  let extraCircleColliders = [];
  let emotePool = [];
  let emoteTimer = 0;
  let sitBlend = 0;
  let wasSittingActive = false;
  let activeSeat = null;
  let emoteTexList = [];

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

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

  function createEmoteTextures() {
    const zzz = makePixelTex(16, 16, (g) => {
      g.clearRect(0, 0, 16, 16);
      g.fillStyle = '#bae6fd';
      g.fillRect(3, 3, 6, 1); g.fillRect(7, 4, 2, 1); g.fillRect(6, 5, 2, 1);
      g.fillRect(5, 6, 2, 1); g.fillRect(4, 7, 2, 1); g.fillRect(3, 8, 6, 1);
      g.fillStyle = '#fde68a';
      g.fillRect(10, 9, 4, 1); g.fillRect(12, 10, 1, 1); g.fillRect(11, 11, 1, 1); g.fillRect(10, 12, 4, 1);
    });

    const note = makePixelTex(16, 16, (g) => {
      g.clearRect(0, 0, 16, 16);
      g.fillStyle = '#fde047';
      g.fillRect(4, 10, 4, 3); g.fillRect(7, 3, 2, 9); g.fillRect(7, 3, 5, 2); g.fillRect(11, 5, 2, 2);
      g.fillStyle = '#ffffff';
      g.fillRect(5, 11, 1, 1);
    });

    const sparkle = makePixelTex(16, 16, (g) => {
      g.clearRect(0, 0, 16, 16);
      g.fillStyle = '#6ee7b7';
      g.fillRect(7, 2, 2, 12); g.fillRect(2, 7, 12, 2);
      g.fillStyle = '#ffffff';
      g.fillRect(7, 7, 2, 2);
    });

    return [zzz, note, sparkle];
  }

  function addBox(parent, w, h, d, x, y, z, mat) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  /** สร้างม้านั่งไม้/หินพร้อมลงทะเบียนจุดนั่งให้ขยับพ้นพนักพิงพอดี */
  function buildBench(parent, cfg, woodMat, darkMat, stoneMat) {
    const { x, y, z, rotY = 0, isStone = false, name = 'ม้านั่งพักผ่อน' } = cfg;
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    grp.rotation.y = rotY;

    const topMat = isStone ? stoneMat : woodMat;

    addBox(grp, 2.2, 0.14, 0.72, 0, 0.44, 0, topMat);
    addBox(grp, 0.24, 0.42, 0.62, -0.82, 0.21, 0, darkMat);
    addBox(grp, 0.24, 0.42, 0.62,  0.82, 0.21, 0, darkMat);

    if (!isStone) {
      addBox(grp, 0.12, 0.56, 0.12, -0.86, 0.72, -0.28, darkMat);
      addBox(grp, 0.12, 0.56, 0.12,  0.86, 0.72, -0.28, darkMat);
      addBox(grp, 2.15, 0.24, 0.10, 0, 0.84, -0.30, topMat);
    }

    parent.add(grp);

    const fwdOffset = isStone ? 0.0 : 0.08;
    seats.push({
      id: `bench_${x}_${z}`,
      name,
      tag: isStone ? 'SANCTUM BENCH' : 'WOODEN BENCH',
      x: x + Math.sin(rotY) * fwdOffset,
      y,
      z: z + Math.cos(rotY) * fwdOffset,
      torsoSitY: 0.45, // ผิวหน้าม้านั่งสูง 0.51m -> วางชายเสื้อ/สะโพกแนบพอดี
      facingAngle: rotY,
      toast: `นั่งพักผ่อนบน${name} (กด [WASD] หรือ [X] เพื่อลุก)`,
    });
  }

  function init(scene) {
    seats = [];
    extraCircleColliders = [];
    emotePool = [];
    activeSeat = null;
    sitBlend = 0;
    wasSittingActive = false;

    if (!scene) return;

    emoteTexList = createEmoteTextures();

    const grp = new THREE.Group();
    grp.name = 'sit_system_props';
    scene.add(grp);

    const woodMat  = new THREE.MeshStandardMaterial({ color: 0x6b4020, roughness: 0.88 });
    const darkMat  = new THREE.MeshStandardMaterial({ color: 0x382010, roughness: 0.94 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x8d7658, roughness: 0.86 });

    // 1. เก้าอี้สตูลรอบโต๊ะเบียร์หน้าโรงเตี๊ยม (ผิวหน้าสูง 0.49m -> torsoSitY = 0.43)
    const tavernTables = [
      { cx: -19.2, y: 2.8, cz: 7.6,  label: 'โต๊ะเบียร์ลานใต้โรงเตี๊ยม' },
      { cx: -20.0, y: 2.8, cz: -9.6, label: 'โต๊ะเบียร์ลานเหนือโรงเตี๊ยม' },
    ];
    const stoolOffsets = [
      [-1.05,  0.15],
      [ 1.02, -0.25],
      [ 0.05,  1.05],
    ];
    tavernTables.forEach((tb, tIdx) => {
      extraCircleColliders.push({ x: tb.cx, z: tb.cz, r: 0.82, y: tb.y });

      stoolOffsets.forEach(([ox, oz], sIdx) => {
        const sx = tb.cx + ox;
        const sz = tb.cz + oz;
        seats.push({
          id: `tavern_stool_${tIdx}_${sIdx}`,
          name: tb.label,
          tag: 'TAVERN STOOL',
          x: sx,
          y: tb.y,
          z: sz,
          torsoSitY: 0.43,
          facingAngle: Math.atan2(tb.cx - sx, tb.cz - sz),
          toast: `นั่งจิบเครื่องดื่มที่${tb.label} 🍺`,
        });
      });
    });

    // 2. ขอนไม้นั่งพักรอบกองไฟโอเอซิสทิศใต้ (ผิวหน้าสูง 0.48m -> torsoSitY = 0.40)
    seats.push(
      {
        id: 'oasis_log_south',
        name: 'ขอนไม้ริมกองไฟโอเอซิส',
        tag: 'CAMPFIRE LOG',
        x: -12.4, y: 0.0, z: 21.15,
        torsoSitY: 0.40,
        facingAngle: Math.atan2(0.4, -1.95),
        toast: 'นั่งผิงไฟอุ่นๆ ริมบึงโอเอซิส 🔥',
      },
      {
        id: 'oasis_log_west',
        name: 'ขอนไม้ริมกองไฟโอเอซิส',
        tag: 'CAMPFIRE LOG',
        x: -14.1, y: 0.0, z: 18.9,
        torsoSitY: 0.40,
        facingAngle: Math.atan2(2.1, 0.3),
        toast: 'นั่งผิงไฟอุ่นๆ ริมบึงโอเอซิส 🔥',
      }
    );

    // 3. ม้านั่งลานตลาดกลาง + ม้านั่งหินลานประลองทิศเหนือ + ขอนไม้แคมป์ป่า
    buildBench(grp, { x: -5.4, y: 1.6, z: 4.5,  rotY: Math.PI * 0.5,  isStone: false, name: 'ม้านั่งตลาดกลาง' }, woodMat, darkMat, stoneMat);
    buildBench(grp, { x:  5.4, y: 1.6, z: 4.5,  rotY: -Math.PI * 0.5, isStone: false, name: 'ม้านั่งตลาดกลาง' }, woodMat, darkMat, stoneMat);

    buildBench(grp, { x: -17.5, y: 3.2, z: -22.2, rotY: Math.PI * 0.5,  isStone: true, name: 'ม้านั่งหินวิหารโบราณ' }, woodMat, darkMat, stoneMat);
    buildBench(grp, { x:  17.5, y: 3.2, z: -22.2, rotY: -Math.PI * 0.5, isStone: true, name: 'ม้านั่งหินวิหารโบราณ' }, woodMat, darkMat, stoneMat);

    if (window.BiomeForest) {
      const logMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 2.0, 7), woodMat);
      logMesh.rotation.z = Math.PI * 0.5;
      logMesh.rotation.y = -0.35;
      logMesh.position.set(17.4, 0.24, 44.6);
      logMesh.castShadow = true;
      grp.add(logMesh);

      seats.push({
        id: 'forest_outpost_log',
        name: 'ขอนไม้แคมป์พรานป่า',
        tag: 'RANGER LOG',
        x: 17.4, y: 0.0, z: 44.6,
        torsoSitY: 0.40,
        facingAngle: Math.atan2(18.2 - 17.4, 42.5 - 44.6),
        toast: 'นั่งพักฟังเสียงป่าที่แคมป์พรานลาดตระเวน 🌲',
      });
    }

    // 4. พูลไอคอนลอยเวลาพักผ่อน (Zzz / ♪ / ✦)
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: emoteTexList[i % emoteTexList.length],
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }));
      sp.scale.set(0.45, 0.45, 1);
      sp.visible = false;
      scene.add(sp);
      emotePool.push({ sp, life: 0, maxLife: 1.5, vx: 0, vy: 0.65 });
    }
  }

  function findNearestSeat(hero, maxDist = 2.15) {
    if (!hero) return null;
    let best = null;
    let bestD = maxDist;
    for (let i = 0; i < seats.length; i++) {
      const s = seats[i];
      if (Math.abs((hero.y || 0) - s.y) > 0.9) continue;
      const d = Math.hypot(hero.x - s.x, hero.z - s.z);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }

  function getSeatPrompt(hero) {
    if (!hero || hero.isSitting) return null;
    const seat = findNearestSeat(hero, 2.05);
    if (!seat) return null;
    return {
      type: 'seat',
      seat,
      tag: seat.tag,
      label: `กด [F] หรือ [X] นั่งบน${seat.name}`,
      accent: '#6ee7b7',
      x: seat.x,
      y: seat.y,
      z: seat.z,
    };
  }

  function sitOnSeat(hero, seat) {
    if (!hero) return null;
    hero.isSitting = true;
    hero.moveTarget = null;
    hero.vx = 0;
    hero.vz = 0;
    hero.isMoving = false;
    activeSeat = seat || null;

    if (seat) {
      hero.x = seat.x;
      hero.y = seat.y;
      hero.z = seat.z;
      hero.facingAngle = seat.facingAngle;
      hero.facingX = Math.sin(seat.facingAngle);
      hero.facingZ = Math.cos(seat.facingAngle);
      return seat.toast;
    }
    return 'นั่งพักผ่อนบนพื้น (กด [WASD] หรือ [X] เพื่อลุกขึ้น)';
  }

  function standUp(hero) {
    if (!hero || !hero.isSitting) return false;
    hero.isSitting = false;
    activeSeat = null;
    return true;
  }

  function toggleSit(hero) {
    if (!hero) return null;
    if (hero.isSitting) {
      standUp(hero);
      return 'ลุกขึ้นพร้อมออกเดินทางต่อ!';
    }
    const nearSeat = findNearestSeat(hero, 2.2);
    return sitOnSeat(hero, nearSeat);
  }

  function resolveExtraCollision(hero) {
    if (!hero || hero.isSitting) return;
    const r = hero.r || 0.45;
    for (let i = 0; i < extraCircleColliders.length; i++) {
      const c = extraCircleColliders[i];
      if (Math.abs((hero.y || 0) - c.y) > 0.9) continue;
      const dx = hero.x - c.x;
      const dz = hero.z - c.z;
      const minD = r + c.r;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD) {
        const d = Math.sqrt(dSq) || 0.0001;
        const push = minD - d;
        hero.x += (dx / d) * push;
        hero.z += (dz / d) * push;
      }
    }
  }

  function spawnRelaxEmote(hero) {
    for (let i = 0; i < emotePool.length; i++) {
      const e = emotePool[i];
      if (e.life <= 0) {
        e.life = e.maxLife;
        e.sp.visible = true;
        e.sp.material.map = emoteTexList[Math.floor(Math.random() * emoteTexList.length)];
        const headLift = activeSeat ? 1.85 : 1.55;
        e.sp.position.set(
          hero.x + (Math.random() - 0.5) * 0.55,
          hero.y + headLift,
          hero.z + 0.15
        );
        e.vx = (Math.random() - 0.5) * 0.25;
        e.vy = 0.58 + Math.random() * 0.22;
        break;
      }
    }
  }

  function update(dt, elapsed, hero, chibiMesh) {
    if (!hero || !chibiMesh) return;

    const targetBlend = hero.isSitting ? 1.0 : 0.0;
    sitBlend += (targetBlend - sitBlend) * (1 - Math.exp(-12 * dt));
    if (sitBlend < 0.004) sitBlend = 0;

    // ไอคอนลอยเวลาพักผ่อน
    if (hero.isSitting) {
      emoteTimer -= dt;
      if (emoteTimer <= 0) {
        spawnRelaxEmote(hero);
        emoteTimer = 1.15 + Math.random() * 0.65;
      }
    }
    for (let i = 0; i < emotePool.length; i++) {
      const e = emotePool[i];
      if (e.life > 0) {
        e.life -= dt;
        if (e.life <= 0) {
          e.sp.visible = false;
          continue;
        }
        const u = 1 - e.life / e.maxLife;
        e.sp.position.x += e.vx * dt + Math.sin(elapsed * 4 + i) * 0.12 * dt;
        e.sp.position.y += e.vy * dt;
        const sc = 0.36 + Math.sin(u * Math.PI) * 0.24;
        e.sp.scale.set(sc, sc, 1);
        e.sp.material.opacity = Math.sin(u * Math.PI) * 0.92;
      }
    }

    const rig = chibiMesh.userData && chibiMesh.userData.rig;
    if (!rig) return;

    // รีเซ็ตมุมเอียงขา rotation.x กลับเป็น 0 เสมอเมื่อลุกขึ้นยืนสมบูรณ์
    if (sitBlend <= 0) {
      if (wasSittingActive) {
        rig.leftLegPivot.rotation.x = 0;
        rig.rightLegPivot.rotation.x = 0;
        wasSittingActive = false;
      }
      return;
    }
    wasSittingActive = true;

    const b = sitBlend;
    const onFurniture = Boolean(activeSeat);
    const dir = rig.currentDir;
    const isSide = (dir === 1 || dir === 2);
    const calmBreath = Math.sin(elapsed * 2.0);
    const footDangle = onFurniture ? Math.sin(elapsed * 2.6) * 0.09 : 0;

    // คงตำแหน่งฐาน root ที่ hero.y เสมอ (ไม่ยก root ลอยขึ้น!) แล้วปรับความสูงสะโพกให้แนบผิวที่นั่งจริง
    chibiMesh.position.y = hero.y;

    const baseTorsoY = onFurniture ? (activeSeat.torsoSitY || 0.43) : 0.16;
    const targetTorsoY = baseTorsoY + calmBreath * 0.014;
    const targetLegY   = baseTorsoY + 0.02;
    const targetHeadY  = 0.74 + Math.sin(elapsed * 2.0 - 0.4) * 0.015;

    rig.torsoPivot.position.y = lerp(rig.torsoPivot.position.y, targetTorsoY, b);
    rig.torsoPivot.scale.set(
      lerp(rig.torsoPivot.scale.x, 1.05 - calmBreath * 0.01, b),
      lerp(rig.torsoPivot.scale.y, 0.94 + calmBreath * 0.014, b),
      1
    );
    rig.headPivot.position.y = lerp(rig.headPivot.position.y, targetHeadY, b);
    rig.headPivot.rotation.z = lerp(rig.headPivot.rotation.z, Math.sin(elapsed * 1.1) * 0.05, b);

    // จัดท่าขาให้หย่อนลงข้างขอบเก้าอี้/ขอนไม้ หรือเหยียดแนบพื้น (ไม่ลอยชี้ฟ้า)
    rig.leftLegPivot.position.y  = lerp(rig.leftLegPivot.position.y,  targetLegY, b);
    rig.rightLegPivot.position.y = lerp(rig.rightLegPivot.position.y, targetLegY, b);

    if (isSide) {
      const legFwdZ = onFurniture ? 0.48 : 1.16;
      rig.leftLegPivot.rotation.z  = lerp(rig.leftLegPivot.rotation.z,  legFwdZ - 0.08 + footDangle, b);
      rig.rightLegPivot.rotation.z = lerp(rig.rightLegPivot.rotation.z, legFwdZ + 0.08 - footDangle, b);
      rig.leftLegPivot.rotation.x  = lerp(rig.leftLegPivot.rotation.x,  0, b);
      rig.rightLegPivot.rotation.x = lerp(rig.rightLegPivot.rotation.x, 0, b);
    } else {
      const splayZ = onFurniture ? 0.18 : 0.62;
      const tiltX  = (dir === 3 ? 1 : -1) * (onFurniture ? 0.45 : 0.62);
      rig.leftLegPivot.rotation.z  = lerp(rig.leftLegPivot.rotation.z,  -splayZ + footDangle * 0.5, b);
      rig.rightLegPivot.rotation.z = lerp(rig.rightLegPivot.rotation.z,  splayZ - footDangle * 0.5, b);
      rig.leftLegPivot.rotation.x  = lerp(rig.leftLegPivot.rotation.x,  tiltX, b);
      rig.rightLegPivot.rotation.x = lerp(rig.rightLegPivot.rotation.x, tiltX, b);
    }

    // แขน อาวุธ และผ้าคลุมในท่าพักผ่อน
    rig.leftArmPivot.rotation.z  = lerp(rig.leftArmPivot.rotation.z,  isSide ? 0.24 : 0.20, b);
    rig.rightArmPivot.rotation.z = lerp(rig.rightArmPivot.rotation.z, isSide ? 0.14 : -0.18, b);
    rig.weaponPivot.rotation.z   = lerp(rig.weaponPivot.rotation.z,   isSide ? -0.32 : 0.06, b);
    rig.capePivot.rotation.z     = lerp(rig.capePivot.rotation.z,     isSide ? -0.20 : 0, b);
    rig.capePivot.rotation.x     = lerp(rig.capePivot.rotation.x,     0.20, b);

    const shScale = onFurniture ? 0.88 : 1.14;
    rig.shadowMesh.scale.set(
      lerp(rig.shadowMesh.scale.x, shScale, b),
      lerp(rig.shadowMesh.scale.y, shScale, b),
      1
    );
  }

  return {
    init,
    toggleSit,
    sitOnSeat,
    standUp,
    getSeatPrompt,
    resolveExtraCollision,
    update,
  };
})();