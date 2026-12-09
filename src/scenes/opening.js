/**
 * Opening 场景：深蓝雪夜 + Merry Christmas + 收礼人名字 + 入口按钮。
 * 点击按钮 = 首次用户手势，此处启动背景音乐并跳转圣诞树。
 */

import { christmasConfig as cfg } from '../config/christmas.config.js';
import { navigate } from '../core/scene-manager.js';
import { audio } from '../core/audio.js';
import '../styles/opening.css';

export const openingScene = {
  mount(el) {
    const { introMessage: intro } = cfg;
    el.innerHTML = `
      <div class="opening-inner">
        <p class="opening-eyebrow">${intro.eyebrow}</p>
        <h1 class="opening-title">${intro.title}</h1>
        <p class="opening-to">${intro.toLabel}</p>
        <p class="opening-recipient">${cfg.recipient}</p>
        <p class="opening-subtitle">${intro.subtitle}</p>
        <button class="btn-primary opening-cta" type="button">${intro.cta}</button>
        <p class="opening-sound-hint">🎧 建议打开声音</p>
        <button class="creator-entry" data-role="create-entry" type="button">✎ 制作我的圣诞礼物</button>
      </div>`;

    el.querySelector('.opening-cta').addEventListener('click', () => {
      // 音乐初始化失败绝不能阻断礼物入口
      try {
        audio.init();
        audio.startMusic();
      } catch (err) {
        console.warn('背景音乐启动失败（已跳过）：', err);
      }
      navigate('tree');
    });

    // 制作器入口（部署了外部 gift.json 的成品页会自动隐藏）
    el.querySelector('[data-role=create-entry]').addEventListener('click', () => navigate('create'));
  },
};
