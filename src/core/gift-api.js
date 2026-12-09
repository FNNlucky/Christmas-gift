/**
 * 礼物云端 API（MVP）：
 * - 生成唯一 gift id → 照片/音乐上传 Storage → 数据写入 gifts 表；
 * - 按 id 读取礼物（收礼人打开专属链接时使用）。
 *
 * 安全模型（见 supabase-setup.sql）：
 * - RLS 允许匿名按 id 读取 active 礼物、允许匿名创建；
 * - 未提供 update/delete 策略 → 匿名无法修改/删除；
 * - 已知限制：PostgREST 的 SELECT 策略无法区分「按 id 查一条」与「列出全部」，
 *   但 id 为 UUIDv4 不可枚举，实际风险极低（文档中有说明）。
 */

import { getSupabase, isSupabaseConfigured } from './supabase.js';

const BUCKET = 'gifts';

export class CloudNotConfiguredError extends Error {
  constructor() {
    super('云端功能未配置（缺少 Supabase 环境变量）');
    this.name = 'CloudNotConfiguredError';
  }
}

/** 生成唯一礼物 id（UUIDv4，不可枚举） */
export function newGiftId() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  // 兜底：伪随机 UUID v4 形状
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** Data URL / 字符串地址 → Blob（用于把导入项目的音乐等再上传到云端） */
/**
 * 把照片/音乐的来源统一转成 Blob。
 * 来源优先级：Blob 对象 → objectUrl/blob URL/Data URL（fetch）。
 * - fetch 失败或返回非 2xx：抛出带来源的明确错误；
 * - 返回内容是 text/html：说明源地址无效（SPA 回退返回了 index.html），立即报错，
 *   绝不允许把网页内容伪装成图片/音频上传。
 */
async function toBlob(src, label = '文件') {
  if (src instanceof Blob) return src;
  if (!src || typeof src !== 'string') {
    throw new Error(`${label}：内容为空，无法上传（缺少 blob 或 src）`);
  }
  let res;
  try {
    res = await fetch(src);
  } catch (err) {
    throw new Error(`${label}：资源读取失败（${src.slice(0, 80)}…）`);
  }
  if (!res.ok) {
    throw new Error(`${label}：资源读取失败 HTTP ${res.status}（${src.slice(0, 80)}…）`);
  }
  const blob = await res.blob();
  if (/^text\/html/i.test(blob.type || '')) {
    throw new Error(
      `${label}：取到的是网页（text/html）而不是图片/音频，源地址无效：${src.slice(0, 80)}`
    );
  }
  return blob;
}

/** 上传 blob 到 Storage 并返回公开 URL */
async function uploadToStorage(blob, path, contentType) {
  const supabase = getSupabase();
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, blob, { contentType, upsert: true });
  if (error) throw new Error(`上传失败（${path}）：${error.message}`);
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

function guessExt(name, mimeType) {
  const m = /\.([a-z0-9]+)$/i.exec(name || '');
  if (m) return m[1].toLowerCase();
  const map = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a' };
  return map[mimeType] || 'bin';
}

/**
 * 创建云端礼物：
 * 1. 上传 photos（Blob/Data URL）到 gifts/{giftId}/photo-N.jpg
 * 2. 上传自定义音乐（若有）到 gifts/{giftId}/music.ext
 * 3. 写入 gifts 表
 * 返回 { id, shareUrl }
 */
export async function createCloudGift({ draft, giftId = newGiftId() }) {
  const supabase = getSupabase();
  if (!isSupabaseConfigured() || !supabase) throw new CloudNotConfiguredError();

  const uploadedPhotos = [];
  for (let i = 0; i < draft.photos.length; i++) {
    const p = draft.photos[i];
    // 来源优先级：blob（制作器上传）→ objectUrl（blob URL）→ src（Data URL / http 直链）
    let url = p.objectUrl || p.src || '';
    const isHttp = /^https?:\/\//i.test(url);
    if (!isHttp && !p.blob && !p.objectUrl && !p.src) {
      throw new Error(`照片 ${i + 1}：缺少内容，无法上传`);
    }
    if (!isHttp) {
      const blob = await toBlob(p.blob || url, `照片 ${i + 1}`);
      // contentType 优先使用真实 blob.type；绝不在 blob 是 text/html 时伪装成图片
      const type = /^image\//i.test(blob.type || '')
        ? blob.type
        : (p.mimeType || 'image/jpeg');
      const path = `gifts/${giftId}/photo-${i + 1}.${guessExt(p.name, type)}`;
      url = await uploadToStorage(blob, path, type);
    }
    uploadedPhotos.push({ id: p.id, url, caption: p.caption || '' });
  }

  let music;
  if (draft.music.enabled !== false) {
    if (draft.music.type === 'custom' && draft.music.src) {
      let url = draft.music.src;
      if (!/^https?:\/\//i.test(url)) {
        const blob = await toBlob(draft.music.blob || url, '音乐');
        const type = /^audio\//i.test(blob.type || '')
          ? blob.type
          : (draft.music.mimeType || 'audio/mpeg');
        const path = `gifts/${giftId}/music.${guessExt(draft.music.name, type)}`;
        url = await uploadToStorage(blob, path, type);
      }
      music = {
        enabled: true,
        type: 'custom',
        name: draft.music.name || '自定义音乐',
        volume: typeof draft.music.volume === 'number' ? draft.music.volume : 0.45,
        url,
      };
    } else {
      music = {
        enabled: true,
        type: 'default',
        name: 'Jingle Bells',
        volume: typeof draft.music.volume === 'number' ? draft.music.volume : 0.45,
      };
    }
  } else {
    music = { enabled: false };
  }

  const row = {
    id: giftId,
    recipient_name: (draft.recipient || '').trim(),
    message: {
      subtitle: draft.subtitle || '',
      heading: draft.heading || '',
      body: draft.body || '',
      signature: draft.signature || '',
      finalPhotoId: draft.finalPhotoId || uploadedPhotos[0]?.id || null,
    },
    photos: uploadedPhotos,
    music,
    template: 'christmas',
    status: 'active',
  };

  const { error } = await supabase.from('gifts').insert(row);
  if (error) throw new Error(`礼物保存失败：${error.message}`);

  return {
    id: giftId,
    row,
    shareUrl: `${window.location.origin}${window.location.pathname}#/gift/${giftId}`,
  };
}

/** 按 id 读取礼物；不存在返回 null（不抛错） */
export async function fetchCloudGift(id) {
  const supabase = getSupabase();
  if (!isSupabaseConfigured() || !supabase) throw new CloudNotConfiguredError();
  const { data, error } = await supabase
    .from('gifts')
    .select('*')
    .eq('id', id)
    .eq('status', 'active')
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data || null;
}

/**
 * 把 gifts 表行转换为礼物展示所需的 payload
 * （与 normalizeGift 输入兼容：introMessage/finalMessage/photos.src…）
 */
export function rowToGiftPayload(row) {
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
