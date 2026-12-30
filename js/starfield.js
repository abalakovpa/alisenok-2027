/**
 * Интерактивное звёздное небо и светосильная комета (Scene 3) на high-DPI canvas.
 * - ~45 мерцающих фоновых звёзд поверх астрофотографии.
 * - Комета с мягким гало, горячим ядром, 4-лучевой оптической дифракцией
 *   и шлейфом из 55+ частиц звёздной пыли.
 * - Прикосновение/перетаскивание рождает золотые искры и мягко притягивает комету.
 * - Поймать (радиус 72px) -> золотая вспышка-кольцо + 70 частиц + сияние созвездия.
 */

export class StarSky {
  constructor({ canvas, sceneEl, onCatch, onTouchSparkle }) {
    this.canvas = canvas;
    this.sceneEl = sceneEl;
    this.onCatch = onCatch;
    this.onTouchSparkle = onTouchSparkle;
    this.ctx = canvas.getContext('2d');

    this.width = 0;
    this.height = 0;
    this.rafId = null;
    this.active = false;
    this.caught = false;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.stars = [];
    this.constellationNodes = [];
    this.trail = [];
    this.dust = [];
    this.touchSparks = [];
    this.novaParticles = [];
    this.novaRing = null;
    this.constellationAlpha = 0;

    this.pointer = { active: false, x: 0, y: 0 };
    this.magnetic = { x: 0, y: 0 };

    this.arc = {
      dir: 1,
      progress: 0.18,
      duration: 4.1,
      pauseRemaining: 0,
      startX: 0,
      startY: 0,
      ctrlX: 0,
      ctrlY: 0,
      endX: 0,
      endY: 0,
    };

    this.cometPos = { x: 0, y: 0, vx: 0, vy: 0, visible: false };
    this.lastTime = 0;
    this.elapsed = 0;

    this.tick = this.tick.bind(this);
    this.bindEvents();
  }

  resize() {
    const rect = this.sceneEl.getBoundingClientRect();
    const width = Math.max(300, Math.round(rect.width || window.innerWidth));
    const height = Math.max(520, Math.round(rect.height || window.innerHeight));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.width = width;
    this.height = height;
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (this.stars.length === 0) {
      this.seedSky();
    }
    this.configureArc(this.arc.dir, this.arc.progress);
    this.updateCometPosition(0.016);
    if (this.reducedMotion) {
      this.drawFrame();
    }
  }

  seedSky() {
    const w = this.width || 390;
    const h = this.height || 844;
    this.stars = Array.from({ length: 46 }, (_, i) => ({
      x: Math.random() * w,
      y: h * (0.08 + Math.random() * 0.66),
      r: 0.6 + Math.random() * 1.15,
      baseAlpha: 0.28 + Math.random() * 0.45,
      amp: 0.16 + Math.random() * 0.28,
      speed: 1.1 + Math.random() * 2.2,
      phase: Math.random() * Math.PI * 2,
      gold: i % 3 === 0,
    }));

    this.constellationNodes = [
      { x: w * 0.18, y: h * 0.22 },
      { x: w * 0.34, y: h * 0.17 },
      { x: w * 0.51, y: h * 0.25 },
      { x: w * 0.68, y: h * 0.19 },
      { x: w * 0.83, y: h * 0.27 },
    ];
  }

  configureArc(dir = 1, initialProgress = 0) {
    const w = this.width || 390;
    const h = this.height || 844;

    const topBand = h * (0.19 + Math.random() * 0.12);
    const midBand = h * (0.33 + Math.random() * 0.14);
    const curveDrop = h * (0.05 + Math.random() * 0.08);

    this.arc.dir = dir;
    this.arc.progress = initialProgress;
    this.arc.duration = 3.9 + Math.random() * 0.7;
    this.arc.pauseRemaining = 0;

    if (dir > 0) {
      this.arc.startX = -36;
      this.arc.startY = topBand;
      this.arc.ctrlX = w * 0.48;
      this.arc.ctrlY = Math.min(topBand, midBand) - curveDrop;
      this.arc.endX = w + 36;
      this.arc.endY = midBand;
    } else {
      this.arc.startX = w + 36;
      this.arc.startY = topBand + 14;
      this.arc.ctrlX = w * 0.52;
      this.arc.ctrlY = Math.min(topBand, midBand) - curveDrop;
      this.arc.endX = -36;
      this.arc.endY = midBand + 12;
    }

    this.trail = [];
    this.magnetic.x = 0;
    this.magnetic.y = 0;
  }

  reset() {
    this.caught = false;
    this.trail = [];
    this.dust = [];
    this.touchSparks = [];
    this.novaParticles = [];
    this.novaRing = null;
    this.constellationAlpha = 0;
    this.pointer.active = false;
    this.configureArc(1, 0.18);
    this.updateCometPosition(0.016);
    if (this.reducedMotion) {
      this.drawFrame();
    }
  }

  start() {
    this.active = true;
    this.resize();
    if (!this.caught && !this.cometPos.visible) {
      this.configureArc(this.arc.dir, 0.18);
      this.updateCometPosition(0.016);
    }

    if (this.reducedMotion) {
      this.drawFrame();
      return;
    }

    if (!this.rafId) {
      this.lastTime = performance.now();
      this.rafId = window.requestAnimationFrame(this.tick);
    }
  }

  pause() {
    this.active = false;
    if (this.rafId) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  updateCometPosition(dt) {
    if (this.caught) {
      this.cometPos.visible = false;
      return;
    }

    if (this.reducedMotion) {
      this.cometPos.x = (this.width || 390) * 0.54;
      this.cometPos.y = (this.height || 844) * 0.34;
      this.cometPos.vx = 1;
      this.cometPos.vy = 0.25;
      this.cometPos.visible = true;
      return;
    }

    if (this.arc.pauseRemaining > 0) {
      this.arc.pauseRemaining -= dt;
      this.cometPos.visible = false;
      if (this.arc.pauseRemaining <= 0) {
        this.configureArc(-this.arc.dir, 0);
      }
      return;
    }

    this.arc.progress += dt / this.arc.duration;
    if (this.arc.progress >= 1) {
      this.arc.pauseRemaining = 0.55;
      this.cometPos.visible = false;
      return;
    }

    const t = this.arc.progress;
    const omt = 1 - t;
    const baseX = omt * omt * this.arc.startX + 2 * omt * t * this.arc.ctrlX + t * t * this.arc.endX;
    const baseY = omt * omt * this.arc.startY + 2 * omt * t * this.arc.ctrlY + t * t * this.arc.endY;

    // Лёгкое магнитное притяжение к пальцу/курсору
    let targetMagX = 0;
    let targetMagY = 0;
    if (this.pointer.active) {
      const dx = this.pointer.x - baseX;
      const dy = this.pointer.y - baseY;
      const dist = Math.hypot(dx, dy);
      if (dist > 4 && dist < 280) {
        const pull = Math.min(72, dist * 0.34);
        targetMagX = (dx / dist) * pull;
        targetMagY = (dy / dist) * pull;
      }
    }

    const lerp = Math.min(1, dt * 4.5);
    this.magnetic.x += (targetMagX - this.magnetic.x) * lerp;
    this.magnetic.y += (targetMagY - this.magnetic.y) * lerp;

    const x = baseX + this.magnetic.x;
    const y = baseY + this.magnetic.y;

    const prevX = this.cometPos.visible ? this.cometPos.x : x - this.arc.dir * 4;
    const prevY = this.cometPos.visible ? this.cometPos.y : y;

    this.cometPos.x = x;
    this.cometPos.y = y;
    this.cometPos.vx = x - prevX;
    this.cometPos.vy = y - prevY;
    this.cometPos.visible = true;

    this.trail.push({ x, y });
    if (this.trail.length > 24) {
      this.trail.shift();
    }

    // Непрерывный поток золотистой пыли за кометой (55+ частиц в воздухе)
    for (let i = 0; i < 3; i += 1) {
      this.dust.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 8,
        vx: -this.cometPos.vx * 0.08 + (Math.random() - 0.5) * 0.55,
        vy: -this.cometPos.vy * 0.08 + (Math.random() - 0.5) * 0.55 + 0.12,
        r: 0.7 + Math.random() * 1.8,
        life: 1,
        decay: 0.011 + Math.random() * 0.013,
        phase: Math.random() * Math.PI * 2,
        gold: i !== 0,
      });
    }
    if (this.dust.length > 96) {
      this.dust.splice(0, this.dust.length - 96);
    }
  }

  spawnTouchSparkles(x, y, count = 3) {
    if (this.onTouchSparkle) {
      this.onTouchSparkle();
    }
    if (this.reducedMotion) return;
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.35 + Math.random() * 1.3;
      this.touchSparks.push({
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 10,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.25,
        r: 0.9 + Math.random() * 1.7,
        life: 1,
        decay: 0.025 + Math.random() * 0.02,
      });
    }
    if (this.touchSparks.length > 60) {
      this.touchSparks.splice(0, this.touchSparks.length - 60);
    }
  }

  triggerCatch(originX, originY) {
    if (this.caught) return;
    this.caught = true;
    this.pointer.active = false;

    const cx = typeof originX === 'number' ? originX : (this.width || 390) * 0.5;
    const cy = typeof originY === 'number' ? originY : (this.height || 844) * 0.34;

    this.novaRing = { x: cx, y: cy, r: 8, maxR: Math.max(this.width, 320) * 0.65, life: 1 };
    this.constellationAlpha = 0.95;

    if (!this.reducedMotion) {
      for (let i = 0; i < 72; i += 1) {
        const angle = (Math.PI * 2 * i) / 72 + (Math.random() - 0.5) * 0.2;
        const speed = 1.2 + Math.random() * 5.2;
        this.novaParticles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.4,
          r: 1.1 + Math.random() * 2.4,
          life: 1,
          decay: 0.012 + Math.random() * 0.012,
          gold: i % 3 !== 0,
        });
      }
    }

    if (this.onCatch) {
      this.onCatch({ clientX: cx, clientY: cy });
    }
  }

  updateParticles(dt) {
    const scale = dt * 60;

    for (let i = this.dust.length - 1; i >= 0; i -= 1) {
      const p = this.dust[i];
      p.x += p.vx * scale;
      p.y += p.vy * scale;
      p.phase += 0.14 * scale;
      p.life -= p.decay * scale;
      if (p.life <= 0) this.dust.splice(i, 1);
    }

    for (let i = this.touchSparks.length - 1; i >= 0; i -= 1) {
      const s = this.touchSparks[i];
      s.x += s.vx * scale;
      s.y += s.vy * scale;
      s.life -= s.decay * scale;
      if (s.life <= 0) this.touchSparks.splice(i, 1);
    }

    for (let i = this.novaParticles.length - 1; i >= 0; i -= 1) {
      const n = this.novaParticles[i];
      n.x += n.vx * scale;
      n.y += n.vy * scale;
      n.vx *= 0.965;
      n.vy = n.vy * 0.965 + 0.03 * scale;
      n.life -= n.decay * scale;
      if (n.life <= 0) this.novaParticles.splice(i, 1);
    }

    if (this.novaRing) {
      this.novaRing.r += (this.novaRing.maxR - this.novaRing.r) * Math.min(1, dt * 4.4);
      this.novaRing.life -= dt * 0.9;
      if (this.novaRing.life <= 0) this.novaRing = null;
    }

    if (this.constellationAlpha > 0.24) {
      this.constellationAlpha = Math.max(0.24, this.constellationAlpha - dt * 0.55);
    }
  }

  drawFrame() {
    const { ctx, width, height } = this;
    ctx.clearRect(0, 0, width, height);

    // 1. Мерцающие фоновые звёзды
    for (const s of this.stars) {
      const alpha = this.reducedMotion
        ? s.baseAlpha
        : Math.max(0.08, s.baseAlpha + Math.sin(this.elapsed * s.speed + s.phase) * s.amp);
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = s.gold
        ? `rgba(240, 213, 143, ${alpha})`
        : `rgba(244, 235, 216, ${alpha})`;
      ctx.fill();
    }

    // 2. Мягкое созвездие после поимки звезды
    if (this.caught && this.constellationAlpha > 0 && this.constellationNodes.length > 1) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(240, 213, 143, ${this.constellationAlpha * 0.5})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      this.constellationNodes.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();

      for (const pt of this.constellationNodes) {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 248, 224, ${this.constellationAlpha})`;
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 3. Звёздная пыль шлейфа кометы
    for (const p of this.dust) {
      const flicker = 0.65 + 0.35 * Math.sin(p.phase);
      const a = p.life * flicker * 0.85;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.gold
        ? `rgba(240, 213, 143, ${a})`
        : `rgba(255, 250, 236, ${a})`;
      ctx.fill();
    }

    // 4. Световая лента хвоста + голова кометы с дифракционными лучами
    if (this.cometPos.visible && !this.caught) {
      if (this.trail.length > 2) {
        for (let i = 1; i < this.trail.length; i += 1) {
          const t = i / (this.trail.length - 1);
          const p0 = this.trail[i - 1];
          const p1 = this.trail[i];
          ctx.strokeStyle = `rgba(248, 226, 176, ${t * t * 0.42})`;
          ctx.lineWidth = Math.max(0.8, t * 8.5);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
      }

      const { x, y } = this.cometPos;

      // Широкое янтарно-золотое гало
      const outerHalo = ctx.createRadialGradient(x, y, 2, x, y, 40);
      outerHalo.addColorStop(0, 'rgba(255, 244, 212, 0.72)');
      outerHalo.addColorStop(0.32, 'rgba(240, 213, 143, 0.34)');
      outerHalo.addColorStop(1, 'rgba(214, 166, 69, 0)');
      ctx.fillStyle = outerHalo;
      ctx.beginPath();
      ctx.arc(x, y, 40, 0, Math.PI * 2);
      ctx.fill();

      // 4-лучевая оптическая дифракция (как на ночной астрофотографии)
      this.drawSpike(x, y, 36, 0, 1.8, 0.85);
      this.drawSpike(x, y, 28, Math.PI / 2, 1.6, 0.8);
      this.drawSpike(x, y, 13, Math.PI / 4, 1.0, 0.42);
      this.drawSpike(x, y, 13, -Math.PI / 4, 1.0, 0.42);

      // Горячее бело-золотое ядро
      const coreGrad = ctx.createRadialGradient(x, y, 0.5, x, y, 11);
      coreGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      coreGrad.addColorStop(0.45, 'rgba(255, 246, 214, 0.92)');
      coreGrad.addColorStop(1, 'rgba(240, 213, 143, 0)');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(x, y, 11, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Искры прикосновений пальца по небу
    for (const s of this.touchSparks) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(240, 213, 143, ${s.life * 0.9})`;
      ctx.fill();
    }

    // 6. Вспышка исполнения желания (кольцо + 70 частиц)
    if (this.novaRing) {
      const nr = this.novaRing;
      ctx.strokeStyle = `rgba(255, 240, 196, ${Math.max(0, nr.life * 0.72)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(nr.x, nr.y, nr.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (const n of this.novaParticles) {
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
      ctx.fillStyle = n.gold
        ? `rgba(240, 213, 143, ${n.life})`
        : `rgba(255, 252, 242, ${n.life})`;
      ctx.fill();
    }

    ctx.restore();
  }

  drawSpike(cx, cy, length, angle, thickness, alpha) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    const grad = ctx.createLinearGradient(-length, 0, length, 0);
    grad.addColorStop(0, 'rgba(255, 248, 224, 0)');
    grad.addColorStop(0.5, `rgba(255, 252, 238, ${alpha})`);
    grad.addColorStop(1, 'rgba(255, 248, 224, 0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-length, 0);
    ctx.lineTo(0, -thickness);
    ctx.lineTo(length, 0);
    ctx.lineTo(0, thickness);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  tick(now) {
    if (!this.active) {
      this.rafId = null;
      return;
    }

    const dt = Math.min(0.05, Math.max(0.004, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    this.updateCometPosition(dt);
    this.updateParticles(dt);
    this.drawFrame();

    this.rafId = window.requestAnimationFrame(this.tick);
  }

  getPoint(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
  }

  checkCatchAt(x, y) {
    if (this.caught || !this.cometPos.visible) return false;
    const dist = Math.hypot(x - this.cometPos.x, y - this.cometPos.y);
    if (dist <= 72) {
      this.triggerCatch(this.cometPos.x, this.cometPos.y);
      return true;
    }
    return false;
  }

  bindEvents() {
    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.caught) return;
      const pt = this.getPoint(e);
      this.pointer.active = true;
      this.pointer.x = pt.x;
      this.pointer.y = pt.y;
      this.spawnTouchSparkles(pt.x, pt.y, 4);
      this.checkCatchAt(pt.x, pt.y);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.caught) return;
      const pt = this.getPoint(e);
      this.pointer.active = true;
      this.pointer.x = pt.x;
      this.pointer.y = pt.y;
      if (e.buttons > 0 || e.pointerType === 'touch') {
        this.spawnTouchSparkles(pt.x, pt.y, 2);
      }
      this.checkCatchAt(pt.x, pt.y);
    });

    const release = () => {
      this.pointer.active = false;
    };
    this.canvas.addEventListener('pointerup', release);
    this.canvas.addEventListener('pointercancel', release);
    this.canvas.addEventListener('pointerleave', release);

    this.canvas.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && !this.caught) {
        e.preventDefault();
        this.triggerCatch(this.cometPos.x || this.width * 0.5, this.cometPos.y || this.height * 0.34);
      }
    });
  }
}
