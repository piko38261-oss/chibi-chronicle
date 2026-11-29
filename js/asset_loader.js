/**
 * =========================================================================
 * MODULE: ASSET LOADER (TEXTURE, SPRITE SHEET & AUTO BUMP GENERATOR)
 * ตัวกลางโหลดไฟล์รูปภาพจริง (.png / .webp) สำหรับแมพและตัวละคร
 * พร้อมตั้งค่า Pixel Art (NearestFilter), สร้าง Bump Map และระบบ Fallback
 * =========================================================================
 */
window.AssetLoader = (() => {
  const textureCache = new Map();
  const bumpCache = new Map();
  const sheetCache = new Map();
  const loader = new THREE.TextureLoader();

  /** ตั้งค่า Texture ให้คมแบบ Pixel Art และรับสีถูกต้อง */
  function configurePixelTexture(tex, opts = {}) {
    const {
      repeatX = 1,
      repeatY = 1,
      isColor = true,
      pixelated = true,
    } = opts;

    if (pixelated) {
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
    } else {
      tex.magFilter = THREE.LinearFilter;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
    }

    if (repeatX > 1 || repeatY > 1 || opts.wrap) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX, repeatY);
    }

    if (isColor) {
      tex.encoding = THREE.sRGBEncoding;
    }
    tex.needsUpdate = true;
    return tex;
  }

  /** แปลง Image / Canvas เป็น Bump Map ให้แสงตกกระทบตามร่องลึกและลายเส้น */
  function createBumpFromSource(source, opts = {}) {
    const {
      repeatX = 1,
      repeatY = 1,
      strength = 1.0,
      pixelated = true,
    } = opts;

    const w = source.width || source.videoWidth || 64;
    const h = source.height || source.videoHeight || 64;

    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = !pixelated;
    g.drawImage(source, 0, 0, w, h);

    const imgData = g.getImageData(0, 0, w, h);
    const d = imgData.data;

    for (let i = 0; i < d.length; i += 4) {
      const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      const adjusted = Math.max(0, Math.min(255, (lum - 128) * strength + 128));
      d[i] = adjusted;
      d[i + 1] = adjusted;
      d[i + 2] = adjusted;
    }
    g.putImageData(imgData, 0, 0);

    const bumpTex = new THREE.CanvasTexture(c);
    return configurePixelTexture(bumpTex, {
      repeatX,
      repeatY,
      isColor: false,
      pixelated,
    });
  }

  /**
   * โหลดรูปภาพจากไฟล์ (เช่น 'assets/map/wall_sandstone.png')
   * หากยังไม่มีไฟล์จริง จะเรียก fallbackDraw(ctx, w, h) สร้างลายสำรองให้อัตโนมัติ
   */
  function loadImageTexture(url, opts = {}, fallbackDraw = null) {
    const {
      repeatX = 1,
      repeatY = 1,
      pixelated = true,
      fallbackSize = 64,
    } = opts;

    const cacheKey = `${url}__${repeatX}x${repeatY}__${pixelated ? 'px' : 'sm'}`;
    if (textureCache.has(cacheKey)) {
      return textureCache.get(cacheKey);
    }

    // สร้าง Canvas สำรองไว้แสดงทันทีระหว่างรอโหลดหรือกรณีไม่พบไฟล์
    const fbCanvas = document.createElement('canvas');
    fbCanvas.width = fallbackSize;
    fbCanvas.height = fallbackSize;
    const fbCtx = fbCanvas.getContext('2d');
    fbCtx.imageSmoothingEnabled = !pixelated;

    if (typeof fallbackDraw === 'function') {
      fallbackDraw(fbCtx, fallbackSize, fallbackSize);
    } else {
      fbCtx.fillStyle = '#6b5336';
      fbCtx.fillRect(0, 0, fallbackSize, fallbackSize);
      fbCtx.strokeStyle = '#3a2917';
      fbCtx.strokeRect(1, 1, fallbackSize - 2, fallbackSize - 2);
    }

    const tex = new THREE.CanvasTexture(fbCanvas);
    configurePixelTexture(tex, { repeatX, repeatY, isColor: true, pixelated });

    // สร้าง Bump Map สำรองควบคู่กัน
    const bumpTex = createBumpFromSource(fbCanvas, {
      repeatX,
      repeatY,
      strength: opts.bumpStrength || 1.1,
      pixelated,
    });

    const bundle = {
      map: tex,
      bumpMap: bumpTex,
      loadedFromFile: false,
      url,
    };

    // พยายามโหลดไฟล์รูปจริงจากพาธที่ระบุ
    loader.load(
      url,
      (loadedTex) => {
        const img = loadedTex.image;
        if (!img) return;

        // อัปเดต texture หลักจากไฟล์จริง
        const realCanvas = document.createElement('canvas');
        realCanvas.width = img.width;
        realCanvas.height = img.height;
        const rCtx = realCanvas.getContext('2d');
        rCtx.imageSmoothingEnabled = !pixelated;
        rCtx.drawImage(img, 0, 0);

        const realTex = new THREE.CanvasTexture(realCanvas);
        configurePixelTexture(realTex, { repeatX, repeatY, isColor: true, pixelated });
        bundle.map = realTex;

        // อัปเดต bumpMap จากไฟล์จริง
        bundle.bumpMap = createBumpFromSource(realCanvas, {
          repeatX,
          repeatY,
          strength: opts.bumpStrength || 1.15,
          pixelated,
        });
        bundle.loadedFromFile = true;
      },
      undefined,
      () => {
        // ไม่พบไฟล์ในเครื่อง -> ใช้ลายสำรองต่ออัตโนมัติโดยไม่แจ้ง error ค้าง
        bundle.loadedFromFile = false;
      }
    );

    textureCache.set(cacheKey, bundle);
    return bundle;
  }

  /**
   * โหลด Sprite Sheet สำหรับตัวละคร (เช่น ตาราง cols x rows เฟรม)
   * คืนค่าอาเรย์ของ CanvasTexture แต่ละเฟรมตามลำดับซ้าย->ขวา, บน->ล่าง
   */
  function loadSpriteSheet(url, cols, rows, opts = {}, fallbackFrameFn = null) {
    const pixelated = opts.pixelated !== undefined ? opts.pixelated : true;
    const frameW = opts.frameW || 32;
    const frameH = opts.frameH || 32;
    const totalFrames = cols * rows;
    const cacheKey = `sheet__${url}__${cols}x${rows}`;

    if (sheetCache.has(cacheKey)) {
      return sheetCache.get(cacheKey);
    }

    const frames = [];
    for (let i = 0; i < totalFrames; i++) {
      const fc = document.createElement('canvas');
      fc.width = frameW;
      fc.height = frameH;
      const fg = fc.getContext('2d');
      fg.imageSmoothingEnabled = !pixelated;
      if (typeof fallbackFrameFn === 'function') {
        fallbackFrameFn(fg, i, frameW, frameH);
      }
      const ft = new THREE.CanvasTexture(fc);
      configurePixelTexture(ft, { isColor: true, pixelated });
      frames.push(ft);
    }

    const state = { frames, loadedFromFile: false, url };

    loader.load(
      url,
      (loadedTex) => {
        const img = loadedTex.image;
        if (!img || !img.width || !img.height) return;
        const cellW = img.width / cols;
        const cellH = img.height / rows;

        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const idx = r * cols + c;
            const fc = document.createElement('canvas');
            fc.width = frameW;
            fc.height = frameH;
            const fg = fc.getContext('2d');
            fg.imageSmoothingEnabled = !pixelated;
            fg.drawImage(
              img,
              c * cellW,
              r * cellH,
              cellW,
              cellH,
              0,
              0,
              frameW,
              frameH
            );

            const ft = new THREE.CanvasTexture(fc);
            configurePixelTexture(ft, { isColor: true, pixelated });
            frames[idx] = ft;
          }
        }
        state.loadedFromFile = true;
      },
      undefined,
      () => {
        state.loadedFromFile = false;
      }
    );

    sheetCache.set(cacheKey, state);
    return state;
  }

  return {
    loadImageTexture,
    loadSpriteSheet,
    createBumpFromSource,
    configurePixelTexture,
  };
})();