/**
 * Полноэкранное замёрзшее стекло (canvas) на 100dvh.
 * Непрозрачный многослойный иней полностью скрывает снимок до расчистки.
 * Стирание кистью 26px по центральной сетке 14×18 (игнорируя внешние 10% краёв), порог 64%.
 */

export class FrostWindow {
  constructor({ canvas, sceneEl, meterFill, onProgress, onClear, onBrush }) {
    this.canvas = canvas;
    this.sceneEl = sceneEl;
    this.meterFill = meterFill;
    this.onProgress = onProgress;
    this.onClear = onClear;
    this.onBrush = onBrush;

    this.ctx = canvas.getContext('2d');
    this.isDrawing = false;
    this.isCleared = false;
    this.lastPoint = null;
    this.width = 0;
    this.height = 0;

    this.cols = 14;
    this.rows = 18;
    // Фокус на центральной области со снимком (x: 8%..92%, y: 12%..74%, где лица и огни)
    this.minCol = Math.floor(this.cols * 0.08);
    this.maxCol = Math.ceil(this.cols * 0.92) - 1;
    this.minRow = Math.floor(this.rows * 0.12);
    this.maxRow = Math.ceil(this.rows * 0.74) - 1;
    this.totalActiveCells = (this.maxCol - this.minCol + 1) * (this.maxRow - this.minRow + 1);

    this.visited = new Uint8Array(this.cols * this.rows);
    this.clearedCount = 0;
    this.threshold = 0.80;

    this.bindEvents();
  }

  initOrReset() {
    this.isCleared = false;
    this.isDrawing = false;
    this.lastPoint = null;
    this.visited.fill(0);
    this.clearedCount = 0;
    this.sceneEl.classList.remove('is-cleared');
    this.setMeter(0);
    this.resizeAndPaint();
  }

  resizeAndPaint() {
    const rect = this.sceneEl.getBoundingClientRect();
    const width = Math.max(300, Math.round(rect.width || window.innerWidth));
    const height = Math.max(520, Math.round(rect.height || window.innerHeight));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.width = width;
    this.height = height;
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.paintFrost();
  }

  paintFrost() {
    const { ctx, width, height } = this;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, width, height);

    // 1. Полностью непрозрачная матовая ледяная основа (снимок не просвечивает)
    ctx.fillStyle = '#dce5dc';
    ctx.fillRect(0, 0, width, height);

    const baseGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.45,
      width * 0.08,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.78
    );
    baseGrad.addColorStop(0, 'rgba(244, 243, 236, 0.99)');
    baseGrad.addColorStop(0.55, 'rgba(222, 231, 223, 0.995)');
    baseGrad.addColorStop(1, 'rgba(187, 204, 193, 1)');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, width, height);

    // 2. Тёплое морозное сияние в центре
    const centerGlow = ctx.createRadialGradient(
      width * 0.5,
      height * 0.46,
      10,
      width * 0.5,
      height * 0.46,
      width * 0.65
    );
    centerGlow.addColorStop(0, 'rgba(252, 249, 242, 0.62)');
    centerGlow.addColorStop(1, 'rgba(244, 235, 216, 0)');
    ctx.fillStyle = centerGlow;
    ctx.fillRect(0, 0, width, height);

    // 3. Плотное зерно кристаллов инея по всему стеклу
    ctx.save();
    const crystalCount = Math.round((width * height) / 360);
    for (let i = 0; i < crystalCount; i += 1) {
      const x = Math.random() * width;
      const y = Math.random() * height;
      const r = 0.6 + Math.random() * 2.2;
      ctx.fillStyle =
        i % 3 === 0
          ? `rgba(255, 253, 248, ${0.28 + Math.random() * 0.44})`
          : `rgba(176, 196, 184, ${0.18 + Math.random() * 0.28})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Перистые морозные ветки от краёв и углов
    ctx.lineCap = 'round';
    const frondCount = 34;
    for (let f = 0; f < frondCount; f += 1) {
      const edge = f % 4;
      let startX = Math.random() * width;
      let startY = Math.random() * height;
      if (edge === 0) startY = Math.random() * 24;
      if (edge === 1) startX = width - Math.random() * 24;
      if (edge === 2) startY = height - Math.random() * 24;
      if (edge === 3) startX = Math.random() * 24;

      const baseAngle =
        Math.atan2(height * 0.5 - startY, width * 0.5 - startX) + (Math.random() - 0.5) * 0.95;
      const stemLen = 64 + Math.random() * 140;
      const endX = startX + Math.cos(baseAngle) * stemLen;
      const endY = startY + Math.sin(baseAngle) * stemLen;

      ctx.strokeStyle = 'rgba(255, 253, 248, 0.56)';
      ctx.lineWidth = 1.1 + Math.random() * 1.1;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      // Боковые кристаллы вдоль ветки
      const needles = 6 + Math.floor(Math.random() * 5);
      for (let n = 1; n <= needles; n += 1) {
        const t = n / (needles + 1);
        const bx = startX + (endX - startX) * t;
        const by = startY + (endY - startY) * t;
        const nLen = (1 - t * 0.45) * (16 + Math.random() * 26);

        ctx.strokeStyle = 'rgba(255, 253, 248, 0.44)';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(baseAngle + 0.62) * nLen, by + Math.sin(baseAngle + 0.62) * nLen);
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(baseAngle - 0.62) * nLen, by + Math.sin(baseAngle - 0.62) * nLen);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  setMeter(ratio) {
    if (!this.meterFill) return;
    const clamped = Math.max(0, Math.min(1, ratio));
    this.meterFill.style.transform = `scaleX(${clamped})`;
  }

  getPoint(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
  }

  eraseAt(x, y) {
    const { ctx } = this;
    const radius = 34;

    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    const brush = ctx.createRadialGradient(x, y, radius * 0.2, x, y, radius);
    brush.addColorStop(0, 'rgba(0, 0, 0, 0.96)');
    brush.addColorStop(0.6, 'rgba(0, 0, 0, 0.64)');
    brush.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = brush;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    this.markCells(x, y, radius * 0.82);
  }

  markCells(x, y, radius) {
    const cellW = this.width / this.cols;
    const cellH = this.height / this.rows;
    const minCol = Math.max(this.minCol, Math.floor((x - radius) / cellW));
    const maxCol = Math.min(this.maxCol, Math.floor((x + radius) / cellW));
    const minRow = Math.max(this.minRow, Math.floor((y - radius) / cellH));
    const maxRow = Math.min(this.maxRow, Math.floor((y + radius) / cellH));

    for (let r = minRow; r <= maxRow; r += 1) {
      for (let c = minCol; c <= maxCol; c += 1) {
        const idx = r * this.cols + c;
        if (!this.visited[idx]) {
          this.visited[idx] = 1;
          this.clearedCount += 1;
        }
      }
    }

    const ratio = this.clearedCount / this.totalActiveCells;
    const normalized = ratio / this.threshold;
    this.setMeter(normalized);
    if (this.onProgress) this.onProgress(normalized);

    if (ratio >= this.threshold && !this.isCleared) {
      this.meltAll();
    }
  }

  meltAll() {
    if (this.isCleared) return;
    this.isCleared = true;
    this.isDrawing = false;
    this.setMeter(1);
    this.sceneEl.classList.add('is-cleared');
    if (this.onClear) this.onClear();
  }

  bindEvents() {
    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.isCleared) return;
      this.isDrawing = true;
      this.canvas.setPointerCapture?.(e.pointerId);
      const pt = this.getPoint(e);
      this.lastPoint = pt;
      this.eraseAt(pt.x, pt.y);
      if (this.onBrush) this.onBrush(e);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.isDrawing || this.isCleared) return;
      const pt = this.getPoint(e);
      if (this.lastPoint) {
        const dx = pt.x - this.lastPoint.x;
        const dy = pt.y - this.lastPoint.y;
        const dist = Math.hypot(dx, dy);
        const steps = Math.max(1, Math.ceil(dist / 10));
        for (let i = 1; i <= steps; i += 1) {
          const t = i / steps;
          this.eraseAt(this.lastPoint.x + dx * t, this.lastPoint.y + dy * t);
        }
      } else {
        this.eraseAt(pt.x, pt.y);
      }
      this.lastPoint = pt;
      if (this.onBrush) this.onBrush(e);
    });

    const stop = () => {
      this.isDrawing = false;
      this.lastPoint = null;
    };

    this.canvas.addEventListener('pointerup', stop);
    this.canvas.addEventListener('pointercancel', stop);
    this.canvas.addEventListener('pointerleave', stop);
  }
}
