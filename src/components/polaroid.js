/**
 * Christmas Polaroid 弹层：拍立得卡片 + 胶带 + 手写短句。
 * 用后即焚：关闭时移除 DOM 并解绑监听。
 */

import { christmasConfig } from '../config/christmas.config.js';

export function showPolaroid(photoId, { onClose } = {}) {
  const photo = christmasConfig.photos.find((p) => p.id === photoId);
  if (!photo) return;

  const root = document.getElementById('modal-root');
  const overlay = document.createElement('div');
  overlay.className = 'polaroid-overlay';
  overlay.innerHTML = `
    <figure class="polaroid-card" role="dialog" aria-modal="true" aria-label="回忆照片">
      <img class="polaroid-photo" src="${photo.src}" alt="${photo.caption || '回忆照片'}" />
      ${photo.caption ? `<figcaption class="polaroid-caption">${photo.caption}</figcaption>` : ''}
      <button class="polaroid-close" type="button" aria-label="关闭">×</button>
    </figure>`;
  root.appendChild(overlay);

  const close = () => {
    document.removeEventListener('keydown', onKey);
    overlay.classList.add('is-closing');
    overlay.addEventListener('transitionend', () => overlay.remove(), { once: true });
    // transitionend 偶发不触发（如标签页切走），兜底移除
    setTimeout(() => overlay.remove(), 600);
    onClose?.();
  };
  const onKey = (e) => e.key === 'Escape' && close();

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });
  overlay.querySelector('.polaroid-close').addEventListener('click', close);
  document.addEventListener('keydown', onKey);

  return close;
}
