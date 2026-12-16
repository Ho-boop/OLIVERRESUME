/**
 * 星空宇宙 3D 交互式粒子星球引擎（无外部依赖，纯原生 WebGL2 Transform Feedback）
 * 视觉构成与交互特性：
 * - 3D Simplex 噪声星团球壳 + 外轮廓微光环 + 内部体积星尘 + 细薄行星环
 * - 实时鼠标射线投射球面，吹散排斥 + 气流拖尾 + 切向旋涡 + 胡克弹簧回弹
 * - 随简历星轨切换平滑旋转方位角、位移焦点并释放引力脉冲波
 * - 支持纯净观星模式下鼠标拖拽 360° 旋转；自动安全降级至 Canvas2D 3D 投影
 * 注意：所有 GLSL 着色器字符串内部必须保持纯 ASCII 字符以符合 WebGL2 / ANGLE 词法规范。
 */

const FLOW_GLSL = `
vec3 analyticFlow(vec3 p, float t) {
  vec3 q = p * 1.15 + vec3(t * 0.14, -t * 0.11, t * 0.12);
  return vec3(
    sin(q.y * 1.7 + cos(q.z * 1.3)) + 0.5 * cos(q.z * 2.9 - q.x),
    sin(q.z * 1.6 + cos(q.x * 1.4)) + 0.5 * cos(q.x * 2.7 + q.y),
    sin(q.x * 1.8 + cos(q.y * 1.2)) + 0.5 * cos(q.y * 2.8 - q.z)
  );
}
`;

const UPDATE_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aBasePos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec4 aSeed;
layout(location = 3) in vec3 aOffset;
layout(location = 4) in vec3 aVel;

uniform float uDt;
uniform float uTime;
uniform vec3 uTrail[4];
uniform vec3 uWind[4];
uniform float uTrailActive[4];
uniform float uBrushRadius;
uniform float uInteractStrength;
uniform float uPulse;
uniform float uPulseAngle;

out vec3 vNewOffset;
out vec3 vNewVel;

${FLOW_GLSL}

void main() {
  float dt = min(uDt, 0.05);
  float layer = aSeed.z;
  float phase = aSeed.y;

  vec3 flowTarget = vec3(0.0);
  if (layer < 1.5) {
    vec3 g1 = analyticFlow(aBasePos, uTime);
    vec3 tangent = cross(aNormal, g1);
    float amp = (layer > 0.5) ? 0.018 : 0.042;
    flowTarget = tangent * amp;
  } else if (layer < 2.5) {
    float breathe = sin(uTime * 0.45 + phase * 6.2831) * 0.028;
    flowTarget = aNormal * breathe;
  } else {
    float wave = sin(uTime * 0.6 + phase * 12.566) * 0.016;
    flowTarget = vec3(0.0, wave, 0.0);
  }

  vec3 pos = aBasePos + aOffset;
  vec3 acc = vec3(0.0);

  float invR2 = 1.0 / max(0.04, uBrushRadius * uBrushRadius);
  for (int i = 0; i < 4; i++) {
    float actW = uTrailActive[i];
    if (actW > 0.001) {
      vec3 hit = uTrail[i];
      vec3 diff = pos - hit;
      float d2 = dot(diff, diff);
      if (d2 < uBrushRadius * uBrushRadius * 3.2) {
        float w = exp(-d2 * invR2 * 2.15) * actW;
        float dist = sqrt(d2) + 0.0001;
        vec3 radialDir = diff / dist;
        vec3 ejectDir = normalize(aNormal * 0.65 + radialDir * 0.85);
        vec3 wind = uWind[i];
        float windSpeed = length(wind);

        vec3 vortex = cross(aNormal, radialDir);
        float spin = (fract(phase * 17.31) > 0.5 ? 1.0 : -1.0) * 0.48;

        vec3 turb = vec3(
          sin(phase * 43.1 + uTime * 3.1),
          cos(phase * 29.7 - uTime * 2.7),
          sin(phase * 61.3 + uTime * 2.3)
        ) * 0.35;

        float boost = (0.78 + min(windSpeed * 0.65, 2.2)) * uInteractStrength;
        acc += (ejectDir * (2.8 + windSpeed * 0.55) + wind * 2.9 + vortex * spin * (1.2 + windSpeed) + turb) * w * boost;
      }
    }
  }

  if (uPulse > 0.005) {
    float wavePos = mix(-1.85, 1.85, 1.0 - uPulse);
    float dw = (aBasePos.y - wavePos) * 2.8;
    float band = exp(-(dw * dw));
    vec3 swirl = normalize(cross(vec3(0.0, 1.0, 0.0), aBasePos) + vec3(0.001));
    acc += (aNormal * 1.45 + swirl * 1.2) * band * uPulse * 3.6;
  }

  float omega = (layer > 2.5) ? 2.5 : 2.15;
  vec3 spring = -(aOffset - flowTarget) * (omega * omega);
  acc += spring;

  vec3 vel = aVel + acc * dt;
  vel *= exp(-3.45 * dt);

  vec3 nextOffset = aOffset + vel * dt;
  float offLen = length(nextOffset);
  if (offLen > 1.65) {
    nextOffset = nextOffset * (1.65 / offLen);
    vel *= 0.6;
  }

  vNewOffset = nextOffset;
  vNewVel = vel;
  gl_Position = vec4(0.0, 0.0, 0.0, 1.0);
}
`;

const UPDATE_FS = `#version 300 es
precision highp float;
out vec4 fragColor;
void main() { fragColor = vec4(0.0); }
`;

const RENDER_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aBasePos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec4 aSeed;
layout(location = 3) in vec3 aOffset;
layout(location = 4) in vec3 aVel;

uniform mat4 uModelView;
uniform mat4 uProjection;
uniform float uPixelRatio;
uniform float uTime;
uniform float uOpacity;
uniform float uPointScale;

out float vAlpha;
out float vHeat;
out vec2 vStretchDir;
out float vStretch;
out float vLayer;

void main() {
  float layer = aSeed.z;
  float phase = aSeed.y;
  float bright = aSeed.w;

  vec3 base = aBasePos;
  if (layer > 2.5) {
    float ang = uTime * 0.055 * (0.7 + 0.6 * fract(phase * 7.13));
    float c = cos(ang), s = sin(ang);
    vec3 flatP = vec3(base.x * c - base.z * s, base.y, base.x * s + base.z * c);
    float tilt = 0.42;
    float ct = cos(tilt), st = sin(tilt);
    base = vec3(flatP.x, flatP.y * ct - flatP.z * st, flatP.y * st + flatP.z * ct);
  }

  vec3 localPos = base + aOffset;
  vec4 viewPos = uModelView * vec4(localPos, 1.0);
  gl_Position = uProjection * viewPos;

  vec3 viewNorm = normalize(mat3(uModelView) * aNormal);
  vec3 viewDir = normalize(-viewPos.xyz);
  float facing = dot(viewNorm, viewDir);

  float frontVis = smoothstep(-0.35, 0.55, facing);
  float visibility = mix(0.20, 1.0, frontVis);

  vec3 lightDir = normalize(vec3(0.45, 0.65, 0.62));
  float diffuse = clamp(dot(viewNorm, lightDir) * 0.52 + 0.60, 0.28, 1.0);
  float fresnel = pow(1.0 - abs(facing), 2.5) * 0.44;

  vec3 viewVel = mat3(uModelView) * aVel;
  float speed = length(aVel);
  float disp = length(aOffset);
  float twinkle = 0.84 + 0.16 * sin(uTime * (1.2 + phase * 2.4) + phase * 31.4);

  float baseAlpha = 0.54;
  if (layer > 0.5 && layer < 1.5) {
    baseAlpha = (0.38 + fresnel * 1.45) * mix(0.42, 1.0, frontVis);
  } else if (layer >= 1.5 && layer < 2.5) {
    float rRatio = length(aBasePos) / 1.72;
    baseAlpha = 0.30 * rRatio * visibility;
  } else if (layer >= 2.5) {
    baseAlpha = 0.32 * twinkle;
  } else {
    baseAlpha = (0.44 * diffuse + fresnel) * visibility * twinkle;
  }

  float energy = clamp(speed * 0.62 + disp * 0.52, 0.0, 1.3);
  vAlpha = clamp((baseAlpha * bright + energy * 0.52) * uOpacity, 0.0, 1.0);
  vHeat = clamp(energy * 0.8 + (bright > 1.35 ? 0.25 : 0.0), 0.0, 1.0);
  vLayer = layer;

  vec2 v2 = viewVel.xy;
  float v2Len = length(v2);
  vStretchDir = v2Len > 0.02 ? (v2 / v2Len) : vec2(1.0, 0.0);
  vStretch = clamp(v2Len * 0.9, 0.0, 2.5);

  float dist = max(1.8, -viewPos.z);
  float perspective = clamp(7.8 / dist, 0.58, 2.2);
  float size = aSeed.x * perspective * uPixelRatio * uPointScale * (1.0 + vStretch * 0.58);
  gl_PointSize = clamp(size, 1.0 * uPixelRatio, 15.0 * uPixelRatio);
}
`;

const RENDER_FS = `#version 300 es
precision highp float;

in float vAlpha;
in float vHeat;
in vec2 vStretchDir;
in float vStretch;
in float vLayer;

out vec4 fragColor;

void main() {
  vec2 uv = gl_PointCoord - 0.5;

  if (vStretch > 0.08) {
    vec2 dir = vec2(vStretchDir.x, -vStretchDir.y);
    vec2 perp = vec2(-dir.y, dir.x);
    float along = dot(uv, dir) / (1.0 + vStretch * 1.15);
    float across = dot(uv, perp) * (1.0 + vStretch * 0.45);
    uv = vec2(along, across);
  }

  float r2 = dot(uv, uv);
  if (r2 > 0.25) discard;

  float core = exp(-r2 * 18.0);
  float halo = exp(-r2 * 6.5) * 0.42;
  float a = (core + halo) * vAlpha;

  vec3 pureWhite = vec3(1.0, 1.0, 1.0);
  vec3 coldStar = vec3(0.84, 0.92, 1.0);
  vec3 col = mix(pureWhite, coldStar, vHeat * 0.36 + (vLayer > 2.5 ? 0.22 : 0.0));

  fragColor = vec4(col, min(a, 1.0));
}
`;

const BG_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aInfo;

uniform mat4 uProjection;
uniform float uTime;
uniform vec2 uParallax;
uniform float uYaw;
uniform float uPixelRatio;
uniform float uContentMix;
uniform float uPointScale;

out float vAlpha;
out float vTint;

void main() {
  float fade = clamp(1.0 - uContentMix, 0.0, 1.0);
  float drift = (aInfo.y - 0.5) * 0.002;
  float ang = uYaw * 0.24 + uTime * drift;
  float c = cos(ang), s = sin(ang);
  vec3 p = vec3(aPos.x * c - aPos.z * s, aPos.y, aPos.x * s + aPos.z * c);
  p.xy += uParallax * 0.55;

  gl_Position = uProjection * vec4(p, 1.0);
  float twinkle = 0.68 + 0.32 * sin(uTime * (0.75 + aInfo.y * 2.1) + aInfo.y * 53.0);
  vAlpha = aInfo.z * twinkle * fade;
  vTint = fract(aInfo.y * 11.7);

  float persp = clamp(24.0 / max(10.0, -p.z), 0.72, 1.55);
  float baseSize = aInfo.x * persp * uPixelRatio * uPointScale;
  gl_PointSize = clamp(baseSize, 1.05 * uPixelRatio, 5.5 * uPixelRatio);
}
`;

const BG_FS = `#version 300 es
precision highp float;

in float vAlpha;
in float vTint;

out vec4 fragColor;

void main() {
  if (vAlpha < 0.002) discard;
  vec2 uv = gl_PointCoord - 0.5;
  float r2 = dot(uv, uv);
  if (r2 > 0.25) discard;
  float g = exp(-r2 * 16.0) + exp(-r2 * 5.0) * 0.35;
  vec3 col = mix(vec3(0.84, 0.91, 1.0), vec3(1.0, 0.98, 0.95), vTint);
  fragColor = vec4(col, min(g * vAlpha, 1.0));
}
`;

// 轻量 3D 矩阵函数
function mat4Perspective(fovRad, aspect, near, far) {
  const f = 1.0 / Math.tan(fovRad * 0.5);
  const nf = 1.0 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ]);
}

function mat4ModelView(tx, ty, tz, scale, yaw, pitch) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);

  const r00 = cy;
  const r01 = 0;
  const r02 = sy;
  const r10 = sp * sy;
  const r11 = cp;
  const r12 = -sp * cy;
  const r20 = -cp * sy;
  const r21 = sp;
  const r22 = cp * cy;

  return new Float32Array([
    r00 * scale, r10 * scale, r20 * scale, 0,
    r01 * scale, r11 * scale, r21 * scale, 0,
    r02 * scale, r12 * scale, r22 * scale, 0,
    tx, ty, tz, 1,
  ]);
}

// CPU 侧极速 32 位整数位运算伪噪声（无 Math.sin，初始化提速 ~10x）
function hash3(x, y, z) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function valueNoise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);
  const lerp = (a, b, t) => a + (b - a) * t;
  const c000 = hash3(ix, iy, iz);
  const c100 = hash3(ix + 1, iy, iz);
  const c010 = hash3(ix, iy + 1, iz);
  const c110 = hash3(ix + 1, iy + 1, iz);
  const c001 = hash3(ix, iy, iz + 1);
  const c101 = hash3(ix + 1, iy, iz + 1);
  const c011 = hash3(ix, iy + 1, iz + 1);
  const c111 = hash3(ix + 1, iy + 1, iz + 1);
  const x00 = lerp(c000, c100, ux);
  const x10 = lerp(c010, c110, ux);
  const x01 = lerp(c001, c101, ux);
  const x11 = lerp(c011, c111, ux);
  return lerp(lerp(x00, x10, uy), lerp(x01, x11, uy), uz);
}

function fbm3(x, y, z) {
  return (
    valueNoise3(x * 1.4, y * 1.4, z * 1.4) * 0.62 +
    valueNoise3(x * 3.1 + 7.3, y * 3.1 - 4.1, z * 3.1 + 2.9) * 0.38
  );
}

// 每个简历星轨板块对应的星球构图预设
// contentMix: 0 = 启航/观星（保留远景微星点缀），1 = 内容页（淡出背景群星，仅保留主大球状星云）
const SECTOR_PRESETS = [
  // 00 启航 · 概览
  { x: 0.0, y: 0.02, z: -7.1, scale: 1.06, pitch: 0.12, opacity: 1.0, interact: 1.15, contentMix: 0.0 },
  // 内容页：仅保留主大球状星云与双带星环（约 56%–62%），背景保持纯净深黑
  // 01 背景与实习（退至右中后方，从卡片侧缘探出星环）
  { x: 2.05, y: -0.22, z: -7.55, scale: 1.08, pitch: 0.24, opacity: 0.56, interact: 0.92, contentMix: 1.0 },
  // 02 核心项目（沉降至左下角深空，微光星环托举 3D 轮转舞台）
  { x: -2.02, y: -0.74, z: -7.65, scale: 1.1, pitch: -0.14, opacity: 0.56, interact: 0.9, contentMix: 1.0 },
  // 03 其他经历（移至右下深空，透过叠卡边角隐现星环微光）
  { x: 1.88, y: -0.45, z: -7.55, scale: 1.1, pitch: 0.32, opacity: 0.58, interact: 0.92, contentMix: 1.0 },
  // 04 兴趣与生活（后退放大居中，星光温柔环抱画廊）
  { x: 0.35, y: -0.18, z: -7.8, scale: 1.22, pitch: -0.08, opacity: 0.58, interact: 0.88, contentMix: 1.0 },
  // 05 评价与联系（归位居中略偏下，首尾呼应）
  { x: 0.2, y: -0.46, z: -7.35, scale: 1.1, pitch: 0.18, opacity: 0.62, interact: 1.0, contentMix: 1.0 },
];

export class StarfieldEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.isMobile = window.innerWidth < 768;
    this.radius = 1.72;
    this.fov = (34 * Math.PI) / 180;

    // 轨道构图状态（平滑插值）
    this.sector = 0;
    this.inspectMode = false;
    this.cur = { ...SECTOR_PRESETS[0], yaw: 0 };
    this.target = { ...SECTOR_PRESETS[0], yaw: 0 };
    this.dragYaw = 0;
    this.dragPitch = 0;
    this.dragging = false;
    this.dragLast = { x: 0, y: 0 };

    // 鼠标物理风场与轨迹队列
    this.pointer = { ndcX: 0, ndcY: 0, active: false, overUI: false };
    this.smoothHit = [0, 0, 0];
    this.lastHit = [0, 0, 0];
    this.hasHit = false;
    this.trails = Array.from({ length: 4 }, () => [0, 0, 0]);
    this.winds = Array.from({ length: 4 }, () => [0, 0, 0]);
    this.trailActive = [0, 0, 0, 0];
    this.trailFlat = new Float32Array(12);
    this.windFlat = new Float32Array(12);
    this.activeFlat = new Float32Array(4);
    this.pulse = 0;
    this.parallax = { x: 0, y: 0, tx: 0, ty: 0 };

    this.rafId = 0;
    this.lastTime = 0;
    this.elapsed = 0;
    this.running = false;
    this.paused = false;
    this.mode = 'none';
    this.tier = 'high';
    this.maxDpr = 1.75;
    this.dynamicScale = 1.0;
    this.bgRatio = 1.0;
    this.basePointScale = 1.22;
    this.baseBgScale = 1.04;
    this.idleTime = 0;
    this.tfAccum = 0;
    this.fpsFrames = 0;
    this.fpsAccum = 0;
    this.slowStrikes = 0;
    this.starCount = 0;

    this._init();
    this._bindEvents();
  }

  _init() {
    const gl = this.canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });

    if (gl && typeof gl.createTransformFeedback === 'function') {
      try {
        this._initWebGL2(gl);
        this.mode = 'webgl2';
        this.canvas.dataset.engine = 'webgl2-tf';
        this.canvas.dataset.tier = this.tier;
        this.canvas.dataset.planetCount = String(this.count);
        this.canvas.dataset.bgCount = String(this.bgCount);
        return;
      } catch (err) {
        console.warn('[Starfield] WebGL2 初始化失败，安全替换画布并降级至 Canvas2D:', err);
        this._replaceCanvasForFallback();
        this.canvas.dataset.webglError = String(err && err.message ? err.message : err);
      }
    }
    this._initCanvas2D();
    this.mode = 'canvas2d';
    this.canvas.dataset.engine = 'canvas2d';
  }

  // 同一 canvas 获取过 webgl2 后不能再获取 2d，降级前替换干净节点
  _replaceCanvasForFallback() {
    const fresh = document.createElement('canvas');
    fresh.id = this.canvas.id;
    fresh.className = this.canvas.className;
    fresh.setAttribute('aria-hidden', 'true');
    if (this.canvas.parentNode) {
      this.canvas.parentNode.replaceChild(fresh, this.canvas);
    }
    this.canvas = fresh;
    this.gl = null;
  }

  _compileShader(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const info = gl.getShaderInfoLog(s);
      gl.deleteShader(s);
      throw new Error('Shader compile error: ' + info);
    }
    return s;
  }

  _createProgram(gl, vsSrc, fsSrc, tfVaryings = null) {
    const vs = this._compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = this._compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    const p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    if (tfVaryings) {
      gl.transformFeedbackVaryings(p, tfVaryings, gl.INTERLEAVED_ATTRIBS);
    }
    gl.linkProgram(p);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const info = gl.getProgramInfoLog(p);
      gl.deleteProgram(p);
      throw new Error('Program link error: ' + info);
    }
    return p;
  }

  _generatePlanetData(count) {
    // 静态缓冲布局: basePos(3), normal(3), seed(4) => 10 floats / 粒子
    const data = new Float32Array(count * 10);
    const R = this.radius;
    const rimCount = Math.floor(count * 0.068);
    const coreCount = Math.floor(count * 0.052);
    const ringCount = Math.floor(count * 0.082);
    const shellCount = count - rimCount - coreCount - ringCount;

    let idx = 0;
    const writeParticle = (px, py, pz, nx, ny, nz, size, phase, layer, bright) => {
      const o = idx * 10;
      data[o] = px;
      data[o + 1] = py;
      data[o + 2] = pz;
      data[o + 3] = nx;
      data[o + 4] = ny;
      data[o + 5] = nz;
      data[o + 6] = size;
      data[o + 7] = phase;
      data[o + 8] = layer;
      data[o + 9] = bright;
      idx++;
    };

    // 1. 球壳主星云（概率拒绝采样形成真实星团疏密肌理）
    let generated = 0;
    let attempts = 0;
    while (generated < shellCount && attempts < shellCount * 6) {
      attempts++;
      const u = Math.random();
      const v = Math.random();
      const theta = u * Math.PI * 2;
      const cosPhi = 2 * v - 1;
      const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
      const nx = sinPhi * Math.cos(theta);
      const ny = cosPhi;
      const nz = sinPhi * Math.sin(theta);

      const n = fbm3(nx * 1.65 + 3.1, ny * 1.65 - 1.7, nz * 1.65 + 5.4);
      const keepProb = 0.24 + Math.pow(n, 1.85) * 0.92;
      if (Math.random() > keepProb) continue;

      const rJitter = 0.955 + Math.random() * 0.048;
      const r = R * rJitter;
      const rnd = Math.random();
      const isHeroStar = rnd > 0.976;
      const size = isHeroStar ? 1.65 + Math.random() * 1.15 : 0.8 + Math.pow(rnd, 2.8) * 1.5;
      const bright = isHeroStar ? 1.65 + Math.random() * 0.45 : 0.72 + n * 0.72;

      writeParticle(nx * r, ny * r, nz * r, nx, ny, nz, size, Math.random(), 0, bright);
      generated++;
    }
    while (generated < shellCount) {
      const u = Math.random();
      const v = Math.random();
      const theta = u * Math.PI * 2;
      const cosPhi = 2 * v - 1;
      const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
      const nx = sinPhi * Math.cos(theta);
      const ny = cosPhi;
      const nz = sinPhi * Math.sin(theta);
      const r = R * (0.96 + Math.random() * 0.04);
      writeParticle(nx * r, ny * r, nz * r, nx, ny, nz, 0.95 + Math.random() * 0.8, Math.random(), 0, 0.88);
      generated++;
    }

    // 2. 外轮廓清晰星环层
    for (let i = 0; i < rimCount; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = u * Math.PI * 2;
      const cosPhi = 2 * v - 1;
      const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
      const nx = sinPhi * Math.cos(theta);
      const ny = cosPhi;
      const nz = sinPhi * Math.sin(theta);
      const r = R * (1.001 + Math.random() * 0.012);
      writeParticle(nx * r, ny * r, nz * r, nx, ny, nz, 0.95 + Math.random() * 0.75, Math.random(), 1, 1.18);
    }

    // 3. 球体内部体积星尘
    for (let i = 0; i < coreCount; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = u * Math.PI * 2;
      const cosPhi = 2 * v - 1;
      const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
      const nx = sinPhi * Math.cos(theta);
      const ny = cosPhi;
      const nz = sinPhi * Math.sin(theta);
      const r = R * (0.42 + Math.pow(Math.random(), 0.7) * 0.5);
      writeParticle(nx * r, ny * r, nz * r, nx, ny, nz, 0.8 + Math.random() * 0.8, Math.random(), 2, 0.8);
    }

    // 4. 飘逸双带行星尘埃环（呼应 Pluto 星轨主题）
    for (let i = 0; i < ringCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const outer = Math.random() > 0.72;
      const rad = outer
        ? R * (1.58 + Math.pow(Math.random(), 1.2) * 0.56)
        : R * (1.2 + Math.pow(Math.random(), 1.35) * 0.36);
      const y = (Math.random() - 0.5) * (outer ? 0.065 : 0.032);
      const px = Math.cos(ang) * rad;
      const pz = Math.sin(ang) * rad;
      const nx = Math.cos(ang);
      const nz = Math.sin(ang);
      const bright = outer ? 0.62 + Math.random() * 0.28 : 0.86 + Math.random() * 0.32;
      writeParticle(px, y, pz, nx, 0.25, nz, 0.8 + Math.random() * 0.85, Math.random(), 3, bright);
    }

    return data;
  }

  // 启航页/观星模式专用远景微星（6 floats / 粒子：pos(3), info(size, phase, alpha)）
  // 切入其余内容页时随 uContentMix 平滑淡出并跳过绘制，仅保留主大球状星云
  _generateBgStars(starCount) {
    const data = new Float32Array(starCount * 6);
    for (let i = 0; i < starCount; i++) {
      const o = i * 6;
      const r = 18 + Math.random() * 34;
      const theta = Math.random() * Math.PI * 2;
      const elev = (Math.random() * 2 - 1) * 0.72;
      const cosE = Math.sqrt(Math.max(0.05, 1 - elev * elev));
      data[o] = r * cosE * Math.cos(theta);
      data[o + 1] = r * elev * 0.82;
      data[o + 2] = r * cosE * Math.sin(theta);
      const rnd = Math.random();
      const hero = rnd > 0.945;
      data[o + 3] = hero ? 2.0 + Math.random() * 1.4 : 0.9 + Math.pow(rnd, 1.8) * 1.15;
      data[o + 4] = Math.random();
      data[o + 5] = hero ? 0.62 + Math.random() * 0.34 : 0.2 + rnd * 0.32;
    }
    return data;
  }

  // 根据硬件并发、内存、设备类型与 WebGL 渲染器自动定级（软渲染器直接降 low）
  _detectTier(gl) {
    const cores = navigator.hardwareConcurrency || 4;
    const mem = navigator.deviceMemory || 8;
    const saveData = Boolean(navigator.connection && navigator.connection.saveData);
    let isSoftware = false;
    try {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        const renderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
        isSoftware = /swiftshader|llvmpipe|software|basic render|mesa offscreen/i.test(renderer);
      }
    } catch {
      isSoftware = false;
    }
    if (saveData || isSoftware) return 'low';
    if (this.isMobile) return cores >= 6 && mem >= 6 ? 'medium' : 'low';
    if (cores <= 4 || mem <= 4) return 'medium';
    return 'high';
  }

  _applyPerfLite() {
    if (!document.documentElement.classList.contains('perf-lite')) {
      document.documentElement.classList.add('perf-lite');
    }
  }

  _initWebGL2(gl) {
    this.gl = gl;
    this.mode = 'webgl2';
    this.tier = this._detectTier(gl);
    const profiles = {
      high: { planet: 72000, star: 3200, maxDpr: 1.75, ps: 1.22, bs: 1.04, lite: false },
      medium: { planet: 44000, star: 2200, maxDpr: 1.25, ps: 1.38, bs: 1.14, lite: false },
      low: { planet: 22000, star: 1200, maxDpr: 1.0, ps: 1.56, bs: 1.24, lite: true },
    };
    const prof = profiles[this.tier];
    if (prof.lite) this._applyPerfLite();
    this.maxDpr = prof.maxDpr;
    this.basePointScale = prof.ps;
    this.baseBgScale = prof.bs;
    this.count = prof.planet;
    const starCount = prof.star;

    this.updateProg = this._createProgram(gl, UPDATE_VS, UPDATE_FS, ['vNewOffset', 'vNewVel']);
    this.renderProg = this._createProgram(gl, RENDER_VS, RENDER_FS);
    this.bgProg = this._createProgram(gl, BG_VS, BG_FS);

    const staticData = this._generatePlanetData(this.count);
    this.staticBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.staticBuf);
    gl.bufferData(gl.ARRAY_BUFFER, staticData, gl.STATIC_DRAW);

    const zeroDyn = new Float32Array(this.count * 6);
    this.dynBufs = [gl.createBuffer(), gl.createBuffer()];
    for (let i = 0; i < 2; i++) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.dynBufs[i]);
      gl.bufferData(gl.ARRAY_BUFFER, zeroDyn, gl.DYNAMIC_COPY);
    }

    this.vaos = [gl.createVertexArray(), gl.createVertexArray()];
    const staticStride = 10 * 4;
    const dynStride = 6 * 4;
    for (let i = 0; i < 2; i++) {
      gl.bindVertexArray(this.vaos[i]);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.staticBuf);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, staticStride, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, staticStride, 12);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 4, gl.FLOAT, false, staticStride, 24);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.dynBufs[i]);
      gl.enableVertexAttribArray(3);
      gl.vertexAttribPointer(3, 3, gl.FLOAT, false, dynStride, 0);
      gl.enableVertexAttribArray(4);
      gl.vertexAttribPointer(4, 3, gl.FLOAT, false, dynStride, 12);
    }
    gl.bindVertexArray(null);

    this.tf = gl.createTransformFeedback();
    this.readIdx = 0;

    const bgData = this._generateBgStars(starCount);
    this.starCount = starCount;
    this.bgCount = starCount;
    this.bgVao = gl.createVertexArray();
    this.bgBuf = gl.createBuffer();
    gl.bindVertexArray(this.bgVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bgBuf);
    gl.bufferData(gl.ARRAY_BUFFER, bgData, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindVertexArray(null);

    this.uUp = {
      dt: gl.getUniformLocation(this.updateProg, 'uDt'),
      time: gl.getUniformLocation(this.updateProg, 'uTime'),
      trail: gl.getUniformLocation(this.updateProg, 'uTrail'),
      wind: gl.getUniformLocation(this.updateProg, 'uWind'),
      trailActive: gl.getUniformLocation(this.updateProg, 'uTrailActive'),
      brushRadius: gl.getUniformLocation(this.updateProg, 'uBrushRadius'),
      interactStrength: gl.getUniformLocation(this.updateProg, 'uInteractStrength'),
      pulse: gl.getUniformLocation(this.updateProg, 'uPulse'),
      pulseAngle: gl.getUniformLocation(this.updateProg, 'uPulseAngle'),
    };
    this.uRen = {
      modelView: gl.getUniformLocation(this.renderProg, 'uModelView'),
      projection: gl.getUniformLocation(this.renderProg, 'uProjection'),
      pixelRatio: gl.getUniformLocation(this.renderProg, 'uPixelRatio'),
      time: gl.getUniformLocation(this.renderProg, 'uTime'),
      opacity: gl.getUniformLocation(this.renderProg, 'uOpacity'),
      pointScale: gl.getUniformLocation(this.renderProg, 'uPointScale'),
    };
    this.uBg = {
      projection: gl.getUniformLocation(this.bgProg, 'uProjection'),
      time: gl.getUniformLocation(this.bgProg, 'uTime'),
      parallax: gl.getUniformLocation(this.bgProg, 'uParallax'),
      yaw: gl.getUniformLocation(this.bgProg, 'uYaw'),
      pixelRatio: gl.getUniformLocation(this.bgProg, 'uPixelRatio'),
      contentMix: gl.getUniformLocation(this.bgProg, 'uContentMix'),
      pointScale: gl.getUniformLocation(this.bgProg, 'uPointScale'),
    };

    gl.clearColor(5 / 255, 5 / 255, 5 / 255, 1);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);

    this.resize();
  }

  _initCanvas2D() {
    this.ctx = this.canvas.getContext('2d');
    this.c2dPoints = [];
    const total = this.isMobile ? 1400 : 3000;
    for (let i = 0; i < total; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = u * Math.PI * 2;
      const cosPhi = 2 * v - 1;
      const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
      this.c2dPoints.push({
        x: sinPhi * Math.cos(theta),
        y: cosPhi,
        z: sinPhi * Math.sin(theta),
        ox: 0,
        oy: 0,
        vx: 0,
        vy: 0,
        s: 0.65 + Math.random() * 1.4,
        b: 0.35 + Math.random() * 0.65,
      });
    }
    this.resize();
  }

  resize() {
    const rawDpr = Math.min(window.devicePixelRatio || 1, this.maxDpr || 1.75);
    const dpr = Math.max(0.75, rawDpr * (this.dynamicScale || 1.0));
    this.dpr = dpr;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.isMobile = this.width < 768;
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    if (this.gl) {
      this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      this.projection = mat4Perspective(this.fov, this.width / Math.max(1, this.height), 0.1, 80.0);
    } else if (this.ctx) {
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  setSector(index, direction = 1) {
    const safeIdx = ((index % SECTOR_PRESETS.length) + SECTOR_PRESETS.length) % SECTOR_PRESETS.length;
    const prev = this.sector;
    this.sector = safeIdx;

    if (!this.inspectMode) {
      const preset = SECTOR_PRESETS[safeIdx];
      const xFactor = this.width < 960 ? 0.35 : 1.0;
      this.target.x = preset.x * xFactor;
      this.target.y = preset.y;
      this.target.z = this.width < 768 ? preset.z - 1.25 : preset.z;
      this.target.scale = preset.scale;
      this.target.pitch = preset.pitch;
      this.target.opacity = preset.opacity;
      this.target.interact = preset.interact;
      this.target.contentMix = preset.contentMix;
    }

    if (prev !== safeIdx) {
      const deltaYaw = direction * (Math.PI / 3);
      this.target.yaw += deltaYaw;
      if (!this.reducedMotion) {
        this.pulse = 1.0;
      }
    }
  }

  setInspectMode(enabled) {
    this.inspectMode = enabled;
    if (enabled) {
      this.target.x = 0.0;
      this.target.y = 0.0;
      this.target.z = this.width < 768 ? -7.6 : -6.5;
      this.target.scale = 1.1;
      this.target.opacity = 1.0;
      this.target.interact = 1.4;
      this.target.contentMix = 0.0;
      if (!this.reducedMotion) this.pulse = 0.7;
    } else {
      this.dragYaw *= 0.25;
      this.dragPitch = 0;
      this.setSector(this.sector, 0);
    }
  }

  _bindEvents() {
    window.addEventListener('resize', () => {
      this.resize();
      if (!this.inspectMode) this.setSector(this.sector, 0);
    });

    window.addEventListener('pointermove', (e) => {
      const nx = (e.clientX / Math.max(1, this.width)) * 2 - 1;
      const ny = -(e.clientY / Math.max(1, this.height)) * 2 + 1;
      this.pointer.ndcX = nx;
      this.pointer.ndcY = ny;
      this.pointer.active = true;
      this.pointer.overUI = Boolean(e.target && e.target.closest && e.target.closest('button, a, .interactive-guard'));
      this.parallax.tx = nx * 0.55;
      this.parallax.ty = ny * 0.35;

      if (this.dragging && this.inspectMode) {
        const dx = e.clientX - this.dragLast.x;
        const dy = e.clientY - this.dragLast.y;
        this.dragLast.x = e.clientX;
        this.dragLast.y = e.clientY;
        this.dragYaw += dx * 0.0065;
        this.dragPitch = Math.max(-1.05, Math.min(1.05, this.dragPitch + dy * 0.0055));
      }
    }, { passive: true });

    window.addEventListener('pointerdown', (e) => {
      if (!this.inspectMode) return;
      if (e.target && e.target.closest && e.target.closest('button, a')) return;
      this.dragging = true;
      this.dragLast.x = e.clientX;
      this.dragLast.y = e.clientY;
    });

    window.addEventListener('pointerup', () => {
      this.dragging = false;
    });

    document.addEventListener('pointerleave', () => {
      this.pointer.active = false;
      this.dragging = false;
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.stop();
      } else if (!this.paused) {
        this.start();
      }
    });
  }

  // 全屏放大 3D 模型或灯箱完全遮挡画布时暂停 WebGL 循环，释放 100% GPU
  setPaused(paused) {
    this.paused = Boolean(paused);
    if (this.paused) {
      this.stop();
    } else if (!document.hidden) {
      this.fpsFrames = 0;
      this.fpsAccum = 0;
      this.start();
    }
  }

  _computeSphereHit(yaw, pitch) {
    if (!this.pointer.active) return null;

    const aspect = this.width / Math.max(1, this.height);
    const tanHalf = Math.tan(this.fov * 0.5);
    let rdx = this.pointer.ndcX * aspect * tanHalf;
    let rdy = this.pointer.ndcY * tanHalf;
    let rdz = -1.0;
    const invLen = 1.0 / Math.hypot(rdx, rdy, rdz);
    rdx *= invLen;
    rdy *= invLen;
    rdz *= invLen;

    const cx = this.cur.x;
    const cy = this.cur.y;
    const cz = this.cur.z;
    const sr = this.radius * this.cur.scale;

    const b = -(cx * rdx + cy * rdy + cz * rdz);
    const c = cx * cx + cy * cy + cz * cz - sr * sr;
    const disc = b * b - c;

    let wx, wy, wz, edgeWeight = 1.0;
    if (disc >= 0) {
      const t = -b - Math.sqrt(disc);
      if (t <= 0) return null;
      wx = rdx * t;
      wy = rdy * t;
      wz = rdz * t;
    } else {
      const tClosest = -b;
      if (tClosest <= 0) return null;
      const px = rdx * tClosest - cx;
      const py = rdy * tClosest - cy;
      const pz = rdz * tClosest - cz;
      const dist = Math.hypot(px, py, pz);
      const margin = sr * 0.42;
      if (dist > sr + margin) return null;
      edgeWeight = Math.max(0, 1 - (dist - sr) / margin);
      const k = sr / dist;
      wx = cx + px * k;
      wy = cy + py * k;
      wz = cz + pz * k;
    }

    const lx = (wx - cx) / this.cur.scale;
    const ly = (wy - cy) / this.cur.scale;
    const lz = (wz - cz) / this.cur.scale;

    const cyaw = Math.cos(yaw), syaw = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const y1 = ly * cp + lz * sp;
    const z1 = -ly * sp + lz * cp;
    const x2 = lx * cyaw - z1 * syaw;
    const z2 = lx * syaw + z1 * cyaw;

    return { pos: [x2, y1, z2], weight: edgeWeight };
  }

  start() {
    if (this.running || this.paused) return;
    this.running = true;
    this.lastTime = performance.now();
    const loop = (now) => {
      if (!this.running) return;
      const rawDt = Math.max(0.001, (now - this.lastTime) * 0.001);
      const dt = Math.min(0.05, rawDt);
      this.lastTime = now;
      if (!this.reducedMotion) {
        this.elapsed += dt;
        // 运行时自适应帧率监控：连续两个 36 帧窗口低于阈值时平滑降分辨率与背景粒子比例
        if (rawDt < 0.25) {
          this.fpsFrames++;
          this.fpsAccum += rawDt;
          if (this.fpsFrames >= 36) {
            const fps = this.fpsFrames / this.fpsAccum;
            this.fpsFrames = 0;
            this.fpsAccum = 0;
            if (fps < 32) {
              this.slowStrikes++;
              if (this.slowStrikes >= 2) {
                this._stepDownQuality(fps);
                this.slowStrikes = 0;
              }
            } else {
              this.slowStrikes = 0;
            }
          }
        }
      }
      this._step(dt);
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  _stepDownQuality(fps) {
    if (this.dynamicScale > 0.72) {
      this.dynamicScale = Math.max(0.68, +(this.dynamicScale - 0.16).toFixed(2));
      this.bgRatio = Math.max(0.5, +(this.bgRatio - 0.2).toFixed(2));
      this.resize();
      this.canvas.dataset.dynScale = String(this.dynamicScale);
    } else if (fps < 26) {
      this._applyPerfLite();
      this.bgRatio = 0.4;
    }
  }

  stop() {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
  }

  _step(dt) {
    const ease = this.reducedMotion ? 1.0 : 1 - Math.exp(-4.6 * dt);
    this.cur.x += (this.target.x - this.cur.x) * ease;
    this.cur.y += (this.target.y - this.cur.y) * ease;
    this.cur.z += (this.target.z - this.cur.z) * ease;
    this.cur.scale += (this.target.scale - this.cur.scale) * ease;
    this.cur.pitch += (this.target.pitch + this.dragPitch - this.cur.pitch) * ease;
    this.cur.opacity += (this.target.opacity - this.cur.opacity) * ease;
    this.cur.interact += (this.target.interact - this.cur.interact) * ease;
    this.cur.contentMix += (this.target.contentMix - this.cur.contentMix) * ease;

    const autoYaw = this.reducedMotion ? 0 : this.elapsed * 0.068;
    const goalYaw = this.target.yaw + this.dragYaw + autoYaw;
    this.cur.yaw += (goalYaw - this.cur.yaw) * ease;

    this.parallax.x += (this.parallax.tx - this.parallax.x) * ease;
    this.parallax.y += (this.parallax.ty - this.parallax.y) * ease;

    if (this.pulse > 0) {
      this.pulse = Math.max(0, this.pulse - dt * 1.15);
    }

    if (this.mode === 'webgl2') {
      this._renderWebGL2(dt);
    } else if (this.mode === 'canvas2d' && this.ctx) {
      this._renderCanvas2D(dt);
    }
  }

  _renderWebGL2(dt) {
    const gl = this.gl;
    if (!gl || !this.projection) return;
    const yaw = this.cur.yaw;
    const pitch = this.cur.pitch;

    const hit = !this.reducedMotion ? this._computeSphereHit(yaw, pitch) : null;
    const uiAtten = this.pointer.overUI && !this.inspectMode ? 0.42 : 1.0;

    if (hit) {
      if (!this.hasHit) {
        this.smoothHit = [...hit.pos];
        this.lastHit = [...hit.pos];
        this.hasHit = true;
      } else {
        this.lastHit = [...this.smoothHit];
        const k = 1 - Math.exp(-22 * dt);
        this.smoothHit[0] += (hit.pos[0] - this.smoothHit[0]) * k;
        this.smoothHit[1] += (hit.pos[1] - this.smoothHit[1]) * k;
        this.smoothHit[2] += (hit.pos[2] - this.smoothHit[2]) * k;
      }
      const invDt = 1.0 / Math.max(0.008, dt);
      const wx = Math.max(-6, Math.min(6, (this.smoothHit[0] - this.lastHit[0]) * invDt * 0.38));
      const wy = Math.max(-6, Math.min(6, (this.smoothHit[1] - this.lastHit[1]) * invDt * 0.38));
      const wz = Math.max(-6, Math.min(6, (this.smoothHit[2] - this.lastHit[2]) * invDt * 0.38));

      for (let i = 3; i > 0; i--) {
        this.trails[i][0] = this.trails[i - 1][0];
        this.trails[i][1] = this.trails[i - 1][1];
        this.trails[i][2] = this.trails[i - 1][2];
        this.winds[i][0] = this.winds[i - 1][0] * 0.72;
        this.winds[i][1] = this.winds[i - 1][1] * 0.72;
        this.winds[i][2] = this.winds[i - 1][2] * 0.72;
        this.trailActive[i] = this.trailActive[i - 1] * 0.74;
      }
      this.trails[0] = [...this.smoothHit];
      this.winds[0] = [wx, wy, wz];
      this.trailActive[0] = hit.weight * uiAtten;
    } else {
      this.hasHit = false;
      const decay = Math.exp(-8.0 * dt);
      for (let i = 0; i < 4; i++) {
        this.trailActive[i] *= decay;
        this.winds[i][0] *= decay;
        this.winds[i][1] *= decay;
        this.winds[i][2] *= decay;
      }
    }

    const hasMotion = hit || this.pulse > 0.005 || this.trailActive[0] > 0.002 || this.trailActive[3] > 0.002;
    this.idleTime = hasMotion ? 0 : this.idleTime + dt;
    this.tfAccum += dt;
    const shouldStepTf = !this.reducedMotion && (hasMotion || this.idleTime < 2.2 || this.tfAccum >= 0.032);

    const writeIdx = 1 - this.readIdx;
    if (shouldStepTf) {
      const tfDt = this.tfAccum;
      this.tfAccum = 0;
      for (let i = 0; i < 4; i++) {
        const o = i * 3;
        this.trailFlat[o] = this.trails[i][0];
        this.trailFlat[o + 1] = this.trails[i][1];
        this.trailFlat[o + 2] = this.trails[i][2];
        this.windFlat[o] = this.winds[i][0];
        this.windFlat[o + 1] = this.winds[i][1];
        this.windFlat[o + 2] = this.winds[i][2];
        this.activeFlat[i] = this.trailActive[i];
      }

      gl.useProgram(this.updateProg);
      gl.uniform1f(this.uUp.dt, tfDt);
      gl.uniform1f(this.uUp.time, this.elapsed);
      gl.uniform3fv(this.uUp.trail, this.trailFlat);
      gl.uniform3fv(this.uUp.wind, this.windFlat);
      gl.uniform1fv(this.uUp.trailActive, this.activeFlat);
      gl.uniform1f(this.uUp.brushRadius, this.inspectMode ? 0.64 : 0.56);
      gl.uniform1f(this.uUp.interactStrength, this.cur.interact * 1.9);
      gl.uniform1f(this.uUp.pulse, this.pulse);
      gl.uniform1f(this.uUp.pulseAngle, this.cur.yaw);

      gl.bindVertexArray(this.vaos[this.readIdx]);
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, this.tf);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, this.dynBufs[writeIdx]);
      gl.enable(gl.RASTERIZER_DISCARD);
      gl.beginTransformFeedback(gl.POINTS);
      gl.drawArrays(gl.POINTS, 0, this.count);
      gl.endTransformFeedback();
      gl.disable(gl.RASTERIZER_DISCARD);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
      gl.bindVertexArray(null);

      this.readIdx = writeIdx;
    }

    gl.clear(gl.COLOR_BUFFER_BIT);

    // 仅在启航页/观星模式及切页淡出过渡期间绘制远景微星；其余内容页完全跳过背景群星绘制
    if (this.cur.contentMix < 0.99 && this.starCount > 0) {
      const bgComp = this.baseBgScale * (1.0 + (1.0 - this.bgRatio) * 0.32);
      const sCount = Math.floor(this.starCount * this.bgRatio);
      if (sCount > 0) {
        gl.useProgram(this.bgProg);
        gl.uniformMatrix4fv(this.uBg.projection, false, this.projection);
        gl.uniform1f(this.uBg.time, this.elapsed);
        gl.uniform2f(this.uBg.parallax, this.parallax.x, this.parallax.y);
        gl.uniform1f(this.uBg.yaw, yaw);
        gl.uniform1f(this.uBg.pixelRatio, this.dpr);
        gl.uniform1f(this.uBg.contentMix, this.cur.contentMix);
        gl.uniform1f(this.uBg.pointScale, bgComp);
        gl.bindVertexArray(this.bgVao);
        gl.drawArrays(gl.POINTS, 0, sCount);
      }
    }

    const mv = mat4ModelView(
      this.cur.x + this.parallax.x * 0.14,
      this.cur.y + this.parallax.y * 0.1,
      this.cur.z,
      this.cur.scale,
      yaw,
      pitch
    );

    const pComp = this.basePointScale * (1.0 + (1.0 - this.dynamicScale) * 0.25);
    gl.useProgram(this.renderProg);
    gl.uniformMatrix4fv(this.uRen.modelView, false, mv);
    gl.uniformMatrix4fv(this.uRen.projection, false, this.projection);
    gl.uniform1f(this.uRen.pixelRatio, this.dpr);
    gl.uniform1f(this.uRen.time, this.elapsed);
    gl.uniform1f(this.uRen.opacity, this.cur.opacity);
    gl.uniform1f(this.uRen.pointScale, pComp);

    gl.bindVertexArray(this.vaos[this.readIdx]);
    gl.drawArrays(gl.POINTS, 0, this.count);
    gl.bindVertexArray(null);
  }

  _renderCanvas2D(dt) {
    const ctx = this.ctx;
    ctx.fillStyle = '#050505';
    ctx.fillRect(0, 0, this.width, this.height);

    const cx = this.width * 0.5 + this.cur.x * 110;
    const cy = this.height * 0.5 - this.cur.y * 110;
    const rad = Math.min(this.width, this.height) * 0.34 * this.cur.scale;
    const cyaw = Math.cos(this.cur.yaw), syaw = Math.sin(this.cur.yaw);
    const mx = (this.pointer.ndcX * 0.5 + 0.5) * this.width;
    const my = (0.5 - this.pointer.ndcY * 0.5) * this.height;

    for (const p of this.c2dPoints) {
      const rx = p.x * cyaw - p.z * syaw;
      const rz = p.x * syaw + p.z * cyaw;
      const sx = cx + rx * rad + p.ox;
      const sy = cy + p.y * rad + p.oy;

      if (this.pointer.active && !this.reducedMotion) {
        const dx = sx - mx, dy = sy - my;
        const d2 = dx * dx + dy * dy;
        if (d2 < 14000 && d2 > 1) {
          const d = Math.sqrt(d2);
          const f = (1 - d / 118) * 190 * dt;
          p.vx += (dx / d) * f;
          p.vy += (dy / d) * f;
        }
      }
      p.vx += -p.ox * 5.2 * dt;
      p.vy += -p.oy * 5.2 * dt;
      p.vx *= 0.88;
      p.vy *= 0.88;
      p.ox += p.vx;
      p.oy += p.vy;

      const alpha = (rz > 0 ? 0.38 + rz * 0.62 : 0.14) * p.b * this.cur.opacity;
      ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, p.s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
