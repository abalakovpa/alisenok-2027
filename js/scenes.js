/**
 * Сдержанный кремовый снегопад для постерной серии + золотые искры на кульминациях.
 * Приглушается при prefers-reduced-motion: reduce.
 */

export class SnowAtmosphere {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.flakes = [];
    this.sparks = [];
    this.width = 0;
    this.height = 0;
    this.rafId = null;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.resize = this.resize.bind(this);
    this.tick = this.tick.bind(this);

    window.addEventListener('resize', this.resize, { passive: true });
    this.resize();
    this.seedFlakes();
    this.drawFrame();

    if (!this.reducedMotion) {
      this.rafId = window.requestAnimationFrame(this.tick);
    }
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  seedFlakes() {
    // Сдержанное количество (<= 34), только кремовые снежинки
    const count = Math.min(34, Math.max(20, Math.round(this.width / 36)));
    this.flakes = Array.from({ length: count }, () => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      r: 0.9 + Math.random() * 1.8,
      vy: 0.24 + Math.random() * 0.48,
      vx: (Math.random() - 0.5) * 0.22,
      alpha: 0.14 + Math.random() * 0.28, // <= 0.42
      phase: Math.random() * Math.PI * 2,
    }));
  }

  burst(x, y, count = 24) {
    if (this.reducedMotion) return;
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.26;
      const speed = 1.4 + Math.random() * 3.3;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.55,
        life: 1,
        decay: 0.019 + Math.random() * 0.016,
        r: 1.4 + Math.random() * 2.2,
        warm: i % 2 === 0,
      });
    }
  }

  drawFrame() {
    const { ctx, width, height } = this;
    ctx.clearRect(0, 0, width, height);

    for (const f of this.flakes) {
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(244, 235, 216, ${f.alpha})`;
      ctx.fill();
    }

    for (const s of this.sparks) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = s.warm
        ? `rgba(240, 213, 143, ${s.life})`
        : `rgba(244, 235, 216, ${s.life})`;
      ctx.fill();
    }
  }

  tick() {
    for (const f of this.flakes) {
      f.phase += 0.011;
      f.y += f.vy;
      f.x += f.vx + Math.sin(f.phase) * 0.12;
      if (f.y > this.height + 6) {
        f.y = -6;
        f.x = Math.random() * this.width;
      }
      if (f.x < -6) f.x = this.width + 6;
      if (f.x > this.width + 6) f.x = -6;
    }

    for (let i = this.sparks.length - 1; i >= 0; i -= 1) {
      const s = this.sparks[i];
      s.x += s.vx;
      s.y += s.vy;
      s.vx *= 0.96;
      s.vy = s.vy * 0.96 + 0.05;
      s.life -= s.decay;
      if (s.life <= 0) {
        this.sparks.splice(i, 1);
      }
    }

    this.drawFrame();
    this.rafId = window.requestAnimationFrame(this.tick);
  }
}

export function vibrate(pattern = 14) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Тихо игнорируем неподдерживаемые браузеры
  }
}
