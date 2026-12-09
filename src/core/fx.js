/**
 * 全局粒子引擎：常驻飘雪 + 星光迸发，跑在同一个 canvas 上。
 * 手机端优先：数量自适应屏幕面积，禁用 shadowBlur 等昂贵特效。
 */

const GOLD = '#f6d789';
const IVORY = '#fff3d6';
const RED = '#e2696b';
const BURST_COLORS = [GOLD, IVORY, GOLD, RED];

export class ParticleEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.flakes = [];
    this.sparks = [];
    this.lastT = 0;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.resize = this.resize.bind(this);
    this.loop = this.loop.bind(this);
    window.addEventListener('resize', this.resize);
    this.resize();
    requestAnimationFrame(this.loop);
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.canvas.style.width = `${this.w}px`;
    this.canvas.style.height = `${this.h}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.seedFlakes();
  }

  seedFlakes() {
    const target = this.reducedMotion
      ? 26
      : Math.min(170, Math.round((this.w * this.h) / 9000));
    this.flakes = Array.from({ length: target }, () => this.makeFlake(true));
  }

  makeFlake(anywhere = false) {
    return {
      x: Math.random() * this.w,
      y: anywhere ? Math.random() * this.h : -6,
      r: 0.8 + Math.random() * 2.1,
      speed: 0.22 + Math.random() * 0.55,
      sway: 0.3 + Math.random() * 0.9,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.25 + Math.random() * 0.5,
    };
  }

  /** 星光迸发（最终惊喜 / 全树点亮时使用） */
  spawnBurst(x, y, { count = 70, spread = 4.2 } = {}) {
    if (this.reducedMotion) count = Math.min(count, 16);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (0.6 + Math.random() * 1) * spread;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.2,
        size: 1 + Math.random() * 2.4,
        life: 1,
        decay: 0.006 + Math.random() * 0.012,
        color: BURST_COLORS[(Math.random() * BURST_COLORS.length) | 0],
        twinkle: Math.random() * Math.PI * 2,
        g: 0.035,
      });
    }
    if (this.sparks.length > 900) this.sparks.splice(0, this.sparks.length - 900);
  }

  loop(t) {
    const dt = Math.min(50, t - this.lastT) / 16.7;
    this.lastT = t;
    const { ctx } = this;
    ctx.clearRect(0, 0, this.w, this.h);

    // 飘雪
    ctx.fillStyle = '#eef3fa';
    for (const f of this.flakes) {
      f.y += f.speed * dt;
      if (!this.reducedMotion) f.x += Math.sin(t * 0.0006 * f.sway + f.phase) * 0.35 * dt;
      if (f.y > this.h + 8) Object.assign(f, this.makeFlake(false));
      ctx.globalAlpha = f.alpha;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 星光
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 0.985;
      s.vy = s.vy * 0.985 + s.g * dt;
      s.life -= s.decay * dt;
      if (s.life <= 0) {
        this.sparks.splice(i, 1);
        continue;
      }
      s.twinkle += 0.25 * dt;
      const tw = 0.75 + Math.sin(s.twinkle) * 0.25;
      ctx.globalAlpha = Math.max(0, s.life * tw);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;
    requestAnimationFrame(this.loop);
  }
}

/* 模块级单例：场景直接 burst() 即可 */
let engine = null;

export function initFx() {
  engine ??= new ParticleEngine(document.getElementById('fx-canvas'));
  return engine;
}

export function burst(x, y, opts) {
  engine?.spawnBurst(x, y, opts);
}
