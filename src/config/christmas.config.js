/**
 * 圣诞网页统一配置对象
 * ------------------------------------------------------------------
 * 所有「内容」都集中在这里：收礼人、文案、照片、装饰物、音乐。
 * 场景组件只负责渲染与交互逻辑，不写死任何业务数据。
 *
 * 想定制礼物时，只需要改这个文件 + 替换 public/photos 下的图片。
 */

/** 解析 public/ 下的资源路径，兼容部署在子目录的情况 */
const asset = (path) => `${import.meta.env.BASE_URL}${path}`;

export const christmasConfig = {
  /** 收礼人名字（Opening 页中央展示） */
  recipient: '亲爱的你',

  /** Opening 场景文案 */
  introMessage: {
    eyebrow: 'DECEMBER · 25',
    title: 'Merry Christmas',
    /** 显示在收礼人名字上方的小字 */
    toLabel: '这份礼物送给',
    subtitle: '这一年的温柔，都藏在这棵树的光里。',
    /** 主按钮文字 */
    cta: 'Open your Christmas',
  },

  /**
   * 照片库：polaroid 弹层与最终页共用。
   * 替换方法：把图片放进 public/photos/，改这里的 src 即可（支持 jpg/png/webp/gif）。
   */
  photos: [
    {
      id: 'photo-1',
      src: asset('photos/memory-1.svg'),
      caption: '第一场雪，我们一起堆的歪脖子雪人。',
    },
    {
      id: 'photo-2',
      src: asset('photos/memory-2.svg'),
      caption: '平安夜的热可可，偷吃了你的棉花糖。',
    },
    {
      id: 'photo-3',
      src: asset('photos/memory-3.svg'),
      caption: '挂灯串挂到吵架，最后还是你赢了。',
    },
    {
      id: 'photo-final',
      src: asset('photos/final.svg'),
      caption: '',
    },
  ],

  /**
   * 圣诞树上的 5 个装饰物。
   * x / y 是相对「树包围盒」的百分比坐标（0-100）：
   * 渲染器会把树的 3D 投影包围盒实时算出来，按钮始终贴着树身。
   * lightGroup 对应一组螺旋灯带（共 5 组），点亮装饰即点亮该组灯。
   * photoId 指向 photos 里的照片；为 null 时点击只点亮并显示一句 memoryLine。
   */
  ornaments: [
    {
      id: 'star',
      type: 'star',
      label: '树顶星',
      x: 50,
      y: 0,
      memoryLine: '把愿望挂到最高的地方。',
      photoId: null,
      lightGroup: 0,
    },
    {
      id: 'bell',
      type: 'bell',
      label: '小铃铛',
      x: 14,
      y: 36,
      memoryLine: '叮叮当，是那年雪天的声音。',
      photoId: 'photo-1',
      lightGroup: 1,
    },
    {
      id: 'ball-red',
      type: 'ball-red',
      label: '绯红圣诞球',
      x: 86,
      y: 34,
      memoryLine: '红色，是冬天的温度。',
      photoId: 'photo-2',
      lightGroup: 2,
    },
    {
      id: 'candy',
      type: 'candy',
      label: '糖果杖',
      x: 16,
      y: 74,
      memoryLine: '甜一点，再甜一点。',
      photoId: null,
      lightGroup: 3,
    },
    {
      id: 'ball-gold',
      type: 'ball-gold',
      label: '鎏金圣诞球',
      x: 84,
      y: 72,
      memoryLine: '你眼睛里有灯串的反光。',
      photoId: 'photo-3',
      lightGroup: 4,
    },
  ],

  /** 圣诞树场景提示文案 */
  treeScene: {
    hint: '点亮 5 个装饰，唤醒整棵圣诞树',
    completeHint: '整棵树都亮了 ✦ 还有一份神秘礼物',
    giftLabel: 'Tap the gift',
    progressLabel: '已点亮',
  },

  /** Final Surprise 场景文案 */
  finalMessage: {
    heading: '圣诞快乐，以及往后的每一天',
    body: '愿灯串为你亮着，热可可永远是热的，\n落雪只落在窗外。谢谢你出现在我的这一年里。',
    signature: '—— 圣诞老人的一位朋友',
    /** 最终照片的 photoId，设为 null 则不显示照片 */
    photoId: 'photo-final',
    replayCta: '再拆一次礼物',
  },

  /**
   * 音乐配置（Creator 可整体替换）：
   * - enabled: false 时整体关闭背景音乐（隐藏音乐按钮）；
   * - type: 'default' 用内置 WebAudio 音乐盒《Jingle Bells》；
   *         'custom' 用 music.src（Data URL，用户上传的音乐）循环播放；
   * - volume: 0-1 播放音量。
   * 首次点击页面按钮后才开始播放，规避浏览器自动播放限制。
   */
  music: {
    enabled: true,
    type: 'default',
    name: 'Jingle Bells',
    volume: 0.45,
    src: '',
    /** 内置音乐盒参数（type = 'default' 时使用） */
    synth: {
      tempo: 66, // BPM，越慢越安静
    },
  },
};

/**
 * 默认配置快照：Creator 制作页的「恢复默认」与照片补齐都以它为基准。
 */
const DEFAULTS = JSON.parse(JSON.stringify(christmasConfig));

/**
 * 把 Creator / 外部 gift.json 归一化出来的 draft 注入运行时配置。
 * draft 形状（与 christmasConfig 同构的子集）：
 *   { recipient, subtitle, heading, body, signature, musicEnabled,
 *     photos: [{ id, caption, objectUrl? | src? }], finalPhotoId }
 * 照片少于 3 张时用默认占位照片补齐，保证预览始终完整可播。
 */
export function applyDraft(d = {}) {
  const c = christmasConfig;
  const pick = (v, fallback) => {
    const s = (v ?? '').trim();
    return s || fallback;
  };

  c.recipient = pick(d.recipient, DEFAULTS.recipient);
  c.introMessage.subtitle = pick(d.subtitle, DEFAULTS.introMessage.subtitle);
  c.finalMessage.heading = pick(d.heading, DEFAULTS.finalMessage.heading);
  c.finalMessage.body = pick(d.body, DEFAULTS.finalMessage.body);
  c.finalMessage.signature = pick(d.signature, DEFAULTS.finalMessage.signature);

  // 音乐：兼容新 music 对象与旧的 musicEnabled 布尔
  const m = (d.music && typeof d.music === 'object') ? d.music : { enabled: d.musicEnabled !== false };
  const musicSrc = (m.type === 'custom' && (m.src || m.objectUrl)) ? (m.objectUrl || m.src) : '';
  c.music = {
    enabled: m.enabled !== false,
    type: musicSrc ? 'custom' : 'default',
    name: m.name || 'Jingle Bells',
    volume: typeof m.volume === 'number' ? Math.min(1, Math.max(0, m.volume)) : DEFAULTS.music.volume,
    src: musicSrc,
    synth: DEFAULTS.music.synth,
  };

  const photos = (d.photos || [])
    .filter((p) => p && (p.objectUrl || p.src))
    .map((p, i) => ({
      id: p.id || `photo-u${i + 1}`,
      src: p.objectUrl || p.src,
      caption: p.caption || '',
    }));
  const ids = new Set(photos.map((p) => p.id));
  for (const dp of DEFAULTS.photos) {
    if (photos.length >= 3) break;
    if (!ids.has(dp.id)) {
      photos.push({ ...dp });
      ids.add(dp.id);
    }
  }
  c.photos = photos;

  // 照片按顺序映射到装饰物上（每个装饰物最多挂一张回忆照片）
  c.ornaments = DEFAULTS.ornaments.map((o, i) => ({
    ...o,
    photoId: photos[i] ? photos[i].id : null,
  }));

  const finalId =
    (d.finalPhotoId && ids.has(d.finalPhotoId) && d.finalPhotoId) ||
    (photos.find((p) => p.id === 'photo-final') || {}).id ||
    (photos[0] || {}).id ||
    null;
  c.finalMessage.photoId = finalId;
}

/** 恢复内置默认演示配置 */
export function resetConfig() {
  const fresh = JSON.parse(JSON.stringify(DEFAULTS));
  for (const k of Object.keys(christmasConfig)) delete christmasConfig[k];
  Object.assign(christmasConfig, fresh);
}

/** 默认装饰物数据（导出单文件礼物时随 GIFT 数据传递，播放器不硬编码坐标） */
export function getDefaultOrnaments() {
  return JSON.parse(JSON.stringify(DEFAULTS.ornaments));
}
