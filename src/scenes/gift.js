/**
 * Gift 场景（#/gift/:id）：收礼人打开专属链接的入口。
 * 三种状态：加载中 / 不存在或已失效 / 网络失败（可重试）。
 * 加载成功后把云端数据注入运行时配置，复用现有的 opening/tree/finale 展示流程。
 */

import { normalizeGift } from '../core/gift-loader.js';
import { applyDraft } from '../config/christmas.config.js';
import { navigate } from '../core/scene-manager.js';
import { isSupabaseConfigured } from '../core/supabase.js';
import { fetchCloudGift } from '../core/gift-api.js';
import '../styles/gift.css';

let currentParams = null;

function gateCard(html) {
  return `<div class="gift-gate">${html}</div>`;
}

function notFoundHtml() {
  return gateCard(
    '<div class="gift-gate-card">' +
      '<div class="gift-gate-icon">🎁</div>' +
      '<p class="gift-gate-text">这个生日礼物不存在或已经失效。</p>' +
      '<button class="btn-ghost" type="button" data-role="home">返回首页</button>' +
      '</div>'
  );
}

function errorHtml(message) {
  return gateCard(
    '<div class="gift-gate-card">' +
      '<p class="gift-gate-text">礼物加载失败，请检查网络后重试。</p>' +
      (message ? `<p class="gift-gate-sub">${message}</p>` : '') +
      '<button class="btn-primary" type="button" data-role="reload">重新加载</button>' +
      '</div>'
  );
}

function configMissingHtml() {
  return gateCard(
    '<div class="gift-gate-card">' +
      '<p class="gift-gate-text">礼物服务尚未配置。</p>' +
      '<p class="gift-gate-sub">开发者需要在项目 .env（或 Vercel 环境变量）中填写 VITE_SUPABASE_URL 与 VITE_SUPABASE_ANON_KEY。</p>' +
      '</div>'
  );
}

function loadingHtml() {
  return gateCard(
    '<div class="gift-gate-card"><div class="gift-spinner">✦</div><p class="gift-gate-text">礼物加载中…</p></div>'
  );
}

export const giftScene = {
  mount(el, params) {
    currentParams = params || {};
    const id = currentParams.id;

    function render(viewHtml) {
      el.innerHTML = viewHtml;
      const home = el.querySelector('[data-role=home]');
      if (home) home.addEventListener('click', () => navigate('opening'));
      const reload = el.querySelector('[data-role=reload]');
      if (reload) reload.addEventListener('click', () => giftScene.mount(el, currentParams));
    }

    if (!id) {
      render(notFoundHtml());
      return;
    }
    if (!isSupabaseConfigured()) {
      render(configMissingHtml());
      return;
    }

    render(loadingHtml());
    fetchCloudGift(id)
      .then((row) => {
        if (!row) {
          render(notFoundHtml());
          return;
        }
        // 云端数据注入运行时配置，复用现有 opening/tree/finale 展示与动画
        applyDraft(normalizeGift(rowToGiftPayloadBridge(row)));
        navigate('opening');
      })
      .catch((err) => render(errorHtml(err?.message || '')));
  },
};

function rowToGiftPayloadBridge(row) {
  // 避免循环依赖：rowToGiftPayload 在 gift-api.js，这里直接内联映射
  const msg = row.message && typeof row.message === 'object' ? row.message : {};
  return {
    recipient: row.recipient_name || '',
    introMessage: { subtitle: msg.subtitle || '' },
    finalMessage: {
      heading: msg.heading || '',
      body: msg.body || '',
      signature: msg.signature || '',
    },
    music: {
      enabled: row.music?.enabled !== false,
      type: row.music?.type === 'custom' && row.music?.url ? 'custom' : 'default',
      name: row.music?.name || 'Jingle Bells',
      volume: typeof row.music?.volume === 'number' ? row.music.volume : 0.45,
      src: row.music?.type === 'custom' ? row.music?.url : undefined,
    },
    photos: (Array.isArray(row.photos) ? row.photos : [])
      .filter((p) => p && p.url)
      .map((p) => ({ id: p.id, caption: p.caption || '', src: p.url })),
    finalPhotoId: msg.finalPhotoId || null,
  };
}
