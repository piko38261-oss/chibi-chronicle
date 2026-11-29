/**
 * =========================================================================
 * MODULE: CITY MICRO-DETAILS & BACKGROUND FRAMING (js/city_details.js V1.1)
 * - แก้กระถางดอกไม้บนสันกำแพงทิศใต้ให้อยู่กึ่งกลางระหว่างเสา ไม่ล้นขอบบันได
 * - เอาต้นไม้ฉากหลัง 2 ต้นที่ซ้อนกับบ้านไม้หลังใหม่ฝั่งซ้าย-ขวาออก
 * =========================================================================
 */
window.CityDetails = (() => {
  let swayItems = [];
  let lanternHalos = [];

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

  function addBox(parent, w, h, d, x, y, z, mat, cast = true, receive = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = receive;
    parent.add(m);
    return m;
  }

  function createDetailMaterials() {
    const woodDeckTex = makePixelTex(32, 32, (g) => {
      g.fillStyle = '#331d0e';
      g.fillRect(0, 0, 32, 32);
      for (let y = 0; y < 32; y += 8) {
        g.fillStyle = y % 16 === 0 ? '#6e4526' : '#5e381d';
        g.fillRect(0, y + 1, 32, 6);
        g.fillStyle = 'rgba(255,220,165,0.16)';
        g.fillRect(0, y + 1, 32, 1);
      }
    }, 3, 2);

    const rugTex = makePixelTex(32, 24, (g) => {
      g.fillStyle = '#6e1d1b';
      g.fillRect(0, 0, 32, 24);
      g.strokeStyle = '#d9a036';
      g.lineWidth = 2;
      g.strokeRect(2, 2, 28, 20);
      g.fillStyle = '#992b24';
      g.fillRect(6, 6, 20, 12);
      g.fillStyle = '#f5c25b';
      g.fillRect(14, 10, 4, 4);
    });

    const flowerBushTex = (petalHex) => makePixelTex(16, 16, (g) => {
      g.clearRect(0, 0, 16, 16);
      g.fillStyle = '#264219';
      g.fillRect(2, 8, 12, 8);
      g.fillStyle = '#3f6212';
      g.fillRect(3, 6, 10, 8);
      g.fillStyle = '#65a30d';
      g.fillRect(4, 5, 8, 5);
      [[4, 6], [8, 4], [11, 7], [6, 9]].forEach(([fx, fy]) => {
        g.fillStyle = petalHex;
        g.fillRect(fx, fy, 2, 2);
      });
    });

    const ivyTex = makePixelTex(16, 24, (g) => {
      g.clearRect(0, 0, 16, 24);
      [[3, 0, 18], [8, 0, 22], [12, 0, 14]].forEach(([x, y, len]) => {
        for (let k = 0; k < len; k += 2) {
          g.fillStyle = k % 4 === 0 ? '#4d7c0f' : '#2e521d';
          g.fillRect(x + ((k % 4 === 0) ? -1 : 0), y + k, 3, 2);
        }
      });
    });

    const leafTex = makePixelTex(32, 32, (g) => {
      g.fillStyle = '#1b3b1c';
      g.fillRect(0, 0, 32, 32);
      for (let i = 0; i < 60; i++) {
        g.fillStyle = i % 3 === 0 ? '#4d7c0f' : '#2f5e27';
        g.fillRect((i * 11) % 28, (i * 13) % 28, 4, 3);
      }
    }, 2, 2);

    const questBoardTex = makePixelTex(24, 16, (g) => {
      g.fillStyle = '#4a2b14';
      g.fillRect(0, 0, 24, 16);
      g.fillStyle = '#6b4220';
      g.fillRect(2, 2, 20, 12);
      g.fillStyle = '#f5ecd8';
      g.fillRect(4, 4, 4, 5);
      g.fillRect(10, 3, 5, 6);
      g.fillRect(16, 5, 4, 5);
      g.fillStyle = '#dc2626';
      g.fillRect(5, 4, 1, 1); g.fillRect(12, 3, 1, 1); g.fillRect(17, 5, 1, 1);
    });

    const awningTex = makePixelTex(16, 16, (g) => {
      g.fillStyle = '#7c2419';
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#a83625';
      g.fillRect(0, 0, 8, 16);
      g.fillStyle = 'rgba(0,0,0,0.22)';
      g.fillRect(0, 14, 16, 2);
    }, 4, 1);

    const haloTex = makePixelTex(24, 24, (g) => {
      const gr = g.createRadialGradient(12, 12, 1, 12, 12, 12);
      gr.addColorStop(0, 'rgba(255,235,170,0.9)');
      gr.addColorStop(0.45, 'rgba(255,155,45,0.35)');
      gr.addColorStop(1, 'rgba(255,120,20,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 24, 24);
    });

    return {
      woodDeckMat: new THREE.MeshStandardMaterial({ map: woodDeckTex, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1 }),
      rugMat:      new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -1 }),
      woodMat:     new THREE.MeshStandardMaterial({ color: 0x5c361a, roughness: 0.9 }),
      woodDarkMat: new THREE.MeshStandardMaterial({ color: 0x361e0f, roughness: 0.94 }),
      stoneMat:    new THREE.MeshStandardMaterial({ color: 0x8d724c, roughness: 0.88 }),
      stoneDark:   new THREE.MeshStandardMaterial({ color: 0x4f3a24, roughness: 0.92 }),
      clayMat:     new THREE.MeshStandardMaterial({ color: 0xa15129, roughness: 0.72 }),
      ironMat:     new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.48, metalness: 0.75 }),
      goldMat:     new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.4, metalness: 0.65 }),
      awningMat:   new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.9 }),
      boardMat:    new THREE.MeshStandardMaterial({ map: questBoardTex, roughness: 0.85 }),
      bgWallMat:   new THREE.MeshStandardMaterial({ color: 0x6b5336, roughness: 0.92 }),
      bgRoofMat:   new THREE.MeshStandardMaterial({ color: 0x5c2416, roughness: 0.88 }),
      leafMat:     new THREE.MeshStandardMaterial({ map: leafTex, roughness: 0.9 }),
      flowerYellow: new THREE.MeshStandardMaterial({ map: flowerBushTex('#fde047'), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.88 }),
      flowerRed:    new THREE.MeshStandardMaterial({ map: flowerBushTex('#fb7185'), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.88 }),
      ivyMat:       new THREE.MeshStandardMaterial({ map: ivyTex, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 }),
      haloTex,
    };
  }

  /** กระถางดอกไม้พิกเซลวางบนสันกำแพงหรือข้างประตู */
  function addPlanterBox(parent, x, y, z, w, d, mats, useRed = false) {
    addBox(parent, w, 0.34, d, x, y + 0.17, z, mats.woodDarkMat);
    addBox(parent, w - 0.14, 0.08, d - 0.14, x, y + 0.34, z, mats.stoneDark);
    const fMat = useRed ? mats.flowerRed : mats.flowerYellow;
    const count = Math.max(1, Math.round(Math.max(w, d) / 0.75));
    for (let i = 0; i < count; i++) {
      const frac = count === 1 ? 0 : (i / (count - 1) - 0.5) * 0.7;
      const fx = w >= d ? x + frac * w : x;
      const fz = d > w ? z + frac * d : z;
      const grp = new THREE.Group();
      grp.position.set(fx, y + 0.34, fz);
      const geo = new THREE.PlaneGeometry(0.68, 0.68);
      geo.translate(0, 0.30, 0);
      const p1 = new THREE.Mesh(geo, fMat);
      const p2 = new THREE.Mesh(geo, fMat);
      p2.rotation.y = Math.PI * 0.5;
      grp.add(p1, p2);
      parent.add(grp);
      swayItems.push({ grp, phase: fx * 0.7 + fz * 0.5 });
    }
  }

  /** ชุดโต๊ะนั่งดื่มกลางแจ้งหน้าโรงเตี๊ยม (โต๊ะไม้ + เก้าอี้ + แก้วเบียร์ + ตะเกียง) */
  function addTavernTableSet(parent, x, y, z, mats) {
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.10, 8), mats.woodMat);
    top.position.set(x, y + 0.72, z);
    top.castShadow = true;
    top.receiveShadow = true;
    parent.add(top);
    addBox(parent, 0.22, 0.70, 0.22, x, y + 0.35, z, mats.woodDarkMat);
    addBox(parent, 0.65, 0.08, 0.65, x, y + 0.04, z, mats.woodDarkMat);

    [[-1.05, 0.15], [1.02, -0.25], [0.05, 1.05]].forEach(([ox, oz]) => {
      const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.26, 0.10, 7), mats.woodMat);
      seat.position.set(x + ox, y + 0.44, z + oz);
      seat.castShadow = true;
      parent.add(seat);
      addBox(parent, 0.14, 0.42, 0.14, x + ox, y + 0.21, z + oz, mats.woodDarkMat);
    });

    [[-0.28, 0.18], [0.30, -0.14]].forEach(([mx, mz]) => {
      const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.20, 6), mats.goldMat);
      mug.position.set(x + mx, y + 0.87, z + mz);
      parent.add(mug);
    });
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.16), new THREE.MeshBasicMaterial({ color: 0xffefad }));
    lamp.position.set(x, y + 0.89, z);
    parent.add(lamp);

    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: mats.haloTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    halo.position.set(x, y + 0.92, z);
    halo.scale.set(1.4, 1.4, 1);
    parent.add(halo);
    lanternHalos.push({ halo, base: 1.4, phase: x + z });
  }

  /** กองถังเบียร์ไม้ + ลังสินค้า */
  function addBarrelCrateCluster(parent, x, y, z, mats) {
    [[0, 0, 0.44], [0.76, 0.12, 0.44], [0.36, 0.08, 1.24]].forEach(([ox, oz, oy]) => {
      const brl = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.86, 8), mats.woodMat);
      brl.position.set(x + ox, y + oy, z + oz);
      brl.castShadow = true;
      brl.receiveShadow = true;
      parent.add(brl);
    });
    addBox(parent, 0.82, 0.72, 0.82, x - 0.85, y + 0.36, z + 0.25, mats.woodDarkMat);
    addBox(parent, 0.56, 0.52, 0.56, x - 0.82, y + 0.98, z + 0.22, mats.woodMat);
  }

  /** ต้นไม้พุ่มกลมพิกเซลสำหรับปิดกรอบฉากหลัง */
  function addBackdropTree(parent, x, y, z, scale, mats) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45 * scale, 0.65 * scale, 3.8 * scale, 7), mats.woodDarkMat);
    trunk.position.set(x, y + 1.9 * scale, z);
    trunk.castShadow = true;
    parent.add(trunk);
    [
      [0, 4.3, 0, 1.9], [-1.0, 3.6, 0.6, 1.35], [1.1, 3.7, -0.5, 1.4], [0.1, 5.1, 0.2, 1.25],
    ].forEach(([ox, oy, oz, r]) => {
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(r * scale, 1), mats.leafMat);
      bush.position.set(x + ox * scale, y + oy * scale, z + oz * scale);
      bush.scale.set(1.1, 0.8, 1.1);
      bush.castShadow = true;
      parent.add(bush);
    });
  }

  function init(scene) {
    if (!scene) return;
    swayItems = [];
    lanternHalos = [];

    const mats = createDetailMaterials();
    const grp = new THREE.Group();
    grp.name = 'city_details_group';
    scene.add(grp);

    // =====================================================================
    // 1. ย่านโรงเตี๊ยมฝั่งตะวันตก
    // =====================================================================
    const wy = 2.8;

    const deck = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 4.4), mats.woodDeckMat);
    deck.rotation.x = -Math.PI * 0.5;
    deck.position.set(-19.5, wy + 0.025, 7.2);
    deck.receiveShadow = true;
    grp.add(deck);

    const tavRug = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.2), mats.rugMat);
    tavRug.rotation.x = -Math.PI * 0.5;
    tavRug.rotation.z = Math.PI * 0.5;
    tavRug.position.set(-22.4, wy + 0.025, -1.5);
    tavRug.receiveShadow = true;
    grp.add(tavRug);

    addTavernTableSet(grp, -19.2, wy, 7.6, mats);
    addTavernTableSet(grp, -20.0, wy, -9.6, mats);

    const southAwning = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.14, 1.9), mats.awningMat);
    southAwning.position.set(-27.8, wy + 2.85, 5.45);
    southAwning.rotation.x = 0.22;
    southAwning.castShadow = true;
    grp.add(southAwning);
    [-30.8, -24.6].forEach((px) => addBox(grp, 0.16, 2.8, 0.16, px, wy + 1.4, 6.2, mats.woodDarkMat));
    addBarrelCrateCluster(grp, -29.2, wy, 5.3, mats);
    addPlanterBox(grp, -25.4, wy, 5.2, 1.5, 0.65, mats, true);

    addBox(grp, 0.14, 2.1, 0.14, -23.3, wy + 1.05, 3.0, mats.woodDarkMat);
    addBox(grp, 0.14, 2.1, 0.14, -23.3, wy + 1.05, 4.4, mats.woodDarkMat);
    const qBoard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, 1.55), mats.boardMat);
    qBoard.position.set(-23.3, wy + 1.65, 3.7);
    qBoard.castShadow = true;
    grp.add(qBoard);

    // =====================================================================
    // 2. เติมรายละเอียดสันกำแพงกั้นต่างระดับ (ซ้าย-ขวา-ใต้)
    // =====================================================================
    [-15.3, 15.3].forEach((lx) => {
      addPlanterBox(grp, lx, 3.26, -2.6, 0.9, 1.8, mats, lx < 0);
      addPlanterBox(grp, lx, 3.26,  0.6, 0.9, 1.8, mats, lx > 0);
      addBox(grp, 0.58, 0.72, 0.58, lx, 3.62, -1.0, mats.stoneMat);
      const urn = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.55, 8), mats.clayMat);
      urn.position.set(lx, 4.24, -1.0);
      urn.castShadow = true;
      grp.add(urn);

      addPlanterBox(grp, lx, 3.26, 8.25, 0.95, 1.7, mats, true);
      addPlanterBox(grp, lx, 3.26, -10.25, 0.95, 1.7, mats, false);

      const ivyFaceX = lx < 0 ? lx + 1.36 : lx - 1.36;
      [-2.2, 0.8, 8.2].forEach((iz) => {
        const ivy = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.6), mats.ivyMat);
        ivy.rotation.y = lx < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        ivy.position.set(ivyFaceX, 2.45, iz);
        grp.add(ivy);
      });
    });

    // สันกำแพงกันตกทิศใต้ (z = 11.3, top y = 2.80) — เสาลูกกรงหิน
    [-28.0, -23.0, -18.0, -13.0, -8.5, 8.5, 13.0, 18.0, 23.0, 28.0].forEach((px) => {
      addBox(grp, 0.72, 0.62, 0.72, px, 3.11, 11.3, mats.stoneMat);
      addBox(grp, 0.86, 0.14, 0.86, px, 3.46, 11.3, mats.stoneDark);
    });

    // วางกระถางดอกไม้กึ่งกลางระหว่างเสาหินทั้งฝั่งซ้าย-ขวา (ไม่ล้นขอบบันได ±6.5)
    [-20.5, -10.75, 10.75, 20.5].forEach((fx, idx) => {
      addPlanterBox(grp, fx, 2.80, 11.3, 1.7, 0.8, mats, idx % 2 === 0);
    });

    // ราวหินเชื่อมยาวตลอดแนวกำแพงใต้ (เว้นช่วงบันไดกลาง)
    addBox(grp, 22.0, 0.16, 0.24, -18.8, 3.24, 11.3, mats.stoneDark);
    addBox(grp, 22.0, 0.16, 0.24,  18.8, 3.24, 11.3, mats.stoneDark);

    // =====================================================================
    // 3. พร็อพเสริมลานช่างตีเหล็กฝั่งตะวันออก (y = 2.8)
    // =====================================================================
    addBox(grp, 0.14, 1.45, 0.14, 18.6, wy + 0.72, 7.0, mats.woodDarkMat);
    addBox(grp, 0.14, 1.45, 0.14, 18.6, wy + 0.72, 8.6, mats.woodDarkMat);
    addBox(grp, 0.14, 0.14, 1.75, 18.6, wy + 1.25, 7.8, mats.woodDarkMat);
    [7.4, 7.8, 8.2].forEach((sz) => {
      addBox(grp, 0.08, 1.05, 0.14, 18.6, wy + 0.85, sz, mats.ironMat);
      addBox(grp, 0.12, 0.08, 0.34, 18.6, wy + 1.15, sz, mats.goldMat);
    });
    addBox(grp, 1.4, 0.55, 0.82, 20.6, wy + 0.28, 3.8, mats.stoneDark);
    addBox(grp, 1.18, 0.12, 0.62, 20.6, wy + 0.52, 3.8, new THREE.MeshBasicMaterial({ color: 0x0ea5e9 }), false, false);
    addBarrelCrateCluster(grp, 22.4, wy, -9.6, mats);

    // =====================================================================
    // 4. ปิดกรอบขอบนอกเมืองซ้าย-ขวา
    // =====================================================================
    [-33.8, 33.8].forEach((wx) => {
      addBox(grp, 2.4, 7.5, 48.0, wx, 3.75, 4.0, mats.bgWallMat);
      addBox(grp, 2.8, 0.4, 48.4, wx, 7.65, 4.0, mats.stoneMat);
      for (let z = -18; z <= 25; z += 3.6) {
        addBox(grp, 0.9, 0.85, 1.6, wx + (wx < 0 ? 0.75 : -0.75), 8.25, z, mats.stoneMat);
      }
      [[-4.0, 9.2, 8.5], [10.0, 8.4, 9.2], [20.5, 7.6, 7.5]].forEach(([bz, bh, bd]) => {
        const bx = wx < 0 ? wx - 4.2 : wx + 4.2;
        addBox(grp, 7.2, bh, bd, bx, bh * 0.5, bz, mats.bgWallMat);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(bd * 0.68, 2.6, 4), mats.bgRoofMat);
        roof.rotation.y = Math.PI * 0.25;
        roof.position.set(bx, bh + 1.3, bz);
        grp.add(roof);
      });
    });

    // แนวต้นไม้พุ่มกลมพิกเซลขอบเมืองด้านซ้าย-ขวา (ตัด 2 ต้นที่ชนบ้านไม้ใหม่ออกแล้ว)
    [
      [-30.8, 2.8, -11.0, 1.15],
      [30.8,  2.8, -10.8, 1.15],
      [-35.5, 0.0, 15.0, 1.35], [-36.0, 0.0, 23.0, 1.45],
      [35.5,  0.0, 15.5, 1.35], [36.0,  0.0, 23.5, 1.45],
    ].forEach(([tx, ty, tz, sc]) => addBackdropTree(grp, tx, ty, tz, sc, mats));
  }

  function update(dt, elapsed) {
    for (let i = 0; i < swayItems.length; i++) {
      const s = swayItems[i];
      s.grp.rotation.z = Math.sin(elapsed * 2.1 + s.phase) * 0.06;
    }
    for (let i = 0; i < lanternHalos.length; i++) {
      const h = lanternHalos[i];
      const sc = h.base * (0.92 + Math.sin(elapsed * 4.5 + h.phase) * 0.08);
      h.halo.scale.set(sc, sc, 1);
    }
  }

  return { init, update };
})();