/**
 * Новогодний звуковой движок (Web Audio API + реальные студийные оркестровые сэмплы CC0):
 * - Бесшовный цикл ./assets/bg-music.mp3 (Sia — Snowman Instrumental, Db Major)
 *   с резервом на HTML Audio.
 * - Никаких синтезаторных осцилляторов — только реальные записи бубенцов,
 *   колокольчатого дерева (bell tree), глокеншпиля, концертной арфы и треугольника
 *   через мягкий стерео-ревербератор зимнего зала (ConvolverNode, 0.22 wet).
 */

const SFX_URLS = {
  sleighHit: './assets/sfx/sleigh-hit.wav',
  sleighShake: './assets/sfx/sleigh-shake.wav',
  belltree: './assets/sfx/belltree-magic.wav',
  glockGliss: './assets/sfx/glock-gliss.wav',
  glockNote: './assets/sfx/glock-note.wav',
  harpNote: './assets/sfx/harp-note.wav',
  triangleTap: './assets/sfx/triangle-tap.wav',
};

// Интервалы полутонов для Db Major (Db5..Db6)
const GLOCK_DB_SEMITONES = [-11, -9, -7, -4, -2, 0, 1]; // от C6
const HARP_DB_SEMITONES = [1, 3, 5, 8, 10, 12, 13]; // от C5
const HARP_FAIRY_SEMITONES = [8, 10, 12, 13, 15, 17];
const FROST_GLINT_SEMITONES = [1, 6, 8]; // Db6, Gb6, Ab6 от C6

const semitonesToRate = (semitones) => Math.pow(2, semitones / 12);

export class WinterAudio {
  constructor(options = {}) {
    this.bgTrack = typeof options.bgTrack === 'string' ? options.bgTrack.trim() : '';
    this.bgVolume =
      typeof options.bgVolume === 'number' ? Math.max(0, Math.min(1, options.bgVolume)) : 0.34;

    this.ctx = null;
    this.enabled = false;
    this.pausedByVisibility = false;
    this.playSessionId = 0;

    this.masterGain = null;
    this.sfxDry = null;
    this.reverbNode = null;
    this.reverbSend = null;

    this.sfxBuffers = {};
    this.sfxPromise = null;

    this.musicGain = null;
    this.musicBuffer = null;
    this.musicPromise = null;
    this.musicSource = null;
    this.musicLoadFailed = false;

    this.bgAudio = null;
    this.mp3Failed = false;
    this.mp3FadeRaf = null;

    this.lastFrostTick = 0;
    this.lastStarDustTick = 0;
    this.frostNoiseBuffer = null;
  }

  ensureContext() {
    if (this.ctx) return this.ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.86;
    this.masterGain.connect(this.ctx.destination);

    // Сухая шина + тонкая стерео-реверберация зимнего зала (0.22 wet)
    this.sfxDry = this.ctx.createGain();
    this.sfxDry.gain.value = 1.0;
    this.sfxDry.connect(this.masterGain);

    this.reverbSend = this.ctx.createGain();
    this.reverbSend.gain.value = 0.22;
    this.reverbNode = this.ctx.createConvolver();
    this.reverbNode.buffer = this.createWinterHallIR(1.6);
    this.reverbSend.connect(this.reverbNode);
    this.reverbNode.connect(this.masterGain);

    // Шина бесшовного фонового трека
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.0001;
    this.musicGain.connect(this.masterGain);

    this.frostNoiseBuffer = this.createNoiseBuffer(0.18);
    this.preloadSfx();
    return this.ctx;
  }

  createWinterHallIR(durationSec = 1.6) {
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const ir = this.ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch += 1) {
      const data = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i += 1) {
        const t = i / length;
        const decay = Math.pow(1 - t, 2.7) * Math.exp(-3.2 * t);
        const white = Math.random() * 2 - 1;
        lp = lp * 0.62 + white * 0.38;
        data[i] = lp * decay * 0.52;
      }
    }
    return ir;
  }

  createNoiseBuffer(durationSec) {
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / length) * Math.PI);
    }
    return buffer;
  }

  preloadSfx() {
    if (!this.ctx) return Promise.resolve(this.sfxBuffers);
    if (this.sfxPromise) return this.sfxPromise;

    const entries = Object.entries(SFX_URLS);
    this.sfxPromise = Promise.all(
      entries.map(([key, url]) =>
        fetch(url)
          .then((res) => {
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return res.arrayBuffer();
          })
          .then((arr) => this.ctx.decodeAudioData(arr))
          .then((decoded) => {
            this.sfxBuffers[key] = decoded;
          })
          .catch(() => null)
      )
    ).then(() => this.sfxBuffers);

    return this.sfxPromise;
  }

  playSample(key, { gain = 0.5, rate = 1, delay = 0, wet = true, waitIfLoading = true } = {}) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxDry) return;

    const triggerBuffer = (buffer, actualDelay) => {
      if (!buffer || !this.enabled || this.pausedByVisibility) return;
      const now = ctx.currentTime + Math.max(0, actualDelay);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.setValueAtTime(rate, now);

      const nodeGain = ctx.createGain();
      nodeGain.gain.setValueAtTime(gain, now);

      src.connect(nodeGain);
      nodeGain.connect(this.sfxDry);
      if (wet && this.reverbSend) {
        nodeGain.connect(this.reverbSend);
      }

      src.onended = () => {
        try {
          src.disconnect();
          nodeGain.disconnect();
        } catch {
          // Игнорируем повторное отключение
        }
      };

      src.start(now);
    };

    const existing = this.sfxBuffers[key];
    if (existing) {
      triggerBuffer(existing, delay);
      return;
    }

    if (waitIfLoading && this.sfxPromise) {
      const requestedAt = performance.now();
      this.sfxPromise.then(() => {
        const buffer = this.sfxBuffers[key];
        if (!buffer || !this.enabled || this.pausedByVisibility) return;
        const elapsedSec = (performance.now() - requestedAt) / 1000;
        const remainingDelay = Math.max(0, delay - elapsedSec);
        triggerBuffer(buffer, remainingDelay);
      });
    }
  }

  loadMusicBuffer() {
    if (!this.bgTrack || this.musicBuffer || this.musicLoadFailed || !this.ctx) {
      return Promise.resolve(this.musicBuffer);
    }
    if (this.musicPromise) return this.musicPromise;

    this.musicPromise = fetch(this.bgTrack)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((arr) => this.ctx.decodeAudioData(arr))
      .then((decoded) => {
        this.musicBuffer = decoded;
        return decoded;
      })
      .catch(() => {
        this.musicLoadFailed = true;
        this.musicPromise = null;
        return null;
      });

    return this.musicPromise;
  }

  startGaplessMp3(session) {
    if (!this.ctx || !this.musicGain || !this.musicBuffer) return;
    if (!this.enabled || this.pausedByVisibility || session !== this.playSessionId) return;

    this.stopMusicSource(false);

    const src = this.ctx.createBufferSource();
    src.buffer = this.musicBuffer;
    src.loop = true;
    src.connect(this.musicGain);

    const now = this.ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setValueAtTime(0.0001, now);
    this.musicGain.gain.linearRampToValueAtTime(this.bgVolume, now + 1.1);

    src.start(now);
    this.musicSource = src;
  }

  stopMusicSource(fadeOut = true) {
    const src = this.musicSource;
    this.musicSource = null;
    if (!src || !this.ctx || !this.musicGain) return;

    const now = this.ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(now);

    if (fadeOut) {
      const currentVal = Math.max(0.0001, this.musicGain.gain.value);
      this.musicGain.gain.setValueAtTime(currentVal, now);
      this.musicGain.gain.linearRampToValueAtTime(0.0001, now + 0.3);
      try {
        src.stop(now + 0.32);
      } catch {
        // Игнорируем повторную остановку
      }
      src.onended = () => {
        try {
          src.disconnect();
        } catch {
          // Игнорируем
        }
      };
    } else {
      try {
        src.stop(now);
        src.disconnect();
      } catch {
        // Игнорируем
      }
    }
  }

  ensureFallbackHtmlAudio() {
    if (!this.bgTrack || this.mp3Failed) return null;
    if (this.bgAudio) return this.bgAudio;

    const audioEl = new Audio(this.bgTrack);
    audioEl.loop = true;
    audioEl.preload = 'auto';
    audioEl.playsInline = true;
    audioEl.setAttribute('playsinline', '');
    audioEl.volume = 0;

    audioEl.addEventListener('error', () => {
      this.mp3Failed = true;
      this.cancelMp3Fade();
    });

    this.bgAudio = audioEl;
    return this.bgAudio;
  }

  cancelMp3Fade() {
    if (this.mp3FadeRaf !== null) {
      window.cancelAnimationFrame(this.mp3FadeRaf);
      this.mp3FadeRaf = null;
    }
  }

  fadeHtmlAudioVolume(targetVolume, durationMs, onDone) {
    if (!this.bgAudio) return;
    this.cancelMp3Fade();

    const startVolume = this.bgAudio.volume;
    const startTime = performance.now();

    const step = (now) => {
      const elapsed = now - startTime;
      const t = durationMs <= 0 ? 1 : Math.min(1, elapsed / durationMs);
      const eased = 1 - (1 - t) * (1 - t);
      this.bgAudio.volume = Math.max(
        0,
        Math.min(1, startVolume + (targetVolume - startVolume) * eased)
      );

      if (t < 1) {
        this.mp3FadeRaf = window.requestAnimationFrame(step);
      } else {
        this.mp3FadeRaf = null;
        if (onDone) onDone();
      }
    };

    this.mp3FadeRaf = window.requestAnimationFrame(step);
  }

  startFallbackMusic(session) {
    if (!this.enabled || this.pausedByVisibility || session !== this.playSessionId) return;

    const bgEl = this.ensureFallbackHtmlAudio();
    if (bgEl && !this.mp3Failed) {
      const playPromise = bgEl.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            if (
              this.enabled &&
              !this.pausedByVisibility &&
              !this.mp3Failed &&
              session === this.playSessionId
            ) {
              this.fadeHtmlAudioVolume(this.bgVolume, 1100);
            }
          })
          .catch(() => {
            this.mp3Failed = true;
          });
      } else {
        this.fadeHtmlAudioVolume(this.bgVolume, 1100);
      }
    }
  }

  startBackgroundMusic() {
    if (!this.enabled || this.pausedByVisibility) return;
    const session = ++this.playSessionId;

    if (this.bgTrack && !this.musicLoadFailed && this.ctx) {
      if (this.musicBuffer) {
        this.startGaplessMp3(session);
        return;
      }

      this.loadMusicBuffer().then((decoded) => {
        if (!this.enabled || this.pausedByVisibility || session !== this.playSessionId) return;
        if (decoded) {
          this.startGaplessMp3(session);
        } else {
          this.startFallbackMusic(session);
        }
      });
      return;
    }

    this.startFallbackMusic(session);
  }

  stopBackgroundMusic() {
    this.playSessionId += 1;
    this.stopMusicSource(true);

    if (this.bgAudio) {
      this.fadeHtmlAudioVolume(0, 280, () => {
        if (!this.enabled || this.pausedByVisibility) {
          this.bgAudio.pause();
        }
      });
    }
  }

  setEnabled(on) {
    this.enabled = Boolean(on);
    this.pausedByVisibility = false;

    if (this.enabled) {
      const ctx = this.ensureContext();
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      this.preloadSfx();
      this.startBackgroundMusic();
    } else {
      this.stopBackgroundMusic();
    }
    return this.enabled;
  }

  toggle() {
    return this.setEnabled(!this.enabled);
  }

  handleVisibilityChange(isHidden) {
    if (!this.enabled) return;

    if (isHidden) {
      this.pausedByVisibility = true;
      this.stopBackgroundMusic();
      if (this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    } else {
      this.pausedByVisibility = false;
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.startBackgroundMusic();
    }
  }

  // Тонкий удар оркестрового треугольника на кликах и переходах
  playSoftClick() {
    this.playSample('triangleTap', {
      gain: 0.14,
      rate: 0.98 + Math.random() * 0.04,
      wet: true,
    });
  }

  // Мягкий шорох снега + редкий кристальный звон реального глокеншпиля
  playFrostBrush() {
    if (!this.enabled) return;
    const nowMs = performance.now();
    if (nowMs - this.lastFrostTick < 85) return;
    this.lastFrostTick = nowMs;

    const ctx = this.ensureContext();
    if (!ctx || !this.frostNoiseBuffer || !this.sfxDry || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const snowSrc = ctx.createBufferSource();
    snowSrc.buffer = this.frostNoiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1400 + Math.random() * 800;
    filter.Q.value = 1.3;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.032, now + 0.024);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);

    snowSrc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxDry);
    snowSrc.start(now);

    if (Math.random() < 0.33) {
      const semi = FROST_GLINT_SEMITONES[Math.floor(Math.random() * FROST_GLINT_SEMITONES.length)];
      this.playSample('glockNote', {
        gain: 0.04,
        rate: semitonesToRate(semi),
        wet: true,
        waitIfLoading: false,
      });
    }
  }

  // Восходящее глиссандо глокеншпиля (Db Major) + мягкий удар бубенцов
  playFrostMelt() {
    this.playSample('glockGliss', {
      gain: 0.36,
      rate: semitonesToRate(1),
      wet: true,
    });
    this.playSample('sleighHit', {
      gain: 0.22,
      delay: 0.12,
      wet: true,
    });
  }

  // 7 восходящих нот глокеншпиля + концертной арфы в Db Major
  playBulb(index) {
    const idx = Math.max(0, Number(index) || 0);
    const glockSemi = GLOCK_DB_SEMITONES[idx % GLOCK_DB_SEMITONES.length];
    const harpSemi = HARP_DB_SEMITONES[idx % HARP_DB_SEMITONES.length];

    this.playSample('glockNote', {
      gain: 0.34,
      rate: semitonesToRate(glockSemi),
      wet: true,
    });
    this.playSample('harpNote', {
      gain: 0.16,
      rate: semitonesToRate(harpSemi),
      wet: true,
    });

    if (idx === GLOCK_DB_SEMITONES.length - 1) {
      this.playSample('sleighHit', {
        gain: 0.28,
        delay: 0.08,
        wet: true,
      });
      // Тёплое созвучие Db5 + F5 + Ab5 + Db6 на арфе и глокеншпиле
      [1, 5, 8, 13].forEach((semi, i) => {
        this.playSample('harpNote', {
          gain: 0.14,
          rate: semitonesToRate(semi),
          delay: 0.08 + i * 0.04,
          wet: true,
        });
      });
      this.playSample('glockNote', {
        gain: 0.18,
        rate: semitonesToRate(1),
        delay: 0.14,
        wet: true,
      });
    }
  }

  // Искры на звёздном небе — деликатный щипок концертной арфы в Db Major
  playStarDust() {
    if (!this.enabled) return;
    const nowMs = performance.now();
    if (nowMs - this.lastStarDustTick < 160) return;
    this.lastStarDustTick = nowMs;

    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    const semi = HARP_FAIRY_SEMITONES[Math.floor(Math.random() * HARP_FAIRY_SEMITONES.length)];
    this.playSample('harpNote', {
      gain: 0.13,
      rate: semitonesToRate(semi),
      wet: true,
      waitIfLoading: false,
    });
  }

  // Поимка звезды — перелив Bell Tree + восходящее арпеджио концертной арфы
  playStarCatch() {
    this.playSample('belltree', {
      gain: 0.42,
      wet: true,
    });
    [1, 5, 8, 13].forEach((semi, i) => {
      this.playSample('harpNote', {
        gain: 0.22,
        rate: semitonesToRate(semi),
        delay: i * 0.065,
        wet: true,
      });
    });
  }

  // Развязывание подарка — бубенцы + Bell Tree + праздничный аккорд
  playGiftOpen() {
    this.playSample('sleighShake', {
      gain: 0.38,
      wet: true,
    });
    this.playSample('belltree', {
      gain: 0.34,
      delay: 0.14,
      wet: true,
    });
    this.playSample('glockNote', {
      gain: 0.24,
      rate: semitonesToRate(1),
      delay: 0.22,
      wet: true,
    });
    [1, 5, 8].forEach((semi, i) => {
      this.playSample('harpNote', {
        gain: 0.2,
        rate: semitonesToRate(semi),
        delay: 0.22 + i * 0.045,
        wet: true,
      });
    });
  }
}
