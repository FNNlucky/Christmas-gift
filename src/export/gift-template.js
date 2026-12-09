/**
 * 单文件礼物 HTML 模板组装器。
 * gift-player.js / gift-styles.css 通过 Vite 的 ?raw 以字符串形式内嵌。
 *
 * 数据嵌入采用 Base64 + JSON.parse：
 * 裸 JSON 注入 <script> 存在已知陷阱（</script> 提前闭合、U+2028 行分隔符在
 * 旧内核中非法、引号/反斜杠组合等，任一都会让整份脚本静默失效——表现为
 * 「页面能显示但点不动」），Base64 字符集则完全安全。
 * 照片与音乐已是 Data URL，随数据一起 Base64 内嵌，双击离线可用。
 */

import playerJs from './gift-player.js?raw';
import playerCss from './gift-styles.css?raw';

/** 清理 Windows 文件名非法字符 \ / : * ? " < > | 与控制符 */
export function sanitizeFilename(name) {
  const cleaned = String(name || '')
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/, '');
  return (cleaned || 'christmas-gift').slice(0, 40);
}

/** UTF-8 安全的 Base64 编码（浏览器环境） */
function utf8ToBase64(str) {
  if (typeof TextEncoder !== 'undefined' && typeof btoa !== 'undefined') {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }
  return btoa(unescape(encodeURIComponent(str)));
}

/** 组装最终单文件 HTML */
export function buildGiftHtml(gift, recipientForFile) {
  const dataB64 = utf8ToBase64(JSON.stringify(gift));
  const js = playerJs.replace(/<\/script/gi, '<\\/script');
  const css = playerCss;
  const name = sanitizeFilename(recipientForFile);
  const title = `Merry Christmas · ${name}`;

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<meta name="theme-color" content="#081226">
<title>${title}</title>
<style>
${css}
</style>
</head>
<body>
<div id="boot-error" hidden style="position:fixed;left:12px;right:12px;bottom:14px;z-index:99;background:#3a1520;color:#ffd9d9;padding:12px 16px;border-radius:12px;font:13px/1.6 sans-serif;"></div>
<canvas id="fx-canvas" aria-hidden="true"></canvas>
<main id="stage"></main>
<button id="music-btn" class="music-btn" type="button" hidden aria-label="播放背景音乐">
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M9 18V6.5l10-2V16"/>
    <circle cx="6.5" cy="18" r="2.5"/>
    <circle cx="16.5" cy="16" r="2.5"/>
  </svg>
</button>
<div id="cover" role="button" tabindex="0">
  <div class="cover-star">✦</div>
  <p class="cover-title">Merry Christmas</p>
  <p class="cover-to">这份礼物送给</p>
  <p class="cover-name">${name}</p>
  <button class="btn-primary" type="button">✨ 点击开启礼物</button>
  <p class="cover-hint">点击开启 · 建议打开声音 🎧</p>
</div>
<script>
window.addEventListener('error', function (e) {
  var el = document.getElementById('boot-error');
  if (!el) return;
  el.hidden = false;
  el.textContent = '礼物加载出现问题：' + ((e && e.message) || '未知错误');
});
window.GIFT = JSON.parse(decodeURIComponent(escape(atob("${dataB64}"))));
</script>
<script>
${js}
</script>
</body>
</html>`;
}
