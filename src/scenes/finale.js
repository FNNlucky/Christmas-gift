/**
 * Final Surprise 场景：神秘礼物盒 → 开盒动画 → 最终祝福 + 最终照片 + 星光迸发。
 * 「再拆一次礼物」重置全部进度回到 Opening。
 */

import { christmasConfig as cfg } from '../config/christmas.config.js';
import { navigate } from '../core/scene-manager.js';
import { audio } from '../core/audio.js';
import { burst } from '../core/fx.js';
import { resetProgress } from '../core/store.js';
import { giftBoxMarkup } from '../components/gift.js';
import '../styles/finale.css';

export const finaleScene = {
  mount(el) {
    const fm = cfg.finalMessage;
    const photo = fm.photoId
      ? cfg.photos.find((p) => p.id === fm.photoId)
      : null;

    el.innerHTML = `
      <div class="finale-gift-wrap" data-role="gift-wrap">
        <button class="finale-gift" type="button" data-role="gift" aria-label="点击打开神秘礼物">
          ${giftBoxMarkup()}
        </button>
        <p class="finale-gift-label">Tap to open · 拆开礼物</p>
      </div>
      <div class="finale-reveal" data-role="reveal" hidden>
        <div class="finale-card">
          ${
            photo
              ? `<figure class="finale-photo"><img src="${photo.src}" alt="最终纪念照片" /></figure>`
              : ''
          }
          <h2 class="finale-heading">${fm.heading}</h2>
          <p class="finale-body">${fm.body}</p>
          <p class="finale-signature">${fm.signature}</p>
          <button class="btn-ghost" type="button" data-role="replay">${fm.replayCta}</button>
        </div>
      </div>`;

    const wrap = el.querySelector('[data-role=gift-wrap]');
    const reveal = el.querySelector('[data-role=reveal]');

    const centerOf = (offsetY = 0.42) => {
      const r = el.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height * offsetY];
    };

    el.querySelector('[data-role=gift]').addEventListener('click', () => {
      audio.init();
      audio.sparkle();
      wrap.classList.add('is-opening');
      const [cx, cy] = centerOf();
      burst(cx, cy, { count: 120, spread: 5.2 });
      setTimeout(() => burst(cx, cy, { count: 70, spread: 3.6 }), 320);

      setTimeout(() => {
        wrap.classList.add('is-done');
        reveal.hidden = false;
        requestAnimationFrame(() => reveal.classList.add('is-show'));
        setTimeout(() => {
          const [x, y] = centerOf(0.35);
          burst(x, y, { count: 60, spread: 4 });
        }, 500);
      }, 950);
    });

    el.querySelector('[data-role=replay]').addEventListener('click', () => {
      resetProgress();
      navigate('opening');
    });
  },
};
