/**
 * WebGL 粒子圣诞树 —— 移植自《星愿 · Starlit Christmas》(starlit-christmas-main, MIT License)
 * 原作品：金色立体粒子圣诞树 + 螺旋灯带 + 星光绽放，单文件零依赖。
 *
 * 本移植做的改造：
 * - 螺旋灯带 6200 个粒子按 i%5 分成 5 组（aGroup 属性），对应 5 个可点击装饰物；
 *   新增 uLit[5] uniform：点亮某组 = 该组灯带由暗琥珀渐变为暖金亮光。
 * - 新增 uProgress（点亮进度）与 uComplete（全亮）uniform：树枝主体、圣诞球随进度提亮，
 *   树顶星粒子簇在全亮时增大增亮。
 * - 复用原 uBurst「星光绽放」作为全亮礼花。
 * - 画布改为透明背景（叠加在夜空渐变上），移除原 UI / 祝福语 / 视频导出逻辑。
 * - project() 把树的 3D 包围盒投影为画布内 CSS 像素矩形，供装饰物按钮贴树定位。
 */

const VERT = `
attribute vec3 aPos;attribute vec3 aMeta;attribute float aGroup;
uniform float uTime,uAspect,uIntro,uBurst,uDpr,uProgress,uComplete;
uniform vec2 uPointer;uniform float uLit[5];
varying vec3 vColor;varying float vAlpha;
void main(){
float t=uTime;float kind=aMeta.x;float seed=aMeta.y;float size=aMeta.z;vec3 p=aPos;
float lit=(kind>0.5&&kind<1.5)?uLit[int(aGroup+0.5)]:1.0;
if(kind<2.5||kind>5.5){
float angle=t*.135+uPointer.x*.13;float c=cos(angle),s=sin(angle);p.xz=mat2(c,-s,s,c)*p.xz;
float gather=smoothstep(seed*.65,1.0,uIntro);
vec3 scattered=vec3(sin(seed*876.3)*7.,cos(seed*481.2)*5.,sin(seed*314.6)*4.);
p=mix(scattered,p,gather);p+=normalize(p+vec3(.01))*uBurst*(1.+seed)*1.8;
p.y+=sin(t*.8+seed*40.)*.012;
}else if(kind<3.5){p.y=mod(aPos.y-t*(.12+seed*.22)+6.,12.)-6.;p.x+=sin(t*.35+seed*60.)*.18;}
else if(kind<4.5){float a=t*.07;p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;}
float tilt=.095+uPointer.y*.03;float yy=p.y*cos(tilt)-p.z*sin(tilt);float zz=p.y*sin(tilt)+p.z*cos(tilt);
float camera=10.8+.12*sin(t*.21);float depth=camera-zz;float scale=1.92/depth;
float framing=min(1.,uAspect/.60);
float vertical=uAspect<.8?1.2:1.;
vec2 pos=vec2(p.x/uAspect,(yy+.18)*vertical)*scale*framing;
float sizeMul=1.0;
if(kind>0.5&&kind<1.5)sizeMul=mix(.55,1.0,lit)*mix(1.0,1.18,uComplete);
if(kind>5.5)sizeMul=mix(.8,1.4,uComplete);
gl_Position=vec4(pos,0.,1.);gl_PointSize=clamp(size*(11./depth)*uDpr*framing*sizeMul,1.,45.);
float flicker=.65+.35*sin(t*(1.2+seed*3.)+seed*130.);
vAlpha=flicker;
if(kind<.5){vColor=mix(vec3(.18,.46,.35),vec3(.79,.72,.39),seed);vAlpha*=.66;
vColor*=mix(.5,1.0,uProgress);vAlpha*=mix(.55,1.0,uProgress);}
else if(kind<1.5){vec3 warm=mix(vec3(1.,.48,.13),vec3(1.,.86,.5),seed);
vColor=mix(vec3(.42,.36,.26),warm,lit);vAlpha*=mix(.10,.95,lit);}
else if(kind<2.5){vColor=mix(vec3(.9,.16,.12),vec3(1.,.76,.27),step(.32,seed));vAlpha*=.8;
vAlpha*=mix(.55,1.0,uProgress);}
else if(kind<3.5){vColor=vec3(.64,.77,1.);vAlpha*=.4;}
else if(kind<4.5){vColor=vec3(.85,.59,.26);vAlpha*=.32;}
else if(kind>5.5){vColor=vec3(1.,.9,.62);vAlpha*=mix(.5,.95,uComplete);}
else{vColor=vec3(.57,.68,.86);vAlpha*=.5;}
vAlpha*=kind<2.5?(.3+.7*smoothstep(0.,.8,uIntro)):1.;
}`;

const FRAG = `precision mediump float;varying vec3 vColor;varying float vAlpha;
void main(){vec2 q=gl_PointCoord-.5;float r=length(q)*2.;if(r>1.)discard;
float core=exp(-r*r*35.);float halo=exp(-r*r*5.)*.24;float cross=pow(max(0.,1.-abs(q.x)*30.),8.)*exp(-abs(q.y)*12.)*.15+pow(max(0.,1.-abs(q.y)*30.),8.)*exp(-abs(q.x)*12.)*.15;
vec3 color=vColor;
gl_FragColor=vec4(color,(core+halo+cross)*vAlpha);}`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}

export function createParticleTree(canvas) {
  let gl;
  try {
    gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: false,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    });
  } catch {
    return null;
  }
  if (!gl) return null;

  let program;
  try {
    program = gl.createProgram();
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  } catch {
    return null;
  }
  gl.useProgram(program);

  // 固定随机种子，几何可复现（沿用原作）
  let randState = 251225;
  const random = () => {
    randState = (Math.imul(1664525, randState) + 1013904223) >>> 0;
    return randState / 4294967296;
  };

  const positions = [];
  const meta = [];
  const groups = [];
  const add = (x, y, z, type, size, group = 0) => {
    positions.push(x, y, z);
    meta.push(type, random(), size);
    groups.push(group);
  };

  // 层层树枝微粒构成杉树剪影
  for (let tier = 0; tier < 16; tier++) {
    const h = tier / 16, y = -2.25 + h * 4.5, radius = 1.85 * Math.pow(1 - h, 0.88) + 0.03;
    for (let branch = 0; branch < 13; branch++) {
      const angle = (branch / 13) * Math.PI * 2 + tier * 2.399;
      for (let j = 0; j < 68; j++) {
        const f = Math.pow(random(), 0.55), spread = (random() - 0.5) * 0.37;
        const a = angle + spread * (0.3 + f), r = radius * f;
        add(Math.cos(a) * r, y + 0.34 * (1 - f) + (random() - 0.5) * 0.1, Math.sin(a) * r, 0, 1.5 + random() * 3.8);
      }
    }
  }
  // 三股螺旋灯带：按 i%5 分成 5 组，对应 5 个装饰物
  for (let i = 0; i < 6200; i++) {
    const h = i / 6200, a = h * Math.PI * 2 * 7.5, r = 1.94 * Math.pow(1 - h, 0.88) + 0.035;
    const jitter = (random() - 0.5) * 0.055;
    add(
      Math.cos(a + jitter) * (r + jitter), -2.25 + h * 4.8 + jitter, Math.sin(a + jitter) * (r + jitter),
      1, 2 + random() * 5, i % 5
    );
  }
  // 圣诞球
  for (let i = 0; i < 280; i++) {
    const h = random() * 0.95, a = random() * Math.PI * 2, r = 1.88 * Math.pow(1 - h, 0.88);
    add(Math.cos(a) * r, -2.25 + h * 4.5, Math.sin(a) * r, 2, 5 + random() * 9);
  }
  // 飘雪（WebGL 内层，与页面全局飘雪互补）
  for (let i = 0; i < 420; i++) add((random() - 0.5) * 15, (random() - 0.5) * 12, (random() - 0.5) * 8, 3, 1.5 + random() * 4);
  // 地面星环
  for (let i = 0; i < 2400; i++) {
    const a = random() * Math.PI * 2, r = Math.pow(random(), 0.65) * 3.65;
    add(Math.cos(a) * r, -2.42 + random() * 0.035, Math.sin(a) * r, 4, 1.5 + random() * 3.5);
  }
  for (let ring = 0; ring < 3; ring++) {
    for (let i = 0; i < 520; i++) {
      const a = (i / 520) * Math.PI * 2, r = 2.2 + ring * 0.43 + (random() - 0.5) * 0.016;
      add(Math.cos(a) * r, -2.4, Math.sin(a) * r, 4, 2.3);
    }
  }
  // 远景星尘
  for (let i = 0; i < 320; i++) add((random() - 0.5) * 18, (random() - 0.5) * 12, -5 - random() * 5, 5, 1 + random() * 3);
  // 树顶星粒子簇（全亮时增大增亮）
  for (let i = 0; i < 90; i++) {
    const a = random() * Math.PI * 2, rr = Math.pow(random(), 0.7) * 0.22;
    add(Math.cos(a) * rr, 2.34 + (random() - 0.5) * 0.16, Math.sin(a) * rr * 0.6, 6, 3 + random() * 6);
  }

  for (const [name, data] of [['aPos', positions], ['aMeta', meta], ['aGroup', groups]]) {
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, name === 'aGroup' ? 1 : 3, gl.FLOAT, false, 0, 0);
  }

  const uniforms = {};
  for (const n of ['uTime', 'uAspect', 'uIntro', 'uBurst', 'uDpr', 'uPointer', 'uProgress', 'uComplete', 'uLit[0]']) {
    uniforms[n] = gl.getUniformLocation(program, n);
  }

  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const INTRO_SECONDS = 3.4;

  // 平滑过渡状态
  const lit = [0, 0, 0, 0, 0];
  const litTarget = [0, 0, 0, 0, 0];
  let progress = 0;
  let progressTarget = 0;
  let complete = 0;
  let completeTarget = 0;
  let burstAt = -100;
  let pointer = [0, 0];
  let lastT = 0;

  function resize() {
    // 移动端 / 软件渲染下控制像素量，保证流畅
    const d = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    canvas.width = Math.round(w * d);
    canvas.height = Math.round(h * d);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - (frame.prev || now)) / 1000);
    frame.prev = now;
    let t = (now - start) / 1000;
    if (reduced) t = INTRO_SECONDS;
    lastT = t;

    for (let i = 0; i < 5; i++) lit[i] += (litTarget[i] - lit[i]) * Math.min(1, dt * 5);
    progress += (progressTarget - progress) * Math.min(1, dt * 3);
    complete += (completeTarget - complete) * Math.min(1, dt * 2.5);
    let burst = Math.max(0, 1 - (t - burstAt) / 2.4);
    burst = burst > 0 ? Math.sin((1 - burst) * Math.PI) * 0.8 : 0;
    const intro = Math.min(1, t / INTRO_SECONDS);

    gl.uniform1f(uniforms.uTime, t);
    gl.uniform1f(uniforms.uAspect, canvas.width / Math.max(1, canvas.height));
    gl.uniform1f(uniforms.uIntro, intro);
    gl.uniform1f(uniforms.uBurst, burst);
    gl.uniform1f(uniforms.uDpr, (canvas.height / 1000) * 2);
    gl.uniform2f(uniforms.uPointer, pointer[0], pointer[1]);
    gl.uniform1f(uniforms.uProgress, progress);
    gl.uniform1f(uniforms.uComplete, complete);
    gl.uniform1fv(uniforms['uLit[0]'], lit);

    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, positions.length / 3);
  }
  let start = performance.now();
  let raf = requestAnimationFrame(frame);

  /**
   * 把树的 3D 包围盒投影为画布 CSS 像素矩形（装饰物按钮贴树用）。
   * 与顶点着色器同一套投影公式（zz≈0、忽略微小 tilt）。
   */
  function project() {
    const W = canvas.clientWidth;
    const H = canvas.clientHeight;
    const aspect = W / Math.max(1, H);
    const framing = Math.min(1, aspect / 0.6);
    const vertical = aspect < 0.8 ? 1.2 : 1;
    const yNdc = (y) => (y * 0.995 + 0.18) * (1.92 / 10.8) * framing * vertical;
    const xNdc = (r) => (r / aspect) * (1.92 / 10.8) * framing;
    return {
      left: (1 + xNdc(-1.95)) * W * 0.5,
      right: (1 + xNdc(1.95)) * W * 0.5,
      top: (1 - yNdc(2.42)) * H * 0.5,
      bottom: (1 - yNdc(-2.42)) * H * 0.5,
    };
  }

  return {
    /** 点亮 / 熄灭一组螺旋灯带（0-4） */
    setGroupLit(i, on) {
      if (i >= 0 && i < 5) litTarget[i] = on ? 1 : 0;
    },
    /** 点亮进度 0-1（树枝与圣诞球随之提亮） */
    setProgress(p) {
      progressTarget = Math.min(1, Math.max(0, p));
    },
    /** 全亮状态（树顶星增辉、灯带加粗） */
    setComplete(on) {
      completeTarget = on ? 1 : 0;
    },
    /** 星光绽放：粒子向外迸发再回收 */
    pulse() {
      burstAt = lastT;
    },
    /** 视差指针，取值 -0.5 ~ 0.5 */
    setPointer(x, y) {
      pointer = [x, y];
    },
    /** 当前灯带亮度（用于调试/同步 UI） */
    getLit: () => [...lit],
    project,
    destroy() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
