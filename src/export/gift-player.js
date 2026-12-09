/* ============================================================
   圣诞礼物播放器（独立运行版）
   由「圣诞礼物制作器」导出时内嵌进单文件 HTML。
   数据来自 window.GIFT；零外部依赖，双击即可离线打开。
   逻辑移植自主项目的 fx / particle-tree / audio / scenes 模块。
   ============================================================ */
(function () {
  'use strict';

  var GIFT = window.GIFT || {};
  var PHOTOS = Array.isArray(GIFT.photos) ? GIFT.photos : [];
  var FINAL_PHOTO = null;
  for (var i = 0; i < PHOTOS.length; i++) {
    if (PHOTOS[i].id === GIFT.finalPhotoId) { FINAL_PHOTO = PHOTOS[i]; break; }
  }
  if (!FINAL_PHOTO && PHOTOS.length) FINAL_PHOTO = PHOTOS[0];

  var DEFAULT_ORNAMENTS = [
    { id: 'star', type: 'star', label: '树顶星', x: 50, y: 0, memoryLine: '把愿望挂到最高的地方。', lightGroup: 0 },
    { id: 'bell', type: 'bell', label: '小铃铛', x: 14, y: 36, memoryLine: '叮叮当，是那年雪天的声音。', lightGroup: 1 },
    { id: 'ball-red', type: 'ball-red', label: '绯红圣诞球', x: 86, y: 34, memoryLine: '红色，是冬天的温度。', lightGroup: 2 },
    { id: 'candy', type: 'candy', label: '糖果杖', x: 16, y: 74, memoryLine: '甜一点，再甜一点。', lightGroup: 3 },
    { id: 'ball-gold', type: 'ball-gold', label: '鎏金圣诞球', x: 84, y: 72, memoryLine: '你眼睛里有灯串的反光。', lightGroup: 4 }
  ];
  var ORNAMENTS = (Array.isArray(GIFT.ornaments) && GIFT.ornaments.length)
    ? GIFT.ornaments
    : DEFAULT_ORNAMENTS;
  var TOTAL = ORNAMENTS.length;

  /* 音乐三模式：custom（用户上传的 Data URL）/ default（WebAudio 音乐盒）/ 关闭 */
  var MUS = GIFT.music && typeof GIFT.music === 'object' ? GIFT.music : {};
  var MUSIC_ENABLED = MUS.enabled !== false;
  var MUSIC_TYPE = MUS.type === 'custom' && MUS.src ? 'custom' : 'default';
  var MUSIC_VOLUME = typeof MUS.volume === 'number' ? Math.min(1, Math.max(0, MUS.volume)) : 0.45;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var INTRO_SECONDS = 3.4;

  /* 文案字段兼容嵌套（gift.json）与扁平两种数据格式 */
  var TEXT = {
    recipient: GIFT.recipient || '亲爱的你',
    subtitle: GIFT.subtitle || (GIFT.introMessage && GIFT.introMessage.subtitle) || '',
    heading: GIFT.heading || (GIFT.finalMessage && GIFT.finalMessage.heading) || '圣诞快乐，以及往后的每一天',
    body: GIFT.body || (GIFT.finalMessage && GIFT.finalMessage.body) || '',
    signature: GIFT.signature || (GIFT.finalMessage && GIFT.finalMessage.signature) || ''
  };

  function photoById(id) {
    for (var i = 0; i < PHOTOS.length; i++) if (PHOTOS[i].id === id) return PHOTOS[i];
    return null;
  }

  /* ============ 音频：WebAudio 音乐盒《Jingle Bells》 ============ */
  var MELODY = [
    [64, 1], [64, 1], [64, 2],
    [64, 1], [64, 1], [64, 2],
    [64, 1], [67, 1], [60, 1.5], [62, 0.5], [64, 2],
    [65, 1], [65, 1], [65, 1.5], [65, 0.5],
    [65, 1], [64, 1], [64, 1], [64, 0.5], [64, 0.5],
    [64, 1], [62, 1], [62, 1], [64, 1], [62, 2], [67, 2],
    [67, 1], [64, 1], [64, 1], [64, 2],
    [67, 1], [64, 1], [64, 1], [64, 2],
    [67, 1], [67, 1], [65, 1], [62, 1], [60, 2.5],
    [0, 3]
  ];
  function midiToFreq(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  var audio = {
    ctx: null, master: null, timer: null, nextTime: 0, idx: 0,
    media: null, playing: false,
    init: function () {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = MUSIC_VOLUME;
        this.master.connect(this.ctx.destination);
      } catch (e) { this.ctx = null; }
    },
    /* 播放背景音乐：custom → Data URL 的 Audio 对象；default → WebAudio 音乐盒 */
    play: function () {
      if (!MUSIC_ENABLED) return;
      this.init();
      if (MUSIC_TYPE === 'custom') {
        if (!this.media) {
          this.media = new Audio(MUS.src);
          this.media.loop = true;
          this.media.volume = MUSIC_VOLUME;
          var self = this;
          this.media.addEventListener('error', function () { self.playing = false; updateMusicBtn(); });
        }
        var p = this.media.play();
        if (p && p.catch) p.catch(function () {});
      } else {
        if (!this.ctx) return;
        this.nextTime = this.ctx.currentTime + 0.15;
        if (!this.timer) {
          var self2 = this;
          this.timer = setInterval(function () { self2.schedule(); }, 140);
        }
      }
      this.playing = true;
      updateMusicBtn();
    },
    pause: function () {
      if (MUSIC_TYPE === 'custom' && this.media) this.media.pause();
      if (this.timer) { clearInterval(this.timer); this.timer = null; }
      this.playing = false;
      updateMusicBtn();
    },
    toggle: function () {
      if (this.playing) this.pause();
      else this.play();
    },
    schedule: function () {
      var ahead = this.ctx.currentTime + 0.6;
      while (this.nextTime < ahead) {
        var n = MELODY[this.idx];
        var dur = n[1] * 0.909;
        if (n[0] > 0) this.note(n[0], this.nextTime, dur);
        this.nextTime += dur;
        this.idx = (this.idx + 1) % MELODY.length;
      }
    },
    note: function (midi, when, dur) {
      var freq = midiToFreq(midi);
      var decay = Math.min(1.9, Math.max(0.9, dur * 0.9));
      var gain = this.ctx.createGain();
      gain.connect(this.master);
      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.exponentialRampToValueAtTime(0.11, when + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + decay);
      var osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(gain);
      osc.start(when);
      osc.stop(when + decay + 0.05);
      var partial = this.ctx.createOscillator();
      var pGain = this.ctx.createGain();
      partial.type = 'sine';
      partial.frequency.value = freq * 2.76;
      pGain.gain.setValueAtTime(0.0001, when);
      pGain.gain.exponentialRampToValueAtTime(0.018, when + 0.008);
      pGain.gain.exponentialRampToValueAtTime(0.0001, when + decay * 0.5);
      partial.connect(pGain);
      pGain.connect(this.master);
      partial.start(when);
      partial.stop(when + decay + 0.05);
    },
    pluck: function (midi, when, peak) {
      var osc = this.ctx.createOscillator();
      var gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = midiToFreq(midi);
      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.exponentialRampToValueAtTime(peak, when + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + 1.1);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(when);
      osc.stop(when + 1.2);
    },
    chime: function (step) {
      if (!this.ctx) return;
      var base = [76, 79, 83, 86, 88][step % 5];
      this.pluck(base, this.ctx.currentTime, 0.14);
      this.pluck(base + 7, this.ctx.currentTime + 0.09, 0.1);
    },
    sparkle: function () {
      if (!this.ctx) return;
      var t = this.ctx.currentTime;
      var seq = [72, 76, 79, 84, 88, 91];
      for (var i = 0; i < seq.length; i++) this.pluck(seq[i], t + i * 0.08, 0.1);
    }
  };

  /* ============ 雪花 + 星光迸发（画布） ============ */
  var fx = (function () {
    var canvas = document.getElementById('fx-canvas');
    var ctx = canvas.getContext('2d');
    var flakes = [], sparks = [], W = 0, H = 0, lastT = 0;
    var COLORS = ['#f6d789', '#fff3d6', '#f6d789', '#e2696b'];
    function makeFlake(anywhere) {
      return {
        x: Math.random() * W, y: anywhere ? Math.random() * H : -6,
        r: 0.8 + Math.random() * 2.1, speed: 0.22 + Math.random() * 0.55,
        sway: 0.3 + Math.random() * 0.9, phase: Math.random() * Math.PI * 2,
        alpha: 0.25 + Math.random() * 0.5
      };
    }
    function resize() {
      var d = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth; H = window.innerHeight;
      canvas.width = Math.round(W * d); canvas.height = Math.round(H * d);
      canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
      ctx.setTransform(d, 0, 0, d, 0, 0);
      var target = reduced ? 26 : Math.min(170, Math.round((W * H) / 9000));
      flakes = [];
      for (var i = 0; i < target; i++) flakes.push(makeFlake(true));
    }
    function burst(x, y, count, spread) {
      count = count || 70; spread = spread || 4.2;
      if (reduced) count = Math.min(count, 16);
      for (var i = 0; i < count; i++) {
        var a = Math.random() * Math.PI * 2;
        var speed = (0.6 + Math.random()) * spread;
        sparks.push({
          x: x, y: y,
          vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 1.2,
          size: 1 + Math.random() * 2.4, life: 1,
          decay: 0.006 + Math.random() * 0.012,
          color: COLORS[(Math.random() * COLORS.length) | 0],
          twinkle: Math.random() * Math.PI * 2, g: 0.035
        });
      }
      if (sparks.length > 900) sparks.splice(0, sparks.length - 900);
    }
    function loop(t) {
      requestAnimationFrame(loop);
      var dt = Math.min(50, t - lastT) / 16.7;
      lastT = t;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#eef3fa';
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        f.y += f.speed * dt;
        if (!reduced) f.x += Math.sin(t * 0.0006 * f.sway + f.phase) * 0.35 * dt;
        if (f.y > H + 8) { f.y = -6; f.x = Math.random() * W; }
        ctx.globalAlpha = f.alpha;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
      }
      for (var j = sparks.length - 1; j >= 0; j--) {
        var s = sparks[j];
        s.x += s.vx * dt; s.y += s.vy * dt;
        s.vx *= 0.985; s.vy = s.vy * 0.985 + s.g * dt;
        s.life -= s.decay * dt;
        if (s.life <= 0) { sparks.splice(j, 1); continue; }
        s.twinkle += 0.25 * dt;
        ctx.globalAlpha = Math.max(0, s.life * (0.75 + Math.sin(s.twinkle) * 0.25));
        ctx.fillStyle = s.color;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    window.addEventListener('resize', resize);
    resize();
    requestAnimationFrame(loop);
    return { burst: burst };
  })();

  /* ============ WebGL 粒子圣诞树（移植自 particle-tree.js） ============ */
  var VERT = [
    'attribute vec3 aPos;attribute vec3 aMeta;attribute float aGroup;',
    'uniform float uTime,uAspect,uIntro,uBurst,uDpr,uProgress,uComplete;',
    'uniform vec2 uPointer;uniform float uLit[5];',
    'varying vec3 vColor;varying float vAlpha;',
    'void main(){',
    'float t=uTime;float kind=aMeta.x;float seed=aMeta.y;float size=aMeta.z;vec3 p=aPos;',
    'float lit=(kind>0.5&&kind<1.5)?uLit[int(aGroup+0.5)]:1.0;',
    'if(kind<2.5||kind>5.5){',
    'float angle=t*.135+uPointer.x*.13;float c=cos(angle),s=sin(angle);p.xz=mat2(c,-s,s,c)*p.xz;',
    'float gather=smoothstep(seed*.65,1.0,uIntro);',
    'vec3 scattered=vec3(sin(seed*876.3)*7.,cos(seed*481.2)*5.,sin(seed*314.6)*4.);',
    'p=mix(scattered,p,gather);p+=normalize(p+vec3(.01))*uBurst*(1.+seed)*1.8;',
    'p.y+=sin(t*.8+seed*40.)*.012;',
    '}else if(kind<3.5){p.y=mod(aPos.y-t*(.12+seed*.22)+6.,12.)-6.;p.x+=sin(t*.35+seed*60.)*.18;}',
    'else if(kind<4.5){float a=t*.07;p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;}',
    'float tilt=.095+uPointer.y*.03;float yy=p.y*cos(tilt)-p.z*sin(tilt);float zz=p.y*sin(tilt)+p.z*cos(tilt);',
    'float camera=10.8+.12*sin(t*.21);float depth=camera-zz;float scale=1.92/depth;',
    'float framing=min(1.,uAspect/.60);',
    'float vertical=uAspect<.8?1.2:1.;',
    'vec2 pos=vec2(p.x/uAspect,(yy+.18)*vertical)*scale*framing;',
    'float sizeMul=1.0;',
    'if(kind>0.5&&kind<1.5)sizeMul=mix(.55,1.0,lit)*mix(1.0,1.18,uComplete);',
    'if(kind>5.5)sizeMul=mix(.8,1.4,uComplete);',
    'gl_Position=vec4(pos,0.,1.);gl_PointSize=clamp(size*(11./depth)*uDpr*framing*sizeMul,1.,45.);',
    'float flicker=.65+.35*sin(t*(1.2+seed*3.)+seed*130.);',
    'vAlpha=flicker;',
    'if(kind<.5){vColor=mix(vec3(.18,.46,.35),vec3(.79,.72,.39),seed);vAlpha*=.66;',
    'vColor*=mix(.5,1.0,uProgress);vAlpha*=mix(.55,1.0,uProgress);}',
    'else if(kind<1.5){vec3 warm=mix(vec3(1.,.48,.13),vec3(1.,.86,.5),seed);',
    'vColor=mix(vec3(.42,.36,.26),warm,lit);vAlpha*=mix(.10,.95,lit);}',
    'else if(kind<2.5){vColor=mix(vec3(.9,.16,.12),vec3(1.,.76,.27),step(.32,seed));vAlpha*=.8;',
    'vAlpha*=mix(.55,1.0,uProgress);}',
    'else if(kind<3.5){vColor=vec3(.64,.77,1.);vAlpha*=.4;}',
    'else if(kind<4.5){vColor=vec3(.85,.59,.26);vAlpha*=.32;}',
    'else if(kind>5.5){vColor=vec3(1.,.9,.62);vAlpha*=mix(.5,.95,uComplete);}',
    'else{vColor=vec3(.57,.68,.86);vAlpha*=.5;}',
    'vAlpha*=kind<2.5?(.3+.7*smoothstep(0.,.8,uIntro)):1.;',
    '}'
  ].join('\n');
  var FRAG = [
    'precision mediump float;varying vec3 vColor;varying float vAlpha;',
    'void main(){vec2 q=gl_PointCoord-.5;float r=length(q)*2.;if(r>1.)discard;',
    'float core=exp(-r*r*35.);float halo=exp(-r*r*5.)*.24;',
    'float cross=pow(max(0.,1.-abs(q.x)*30.),8.)*exp(-abs(q.y)*12.)*.15+pow(max(0.,1.-abs(q.y)*30.),8.)*exp(-abs(q.x)*12.)*.15;',
    'gl_FragColor=vec4(vColor,(core+halo+cross)*vAlpha);}'
  ].join('\n');

  function createParticleTree(canvas) {
    var gl = null;
    try {
      gl = canvas.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'high-performance' });
    } catch (e) { return null; }
    if (!gl) return null;
    function shader(type, src) {
      var s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    var program;
    try {
      program = gl.createProgram();
      gl.attachShader(program, shader(gl.VERTEX_SHADER, VERT));
      gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('link');
    } catch (e) { return null; }
    gl.useProgram(program);

    var randState = 251225;
    function random() {
      randState = (Math.imul(1664525, randState) + 1013904223) >>> 0;
      return randState / 4294967296;
    }
    var positions = [], meta = [], groups = [];
    function add(x, y, z, type, size, group) {
      positions.push(x, y, z);
      meta.push(type, random(), size);
      groups.push(group || 0);
    }
    var tier, branch, j, i, h, a, r, rr;
    for (tier = 0; tier < 16; tier++) {
      h = tier / 16;
      var y = -2.25 + h * 4.5;
      var radius = 1.85 * Math.pow(1 - h, 0.88) + 0.03;
      for (branch = 0; branch < 13; branch++) {
        var angle = branch / 13 * Math.PI * 2 + tier * 2.399;
        for (j = 0; j < 68; j++) {
          var f = Math.pow(random(), 0.55);
          var spread = (random() - 0.5) * 0.37;
          a = angle + spread * (0.3 + f);
          r = radius * f;
          add(Math.cos(a) * r, y + 0.34 * (1 - f) + (random() - 0.5) * 0.1, Math.sin(a) * r, 0, 1.5 + random() * 3.8, 0);
        }
      }
    }
    for (i = 0; i < 6200; i++) {
      h = i / 6200;
      a = h * Math.PI * 2 * 7.5;
      r = 1.94 * Math.pow(1 - h, 0.88) + 0.035;
      var jitter = (random() - 0.5) * 0.055;
      add(Math.cos(a + jitter) * (r + jitter), -2.25 + h * 4.8 + jitter, Math.sin(a + jitter) * (r + jitter), 1, 2 + random() * 5, i % 5);
    }
    for (i = 0; i < 280; i++) {
      h = random() * 0.95; a = random() * Math.PI * 2; r = 1.88 * Math.pow(1 - h, 0.88);
      add(Math.cos(a) * r, -2.25 + h * 4.5, Math.sin(a) * r, 2, 5 + random() * 9, 0);
    }
    for (i = 0; i < 420; i++) add((random() - 0.5) * 15, (random() - 0.5) * 12, (random() - 0.5) * 8, 3, 1.5 + random() * 4, 0);
    for (i = 0; i < 2400; i++) {
      a = random() * Math.PI * 2; r = Math.pow(random(), 0.65) * 3.65;
      add(Math.cos(a) * r, -2.42 + random() * 0.035, Math.sin(a) * r, 4, 1.5 + random() * 3.5, 0);
    }
    var ring;
    for (ring = 0; ring < 3; ring++) {
      for (i = 0; i < 520; i++) {
        a = i / 520 * Math.PI * 2; r = 2.2 + ring * 0.43 + (random() - 0.5) * 0.016;
        add(Math.cos(a) * r, -2.4, Math.sin(a) * r, 4, 2.3, 0);
      }
    }
    for (i = 0; i < 320; i++) add((random() - 0.5) * 18, (random() - 0.5) * 12, -5 - random() * 5, 5, 1 + random() * 3, 0);
    for (i = 0; i < 90; i++) {
      a = random() * Math.PI * 2; rr = Math.pow(random(), 0.7) * 0.22;
      add(Math.cos(a) * rr, 2.34 + (random() - 0.5) * 0.16, Math.sin(a) * rr * 0.6, 6, 3 + random() * 6, 0);
    }
    var names = [['aPos', positions], ['aMeta', meta], ['aGroup', groups]];
    for (i = 0; i < names.length; i++) {
      var buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(names[i][1]), gl.STATIC_DRAW);
      var loc = gl.getAttribLocation(program, names[i][0]);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, names[i][0] === 'aGroup' ? 1 : 3, gl.FLOAT, false, 0, 0);
    }
    var uNames = ['uTime', 'uAspect', 'uIntro', 'uBurst', 'uDpr', 'uPointer', 'uProgress', 'uComplete', 'uLit[0]'];
    var uniforms = {};
    for (i = 0; i < uNames.length; i++) uniforms[uNames[i]] = gl.getUniformLocation(program, uNames[i]);

    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);

    var lit = [0, 0, 0, 0, 0], litTarget = [0, 0, 0, 0, 0];
    var progress = 0, progressTarget = 0, complete = 0, completeTarget = 0;
    var burstAt = -100, pointer = [0, 0], lastT = 0, prev = 0;
    var start = performance.now();

    function resize() {
      var d = Math.min(window.devicePixelRatio || 1, 1.5);
      var w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
      canvas.width = Math.round(w * d); canvas.height = Math.round(h * d);
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    if (window.ResizeObserver) {
      var ro = new ResizeObserver(resize);
      ro.observe(canvas);
    }
    window.addEventListener('resize', resize);
    resize();

    var raf = 0;
    function frame(now) {
      raf = requestAnimationFrame(frame);
      var dt = Math.min(50, now - (prev || now)) / 1000;
      prev = now;
      var t = (now - start) / 1000;
      if (reduced) t = INTRO_SECONDS;
      lastT = t;
      for (var k = 0; k < 5; k++) lit[k] += (litTarget[k] - lit[k]) * Math.min(1, dt * 5);
      progress += (progressTarget - progress) * Math.min(1, dt * 3);
      complete += (completeTarget - complete) * Math.min(1, dt * 2.5);
      var b = Math.max(0, 1 - (t - burstAt) / 2.4);
      b = b > 0 ? Math.sin((1 - b) * Math.PI) * 0.8 : 0;
      var intro = Math.min(1, t / INTRO_SECONDS);
      gl.uniform1f(uniforms.uTime, t);
      gl.uniform1f(uniforms.uAspect, canvas.width / Math.max(1, canvas.height));
      gl.uniform1f(uniforms.uIntro, intro);
      gl.uniform1f(uniforms.uBurst, b);
      gl.uniform1f(uniforms.uDpr, (canvas.height / 1000) * 2);
      gl.uniform2f(uniforms.uPointer, pointer[0], pointer[1]);
      gl.uniform1f(uniforms.uProgress, progress);
      gl.uniform1f(uniforms.uComplete, complete);
      gl.uniform1fv(uniforms['uLit[0]'], lit);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.POINTS, 0, positions.length / 3);
    }
    raf = requestAnimationFrame(frame);

    return {
      setGroupLit: function (g, on) { if (g >= 0 && g < 5) litTarget[g] = on ? 1 : 0; },
      setProgress: function (p) { progressTarget = Math.min(1, Math.max(0, p)); },
      setComplete: function (on) { completeTarget = on ? 1 : 0; },
      pulse: function () { burstAt = lastT; },
      setPointer: function (x, y) { pointer = [x, y]; },
      project: function () {
        var W = canvas.clientWidth, H = canvas.clientHeight;
        var aspect = W / Math.max(1, H);
        var framing = Math.min(1, aspect / 0.6);
        var vertical = aspect < 0.8 ? 1.2 : 1;
        function yNdc(y) { return (y * 0.995 + 0.18) * (1.92 / 10.8) * framing * vertical; }
        function xNdc(r) { return (r / aspect) * (1.92 / 10.8) * framing; }
        return {
          left: (1 + xNdc(-1.95)) * W * 0.5,
          right: (1 + xNdc(1.95)) * W * 0.5,
          top: (1 - yNdc(2.42)) * H * 0.5,
          bottom: (1 - yNdc(-2.42)) * H * 0.5
        };
      },
      destroy: function () {
        cancelAnimationFrame(raf);
        window.removeEventListener('resize', resize);
        if (gl.getExtension) { var ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext(); }
      }
    };
  }

  /* ============ SVG 兜底树 ============ */
  var SVG_TREE_BOX = { left: 13.3, top: 6.8, width: 73.3, height: 78.5 };
  var LIGHT_ROWS = [
    { y: 95, x1: 121, x2: 179, n: 5 },
    { y: 150, x1: 105, x2: 195, n: 7 },
    { y: 190, x1: 92, x2: 208, n: 7 },
    { y: 235, x1: 83, x2: 217, n: 9 },
    { y: 275, x1: 52, x2: 248, n: 9 }
  ];
  var LIGHT_COLORS = ['#f6d789', '#e2696b', '#fff3d6', '#ffd27a', '#f2a0a2'];

  function starPathD(cx, cy, outer, inner, points) {
    points = points || 5;
    var d = '';
    for (var i = 0; i < points * 2; i++) {
      var r = i % 2 === 0 ? outer : inner;
      var a = Math.PI * i / points - Math.PI / 2;
      d += (i === 0 ? 'M' : 'L') + (cx + r * Math.cos(a)).toFixed(1) + ',' + (cy + r * Math.sin(a)).toFixed(1);
    }
    return d + 'Z';
  }

  function buildFallbackSvg() {
    var parts = [], idx = 0;
    for (var ri = 0; ri < LIGHT_ROWS.length; ri++) {
      var row = LIGHT_ROWS[ri];
      var midX = (row.x1 + row.x2) / 2;
      parts.push('<path class="bulb-wire" d="M' + row.x1 + ',' + row.y + ' Q' + midX + ',' + (row.y - 9) + ' ' + row.x2 + ',' + row.y + '"/>');
      for (var i = 0; i < row.n; i++) {
        var t = row.n === 1 ? 0.5 : i / (row.n - 1);
        var px = row.x1 + (row.x2 - row.x1) * t;
        var qy = row.y - 9 * (1 - Math.pow(2 * t - 1, 2)) * 0.5;
        parts.push('<circle class="bulb" data-group="' + (idx % 5) + '" cx="' + px.toFixed(1) + '" cy="' + qy.toFixed(1) +
          '" r="3.3" style="--on:' + LIGHT_COLORS[idx % LIGHT_COLORS.length] + ';--delay:' + (((idx * 137) % 1700) / 1000) + 's"/>');
        idx++;
      }
    }
    return '<svg class="tree-svg" viewBox="0 0 300 340" aria-hidden="true">' +
      '<ellipse class="tree-shadow" cx="150" cy="322" rx="118" ry="12"/>' +
      '<rect class="tree-trunk" x="136" y="284" width="28" height="38" rx="5"/>' +
      '<polygon class="tree-tier t3" points="150,150 40,290 260,290"/>' +
      '<polygon class="tree-tier t2" points="150,95 62,225 238,225"/>' +
      '<polygon class="tree-tier t1" points="150,45 80,165 220,165"/>' +
      '<g class="bulbs">' + parts.join('') + '</g>' +
      '<g class="topper"><circle class="topper-halo" cx="150" cy="40" r="26"/>' +
      '<path class="topper-star" d="' + starPathD(150, 40, 17, 7) + '"/></g></svg>';
  }

  /* ============ 装饰物图标 ============ */
  function ballMarkup(color) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<path d="M10.8 4.6h2.4v2.2h-2.4z" fill="#c9a45e"/>' +
      '<path d="M10.4 3.4h3.2" stroke="#c9a45e" stroke-width="1.6" stroke-linecap="round"/>' +
      '<circle cx="12" cy="14" r="7.2" fill="' + color + '"/>' +
      '<ellipse cx="9.6" cy="11" rx="2.2" ry="3" fill="rgba(255,255,255,.35)"/></svg>';
  }
  var ORNAMENT_ICONS = {
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + starPathD(12, 12.5, 9.5, 4.2) +
      '" fill="currentColor" stroke="rgba(255,243,214,.5)" stroke-width=".6"/></svg>',
    bell: '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<path d="M12 2.6c3.6 0 5.7 2.5 5.9 5.6l.3 3.9c.1 1.1.5 2.1 1.1 3l.5.7H4.2l.5-.7c.6-.9 1-1.9 1.1-3l.3-3.9C6.3 5.1 8.4 2.6 12 2.6z" fill="currentColor"/>' +
      '<circle cx="12" cy="18.6" r="1.5" fill="currentColor"/>' +
      '<path d="M9.6 20.9c.5.9 1.4 1.4 2.4 1.4s1.9-.5 2.4-1.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    'ball-red': ballMarkup('#c85a5e'),
    'ball-gold': ballMarkup('#e0aa4e'),
    candy: '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<path d="M8.6 21.4V9.2a5.4 5.4 0 0 1 10.8 0v1.6" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/>' +
      '<path d="M8.6 21.4V9.2a5.4 5.4 0 0 1 10.8 0v1.6" fill="none" stroke="#c85a5e" stroke-width="3.6" stroke-linecap="round" stroke-dasharray="3.4 4.6"/></svg>'
  };

  function giftBoxMarkup() {
    return '<span class="gift-box">' +
      '<span class="gift-glow"></span>' +
      '<span class="gift-body"><span class="gift-ribbon gift-ribbon-v"></span></span>' +
      '<span class="gift-lid"><span class="gift-ribbon gift-ribbon-v"></span><span class="gift-bow"></span><span class="gift-knot"></span></span>' +
      '</span>';
  }

  /* ============ Polaroid 弹层 ============ */
  function showPolaroid(photo, onClose) {
    if (!photo) return;
    var overlay = document.createElement('div');
    overlay.className = 'polaroid-overlay';
    overlay.innerHTML = '<figure class="polaroid-card" role="dialog" aria-modal="true">' +
      '<img class="polaroid-photo" src="' + photo.src + '" alt="' + (photo.caption || '回忆照片') + '"/>' +
      (photo.caption ? '<figcaption class="polaroid-caption">' + photo.caption + '</figcaption>' : '') +
      '<button class="polaroid-close" type="button" aria-label="关闭">×</button></figure>';
    document.body.appendChild(overlay);
    var closed = false;
    function close() {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKey);
      overlay.classList.add('is-closing');
      overlay.addEventListener('transitionend', function () { overlay.remove(); }, { once: true });
      setTimeout(function () { if (overlay.parentNode) overlay.remove(); }, 600);
      if (onClose) onClose();
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    overlay.querySelector('.polaroid-close').addEventListener('click', close);
    document.addEventListener('keydown', onKey);
  }

  /* ============ 场景切换 ============ */
  var root = document.getElementById('stage');
  var unlocked = {};
  var unlockedCount = 0;

  function mount(html) {
    root.innerHTML = '';
    var el = document.createElement('section');
    el.className = 'scene scene-enter';
    el.innerHTML = html;
    root.appendChild(el);
    return el;
  }

  /* ---- Opening ---- */
  function mountOpening() {
    var el = mount(
      '<div class="opening-inner">' +
      '<p class="opening-eyebrow">DECEMBER · 25</p>' +
      '<h1 class="opening-title">Merry Christmas</h1>' +
      '<p class="opening-to">这份礼物送给</p>' +
      '<p class="opening-recipient">' + TEXT.recipient + '</p>' +
      '<p class="opening-subtitle">' + TEXT.subtitle + '</p>' +
      '<button class="btn-primary opening-cta" type="button">Open your Christmas</button>' +
      '<p class="opening-sound-hint">🎧 建议打开声音</p>' +
      '</div>'
    );
    el.querySelector('.opening-cta').addEventListener('click', function () {
      audio.init();
      audio.play();
      mountTree();
    });
  }

  /* ---- Tree ---- */
  function mountTree() {
    var el = mount(
      '<header class="tree-head">' +
      '<p class="tree-hint" data-role="hint">点亮 ' + TOTAL + ' 个装饰，唤醒整棵圣诞树</p>' +
      '<div class="tree-progress" data-role="progress"></div>' +
      '</header>' +
      '<div class="tree-stage" data-role="stage">' +
      '<canvas class="tree-canvas" data-role="canvas" aria-hidden="true"></canvas>' +
      '<div class="tree-anchor" data-role="anchor">' +
      '<div class="gift-slot" data-role="gift-slot">' +
      '<button class="gift-hit" type="button" data-role="gift" aria-label="打开神秘礼物">' + giftBoxMarkup() + '</button>' +
      '<p class="gift-slot-label">Tap the gift</p>' +
      '</div></div>' +
      '<div class="tree-toast" data-role="toast" role="status"></div>' +
      '</div>'
    );
    var stage = el.querySelector('[data-role=stage]');
    var anchor = el.querySelector('[data-role=anchor]');
    var progressEl = el.querySelector('[data-role=progress]');
    var hintEl = el.querySelector('[data-role=hint]');
    var toastEl = el.querySelector('[data-role=toast]');
    var giftSlot = el.querySelector('[data-role=gift-slot]');
    var canvasEl = el.querySelector('[data-role=canvas]');
    var engine = createParticleTree(canvasEl);
    var svgBulbs = [];
    if (!engine) {
      stage.classList.add('is-fallback');
      if (canvasEl) canvasEl.remove();
      anchor.insertAdjacentHTML('beforebegin', buildFallbackSvg());
      svgBulbs = [].slice.call(el.querySelectorAll('.bulb'));
    }
    layoutAnchor();

    function layoutAnchor() {
      if (engine) {
        var box = engine.project();
        anchor.style.left = box.left + 'px';
        anchor.style.top = box.top + 'px';
        anchor.style.width = (box.right - box.left) + 'px';
        anchor.style.height = Math.max(80, box.bottom - box.top) + 'px';
      } else {
        anchor.style.left = SVG_TREE_BOX.left + '%';
        anchor.style.top = SVG_TREE_BOX.top + '%';
        anchor.style.width = SVG_TREE_BOX.width + '%';
        anchor.style.height = SVG_TREE_BOX.height + '%';
      }
    }
    function onResize() { requestAnimationFrame(layoutAnchor); }
    window.addEventListener('resize', onResize);

    for (var i = 0; i < ORNAMENTS.length; i++) {
      (function (o) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ornament';
        btn.style.left = o.x + '%';
        btn.style.top = o.y + '%';
        btn.innerHTML = ORNAMENT_ICONS[o.type] || ORNAMENT_ICONS.bell;
        btn.setAttribute('aria-label', o.label || '装饰物');
        btn.addEventListener('click', function () { handleOrnament(o, btn); });
        anchor.appendChild(btn);
      })(ORNAMENTS[i]);
    }

    function onPointer(e) {
      if (!engine) return;
      var r = stage.getBoundingClientRect();
      engine.setPointer((e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5);
    }
    stage.addEventListener('pointermove', onPointer);

    function updateProgress() {
      var html = '';
      for (var i = 0; i < TOTAL; i++) html += '<span class="tree-dot' + (i < unlockedCount ? ' is-lit' : '') + '"></span>';
      progressEl.innerHTML = html + '<span class="tree-count">' + unlockedCount + ' / ' + TOTAL + '</span>';
    }
    updateProgress();

    var toastTimer = null;
    function showToast(text) {
      clearTimeout(toastTimer);
      toastEl.textContent = text;
      toastEl.classList.add('is-show');
      toastTimer = setTimeout(function () { toastEl.classList.remove('is-show'); }, 2100);
    }

    function lightGroup(group, instant) {
      if (engine) { engine.setGroupLit(group, true); return; }
      for (var i = 0; i < svgBulbs.length; i++) {
        var b = svgBulbs[i];
        if (b.getAttribute('data-group') === String(group)) {
          if (instant) b.classList.add('is-lit');
          else (function (bb, delay) { setTimeout(function () { bb.classList.add('is-lit'); }, delay); })(b, i * 85);
        }
      }
    }

    function completeTree() {
      stage.classList.add('is-complete');
      if (engine) { engine.setComplete(true); engine.pulse(); }
      hintEl.textContent = '整棵树都亮了 ✦ 还有一份神秘礼物';
      var rect = anchor.getBoundingClientRect();
      var sx = rect.left + rect.width * 0.5, sy = rect.top;
      fx.burst(sx, sy, 90, 4.6);
      setTimeout(function () { fx.burst(sx, sy, 50, 3.4); }, 420);
      setTimeout(function () { giftSlot.classList.add('is-show'); }, 1100);
    }

    function handleOrnament(o, btn) {
      if (unlocked[o.id]) return;
      unlocked[o.id] = true;
      unlockedCount++;
      btn.classList.add('is-used');
      audio.chime(o.lightGroup || 0);
      lightGroup(o.lightGroup || 0, false);
      updateProgress();
      showToast(o.memoryLine || '');
      var done = unlockedCount === TOTAL;
      var photo = o.photoId ? photoById(o.photoId) : null;
      if (photo) setTimeout(function () { showPolaroid(photo); }, done ? 900 : 700);
      if (done) completeTree();
    }

    el.querySelector('[data-role=gift]').addEventListener('click', function () {
      audio.init();
      audio.sparkle();
      window.removeEventListener('resize', onResize);
      mountFinale();
    });
  }

  /* ---- Finale ---- */
  function mountFinale() {
    var el = mount(
      '<div class="finale-gift-wrap" data-role="gift-wrap">' +
      '<button class="finale-gift" type="button" data-role="gift" aria-label="点击打开神秘礼物">' + giftBoxMarkup() + '</button>' +
      '<p class="finale-gift-label">Tap to open · 拆开礼物</p>' +
      '</div>' +
      '<div class="finale-reveal" data-role="reveal" hidden>' +
      '<div class="finale-card">' +
      (FINAL_PHOTO ? '<figure class="finale-photo"><img src="' + FINAL_PHOTO.src + '" alt="最终纪念照片"/></figure>' : '') +
      '<h2 class="finale-heading">' + TEXT.heading + '</h2>' +
      '<p class="finale-body">' + TEXT.body + '</p>' +
      '<p class="finale-signature">' + TEXT.signature + '</p>' +
      '<button class="btn-ghost" type="button" data-role="replay">再拆一次礼物</button>' +
      '</div></div>'
    );
    var wrap = el.querySelector('[data-role=gift-wrap]');
    var reveal = el.querySelector('[data-role=reveal]');

    function centerOf(f) {
      var r = el.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height * (f || 0.42)];
    }

    el.querySelector('[data-role=gift]').addEventListener('click', function () {
      audio.init();
      audio.sparkle();
      wrap.classList.add('is-opening');
      var c = centerOf();
      fx.burst(c[0], c[1], 120, 5.2);
      setTimeout(function () { var cc = centerOf(); fx.burst(cc[0], cc[1], 70, 3.6); }, 320);
      setTimeout(function () {
        wrap.classList.add('is-done');
        reveal.hidden = false;
        requestAnimationFrame(function () { reveal.classList.add('is-show'); });
        setTimeout(function () { var cc = centerOf(0.35); fx.burst(cc[0], cc[1], 60, 4); }, 500);
      }, 950);
    });

    el.querySelector('[data-role=replay]').addEventListener('click', function () {
      unlocked = {};
      unlockedCount = 0;
      mountOpening();
    });
  }

  /* ============ 右上角永久音乐按钮 ============ */
  var musicBtn = document.getElementById('music-btn');
  function updateMusicBtn() {
    if (!musicBtn) return;
    musicBtn.hidden = !MUSIC_ENABLED;
    musicBtn.classList.toggle('is-playing', MUSIC_ENABLED && audio.playing);
    musicBtn.classList.toggle('is-paused', MUSIC_ENABLED && !audio.playing);
    musicBtn.setAttribute('aria-label', audio.playing ? '暂停背景音乐' : '播放背景音乐');
  }
  if (musicBtn) {
    musicBtn.addEventListener('click', function () { audio.toggle(); });
  }

  /* ============ 封面：首次点击开启（规避自动播放限制） ============ */
  var cover = document.getElementById('cover');
  if (cover) {
    cover.addEventListener('click', function () {
      audio.init();
      audio.play(); // 初始化音频并按模式播放背景音乐
      updateMusicBtn(); // 开启后显示右上角音乐按钮
      cover.classList.add('is-hidden');
      setTimeout(function () { if (cover.parentNode) cover.remove(); }, 750);
      mountOpening();
    }, { once: true });
  }
})();
