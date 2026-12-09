/**
 * 悬浮音乐开关：开始播放 / 静音切换。
 * 首次点击时初始化音频（满足浏览器手势要求），图标随状态切换。
 */

import { audio } from '../core/audio.js';
import { christmasConfig } from '../config/christmas.config.js';

const ICON_NOTE = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
       stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M9 18V6.5l10-2V16"/>
    <circle cx="6.5" cy="18" r="2.5"/>
    <circle cx="16.5" cy="16" r="2.5"/>
  </svg>`;

const ICON_MUTED = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
       stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M9 18V6.5l10-2V16"/>
    <circle cx="6.5" cy="18" r="2.5"/>
    <circle cx="16.5" cy="16" r="2.5"/>
    <line x1="3" y1="3" x2="21" y2="21"/>
  </svg>`;

export function mountMusicToggle() {
  const root = document.getElementById('music-root');
  const btn = document.createElement('button');
  btn.className = 'music-toggle';
  btn.type = 'button';
  btn.title = christmasConfig.music.title;
  root.appendChild(btn);

  const render = ({ started, muted }) => {
    // 配置关闭背景音乐时（Creator 可关闭），整个按钮隐藏
    const enabled = christmasConfig.music.enabled !== false;
    btn.style.display = enabled ? '' : 'none';
    btn.classList.toggle('is-pulsing', enabled && started && !muted);
    if (!enabled) return;
    btn.innerHTML = started && muted ? ICON_MUTED : ICON_NOTE;
    btn.classList.toggle('is-muted', started && muted);
    btn.setAttribute(
      'aria-label',
      started && muted ? '取消静音，播放背景音乐' : started ? '静音背景音乐' : '播放背景音乐'
    );
  };
  render({ started: audio.started, muted: audio.muted });
  audio.onMuteChange(render);

  btn.addEventListener('click', () => {
    if (!audio.started) {
      audio.startMusic();
    } else {
      audio.toggleMute();
    }
  });
}
