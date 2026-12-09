/**
 * Christmas Creator 制作页（#/create）：
 * 填写收礼人 / 开场文字 / 最终祝福，上传 3–5 张照片并指定最终礼物照片，
 * 选择背景音乐开关；「生成我的礼物」导出双击即开的单文件 HTML 成品，
 * 「保存项目 / 导入项目」使用 gift.json 保存与恢复编辑。
 *
 * 架构约束：本页只产出 draft（与 christmas.config 同构的子集），
 * 经 config.applyDraft() 注入运行时配置——所有场景组件不感知用户内容。
 * 草稿自动保存到 IndexedDB（含照片 Blob），全程不经过服务器。
 */

import { applyDraft, resetConfig, getDefaultOrnaments } from '../config/christmas.config.js';
import { navigate } from '../core/scene-manager.js';
import { audio } from '../core/audio.js';
import { saveDraft, loadDraft, clearDraft } from '../core/draft-store.js';
import { processImageFile, blobToDataURL } from '../core/photo.js';
import { normalizeGift } from '../core/gift-loader.js';
import { buildGiftHtml, sanitizeFilename } from '../export/gift-template.js';
import { isSupabaseConfigured } from '../core/supabase.js';
import { createCloudGift, newGiftId, CloudNotConfiguredError } from '../core/gift-api.js';
import '../styles/creator.css';

const MIN_PHOTOS = 3;
const MAX_PHOTOS = 5;

function defaultMusic() {
  return { enabled: true, type: 'default', name: 'Jingle Bells', volume: 0.45 };
}

function blankDraft() {
  return {
    recipient: '',
    subtitle: '',
    heading: '',
    body: '',
    signature: '',
    music: defaultMusic(),
    photos: [],
    finalPhotoId: null,
  };
}

let statusTimer = null;

export const creatorScene = {
  mount(el) {
    el.classList.add('scene-create'); // 本页内容超出视口，需要独立滚动
    let draft = blankDraft();
    let hydrated = false;

    el.innerHTML = `
      <div class="creator">
        <header class="creator-head">
          <h1>圣诞礼物制作器</h1>
          <p>填写内容、上传照片，立即预览或导出成品。<br>所有数据只保存在本机浏览器，不会上传服务器。</p>
        </header>

        <fieldset class="creator-card">
          <legend>① 祝福内容</legend>
          <label class="field">收礼人名字
            <input data-field="recipient" maxlength="20" placeholder="例如：亲爱的你 / 小夏" />
          </label>
          <label class="field">开场文字（标题下方的一句副标题）
            <textarea data-field="subtitle" rows="2" maxlength="60" placeholder="这一年的温柔，都藏在这棵树的光里。"></textarea>
          </label>
          <label class="field">最终祝福 · 标题
            <input data-field="heading" maxlength="30" placeholder="圣诞快乐，以及往后的每一天" />
          </label>
          <label class="field">最终祝福 · 正文
            <textarea data-field="body" rows="3" maxlength="140" placeholder="愿灯串为你亮着，热可可永远是热的…"></textarea>
          </label>
          <label class="field">署名
            <input data-field="signature" maxlength="24" placeholder="—— 爱你的某某" />
          </label>
        </fieldset>

        <fieldset class="creator-card">
          <legend>② 照片（3–5 张）<span class="photo-count" data-role="count"></span></legend>
          <label class="photo-add">
            <input type="file" accept="image/*" multiple hidden data-role="file-input" />
            <span>＋ 添加照片</span>
          </label>
          <p class="field-hint">点击照片上的 ✦ 设为「最终礼物照片」，在每张照片下方写一句回忆文字。</p>
          <div class="photo-list" data-role="photo-list"></div>
        </fieldset>

        <fieldset class="creator-card">
          <legend>③ 背景音乐</legend>
          <label class="switch-row">
            <input type="checkbox" data-role="music-enabled" checked />
            <span>使用背景音乐</span>
          </label>
          <div class="music-options" data-role="music-options">
            <div class="music-choices">
              <button class="music-choice" type="button" data-role="music-default">
                <span class="music-choice-title">🎄 默认音乐</span>
                <span class="music-choice-sub">Jingle Bells · 内置音乐盒</span>
              </button>
              <button class="music-choice" type="button" data-role="music-custom">
                <span class="music-choice-title">🎵 上传自己的音乐</span>
                <span class="music-choice-sub">MP3 / M4A / WAV / OGG</span>
              </button>
            </div>
            <input type="file" accept=".mp3,.m4a,.wav,.ogg,audio/*" hidden data-role="music-input" />
            <div class="music-file" data-role="music-file" hidden>
              <span class="music-file-name" data-role="music-name"></span>
              <div class="music-file-actions">
                <button class="btn-mini" type="button" data-role="music-preview">▶ 试听</button>
                <button class="btn-mini" type="button" data-role="music-change">更换音乐</button>
                <button class="btn-mini" type="button" data-role="music-delete">删除</button>
              </div>
            </div>
            <label class="field volume-row">音量
              <input type="range" min="0" max="1" step="0.05" data-role="music-volume" />
              <span class="volume-value" data-role="music-volume-label">45%</span>
            </label>
            <p class="field-hint">音乐将以 Base64 内嵌进单文件礼物，离线也能播放；建议 10MB 以内的 MP3。</p>
          </div>
        </fieldset>

        <div class="creator-actions">
          <button class="btn-primary" data-role="generate" type="button">🔗 生成礼物链接</button>
          <div class="creator-row">
            <button class="btn-ghost" data-role="download" type="button">⬇ 下载单文件礼物</button>
            <button class="btn-ghost" data-role="save" type="button">💾 保存项目</button>
            <button class="btn-ghost" data-role="import" type="button">📂 导入项目</button>
            <button class="btn-ghost" data-role="preview" type="button">👁 预览礼物</button>
            <button class="btn-ghost" data-role="reset" type="button">↺ 恢复默认演示</button>
          </div>
          <input type="file" accept="application/json,.json" hidden data-role="import-input" />
          <p class="creator-status" data-role="status" role="status"></p>
          <div class="cloud-result" data-role="cloud-result" hidden></div>
        </div>
      </div>`;

    const $ = (sel) => el.querySelector(sel);
    const statusEl = $('[data-role=status]');
    const fileInput = $('[data-role=file-input]');
    const importInput = $('[data-role=import-input]');
    const photoList = $('[data-role=photo-list]');
    const backBtn = document.getElementById('back-to-create');

    const showStatus = (text, sticky = false) => {
      clearTimeout(statusTimer);
      statusEl.textContent = text;
      statusEl.classList.add('is-show');
      if (!sticky) statusTimer = setTimeout(() => statusEl.classList.remove('is-show'), 3200);
    };

    // ---- 草稿读写 ----
    const persistable = () => ({
      ...pickFields(),
      music: { ...draft.music },
      photos: draft.photos.map(({ id, caption, name, blob, src }) =>
        blob ? { id, caption, name, blob } : { id, caption, name, src }
      ),
      finalPhotoId: draft.finalPhotoId,
    });
    const pickFields = () => ({
      recipient: draft.recipient,
      subtitle: draft.subtitle,
      heading: draft.heading,
      body: draft.body,
      signature: draft.signature,
    });

    let saveTimer = null;
    let dirty = false; // 用户已改动时，拒绝用稍后返回的旧存档覆盖内存中的新草稿
    const autosave = () => {
      dirty = true;
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => saveDraft(persistable()).catch(() => {}), 500);
    };

    /** Blob 照片重建 Object URL（持久化的 blob 没有 URL，直接显示会裂图） */
    const revivePhotos = () => {
      for (const p of draft.photos) {
        if (p.blob && !p.objectUrl && !p.src) p.objectUrl = URL.createObjectURL(p.blob);
      }
    };

    loadDraft()
      .then((saved) => {
        if (saved && !dirty) draft = { ...blankDraft(), ...saved };
        revivePhotos();
        hydrate();
      })
      .catch(() => {
        revivePhotos();
        hydrate();
      });

    function hydrate() {
      for (const input of el.querySelectorAll('[data-field]')) {
        const f = input.dataset.field;
        input.value = draft[f] || '';
        input.addEventListener('input', () => {
          draft[f] = input.value;
          autosave();
        });
      }
      renderPhotos();
      renderMusicUI();
      hydrated = true;
    }

    // ---- 照片列表 ----
    function renderPhotos() {
      $('[data-role=count]').textContent = draft.photos.length
        ? `已选 ${draft.photos.length} / ${MAX_PHOTOS} 张`
        : '';
      photoList.innerHTML = '';
      for (const p of draft.photos) {
        const url = p.objectUrl || p.src || '';
        const item = document.createElement('figure');
        item.className = `photo-item${p.id === draft.finalPhotoId ? ' is-final' : ''}`;
        item.innerHTML = `
          <img src="${url}" alt="${p.name || '照片'}" />
          <button class="photo-final" type="button" title="设为最终礼物照片" aria-label="设为最终礼物照片">✦</button>
          <button class="photo-del" type="button" title="删除照片" aria-label="删除照片">×</button>
          <input class="photo-caption" maxlength="40" placeholder="一句回忆文字…" value="${(p.caption || '').replace(/"/g, '&quot;')}" />`;

        item.querySelector('.photo-final').addEventListener('click', () => {
          draft.finalPhotoId = draft.finalPhotoId === p.id ? null : p.id;
          renderPhotos();
          autosave();
        });
        item.querySelector('.photo-del').addEventListener('click', () => {
          if (p.objectUrl) URL.revokeObjectURL(p.objectUrl);
          draft.photos = draft.photos.filter((x) => x.id !== p.id);
          if (draft.finalPhotoId === p.id) draft.finalPhotoId = null;
          renderPhotos();
          autosave();
        });
        item.querySelector('.photo-caption').addEventListener('input', (e) => {
          p.caption = e.target.value;
          autosave();
        });
        photoList.appendChild(item);
      }
    }

    fileInput.addEventListener('change', async () => {
      const files = [...fileInput.files];
      fileInput.value = '';
      const room = MAX_PHOTOS - draft.photos.length;
      if (room <= 0) {
        showStatus(`最多 ${MAX_PHOTOS} 张照片`);
        return;
      }
      const accepted = files.slice(0, room);
      if (accepted.length < files.length) showStatus(`一次最多再添加 ${room} 张`);

      for (const file of accepted) {
        try {
          const blob = await processImageFile(file);
          const id = `photo-u${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
          draft.photos.push({
            id,
            caption: '',
            name: file.name,
            blob,
            objectUrl: URL.createObjectURL(blob),
          });
          if (!draft.finalPhotoId) draft.finalPhotoId = id;
        } catch (err) {
          showStatus(err.message || '图片读取失败');
        }
      }
      renderPhotos();
      autosave();
      if (accepted.length) showStatus(`已添加 ${accepted.length} 张照片（已在本地缩图）`);
    });

    // ---- 背景音乐 ----
    let previewAudio = null;

    function stopMusicPreview() {
      if (previewAudio) {
        previewAudio.pause();
        previewAudio = null;
      }
      const btn = $('[data-role=music-preview]');
      if (btn) btn.textContent = '▶ 试听';
    }

    function renderMusicUI() {
      const enabled = draft.music.enabled !== false;
      $('[data-role=music-enabled]').checked = enabled;
      $('[data-role=music-options]').classList.toggle('is-disabled', !enabled);
      $('[data-role=music-default]').classList.toggle('is-active', draft.music.type !== 'custom');
      $('[data-role=music-custom]').classList.toggle('is-active', draft.music.type === 'custom');
      const hasCustom = draft.music.type === 'custom' && !!draft.music.src;
      $('[data-role=music-file]').hidden = !hasCustom;
      if (hasCustom) {
        $('[data-role=music-name]').textContent = `🎵 ${draft.music.name || '自定义音乐'}`;
      }
      const vol = typeof draft.music.volume === 'number' ? draft.music.volume : 0.45;
      $('[data-role=music-volume]').value = vol;
      $('[data-role=music-volume-label]').textContent = `${Math.round(vol * 100)}%`;
    }

    $('[data-role=music-enabled]').addEventListener('change', (e) => {
      draft.music.enabled = e.target.checked;
      if (!e.target.checked) stopMusicPreview();
      renderMusicUI();
      autosave();
    });

    $('[data-role=music-default]').addEventListener('click', () => {
      draft.music.type = 'default';
      stopMusicPreview();
      renderMusicUI();
      autosave();
    });

    $('[data-role=music-custom]').addEventListener('click', () => {
      if (draft.music.type === 'custom' && draft.music.src) {
        renderMusicUI();
        return;
      }
      $('[data-role=music-input]').click();
    });

    $('[data-role=music-change]').addEventListener('click', () => $('[data-role=music-input]').click());

    $('[data-role=music-input]').addEventListener('change', (e) => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      if (file.size > 10 * 1024 * 1024) {
        showStatus('为了保证礼物可以顺利分享，建议上传 10MB 以内的音乐文件。', true);
        return;
      }
      if (!/\.mp3$/i.test(file.name) && file.size > 5 * 1024 * 1024) {
        showStatus('提示：非 MP3 格式体积较大，建议转成 MP3 后上传。', true);
      }
      const reader = new FileReader();
      reader.onload = () => {
        stopMusicPreview();
        draft.music = {
          enabled: draft.music.enabled !== false,
          type: 'custom',
          name: file.name,
          mimeType: file.type || 'audio/mpeg',
          volume: typeof draft.music.volume === 'number' ? draft.music.volume : 0.45,
          src: reader.result, // Data URL / Base64，随后写入 GIFT 与 gift.json
        };
        renderMusicUI();
        autosave();
        showStatus(`✓ 已添加「${file.name}」，可试听或直接生成礼物`);
      };
      reader.onerror = () => showStatus('音乐文件读取失败');
      reader.readAsDataURL(file);
    });

    $('[data-role=music-preview]').addEventListener('click', () => {
      if (previewAudio) {
        stopMusicPreview();
        return;
      }
      if (!draft.music.src) return;
      draft.music.enabled = true;
      $('[data-role=music-enabled]').checked = true;
      $('[data-role=music-options]').classList.remove('is-disabled');
      previewAudio = new Audio(draft.music.src);
      previewAudio.volume = typeof draft.music.volume === 'number' ? draft.music.volume : 0.45;
      previewAudio.onended = () => stopMusicPreview();
      previewAudio.play().catch(() => showStatus('试听失败：浏览器无法解码该音频'));
      $('[data-role=music-preview]').textContent = '⏸ 暂停';
    });

    $('[data-role=music-delete]').addEventListener('click', () => {
      stopMusicPreview();
      const vol = typeof draft.music.volume === 'number' ? draft.music.volume : 0.45;
      draft.music = { enabled: draft.music.enabled !== false, type: 'default', name: 'Jingle Bells', volume: vol };
      renderMusicUI();
      autosave();
      showStatus('已恢复默认音乐 Jingle Bells');
    });

    $('[data-role=music-volume]').addEventListener('input', (e) => {
      const v = Number(e.target.value);
      draft.music.volume = v;
      $('[data-role=music-volume-label]').textContent = `${Math.round(v * 100)}%`;
      if (previewAudio) previewAudio.volume = v;
      autosave();
    });

    // ---- 预览 ----
    $('[data-role=preview]').addEventListener('click', () => {
      if (draft.photos.length === 0) {
        showStatus('未上传照片：预览将使用默认占位图（生成礼物需要 3–5 张）');
      }
      saveDraft(persistable()).catch(() => {});
      try {
        applyDraft(toApply());
        audio.notify();
      } catch (err) {
        console.warn('预览配置应用失败（已跳过音乐/部分配置）：', err);
      }
      document.body.classList.add('previewing');
      if (backBtn) backBtn.hidden = false;
      navigate('opening');
    });

    const toApply = () => ({
      ...pickFields(),
      music: { ...draft.music },
      photos: draft.photos.map((p) => ({
        id: p.id,
        caption: p.caption,
        objectUrl: p.objectUrl || p.src,
      })),
      finalPhotoId: draft.finalPhotoId,
    });

    // ---- 礼物数据组装（生成 HTML 与保存项目共用） ----
    async function buildGiftPayload() {
      const photos = [];
      for (const p of draft.photos) {
        photos.push({
          id: p.id,
          caption: p.caption,
          src: p.src || (await blobToDataURL(p.blob)),
        });
      }
      return {
        version: 1,
        recipient: draft.recipient.trim(),
        introMessage: { subtitle: draft.subtitle },
        finalMessage: {
          heading: draft.heading,
          body: draft.body,
          signature: draft.signature,
        },
        music: {
          enabled: draft.music.enabled !== false,
          type: draft.music.type === 'custom' && draft.music.src ? 'custom' : 'default',
          name: draft.music.name || 'Jingle Bells',
          mimeType: draft.music.mimeType || '',
          volume: typeof draft.music.volume === 'number' ? draft.music.volume : 0.45,
          src: draft.music.type === 'custom' && draft.music.src ? draft.music.src : undefined,
        },
        photos,
        finalPhotoId: draft.finalPhotoId || photos[0]?.id || null,
        ornaments: getDefaultOrnaments().map((o, i) => ({
          ...o,
          photoId: photos[i] ? photos[i].id : null,
        })),
      };
    }

    function downloadBlob(blob, filename) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    }

    /** 生成礼物的必要内容校验：返回错误提示或 null */
    function validateForGift() {
      if (!draft.recipient.trim()) return '请先填写收礼人名字';
      if (draft.photos.length < MIN_PHOTOS) {
        return `生成礼物需要至少 ${MIN_PHOTOS} 张照片（当前 ${draft.photos.length} 张）`;
      }
      if (!draft.heading.trim() && !draft.body.trim()) {
        return '请填写最终祝福（标题或正文至少填写一项）';
      }
      return null;
    }

    // ---- 🔗 生成礼物链接（云端保存 → 专属公网链接） ----
    const generateBtn = $('[data-role=generate]');
    const cloudResult = $('[data-role=cloud-result]');

    generateBtn.addEventListener('click', async () => {
      const error = validateForGift();
      if (error) {
        showStatus(error, true);
        return;
      }
      if (!isSupabaseConfigured()) {
        showStatus('云端链接功能未配置：请在项目 .env 填写 Supabase 信息后重启；或改用「⬇ 下载单文件礼物」。', true);
        return;
      }

      generateBtn.disabled = true;
      const oldLabel = generateBtn.textContent;
      generateBtn.textContent = '⏳ 正在上传与生成…';
      cloudResult.hidden = true;
      showStatus('正在上传照片与音乐…', true);

      try {
        const { shareUrl } = await createCloudGift({
          draft: {
            recipient: draft.recipient,
            subtitle: draft.subtitle,
            heading: draft.heading,
            body: draft.body,
            signature: draft.signature,
            music: draft.music,
            photos: draft.photos,
            finalPhotoId: draft.finalPhotoId,
          },
          giftId: newGiftId(),
        });

        cloudResult.innerHTML =
          '<div class="cloud-success">' +
          '<p class="cloud-success-title">你的圣诞礼物已经制作完成 🎁</p>' +
          '<p class="cloud-success-sub">把下面的链接发给他/她，任何手机、电脑、不同网络都能打开：</p>' +
          `<div class="cloud-link">${shareUrl}</div>` +
          '<div class="creator-row">' +
          '<button class="btn-primary" type="button" data-role="copy-link">📋 复制链接</button>' +
          '<button class="btn-ghost" type="button" data-role="view-link">🚀 立即查看</button>' +
          '</div>' +
          '<p class="field-hint">链接长期有效，与你的设备是否开机无关。</p>' +
          '</div>';
        cloudResult.hidden = false;
        showStatus('✓ 礼物已保存到云端');

        cloudResult.querySelector('[data-role=copy-link]').addEventListener('click', async (e) => {
          const btn = e.currentTarget;
          try {
            await navigator.clipboard.writeText(shareUrl);
            btn.textContent = '✓ 链接已复制';
            showStatus('链接已复制');
            setTimeout(() => { btn.textContent = '📋 复制链接'; }, 2500);
          } catch {
            // 兼容非 https 环境：选中文本让用户手动复制
            const range = document.createRange();
            range.selectNodeContents(cloudResult.querySelector('.cloud-link'));
            const sel = window.getSelection();
            sel.removeAllRanges();
            sel.addRange(range);
            showStatus('已选中链接，请按 Ctrl+C 复制', true);
          }
        });
        cloudResult.querySelector('[data-role=view-link]').addEventListener('click', () => {
          location.hash = `#/gift/${shareUrl.split('#/gift/')[1]}`;
        });
      } catch (err) {
        const msg = err instanceof CloudNotConfiguredError
          ? '云端功能未配置：请在 .env 填写 Supabase 信息后重启'
          : err.message || '未知错误';
        showStatus(`生成失败：${msg}`, true);
      } finally {
        generateBtn.disabled = false;
        generateBtn.textContent = oldLabel;
      }
    });

    // ---- ⬇ 下载单文件礼物（无需云端配置，双击离线可用） ----
    $('[data-role=download]').addEventListener('click', async () => {
      const error = validateForGift();
      if (error) {
        showStatus(error, true);
        return;
      }
      showStatus('正在生成礼物文件…', true);
      try {
        const gift = await buildGiftPayload();
        const html = buildGiftHtml(gift, gift.recipient);
        const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
        downloadBlob(blob, `送给${sanitizeFilename(gift.recipient)}的圣诞礼物.html`);
        // 礼物已交付：自动清空本地草稿（含照片与音乐），方便下一次制作
        stopMusicPreview();
        clearDraft().catch(() => {});
        draft = blankDraft();
        for (const input of el.querySelectorAll('[data-field]')) input.value = '';
        renderPhotos();
        renderMusicUI();
        showStatus('✓ 礼物已生成并开始下载；本地草稿已自动清空');
      } catch (err) {
        showStatus(`生成失败：${err.message || '未知错误'}`);
      }
    });

    // ---- 💾 保存项目：gift.json，供「导入项目」恢复编辑或网页部署 ----
    $('[data-role=save]').addEventListener('click', async () => {
      if (!draft.recipient.trim() && draft.photos.length === 0) {
        showStatus('项目还是空的，先填写一些内容吧');
        return;
      }
      showStatus('正在保存项目…', true);
      try {
        const gift = await buildGiftPayload();
        downloadBlob(
          new Blob([JSON.stringify(gift, null, 2)], { type: 'application/json' }),
          'gift.json'
        );
        showStatus('✓ 已保存 gift.json（在本页「导入项目」可恢复编辑）');
      } catch (err) {
        showStatus(`保存失败：${err.message || '未知错误'}`);
      }
    });

    // ---- 📂 导入项目 ----
    $('[data-role=import]').addEventListener('click', () => importInput.click());
    importInput.addEventListener('change', async () => {
      const file = importInput.files[0];
      importInput.value = '';
      if (!file) return;
      try {
        const gift = JSON.parse(await file.text());
      if (!Array.isArray(gift.photos)) throw new Error('不是有效的 gift.json');
      stopMusicPreview();
      const d = normalizeGift(gift);
        draft = {
          recipient: d.recipient,
          subtitle: d.subtitle,
          heading: d.heading,
          body: d.body,
          signature: d.signature,
          music: { ...defaultMusic(), ...(d.music || {}) },
          photos: d.photos,
          finalPhotoId: d.finalPhotoId,
        };
        saveDraft(draft).catch(() => {});
        // 表单控件在 hydrate 时绑定过监听，直接更新值即可
        for (const input of el.querySelectorAll('[data-field]')) {
          input.value = draft[input.dataset.field] || '';
        }
        renderPhotos();
        renderMusicUI();
        showStatus('✓ 已导入，点击「预览礼物」查看效果');
      } catch (err) {
        showStatus(`导入失败：${err.message || '文件解析失败'}`);
      }
    });

    // ---- 恢复默认 ----
    $('[data-role=reset]').addEventListener('click', () => {
      clearDraft().catch(() => {});
      draft = blankDraft();
      resetConfig();
      audio.notify();
      for (const input of el.querySelectorAll('[data-field]')) {
        input.value = '';
      }
      renderPhotos();
      renderMusicUI();
      showStatus('已恢复默认演示内容，运行时配置已重置');
    });

    // 返回制作按钮（预览时可见）
    if (backBtn) {
      backBtn.onclick = () => {
        document.body.classList.remove('previewing');
        backBtn.hidden = true;
        navigate('create');
      };
      backBtn.hidden = true;
      document.body.classList.remove('previewing');
    }

    // 离开制作页时停止试听
    this.destroy = () => stopMusicPreview();
  },
};
