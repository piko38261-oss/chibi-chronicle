/**
 * =========================================================================
 * MODULE: HD-2D ACOUSTIC FOLEY, AMBIENT & BGM ENGINE (js/sound_engine.js V3)
 * อัปเกรดเสียงโจมตีเฉพาะตัวครบทั้ง 9 อาชีพ (Signature 9-Class SFX)
 * + Stereo Reverb + Continuous Ambient (ลม/ลำธารตามระยะ/นก/จิ้งหรีด) + Warm BGM
 * =========================================================================
 */
window.SoundEngine = (() => {
  let ctx = null;
  let masterGain = null;
  let compressor = null;
  let reverbNode = null;
  let sfxDry = null;
  let sfxWet = null;
  let ambientBus = null;
  let bgmBus = null;

  let whiteBuf = null;
  let pinkBuf = null;

  let windFilter = null;
  let windGain = null;
  let creekFilter = null;
  let creekGain = null;
  let wildlifeTimer = 2.5;

  let enabled = true;
  let unlocked = false;
  let stepAccumulator = 0;
  let bgmTimer = 0.2;
  let bgmBar = 0;
  let arpStep = 0;
  let arpTimer = 0.1;
  let currentMoodKey = 'bazaar';

  // -----------------------------------------------------------------------
  // 1. สร้าง Noise Buffers & Stereo Reverb Impulse
  // -----------------------------------------------------------------------
  function createAudioBuffers(ac) {
    const sr = ac.sampleRate;
    const len = sr * 3.0;

    whiteBuf = ac.createBuffer(1, len, sr);
    const wd = whiteBuf.getChannelData(0);
    for (let i = 0; i < len; i++) wd[i] = Math.random() * 2 - 1;

    pinkBuf = ac.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const out = pinkBuf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.96900 * b2 + w * 0.1538520;
        b3 = 0.86650 * b3 + w * 0.3104856;
        b4 = 0.55000 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.0168980;
        out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
      }
    }

    const irLen = Math.floor(sr * 1.6);
    const irBuf = ac.createBuffer(2, irLen, sr);
    for (let ch = 0; ch < 2; ch++) {
      const chData = irBuf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < irLen; i++) {
        const t = i / irLen;
        const decay = Math.pow(1 - t, 3.0);
        const raw = (Math.random() * 2 - 1) * decay;
        lp = lp * 0.68 + raw * 0.32;
        chData[i] = lp * 0.55;
      }
    }
    return irBuf;
  }

  function startAmbientBeds(ac) {
    const windSrc = ac.createBufferSource();
    windSrc.buffer = pinkBuf;
    windSrc.loop = true;

    windFilter = ac.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 340;
    windFilter.Q.value = 0.7;

    windGain = ac.createGain();
    windGain.gain.value = 0.08;

    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(ambientBus);
    windSrc.start();

    const creekSrc = ac.createBufferSource();
    creekSrc.buffer = pinkBuf;
    creekSrc.loop = true;

    creekFilter = ac.createBiquadFilter();
    creekFilter.type = 'bandpass';
    creekFilter.frequency.value = 980;
    creekFilter.Q.value = 0.65;

    creekGain = ac.createGain();
    creekGain.gain.value = 0.0001;

    creekSrc.connect(creekFilter);
    creekFilter.connect(creekGain);
    creekGain.connect(ambientBus);
    creekSrc.start();
  }

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();

      const irBuf = createAudioBuffers(ctx);

      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 24;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.16;

      masterGain = ctx.createGain();
      masterGain.gain.value = enabled ? 0.78 : 0.0;
      compressor.connect(masterGain);
      masterGain.connect(ctx.destination);

      reverbNode = ctx.createConvolver();
      reverbNode.buffer = irBuf;
      reverbNode.connect(compressor);

      sfxDry = ctx.createGain();
      sfxDry.gain.value = 0.86;
      sfxDry.connect(compressor);

      sfxWet = ctx.createGain();
      sfxWet.gain.value = 0.24;
      sfxWet.connect(reverbNode);

      ambientBus = ctx.createGain();
      ambientBus.gain.value = 0.50;
      ambientBus.connect(compressor);

      bgmBus = ctx.createGain();
      bgmBus.gain.value = 0.24;
      bgmBus.connect(reverbNode);
      const bgmDry = ctx.createGain();
      bgmDry.gain.value = 0.40;
      bgmBus.connect(bgmDry);
      bgmDry.connect(compressor);

      startAmbientBeds(ctx);
    }

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    unlocked = true;
    return ctx;
  }

  function unlock() { if (enabled) ensureContext(); }
  function setEnabled(val) {
    enabled = Boolean(val);
    if (enabled) ensureContext();
    if (masterGain && ctx) masterGain.gain.setTargetAtTime(enabled ? 0.78 : 0.0, ctx.currentTime, 0.05);
    return enabled;
  }
  function toggleMute() { return setEnabled(!enabled); }
  function isEnabled() { return enabled; }

  // -----------------------------------------------------------------------
  // 2. ยูทิลิตี้สร้างเสียงระดับ Foley & Sound Design
  // -----------------------------------------------------------------------
  function playFilteredNoise(opts) {
    if (!enabled) return;
    const ac = ensureContext();
    if (!ac || !pinkBuf) return;

    const {
      duration = 0.14, startFreq = 1200, endFreq = 400,
      type = 'bandpass', q = 1.2, vol = 0.25, attack = 0.006,
      useWhite = false, wet = 0.22, delay = 0,
    } = opts;

    const now = ac.currentTime + delay;
    const src = ac.createBufferSource();
    src.buffer = useWhite ? whiteBuf : pinkBuf;
    src.loop = true;

    const filter = ac.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(Math.max(40, startFreq), now);
    if (endFreq && endFreq !== startFreq) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    filter.Q.setValueAtTime(q, now);

    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(sfxDry);
    if (wet > 0) {
      const wg = ac.createGain();
      wg.gain.value = wet;
      g.connect(wg);
      wg.connect(reverbNode);
    }

    src.start(now, Math.random() * 1.8);
    src.stop(now + duration + 0.03);
  }

  function playSynthTone(opts) {
    if (!enabled) return;
    const ac = ensureContext();
    if (!ac) return;
    const {
      startFreq = 440, endFreq = 440, duration = 0.12,
      type = 'sine', vol = 0.18, attack = 0.005,
      wet = 0.2, delay = 0, filterFreq = 0,
    } = opts;

    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, startFreq), now);
    if (endFreq && endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    let lastNode = osc;
    if (filterFreq > 0) {
      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(filterFreq, now);
      osc.connect(lp);
      lastNode = lp;
    }

    lastNode.connect(g);
    g.connect(sfxDry);
    if (wet > 0) {
      const wg = ac.createGain();
      wg.gain.value = wet;
      g.connect(wg);
      wg.connect(reverbNode);
    }

    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  function playPluckNote(freq, duration = 0.9, vol = 0.16, dest = bgmBus, delay = 0) {
    if (!enabled) return;
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime + delay;

    const osc1 = ac.createOscillator();
    const osc2 = ac.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sawtooth';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 1.002, now);

    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(freq * 4.2, now);
    lp.frequency.exponentialRampToValueAtTime(Math.max(180, freq * 1.15), now + duration * 0.72);

    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    const g2 = ac.createGain();
    g2.gain.value = 0.24;

    osc1.connect(lp);
    osc2.connect(g2);
    g2.connect(lp);
    lp.connect(g);
    g.connect(dest);

    osc1.start(now); osc2.start(now);
    osc1.stop(now + duration + 0.05); osc2.stop(now + duration + 0.05);
  }

  function playWarmPadChord(freqs, duration = 3.8, vol = 0.05) {
    if (!enabled) return;
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime;

    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(480, now);
    lp.frequency.linearRampToValueAtTime(720, now + duration * 0.45);
    lp.frequency.linearRampToValueAtTime(420, now + duration);

    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + duration * 0.32);
    g.gain.linearRampToValueAtTime(vol * 0.85, now + duration * 0.72);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    lp.connect(g);
    g.connect(bgmBus);

    freqs.forEach((f, idx) => {
      const o = ac.createOscillator();
      o.type = idx === 0 ? 'triangle' : 'sawtooth';
      o.frequency.setValueAtTime(f * (1 + (idx % 2 === 0 ? -0.002 : 0.002)), now);
      const og = ac.createGain();
      og.gain.value = idx === 0 ? 0.5 : 0.22;
      o.connect(og);
      og.connect(lp);
      o.start(now);
      o.stop(now + duration + 0.08);
    });
  }

  // -----------------------------------------------------------------------
  // 3. เสียงฝีเท้า 3 พื้นผิว + เสียงโจมตีเฉพาะตัวทั้ง 9 อาชีพ (Signature SFX)
  // -----------------------------------------------------------------------
  function playFootstep(hero, isSprinting = false) {
    if (!enabled || !hero) return;
    const inForest = (hero.z || 0) > 27.2;
    const onBridge = inForest && (hero.z || 0) >= 48.5 && (hero.z || 0) <= 57.5 && Math.abs(hero.x || 0) <= 3.0;
    const j = 0.90 + Math.random() * 0.20;
    const v = isSprinting ? 1.25 : 0.85;

    if (onBridge) {
      playSynthTone({ startFreq: 130 * j, endFreq: 60 * j, duration: 0.075, type: 'sine', vol: 0.16 * v, wet: 0.15 });
      playFilteredNoise({ duration: 0.055, startFreq: 850 * j, endFreq: 360, type: 'bandpass', q: 2.4, vol: 0.12 * v, wet: 0.18 });
    } else if (inForest) {
      playSynthTone({ startFreq: 90 * j, endFreq: 42 * j, duration: 0.065, type: 'sine', vol: 0.09 * v, wet: 0.1 });
      playFilteredNoise({ duration: 0.095, startFreq: 1550 * j, endFreq: 620, type: 'bandpass', q: 0.9, vol: 0.18 * v, attack: 0.012, wet: 0.12 });
    } else {
      playSynthTone({ startFreq: 120 * j, endFreq: 55 * j, duration: 0.05, type: 'sine', vol: 0.11 * v, wet: 0.2 });
      playFilteredNoise({ duration: 0.04, startFreq: 2300 * j, endFreq: 1050, type: 'bandpass', q: 1.8, vol: 0.13 * v, useWhite: true, wet: 0.22 });
    }
  }

  /** เสียงโจมตีเฉพาะตัวทั้ง 9 อาชีพ (อิงจาก propType ของแต่ละคลาส) */
  function playAttack(propType = 'greatsword', comboStep = 0) {
    if (!enabled) return;
    const isFin = comboStep === 2;
    const p = comboStep === 0 ? 1.0 : comboStep === 1 ? 1.12 : 0.92;

    if (propType === 'clock') {
      // 1. TIME TRAVELER: เสียงเฟืองนาฬิกาติ๊ก-ต็อกคมชัด + คลื่นย้อนเวลา
      playSynthTone({ startFreq: 2400 * p, endFreq: 1200, duration: 0.025, type: 'triangle', vol: 0.20, attack: 0.001, wet: 0.15 });
      playSynthTone({ startFreq: 1800 * p, endFreq: 900, duration: 0.025, type: 'triangle', vol: 0.16, attack: 0.001, wet: 0.15, delay: 0.045 });
      playFilteredNoise({ duration: isFin ? 0.28 : 0.16, startFreq: 600, endFreq: 3200, type: 'bandpass', q: 3.5, vol: 0.16, wet: 0.45 });
      if (isFin) {
        playSynthTone({ startFreq: 160, endFreq: 55, duration: 0.26, type: 'sine', vol: 0.24, delay: 0.05 });
      }
    } else if (propType === 'lantern_poison') {
      // 2. PLAGUE: เสียงขวดแก้วกระทบ + เสียงพิษเดือดฟู่ (Acid Sizzle & Bubbles)
      playSynthTone({ startFreq: 2950 * p, endFreq: 2800 * p, duration: 0.06, type: 'sine', vol: 0.09, attack: 0.002, wet: 0.35 });
      playFilteredNoise({ duration: isFin ? 0.32 : 0.19, startFreq: 3800, endFreq: 1400, type: 'highpass', q: 1.4, vol: 0.18, useWhite: true, wet: 0.25 });
      // ฟองพิษปุดๆ
      [0.03, 0.09, 0.14].forEach((d, idx) => {
        if (!isFin && idx === 2) return;
        playSynthTone({ startFreq: 320 + idx * 140, endFreq: 760 + idx * 180, duration: 0.055, type: 'sine', vol: 0.11, delay: d, wet: 0.2 });
      });
    } else if (propType === 'cross') {
      // 3. PRIEST: เสียงระฆังแสงศักดิ์สิทธิ์ใสกังวาน + ลมแสงอุ่นๆ
      playFilteredNoise({ duration: 0.18, startFreq: 1200, endFreq: 3600, type: 'bandpass', q: 2.2, vol: 0.10, wet: 0.55 });
      const notes = isFin ? [1046.5, 1318.5, 1567.98] : [880.0 * p, 1318.5 * p];
      notes.forEach((f, i) => {
        playSynthTone({ startFreq: f, endFreq: f, duration: isFin ? 0.55 : 0.34, type: 'sine', vol: 0.09, attack: 0.008, wet: 0.65, delay: i * 0.025 });
      });
    } else if (propType === 'shield') {
      // 4. KNIGHT: เสียงตวัดดาบเหล็กคมกริบ (Crisp Steel Slice) + กระแทกโล่ตอน Finisher
      playFilteredNoise({ duration: 0.11, startFreq: 1100 * p, endFreq: 4200 * p, type: 'bandpass', q: 2.6, vol: 0.24, useWhite: true, attack: 0.003, wet: 0.22 });
      // เสียงคมเหล็กกังวานแหลมสั้นๆ
      playSynthTone({ startFreq: 2150 * p, endFreq: 1750 * p, duration: 0.09, type: 'triangle', vol: 0.08, attack: 0.002, wet: 0.35 });
      if (isFin) {
        // กระแทกโล่/ดาบลงพื้นหนักแน่น
        playSynthTone({ startFreq: 165, endFreq: 44, duration: 0.24, type: 'sine', vol: 0.34, delay: 0.04 });
        playSynthTone({ startFreq: 680, endFreq: 260, duration: 0.12, type: 'triangle', vol: 0.14, delay: 0.04, wet: 0.3 });
      }
    } else if (propType === 'lute') {
      // 5. BARD: เสียงดีดพิณอะคูสติกที่จูนคีย์ตามโซน (ไม่ชนคีย์ BGM)
      const baseChord = currentMoodKey === 'forest'
        ? [261.63, 329.63, 392.00, 523.25]
        : [293.66, 349.23, 440.00, 587.33];
      const count = isFin ? 4 : 2;
      for (let i = 0; i < count; i++) {
        playPluckNote(baseChord[(i + comboStep) % baseChord.length], isFin ? 0.75 : 0.45, 0.16, sfxWet, i * 0.028);
      }
    } else if (propType === 'staff_ice') {
      // 6. WIZARD: เสียงผลึกน้ำแข็งแตกเปรี๊ยะ (Frost Shatter) + ลมหนาว
      playFilteredNoise({ duration: isFin ? 0.26 : 0.15, startFreq: 2800, endFreq: 900, type: 'bandpass', q: 1.8, vol: 0.18, useWhite: true, wet: 0.45 });
      // เกร็ดน้ำแข็งแตก 3-4 เม็ดถี่ๆ
      const shards = isFin ? [3100, 2450, 3650, 1950] : [2700 * p, 3400 * p];
      shards.forEach((f, i) => {
        playSynthTone({ startFreq: f, endFreq: f * 0.85, duration: 0.055, type: 'triangle', vol: 0.085, attack: 0.001, wet: 0.4, delay: i * 0.022 });
      });
      if (isFin) playSynthTone({ startFreq: 140, endFreq: 48, duration: 0.22, type: 'sine', vol: 0.22, delay: 0.05 });
    } else if (propType === 'bow') {
      // 7. RANGER: เสียงสายธนูดีดตึง (Bowstring Twang) + เสียงลูกธนูพุ่งแหวกอากาศ (Arrow Zip)
      playSynthTone({ startFreq: 215 * p, endFreq: 95, duration: 0.085, type: 'triangle', vol: 0.24, attack: 0.002, wet: 0.15, filterFreq: 900 });
      playFilteredNoise({ duration: 0.11, startFreq: 3800 * p, endFreq: 1350, type: 'bandpass', q: 3.4, vol: 0.22, useWhite: true, attack: 0.004, wet: 0.2, delay: 0.015 });
      if (isFin) {
        playFilteredNoise({ duration: 0.14, startFreq: 4200, endFreq: 1500, type: 'bandpass', q: 3.0, vol: 0.18, useWhite: true, delay: 0.055 });
      }
    } else if (propType === 'greatsword') {
      // 8. TEMPLAR: เสียงดาบใหญ่หนักแน่น + เปลวเพลิงคำราม + กระแทกพื้นสั่นสะเทือน
      playFilteredNoise({ duration: isFin ? 0.28 : 0.18, startFreq: 280 * p, endFreq: 1150 * p, type: 'bandpass', q: 1.0, vol: 0.30, attack: 0.01, wet: 0.3 });
      playSynthTone({ startFreq: 135 * p, endFreq: 48, duration: 0.16, type: 'sawtooth', vol: 0.14, filterFreq: 420, wet: 0.2 });
      if (isFin) {
        playSynthTone({ startFreq: 120, endFreq: 32, duration: 0.32, type: 'sine', vol: 0.38, delay: 0.06 });
        playFilteredNoise({ duration: 0.26, startFreq: 900, endFreq: 220, type: 'lowpass', q: 0.9, vol: 0.26, delay: 0.06, wet: 0.4 });
      }
    } else if (propType === 'soul_orb') {
      // 9. NECROMANCER: เสียงเคียวเกี่ยววิญญาณโหยหวนต่ำๆ + ลมเย็นยะเยือก
      playFilteredNoise({ duration: isFin ? 0.34 : 0.22, startFreq: 950 * p, endFreq: 320, type: 'bandpass', q: 4.2, vol: 0.22, wet: 0.55 });
      playSynthTone({ startFreq: 310 * p, endFreq: 145, duration: isFin ? 0.34 : 0.22, type: 'sine', vol: 0.16, attack: 0.02, wet: 0.6 });
      if (isFin) {
        playSynthTone({ startFreq: 110, endFreq: 42, duration: 0.30, type: 'triangle', vol: 0.26, filterFreq: 280, delay: 0.04 });
      }
    }
  }

  function playDash() {
    if (!enabled) return;
    playFilteredNoise({ duration: 0.20, startFreq: 1400, endFreq: 320, type: 'bandpass', q: 0.9, vol: 0.24, wet: 0.3 });
    playSynthTone({ startFreq: 135, endFreq: 55, duration: 0.11, type: 'sine', vol: 0.16 });
  }

  function playSit(isSittingNow) {
    if (!enabled) return;
    playFilteredNoise({ duration: 0.11, startFreq: 900, endFreq: 400, type: 'lowpass', q: 0.8, vol: 0.13, wet: 0.18 });
    if (isSittingNow) {
      playPluckNote(392.0, 0.5, 0.09, sfxWet, 0.02);
    }
  }

  function playInteract(kind = 'chest') {
    if (!enabled) return;
    if (kind === 'portal') {
      playSynthTone({ startFreq: 110, endFreq: 44, duration: 0.50, type: 'sine', vol: 0.28 });
      [293.66, 440.0, 587.33, 880.0].forEach((f, i) => playPluckNote(f, 1.0, 0.13, sfxWet, i * 0.07));
    } else if (kind === 'shrine' || kind === 'campfire') {
      [392.0, 493.88, 587.33, 783.99].forEach((f, i) => playPluckNote(f, 0.9, 0.12, sfxWet, i * 0.065));
    } else {
      playSynthTone({ startFreq: 180, endFreq: 85, duration: 0.06, type: 'sine', vol: 0.15 });
      [587.33, 739.99, 880.0, 1174.66].forEach((f, i) => playPluckNote(f, 0.6, 0.12, sfxWet, 0.04 + i * 0.055));
    }
  }

  function playClassChange() {
    if (!enabled) return;
    playFilteredNoise({ duration: 0.09, startFreq: 1800, endFreq: 800, type: 'bandpass', q: 1.8, vol: 0.09, wet: 0.25 });
    playSynthTone({ startFreq: 520, endFreq: 780, duration: 0.08, type: 'triangle', vol: 0.08, wet: 0.25 });
  }

  // -----------------------------------------------------------------------
  // 4. เสียงธรรมชาติ + ดนตรีประกอบ BGM สไตล์ HD-2D
  // -----------------------------------------------------------------------
  function playSoftBird() {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime;
    const base = 1850 + Math.random() * 650;
    [0, 0.13].forEach((d, idx) => {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(base * (idx === 0 ? 1 : 1.15), now + d);
      o.frequency.exponentialRampToValueAtTime(base * (idx === 0 ? 1.28 : 0.95), now + d + 0.09);
      g.gain.setValueAtTime(0.0001, now + d);
      g.gain.linearRampToValueAtTime(0.025, now + d + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + d + 0.10);
      o.connect(g);
      g.connect(reverbNode);
      o.start(now + d);
      o.stop(now + d + 0.12);
    });
  }

  function playNightCricket() {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime;
    for (let k = 0; k < 3; k++) {
      const t = now + k * 0.07;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(4150 + Math.random() * 180, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.011, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
      o.connect(g);
      g.connect(reverbNode);
      o.start(t);
      o.stop(t + 0.06);
    }
  }

  const BGM_CHORDS = {
    bazaar: [
      [146.83, 220.00, 293.66, 349.23],
      [130.81, 196.00, 261.63, 329.63],
      [116.54, 174.61, 233.08, 293.66],
      [130.81, 196.00, 261.63, 349.23],
    ],
    forest: [
      [130.81, 196.00, 246.94, 329.63],
      [110.00, 164.81, 220.00, 261.63],
      [174.61, 220.00, 261.63, 329.63],
      [196.00, 246.94, 293.66, 392.00],
    ],
    sanctum: [
      [110.00, 164.81, 220.00, 261.63],
      [103.83, 155.56, 207.65, 246.94],
      [130.81, 196.00, 246.94, 329.63],
      [98.00,  146.83, 196.00, 233.08],
    ],
  };

  function updateAmbient(dt, hero, timeId) {
    if (!enabled || !unlocked || !ctx) return;
    const z = hero ? (hero.z || 0) : 0;
    const inForest = z > 27.2;
    const inSanctum = z < -12.0;
    const isNight = timeId === 'night';

    const now = ctx.currentTime;
    if (windGain && windFilter) {
      const targetWind = inForest ? 0.13 : (inSanctum ? 0.06 : 0.08);
      const targetFreq = inForest ? 440 : (isNight ? 250 : 330);
      windGain.gain.setTargetAtTime(targetWind, now, 0.35);
      windFilter.frequency.setTargetAtTime(targetFreq + Math.sin(now * 0.4) * 65, now, 0.35);
    }

    if (creekGain) {
      const distCreek = Math.abs(z - 53.0);
      const creekVol = inForest && distCreek < 18 ? Math.max(0.0001, (1 - distCreek / 18) * 0.22) : 0.0001;
      creekGain.gain.setTargetAtTime(creekVol, now, 0.25);
    }

    wildlifeTimer -= dt;
    if (wildlifeTimer <= 0) {
      if (inForest && !isNight) playSoftBird();
      else if (isNight && !inSanctum) playNightCricket();
      wildlifeTimer = 3.2 + Math.random() * 4.5;
    }

    currentMoodKey = inSanctum ? 'sanctum' : (inForest ? 'forest' : 'bazaar');
    const prog = BGM_CHORDS[currentMoodKey];

    bgmTimer -= dt;
    if (bgmTimer <= 0) {
      const chord = prog[bgmBar % prog.length];
      playWarmPadChord(chord, 3.8, isNight ? 0.038 : 0.048);
      bgmBar++;
      bgmTimer = 3.6;
    }

    arpTimer -= dt;
    if (arpTimer <= 0) {
      const chord = prog[(Math.max(0, bgmBar - 1)) % prog.length];
      const note = chord[arpStep % chord.length] * 2;
      if (arpStep % 3 !== 2) {
        playPluckNote(note, 1.2, isNight ? 0.042 : 0.062, bgmBus, 0);
      }
      arpStep++;
      arpTimer = currentMoodKey === 'sanctum' ? 0.60 : 0.45;
    }
  }

  function tickMovement(dt, hero, isSprinting) {
    if (!enabled || !hero || hero.isSitting || (hero.dashTimer || 0) > 0) {
      stepAccumulator = 0;
      return;
    }
    const spd = Math.hypot(hero.vx || 0, hero.vz || 0);
    if (!hero.isMoving || spd < 0.2) {
      stepAccumulator = 0;
      return;
    }
    const stepInterval = isSprinting ? 0.24 : 0.36;
    stepAccumulator += dt;
    if (stepAccumulator >= stepInterval) {
      stepAccumulator %= stepInterval;
      playFootstep(hero, isSprinting);
    }
  }

  return {
    unlock,
    setEnabled,
    toggleMute,
    isEnabled,
    playFootstep,
    playAttack,
    playDash,
    playSit,
    playInteract,
    playClassChange,
    updateAmbient,
    tickMovement,
  };
})();