import { StarfieldEngine } from './starfield.js?v=20261217a';
import { initModels } from './models.js?v=20261217a';

const SECTORS = [
  { id: 'origin', label: '启航' },
  { id: 'background', label: '背景' },
  { id: 'projects', label: '项目' },
  { id: 'more', label: '其他' },
  { id: 'life', label: '爱好' },
  { id: 'about', label: '评价' },
];

// 兴趣爱好 4 主题：专属极简天文几何水印 + 克制文案 + 16 张照片
const LIFE_THEMES = [
  {
    title: '海洋与潜水',
    desc: '迷恋水下那片自成体系的深蓝。在只有呼吸与水流声的静默里，能近距离看见光影、水流与珊瑚礁交织出的秩序。',
    watermark: `<svg class="story-watermark" viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-width="0.9" aria-hidden="true">
      <circle cx="60" cy="60" r="46" stroke-dasharray="3 5"></circle>
      <circle cx="60" cy="60" r="32"></circle>
      <path d="M22 64c12-10 24 10 36 0s24 10 38-2"></path>
      <path d="M28 76c10-8 22 8 32 0s20 8 32-2" opacity="0.6"></path>
      <circle cx="48" cy="40" r="3"></circle>
      <circle cx="64" cy="34" r="1.8"></circle>
    </svg>`,
    photos: [
      { src: 'img/diving.jpg', caption: '失重与静默 · 珊瑚礁', alt: '我在水下潜水，背着气瓶比手势，身旁是珊瑚礁' },
      { src: 'img/coral.jpg', caption: '蓝光之下 · 荧光盘珊瑚', alt: '蓝光下荧光绿色的盘状珊瑚，一条小鱼游过' },
      { src: 'img/tang.jpg', caption: '游弋 · 蓝倒吊', alt: '一条蓝倒吊鱼游过粉色和绿色的珊瑚' },
    ],
  },
  {
    title: '摄影与骑行',
    desc: '偏爱雪地与冬夜里的光。骑车去陌生的地方，遇见好的光就停下，等构图在取景框里慢慢安静下来。也常在博物馆里，看那些被时间留下的纹样与文字。',
    watermark: `<svg class="story-watermark" viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-width="0.9" aria-hidden="true">
      <circle cx="60" cy="60" r="46"></circle>
      <circle cx="60" cy="60" r="18"></circle>
      <path d="M60 14L76 48M106 60L72 76M60 106L44 72M14 60L48 44"></path>
      <path d="M28 28L62 42M92 28L78 62M92 92L58 78M28 92L42 58" opacity="0.55"></path>
    </svg>`,
    photos: [
      { src: 'img/street.jpg', caption: '雪夜 · 暖灯与木屋', alt: '大雪中暖黄色路灯下的街道，远处有亮灯的木屋' },
      { src: 'img/stairs.jpg', caption: '飞雪 · 一盏灯的半径', alt: '雪夜里一盏路灯照亮飞雪，木栏杆沿着台阶向上' },
      { src: 'img/lamp.jpg', caption: '蓝调时刻 · 落雪与枯枝', alt: '蓝色暮光下，路灯照亮落雪和光秃的树枝' },
      { src: 'img/snow-peaks.jpg', caption: '晴空 · 雪山与林线', alt: '湛蓝晴空下连绵的雪山，前景是厚厚的积雪和针叶林' },
      { src: 'img/snow-yard.jpg', caption: '积雪 · 午后的院落', alt: '积雪覆盖的院落小径，两侧是储物小屋和落光叶子的灌木' },
      { src: 'img/chu.jpg', caption: '楚国八百年 · 纹样', alt: '博物馆展墙上的“楚国八百年”字样和楚式纹样' },
    ],
  },
  {
    title: '城市与策略',
    desc: '在《城市天际线 2》里，从一条路开始，看一座城市如何慢慢生长。在《维多利亚 3》里，看一个国家如何被无数细小的选择，推向兴盛或衰落。',
    watermark: `<svg class="story-watermark" viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-width="0.9" aria-hidden="true">
      <polygon points="60,14 98,37 98,83 60,106 22,83 22,37"></polygon>
      <polygon points="60,30 85,45 85,75 60,90 35,75 35,45" stroke-dasharray="2 3"></polygon>
      <path d="M60 14v92M22 37l76 46M98 37L22 83" opacity="0.55"></path>
    </svg>`,
    photos: [
      { src: 'img/skyline-day.jpg', caption: '逆光 · 塔与楼群', alt: '城市天际线 2 中我建的城市：逆光下的观光塔与高楼群' },
      { src: 'img/skyline-night.jpg', caption: '星夜 · 灯火沿岸铺开', alt: '城市天际线 2 中我建的城市：星空下沿湖铺开的灯火与远处的山' },
      { src: 'img/skyline-snow.jpg', caption: '冬夜 · 雪覆下的车站', alt: '城市天际线 2 中我建的城市：雪夜里俯瞰的火车站与街区' },
      { src: 'img/city.jpg', caption: '湖岸 · 天际线', alt: '城市天际线 2 中我建的城市：湖边的高楼群、摩天轮和远山' },
      { src: 'img/notes.jpg', caption: '手记 · 关税、配额与补贴', alt: '我的手写笔记：贸易限制的类型，关税、配额与出口补贴' },
    ],
  },
  {
    title: '留白',
    desc: '刻意给自己留一段空白：一笔一画抄《心经》，或在松下听一阵风铃。手慢下来，心也随之安静。',
    watermark: `<svg class="story-watermark" viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-width="0.9" aria-hidden="true">
      <circle cx="60" cy="60" r="46" stroke-dasharray="1 4"></circle>
      <circle cx="60" cy="60" r="34"></circle>
      <circle cx="60" cy="60" r="22" opacity="0.7"></circle>
      <circle cx="60" cy="60" r="9"></circle>
      <circle cx="60" cy="60" r="2" fill="currentColor"></circle>
    </svg>`,
    photos: [
      { src: 'img/sutra.jpg', caption: '一笔一画 · 心经', alt: '我手抄的金色字体《般若波罗蜜多心经》，右侧印有观音像' },
      { src: 'img/chime.jpg', caption: '松风 · 铜铃', alt: '松树下挂着的铜色风铃' },
    ],
  },
];

const ALL_PHOTOS = [];
LIFE_THEMES.forEach((theme, tIdx) => {
  theme.photos.forEach((photo, pIdx) => {
    photo.globalIndex = ALL_PHOTOS.length;
    photo.themeIndex = tIdx;
    photo.localIndex = pIdx;
    ALL_PHOTOS.push(photo);
  });
});

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

// 统一滚轮增量：Firefox 等以「行 / 页」为单位上报（deltaMode 1 / 2），统一换算成像素
function wheelDelta(e) {
  const raw = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
  if (e.deltaMode === 1) return raw * 16;
  if (e.deltaMode === 2) return raw * window.innerHeight;
  return raw;
}

// 触控板会连续发出很多小增量：短时间内累加，超过阈值才算一次「滑动」
// 同一次惯性滑动（事件间隔 < 160ms）只触发一次，避免一甩跳两屏
function createWheelGesture(threshold = 28) {
  let acc = 0;
  let last = 0;
  let firedAt = -1e9;
  return (e) => {
    const now = performance.now();
    const gap = now - last;
    last = now;
    if (now - firedAt < 1100 && gap < 160) return 0;
    if (gap > 220) acc = 0;
    acc += wheelDelta(e);
    if (Math.abs(acc) < threshold) return 0;
    const dir = acc > 0 ? 1 : -1;
    acc = 0;
    firedAt = now;
    return dir;
  };
}

// 1. 启动 WebGL2 3D 粒子星球引擎
const canvas = document.getElementById('starfield');
const engine = new StarfieldEngine(canvas);
engine.start();

// 2. 全局 6 扇区星轨轮转 + 磁吸液态顶部导航
const sectorEls = [...document.querySelectorAll('.sector')];
const hudNav = document.getElementById('hud-nav');
const navTrack = document.getElementById('nav-track');
const hudPill = document.getElementById('hud-pill');
const navHoverGlow = document.getElementById('nav-hover-glow');
const navProgressFill = document.getElementById('nav-progress-fill');
const navItems = [...document.querySelectorAll('.nav-item')];

let currentSector = 0;
let inspectMode = false;
let wheelLockUntil = 0;
let pillStretchTimer = 0;

function updateHudPill(animateStretch = false) {
  const activeBtn = navItems[currentSector];
  if (!activeBtn || !hudPill || !navTrack) return;

  const targetLeft = activeBtn.offsetLeft;
  const targetWidth = activeBtn.offsetWidth;

  if (animateStretch && !reducedMotion) {
    clearTimeout(pillStretchTimer);
    hudPill.style.width = `${targetWidth}px`;
    hudPill.style.transform = `translateX(${targetLeft}px) scaleX(1.08) scaleY(0.95)`;
    pillStretchTimer = setTimeout(() => {
      hudPill.style.transform = `translateX(${targetLeft}px) scaleX(1) scaleY(1)`;
    }, 150);
  } else {
    hudPill.style.width = `${targetWidth}px`;
    hudPill.style.transform = `translateX(${targetLeft}px) scaleX(1) scaleY(1)`;
  }

  if (navProgressFill) {
    const pct = currentSector === 0 ? 10 : Math.round(((currentSector + 0.5) / SECTORS.length) * 100);
    navProgressFill.style.width = `${Math.min(100, pct)}%`;
  }
}

// 顶部导航：磁吸光斑 + 微磁吸文字 + 滚轮直切板块
if (finePointer && !reducedMotion && navTrack && navHoverGlow) {
  navItems.forEach((item) => {
    const labelSpan = item.querySelector('span');
    item.addEventListener('pointerenter', () => {
      navHoverGlow.style.width = `${item.offsetWidth}px`;
      navHoverGlow.style.transform = `translateX(${item.offsetLeft}px)`;
      navHoverGlow.classList.add('visible');
    });

    item.addEventListener('pointermove', (e) => {
      if (!labelSpan) return;
      const r = item.getBoundingClientRect();
      const relX = (e.clientX - r.left) / r.width - 0.5;
      const relY = (e.clientY - r.top) / r.height - 0.5;
      labelSpan.style.transform = `translate(${(relX * 5).toFixed(2)}px, ${(relY * 3.5).toFixed(2)}px)`;
    });

    item.addEventListener('pointerleave', () => {
      if (labelSpan) labelSpan.style.transform = 'translate(0, 0)';
    });
  });

  navTrack.addEventListener('pointerleave', () => {
    navHoverGlow.classList.remove('visible');
  });
}

// 在顶部导航上滑动滚轮即可直接切换 6 大板块
if (hudNav) {
  let navWheelLock = 0;
  hudNav.addEventListener('wheel', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const delta = wheelDelta(e);
    if (Math.abs(delta) < 10) return;
    const now = performance.now();
    if (now < navWheelLock) return;
    navWheelLock = now + 320;
    const dir = delta > 0 ? 1 : -1;
    goToSector(currentSector + dir, dir);
  }, { passive: false });
}

function goToSector(targetIdx, explicitDir = null, syncHash = true) {
  const total = SECTORS.length;
  const next = ((targetIdx % total) + total) % total;
  const changed = next !== currentSector;

  if (!changed && explicitDir === null) {
    updateHudPill(false);
    return;
  }

  let dir = explicitDir;
  if (dir === null) {
    const diff = next - currentSector;
    if (Math.abs(diff) <= total / 2) {
      dir = diff >= 0 ? 1 : -1;
    } else {
      dir = diff > 0 ? -1 : 1;
    }
  }

  currentSector = next;

  sectorEls.forEach((el, idx) => {
    if (idx === currentSector) {
      el.dataset.state = 'active';
      const inner = el.querySelector('.sector-inner');
      if (inner) inner.scrollTop = 0;
    } else {
      const rel = (idx - currentSector + total) % total;
      el.dataset.state = rel <= total / 2 ? 'next' : 'prev';
    }
  });

  navItems.forEach((btn, idx) => {
    const isAct = idx === currentSector;
    if (isAct) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
    btn.setAttribute('aria-selected', String(isAct));
  });

  updateHudPill(changed);
  engine.setSector(currentSector, dir);
  if (typeof refreshGlowTargets === 'function') refreshGlowTargets();
  syncModels();

  if (currentSector === 2) {
    triggerProjectAnimations(currentProject);
  }

  const meta = SECTORS[currentSector];
  if (syncHash && window.location.hash !== `#${meta.id}`) {
    history.replaceState(null, '', `#${meta.id}`);
  }
}

document.querySelectorAll('[data-goto]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const idx = Number(btn.getAttribute('data-goto'));
    if (inspectMode) setInspectMode(false);
    goToSector(idx);
  });
});

document.querySelectorAll('.nav-step').forEach((btn) => {
  btn.addEventListener('click', () => {
    const dir = Number(btn.getAttribute('data-dir')) || 1;
    goToSector(currentSector + dir, dir);
  });
});

window.addEventListener('resize', () => updateHudPill(false));

// 全局智能防抖滚轮切换：光标不在「项目卡片区 / 兴趣双区」时，滚轮一律切换大板块
const globalWheelGesture = createWheelGesture();
window.addEventListener('wheel', (e) => {
  if (inspectMode) return;
  if (!lightbox.hidden) return;
  if (document.body.classList.contains('model-zoom-open')) return;

  // 兴趣爱好左右独立滑动区、代表项目卡片区各自处理，不误切大板块
  if (e.target && e.target.closest && e.target.closest('#story-deck-wrap, #gallery-wrap, #proj-deck, .proj-tabs, #xp-deck')) {
    return;
  }

  const delta = wheelDelta(e);
  if (delta === 0) return;
  const dir = delta > 0 ? 1 : -1;

  // 板块内容超出一屏时，先滚完内容再切板块
  const activeInner = sectorEls[currentSector]?.querySelector('.sector-inner');
  if (activeInner && activeInner.scrollHeight > activeInner.clientHeight + 24) {
    const atTop = activeInner.scrollTop <= 2;
    const atBottom = activeInner.scrollTop + activeInner.clientHeight >= activeInner.scrollHeight - 2;
    if ((dir > 0 && !atBottom) || (dir < 0 && !atTop)) {
      return;
    }
  }

  const step = globalWheelGesture(e);
  if (!step) return;
  const now = performance.now();
  if (now < wheelLockUntil) return;
  wheelLockUntil = now + 640;
  goToSector(currentSector + step, step);
}, { passive: true });

// 移动端全局滑动手势（自动避让兴趣双区，分别触发对应交互）
let touchStartX = 0;
let touchStartY = 0;
let touchZone = 'global';
document.addEventListener('touchstart', (e) => {
  if (e.touches.length !== 1) return;
  touchStartX = e.touches[0].clientX;
  touchStartY = e.touches[0].clientY;
  const target = e.target;
  if (target && target.closest && target.closest('#story-deck-wrap')) {
    touchZone = 'story';
  } else if (target && target.closest && target.closest('#gallery-wrap')) {
    touchZone = 'gallery';
  } else if (target && target.closest && target.closest('#proj-deck')) {
    touchZone = 'project';
  } else if (target && target.closest && target.closest('#xp-deck')) {
    touchZone = 'xp';
  } else {
    touchZone = 'global';
  }
}, { passive: true });

document.addEventListener('touchend', (e) => {
  if (inspectMode || !lightbox.hidden || e.changedTouches.length !== 1) return;
  if (document.body.classList.contains('model-zoom-open')) return;
  const dx = e.changedTouches[0].clientX - touchStartX;
  const dy = e.changedTouches[0].clientY - touchStartY;

  if (touchZone === 'story' && Math.abs(dy) >= 42 && Math.abs(dy) > Math.abs(dx)) {
    stepTheme(dy < 0 ? 1 : -1);
    return;
  }
  if (touchZone === 'xp' && Math.abs(dy) >= 42 && Math.abs(dy) > Math.abs(dx)) {
    setXp(currentXp + (dy < 0 ? 1 : -1), dy < 0 ? 1 : -1);
    return;
  }
  if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
  const dir = dx < 0 ? 1 : -1;

  if (touchZone === 'gallery') {
    stepPhoto(dir);
  } else if (touchZone === 'project') {
    setProject(currentProject + dir, dir);
  } else if (touchZone === 'xp') {
    setXp(currentXp + dir, dir);
  } else {
    goToSector(currentSector + dir, dir);
  }
}, { passive: true });

// 3. 卡片光标邻近发光（Glowing Effect）：光标附近的所有卡片边框都会被星光弧点亮，
//    同时驱动卡片表面的柔光聚光灯；只计算当前板块内的卡片
const GLOW_SELECTOR = '.cosmos-card, .fact-chip, .proj-tab, .kpi-card, .about-footer-bar, .intern-item, .evidence-box, .xp-card';
let glowEls = [];
let glowX = -9999;
let glowY = -9999;
let glowRaf = 0;
const GLOW_RANGE = 140;

function refreshGlowTargets() {
  glowEls.forEach((node) => node.style.setProperty('--glow', '0'));
  const sector = sectorEls[currentSector];
  glowEls = sector ? [...sector.querySelectorAll(GLOW_SELECTOR)] : [];
}

// 批量先读后写，避免 getBoundingClientRect 与 style 写入交错引发强制回流
function paintGlow() {
  glowRaf = 0;
  const rects = glowEls.map((node) => node.getBoundingClientRect());
  for (let i = 0; i < glowEls.length; i += 1) {
    const r = rects[i];
    if (r.width === 0) continue;
    const node = glowEls[i];
    const x = glowX - r.left;
    const y = glowY - r.top;
    const dx = Math.max(0, -x, x - r.width);
    const dy = Math.max(0, -y, y - r.height);
    const near = Math.hypot(dx, dy) < GLOW_RANGE;
    node.style.setProperty('--mx', `${x.toFixed(1)}px`);
    node.style.setProperty('--my', `${y.toFixed(1)}px`);
    node.style.setProperty('--glow', near ? '1' : '0');
  }
}

if (finePointer && !reducedMotion) {
  document.addEventListener('pointermove', (e) => {
    glowX = e.clientX;
    glowY = e.clientY;
    if (!glowRaf) glowRaf = requestAnimationFrame(paintGlow);
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => {
    glowEls.forEach((node) => node.style.setProperty('--glow', '0'));
  });
}

// 4. 纯净观星模式切换
const inspectToggle = document.getElementById('inspect-toggle');
const inspectExit = document.getElementById('inspect-exit');

function setInspectMode(enabled) {
  inspectMode = enabled;
  document.body.classList.toggle('inspect-mode', enabled);
  if (inspectToggle) inspectToggle.classList.toggle('active', enabled);
  engine.setInspectMode(enabled);
}

if (inspectToggle) inspectToggle.addEventListener('click', () => setInspectMode(!inspectMode));
if (inspectExit) inspectExit.addEventListener('click', () => setInspectMode(false));

// 5. 代表项目 3D 卡片轮转舞台（支持悬停直切标签、滚轮顺滑切换、鼠标左右拖拽、侧翼点击）
const projTabs = [...document.querySelectorAll('[data-proj-tab]')];
const projCards = [...document.querySelectorAll('.proj-card')];
const projCounter = document.getElementById('proj-counter');
const projPrev = document.getElementById('proj-prev');
const projNext = document.getElementById('proj-next');
let currentProject = 0;
let isModelZoomed = false;
function syncEnginePause() {
  const lb = document.getElementById('lightbox');
  const lbOpen = Boolean(lb && !lb.hidden);
  engine.setPaused(isModelZoomed || lbOpen);
}
const modelCtl = initModels({
  onZoomChange(open) {
    isModelZoomed = open;
    syncEnginePause();
  },
});

// 当前前台的 3D 模型：项目页取当前项目，其他经历页取当前卡片
function syncModels() {
  if (!modelCtl) return;
  if (currentSector === 3) modelCtl.update(xpCards[currentXp], true);
  else modelCtl.update(projCards[currentProject], currentSector === 2);
}

// 其他经历：三层真实纵深阶梯卡叠（滚轮 / 拖拽 / 点击后层露边 / 头部箭头 / 右侧轨，丝滑物理抽换）
const xpDeck = document.getElementById('xp-deck');
const xpCards = xpDeck ? [...xpDeck.querySelectorAll('.xp-card')] : [];
const xpDots = xpDeck ? [...xpDeck.querySelectorAll('.xp-rail-dot')] : [];
const xpCounter = document.getElementById('xp-counter');
const xpPrev = document.getElementById('xp-prev');
const xpNext = document.getElementById('xp-next');
let currentXp = 0;
let xpAnimTimer = 0;

function clearXpMotionClasses() {
  clearTimeout(xpAnimTimer);
  xpCards.forEach((c) => c.classList.remove('is-sending-back', 'is-rising-front'));
}

function setXp(idx, explicitDir = 0) {
  const n = xpCards.length;
  if (!n) return;
  const next = ((idx % n) + n) % n;
  const prev = currentXp;
  const changed = next !== prev;
  // 计算语义切换方向：+1 为向下一张（原主卡优雅沉底），-1 为抽回深层卡（目标卡跃升至前）
  const stepForward = (next - prev + n) % n;
  const dir = explicitDir !== 0 ? explicitDir : (stepForward === 1 ? 1 : -1);

  clearXpMotionClasses();
  currentXp = next;

  xpCards.forEach((card, i) => {
    const rel = (i - currentXp + n) % n;
    card.dataset.rel = String(rel);
    const body = card.querySelector('.xp-body');
    const peek = card.querySelector('.xp-peek');
    if (body) body.setAttribute('aria-hidden', String(rel !== 0));
    if (peek) peek.setAttribute('tabindex', rel === 0 ? '-1' : '0');
    if (rel !== 0) {
      card.style.setProperty('--glow', '0');
    }
  });

  xpDots.forEach((dot, i) => {
    const active = i === currentXp;
    dot.classList.toggle('active', active);
    dot.setAttribute('aria-pressed', String(active));
  });

  if (xpCounter) {
    xpCounter.textContent = `${String(currentXp + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`;
  }

  // 物理发牌换层轨迹
  if (changed && !reducedMotion && currentSector === 3) {
    if (dir > 0) {
      // 前进：旧前景卡先向下方微沉隐退再归入顶后叠，新前景卡由中层顺滑展开
      const leaving = xpCards[prev];
      if (leaving) {
        void leaving.offsetWidth;
        leaving.classList.add('is-sending-back');
      }
    } else {
      // 后退 / 抽顶层卡：选中的卡从后方轻盈上扬跃升至前景，其余卡依次退后一层
      const rising = xpCards[next];
      if (rising) {
        void rising.offsetWidth;
        rising.classList.add('is-rising-front');
      }
    }
    xpAnimTimer = setTimeout(clearXpMotionClasses, 640);
  }

  if (changed && !reducedMotion) engine.target.yaw += dir * 0.14;
  syncModels();
}

if (xpDeck) {
  const xpGesture = createWheelGesture(24);
  let xpLock = 0;
  xpDeck.addEventListener('wheel', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (document.body.classList.contains('model-zoom-open')) return;
    const step = xpGesture(e);
    if (!step) return;
    const now = performance.now();
    if (now < xpLock) return;
    xpLock = now + 460;
    setXp(currentXp + step, step);
  }, { passive: false });

  xpCards.forEach((card, i) => {
    card.addEventListener('click', () => {
      if (card.dataset.rel === '0') return;
      const stepDir = card.dataset.rel === '1' ? 1 : -1;
      setXp(i, stepDir);
    });
  });

  xpDots.forEach((dot, i) => {
    dot.addEventListener('click', () => {
      if (i === currentXp) return;
      const stepDir = (i - currentXp + xpCards.length) % xpCards.length === 1 ? 1 : -1;
      setXp(i, stepDir);
    });
  });

  if (xpPrev) xpPrev.addEventListener('click', () => setXp(currentXp - 1, -1));
  if (xpNext) xpNext.addEventListener('click', () => setXp(currentXp + 1, 1));

  let xpDragY = 0;
  let xpDragging = false;
  xpDeck.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('.model-view')) return;
    xpDragging = true;
    xpDragY = e.clientY;
  });
  window.addEventListener('pointerup', (e) => {
    if (!xpDragging) return;
    xpDragging = false;
    const dy = e.clientY - xpDragY;
    if (Math.abs(dy) > 40) {
      const dir = dy < 0 ? 1 : -1;
      setXp(currentXp + dir, dir);
    }
  });
  setXp(0);
}

function animateCounters(card) {
  if (reducedMotion || !card) return;
  card.querySelectorAll('[data-count]').forEach((el) => {
    const fin = el.getAttribute('data-count');
    const m = fin.match(/^([^\d]*)(\d+(?:\.\d+)?)(.*)$/);
    if (!m) return;
    const targetVal = parseFloat(m[2]);
    const decimals = (m[2].split('.')[1] || '').length;
    const start = performance.now();
    const duration = 720;
    const tick = (now) => {
      const k = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - k, 3);
      el.textContent = k < 1 ? `${m[1]}${(targetVal * eased).toFixed(decimals)}${m[3]}` : fin;
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

function triggerProjectAnimations(idx) {
  animateCounters(projCards[idx]);
}

function setProject(idx, nudgeDir = 0) {
  const n = projCards.length;
  currentProject = ((idx % n) + n) % n;

  projTabs.forEach((tab, i) => {
    const active = i === currentProject;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  });

  projCards.forEach((card, i) => {
    if (i === currentProject) {
      card.dataset.pos = 'active';
    } else if (i === (currentProject - 1 + n) % n) {
      card.dataset.pos = 'prev';
    } else if (i === (currentProject + 1) % n) {
      card.dataset.pos = 'next';
    } else {
      card.dataset.pos = 'hidden';
    }
  });

  if (projCounter) {
    projCounter.textContent = `${String(currentProject + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`;
  }

  if (nudgeDir !== 0 && !reducedMotion) {
    engine.target.yaw += nudgeDir * 0.2;
  }

  triggerProjectAnimations(currentProject);
  syncModels();
}

// 项目标签点击切换
projTabs.forEach((tab, i) => {
  tab.addEventListener('click', () => setProject(i, i >= currentProject ? 1 : -1));
});

// 光标停在项目卡片区（卡片 + 标签行）时，滚轮才在各项目之间切换；到头 / 到尾轻微回弹
const projWheelGesture = createWheelGesture();
let projWheelLock = 0;
function bounceProject(dir) {
  const card = projCards[currentProject];
  if (!card || reducedMotion) return;
  card.classList.remove('bounce-next', 'bounce-prev');
  void card.offsetWidth;
  card.classList.add(dir > 0 ? 'bounce-next' : 'bounce-prev');
}

document.querySelectorAll('#proj-deck, .proj-tabs').forEach((zone) => {
  zone.addEventListener('wheel', (e) => {
    if (inspectMode || currentSector !== 2) return;
    e.stopPropagation();
    const delta = wheelDelta(e);
    if (delta === 0) return;
    const dir = delta > 0 ? 1 : -1;

    // 小屏幕上卡片没完全露出时，先让页面滚动把卡片露全
    const inner = sectorEls[2].querySelector('.sector-inner');
    const card = projCards[currentProject];
    if (inner && card) {
      const ir = inner.getBoundingClientRect();
      const cr = card.getBoundingClientRect();
      if ((dir > 0 && cr.bottom > ir.bottom + 4) || (dir < 0 && cr.top < ir.top - 4 && inner.scrollTop > 2)) {
        return;
      }
    }

    e.preventDefault();
    const step = projWheelGesture(e);
    if (!step) return;
    const now = performance.now();
    if (now < projWheelLock) return;
    projWheelLock = now + 520;
    const target = currentProject + step;
    if (target < 0 || target >= projCards.length) {
      bounceProject(step);
      return;
    }
    setProject(target, step);
  }, { passive: false });
});

if (projPrev) projPrev.addEventListener('click', () => setProject(currentProject - 1, -1));
if (projNext) projNext.addEventListener('click', () => setProject(currentProject + 1, 1));

const projDeck = document.getElementById('proj-deck');
if (projDeck) {
  let projDragStartX = 0;
  let projDragging = false;
  let projDragged = false;

  projDeck.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    projDragging = true;
    projDragged = false;
    projDragStartX = e.clientX;
  });
  window.addEventListener('pointerup', (e) => {
    if (!projDragging) return;
    projDragging = false;
    const dx = e.clientX - projDragStartX;
    if (Math.abs(dx) > 55) {
      projDragged = true;
      setProject(currentProject + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
    }
  });

  projDeck.addEventListener('click', (e) => {
    if (projDragged) {
      projDragged = false;
      return;
    }
    const activeCard = projCards[currentProject];
    if (!activeCard) return;
    const hitCard = e.target.closest('.proj-card');
    if (hitCard && hitCard.dataset.pos === 'prev') {
      setProject(currentProject - 1, -1);
      return;
    }
    if (hitCard && hitCard.dataset.pos === 'next') {
      setProject(currentProject + 1, 1);
      return;
    }
    if (hitCard === activeCard) return;
    const rect = activeCard.getBoundingClientRect();
    if (e.clientX < rect.left) setProject(currentProject - 1, -1);
    else if (e.clientX > rect.right) setProject(currentProject + 1, 1);
  });
}

// 6. 兴趣爱好：左侧 3D 纵向叠层兴趣卡组 + 右侧 3D 星环照片流（全滑动无点击交互）
const storyDeckWrap = document.getElementById('story-deck-wrap');
const storyDeckStage = document.getElementById('story-deck-stage');
const storyRailDots = document.getElementById('story-rail-dots');
const galleryWrap = document.getElementById('gallery-wrap');
const coverflowStage = document.getElementById('coverflow-stage');
const galleryDots = document.getElementById('gallery-dots');
const galleryCounter = document.getElementById('gallery-counter');

let currentTheme = 0;
let currentPhoto = 0;
let storyCards = [];
let storyWheelLock = 0;
let galleryWheelLock = 0;

function initStoryDeck() {
  if (!storyDeckStage || !storyRailDots) return;
  storyDeckStage.innerHTML = '';
  storyRailDots.innerHTML = '';

  const total = LIFE_THEMES.length;
  LIFE_THEMES.forEach((theme, idx) => {
    const card = document.createElement('article');
    card.className = 'story-card';
    card.dataset.theme = String(idx);
    card.innerHTML = `
      <span class="story-peek-top mono"><span>↑ ${theme.title}</span><span>${String(idx + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}</span></span>
      ${theme.watermark}
      <div class="story-body">
        <div>
          <div class="story-meta">
            <span class="story-index mono">${String(idx + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}</span>
            <span class="story-count-pill mono">${String(theme.photos.length).padStart(2, '0')} PHOTOS</span>
          </div>
          <h3>${theme.title}</h3>
        </div>
        <p class="story-desc">${theme.desc}</p>
        <p class="story-caption" data-story-caption="${idx}">${theme.photos[0].caption}</p>
      </div>
      <span class="story-peek-bottom mono"><span>↓ ${theme.title}</span><span>滑动切换</span></span>
    `;

    // 卡片表面 3D 微倾与柔光聚光灯
    if (finePointer && !reducedMotion) {
      card.addEventListener('pointermove', (e) => {
        if (card.dataset.rel !== '0') return;
        const r = card.getBoundingClientRect();
        const x = e.clientX - r.left;
        const y = e.clientY - r.top;
        card.style.setProperty('--mx', `${x.toFixed(1)}px`);
        card.style.setProperty('--my', `${y.toFixed(1)}px`);
        card.style.setProperty('--ry', `${((x / r.width - 0.5) * 6).toFixed(2)}deg`);
        card.style.setProperty('--rx', `${((0.5 - y / r.height) * 6).toFixed(2)}deg`);
      }, { passive: true });
      card.addEventListener('pointerleave', () => {
        card.style.setProperty('--rx', '0deg');
        card.style.setProperty('--ry', '0deg');
      });
    }

    // 兜底点击上下露边直接翻卡
    card.addEventListener('click', () => {
      if (card.dataset.rel === '-1') stepTheme(-1);
      else if (card.dataset.rel === '1') stepTheme(1);
    });

    storyDeckStage.appendChild(card);

    // 竖向光学进度段（悬停即可直切）
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'story-rail-dot';
    dot.setAttribute('aria-label', `切换到${theme.title}`);
    dot.addEventListener('click', () => setTheme(idx));
    if (finePointer) {
      dot.addEventListener('pointerenter', () => setTheme(idx));
    }
    storyRailDots.appendChild(dot);
  });

  storyCards = [...storyDeckStage.querySelectorAll('.story-card')];
}

function updateStoryDeckPositions() {
  const n = LIFE_THEMES.length;
  storyCards.forEach((card, i) => {
    if (i === currentTheme) {
      card.dataset.rel = '0';
    } else if (i === (currentTheme - 1 + n) % n) {
      card.dataset.rel = '-1';
    } else if (i === (currentTheme + 1) % n) {
      card.dataset.rel = '1';
    } else {
      card.dataset.rel = 'hidden';
    }
  });

  const railDots = [...storyRailDots.querySelectorAll('.story-rail-dot')];
  railDots.forEach((dot, i) => dot.classList.toggle('active', i === currentTheme));
}

function setTheme(themeIdx, startPhoto = 0) {
  const n = LIFE_THEMES.length;
  const next = ((themeIdx % n) + n) % n;
  const dir = next === (currentTheme + 1) % n ? 1 : -1;
  currentTheme = next;

  updateStoryDeckPositions();
  renderThemePhotos(startPhoto);

  if (!reducedMotion) {
    engine.target.yaw += dir * 0.16;
  }
}

function stepTheme(dir) {
  setTheme(currentTheme + dir, 0);
}

// 左侧兴趣卡组：鼠标滚轮直接上下滑动切换 4 个爱好 + 鼠标拖拽切换
if (storyDeckWrap) {
  storyDeckWrap.addEventListener('wheel', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const delta = wheelDelta(e);
    if (Math.abs(delta) < 10) return;
    const now = performance.now();
    if (now < storyWheelLock) return;
    storyWheelLock = now + 400;
    stepTheme(delta > 0 ? 1 : -1);
  }, { passive: false });

  let dragY = 0;
  let draggingStory = false;
  storyDeckWrap.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    draggingStory = true;
    dragY = e.clientY;
  });
  window.addEventListener('pointerup', (e) => {
    if (!draggingStory) return;
    draggingStory = false;
    const dy = e.clientY - dragY;
    if (Math.abs(dy) > 42) {
      stepTheme(dy < 0 ? 1 : -1);
    }
  });
}

// 右侧 3D 星环照片渲染与悬停突显 + 滚轮/拖拽切图
function renderThemePhotos(startPhoto = 0) {
  const theme = LIFE_THEMES[currentTheme];
  currentPhoto = ((startPhoto % theme.photos.length) + theme.photos.length) % theme.photos.length;

  if (coverflowStage) {
    coverflowStage.innerHTML = '';
    theme.photos.forEach((photo, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'photo-slide';
      btn.setAttribute('aria-label', `查看照片：${photo.alt}`);
      btn.innerHTML = `
        <img src="${photo.src}" alt="${photo.alt}" loading="lazy" decoding="async">
        <span class="photo-glint" aria-hidden="true"></span>
        <span class="zoom-hint" aria-hidden="true">放大 ⤢</span>
      `;

      // 悬停居中主图时的 3D 浮雕微倾互动
      if (finePointer && !reducedMotion) {
        btn.addEventListener('pointermove', (e) => {
          if (btn.dataset.rel !== '0') return;
          const r = btn.getBoundingClientRect();
          const rx = ((0.5 - (e.clientY - r.top) / r.height) * 8).toFixed(2);
          const ry = (((e.clientX - r.left) / r.width - 0.5) * 8).toFixed(2);
          btn.style.setProperty('--prx', `${rx}deg`);
          btn.style.setProperty('--pry', `${ry}deg`);
        }, { passive: true });
        btn.addEventListener('pointerleave', () => {
          btn.style.setProperty('--prx', '0deg');
          btn.style.setProperty('--pry', '0deg');
        });
      }

      btn.addEventListener('click', () => {
        if (galleryDragged) {
          galleryDragged = false;
          return;
        }
        if (idx === currentPhoto) {
          openLightbox(photo.globalIndex);
        } else {
          setThemePhoto(idx);
        }
      });
      coverflowStage.appendChild(btn);
    });
  }

  if (galleryDots) {
    galleryDots.innerHTML = '';
    theme.photos.forEach((_, idx) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'gallery-dot';
      dot.setAttribute('aria-label', `第 ${idx + 1} 张照片`);
      dot.addEventListener('click', () => setThemePhoto(idx));
      if (finePointer) {
        // 鼠标划过底部照片进度条也能零点击切换图片
        dot.addEventListener('pointerenter', () => setThemePhoto(idx));
      }
      galleryDots.appendChild(dot);
    });
  }

  updateCoverflowPositions();
}

function updateCoverflowPositions() {
  const theme = LIFE_THEMES[currentTheme];
  const n = theme.photos.length;
  const slides = [...coverflowStage.querySelectorAll('.photo-slide')];
  const dots = [...galleryDots.querySelectorAll('.gallery-dot')];

  slides.forEach((slide, i) => {
    slide.style.setProperty('--prx', '0deg');
    slide.style.setProperty('--pry', '0deg');
    if (i === currentPhoto) {
      slide.dataset.rel = '0';
    } else if (n === 2) {
      slide.dataset.rel = '1';
    } else if (i === (currentPhoto - 1 + n) % n) {
      slide.dataset.rel = '-1';
    } else if (i === (currentPhoto + 1) % n) {
      slide.dataset.rel = '1';
    } else {
      slide.dataset.rel = 'hidden';
    }
  });

  dots.forEach((dot, i) => dot.classList.toggle('active', i === currentPhoto));
  if (galleryCounter) {
    galleryCounter.textContent = `${String(currentPhoto + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`;
  }
  const activeCaption = storyDeckStage?.querySelector(`[data-story-caption="${currentTheme}"]`);
  if (activeCaption) {
    activeCaption.textContent = theme.photos[currentPhoto].caption;
  }
}

function setThemePhoto(idx) {
  const n = LIFE_THEMES[currentTheme].photos.length;
  currentPhoto = ((idx % n) + n) % n;
  updateCoverflowPositions();
}

function stepPhoto(dir) {
  setThemePhoto(currentPhoto + dir);
}

// 右侧照片区：滚轮滑动直接切换图片 + 鼠标按住左右拖拽切换图片
let galleryDragged = false;
if (galleryWrap) {
  galleryWrap.addEventListener('wheel', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const delta = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode === 1 ? 16 : 1);
    if (Math.abs(delta) < 10) return;
    const now = performance.now();
    if (now < galleryWheelLock) return;
    galleryWheelLock = now + 340;
    stepPhoto(delta > 0 ? 1 : -1);
  }, { passive: false });

  let dragX = 0;
  let draggingGallery = false;
  galleryWrap.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    draggingGallery = true;
    galleryDragged = false;
    dragX = e.clientX;
  });
  window.addEventListener('pointerup', (e) => {
    if (!draggingGallery) return;
    draggingGallery = false;
    const dx = e.clientX - dragX;
    if (Math.abs(dx) > 45) {
      galleryDragged = true;
      stepPhoto(dx < 0 ? 1 : -1);
    }
  });
}

initStoryDeck();
updateStoryDeckPositions();
renderThemePhotos(0);

// 7. 全屏高清照片灯箱（支持滚轮/键盘连续浏览全部 16 张照片）
const lightbox = document.getElementById('lightbox');
const lbImg = document.getElementById('lb-img');
const lbCaption = document.getElementById('lb-caption');
const lbCount = document.getElementById('lb-count');
const lbClose = document.getElementById('lb-close');
const lbPrev = document.getElementById('lb-prev');
const lbNext = document.getElementById('lb-next');

let lbIndex = 0;
let lbReturnFocus = null;
let lbTimer = 0;
let lbWheelLock = 0;

function showLightboxPhoto(idx) {
  lbIndex = ((idx % ALL_PHOTOS.length) + ALL_PHOTOS.length) % ALL_PHOTOS.length;
  const item = ALL_PHOTOS[lbIndex];
  lbImg.src = item.src;
  lbImg.alt = item.alt;
  lbCaption.textContent = item.caption;
  lbCount.textContent = `${String(lbIndex + 1).padStart(2, '0')} / ${String(ALL_PHOTOS.length).padStart(2, '0')}`;
}

function openLightbox(globalIdx) {
  clearTimeout(lbTimer);
  lbReturnFocus = document.activeElement;
  showLightboxPhoto(globalIdx);
  lightbox.hidden = false;
  syncEnginePause();
  requestAnimationFrame(() => lightbox.classList.add('open'));
  lbClose.focus();
}

function closeLightbox() {
  lightbox.classList.remove('open');
  lbTimer = setTimeout(() => {
    lightbox.hidden = true;
    syncEnginePause();
  }, reducedMotion ? 0 : 280);
  if (lbReturnFocus && typeof lbReturnFocus.focus === 'function') {
    lbReturnFocus.focus();
  }
}

lbClose.addEventListener('click', closeLightbox);
lbPrev.addEventListener('click', () => showLightboxPhoto(lbIndex - 1));
lbNext.addEventListener('click', () => showLightboxPhoto(lbIndex + 1));
lightbox.addEventListener('click', (e) => {
  if (e.target === lightbox) closeLightbox();
});
lightbox.addEventListener('wheel', (e) => {
  e.preventDefault();
  const delta = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode === 1 ? 16 : 1);
  if (Math.abs(delta) < 10) return;
  const now = performance.now();
  if (now < lbWheelLock) return;
  lbWheelLock = now + 260;
  showLightboxPhoto(lbIndex + (delta > 0 ? 1 : -1));
}, { passive: false });

// 8. 剪贴板复制邮箱 & Toast 提示
const toast = document.getElementById('toast');
let toastTimer = 0;
function showToast(msg) {
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('on'), 2400);
}

document.querySelectorAll('[data-copy]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const val = btn.getAttribute('data-copy');
    try {
      await navigator.clipboard.writeText(val);
      showToast(`已复制邮箱：${val}`);
    } catch {
      showToast(`请手动复制：${val}`);
    }
  });
});

// 9. 全局键盘快捷键
window.addEventListener('keydown', (e) => {
  if (!lightbox.hidden) {
    if (e.key === 'Escape') closeLightbox();
    else if (e.key === 'ArrowLeft') showLightboxPhoto(lbIndex - 1);
    else if (e.key === 'ArrowRight') showLightboxPhoto(lbIndex + 1);
    return;
  }

  if (inspectMode) {
    if (e.key === 'Escape') setInspectMode(false);
    return;
  }

  if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;

  if (e.key === 'ArrowRight') {
    goToSector(currentSector + 1, 1);
  } else if (e.key === 'ArrowLeft') {
    goToSector(currentSector - 1, -1);
  } else if (e.key === 'ArrowDown' && currentSector === 3) {
    e.preventDefault();
    setXp(currentXp + 1, 1);
  } else if (e.key === 'ArrowUp' && currentSector === 3) {
    e.preventDefault();
    setXp(currentXp - 1, -1);
  } else if (e.key >= '1' && e.key <= '6') {
    goToSector(Number(e.key) - 1);
  }
});

// 10. 初始化路由
function initFromHash() {
  const raw = window.location.hash.replace('#', '').toLowerCase();
  const hash = raw === 'opensource' || raw === 'exchange' ? 'more' : raw;
  const matched = SECTORS.findIndex((s) => s.id === hash);
  if (matched >= 0) {
    goToSector(matched, 1, false);
  } else {
    goToSector(0, null, false);
  }
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => updateHudPill(false));
  }
}

initFromHash();
