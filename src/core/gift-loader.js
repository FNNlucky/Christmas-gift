/**
 * 外部礼物加载：启动时探测 public/gift/gift.json。
 * - 存在 → 应用为运行时配置（这就是「导出成品包」的部署方式：解压 zip 后把
 *   gift/ 目录放进 public/，npm run build，部署 dist 即为收礼人看到的成品）；
 * - 不存在 → 完全不影响默认演示页面。
 * gift.json 的照片 src 支持 data URL（导出包内嵌）或任意可访问路径。
 */

import { applyDraft } from '../config/christmas.config.js';
import { audio } from './audio.js';

/** 把 gift.json 归一化为 Creator 的 draft 形状（applyDraft 的输入） */
export function normalizeGift(gift) {
  const m = gift.music && typeof gift.music === 'object' ? gift.music : {};
  const hasCustom = m.type === 'custom' && !!m.src;
  return {
    recipient: gift.recipient ?? '',
    subtitle: gift.introMessage?.subtitle ?? '',
    heading: gift.finalMessage?.heading ?? '',
    body: gift.finalMessage?.body ?? '',
    signature: gift.finalMessage?.signature ?? '',
    music: {
      enabled: m.enabled !== false,
      type: hasCustom ? 'custom' : 'default',
      name: m.name || 'Jingle Bells',
      mimeType: m.mimeType || (hasCustom ? 'audio/mpeg' : ''),
      volume: typeof m.volume === 'number' ? Math.min(1, Math.max(0, m.volume)) : 0.45,
      src: hasCustom ? m.src : undefined,
    },
    photos: (gift.photos || [])
      .filter((p) => p && p.src)
      .slice(0, 5)
      .map((p, i) => ({ id: p.id || `photo-u${i + 1}`, caption: p.caption || '', src: p.src })),
    finalPhotoId: gift.finalPhotoId || gift.photos?.[0]?.id || null,
  };
}

export async function loadExternalGift() {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    const res = await fetch(`${import.meta.env.BASE_URL}gift/gift.json`, {
      cache: 'no-store',
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return false;
    const gift = await res.json();
    if (!gift || typeof gift !== 'object' || !Array.isArray(gift.photos)) return false;
    applyDraft(normalizeGift(gift));
    document.body.classList.add('is-gift'); // 成品模式：隐藏首页的制作器入口
    audio.notify(); // 同步音乐按钮显隐/状态
    return true;
  } catch {
    return false;
  }
}
