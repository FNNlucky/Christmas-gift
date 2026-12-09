/**
 * 音频控制：背景音乐 + 交互音效。
 * - 配置了 music.url 时用 <audio> 循环真实音频；
 * - 否则用 WebAudio 合成「音乐盒」质感的 Jingle Bells 铃声循环（零素材依赖）。
 * - 首次用户手势（点击按钮）时才创建/恢复 AudioContext，规避自动播放限制。
 * - 静音状态持久化到 localStorage。
 */

import { christmasConfig } from '../config/christmas.config.js';

const MUTE_KEY = 'xm_muted';

/* Jingle Bells 副歌旋律：[MIDI 音高(0=休止), 拍数] */
const MELODY = [
  [64, 1], [64, 1], [64, 2],
  [64, 1], [64, 1], [64, 2],
  [64, 1], [67, 1], [60, 1.5], [62, 0.5], [64, 2],
  [65, 1], [65, 1], [65, 1.5], [65, 0.5],
  [65, 1], [64, 1], [64, 1], [64, 0.5], [64, 0.5],
  [64, 1], [62, 1], [62, 1], [64, 1], [62, 2], [67, 2],
  [67, 1], [64, 1], [64, 1], [64, 2],
  [67, 1], [64, 1], [64, 1], [64, 2],
  [67, 1], [67, 1], [65, 1], [62, 1], [60, 2.5],
  [0, 3],
];

const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);

class SynthMusicBox {
  constructor(ctx, master, tempo) {
    this.ctx = ctx;
    this.out = master;
    this.beat = 60 / tempo;
    this.timer = null;
    this.nextTime = 0;
    this.idx = 0;
  }

  start() {
    if (this.timer) return;
    this.nextTime = this.ctx.currentTime + 0.15;
    this.idx = 0;
    this.timer = setInterval(() => this.schedule(), 140);
  }

  stop() {
    clearInterval(this.timer);
    this.timer = null;
  }

  schedule() {
    const ahead = this.ctx.currentTime + 0.6;
    while (this.nextTime < ahead) {
      const [midi, beats] = MELODY[this.idx];
      const dur = beats * this.beat;
      if (midi > 0) this.playNote(midi, this.nextTime, dur);
      this.nextTime += dur;
      this.idx = (this.idx + 1) % MELODY.length;
    }
  }

  /** 铃铛质感：正弦基音 + 非谐波分音 + 指数衰减包络 */
  playNote(midi, when, dur) {
    const freq = midiToFreq(midi);
    const decay = Math.min(1.9, Math.max(0.9, dur * 0.9));

    const gain = this.ctx.createGain();
    gain.connect(this.out);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(0.11, when + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + decay);

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    osc.connect(gain);
    osc.start(when);
    osc.stop(when + decay + 0.05);

    // 铃铛的非谐波泛音，音量很低，只给质感
    const partial = this.ctx.createOscillator();
    const pGain = this.ctx.createGain();
    partial.type = 'sine';
    partial.frequency.value = freq * 2.76;
    pGain.gain.setValueAtTime(0.0001, when);
    pGain.gain.exponentialRampToValueAtTime(0.018, when + 0.008);
    pGain.gain.exponentialRampToValueAtTime(0.0001, when + decay * 0.5);
    partial.connect(pGain);
    pGain.connect(this.out);
    partial.start(when);
    partial.stop(when + decay + 0.05);
  }
}

class AudioController {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.synth = null;
    this.mediaEl = null;
    this.started = false;
    this.muted = localStorage.getItem(MUTE_KEY) === '1';
    this.listeners = new Set();
  }

  onMuteChange(cb) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  /** 必须在用户手势事件里同步调用 */
  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.targetVolume();
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  /** 当前配置的播放音量 */
  targetVolume() {
    const v = christmasConfig.music.volume;
    return typeof v === 'number' ? Math.min(1, Math.max(0, v)) : 0.45;
  }

  /** 开始背景音乐（在首次手势后调用） */
  startMusic() {
    this.init();
    if (christmasConfig.music.enabled === false) return;
    const firstStart = !this.started;
    this.started = true;
    if (firstStart) this.notify();

    // 自定义音乐：Data URL 的 Audio 对象循环播放
    if (christmasConfig.music.type === 'custom' && christmasConfig.music.src) {
      if (!this.mediaEl || this.mediaEl.src !== christmasConfig.music.src) {
        this.mediaEl = new Audio(christmasConfig.music.src);
        this.mediaEl.loop = true;
        this.mediaEl.volume = this.targetVolume();
        this.mediaEl.muted = this.muted;
      }
      this.mediaEl.play().catch(() => {});
      return;
    }

    // 默认音乐：WebAudio 音乐盒《Jingle Bells》
    if (!this.ctx) return;
    if (!this.synth) {
      this.synth = new SynthMusicBox(this.ctx, this.master, christmasConfig.music.synth?.tempo ?? 66);
    }
    this.synth.start();
  }

  toggleMute() {
    this.setMuted(!this.muted);
  }

  setMuted(muted) {
    this.muted = muted;
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    if (this.master) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.linearRampToValueAtTime(muted ? 0 : this.targetVolume(), t + 0.25);
    }
    if (this.mediaEl) this.mediaEl.muted = muted;
    this.notify();
  }

  notify() {
    this.listeners.forEach((cb) => cb({ started: this.started, muted: this.muted }));
  }

  /** 装饰物点击音：清脆双音铃 */
  chime(step = 0) {
    if (!this.ctx || this.muted) return;
    const base = [76, 79, 83, 86, 88][step % 5];
    this.pluck(base, this.ctx.currentTime, 0.14);
    this.pluck(base + 7, this.ctx.currentTime + 0.09, 0.1);
  }

  /** 最终惊喜：上行琶音星光感 */
  sparkle() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    [72, 76, 79, 84, 88, 91].forEach((m, i) => this.pluck(m, t + i * 0.08, 0.1));
  }

  pluck(midi, when, peak) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = midiToFreq(midi);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(peak, when + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 1.1);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(when);
    osc.stop(when + 1.2);
  }
}

export const audio = new AudioController();
