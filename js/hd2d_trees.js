/**
 * =========================================================================
 * MODULE: HD-2D LAYERED PIXEL-ART TREES & ORGANIC TRUNKS (js/hd2d_trees.js V2.2)
 * - ลำต้น 7 เหลี่ยมบิดโค้งธรรมชาติ โคนผาย ปลายเรียว (ไม่กลมทื่อเป็นท่อ ไม่เหลี่ยมเป็นกล่อง)
 * - รากแขนงและกิ่งไม้ทรงเรียว 5 เหลี่ยม แผ่จมลงดินเนียนๆ
 * - พุ่มใบไม้พิกเซลขอบหยัก 7 ชั้น + พลิ้วตามลม (60 FPS)
 * =========================================================================
 */
window.HD2DTrees = (() => {
  let swayGroups = [];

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

  /** 1. วาดช่อใบไม้พิกเซลขอบหยัก 32x32 */
  function createLeafClusterTex(palette, seed = 1) {
    return makePixelTex(32, 32, (g) => {
      g.clearRect(0, 0, 32, 32);
      let s = seed * 9301 + 49297;
      const rand = () => {
        s = (s * 9301 + 49297) % 233280;
        return s / 233280;
      };

      const puffs = [];
      for (let i = 0; i < 18; i++) {
        const ang = (i / 18) * Math.PI * 2 + rand() * 0.4;
        const dist = 3 + rand() * 7.5;
        const px = 16 + Math.cos(ang) * dist;
        const py = 16 + Math.sin(ang) * dist * 0.82;
        const r = 3.2 + rand() * 3.4;
        puffs.push({ x: px, y: py, r });
      }
      puffs.push({ x: 16, y: 15, r: 7.5 }, { x: 13, y: 17, r: 5.5 }, { x: 19, y: 17, r: 5.5 });

      g.fillStyle = palette.outline;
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
            if (Math.hypot(x - puffs[i].x, y - puffs[i].y) <= puffs[i].r - 0.85) {
              inside = true;
              break;
            }
          }
          if (!inside) continue;

          const lightScore = (32 - y) * 0.65 + (32 - x) * 0.35 + (rand() - 0.5) * 6;
          if (lightScore > 22.5) g.fillStyle = palette.hi;
          else if (lightScore > 16.5) g.fillStyle = palette.mid;
          else if (lightScore > 11.0) g.fillStyle = palette.dark;
          else g.fillStyle = palette.deep;

          g.fillRect(x, y, 1, 1);
        }
      }
    });
  }

  /** 2. วาดเท็กซ์เจอร์เปลือกไม้พิกเซลมีร่องลึก ตาไม้ และมอสเกาะโคนต้น (32x32) */
  function createPixelBarkTex(withMoss = true) {
    return makePixelTex(32, 32, (g) => {
      let s = (withMoss ? 73 : 41) * 9301 + 49297;
      const rand = () => {
        s = (s * 9301 + 49297) % 233280;
        return s / 233280;
      };

      g.fillStyle = '#4a3121';
      g.fillRect(0, 0, 32, 32);

      const shades = ['#382317', '#5c3e2b', '#6b4933', '#2e1c12'];
      for (let x = 0; x < 32; x++) {
        const isGroove = (x % 5 === 0) || (x % 7 === 3);
        for (let y = 0; y < 32; y++) {
          if (isGroove && rand() < 0.78) {
            g.fillStyle = '#291910';
          } else {
            const n = rand();
            g.fillStyle = n < 0.25 ? shades[0] : n < 0.62 ? '#4a3121' : n < 0.88 ? shades[1] : shades[2];
          }
          g.fillRect(x, y, 1, 1);
        }
      }

      g.fillStyle = '#24150d';
      g.fillRect(10, 12, 4, 5);
      g.fillStyle = '#6b4933';
      g.fillRect(11, 13, 2, 3);

      if (withMoss) {
        for (let x = 0; x < 32; x++) {
          const mossH = 4 + Math.floor(Math.sin(x * 0.45) * 2.5 + rand() * 3.5);
          for (let y = 31; y >= 32 - mossH; y--) {
            if (rand() < 0.85) {
              g.fillStyle = y > 29 ? '#264616' : (rand() < 0.5 ? '#3d6b1e' : '#588c29');
              g.fillRect(x, y, 1, 1);
            }
          }
        }
      }
    });
  }

  /** 3. พุ่มเถาวัลย์ห้อยใต้กิ่งไม้ */
  function createVineTex() {
    return makePixelTex(16, 24, (g) => {
      g.clearRect(0, 0, 16, 24);
      const strands = [[4, 18], [9, 22], [13, 14]];
      strands.forEach(([sx, len]) => {
        for (let y = 0; y < len; y++) {
          const ox = Math.round(Math.sin(y * 0.55) * 0.8);
          g.fillStyle = y % 3 === 0 ? '#4d7c0f' : '#1e3a12';
          g.fillRect(sx + ox, y, 2, 1);
          if (y % 4 === 2) {
            g.fillStyle = '#65a30d';
            g.fillRect(sx + ox + (y % 8 === 2 ? -1 : 2), y, 1, 1);
          }
        }
      });
    });
  }

  /** สร้าง Geometry ลำต้น 7 เหลี่ยมบิดโค้งธรรมชาติ (โคนผาย ปลายเรียว มีร่องเปลือก) */
  function createGnarledTrunkGeo() {
    const geo = new THREE.CylinderGeometry(0.36, 0.56, 1.0, 7, 5, false);
    geo.translate(0, 0.5, 0); // ให้ฐานอยู่ที่ y = 0

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      const y = pos.getY(i); // 0 .. 1
      let z = pos.getZ(i);

      // โคนต้นผายออกเป็นพูพอนเล็กน้อย
      const flare = y < 0.25 ? 1.0 + (0.25 - y) * 0.95 : 1.0;
      const ang = Math.atan2(z, x);
      const rib = 1.0 + Math.sin(ang * 4.0 + y * 2.2) * 0.08;

      // บิดโค้งลำต้นเบาๆ ให้ดูเป็นธรรมชาติ ไม่ตรงทื่อ
      const bendX = Math.sin(y * Math.PI) * 0.08;
      const bendZ = Math.cos(y * Math.PI * 0.8) * 0.04 - 0.04;

      pos.setXYZ(i, x * flare * rib + bendX, y, z * flare * rib + bendZ);
    }
    geo.computeVertexNormals();
    return geo;
  }

  function isGreenishMaterial(mat) {
    if (!mat) return false;
    if (mat.color) {
      const c = mat.color;
      if (c.g > c.r * 1.08 && c.g > c.b * 1.12 && c.g > 0.14) return true;
    }
    if (mat.map && mat.map.image && mat.map.image.getContext) {
      try {
        const img = mat.map.image;
        const ctx = img.getContext('2d');
        const d = ctx.getImageData(Math.floor(img.width * 0.5), Math.floor(img.height * 0.5), 1, 1).data;
        if (d[1] > d[0] * 1.1 && d[1] > d[2] * 1.1) return true;
      } catch (e) { /* ignore */ }
    }
    return false;
  }

  function isBrownishMaterial(mat) {
    if (!mat) return false;
    if (mat.color) {
      const c = mat.color;
      if (c.r > c.b * 1.25 && c.r >= c.g * 0.95 && c.r > 0.12 && c.r < 0.72) return true;
    }
    if (mat.map && mat.map.image && mat.map.image.getContext) {
      try {
        const img = mat.map.image;
        const ctx = img.getContext('2d');
        const d = ctx.getImageData(Math.floor(img.width * 0.5), Math.floor(img.height * 0.5), 1, 1).data;
        if (d[0] > d[2] + 18 && d[0] >= d[1] - 5 && d[0] < 185) return true;
      } catch (e) { /* ignore */ }
    }
    return false;
  }

  function isRoundCanopyMesh(obj) {
    if (!obj.isMesh || !obj.geometry || !obj.visible) return false;
    if (obj.userData && obj.userData.isHD2DTreePart) return false;

    const gType = obj.geometry.type || '';
    const isRoundGeo = (
      gType === 'SphereGeometry' ||
      gType === 'IcosahedronGeometry' ||
      gType === 'DodecahedronGeometry' ||
      gType === 'ConeGeometry'
    );
    if (!isRoundGeo) return false;

    obj.geometry.computeBoundingSphere();
    const bs = obj.geometry.boundingSphere;
    if (!bs) return false;
    const maxScale = Math.max(obj.scale.x, obj.scale.y, obj.scale.z);
    const worldRadius = bs.radius * maxScale;
    if (worldRadius < 0.75 || worldRadius > 9.5) return false;

    const wp = new THREE.Vector3();
    obj.getWorldPosition(wp);
    if (wp.y < 1.3) return false;

    return isGreenishMaterial(obj.material);
  }

  function isRoundTrunkMesh(obj) {
    if (!obj.isMesh || !obj.geometry || !obj.visible) return false;
    if (obj.userData && obj.userData.isHD2DTreePart) return false;
    if (obj.geometry.type !== 'CylinderGeometry') return false;

    obj.geometry.computeBoundingBox();
    if (!obj.geometry.boundingBox) return false;
    const box = new THREE.Box3().copy(obj.geometry.boundingBox).applyMatrix4(obj.matrixWorld);
    const size = new THREE.Vector3();
    box.getSize(size);

    const width = Math.max(size.x, size.z);
    if (size.y < 1.8 || size.y < width * 1.15) return false;
    if (width < 0.32 || width > 4.2) return false;

    const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    return isBrownishMaterial(mat);
  }

  function init(scene) {
    swayGroups = [];
    if (!scene) return;

    scene.updateMatrixWorld(true);

    const texSunlit = createLeafClusterTex({
      outline: '#0d1f0c', deep: '#173814', dark: '#28591c', mid: '#4b8a24', hi: '#a3c938',
    }, 1);
    const texMid = createLeafClusterTex({
      outline: '#0a1a0b', deep: '#143015', dark: '#1f4d1d', mid: '#387624', hi: '#7cb32b',
    }, 2);
    const texDeep = createLeafClusterTex({
      outline: '#081409', deep: '#102612', dark: '#1a3d1a', mid: '#2d6122', hi: '#5a9428',
    }, 3);
    const vineTex = createVineTex();

    const barkLowerTex = createPixelBarkTex(true);
    const barkUpperTex = createPixelBarkTex(false);
    barkLowerTex.wrapS = THREE.RepeatWrapping;
    barkLowerTex.wrapT = THREE.ClampToEdgeWrapping;
    barkUpperTex.wrapS = THREE.RepeatWrapping;
    barkUpperTex.wrapT = THREE.RepeatWrapping;

    const barkLowerMat = new THREE.MeshStandardMaterial({ map: barkLowerTex, roughness: 0.94, metalness: 0.0 });
    const barkUpperMat = new THREE.MeshStandardMaterial({ map: barkUpperTex, roughness: 0.94, metalness: 0.0 });

    const makeLeafMat = (tex) => new THREE.MeshStandardMaterial({
      map: tex,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.88,
      metalness: 0.02,
    });

    const matSunlit = makeLeafMat(texSunlit);
    const matMid = makeLeafMat(texMid);
    const matDeep = makeLeafMat(texDeep);
    const matVine = makeLeafMat(vineTex);

    const depthSunlit = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: texSunlit, alphaTest: 0.45 });
    const depthMid = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: texMid, alphaTest: 0.45 });
    const depthDeep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: texDeep, alphaTest: 0.45 });

    const planeGeo = new THREE.PlaneGeometry(1, 1);
    const vineGeo = new THREE.PlaneGeometry(1, 1.35);

    // Geometry ร่วมสำหรับลำต้นบิดโค้ง รากเรียว และกิ่งไม้ (เบาเครื่อง 60 FPS)
    const gnarledTrunkGeo = createGnarledTrunkGeo();
    const rootGeo = new THREE.CylinderGeometry(0.10, 0.28, 1.0, 5);
    rootGeo.rotateX(Math.PI * 0.5); // วางแนวนอนชี้ไปข้างหน้า
    const branchGeo = new THREE.CylinderGeometry(0.08, 0.22, 1.0, 5);
    branchGeo.translate(0, 0.5, 0);

    const canopyTargets = [];
    const trunkTargets = [];
    scene.traverse((obj) => {
      if (isRoundCanopyMesh(obj)) canopyTargets.push(obj);
      else if (isRoundTrunkMesh(obj)) trunkTargets.push(obj);
    });

    const upgradeRoot = new THREE.Group();
    upgradeRoot.name = 'hd2d_layered_trees';
    scene.add(upgradeRoot);

    const wp = new THREE.Vector3();
    const ws = new THREE.Vector3();
    const box = new THREE.Box3();
    const size = new THREE.Vector3();

    // 1. แทนที่ลำต้นทรงกระบอกกลม -> ลำต้น 7 เหลี่ยมบิดโค้งธรรมชาติ + รากเรียว + กิ่งแขนง
    trunkTargets.forEach((orig, idx) => {
      box.copy(orig.geometry.boundingBox).applyMatrix4(orig.matrixWorld);
      box.getSize(size);
      const cx = (box.min.x + box.max.x) * 0.5;
      const cz = (box.min.z + box.max.z) * 0.5;
      const baseY = box.min.y;
      const h = size.y;
      const w = Math.max(size.x, size.z);

      orig.visible = false;
      orig.castShadow = false;

      const trunkGrp = new THREE.Group();
      trunkGrp.position.set(cx, baseY, cz);
      trunkGrp.rotation.y = (idx * 1.15) % (Math.PI * 2);
      upgradeRoot.add(trunkGrp);

      // ลำต้นหลักบิดโค้งธรรมชาติ
      const mainTrunk = new THREE.Mesh(gnarledTrunkGeo, barkLowerMat);
      mainTrunk.userData.isHD2DTreePart = true;
      mainTrunk.scale.set(w * 0.95, h, w * 0.95);
      mainTrunk.castShadow = true;
      mainTrunk.receiveShadow = true;
      trunkGrp.add(mainTrunk);

      // รากแขนงเรียว 4 ด้าน แผ่ลาดจมลงพื้นดินเนียนๆ
      const rootAngles = [0.3, 1.85, 3.4, 5.0];
      rootAngles.forEach((ang, rIdx) => {
        const rootLen = w * (0.65 + (rIdx % 2) * 0.22);
        const root = new THREE.Mesh(rootGeo, barkLowerMat);
        root.userData.isHD2DTreePart = true;
        root.scale.set(w * 0.65, w * 0.55, rootLen);
        root.position.set(
          Math.sin(ang) * (w * 0.42),
          Math.min(0.28, h * 0.06),
          Math.cos(ang) * (w * 0.42)
        );
        root.rotation.y = ang;
        root.rotation.x = 0.28; // ลาดเอียงจมดิน
        root.castShadow = true;
        root.receiveShadow = true;
        trunkGrp.add(root);
      });

      // กิ่งแขนงเรียวด้านบน 2 กิ่งยื่นรับพุ่มใบ
      if (h > 2.6) {
        [
          { ang: 0.7, yFrac: 0.72 },
          { ang: 3.8, yFrac: 0.80 },
        ].forEach((b) => {
          const br = new THREE.Mesh(branchGeo, barkUpperMat);
          br.userData.isHD2DTreePart = true;
          br.scale.set(w * 0.75, w * 1.05, w * 0.75);
          br.position.set(
            Math.sin(b.ang) * w * 0.22,
            h * b.yFrac,
            Math.cos(b.ang) * w * 0.22
          );
          br.rotation.y = b.ang;
          br.rotation.x = 0.72;
          br.castShadow = true;
          trunkGrp.add(br);
        });
      }
    });

    // 2. แทนที่พุ่มไม้ทรงกลม/กรวย -> ช่อใบไม้พิกเซล 7 ชั้น
    canopyTargets.forEach((orig, idx) => {
      orig.getWorldPosition(wp);
      orig.getWorldScale(ws);
      const bs = orig.geometry.boundingSphere;
      const rx = bs.radius * ws.x;
      const ry = bs.radius * ws.y;
      const rz = bs.radius * ws.z;
      const baseSize = Math.max(rx, rz) * 1.45;

      orig.visible = false;
      orig.castShadow = false;

      const treeCluster = new THREE.Group();
      treeCluster.position.copy(wp);
      upgradeRoot.add(treeCluster);

      const seedAng = (idx * 1.73) % (Math.PI * 2);
      const layers = [
        { ox: -0.42, oy: -0.22, oz:  0.18, s: 1.05, mat: matDeep,   dMat: depthDeep,  rotY:  0.15 },
        { ox:  0.44, oy: -0.25, oz: -0.12, s: 1.00, mat: matDeep,   dMat: depthDeep,  rotY: -0.22 },
        { ox:  0.05, oy: -0.18, oz:  0.42, s: 1.08, mat: matMid,    dMat: depthMid,   rotY:  0.05 },
        { ox: -0.32, oy:  0.12, oz: -0.24, s: 1.02, mat: matMid,    dMat: depthMid,   rotY:  0.32 },
        { ox:  0.30, oy:  0.15, oz:  0.22, s: 0.96, mat: matMid,    dMat: depthMid,   rotY: -0.28 },
        { ox: -0.10, oy:  0.42, oz:  0.06, s: 0.92, mat: matSunlit, dMat: depthSunlit, rotY:  0.08 },
        { ox:  0.16, oy:  0.34, oz: -0.16, s: 0.80, mat: matSunlit, dMat: depthSunlit, rotY: -0.14 },
      ];

      layers.forEach((ly) => {
        const cos = Math.cos(seedAng), sin = Math.sin(seedAng);
        const lx = (ly.ox * cos - ly.oz * sin) * rx;
        const lz = (ly.ox * sin + ly.oz * cos) * rz;
        const lyPos = ly.oy * ry;

        const card = new THREE.Mesh(planeGeo, ly.mat);
        card.userData.isHD2DTreePart = true;
        card.scale.set(baseSize * ly.s, baseSize * ly.s * 0.86, 1);
        card.position.set(lx, lyPos, lz);
        card.rotation.set(-0.22, ly.rotY, 0);
        card.castShadow = true;
        card.receiveShadow = true;
        card.customDepthMaterial = ly.dMat;
        treeCluster.add(card);
      });

      if (baseSize > 2.8) {
        const v1 = new THREE.Mesh(vineGeo, matVine);
        v1.userData.isHD2DTreePart = true;
        v1.scale.setScalar(baseSize * 0.36);
        v1.position.set(-rx * 0.45, -ry * 0.62, rz * 0.28);
        v1.rotation.x = -0.12;
        treeCluster.add(v1);
      }

      swayGroups.push({
        grp: treeCluster,
        wx: wp.x,
        wz: wp.z,
        phase: idx * 1.17,
      });
    });
  }

  function update(dt, elapsed, hero) {
    if (!swayGroups.length || !hero) return;
    const hx = hero.x || 0;
    const hz = hero.z || 0;
    const cullSq = 38 * 38;

    for (let i = 0; i < swayGroups.length; i++) {
      const sg = swayGroups[i];
      const dx = sg.wx - hx;
      const dz = sg.wz - hz;
      if (dx * dx + dz * dz > cullSq) continue;

      sg.grp.rotation.z = Math.sin(elapsed * 1.35 + sg.phase) * 0.025;
      sg.grp.rotation.x = Math.cos(elapsed * 1.05 + sg.phase) * 0.015;
    }
  }

  return { init, update };
})();