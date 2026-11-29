/**
 * =========================================================================
 * MODULE: HD-2D WATER OVERHAUL (js/hd2d_water.js — V2.1)
 * อัปเกรดผิวน้ำพร้อมกันทั้ง 2 โซน:
 * 1. คลอง/บ่อน้ำโอเอซิสตรงสะพานในเมือง (z ~ 13..27) + ใบบัวและดอกบัวพิกเซล
 * 2. ลำธารมรกตในป่า (Emerald Creek Crossing: z ~ 47..59)
 * =========================================================================
 */
window.HD2DWater = (() => {
  let waterRoot = null;
  let waterBodies = [];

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

  function createDeepWaterTex(seed, palette) {
    const rand = makeRand(seed);
    return makePixelTex(64, 64, (g) => {
      g.fillStyle = palette.base;
      g.fillRect(0, 0, 64, 64);

      for (let i = 0; i < 420; i++) {
        const x = Math.floor(rand() * 64);
        const y = Math.floor(rand() * 64);
        g.fillStyle = palette.tones[Math.floor(rand() * palette.tones.length)];
        g.fillRect(x, y, rand() < 0.6 ? 3 : 2, 1);
      }

      for (let i = 0; i < 28; i++) {
        const x = Math.floor(rand() * 60);
        const y = Math.floor(rand() * 64);
        const w = 5 + Math.floor(rand() * 8);
        g.fillStyle = palette.streak;
        g.fillRect(x, y, w, 1);
      }
    });
  }

  function createWaveOverlayTex(seed) {
    const rand = makeRand(seed);
    return makePixelTex(64, 64, (g) => {
      g.clearRect(0, 0, 64, 64);

      for (let i = 0; i < 36; i++) {
        const x = Math.floor(rand() * 58);
        const y = Math.floor(rand() * 64);
        const w = 4 + Math.floor(rand() * 7);

        g.fillStyle = 'rgba(9, 42, 48, 0.36)';
        g.fillRect(x, y + 1, w, 1);

        g.fillStyle = rand() < 0.55 ? 'rgba(94, 234, 212, 0.44)' : 'rgba(153, 246, 228, 0.36)';
        g.fillRect(x, y, w, 1);
      }

      for (let i = 0; i < 14; i++) {
        const x = Math.floor(rand() * 62);
        const y = Math.floor(rand() * 64);
        g.fillStyle = 'rgba(240, 253, 250, 0.58)';
        g.fillRect(x, y, 2, 1);
      }
    });
  }

  function createShoreFoamTex() {
    const rand = makeRand(107);
    return makePixelTex(64, 16, (g) => {
      g.clearRect(0, 0, 64, 16);
      for (let x = 0; x < 64; x++) {
        const wave = Math.round(Math.sin((x / 64) * Math.PI * 4) * 2 + Math.cos((x / 64) * Math.PI * 8) * 1);
        const rimY = Math.max(2, Math.min(13, 7 + wave));

        if (rand() < 0.80) {
          g.fillStyle = 'rgba(186, 246, 232, 0.46)';
          g.fillRect(x, rimY, rand() < 0.5 ? 2 : 1, 1);
        }
        if (rand() < 0.35) {
          g.fillStyle = 'rgba(240, 253, 250, 0.40)';
          g.fillRect(x, rimY + 1, 1, 1);
        }
      }
    });
  }

  /** ใบบัวและดอกบัวพิกเซลสำหรับลอยบนน้ำโอเอซิส */
  function createLilyPadTex(hasFlower) {
    return makePixelTex(16, 16, (g) => {
      g.clearRect(0, 0, 16, 16);
      for (let y = 2; y < 14; y++) {
        for (let x = 2; x < 14; x++) {
          const dx = x - 8;
          const dy = y - 8;
          const d = Math.hypot(dx, dy);
          if (d > 5.5) continue;
          // รอยบากใบบัว
          if (dx > 1 && Math.abs(dy) < 1.2) continue;
          g.fillStyle = d > 4.4 ? '#1e4d22' : (dx + dy < 0 ? '#4d9434' : '#357326');
          g.fillRect(x, y, 1, 1);
        }
      }
      if (hasFlower) {
        g.fillStyle = '#f472b6';
        g.fillRect(6, 6, 4, 4);
        g.fillStyle = '#fbcfe8';
        g.fillRect(7, 6, 2, 2);
        g.fillStyle = '#fde047';
        g.fillRect(7, 7, 2, 2);
      }
    });
  }

  /** สุ่มเช็กหลายจุดบนเท็กซ์เจอร์เพื่อจับน้ำสีฟ้า/ฟ้าอมเขียวได้แม่นยำ 100% */
  function isBlueishWaterMat(mat) {
    if (!mat) return false;
    if (mat.color) {
      const c = mat.color;
      if (c.b > c.r * 1.12 && c.b > 0.22) return true;
    }
    if (mat.map && mat.map.image) {
      try {
        const img = mat.map.image;
        const w = img.width || 0;
        const h = img.height || 0;
        if (w > 0 && h > 0 && img.getContext) {
          const ctx = img.getContext('2d');
          let blueHits = 0;
          const samples = [0.2, 0.4, 0.6, 0.8];
          for (let sy = 0; sy < samples.length; sy++) {
            for (let sx = 0; sx < samples.length; sx++) {
              const d = ctx.getImageData(Math.floor(w * samples[sx]), Math.floor(h * samples[sy]), 1, 1).data;
              if (d[3] > 50 && d[2] > d[0] + 15 && d[2] > 80) blueHits++;
            }
          }
          if (blueHits >= 4) return true;
        }
      } catch (e) { /* ignore */ }
    }
    return false;
  }

  function createWaterBody(cx, wy, cz, width, depth, isOasis) {
    const grp = new THREE.Group();
    waterRoot.add(grp);

    const palette = isOasis
      ? { base: '#12647a', tones: ['#0e5268', '#177891', '#1f8ea6', '#146b82'], streak: '#30a9bd' }
      : { base: '#124e52', tones: ['#0f3f45', '#175e61', '#1e7373', '#145559'], streak: '#24827d' };

    const repX = Math.max(1.5, width / 5.5);
    const repZ = Math.max(1.0, depth / 4.2);

    const deepTex = createDeepWaterTex(isOasis ? 61 : 51, palette);
    deepTex.repeat.set(repX, repZ);
    const deepMat = new THREE.MeshStandardMaterial({
      map: deepTex,
      roughness: 0.24,
      metalness: 0.08,
    });
    const deepMesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), deepMat);
    deepMesh.userData.isHD2DWater = true;
    deepMesh.rotation.x = -Math.PI * 0.5;
    deepMesh.position.set(cx, wy + 0.02, cz);
    deepMesh.receiveShadow = true;
    grp.add(deepMesh);

    const waveTex = createWaveOverlayTex(isOasis ? 91 : 83);
    waveTex.repeat.set(repX * 0.85, repZ * 0.85);
    const waveMat = new THREE.MeshBasicMaterial({
      map: waveTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const waveMesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), waveMat);
    waveMesh.userData.isHD2DWater = true;
    waveMesh.rotation.x = -Math.PI * 0.5;
    waveMesh.position.set(cx, wy + 0.036, cz);
    grp.add(waveMesh);

    const foamTex = createShoreFoamTex();
    foamTex.repeat.set(Math.max(1.5, width / 6.0), 1);
    const foamMat = new THREE.MeshBasicMaterial({
      map: foamTex,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });

    const northFoam = new THREE.Mesh(new THREE.PlaneGeometry(width, 1.0), foamMat);
    northFoam.userData.isHD2DWater = true;
    northFoam.rotation.x = -Math.PI * 0.5;
    northFoam.position.set(cx, wy + 0.044, cz - depth * 0.45);
    grp.add(northFoam);

    const southFoam = new THREE.Mesh(new THREE.PlaneGeometry(width, 1.0), foamMat.clone());
    southFoam.userData.isHD2DWater = true;
    southFoam.rotation.x = -Math.PI * 0.5;
    southFoam.rotation.z = Math.PI;
    southFoam.position.set(cx, wy + 0.044, cz + depth * 0.45);
    grp.add(southFoam);

    // เติมใบบัวและดอกบัวพิกเซลบนผิวน้ำโอเอซิส
    const rand = makeRand(isOasis ? 404 : 303);
    if (isOasis) {
      const lilyMatA = new THREE.MeshStandardMaterial({
        map: createLilyPadTex(false), alphaTest: 0.45, roughness: 0.85,
      });
      const lilyMatB = new THREE.MeshStandardMaterial({
        map: createLilyPadTex(true), alphaTest: 0.45, roughness: 0.85,
      });
      const lilyGeo = new THREE.PlaneGeometry(0.85, 0.85);
      const lilyCount = Math.min(10, Math.max(4, Math.round((width * depth) / 14)));
      for (let i = 0; i < lilyCount; i++) {
        const lx = cx + (rand() - 0.5) * Math.max(1, width - 2.2);
        const lz = cz + (rand() - 0.5) * Math.max(1, depth - 1.8);
        // เว้นช่วงใต้สะพานกลาง (x ราว -3..3)
        if (Math.abs(lx) < 3.2) continue;
        const pad = new THREE.Mesh(lilyGeo, i % 3 === 0 ? lilyMatB : lilyMatA);
        pad.userData.isHD2DWater = true;
        pad.rotation.x = -Math.PI * 0.5;
        pad.rotation.z = rand() * Math.PI * 2;
        pad.scale.setScalar(0.8 + rand() * 0.45);
        pad.position.set(lx, wy + 0.052, lz);
        grp.add(pad);
      }
    }

    // ประกายแสงระยิบระยับบนผิวน้ำ
    const sparkCount = Math.min(36, Math.max(10, Math.round((width * depth) / 10)));
    const sparkGeo = new THREE.PlaneGeometry(0.28, 0.08);
    const sparkles = [];

    for (let i = 0; i < sparkCount; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfef9c3,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const m = new THREE.Mesh(sparkGeo, mat);
      m.userData.isHD2DWater = true;
      m.rotation.x = -Math.PI * 0.5;
      const ox = (rand() - 0.5) * Math.max(1, width - 1.2);
      const oz = (rand() - 0.5) * Math.max(1, depth - 1.2);
      m.position.set(cx + ox, wy + 0.055, cz + oz);
      grp.add(m);
      sparkles.push({
        mesh: m, mat, ox, oz,
        speed: (isOasis ? 0.35 : 0.65) + rand() * 0.45,
        phase: rand() * Math.PI * 2,
      });
    }

    waterBodies.push({
      cx, cz, width, depth,
      deepTex, waveTex, waveMat, sparkles,
      flowSpeed: isOasis ? 0.014 : 0.022,
      waveSpeed: isOasis ? 0.036 : 0.055,
    });
  }

  function init(scene) {
    waterBodies = [];
    if (!scene) return;

    waterRoot = new THREE.Group();
    waterRoot.name = 'hd2d_emerald_water';
    scene.add(waterRoot);

    const wp = new THREE.Vector3();
    const box = new THREE.Box3();
    const size = new THREE.Vector3();
    const foundCreek = [];
    const foundOasis = [];

    scene.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry || !obj.visible) return;
      if (obj.userData && (obj.userData.isHD2DPath || obj.userData.isHD2DWater || obj.userData.isHD2DTreePart)) return;

      let p = obj.parent;
      while (p) {
        if (p.name === 'hd2d_emerald_water' || p.name === 'hd2d_organic_paths' || p.name === 'living_world_group') return;
        p = p.parent;
      }

      obj.getWorldPosition(wp);
      if (wp.y < -0.9 || wp.y > 0.85) return;

      obj.geometry.computeBoundingBox();
      if (!obj.geometry.boundingBox) return;
      box.copy(obj.geometry.boundingBox).applyMatrix4(obj.matrixWorld);
      box.getSize(size);

      if (size.y > 1.2) return;

      // 1. ลำธารในป่า (z ~ 47..59)
      if (wp.z >= 47.0 && wp.z <= 59.0 && size.x > 16 && size.z > 3.5 && size.z < 14.0) {
        foundCreek.push({ cx: (box.min.x + box.max.x) * 0.5, wy: box.max.y, cz: (box.min.z + box.max.z) * 0.5, w: size.x, d: size.z });
        obj.visible = false;
        return;
      }

      // 2. คลอง/บ่อน้ำโอเอซิสตรงสะพานในเมือง (z ~ 13..27)
      const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
      if (wp.z >= 13.0 && wp.z <= 27.0 && size.x >= 2.5 && size.z >= 2.5 && isBlueishWaterMat(mat)) {
        foundOasis.push({ cx: (box.min.x + box.max.x) * 0.5, wy: box.max.y, cz: (box.min.z + box.max.z) * 0.5, w: size.x, d: size.z });
        obj.visible = false;
      }
    });

    if (foundCreek.length) {
      const c = foundCreek[0];
      createWaterBody(c.cx, c.wy, c.cz, Math.max(54, c.w), Math.max(8.4, c.d), false);
    } else {
      createWaterBody(0, 0.01, 53.0, 54, 8.4, false);
    }

    foundOasis.forEach((o) => {
      createWaterBody(o.cx, o.wy, o.cz, o.w, o.d, true);
    });
  }

  function update(dt, elapsed, hero, timeId = 'day') {
    if (!waterRoot || !hero || !waterBodies.length) return;

    const hz = hero.z || 0;
    const isNight = timeId === 'night';
    const sparkHex = isNight ? 0xbae6fd : 0xfef9c3;
    const nightMul = isNight ? 0.55 : 1.0;

    for (let b = 0; b < waterBodies.length; b++) {
      const wb = waterBodies[b];
      if (Math.abs(hz - wb.cz) > 38.0) continue;

      wb.deepTex.offset.x = (elapsed * wb.flowSpeed) % 1;
      wb.deepTex.offset.y = Math.sin(elapsed * 0.4) * 0.015;
      wb.waveTex.offset.x = (elapsed * wb.waveSpeed) % 1;
      wb.waveTex.offset.y = Math.cos(elapsed * 0.65) * 0.025;
      wb.waveMat.opacity = isNight ? 0.48 : 0.72;

      const halfW = Math.max(0.5, wb.width * 0.5 - 0.5);
      for (let i = 0; i < wb.sparkles.length; i++) {
        const sp = wb.sparkles[i];
        const rx = ((sp.ox + elapsed * sp.speed + halfW) % (halfW * 2)) - halfW;
        sp.mesh.position.x = wb.cx + rx;
        const pulse = Math.max(0, Math.sin(elapsed * 3.1 + sp.phase));
        sp.mat.color.setHex(sparkHex);
        sp.mat.opacity = pulse * pulse * 0.78 * nightMul;
      }
    }
  }

  return { init, update };
})();