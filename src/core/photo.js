/**
 * 照片本地处理：全程浏览器内完成，不上传服务器。
 * - processImageFile：读取用户选择的图片 → 缩到最长边 ≤1600px → 输出 JPEG Blob
 *   （手机原图普遍 3-8MB，缩图后 IndexedDB 存储与导出包体积都可控）
 * - blobToDataURL：导出 gift.json 时把 Blob 转成 Base64 data URL 内嵌
 */

const MAX_EDGE = 1600;

export function processImageFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      try {
        const scale = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        canvas.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error('图片编码失败'))),
          'image/jpeg',
          0.85
        );
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('无法读取该图片文件'));
    };
    img.src = url;
  });
}

export function blobToDataURL(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
