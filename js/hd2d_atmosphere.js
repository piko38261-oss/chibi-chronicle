/**
 * =========================================================================
 * MODULE: HD-2D OCTOPATH ATMOSPHERE ENGINE (js/hd2d_atmosphere.js V3.6-MOBILE)
 * - เพิ่ม setLowQuality(enabled) เพื่อลดลำแสง ละอองแดด และเลเยอร์ซ้อนบนมือถือ
 * =========================================================================
 */
window.HD2DAtmosphere = (() => {
  let sceneRef = null;
  let propsGroup = null;
  let gradeOverlay = null;
  let hazeOverlay = null;
  let foliageOverlay = null;
  let canvasEl = null;
  let lowQuality = false;

  let sceneLights = { ambient: [], hemi: [], dir: [] };
  let lanternHalos = [];
  let godRays = [];
  let dappledPools = [];
  let sunMotes = [];

  let lastVisualKey = '';
  let leadX = 0;
  let leadZ = 0;
  let duckAmount = 0;
  let lastHero = { x: 0, y: 0, z: 0 };

  function makeAmberHaloTex() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    gr.addColorStop(0.0, 'rgba(255, 232, 165, 0.85)');
    gr.addColorStop(0.32, 'rgba(255, 162, 58, 0.45)');
    gr.addColorStop(0.68, 'rgba(220, 96, 18, 0.14)');
    gr.addColorStop(1.0, 'rgba(180, 50, 0, 0.0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function makeGodRayTex() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 256;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 128, 256);

    const streaks = [
      { x: 28, w: 28, a: 0.55 },
      { x: 54, w: 38, a: 0.82 },
      { x: 84, w: 30, a: 0.58 },
      { x: 64, w: 92, a: 0.28 },
    ];
    streaks.forEach((s) => {
      const gx = g.createLinearGradient(s.x - s.w * 0.5, 0, s.x + s.w * 0.5, 0);
      gx.addColorStop(0.0, 'rgba(255, 244, 200, 0)');
      gx.addColorStop(0.5, `rgba(255, 240, 185, ${s.a})`);
      gx.addColorStop(1.0, 'rgba(255, 244, 200, 0)');
      g.fillStyle = gx;
      g.fillRect(s.x - s.w * 0.5, 0, s.w, 256);
    });

    g.globalCompositeOperation = 'destination-in';
    const gy = g.createLinearGradient(0, 0, 0, 256);
    gy.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
    gy.addColorStop(0.14, 'rgba(255, 255, 255, 1.0)');
    gy.addColorStop(0.68, 'rgba(255, 255, 255, 0.62)');
    gy.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    g.fillStyle = gy;
    g.fillRect(0, 0, 128, 256);
    g.globalCompositeOperation = 'source-over';

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function makeDappledLightTex() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 128, 128);
    const spots = [
      [52, 58, 40, 0.44],
      [80, 68, 30, 0.36],
      [40, 78, 24, 0.28],
      [68, 42, 22, 0.30],
    ];
    spots.forEach(([x, y, r, a]) => {
      const gr = g.createRadialGradient(x, y, 2, x, y, r);
      gr.addColorStop(0.0, `rgba(255, 236, 175, ${a})`);
      gr.addColorStop(0.55, `rgba(255, 204, 120, ${a * 0.5})`);
      gr.addColorStop(1.0, 'rgba(255, 190, 95, 0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    });
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function collectAndTuneLights(scene) {
    const haloTex = makeAmberHaloTex();
    const warmAmber = new THREE.Color(0xff9e3d);
    const worldPos = new THREE.Vector3();

    scene.traverse((obj) => {
      if (obj.isAmbientLight) {
        sceneLights.ambient.push({ light: obj, base: obj.intensity });
      } else if (obj.isHemisphereLight) {
        sceneLights.hemi.push({ light: obj, base: obj.intensity });
      } else if (obj.isDirectionalLight) {
        sceneLights.dir.push({ light: obj, base: obj.intensity });
      } else if (obj.isPointLight) {
        const hex = obj.color ? obj.color.getHex() : 0xffffff;
        const isWarmLamp = (hex === 0xffffff || hex === 0xfff4d6 || hex === 0xffd27d || hex === 0xffb347 || hex === 0xffaa33 || hex === 0xff9933 || hex === 0xffcc66);
        if (!isWarmLamp) return;

        obj.intensity = Math.min(obj.intensity, 1.45);
        obj.distance = Math.max(obj.distance || 8, 12.0);
        obj.decay = 1.85;
        obj.color.lerp(warmAmber, 0.72);

        const halo = new THREE.Sprite(new THREE.SpriteMaterial({
          map: haloTex,
          transparent: true,
          opacity: 0.78,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }));
        halo.scale.set(2.6, 2.6, 1);
        obj.add(halo);
        obj.getWorldPosition(worldPos);
        lanternHalos.push({
          light: obj,
          halo,
          wx: worldPos.x,
          wz: worldPos.z,
          baseIntensity: obj.intensity,
          baseScale: 2.6,
          phase: (worldPos.x * 0.7) + (worldPos.z * 0.5),
        });
      }
    });
  }

  function setupVisualOverlays() {
    canvasEl = document.getElementById('game-canvas');

    const dofTop = document.querySelector('.dof-top');
    const dofBottom = document.querySelector('.dof-bottom');
    if (dofTop) {
      dofTop.style.backdropFilter = 'none';
      dofTop.style.webkitBackdropFilter = 'none';
      dofTop.style.height = '18vh';
      dofTop.style.background = 'linear-gradient(to bottom, rgba(6, 4, 2, 0.62) 0%, rgba(6, 4, 2, 0.22) 45%, transparent 100%)';
      dofTop.style.maskImage = 'none';
      dofTop.style.webkitMaskImage = 'none';
    }
    if (dofBottom) {
      dofBottom.style.backdropFilter = 'none';
      dofBottom.style.webkitBackdropFilter = 'none';
      dofBottom.style.height = '16vh';
      dofBottom.style.background = 'linear-gradient(to top, rgba(6, 4, 2, 0.60) 0%, rgba(6, 4, 2, 0.20) 45%, transparent 100%)';
      dofBottom.style.maskImage = 'none';
      dofBottom.style.webkitMaskImage = 'none';
    }

    gradeOverlay = document.getElementById('hd2d-color-grade');
    if (!gradeOverlay) {
      gradeOverlay = document.createElement('div');
      gradeOverlay.id = 'hd2d-color-grade';
      Object.assign(gradeOverlay.style, {
        position: 'fixed',
        inset: '0',
        pointerEvents: 'none',
        zIndex: '12',
        transition: 'background 1.0s ease',
        opacity: '0.32',
      });
      document.body.appendChild(gradeOverlay);
    }

    hazeOverlay = document.getElementById('hd2d-sun-haze');
    if (!hazeOverlay) {
      hazeOverlay = document.createElement('div');
      hazeOverlay.id = 'hd2d-sun-haze';
      Object.assign(hazeOverlay.style, {
        position: 'fixed',
        inset: '0',
        pointerEvents: 'none',
        zIndex: '13',
        transition: 'background 1.0s ease',
        opacity: '0.45',
      });
      document.body.appendChild(hazeOverlay);
    }

    foliageOverlay = document.getElementById('hd2d-fg-foliage');
    if (!foliageOverlay) {
      foliageOverlay = document.createElement('div');
      foliageOverlay.id = 'hd2d-fg-foliage';
      Object.assign(foliageOverlay.style, {
        position: 'fixed',
        inset: '0',
        pointerEvents: 'none',
        zIndex: '14',
        transition: 'opacity 1.0s ease',
        opacity: '0.0',
        background:
          'radial-gradient(ellipse at 0% 100%, rgba(6, 16, 8, 0.92) 0%, rgba(10, 24, 12, 0.55) 14%, transparent 32%), ' +
          'radial-gradient(ellipse at 100% 100%, rgba(6, 16, 8, 0.92) 0%, rgba(10, 24, 12, 0.55) 14%, transparent 32%), ' +
          'radial-gradient(ellipse at 0% 0%, rgba(8, 18, 10, 0.65) 0%, transparent 24%)',
      });
      document.body.appendChild(foliageOverlay);
    }
  }

  function buildAtmosphereProps(scene) {
    const rayTex = makeGodRayTex();
    const poolTex = makeDappledLightTex();
    const grp = new THREE.Group();
    grp.name = 'hd2d_octopath_rays';
    scene.add(grp);
    propsGroup = grp;

    const raySpots = [
      { x: -12.5, y: 2.8, z:  4.0, w: 6.8, h: 16.0, op: 0.34 },
      { x:  -2.2, y: 1.6, z:  0.8, w: 8.2, h: 17.0, op: 0.32 },
      { x:   8.5, y: 1.6, z:  5.2, w: 6.6, h: 16.0, op: 0.32 },
      { x:  -9.5, y: 0.0, z: 18.5, w: 7.4, h: 17.5, op: 0.38 },
      { x:   0.8, y: 0.0, z: 26.8, w: 9.0, h: 19.0, op: 0.48 },
      { x:  -5.2, y: 0.0, z: 34.5, w: 7.5, h: 19.0, op: 0.46 },
      { x:   5.2, y: 0.0, z: 38.8, w: 8.0, h: 19.5, op: 0.46 },
      { x:  -2.8, y: 0.0, z: 46.2, w: 7.6, h: 19.0, op: 0.44 },
      { x:   1.5, y: 0.0, z: 53.0, w: 9.2, h: 20.0, op: 0.50 },
      { x:  14.5, y: 0.0, z: 43.0, w: 7.2, h: 18.5, op: 0.44 },
      { x:  -1.5, y: 0.0, z: 62.5, w: 9.5, h: 20.5, op: 0.50 },
      { x:   0.0, y: 3.2, z: -22.5, w: 8.8, h: 19.0, op: 0.42, sanctum: true },
    ];

    raySpots.forEach((sp, idx) => {
      const mat = new THREE.MeshBasicMaterial({
        map: rayTex,
        color: sp.sanctum ? 0xe9d5ff : 0xffdf9e,
        transparent: true,
        opacity: sp.op,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });

      const rayGrp = new THREE.Group();
      rayGrp.position.set(sp.x - 2.0, sp.y + sp.h * 0.42, sp.z);
      rayGrp.rotation.z = -0.44;
      rayGrp.rotation.x = -0.10;

      const p1 = new THREE.Mesh(new THREE.PlaneGeometry(sp.w, sp.h), mat);
      p1.rotation.y = -0.22;
      const p2 = new THREE.Mesh(new THREE.PlaneGeometry(sp.w * 0.78, sp.h), mat);
      p2.rotation.y = 0.28;
      rayGrp.add(p1, p2);
      grp.add(rayGrp);

      godRays.push({
        mesh: rayGrp,
        mat,
        baseX: rayGrp.position.x,
        baseZ: sp.z,
        baseOp: sp.op,
        sanctum: Boolean(sp.sanctum),
        phase: idx * 1.15,
      });

      const pMat = new THREE.MeshBasicMaterial({
        map: poolTex,
        color: sp.sanctum ? 0xd8b4fe : 0xffdc8a,
        transparent: true,
        opacity: sp.op * 1.05,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(sp.w * 0.95, sp.w * 0.72), pMat);
      pool.rotation.x = -Math.PI * 0.5;
      pool.position.set(sp.x + 1.1, sp.y + 0.05, sp.z + 0.5);
      grp.add(pool);

      dappledPools.push({
        mesh: pool,
        mat: pMat,
        baseX: pool.position.x,
        baseZ: pool.position.z,
        baseOp: sp.op * 1.05,
        sanctum: Boolean(sp.sanctum),
        phase: idx * 1.35,
      });
    });

    const vineMat = new THREE.MeshStandardMaterial({ color: 0x264d1c, roughness: 0.95 });
    const vineCoords = [
      [-3.4, 5.2, 26.8, 1.8], [3.2, 5.2, 26.8, 1.5],
      [-7.5, 6.2, 34.0, 2.4], [7.8, 6.4, 36.5, 2.2],
      [-6.8, 6.5, 45.0, 2.5], [7.2, 6.2, 48.0, 2.1],
    ];
    vineCoords.forEach(([vx, vy, vz, vh]) => {
      const v = new THREE.Mesh(new THREE.BoxGeometry(0.14, vh, 0.14), vineMat);
      v.position.set(vx, vy - vh * 0.5, vz);
      grp.add(v);
    });

    const moteGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09);
    for (let i = 0; i < 28; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffe8a3,
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const m = new THREE.Mesh(moteGeo, mat);
      m.position.set((Math.random() - 0.5) * 18, 0.8 + Math.random() * 4.5, (Math.random() - 0.5) * 18);
      grp.add(m);
      sunMotes.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 0.35,
        vy: 0.08 + Math.random() * 0.22,
        vz: (Math.random() - 0.5) * 0.35,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  function applyZoneVisuals(inForest, inSanctum, isNight) {
    const key = `${inForest ? 'F' : inSanctum ? 'S' : 'B'}_${isNight ? 'N' : 'D'}_${lowQuality ? 'L' : 'H'}`;
    if (key === lastVisualKey) return;
    lastVisualKey = key;

    const ambMul = isNight ? 0.62 : (inForest ? 0.68 : 0.76);
    const dirMul = isNight ? 0.85 : 1.18;
    sceneLights.ambient.forEach((a) => { a.light.intensity = a.base * ambMul; });
    sceneLights.hemi.forEach((h) => { h.light.intensity = h.base * ambMul; });
    sceneLights.dir.forEach((d) => {
      d.light.intensity = d.base * dirMul;
      if (!isNight) d.light.color.setHex(inForest ? 0xffdfa0 : 0xffe4b0);
    });

    if (gradeOverlay) {
      if (lowQuality) {
        gradeOverlay.style.opacity = '0.0';
      } else {
        gradeOverlay.style.opacity = '0.32';
        if (isNight) {
          gradeOverlay.style.background = inForest
            ? 'radial-gradient(circle at 50% 45%, rgba(20, 184, 166, 0.18), rgba(4, 14, 28, 0.72))'
            : inSanctum
              ? 'radial-gradient(circle at 50% 45%, rgba(168, 85, 247, 0.26), rgba(10, 4, 24, 0.76))'
              : 'radial-gradient(circle at 50% 45%, rgba(251, 146, 60, 0.16), rgba(8, 14, 34, 0.72))';
        } else {
          gradeOverlay.style.background = inForest
            ? 'radial-gradient(circle at 48% 42%, rgba(255, 198, 96, 0.18), rgba(14, 28, 12, 0.46))'
            : inSanctum
              ? 'radial-gradient(circle at 50% 45%, rgba(192, 132, 252, 0.18), rgba(24, 12, 42, 0.44))'
              : 'radial-gradient(circle at 48% 42%, rgba(255, 196, 92, 0.20), rgba(54, 26, 10, 0.36))';
        }
      }
    }

    if (hazeOverlay) {
      if (lowQuality) {
        hazeOverlay.style.opacity = '0.0';
      } else {
        hazeOverlay.style.opacity = '0.45';
        hazeOverlay.style.background = isNight
          ? 'radial-gradient(ellipse at 20% 0%, rgba(125, 211, 252, 0.18) 0%, transparent 62%)'
          : inSanctum
            ? 'radial-gradient(ellipse at 50% 0%, rgba(216, 180, 254, 0.24) 0%, transparent 65%)'
            : 'radial-gradient(ellipse at 22% 0%, rgba(255, 224, 145, 0.34) 0%, rgba(251, 170, 56, 0.10) 36%, transparent 68%)';
      }
    }

    if (foliageOverlay) {
      foliageOverlay.style.opacity = lowQuality ? '0.0' : (inForest ? '0.92' : '0.25');
    }

    if (canvasEl) {
      canvasEl.style.filter = 'none';
    }
  }

  function setLowQuality(enabled) {
    lowQuality = Boolean(enabled);
    lastVisualKey = '';
    if (propsGroup) {
      propsGroup.visible = !lowQuality;
    }
    if (lowQuality) {
      for (let i = 0; i < godRays.length; i++) {
        godRays[i].mesh.visible = false;
        dappledPools[i].mesh.visible = false;
      }
      for (let i = 0; i < sunMotes.length; i++) {
        sunMotes[i].mesh.visible = false;
      }
      for (let i = 0; i < lanternHalos.length; i++) {
        lanternHalos[i].halo.visible = false;
      }
    }
  }

  function computeGateDuckTarget(hx, hz) {
    const xWeight = Math.max(0, Math.min(1, (8.8 - Math.abs(hx)) / 2.2));
    if (xWeight <= 0) return 0;

    let zWeight = 0;
    if (hz > 15.5 && hz < 29.5) {
      const fadeIn = Math.min(1, (hz - 15.5) / 2.2);
      const fadeOut = Math.min(1, (29.5 - hz) / 2.2);
      zWeight = Math.min(fadeIn, fadeOut);
    }
    return xWeight * zWeight;
  }

  function patchRendererPreRender() {
    if (!window.THREE || !THREE.WebGLRenderer || THREE.WebGLRenderer.prototype.__hd2dDuckPatched) return;
    const origRender = THREE.WebGLRenderer.prototype.render;
    const savedPos = new THREE.Vector3();
    const savedQuat = new THREE.Quaternion();

    THREE.WebGLRenderer.prototype.render = function (sc, cam) {
      const shouldMod = Boolean(cam && cam.isPerspectiveCamera && (duckAmount > 0.004 || Math.abs(leadX) > 0.001 || Math.abs(leadZ) > 0.001));
      if (shouldMod) {
        savedPos.copy(cam.position);
        savedQuat.copy(cam.quaternion);

        const leadScale = 1.0 - duckAmount * 0.65;
        cam.position.x += leadX * leadScale;
        cam.position.z += leadZ * leadScale;

        if (duckAmount > 0.004) {
          const duckYWeight = Math.min(1.0, duckAmount * 1.65);
          const targetY = lastHero.y + 2.2;
          const targetZ = lastHero.z + 4.8;

          cam.position.y += (targetY - cam.position.y) * duckYWeight;
          cam.position.z += (targetZ - cam.position.z) * duckAmount;
          cam.lookAt(
            lastHero.x + leadX * 0.2,
            lastHero.y + 1.05,
            lastHero.z + leadZ * 0.2
          );
        }
        cam.updateMatrixWorld();
      }

      const res = origRender.call(this, sc, cam);

      if (shouldMod) {
        cam.position.copy(savedPos);
        cam.quaternion.copy(savedQuat);
        cam.updateMatrixWorld();
      }
      return res;
    };
    THREE.WebGLRenderer.prototype.__hd2dDuckPatched = true;
  }

  function init(scene) {
    sceneRef = scene;
    propsGroup = null;
    sceneLights = { ambient: [], hemi: [], dir: [] };
    lanternHalos = [];
    godRays = [];
    dappledPools = [];
    sunMotes = [];
    lastVisualKey = '';
    leadX = 0;
    leadZ = 0;
    duckAmount = 0;

    if (!scene) return;
    patchRendererPreRender();
    collectAndTuneLights(scene);
    setupVisualOverlays();
    buildAtmosphereProps(scene);
  }

  function update(dt, elapsed, hero, timeId = 'day') {
    if (!sceneRef || !hero) return;

    const hx = hero.x || 0;
    const hz = hero.z || 0;
    const hy = hero.y || 0;
    lastHero.x = hx;
    lastHero.y = hy;
    lastHero.z = hz;

    const inForest = hz > 27.2;
    const inSanctum = hz < -12.0;
    const isNight = timeId === 'night';

    applyZoneVisuals(inForest, inSanctum, isNight);

    if (lowQuality) {
      const targetDuck = computeGateDuckTarget(hx, hz);
      duckAmount += (targetDuck - duckAmount) * (1 - Math.exp(-8.5 * dt));
      return;
    }

    const nightBoost = isNight ? 1.24 : 0.92;
    const cullSq = 26 * 26;
    for (let i = 0; i < lanternHalos.length; i++) {
      const l = lanternHalos[i];
      const dx = l.wx - hx;
      const dz = l.wz - hz;
      const near = (dx * dx + dz * dz) < cullSq;
      l.halo.visible = near;
      if (!near) continue;

      const flicker = 0.94 + Math.sin(elapsed * 4.2 + l.phase) * 0.04;
      l.light.intensity = l.baseIntensity * nightBoost * flicker;
      const sc = l.baseScale * (isNight ? 1.18 : 0.95) * flicker;
      l.halo.scale.set(sc, sc, 1);
      l.halo.material.opacity = isNight ? 0.80 : 0.54;
    }

    const rayCullSq = 30 * 30;
    const dayRayHex = 0xffdf9e;
    const nightRayHex = 0x8ad4ff;
    const sanctumHex = 0xe9d5ff;

    for (let i = 0; i < godRays.length; i++) {
      const r = godRays[i];
      const p = dappledPools[i];
      const dx = r.baseX - hx;
      const dz = r.baseZ - hz;
      const near = (dx * dx + dz * dz) < rayCullSq;

      r.mesh.visible = near;
      p.mesh.visible = near;
      if (!near) continue;

      const shimmer = 0.82 + Math.sin(elapsed * 0.9 + r.phase) * 0.16;
      r.mat.opacity = r.baseOp * (isNight ? 0.38 : 1.0) * shimmer;
      r.mat.color.setHex(r.sanctum ? sanctumHex : (isNight ? nightRayHex : dayRayHex));
      r.mesh.position.x = r.baseX + Math.sin(elapsed * 0.55 + r.phase) * 0.32;

      p.mat.opacity = p.baseOp * (isNight ? 0.28 : 1.0) * shimmer;
      p.mat.color.setHex(r.sanctum ? sanctumHex : (isNight ? nightRayHex : 0xffdc8a));
      p.mesh.position.x = p.baseX + Math.sin(elapsed * 0.7 + p.phase) * 0.22;
    }

    const moteHex = isNight ? (inForest ? 0x6ee7b7 : 0x93c5fd) : 0xffe8a3;
    for (let i = 0; i < sunMotes.length; i++) {
      const mt = sunMotes[i];
      const m = mt.mesh;
      m.visible = true;
      m.position.x += (mt.vx + Math.sin(elapsed * 1.2 + mt.phase) * 0.18) * dt;
      m.position.y += mt.vy * dt;
      m.position.z += mt.vz * dt;
      m.material.color.setHex(moteHex);
      m.material.opacity = 0.35 + Math.abs(Math.sin(elapsed * 2.4 + mt.phase)) * 0.55;

      if (Math.abs(m.position.x - hx) > 12 || Math.abs(m.position.z - hz) > 12 || m.position.y > hy + 5.8) {
        m.position.set(
          hx + (Math.random() - 0.5) * 18,
          hy + 0.4 + Math.random() * 2.5,
          hz + (Math.random() - 0.5) * 18
        );
      }
    }

    const leadDist = hero.isSitting ? 0.0 : 1.15;
    const targetLX = Math.sin(hero.facingAngle || 0) * leadDist;
    const targetLZ = Math.cos(hero.facingAngle || 0) * leadDist * 0.75;
    const smooth = 1 - Math.exp(-3.2 * dt);
    leadX += (targetLX - leadX) * smooth;
    leadZ += (targetLZ - leadZ) * smooth;

    const targetDuck = computeGateDuckTarget(hx, hz);
    duckAmount += (targetDuck - duckAmount) * (1 - Math.exp(-8.5 * dt));
  }

  return { init, update, setLowQuality };
})();