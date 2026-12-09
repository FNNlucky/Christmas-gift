/**
 * Christmas Tree 场景：中央一棵 WebGL 粒子圣诞树（移植自 starlit-christmas-main, MIT）。
 * 5 个装饰物可点击：每点亮一个 → 对应一组螺旋灯带渐亮（uLit uniform）；
 * 部分装饰物弹出 Polaroid 照片。全部点亮 → 树体全亮 + 树顶星增辉 + 星光绽放，树下浮现礼物盒。
 * WebGL 不可用时回退为静态 SVG 圣诞树（保留原有灯串分组逻辑）。
 */

import { christmasConfig as cfg } from '../config/christmas.config.js';
import { navigate } from '../core/scene-manager.js';
import { audio } from '../core/audio.js';
import { burst } from '../core/fx.js';
import { createParticleTree } from '../core/particle-tree.js';
import {
  isOrnamentUnlocked,
  unlockOrnament,
  unlockedCount,
} from '../core/store.js';
import { showPolaroid } from '../components/polaroid.js';
import { giftBoxMarkup } from '../components/gift.js';
import '../styles/tree.css';

const LIGHT_COLORS = ['#f6d789', '#e2696b', '#fff3d6', '#ffd27a', '#f2a0a2'];

/** SVG 兜底树的灯串行（每行沿树枝下缘排布） */
const LIGHT_ROWS = [
  { y: 95, x1: 121, x2: 179, n: 5 },
  { y: 150, x1: 105, x2: 195, n: 7 },
  { y: 190, x1: 92, x2: 208, n: 7 },
  { y: 235, x1: 83, x2: 217, n: 9 },
  { y: 275, x1: 52, x2: 248, n: 9 },
];

/** SVG 兜底树的包围盒（相对舞台的百分比，用于装饰物锚点对齐） */
const SVG_TREE_BOX = { left: 13.3, top: 6.8, width: 73.3, height: 78.5 };

function starPath(cx, cy, outer, inner, points = 5) {
  let d = '';
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI * i) / points - Math.PI / 2;
    d += `${i === 0 ? 'M' : 'L'}${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }
  return `${d}Z`;
}

const ORNAMENT_ICONS = {
  star: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="${starPath(12, 12.5, 9.5, 4.2)}"
            fill="currentColor" stroke="rgba(255,243,214,.5)" stroke-width=".6"/>
    </svg>`,
  bell: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2.6c3.6 0 5.7 2.5 5.9 5.6l.3 3.9c.1 1.1.5 2.1 1.1 3l.5.7H4.2l.5-.7c.6-.9 1-1.9 1.1-3l.3-3.9C6.3 5.1 8.4 2.6 12 2.6z"
            fill="currentColor"/>
      <circle cx="12" cy="18.6" r="1.5" fill="currentColor"/>
      <path d="M9.6 20.9c.5.9 1.4 1.4 2.4 1.4s1.9-.5 2.4-1.4" fill="none"
            stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
    </svg>`,
  'ball-red': ballMarkup('#c85a5e'),
  'ball-gold': ballMarkup('#e0aa4e'),
  candy: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path class="candy-base" d="M8.6 21.4V9.2a5.4 5.4 0 0 1 10.8 0v1.6" fill="none"
            stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/>
      <path class="candy-stripe" d="M8.6 21.4V9.2a5.4 5.4 0 0 1 10.8 0v1.6" fill="none"
            stroke="#c85a5e" stroke-width="3.6" stroke-linecap="round" stroke-dasharray="3.4 4.6"/>
    </svg>`,
};

function ballMarkup(color) {
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M10.8 4.6h2.4v2.2h-2.4z" fill="#c9a45e"/>
      <path d="M10.4 3.4h3.2" stroke="#c9a45e" stroke-width="1.6" stroke-linecap="round"/>
      <circle cx="12" cy="14" r="7.2" fill="${color}"/>
      <ellipse cx="9.6" cy="11" rx="2.2" ry="3" fill="rgba(255,255,255,.35)"/>
    </svg>`;
}

/** 构建 SVG 兜底树（含 5 组灯串），仅在 WebGL 不可用时渲染 */
function buildFallbackSvg() {
  const bulbs = [];
  let idx = 0;
  for (const row of LIGHT_ROWS) {
    const midX = (row.x1 + row.x2) / 2;
    bulbs.push(
      `<path class="bulb-wire" d="M${row.x1},${row.y} Q${midX},${row.y - 9} ${row.x2},${row.y}"/>`
    );
    for (let i = 0; i < row.n; i++) {
      const t = row.n === 1 ? 0.5 : i / (row.n - 1);
      const px = row.x1 + (row.x2 - row.x1) * t;
      const qy = row.y - 9 * (1 - Math.pow(2 * t - 1, 2)) * 0.5;
      const color = LIGHT_COLORS[idx % LIGHT_COLORS.length];
      const group = idx % 5;
      bulbs.push(
        `<circle class="bulb" data-group="${group}" cx="${px.toFixed(1)}" cy="${qy.toFixed(1)}"
          r="3.3" style="--on:${color};--delay:${((idx * 137) % 1700) / 1000}s"/>`
      );
      idx++;
    }
  }

  return `
    <svg class="tree-svg" viewBox="0 0 300 340" aria-hidden="true">
      <ellipse class="tree-shadow" cx="150" cy="322" rx="118" ry="12"/>
      <rect class="tree-trunk" x="136" y="284" width="28" height="38" rx="5"/>
      <polygon class="tree-tier t3" points="150,150 40,290 260,290"/>
      <polygon class="tree-tier t2" points="150,95 62,225 238,225"/>
      <polygon class="tree-tier t1" points="150,45 80,165 220,165"/>
      <g class="bulbs">${bulbs.join('')}</g>
      <g class="topper">
        <circle class="topper-halo" cx="150" cy="40" r="26"/>
        <path class="topper-star" d="${starPath(150, 40, 17, 7)}"/>
      </g>
    </svg>`;
}

export const treeScene = {
  mount(el) {
    const { treeScene: copy } = cfg;
    el.innerHTML = `
      <header class="tree-head">
        <p class="tree-hint" data-role="hint">${copy.hint}</p>
        <div class="tree-progress" data-role="progress" aria-label="${copy.progressLabel}"></div>
      </header>
      <div class="tree-stage" data-role="stage">
        <canvas class="tree-canvas" data-role="canvas" aria-hidden="true"></canvas>
        <div class="tree-anchor" data-role="anchor">
          <div class="gift-slot" data-role="gift-slot">
            <button class="gift-hit" type="button" data-role="gift" aria-label="打开神秘礼物">
              ${giftBoxMarkup()}
            </button>
            <p class="gift-slot-label">${copy.giftLabel}</p>
          </div>
        </div>
        <div class="tree-toast" data-role="toast" role="status"></div>
      </div>`;

    const stage = el.querySelector('[data-role=stage]');
    const canvas = el.querySelector('[data-role=canvas]');
    const anchor = el.querySelector('[data-role=anchor]');
    const progressEl = el.querySelector('[data-role=progress]');
    const hintEl = el.querySelector('[data-role=hint]');
    const toastEl = el.querySelector('[data-role=toast]');
    const giftSlot = el.querySelector('[data-role=gift-slot]');
    const total = cfg.ornaments.length;
    let toastTimer = null;
    let engine = null;
    let svgBulbs = [];

    // ---- 初始化渲染器：优先 WebGL 粒子树，失败回退 SVG ----
    engine = createParticleTree(canvas);
    if (!engine) {
      stage.classList.add('is-fallback');
      canvas.remove();
      anchor.insertAdjacentHTML('beforebegin', buildFallbackSvg());
      svgBulbs = [...el.querySelectorAll('.bulb')];
    }
    layoutAnchor();

    function layoutAnchor() {
      if (engine) {
        const box = engine.project();
        anchor.style.left = `${box.left}px`;
        anchor.style.top = `${box.top}px`;
        anchor.style.width = `${box.right - box.left}px`;
        anchor.style.height = `${Math.max(80, box.bottom - box.top)}px`;
      } else {
        anchor.style.left = `${SVG_TREE_BOX.left}%`;
        anchor.style.top = `${SVG_TREE_BOX.top}%`;
        anchor.style.width = `${SVG_TREE_BOX.width}%`;
        anchor.style.height = `${SVG_TREE_BOX.height}%`;
      }
    }
    const onResize = () => requestAnimationFrame(layoutAnchor);
    window.addEventListener('resize', onResize);

    // ---- 渲染装饰物按钮（坐标为树包围盒百分比） ----
    for (const o of cfg.ornaments) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ornament';
      btn.style.left = `${o.x}%`;
      btn.style.top = `${o.y}%`;
      btn.innerHTML = ORNAMENT_ICONS[o.type] ?? ORNAMENT_ICONS.bell;
      btn.setAttribute('aria-label', o.label);
      btn.dataset.id = o.id;
      if (isOrnamentUnlocked(o.id)) btn.classList.add('is-used');
      btn.addEventListener('click', () => handleOrnamentClick(o, btn));
      anchor.appendChild(btn);
    }

    // ---- 视差指针（轻微转动 / 倾斜粒子树） ----
    const onPointer = (e) => {
      if (!engine) return;
      const r = stage.getBoundingClientRect();
      engine.setPointer((e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5);
    };
    stage.addEventListener('pointermove', onPointer);

    // ---- 恢复进度（从终章返回等场景） ----
    if (unlockedCount() > 0) {
      for (const o of cfg.ornaments) {
        if (isOrnamentUnlocked(o.id)) lightGroup(o.lightGroup, true);
      }
    }
    updateProgress();
    if (unlockedCount() === total) {
      stage.classList.add('is-complete');
      engine?.setComplete(true);
      giftSlot.classList.add('is-show');
      hintEl.textContent = copy.completeHint;
    }

    function handleOrnamentClick(o, btn) {
      if (isOrnamentUnlocked(o.id)) return;
      unlockOrnament(o.id);
      btn.classList.add('is-used');
      audio.chime(o.lightGroup);
      lightGroup(o.lightGroup);
      updateProgress();
      showToast(o.memoryLine);

      const done = unlockedCount() === total;
      if (o.photoId) {
        setTimeout(() => showPolaroid(o.photoId), done ? 900 : 700);
      }
      if (done) completeTree();
    }

    function lightGroup(group, instant = false) {
      if (engine) {
        engine.setGroupLit(group, true);
        return;
      }
      const targets = svgBulbs.filter((b) => b.dataset.group === String(group));
      targets.forEach((b, i) => {
        if (instant) {
          b.classList.add('is-lit');
        } else {
          setTimeout(() => b.classList.add('is-lit'), i * 85);
        }
      });
    }

    function updateProgress() {
      const lit = unlockedCount();
      progressEl.innerHTML = cfg.ornaments
        .map(
          (_, i) =>
            `<span class="tree-dot${i < lit ? ' is-lit' : ''}"></span>`
        )
        .join('') + `<span class="tree-count">${lit} / ${total}</span>`;
    }

    function showToast(text) {
      clearTimeout(toastTimer);
      toastEl.textContent = text;
      toastEl.classList.add('is-show');
      toastTimer = setTimeout(() => toastEl.classList.remove('is-show'), 2100);
    }

    function completeTree() {
      stage.classList.add('is-complete');
      engine?.setComplete(true);
      engine?.pulse();
      hintEl.textContent = cfg.treeScene.completeHint;
      const rect = anchor.getBoundingClientRect();
      const starX = rect.left + rect.width * 0.5;
      const starY = rect.top;
      burst(starX, starY, { count: 90, spread: 4.6 });
      setTimeout(() => burst(starX, starY, { count: 50, spread: 3.4 }), 420);
      setTimeout(() => {
        giftSlot.classList.add('is-show');
      }, 1100);
    }

    el.querySelector('[data-role=gift]').addEventListener('click', () => {
      audio.init();
      audio.sparkle();
      navigate('finale', { from: 'tree' });
    });

    this.destroy = () => {
      window.removeEventListener('resize', onResize);
      stage.removeEventListener('pointermove', onPointer);
      engine?.destroy();
    };
  },
};
