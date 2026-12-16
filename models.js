// ==========================================================================
// 项目领域 3D 示意模型（纯 CSS 3D，零依赖）
// 每个项目卡片右侧放一个可随鼠标微转的全息线框模型：
//   iap   —— STM32 + W25Q64 电路板，串口 / SPI 数据包流动 + Flash 分区写入
//   svg   —— 像素位图 → 玻璃分层 SVG 的爆炸视图，锚点 / 控制柄，遮挡部分虚线补全
//   adas  —— 道路场景：Frenet 候选轨迹扇面 + 自车双移线绕障
//   dag   —— 计算图悬浮在 5 核芯片上方，逐层并行执行，光束落到对应计算核
//   led   —— 神经网络悬浮在 7 通道 LED 阵列上方，闭环调节各通道光强
//   uvo   —— UV 灯扫过金属氧化物团簇空穴传输层，再叠上功能层与电极
//   oss        —— 从社区取用 → 工作台改进 → 作为新工具回馈社区
//   greenhouse —— COMSOL 单跨人字顶温室：FEM 网格、双涡旋流线、低进高排、亲水膜结露与长波辐射
//   tmm        —— 23 层半透明 OPV 与 17 层非周期 LiF/TeO₂ 光子晶体：VIS 透射与 NIR 阻带反射驻波
// 点击模型可放大到屏幕中央，再次点击 / 滚轮 / Esc 退出
// ==========================================================================

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

function el(tag, cls, parent, style) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (style) node.setAttribute('style', style);
  if (parent) parent.appendChild(node);
  return node;
}

// 立方体：x / y 为世界坐标左上角，w 沿 x，d 沿 y，h 为高度，z 为底面高度
function box(parent, { x, y, w, d, h, z = 0, cls = '', top = '' }) {
  const g = el('div', `mv-box ${cls}`, parent,
    `width:${w}px;height:${d}px;transform:translate3d(${x}px,${y}px,${z}px)`);
  el('div', 'mv-face mv-n', g, `width:${w}px;height:${h}px;transform:rotateX(90deg)`);
  el('div', 'mv-face mv-s', g, `width:${w}px;height:${h}px;transform:translateY(${d}px) rotateX(90deg)`);
  el('div', 'mv-face mv-w', g, `width:${h}px;height:${d}px;transform:rotateY(-90deg)`);
  el('div', 'mv-face mv-e', g, `width:${h}px;height:${d}px;transform:translateX(${w}px) rotateY(-90deg)`);
  const t = el('div', 'mv-face mv-t', g, `width:${w}px;height:${d}px;transform:translateZ(${h}px)`);
  if (top) t.innerHTML = top;
  return g;
}

// 贴在某高度上的平面（走线、阴影、SVG 图层等）
function plane(parent, { x, y, w, d, z = 0, cls = '', html = '' }) {
  const p = el('div', `mv-plane ${cls}`, parent,
    `width:${w}px;height:${d}px;transform:translate3d(${x}px,${y}px,${z}px)`);
  if (html) p.innerHTML = html;
  return p;
}

// 任意角度 3D 旋转平面（transform-origin 固定在左上角 (0, 0)，供垂直/倾斜全息切面复用）
function quad(parent, cls, width, height, transform, html = '') {
  const node = el('div', `mv-3d-pane ${cls}`, parent,
    `width:${width.toFixed(2)}px;height:${height.toFixed(2)}px;transform:${transform}`);
  if (html) node.innerHTML = html;
  return node;
}

// 通用动画缓动与区间插值工具
const ease = (u) => (u < 0.5 ? 2 * u * u : 1 - ((-2 * u + 2) ** 2) / 2);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const seg = (t, a, b) => clamp01((t - a) / (b - a));

function shell(host, { world, tilt = 58, yaw = -32, scale = 1, ox = 0, oy = 0 }) {
  host.classList.add('mv');
  host.innerHTML = '';
  const view = el('div', 'mv-view', host);
  const scene = el('div', 'mv-scene', view);
  scene.style.setProperty('--tx', `${tilt}deg`);
  scene.style.setProperty('--tz', `${yaw}deg`);
  scene.style.setProperty('--s', String(scale));
  scene.style.setProperty('--ox', String(ox));
  scene.style.setProperty('--oy', String(oy));
  // 世界原点平移到中心
  const world3d = el('div', 'mv-world', scene, `transform:translate3d(${-world.w / 2}px,${-world.d / 2}px,0)`);
  plane(world3d, { x: -40, y: -40, w: world.w + 80, d: world.d + 80, z: -1, cls: 'mv-floor' });

  const hud = el('div', 'mv-hud', host);
  hud.innerHTML = `
    <span class="mv-zoom-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg></span>
    <span class="mv-corner tl"></span><span class="mv-corner tr"></span>
    <span class="mv-corner bl"></span><span class="mv-corner br"></span>`;
  return { view, scene, world: world3d, hud, baseYaw: yaw, baseTilt: tilt };
}

// --------------------------------------------------------------------------
// 1. IAP Bootloader：全息双槽安全升级嵌入式调试台
//    精密 45° 走线 PCB + STM32F103C8T6（看门狗环）+ W25Q64（16 个 4 KB 扇区格）
//    + 双悬浮全息分区投影（BOOT/APP/FLAGS 与 STAGE/BACKUP/META）+ 3D 跨空数据弧流
// --------------------------------------------------------------------------
function buildIap(host) {
  const W = 300;
  const D = 170;
  const BASE = 6;
  const m = shell(host, {
    world: { w: W, d: D },
    tilt: 58,
    yaw: -30,
    scale: 0.79,
    ox: -4,
    oy: 28,
  });
  const w = m.world;

  // 精密双层 PCB 顶面丝印与 45° 差分走线 SVG
  let pcbTicks = '';
  for (let x = 20; x <= W - 20; x += 14) {
    pcbTicks += `<line class="silk-tick" x1="${x}" y1="${D - 7}" x2="${x}" y2="${D - (x % 56 === 20 ? 3 : 5)}"/>`;
  }
  const holes = [[10, 10], [W - 10, 10], [10, D - 10], [W - 10, D - 10]].map(
    ([hx, hy]) => `<circle class="hole-ring" cx="${hx}" cy="${hy}" r="4.2"/><circle class="hole-core" cx="${hx}" cy="${hy}" r="1.8"/>`
  ).join('');
  const vias = [[48, 36], [62, 36], [76, 44], [186, 38], [198, 46], [244, 34], [258, 34], [52, 126], [84, 144], [166, 148], [216, 134], [278, 120]].map(
    ([vx, vy]) => `<circle class="via" cx="${vx}" cy="${vy}" r="1.5"/>`
  ).join('');

  box(w, {
    x: 0, y: 0, w: W, d: D, h: BASE, cls: 'mv-pcb',
    top: `<svg viewBox="0 0 ${W} ${D}" aria-hidden="true">
      <rect class="silk-border" x="5" y="5" width="${W - 10}" height="${D - 10}" rx="4"/>
      <rect class="silk-zone" x="82" y="40" width="96" height="96" rx="3"/>
      <rect class="silk-zone" x="210" y="58" width="70" height="58" rx="3"/>
      <path class="pcb-copper" d="M 32 70 L 54 70 L 62 78 L 88 78"/>
      <path class="pcb-copper" d="M 32 82 L 50 82 L 58 88 L 88 88"/>
      <path class="pcb-copper" d="M 32 94 L 54 94 L 62 98 L 88 98"/>
      <path class="pcb-copper" d="M 172 70 L 188 70 L 196 76 L 214 76"/>
      <path class="pcb-copper" d="M 172 80 L 214 80"/>
      <path class="pcb-copper" d="M 172 90 L 188 90 L 194 94 L 214 94"/>
      <path class="pcb-copper" d="M 172 100 L 186 100 L 196 104 L 214 104"/>
      <path class="pcb-copper is-dim" d="M 122 132 L 122 148 M 130 132 L 130 148 M 138 132 L 138 148"/>
      <path class="pcb-copper is-dim" d="M 150 132 L 150 140 L 166 140 L 178 140"/>
      <path class="pcb-copper is-dim" d="M 158 46 L 158 28 L 228 28 L 228 58"/>
      <path class="pcb-copper is-dim" d="M 272 108 L 280 108 L 280 138 L 266 144"/>
      ${vias}
      ${holes}
      ${pcbTicks}
    </svg>`,
  });

  // IWDG 看门狗呼吸监测圆环（环绕 MCU 底座）
  const wdgRing = plane(w, {
    x: 130 - 56, y: 88 - 56, w: 112, d: 112, z: BASE + 0.4, cls: 'mv-iap-wdg',
  });

  // 高亮脉冲走线：UART + SPI
  const traceZ = BASE + 0.6;
  [
    { x: 34, y: 78, w: 54, d: 2, dir: 'x', delay: 0 },
    { x: 34, y: 92, w: 54, d: 2, dir: 'x', delay: 0.7, rev: true },
    { x: 172, y: 76, w: 42, d: 2, dir: 'x', delay: 0.15 },
    { x: 172, y: 84, w: 42, d: 2, dir: 'x', delay: 0.45 },
    { x: 172, y: 92, w: 42, d: 2, dir: 'x', delay: 0.75, rev: true },
    { x: 172, y: 100, w: 42, d: 2, dir: 'x', delay: 1.05 },
  ].forEach((t) => {
    const p = plane(w, { x: t.x, y: t.y, w: t.w, d: t.d, z: traceZ, cls: `mv-trace ${t.rev ? 'is-rev' : ''}` });
    p.style.setProperty('--delay', `${t.delay}s`);
  });

  // MCU：STM32F103C8T6（LQFP48 + 四周密集引脚 + 透视硅芯框）
  const mcu = { x: 94, y: 52, s: 72 };
  plane(w, { x: mcu.x - 7, y: mcu.y + 6, w: 7, d: mcu.s - 12, z: traceZ, cls: 'mv-pins is-v' });
  plane(w, { x: mcu.x + mcu.s, y: mcu.y + 6, w: 7, d: mcu.s - 12, z: traceZ, cls: 'mv-pins is-v' });
  plane(w, { x: mcu.x + 6, y: mcu.y - 7, w: mcu.s - 12, d: 7, z: traceZ, cls: 'mv-pins' });
  plane(w, { x: mcu.x + 6, y: mcu.y + mcu.s, w: mcu.s - 12, d: 7, z: traceZ, cls: 'mv-pins' });
  const mcuBox = box(w, {
    x: mcu.x, y: mcu.y, w: mcu.s, d: mcu.s, h: 9, z: BASE, cls: 'mv-chip is-mcu',
    top: '<span class="mv-chip-die"></span><span class="mv-dot"></span><b>STM32</b><small>F103C8T6</small>',
  });

  // 外部 Flash：W25Q64（顶部 4×4 = 16 个 4 KB 检查点扇区微格）
  const fl = { x: 218, y: 66, w: 54, d: 42 };
  plane(w, { x: fl.x + 6, y: fl.y - 6, w: fl.w - 12, d: 6, z: traceZ, cls: 'mv-pins' });
  plane(w, { x: fl.x + 6, y: fl.y + fl.d, w: fl.w - 12, d: 6, z: traceZ, cls: 'mv-pins' });
  const cellsHtml = Array.from({ length: 16 }, () => '<i></i>').join('');
  const flBox = box(w, {
    x: fl.x, y: fl.y, w: fl.w, d: fl.d, h: 7, z: BASE, cls: 'mv-chip is-flash',
    top: `<span class="mv-dot"></span><b>W25Q64</b><span class="mv-fl-grid">${cellsHtml}</span>`,
  });
  const flCells = [...flBox.querySelectorAll('.mv-fl-grid i')];

  // UART 排针、SWD 排针、晶振、双状态 LED 与 SMD 阻容
  box(w, { x: 16, y: 62, w: 12, d: 46, h: 6, z: BASE, cls: 'mv-header' });
  [68, 78, 88, 98].forEach((py) => box(w, { x: 20, y: py, w: 3.5, d: 3.5, h: 15, z: BASE + 6, cls: 'mv-pin' }));
  box(w, { x: 112, y: 148, w: 36, d: 10, h: 5, z: BASE, cls: 'mv-header' });
  [116, 124, 132, 140].forEach((px) => box(w, { x: px, y: 151.5, w: 3, d: 3, h: 10, z: BASE + 5, cls: 'mv-pin' }));
  box(w, { x: 178, y: 136, w: 32, d: 13, h: 6, z: BASE, cls: 'mv-xtal', top: '<small>8 MHz</small>' });
  const ledOk = box(w, { x: 256, y: 140, w: 10, d: 7, h: 4, z: BASE, cls: 'mv-led' });
  const ledTx = box(w, { x: 238, y: 140, w: 10, d: 7, h: 4, z: BASE, cls: 'mv-led is-tx' });
  [[46, 128], [60, 128], [74, 128], [186, 20], [202, 20], [244, 18]].forEach(([cx, cy]) => {
    box(w, { x: cx, y: cy, w: 9, d: 5, h: 3.5, z: BASE, cls: 'mv-cap' });
  });

  // 全息悬浮分区投影：MCU (BOOT / APP / FLAGS) 与 Flash (STAGE / BACKUP / META)
  const addPillars = (x, y, pw, pd, z0, z1) => {
    [[x, y], [x + pw, y], [x, y + pd], [x + pw, y + pd]].forEach(([px, py]) => {
      const a = el('div', 'mv-anchor', w, `transform:translate3d(${px}px,${py}px,${z0}px)`);
      el('div', 'mv-iap-pillar', a, `height:${z1 - z0}px`);
    });
  };
  const holoZ = 56;
  addPillars(mcu.x + 2, mcu.y + 2, mcu.s - 4, mcu.s - 4, BASE + 9, holoZ);
  addPillars(fl.x + 2, fl.y + 2, fl.w - 4, fl.d - 4, BASE + 7, holoZ);

  const mcuHolo = plane(w, {
    x: mcu.x - 4, y: mcu.y - 4, w: mcu.s + 8, d: mcu.s + 8, z: holoZ, cls: 'mv-iap-holo',
    html: `<svg viewBox="0 0 80 80" aria-hidden="true">
      <rect class="h-frame" x="1" y="1" width="78" height="78" rx="4"/>
      <rect class="h-seg is-boot" x="7" y="8" width="66" height="13" rx="2"/>
      <rect class="h-seg is-track" x="7" y="27" width="66" height="24" rx="2"/>
      <rect class="h-fill is-app" x="7" y="27" width="0" height="24" rx="2"/>
      <rect class="h-seg is-flag" x="7" y="57" width="66" height="14" rx="2"/>
      <text class="h-lbl" x="12" y="17.5">BOOT 16K</text>
      <text class="h-lbl" x="12" y="42">APP SLOT</text>
      <text class="h-lbl is-crc" x="12" y="67">CRC32 WAIT</text>
      <circle class="h-crc-ring" cx="63" cy="64" r="4"/>
    </svg>`,
  });
  const appFill = mcuHolo.querySelector('.h-fill.is-app');
  const crcText = mcuHolo.querySelector('.h-lbl.is-crc');
  const crcRing = mcuHolo.querySelector('.h-crc-ring');

  const flHolo = plane(w, {
    x: fl.x - 6, y: fl.y - 6, w: fl.w + 12, d: fl.d + 12, z: holoZ, cls: 'mv-iap-holo',
    html: `<svg viewBox="0 0 66 54" aria-hidden="true">
      <rect class="h-frame" x="1" y="1" width="64" height="52" rx="4"/>
      <rect class="h-seg is-track" x="6" y="7" width="54" height="13" rx="2"/>
      <rect class="h-fill is-stage" x="6" y="7" width="0" height="13" rx="2"/>
      <rect class="h-seg is-track" x="6" y="25" width="54" height="12" rx="2"/>
      <rect class="h-fill is-bak" x="6" y="25" width="0" height="12" rx="2"/>
      <rect class="h-seg is-flag" x="6" y="41" width="54" height="7" rx="1.5"/>
      <text class="h-lbl" x="10" y="16">STAGE</text>
      <text class="h-lbl" x="10" y="34">BACKUP</text>
    </svg>`,
  });
  const stageFill = flHolo.querySelector('.h-fill.is-stage');
  const bakFill = flHolo.querySelector('.h-fill.is-bak');

  // 跨芯片 3D 垂直弧形数据流切面（rotateX(90deg) 下 +y 指向世界 +z 向上）
  const arcPane = quad(w, 'mv-iap-arcs', W, 78,
    `translate3d(0,86px,${BASE + 8}px) rotateX(90deg)`,
    `<svg viewBox="0 0 ${W} 78" aria-hidden="true">
      <path class="arc-in" d="M 22 10 Q 76 58 130 44 Q 188 76 245 44"/>
      <path class="arc-bak" d="M 136 42 Q 190 20 245 40"/>
      <path class="arc-copy" d="M 245 48 Q 188 78 130 48"/>
      <circle class="pkt is-in" cx="0" cy="0" r="3"/>
      <circle class="pkt is-bak" cx="0" cy="0" r="2.6"/>
      <circle class="pkt is-copy" cx="0" cy="0" r="3.2"/>
    </svg>`);
  const arcIn = arcPane.querySelector('.arc-in');
  const arcBak = arcPane.querySelector('.arc-bak');
  const arcCopy = arcPane.querySelector('.arc-copy');
  const pktIn = arcPane.querySelector('.pkt.is-in');
  const pktBak = arcPane.querySelector('.pkt.is-bak');
  const pktCopy = arcPane.querySelector('.pkt.is-copy');

  // 二次贝塞尔点采样
  const qPt = (p0, p1, p2, u) => {
    const inv = 1 - u;
    return [inv * inv * p0[0] + 2 * inv * u * p1[0] + u * u * p2[0],
      inv * inv * p0[1] + 2 * inv * u * p1[1] + u * u * p2[1]];
  };

  m.tick = (t) => {
    const p = t % 8.4;
    // 1. 0.0–2.8s：UART 帧经 MCU 暂存到 W25Q64 STAGE
    const uIn = seg(p, 0.2, 2.8);
    // 2. 2.8–4.2s：备份旧版 APP → BACKUP
    const uBak = seg(p, 2.9, 4.2);
    // 3. 4.3–6.4s：整包 CRC 校验后搬运 STAGE → APP
    const uCopy = seg(p, 4.3, 6.4);
    // 4. 6.4–8.1s：CRC32 ✓ 与看门狗确认
    const isOk = p >= 6.45 && p < 8.15;
    const resetFade = 1 - seg(p, 8.05, 8.38);

    stageFill.setAttribute('width', (ease(uIn) * 54 * resetFade).toFixed(1));
    bakFill.setAttribute('width', (ease(uBak) * 54 * resetFade).toFixed(1));
    appFill.setAttribute('width', (ease(uCopy) * 66 * resetFade).toFixed(1));

    const litCells = Math.round(ease(uIn) * 16 * resetFade);
    flCells.forEach((cell, i) => cell.classList.toggle('is-on', i < litCells));

    arcIn.classList.toggle('is-on', uIn > 0 && uIn < 1);
    arcBak.classList.toggle('is-on', uBak > 0 && uBak < 1);
    arcCopy.classList.toggle('is-on', uCopy > 0 && uCopy < 1);

    if (uIn > 0 && uIn < 1) {
      const cyc = (uIn * 3) % 1;
      const [px, py] = cyc < 0.5
        ? qPt([22, 10], [76, 58], [130, 44], cyc * 2)
        : qPt([130, 44], [188, 76], [245, 44], (cyc - 0.5) * 2);
      pktIn.setAttribute('cx', px.toFixed(1));
      pktIn.setAttribute('cy', py.toFixed(1));
      pktIn.style.opacity = '1';
    } else {
      pktIn.style.opacity = '0';
    }

    if (uBak > 0 && uBak < 1) {
      const cyc = (uBak * 2) % 1;
      const [px, py] = qPt([136, 42], [190, 20], [245, 40], cyc);
      pktBak.setAttribute('cx', px.toFixed(1));
      pktBak.setAttribute('cy', py.toFixed(1));
      pktBak.style.opacity = '1';
    } else {
      pktBak.style.opacity = '0';
    }

    if (uCopy > 0 && uCopy < 1) {
      const cyc = (uCopy * 2.5) % 1;
      const [px, py] = qPt([245, 48], [188, 78], [130, 48], cyc);
      pktCopy.setAttribute('cx', px.toFixed(1));
      pktCopy.setAttribute('cy', py.toFixed(1));
      pktCopy.style.opacity = '1';
    } else {
      pktCopy.style.opacity = '0';
    }

    mcuBox.classList.toggle('is-busy', (uCopy > 0 && uCopy < 1) || isOk);
    ledTx.classList.toggle('is-on', (uIn > 0 && uIn < 1) && Math.sin(t * 28) > 0);
    ledOk.classList.toggle('is-ok', isOk);
    crcRing.classList.toggle('is-ok', isOk);
    crcText.classList.toggle('is-ok', isOk);
    crcText.textContent = isOk ? 'CRC32 PASS' : uCopy > 0 ? 'FLASHING..' : uBak > 0 ? 'BACKUP OLD' : 'CRC32 SYNC';

    const wdgPulse = isOk ? 0.85 : 0.32 + 0.18 * Math.sin(t * 2.4);
    wdgRing.style.opacity = wdgPulse.toFixed(3);
    wdgRing.classList.toggle('is-ok', isOk);
  };
  m.tick(5.2);
  return m;
}

// --------------------------------------------------------------------------
// 2. svg-transtor：全息光学逆向矢量仪
//    精密标尺底座 + 垂直激光扫描光幕 + 2×2 超采样位图 → 3 层矢量玻璃爆炸视图
//    + 四角高度标尺激光柱 + 右侧垂直拓扑排序（R → C → E）确认面板
// --------------------------------------------------------------------------
const SVG_W = 230;
const SVG_D = 150;
const SHAPES = {
  rect: { x: 34, y: 28, w: 92, h: 70 },
  circle: { cx: 130, cy: 78, r: 38 },
  ellipse: { cx: 160, cy: 56, rx: 38, ry: 22 },
};

function rasterMosaic() {
  const cell = 7.5;
  const cols = Math.floor(SVG_W / cell);
  const rows = Math.floor(SVG_D / cell);
  const { rect: r, circle: c, ellipse: e } = SHAPES;
  const shade = (x, y) => {
    if (((x - e.cx) / e.rx) ** 2 + ((y - e.cy) / e.ry) ** 2 < 1) return [0.84, 'e'];
    if ((x - c.cx) ** 2 + (y - c.cy) ** 2 < c.r ** 2) return [0.56, 'c'];
    if (x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h) return [0.34, 'r'];
    return [0.05, 'b'];
  };
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  let cells = '';
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const x0 = i * cell;
      const y0 = j * cell;
      let a = 0;
      let cls = 'b';
      [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]].forEach(([u, v]) => {
        const [val, kind] = shade(x0 + u * cell, y0 + v * cell);
        a += val;
        if (kind !== 'b') cls = kind;
      });
      a = Math.max(0.03, Math.min(0.92, a / 4 + (rand() - 0.5) * 0.05));
      cells += `<rect class="m-${cls}" x="${(x0 + 0.6).toFixed(1)}" y="${(y0 + 0.6).toFixed(1)}" width="${(cell - 1.2).toFixed(1)}" height="${(cell - 1.2).toFixed(1)}" fill-opacity="${a.toFixed(2)}"/>`;
    }
  }
  return `<g class="mosaic">${cells}</g>`;
}

function anchor(x, y) {
  return `<rect class="node" x="${x - 2.6}" y="${y - 2.6}" width="5.2" height="5.2"/>`;
}

function handle(x, y, dx, dy) {
  return `<path class="hdl" d="M${x - dx} ${y - dy} L${x + dx} ${y + dy}"/>
    <circle class="hdl-end" cx="${x - dx}" cy="${y - dy}" r="1.8"/>
    <circle class="hdl-end" cx="${x + dx}" cy="${y + dy}" r="1.8"/>`;
}

function buildSvg(host) {
  const W = SVG_W;
  const D = SVG_D;
  const BASE = 6;
  const m = shell(host, {
    world: { w: W + 34, d: D },
    tilt: 58,
    yaw: -30,
    scale: 0.78,
    ox: -12,
    oy: 30,
  });
  const w = m.world;
  const { rect: r, circle: c, ellipse: e } = SHAPES;
  const k = 0.5523 * c.r;

  // 精密光学扫描平台底座（十字对准靶标 + X/Y 像素标尺）
  const stW = W + 24;
  const stD = D + 22;
  let ticks = '';
  for (let x = 12; x <= stW - 12; x += 12) {
    ticks += `<line class="st-tick" x1="${x}" y1="${stD - 5}" x2="${x}" y2="${stD - (x % 48 === 12 ? 1.5 : 3.5)}"/>`;
  }
  for (let y = 11; y <= stD - 11; y += 12) {
    ticks += `<line class="st-tick" x1="5" y1="${y}" x2="${y % 48 === 11 ? 1.5 : 3.5}" y2="${y}"/>`;
  }
  box(w, {
    x: -12, y: -11, w: stW, d: stD, h: BASE, cls: 'mv-svg-stage',
    top: `<svg viewBox="0 0 ${stW} ${stD}" aria-hidden="true">
      <rect class="st-well" x="12" y="11" width="${W}" height="${D}" rx="2"/>
      <line class="st-cross" x1="12" y1="${stD / 2}" x2="${stW - 12}" y2="${stD / 2}"/>
      <line class="st-cross" x1="${stW / 2}" y1="11" x2="${stW / 2}" y2="${stD - 11}"/>
      ${ticks}
    </svg>`,
  });

  const layers = [
    {
      cls: 'is-raster',
      svg: rasterMosaic(),
    },
    {
      cls: 'is-rect',
      svg: `<defs><linearGradient id="mv-svg-gR" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8ec4ff" stop-opacity=".5"/><stop offset="1" stop-color="#8ec4ff" stop-opacity=".1"/></linearGradient></defs>
        <rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="url(#mv-svg-gR)"/>
        <path class="guide-axis" d="M 10 ${r.y} L ${W - 10} ${r.y} M ${r.x} 10 L ${r.x} ${D - 10}"/>
        <path class="sh" d="M126 40.2 L126 28 L34 28 L34 98 L97.7 98"/>
        <path class="ghost" d="M97.7 98 L126 98 L126 40.2"/>
        ${anchor(34, 28)}${anchor(126, 28)}${anchor(34, 98)}${anchor(126, 98)}`,
    },
    {
      cls: 'is-circle',
      svg: `<defs><radialGradient id="mv-svg-gC" cx=".38" cy=".34" r=".75"><stop offset="0" stop-color="#d8c6ff" stop-opacity=".56"/><stop offset="1" stop-color="#a8c8ff" stop-opacity=".09"/></radialGradient></defs>
        <circle cx="${c.cx}" cy="${c.cy}" r="${c.r}" fill="url(#mv-svg-gC)"/>
        <path class="sh is-violet" d="M168 77.5 A38 38 0 1 1 133.6 40.2"/>
        <path class="ghost is-warm" d="M133.6 40.2 A38 38 0 0 1 168 77.5"/>
        ${handle(c.cx, c.cy + c.r, k, 0)}${handle(c.cx - c.r, c.cy, 0, k)}
        ${anchor(c.cx, c.cy - c.r)}${anchor(c.cx + c.r, c.cy)}${anchor(c.cx, c.cy + c.r)}${anchor(c.cx - c.r, c.cy)}`,
    },
    {
      cls: 'is-ellipse',
      svg: `<defs>
          <linearGradient id="mv-svg-gE" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".72"/><stop offset="1" stop-color="#d6e9ff" stop-opacity=".2"/></linearGradient>
          <linearGradient id="mv-svg-sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".18"/><stop offset="0.35" stop-color="#ffffff" stop-opacity="0"/><stop offset="1" stop-color="#d6e9ff" stop-opacity=".06"/></linearGradient>
        </defs>
        <rect x="1" y="1" width="${W - 2}" height="${D - 2}" fill="url(#mv-svg-sheen)"/>
        <ellipse cx="${e.cx}" cy="${e.cy}" rx="${e.rx}" ry="${e.ry}" fill="url(#mv-svg-gE)"/>
        <ellipse class="sh hi" cx="${e.cx}" cy="${e.cy}" rx="${e.rx}" ry="${e.ry}"/>
        ${handle(e.cx, e.cy - e.ry, 0.5523 * e.rx, 0)}
        ${anchor(e.cx, e.cy - e.ry)}${anchor(e.cx + e.rx, e.cy)}${anchor(e.cx, e.cy + e.ry)}${anchor(e.cx - e.rx, e.cy)}`,
    },
  ];

  const stack = el('div', 'mv-stack is-js', w, `transform:translate3d(0,0,${BASE}px)`);

  // 四角竖直激光投影标尺柱（带 Z 轴层序刻度点）
  [[0, 0], [W, 0], [0, D], [W, D]].forEach(([x, y]) => {
    const g = el('div', 'mv-anchor', stack, `transform:translate3d(${x}px,${y}px,3px)`);
    el('div', 'mv-proj-line', g);
  });

  const slabs = layers.map((layer, i) => {
    const slab = el('div', `mv-slab ${layer.cls || ''}`, stack);
    slab.style.setProperty('--k', String(i));
    box(slab, {
      x: 0, y: 0, w: W, d: D, h: 3, cls: 'mv-glass',
      top: `<svg viewBox="0 0 ${W} ${D}" aria-hidden="true">${layer.svg}</svg>`,
    });
    return slab;
  });

  // 垂直激光扫描光幕（扫过底层位图并触发爆炸分层）
  const laser = quad(w, 'mv-svg-laser', 42, D + 14,
    `translate3d(0,-7px,${BASE + 4}px) rotateY(-90deg)`);

  // 右侧垂直全息拓扑排序切片（R → C → E 层序确认）
  const topo = quad(w, 'mv-svg-topo', 104, 58,
    `translate3d(${W + 24}px,${D / 2 - 29}px,${BASE + 4}px) rotateY(-90deg)`,
    `<svg viewBox="0 0 104 58" aria-hidden="true">
      <line class="t-rail" x1="12" y1="29" x2="90" y2="29"/>
      <line class="t-edge" x1="22" y1="29" x2="48" y2="29"/>
      <line class="t-edge" x1="56" y1="29" x2="80" y2="29"/>
      <circle class="t-node is-r" cx="18" cy="29" r="5"/>
      <circle class="t-node is-c" cx="52" cy="29" r="5"/>
      <circle class="t-node is-e" cx="84" cy="29" r="5"/>
      <rect class="t-check is-w" x="14" y="42" width="32" height="5" rx="1"/>
      <rect class="t-check is-b" x="52" y="42" width="32" height="5" rx="1"/>
    </svg>`);
  const tNodes = [...topo.querySelectorAll('.t-node')];
  const tEdges = [...topo.querySelectorAll('.t-edge')];

  m.tick = (t) => {
    const p = t % 7.6;
    // 0.2–2.2s：激光光幕扫描位图；2.1–3.8s：三层依次抬起爆炸；3.8–6.2s：悬停展示与拓扑点亮；6.2–7.4s：优雅合拢
    const uScan = seg(p, 0.25, 2.25);
    const laserOn = uScan > 0 && uScan < 1;
    laser.style.opacity = laserOn ? String(Math.sin(Math.PI * uScan).toFixed(3)) : '0';
    laser.style.transform = `translate3d(${(uScan * W).toFixed(1)}px,-7px,${BASE + 4}px) rotateY(-90deg)`;

    const up = ease(seg(p, 2.05, 3.85));
    const dn = ease(seg(p, 6.25, 7.35));
    const gap = 3.5 + (up - dn) * 26.5;
    stack.style.setProperty('--gap', gap.toFixed(2));

    const openK = up - dn;
    slabs[1].classList.toggle('is-hi', openK > 0.25);
    slabs[2].classList.toggle('is-hi', openK > 0.55);
    slabs[3].classList.toggle('is-hi', openK > 0.8);
    topo.style.opacity = (0.28 + openK * 0.72).toFixed(3);
    tNodes[0].classList.toggle('is-lit', openK > 0.28);
    tEdges[0].classList.toggle('is-lit', openK > 0.45);
    tNodes[1].classList.toggle('is-lit', openK > 0.58);
    tEdges[1].classList.toggle('is-lit', openK > 0.72);
    tNodes[2].classList.toggle('is-lit', openK > 0.84);
  };
  m.tick(4.8);
  return m;
}

// --------------------------------------------------------------------------
// 3. 规控仿真：L4 高精仿真沙盘 + LiDAR 扫描 + 11 条 Frenet 扇面 + QP 速度走廊
//    自车双移线绕障，动态剔除碰撞候选轨（暖珊瑚红），远侧同步投射 v(s) 速度包络墙
// --------------------------------------------------------------------------
function carBox(parent, cls, isEgo = false) {
  const car = el('div', `mv-car ${cls}`, parent);
  box(car, { x: -18, y: -8.5, w: 36, d: 17, h: 6, z: 1.5, cls: 'mv-car-body' });
  box(car, { x: -10, y: -6.5, w: 18, d: 13, h: 5, z: 7.5, cls: 'mv-car-cabin' });
  if (isEgo) {
    // 车顶微型 LiDAR 传感器 + 前大灯光锥 + 双层扫描波纹
    box(car, { x: -3, y: -2.2, w: 4.5, d: 4.4, h: 2.8, z: 12.5, cls: 'mv-lidar-pod' });
    plane(car, { x: 17, y: -14, w: 36, d: 28, z: 2.2, cls: 'mv-headlight' });
    plane(car, { x: -28, y: -28, w: 56, d: 56, z: 1.0, cls: 'mv-lidar-ring' });
    plane(car, { x: -28, y: -28, w: 56, d: 56, z: 1.0, cls: 'mv-lidar-ring is-d2' });
  } else {
    // 障碍车 3D 全息包围盒线框（Bounding Box）
    box(car, { x: -22, y: -12, w: 44, d: 24, h: 15, z: 0.6, cls: 'mv-obs-bbox' });
  }
  return car;
}

function buildAdas(host) {
  const W = 336;
  const D = 148;
  const BASE = 6;
  const m = shell(host, {
    world: { w: W, d: D },
    tilt: 60,
    yaw: -18,
    scale: 0.92,
    ox: 2,
    oy: 20,
  });
  const w = m.world;
  const laneY = [D / 2 - 22, D / 2 + 22];

  // 高精道路沙盘底座（Frenet (s, d) 网格 + 距离标尺刻度）
  let roadGrid = '';
  for (let x = 24; x < W; x += 28) {
    roadGrid += `<line class="frenet-s" x1="${x}" y1="12" x2="${x}" y2="112"/>`;
    roadGrid += `<line class="s-tick" x1="${x}" y1="115" x2="${x}" y2="120"/>`;
  }
  [30, 52, 72, 94].forEach((y) => {
    roadGrid += `<line class="frenet-d" x1="0" y1="${y}" x2="${W}" y2="${y}"/>`;
  });
  box(w, {
    x: 0, y: 12, w: W, d: D - 24, h: BASE, cls: 'mv-adas-base',
    top: `<svg viewBox="0 0 ${W} ${D - 24}" preserveAspectRatio="none" aria-hidden="true">
      <rect class="shoulder" x="0" y="0" width="${W}" height="12"/>
      <rect class="shoulder" x="0" y="112" width="${W}" height="12"/>
      ${roadGrid}
      <line class="edge" x1="0" y1="14" x2="${W}" y2="14"/>
      <line class="edge" x1="0" y1="110" x2="${W}" y2="110"/>
      <line class="mid" x1="0" y1="62" x2="${W}" y2="62"/>
      <path class="lane-arrow" d="M 44 84 L 58 84 M 53 80 L 59 84 L 53 88"/>
      <path class="lane-arrow" d="M 44 40 L 58 40 M 53 36 L 59 40 L 53 44"/>
      <path class="lane-arrow" d="M 278 84 L 292 84 M 287 80 L 293 84 L 287 88"/>
    </svg>`,
  });

  // 远侧微光护栏 + 垂直 QP 速度规划走廊（v(s) 曲线 + 障碍禁止区间 + 跟随扫描线）
  box(w, { x: 0, y: 12, w: W, d: 2, h: 3.5, z: BASE, cls: 'mv-rail-bar' });
  box(w, { x: 0, y: D - 14, w: W, d: 2, h: 3.5, z: BASE, cls: 'mv-rail-bar' });

  const qpWall = quad(w, 'mv-adas-qp', W, 50,
    `translate3d(0,12px,${BASE + 5}px) rotateX(90deg)`,
    `<svg viewBox="0 0 ${W} 50" aria-hidden="true">
      <line class="qp-grid" x1="0" y1="12" x2="${W}" y2="12"/>
      <line class="qp-grid" x1="0" y1="26" x2="${W}" y2="26"/>
      <line class="qp-grid" x1="0" y1="40" x2="${W}" y2="40"/>
      <rect class="qp-forbid" x="${(W * 0.50).toFixed(1)}" y="4" width="${(W * 0.21).toFixed(1)}" height="22" rx="2"/>
      <path class="qp-area" d=""/>
      <path class="qp-curve" d=""/>
      <line class="qp-cursor" x1="20" y1="0" x2="20" y2="50"/>
    </svg>`);
  const qpArea = qpWall.querySelector('.qp-area');
  const qpCurve = qpWall.querySelector('.qp-curve');
  const qpCursor = qpWall.querySelector('.qp-cursor');

  // 障碍车安全膨胀代价区（Costmap）+ 障碍车 + 锥桶
  const obsX = W * 0.62;
  const costmap = plane(w, {
    x: obsX - 52, y: laneY[1] - 21, w: 100, d: 42, z: BASE + 0.4, cls: 'mv-adas-costmap',
  });
  const obstacle = carBox(w, 'is-obstacle', false);
  obstacle.style.transform = `translate3d(${obsX.toFixed(1)}px, ${laneY[1]}px, ${BASE}px)`;
  [0.46, 0.505, 0.55].forEach((k) => {
    box(w, { x: W * k, y: D / 2 + 2, w: 4, d: 4, h: 7.5, z: BASE, cls: 'mv-cone' });
  });

  // 自车：11 条 Frenet 候选轨迹扇面 + 目标菱形航点
  const ego = carBox(w, 'is-ego', true);
  const offsets = [-34, -27, -20, -13, -6, 0, 6, 13, 20, 27, 34];
  const fan = plane(ego, {
    x: 19, y: -44, w: 128, d: 88, z: 0.9, cls: 'mv-fan',
    html: `<svg viewBox="0 0 128 88" aria-hidden="true">
      ${offsets.map((off, i) => `<path data-i="${i}" d="M0 44 C 42 44, 74 ${44 + off}, 128 ${44 + off}" class="cand"/>`).join('')}
      <path class="best-glow" d="M0 44 C 42 44, 74 44, 128 44"/>
      <path class="best" d="M0 44 C 42 44, 74 44, 128 44"/>
      <polygon class="goal-wp" points="128,40 132,44 128,48 124,44"/>
    </svg>`,
  });
  const candEls = [...fan.querySelectorAll('.cand')];
  const best = fan.querySelector('.best');
  const bestGlow = fan.querySelector('.best-glow');
  const goalWp = fan.querySelector('.goal-wp');

  // 地面双轮辙渐隐拖尾
  const trail = plane(w, {
    x: 0, y: 0, w: W, d: D, z: BASE + 0.6, cls: 'mv-trail',
    html: `<svg viewBox="0 0 ${W} ${D}" aria-hidden="true">
      <polyline points="" class="trail is-l"/>
      <polyline points="" class="trail is-r"/>
    </svg>`,
  });
  const trailL = trail.querySelector('.trail.is-l');
  const trailR = trail.querySelector('.trail.is-r');

  const smooth = (k) => k * k * k * (k * (k * 6 - 15) + 10);
  const trailPts = [];
  let lastOff = 0;

  m.tick = (t) => {
    const period = 7.4;
    const p = (t % period) / period;
    const x = 14 + p * (W - 44);
    const a = clamp01((x - W * 0.27) / (W * 0.19));
    const b = clamp01((x - W * 0.72) / (W * 0.18));
    const y = laneY[1] - (laneY[1] - laneY[0]) * (smooth(a) - smooth(b));
    const dy = ((laneY[1] - laneY[0]) * 5) / (W * 0.19);
    const slope = -(a > 0 && a < 1 ? dy * a * a * (1 - a) * (1 - a) * 6 : 0)
      + (b > 0 && b < 1 ? dy * b * b * (1 - b) * (1 - b) * 6 : 0);
    const yawRad = Math.atan(slope);
    ego.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${BASE}px) rotateZ(${(yawRad * 57.3).toFixed(2)}deg)`;

    // 最优候选轨朝向下一目标车道
    const lookAhead = x + 94;
    const la = clamp01((lookAhead - W * 0.27) / (W * 0.19));
    const lb = clamp01((lookAhead - W * 0.72) / (W * 0.18));
    const targetY = laneY[1] - (laneY[1] - laneY[0]) * (smooth(la) - smooth(lb));
    const off = Math.max(-34, Math.min(34, targetY - y));
    lastOff += (off - lastOff) * 0.14;
    const bestD = `M0 44 C 42 44, 74 ${(44 + lastOff).toFixed(1)}, 128 ${(44 + lastOff).toFixed(1)}`;
    best.setAttribute('d', bestD);
    bestGlow.setAttribute('d', bestD);
    goalWp.setAttribute('transform', `translate(0,${lastOff.toFixed(1)})`);

    // 实时剔除会落入障碍车代价区的候选轨（暖珊瑚红高亮）
    candEls.forEach((path, i) => {
      const co = offsets[i];
      const endX = x + 19 + 96;
      const endY = y + co * 0.85;
      const hitObs = endX > obsX - 58 && x < obsX + 18 && endY > laneY[1] - 20;
      path.classList.toggle('is-bad', hitObs);
    });

    // 自车接近时锁定障碍车包围盒与代价区
    const locked = Math.abs(obsX - x) < 128 && x < obsX + 26;
    obstacle.classList.toggle('is-locked', locked);
    costmap.classList.toggle('is-locked', locked);

    // 实时更新远侧 QP 速度规划曲线 v(s)（绕障区平滑减速下凹）
    let dC = '';
    const steps = 42;
    for (let i = 0; i <= steps; i += 1) {
      const sx = (i / steps) * W;
      const dip = Math.exp(-(((sx - W * 0.44) / 48) ** 2)) * 10;
      const ripple = Math.sin(sx * 0.045 - t * 2.2) * 1.1;
      const v = 34 - dip + ripple;
      dC += `${i === 0 ? 'M' : 'L'}${sx.toFixed(1)} ${v.toFixed(1)}`;
    }
    qpCurve.setAttribute('d', dC);
    qpArea.setAttribute('d', `${dC}L${W} 0L0 0Z`);
    qpCursor.setAttribute('x1', x.toFixed(1));
    qpCursor.setAttribute('x2', x.toFixed(1));

    if (p < 0.015) trailPts.length = 0;
    const lastPt = trailPts[trailPts.length - 1];
    if (!lastPt || x - lastPt[0] > 4) {
      const nx = -Math.sin(yawRad) * 5;
      const ny = Math.cos(yawRad) * 5;
      trailPts.push([x, y, nx, ny]);
      if (trailPts.length > 90) trailPts.shift();
      trailL.setAttribute('points', trailPts.map(([px, py, ox, oy]) => `${(px - ox).toFixed(1)},${(py - oy).toFixed(1)}`).join(' '));
      trailR.setAttribute('points', trailPts.map(([px, py, ox, oy]) => `${(px + ox).toFixed(1)},${(py + oy).toFixed(1)}`).join(' '));
    }
  };
  m.tick(1.9);
  return m;
}

// --------------------------------------------------------------------------
// 4. DAGShift：全息 5 核异构调度与关键链
//    BGA 封装基板 + 5 核（3D 负载光柱 + 着陆环）+ 核↔L2 总线脉冲
//    + 后方垂直 5 核同步甘特与虚拟时钟墙 + 关键链（暖琥珀）高亮悬浮计算图
// --------------------------------------------------------------------------
function buildDag(host) {
  const W = 290;
  const D = 182;
  const m = shell(host, {
    world: { w: W, d: D },
    tilt: 56,
    yaw: -30,
    scale: 0.78,
    ox: 0,
    oy: 24,
  });
  const w = m.world;

  // 封装基板 + 边缘密集焊盘 + 四角定位标
  box(w, { x: 0, y: 0, w: W, d: D, h: 6, cls: 'mv-substrate' });
  plane(w, { x: 14, y: 3, w: W - 28, d: 6, z: 6.2, cls: 'mv-pins' });
  plane(w, { x: 14, y: D - 9, w: W - 28, d: 6, z: 6.2, cls: 'mv-pins' });
  plane(w, { x: 3, y: 14, w: 6, d: D - 28, z: 6.2, cls: 'mv-pins is-v' });
  plane(w, { x: W - 9, y: 14, w: 6, d: D - 28, z: 6.2, cls: 'mv-pins is-v' });

  // 硅片
  const dieX = 24;
  const dieY = 20;
  const dieW = W - 48;
  const dieD = D - 40;
  box(w, { x: dieX, y: dieY, w: dieW, d: dieD, h: 4, z: 6, cls: 'mv-die' });

  const coreW = 36;
  const coreGap = 9;
  const coreX0 = dieX + 13;
  const coreY = dieY + 8;
  const coreD = 92;
  const coreTopZ = 13;

  const coreCols = [];
  const coreRings = [];
  const buses = [];
  const cores = Array.from({ length: 5 }, (_, i) => {
    const cx = coreX0 + i * (coreW + coreGap);
    const core = box(w, {
      x: cx, y: coreY, w: coreW, d: coreD, h: 3, z: 10,
      cls: 'mv-core',
      top: `<i class="core-bar"></i><span class="core-id">C${i}</span>`,
    });
    // 3D 立体负载光柱（运行时竖起）
    const col = el('div', 'mv-col mv-core-col', w);
    box(col, { x: cx + 12, y: coreY + coreD / 2 - 6, w: 12, d: 12, h: 28, cls: 'mv-core-load' });
    coreCols.push(col);
    // 核面着陆脉冲光环
    coreRings.push(plane(w, { x: cx + coreW / 2 - 14, y: coreY + coreD / 2 - 14, w: 28, d: 28, z: coreTopZ + 0.4, cls: 'mv-core-ring' }));
    // 核 ↔ L2 数据总线脉冲条
    buses.push(plane(w, { x: cx + coreW / 2 - 1.5, y: coreY + coreD, w: 3, d: 8, z: 10.6, cls: 'mv-dag-bus' }));
    return core;
  });

  const l2Box = box(w, {
    x: coreX0, y: coreY + coreD + 8, w: 5 * coreW + 4 * coreGap, d: 24, h: 3, z: 10,
    cls: 'mv-l2',
    top: '<span class="l2-sweep"></span><b>SHARED L2 · DDR BUS</b>',
  });

  // 后方垂直 5 核同步甘特与虚拟时钟全息墙
  const levels = [[2], [0, 1, 3], [0, 2, 4], [1, 3, 4], [2]];
  const critNodes = new Set([0, 2, 5, 7, 10]);
  const critEdges = new Set(['0-2', '2-5', '5-7', '7-10']);

  let ganttBars = '';
  const gx0 = 26;
  const gSpan = W - 52;
  const segW = gSpan / levels.length;
  for (let c = 0; c < 5; c += 1) {
    const gy = 10 + (4 - c) * 12;
    ganttBars += `<line class="g-lane" x1="${gx0}" y1="${gy}" x2="${gx0 + gSpan}" y2="${gy}"/>`;
  }
  levels.forEach((cs, li) => {
    cs.forEach((ci) => {
      const gy = 10 + (4 - ci) * 12 - 3.2;
      const isCrit = (li === 0 && ci === 2) || (li === 1 && ci === 1) || (li === 2 && ci === 2) || (li === 3 && ci === 1) || (li === 4 && ci === 2);
      ganttBars += `<rect class="g-blk${isCrit ? ' is-crit' : ''}" data-lv="${li}" x="${(gx0 + li * segW + 2).toFixed(1)}" y="${gy.toFixed(1)}" width="${(segW - 5).toFixed(1)}" height="6.4" rx="1.5"/>`;
    });
  });
  const ganttWall = quad(w, 'mv-dag-gantt', W, 68,
    `translate3d(0,8px,${coreTopZ + 2}px) rotateX(90deg)`,
    `<svg viewBox="0 0 ${W} 68" aria-hidden="true">
      <rect class="g-frame" x="${gx0 - 6}" y="2" width="${gSpan + 12}" height="62" rx="3"/>
      ${ganttBars}
      <line class="g-clk" x1="${gx0}" y1="2" x2="${gx0}" y2="64"/>
    </svg>`);
  const gBlks = [...ganttWall.querySelectorAll('.g-blk')];
  const gClk = ganttWall.querySelector('.g-clk');

  // 计算图节点与边（悬浮于 z = 82）
  const graphZ = 82;
  const nodes = [];
  levels.forEach((coresOfLevel, li) => {
    coresOfLevel.forEach((ci) => {
      nodes.push({
        level: li,
        core: ci,
        crit: critNodes.has(nodes.length),
        x: coreX0 + ci * (coreW + coreGap) + coreW / 2,
        y: coreY + 12 + li * ((coreD - 24) / (levels.length - 1)),
      });
    });
  });
  const edgeIdx = [
    [0, 1], [0, 2], [0, 3],
    [1, 4], [2, 4], [2, 5], [3, 5], [3, 6],
    [4, 7], [5, 7], [5, 8], [6, 8], [6, 9],
    [7, 10], [8, 10], [9, 10],
  ];

  // 硅片四角垂直支撑柱
  [[dieX + 2, dieY + 2], [dieX + dieW - 2, dieY + 2], [dieX + 2, dieY + dieD - 2], [dieX + dieW - 2, dieY + dieD - 2]].forEach(([px, py]) => {
    const a = el('div', 'mv-anchor', w, `transform:translate3d(${px}px,${py}px,10px)`);
    el('div', 'mv-iap-pillar', a, `height:${graphZ - 10}px`);
  });

  plane(w, { x: dieX + 2, y: dieY + 2, w: dieW - 4, d: dieD - 4, z: graphZ - 0.5, cls: 'mv-graph-plate' });
  const edgeLayer = plane(w, {
    x: 0, y: 0, w: W, d: D, z: graphZ, cls: 'mv-edges',
    html: `<svg viewBox="0 0 ${W} ${D}" aria-hidden="true">
      ${edgeIdx.map(([a, b]) => {
        const p = nodes[a];
        const q = nodes[b];
        const my = (p.y + q.y) / 2;
        const isCrit = critEdges.has(`${a}-${b}`);
        return `<path class="${isCrit ? 'is-crit' : ''}" data-from="${a}" d="M${p.x} ${p.y} C ${p.x} ${my}, ${q.x} ${my}, ${q.x} ${q.y}"/>`;
      }).join('')}
    </svg>`,
  });
  const edgeEls = [...edgeLayer.querySelectorAll('path')];

  const nodeEls = nodes.map((n) => {
    const a = el('div', `mv-anchor${n.crit ? ' is-crit' : ''}`, w, `transform:translate3d(${n.x}px,${n.y}px,${graphZ}px)`);
    el('div', 'mv-beam', a, `height:${graphZ - coreTopZ}px`);
    el('div', 'mv-beam is-cross', a, `height:${graphZ - coreTopZ}px`);
    el('span', 'mv-node', a);
    return a;
  });

  const step = 0.92;
  const runTotal = levels.length * step;
  const period = runTotal + 0.55;
  m.tick = (t) => {
    const p = t % period;
    const running = Math.floor(p / step);
    const local = (p % step) / step;
    const busy = new Set();
    nodes.forEach((n, i) => {
      const isDone = n.level < running || (n.level === running && local > 0.84);
      const isRun = n.level === running && !isDone;
      nodeEls[i].classList.toggle('is-run', isRun);
      nodeEls[i].classList.toggle('is-done', isDone);
      if (isRun) busy.add(n.core);
    });
    cores.forEach((core, ci) => {
      const on = busy.has(ci);
      core.classList.toggle('is-run', on);
      buses[ci].classList.toggle('is-on', on);
      coreRings[ci].classList.toggle('is-on', on);
      const hScale = on ? 0.52 + 0.48 * Math.sin(local * Math.PI) : 0.14;
      coreCols[ci].style.transform = `translate3d(0,0,${coreTopZ}px) scale3d(1,1,${hScale.toFixed(3)})`;
      coreCols[ci].style.opacity = on ? '1' : '0.3';
    });
    l2Box.classList.toggle('is-busy', busy.size > 0);
    edgeEls.forEach((path) => {
      const from = nodes[Number(path.dataset.from)];
      path.classList.toggle('is-lit', from.level < running || (from.level === running && local > 0.84));
    });
    const clkU = clamp01(p / runTotal);
    const clkX = gx0 + clkU * gSpan;
    gClk.setAttribute('x1', clkX.toFixed(1));
    gClk.setAttribute('x2', clkX.toFixed(1));
    gBlks.forEach((blk) => {
      const lv = Number(blk.dataset.lv);
      blk.classList.toggle('is-done', lv < running);
      blk.classList.toggle('is-run', lv === running && p < runTotal);
    });
  };
  m.tick(2.35);
  return m;
}

// --------------------------------------------------------------------------
// 其他经历 · 1. AI 光配方：神经网络悬浮在 7 通道光谱 LED 阵列上方，
//    传感器 → 网络 → 7 波段光强柱 + 实时连续 SPD 光谱拟合曲线，闭环调光
// --------------------------------------------------------------------------

function netEdges(nodes, pairs) {
  return pairs.map(([a, b]) => {
    const p = nodes[a];
    const q = nodes[b];
    const my = (p.y + q.y) / 2;
    return `<path data-from="${a}" data-to="${b}" d="M${p.x} ${p.y} C ${p.x} ${my}, ${q.x} ${my}, ${q.x} ${q.y}"/>`;
  }).join('');
}

function buildLed(host) {
  const W = 304;
  const D = 176;
  const BASE = 6;
  const m = shell(host, {
    world: { w: W, d: D },
    tilt: 58,
    yaw: -28,
    scale: 0.88,
    ox: 0,
    oy: 34,
  });
  const w = m.world;

  const N = 7;
  const pitch = 35;
  const x0 = (W - (N - 1) * pitch) / 2;
  const rowY = 126;
  // 7 通道真实植物光合光谱（405/450/485/525/590/660/730 nm）低饱和冰透光学色
  const chColors = ['#c9b8ff', '#88bfff', '#8be4ff', '#9ef0d6', '#ffe2a8', '#ffb0a0', '#ff9ab8'];
  const sx = W / 2;
  const sy = 36;

  // 底座载物台：波长刻度线 + 闭环回路铜线 + 传感样本区
  let ledTraces = '';
  for (let i = 0; i < N; i += 1) {
    const cx = x0 + i * pitch;
    ledTraces += `<line class="spd-tick" x1="${cx}" y1="${D - 10}" x2="${cx}" y2="${D - 4}"/>`;
    ledTraces += `<path class="loop-line" d="M ${sx} ${sy + 14} C ${sx} ${sy + 54}, ${cx} ${rowY - 46}, ${cx} ${rowY - 12}"/>`;
  }
  box(w, {
    x: 0, y: 0, w: W, d: D, h: BASE, cls: 'mv-led-stage',
    top: `<svg viewBox="0 0 ${W} ${D}" aria-hidden="true">
      <rect class="st-frame" x="6" y="6" width="${W - 12}" height="${D - 12}" rx="4"/>
      <line class="st-rail" x1="20" y1="${rowY}" x2="${W - 20}" y2="${rowY}"/>
      ${ledTraces}
      <circle class="dish" cx="${sx}" cy="${sy}" r="22"/>
      <circle class="dish is-in" cx="${sx}" cy="${sy}" r="14"/>
      <path class="leaf" d="M ${sx} ${sy + 9} C ${sx - 10} ${sy + 4}, ${sx - 11} ${sy - 7}, ${sx - 2} ${sy - 9} C ${sx - 1} ${sy - 2}, ${sx} ${sy + 4}, ${sx} ${sy + 9} Z"/>
      <path class="leaf" d="M ${sx} ${sy + 9} C ${sx + 10} ${sy + 4}, ${sx + 11} ${sy - 7}, ${sx + 2} ${sy - 9} C ${sx + 1} ${sy - 2}, ${sx} ${sy + 4}, ${sx} ${sy + 9} Z"/>
      <line class="leaf-vein" x1="${sx}" y1="${sy + 10}" x2="${sx}" y2="${sy - 11}"/>
    </svg>`,
  });

  // 7 通道光谱 LED 芯片 + 地面光池 + 3D 发光光柱
  const bars = [];
  for (let i = 0; i < N; i += 1) {
    const cx = x0 + i * pitch;
    const ch = chColors[i];
    const pool = plane(w, { x: cx - 18, y: rowY - 18, w: 36, d: 36, z: BASE + 0.2, cls: 'mv-pool' });
    pool.style.setProperty('--ch', ch);
    const chip = box(w, { x: cx - 11, y: rowY - 11, w: 22, d: 22, h: 4, z: BASE, cls: 'mv-led-chip', top: '<i></i>' });
    chip.style.setProperty('--ch', ch);
    const col = el('div', 'mv-col', w);
    const bar = box(col, { x: cx - 5.5, y: rowY - 5.5, w: 11, d: 11, h: 68, cls: 'mv-bar' });
    bar.style.setProperty('--ch', ch);
    bars.push({ col, pool, cx });
  }

  // 垂直连续实时 SPD 光谱功率分布拟合曲线幕布（置于 LED 阵列中心线）
  const spdPane = quad(w, 'mv-led-spd', W, 82,
    `translate3d(0,${rowY}px,${BASE + 4}px) rotateX(90deg)`,
    `<svg viewBox="0 0 ${W} 82" aria-hidden="true">
      <defs>
        <linearGradient id="mv-led-grad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#c9b8ff"/>
          <stop offset="18%" stop-color="#88bfff"/>
          <stop offset="35%" stop-color="#8be4ff"/>
          <stop offset="52%" stop-color="#9ef0d6"/>
          <stop offset="68%" stop-color="#ffe2a8"/>
          <stop offset="84%" stop-color="#ffb0a0"/>
          <stop offset="100%" stop-color="#ff9ab8"/>
        </linearGradient>
      </defs>
      <path class="spd-target" d=""/>
      <path class="spd-area" d="" fill="url(#mv-led-grad)"/>
      <path class="spd-glow" d="" stroke="url(#mv-led-grad)"/>
      <path class="spd-curve" d="" stroke="url(#mv-led-grad)"/>
    </svg>`);
  const spdTarget = spdPane.querySelector('.spd-target');
  const spdArea = spdPane.querySelector('.spd-area');
  const spdGlow = spdPane.querySelector('.spd-glow');
  const spdCurve = spdPane.querySelector('.spd-curve');

  // 预绘虚线目标风味光谱（蓝光 450 + 红光 660 双峰特征）
  const targetWeights = [0.34, 0.86, 0.52, 0.28, 0.36, 0.92, 0.48];
  const spdSamples = 64;
  const evalSpd = (weights, x) => {
    let sum = 0;
    for (let i = 0; i < N; i += 1) {
      const dx = (x - bars[i].cx) / 21;
      sum += weights[i] * Math.exp(-0.5 * dx * dx);
    }
    return Math.min(72, sum * 52);
  };
  let dTgt = '';
  for (let s = 0; s <= spdSamples; s += 1) {
    const x = 14 + (s / spdSamples) * (W - 28);
    dTgt += `${s === 0 ? 'M' : 'L'}${x.toFixed(1)} ${evalSpd(targetWeights, x).toFixed(1)}`;
  }
  spdTarget.setAttribute('d', dTgt);

  // 传感器芯片与双层扩散采样波纹
  box(w, { x: sx - 10, y: sy + 18, w: 20, d: 12, h: 5, z: BASE, cls: 'mv-chip mv-sensor', top: '<span class="mv-dot"></span>' });
  plane(w, { x: sx - 26, y: sy - 26, w: 52, d: 52, z: BASE + 0.5, cls: 'mv-ripple' });

  // 悬浮神经网络层（z = 114）+ 四角支撑虚线柱
  const Z = 114;
  [[18, 12], [W - 18, 12], [18, rowY + 12], [W - 18, rowY + 12]].forEach(([px, py]) => {
    const a = el('div', 'mv-anchor', w, `transform:translate3d(${px}px,${py}px,${BASE}px)`);
    el('div', 'mv-iap-pillar', a, `height:${Z - BASE}px`);
  });

  const nodes = [];
  [-62, 0, 62].forEach((dx) => nodes.push({ x: sx + dx, y: sy, layer: 0 }));
  [-2, -1, 0, 1, 2].forEach((k) => nodes.push({ x: sx + k * 44, y: 80, layer: 1 }));
  for (let i = 0; i < N; i += 1) nodes.push({ x: x0 + i * pitch, y: rowY, layer: 2, ch: chColors[i] });
  const pairs = [];
  for (let a = 0; a < 3; a += 1) for (let b = 3; b < 8; b += 1) if (Math.abs(nodes[a].x - nodes[b].x) < 104) pairs.push([a, b]);
  for (let a = 3; a < 8; a += 1) for (let b = 8; b < 15; b += 1) if (Math.abs(nodes[a].x - nodes[b].x) < 66) pairs.push([a, b]);

  plane(w, { x: 18, y: 12, w: W - 36, d: rowY, z: Z - 0.5, cls: 'mv-graph-plate' });
  const edgeLayer = plane(w, {
    x: 0, y: 0, w: W, d: D, z: Z, cls: 'mv-edges',
    html: `<svg viewBox="0 0 ${W} ${D}" aria-hidden="true">${netEdges(nodes, pairs)}</svg>`,
  });
  const edgeEls = [...edgeLayer.querySelectorAll('path')];
  const nodeEls = nodes.map((n) => {
    const a = el('div', 'mv-anchor', w, `transform:translate3d(${n.x}px,${n.y}px,${Z}px)`);
    if (n.ch) a.style.setProperty('--ch', n.ch);
    if (n.layer === 2) {
      const bm = el('div', 'mv-ctrl-beam is-ch', a, `height:${Z - BASE - 4}px`);
      bm.style.setProperty('--ch', n.ch);
    }
    if (n.layer === 0 && n.x === sx) el('div', 'mv-ctrl-beam is-sense', a, `height:${Z - BASE - 6}px`);
    el('span', `mv-node${n.ch ? ' is-ch' : ''}`, a);
    return a;
  });

  const curWeights = new Array(N).fill(0.4);
  m.tick = (t) => {
    const phase = (t * 1.65) % 3;
    const layer = Math.floor(phase);
    nodeEls.forEach((a, i) => {
      a.classList.toggle('is-run', nodes[i].layer === layer);
      a.classList.toggle('is-done', nodes[i].layer < layer || nodes[i].layer === 2);
    });
    edgeEls.forEach((p) => {
      const fl = nodes[Number(p.dataset.from)].layer;
      p.classList.toggle('is-lit', fl === layer - 1 || fl === layer);
    });
    for (let i = 0; i < N; i += 1) {
      const mod = 0.72 + 0.28 * Math.sin(t * 0.95 - i * 0.78) * Math.cos(t * 0.35 + i * 0.4);
      const k = Math.max(0.16, Math.min(1, targetWeights[i] * mod));
      curWeights[i] = k;
      bars[i].col.style.transform = `translate3d(0,0,${BASE + 4}px) scale3d(1,1,${k.toFixed(3)})`;
      bars[i].pool.style.opacity = (0.35 + k * 0.65).toFixed(3);
    }
    let dC = '';
    for (let s = 0; s <= spdSamples; s += 1) {
      const x = 14 + (s / spdSamples) * (W - 28);
      dC += `${s === 0 ? 'M' : 'L'}${x.toFixed(1)} ${evalSpd(curWeights, x).toFixed(1)}`;
    }
    spdGlow.setAttribute('d', dC);
    spdCurve.setAttribute('d', dC);
    spdArea.setAttribute('d', `${dC}L${W - 14} 0L14 0Z`);
  };
  m.tick(1.6);
  return m;
}

// --------------------------------------------------------------------------
// 其他经历 · 2. UVO 处理的金属氧化物团簇空穴传输层：
//    精密半导体卡盘底座 + 双侧滑轨导梁 + 双灯管 UV-O₃ 准分子反射罩与光幕
//    + 分子团簇六边形晶格 & 动态 O₃ 微粒 + BHJ 活性层与探针焊盘电极依次落下
// --------------------------------------------------------------------------
function buildUvo(host) {
  const W = 252;
  const D = 150;
  const BASE = 6;
  const m = shell(host, {
    world: { w: W, d: D },
    tilt: 58,
    yaw: -32,
    scale: 0.85,
    ox: 0,
    oy: 28,
  });
  const w = m.world;

  // 精密半导体洁净卡盘（Chuck）底座
  const ckW = W + 28;
  const ckD = D + 26;
  box(w, {
    x: -14, y: -13, w: ckW, d: ckD, h: BASE, cls: 'mv-uvo-chuck',
    top: `<svg viewBox="0 0 ${ckW} ${ckD}" aria-hidden="true">
      <circle class="ck-ring" cx="${ckW / 2}" cy="${ckD / 2}" r="62"/>
      <circle class="ck-ring is-dash" cx="${ckW / 2}" cy="${ckD / 2}" r="42"/>
      <rect class="ck-well" x="14" y="13" width="${W}" height="${D}" rx="2"/>
    </svg>`,
  });

  // 双侧悬浮 UV 灯滑轨导梁与 4 根细立柱
  const LAMP_Z = 96;
  [-18, D + 15].forEach((ry) => {
    box(w, { x: -16, y: ry, w: W + 32, d: 3, h: 3, z: LAMP_Z + 2, cls: 'mv-uvo-rail' });
    [-12, W + 9].forEach((rx) => {
      box(w, { x: rx, y: ry, w: 2.8, d: 2.8, h: LAMP_Z - BASE + 2, z: BASE, cls: 'mv-uvo-post' });
    });
  });

  const stack = el('div', 'mv-stack is-js', w, `transform:translate3d(0,0,${BASE}px)`);
  const GAP = 22;

  // 四角垂直虚线对准激光柱
  [[0, 0], [W, 0], [0, D], [W, D]].forEach(([x, y]) => {
    const g = el('div', 'mv-anchor', stack, `transform:translate3d(${x}px,${y}px,4px)`);
    el('div', 'mv-iap-pillar', g, `height:${GAP * 3 + 16}px`);
  });

  const layer = (k, cls, build) => {
    const s = el('div', `mv-slab ${cls}`, stack);
    s.style.setProperty('--k', String(k));
    build(s);
    return s;
  };

  // Layer 0：ITO / 硅晶圆
  layer(0, 'is-wafer', (s) => box(s, { x: 0, y: 0, w: W, d: D, h: 6, cls: 'mv-wafer' }));

  // Layer 1：HTL 金属氧化物分子团簇（六边形晶格网络 + 渐进 UV 柔紫激活）
  let hexSvg = '';
  const rHex = 13;
  const dxHex = rHex * 1.72;
  const dyHex = rHex * 1.48;
  for (let row = 0; row * dyHex < D + rHex; row += 1) {
    for (let col = 0; col * dxHex < W + rHex; col += 1) {
      const cx = col * dxHex + (row % 2 ? dxHex / 2 : 0);
      const cy = row * dyHex;
      if (cx < 8 || cx > W - 8 || cy < 8 || cy > D - 8) continue;
      let pts = '';
      for (let v = 0; v < 6; v += 1) {
        const a = (Math.PI / 3) * v + Math.PI / 6;
        pts += `${(cx + Math.cos(a) * (rHex * 0.68)).toFixed(1)},${(cy + Math.sin(a) * (rHex * 0.68)).toFixed(1)} `;
      }
      hexSvg += `<polygon class="mox-hex" points="${pts.trim()}"/>`;
      hexSvg += `<circle class="mox-dot" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="1.4"/>`;
    }
  }
  const htl = layer(1, 'is-htl', (s) => box(s, {
    x: 0, y: 0, w: W, d: D, h: 2.5, z: 6, cls: 'mv-htl',
    top: `<i class="uv-treat"></i><svg class="mox-net" viewBox="0 0 ${W} ${D}" aria-hidden="true">${hexSvg}</svg>`,
  }));

  // Layer 2：BHJ 有机活性层（极淡给/受体双连续互穿网络波纹）
  let bhjSvg = '';
  for (let i = 0; i < 6; i += 1) {
    const yy = 16 + i * 24;
    bhjSvg += `<path class="bhj-wave" d="M 0 ${yy} Q 42 ${yy - 10}, 84 ${yy} T 168 ${yy} T 252 ${yy}"/>`;
  }
  const active = layer(2, 'is-drop', (s) => box(s, {
    x: 0, y: 0, w: W, d: D, h: 4, z: 8.5, cls: 'mv-film',
    top: `<svg class="bhj-svg" viewBox="0 0 ${W} ${D}" aria-hidden="true">${bhjSvg}</svg>`,
  }));

  // Layer 3：3 条精密蒸镀顶电极（带测试探针焊盘端头）
  const elec = layer(3, 'is-drop', (s) => {
    [16, 60, 104].forEach((y) => {
      box(s, { x: 14, y, w: W - 28, d: 30, h: 2.8, z: 12.5, cls: 'mv-electrode', top: '<span class="pad-dot"></span><span class="pad-dot is-r"></span>' });
    });
  });

  // 双灯管 UV-O₃ 准分子反射罩 + 光幕 + 扫描刃线 + O₃ 粒子
  const rig = el('div', 'mv-rig', w);
  box(rig, { x: -12, y: -18, w: 24, d: D + 36, h: 9, z: LAMP_Z, cls: 'mv-lamp' });
  box(rig, { x: -5.5, y: -12, w: 3, d: D + 24, h: 2.5, z: LAMP_Z - 2.2, cls: 'mv-uv-tube' });
  box(rig, { x: 2.5, y: -12, w: 3, d: D + 24, h: 2.5, z: LAMP_Z - 2.2, cls: 'mv-uv-tube' });
  const sheet = el('div', 'mv-uvsheet', rig);
  const edgeLine = el('div', 'mv-uv-edge', rig);
  const o3Wrap = quad(rig, 'mv-o3-pane', 52, D + 8,
    `translate3d(0,-4px,${BASE + 8.5 + GAP}px) rotateY(-90deg)`,
    `<svg viewBox="0 0 52 ${D + 8}" aria-hidden="true">
      ${Array.from({ length: 10 }, (_, i) => `<circle class="o3-dot" data-i="${i}" cx="16" cy="${(12 + i * ((D - 16) / 9)).toFixed(1)}" r="2"/>`).join('')}
    </svg>`);
  const o3Dots = [...o3Wrap.querySelectorAll('.o3-dot')];

  m.tick = (t) => {
    const p = t % 10;
    const u = seg(p, 0.5, 4.0);
    const lx = p < 0.5 ? 2 : p <= 4.0 ? 2 + u * (W - 4) : W - 2;
    const beamOn = p > 0.35 && p < 4.15 ? 1 : 0;
    const htlTop = BASE + 8.5 + GAP;
    rig.style.transform = `translate3d(${lx.toFixed(1)}px,0,0)`;
    rig.style.opacity = '1';
    rig.classList.toggle('is-lit', beamOn === 1);
    sheet.style.cssText = `width:${LAMP_Z - htlTop - 2}px;height:${D + 22}px;opacity:${beamOn};transform:translate3d(0,-11px,${htlTop}px) rotateY(-90deg)`;
    edgeLine.style.cssText = `width:4px;height:${D + 8}px;opacity:${beamOn};transform:translate3d(-2px,-4px,${htlTop + 0.6}px)`;

    o3Dots.forEach((dot, i) => {
      const v = (t * 1.4 + i * 0.27) % 1;
      dot.setAttribute('cx', (4 + v * 42).toFixed(1));
      dot.style.opacity = (Math.sin(Math.PI * v) * beamOn * 0.92).toFixed(3);
    });

    const scan = clamp01(lx / W);
    const fade = 1 - seg(p, 9.2, 9.9);
    htl.style.setProperty('--scan', scan.toFixed(3));
    htl.style.setProperty('--treat', fade.toFixed(3));
    const a = ease(seg(p, 4.35, 5.45));
    const e = ease(seg(p, 5.15, 6.25));
    active.style.setProperty('--drop', ((1 - a) * 84).toFixed(1));
    active.style.opacity = Math.min(a * 1.4, fade).toFixed(3);
    elec.style.setProperty('--drop', ((1 - e) * 84).toFixed(1));
    elec.style.opacity = Math.min(e * 1.4, fade).toFixed(3);
    stack.style.setProperty('--gap', String(GAP));
  };
  m.tick(2.6);
  return m;
}

// --------------------------------------------------------------------------
// 其他经历 · 3. 开源：社区依赖星图 → 3D 拱形光轨 → 双环旋转全息重构工作台 → 回馈
// --------------------------------------------------------------------------
function buildOss(host) {
  const W = 304;
  const D = 172;
  const BASE = 5;
  const m = shell(host, {
    world: { w: W, d: D },
    tilt: 58,
    yaw: -30,
    scale: 1.04,
    ox: 0,
    oy: 18,
  });
  const w = m.world;

  // 左侧社区：3 × 4 全息数据棱柱阵列 + 依赖拓扑连线网
  const RW = 154;
  const slot = (c, r) => ({ x: 30 + c * 47, y: 26 + r * 40 });
  const meshEdges = [];
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      const s = slot(c, r);
      if (c + 1 < 3) {
        const s2 = slot(c + 1, r);
        meshEdges.push([s.x, s.y, s2.x, s2.y, r + c]);
      }
      if (r + 1 < 4) {
        const s2 = slot(c, r + 1);
        meshEdges.push([s.x, s.y, s2.x, s2.y, r + c]);
      }
    }
  }
  const regBox = box(w, {
    x: 0, y: 0, w: RW, d: D, h: BASE, cls: 'mv-registry',
    top: `<svg class="oss-mesh" viewBox="0 0 ${RW} ${D}" aria-hidden="true">
      ${meshEdges.map(([x1, y1, x2, y2, k]) => `<line class="m-edge" data-k="${k}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`).join('')}
    </svg>`,
  });
  const regEdges = [...regBox.querySelectorAll('.m-edge')];

  const heights = [13, 20, 11, 16, 12, 18, 22, 14, 15, 19, 12, 0];
  const SRC = { c: 1, r: 1 };
  const DST = { c: 2, r: 3 };
  const pkgs = [];
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      const s = slot(c, r);
      const h = heights[r * 3 + c];
      if (c === DST.c && r === DST.r) {
        plane(w, { x: s.x - 12, y: s.y - 12, w: 24, d: 24, z: BASE + 0.3, cls: 'mv-slot' });
        continue;
      }
      pkgs.push(box(w, {
        x: s.x - 9, y: s.y - 9, w: 18, d: 18, h, z: BASE,
        cls: `mv-pkg${c === SRC.c && r === SRC.r ? ' is-src' : ''}`,
        top: '<i class="pkg-core"></i>',
      }));
    }
  }
  const dst = slot(DST.c, DST.r);
  const src = slot(SRC.c, SRC.r);
  const mine = box(w, { x: dst.x - 9, y: dst.y - 9, w: 18, d: 18, h: 24, z: BASE, cls: 'mv-pkg is-mine', top: '<i class="pkg-core"></i>' });
  const ripple = plane(w, { x: dst.x - 32, y: dst.y - 32, w: 64, d: 64, z: BASE + 0.5, cls: 'mv-ripple is-js' });

  // 右侧：精密双层阶梯全息重构工作台（双反向旋转刻度环 + 4 根投影支撑柱）
  const bench = { x: 244, y: 92 };
  box(w, { x: bench.x - 44, y: bench.y - 40, w: 88, d: 80, h: 6, cls: 'mv-bench-base' });
  box(w, { x: bench.x - 36, y: bench.y - 32, w: 72, d: 64, h: 7, z: 6, cls: 'mv-bench' });
  plane(w, { x: bench.x - 32, y: bench.y - 32, w: 64, d: 64, z: 13.4, cls: 'mv-oss-ring is-a' });
  plane(w, { x: bench.x - 22, y: bench.y - 22, w: 44, d: 44, z: 13.7, cls: 'mv-oss-ring is-b' });
  [[-26, -24], [26, -24], [-26, 24], [26, 24]].forEach(([dx, dy]) => {
    const a = el('div', 'mv-anchor', w, `transform:translate3d(${bench.x + dx}px,${bench.y + dy}px,13px)`);
    el('div', 'mv-iap-pillar', a, 'height:38px');
  });
  const frame = plane(w, { x: bench.x - 19, y: bench.y - 19, w: 38, d: 38, z: 14, cls: 'mv-scanframe' });
  const verifyRing = plane(w, { x: bench.x - 24, y: bench.y - 24, w: 48, d: 48, z: 26, cls: 'mv-oss-orbit' });

  // 3D 立体抛物线拱形光轨（精确贴合 courier 飞行拱高 58 px）
  const makeArch = (a, b, z0, cls) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
    const p = quad(w, `mv-oss-arch ${cls}`, len, 78,
      `translate3d(${a.x.toFixed(1)}px,${a.y.toFixed(1)}px,${z0}px) rotateZ(${ang.toFixed(2)}deg) rotateX(90deg)`,
      `<svg viewBox="0 0 ${len.toFixed(1)} 78" aria-hidden="true">
        <path class="a-base" d="M 0 0 Q ${(len / 2).toFixed(1)} 116 ${len.toFixed(1)} 0"/>
        <path class="a-lit" d="M 0 0 Q ${(len / 2).toFixed(1)} 116 ${len.toFixed(1)} 0"/>
      </svg>`);
    return p;
  };
  const archIn = makeArch(src, bench, 12, 'is-in');
  const archOut = makeArch(bench, dst, 12, 'is-out');

  // 被取用的那一份模块
  const courier = el('div', 'mv-anchor', w);
  const cBox = box(courier, { x: -9, y: -9, w: 18, d: 18, h: 18, cls: 'mv-pkg is-courier', top: '<i class="pkg-core"></i>' });
  const plusWrap = el('div', 'mv-col mv-plus', courier);
  box(plusWrap, { x: -6, y: -6, w: 12, d: 12, h: 7, z: 18, cls: 'mv-pkg is-plus' });

  const place = (x, y, z) => { courier.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,${z.toFixed(1)}px)`; };
  const arc = (a, b, za, zb, u) => {
    const k = ease(u);
    place(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, za + (zb - za) * k + Math.sin(Math.PI * k) * 58);
  };

  m.tick = (t) => {
    const p = t % 9;
    const tuned = p > 3.2 && p < 5.9;
    cBox.classList.toggle('is-tuned', tuned);
    plusWrap.style.transform = tuned ? 'none' : 'translate3d(0,0,28px)';
    plusWrap.style.opacity = tuned ? '1' : '0';
    courier.style.opacity = p > 0.65 && p < 5.9 ? '1' : '0';
    archIn.classList.toggle('is-lit', p > 0.65 && p < 2.35);
    archOut.classList.toggle('is-lit', p > 4.25 && p < 5.95);
    if (p < 0.8) place(src.x, src.y, BASE);
    else if (p < 2.2) arc(src, bench, BASE, 13, seg(p, 0.8, 2.2));
    else if (p < 4.4) place(bench.x, bench.y, 13);
    else arc(bench, dst, 13, BASE, seg(p, 4.4, 5.8));
    // 工作台扫描框与旋转校验环
    const s = seg(p, 2.25, 4.25);
    const scanning = s > 0 && s < 1;
    frame.style.opacity = scanning ? '1' : '0';
    frame.style.transform = `translate3d(${bench.x - 19}px,${bench.y - 19}px,${(14 + Math.sin(Math.PI * 2 * s) ** 2 * 28).toFixed(1)}px)`;
    verifyRing.style.opacity = scanning ? '0.9' : '0.18';
    verifyRing.classList.toggle('is-on', scanning);
    // 发布回馈与依赖星图连线点亮
    const pub = p > 5.8 && p < 8.6;
    mine.classList.toggle('is-on', pub);
    const r = seg(p, 5.8, 7.6);
    ripple.style.opacity = pub ? (1 - r).toFixed(3) : '0';
    ripple.style.setProperty('--r', (0.3 + r * 1.4).toFixed(3));
    pkgs.forEach((g, i) => g.classList.toggle('is-ping', pub && r > 0.16 + ((10 - i) % 4) * 0.12 && r < 0.56 + ((10 - i) % 4) * 0.12));
    regEdges.forEach((line) => {
      const k = Number(line.dataset.k);
      const dist = (5 - k) * 0.12;
      line.classList.toggle('is-lit', pub && r > dist && r < dist + 0.5);
    });
  };
  m.tick(3.5);
  return m;
}

// --------------------------------------------------------------------------
// 5. 智能温室多物理场耦合（COMSOL 6.3 + MATLAB LiveLink）：
//    6.0 × 3.5 m 单跨人字顶温室立体骨架 + 近顶加密 FEM 有限元网格 +
//    左冷右热双涡旋流线 + 低进高排风束 + 悬浮光谱亲水膜与夜空长波辐射波纹
// --------------------------------------------------------------------------
function buildGreenhouse(host) {
  const W = 240;
  const D = 126;
  const BASE = 8;
  const HE = 76;
  const HR = 112;
  const HALF = W / 2;
  const DH = HR - HE;
  const slopeLen = Math.hypot(HALF, DH);
  const slopeAng = (Math.atan2(DH, HALF) * 180) / Math.PI;
  const roofZ = (x) => HE + (1 - Math.abs(x - HALF) / HALF) * DH;

  const m = shell(host, {
    world: { w: W, d: D },
    tilt: 60,
    yaw: -28,
    scale: 0.82,
    ox: 0,
    oy: 34,
  });
  const w = m.world;

  // 旋转平面辅助：transform-origin 固定在 (0, 0)
  const pane = (cls, width, height, transform, html = '') => {
    const node = el('div', `mv-gh-pane ${cls}`, w,
      `width:${width.toFixed(2)}px;height:${height.toFixed(2)}px;transform:${transform}`);
    if (html) node.innerHTML = html;
    return node;
  };

  // 底座与地表热湿源（293.15 K 等效栽培基底，左冷右暖微渐变 + 标尺）
  const baseW = W + 28;
  const baseD = D + 24;
  let bedLines = '';
  for (let i = 1; i <= 4; i += 1) {
    const by = 12 + (D / 5) * i;
    bedLines += `<line class="bed" x1="26" y1="${by.toFixed(1)}" x2="${baseW - 26}" y2="${by.toFixed(1)}"/>`;
  }
  box(w, {
    x: -14, y: -12, w: baseW, d: baseD, h: BASE, cls: 'mv-gh-base',
    top: `<svg viewBox="0 0 ${baseW} ${baseD}" aria-hidden="true">
      <defs>
        <linearGradient id="mv-gh-soil" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#8fd0ff" stop-opacity="0.22"/>
          <stop offset="0.45" stop-color="#d6e9ff" stop-opacity="0.1"/>
          <stop offset="1" stop-color="#ffcca0" stop-opacity="0.22"/>
        </linearGradient>
      </defs>
      <rect x="14" y="12" width="${W}" height="${D}" fill="url(#mv-gh-soil)" class="footprint"/>
      ${bedLines}
      <line class="scale-line" x1="14" y1="${baseD - 4}" x2="${baseW - 14}" y2="${baseD - 4}"/>
    </svg>`,
  });

  // 构造近屋面与近进排风口加密的 FEM 非均匀三角网格
  const xs = [0, 18, 42, 76, 120, 164, 198, 222, 240];
  const fracs = [0, 0.24, 0.52, 0.78, 1];
  const grid = xs.map((x) => {
    const top = roofZ(x);
    return fracs.map((f) => [x, top * f]);
  });
  let meshLines = '';
  for (let i = 0; i < xs.length; i += 1) {
    for (let j = 0; j < fracs.length; j += 1) {
      const [x0, z0] = grid[i][j];
      if (i + 1 < xs.length) {
        const [x1, z1] = grid[i + 1][j];
        meshLines += `<line x1="${x0.toFixed(1)}" y1="${z0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${z1.toFixed(1)}"/>`;
      }
      if (j + 1 < fracs.length) {
        const [x2, z2] = grid[i][j + 1];
        meshLines += `<line x1="${x0.toFixed(1)}" y1="${z0.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${z2.toFixed(1)}"/>`;
      }
      if (i + 1 < xs.length && j + 1 < fracs.length) {
        if ((i + j) % 2 === 0) {
          const [x3, z3] = grid[i + 1][j + 1];
          meshLines += `<line x1="${x0.toFixed(1)}" y1="${z0.toFixed(1)}" x2="${x3.toFixed(1)}" y2="${z3.toFixed(1)}"/>`;
        } else {
          const [x1, z1] = grid[i + 1][j];
          const [x2, z2] = grid[i][j + 1];
          meshLines += `<line x1="${x1.toFixed(1)}" y1="${z1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${z2.toFixed(1)}"/>`;
        }
      }
    }
  }

  // 双涡旋耦合流线（rotateX(90deg) 下 SVG 的 +y 即世界 +z 向上）
  const vortexPaths = `
    <path class="flow cold base" d="M 16 20 C 38 10, 96 10, 108 32 C 118 54, 106 86, 74 82 C 36 76, 10 52, 16 20 Z"/>
    <path class="flow cold base" d="M 38 30 C 56 22, 86 24, 92 40 C 98 56, 86 68, 66 64 C 46 60, 30 44, 38 30 Z"/>
    <path class="flow warm base" d="M 132 32 C 142 12, 200 10, 218 28 C 232 46, 224 72, 192 80 C 154 90, 124 62, 132 32 Z"/>
    <path class="flow warm base" d="M 152 38 C 160 24, 192 22, 202 38 C 210 52, 196 66, 176 64 C 156 62, 146 50, 152 38 Z"/>
    <path class="flow cold pulse" d="M 16 20 C 38 10, 96 10, 108 32 C 118 54, 106 86, 74 82 C 36 76, 10 52, 16 20 Z"/>
    <path class="flow cold pulse d2" d="M 38 30 C 56 22, 86 24, 92 40 C 98 56, 86 68, 66 64 C 46 60, 30 44, 38 30 Z"/>
    <path class="flow warm pulse rev" d="M 132 32 C 142 12, 200 10, 218 28 C 232 46, 224 72, 192 80 C 154 90, 124 62, 132 32 Z"/>
    <path class="flow warm pulse rev d2" d="M 152 38 C 160 24, 192 22, 202 38 C 210 52, 196 66, 176 64 C 156 62, 146 50, 152 38 Z"/>
    <path class="flow jet pulse" d="M -30 16 C -6 16, 10 14, 48 13 C 88 12, 114 20, 120 56 C 125 84, 118 96, 120 102"/>
    <path class="flow jet pulse d2" d="M -30 24 C -2 24, 18 20, 56 18 C 96 16, 122 26, 128 62 C 134 86, 166 90, 198 74 C 220 63, 238 56, 272 56"/>
  `;

  const outlinePts = `0,0 ${W},0 ${W},${HE} ${HALF},${HR} 0,${HE}`;

  // 三层垂直物理场切片：主切片居中（网格 + 温度晕 + 双涡旋），前后辅切片增强立体体积
  [0.24, 0.76].forEach((fy) => {
    pane('mv-gh-slice is-sub', W, HR,
      `translate3d(0,${(D * fy).toFixed(1)}px,${BASE}px) rotateX(90deg)`,
      `<svg viewBox="0 0 ${W} ${HR}" aria-hidden="true">${vortexPaths}</svg>`);
  });

  pane('mv-gh-slice is-main', W, HR,
    `translate3d(0,${(D * 0.5).toFixed(1)}px,${BASE}px) rotateX(90deg)`,
    `<svg viewBox="0 0 ${W} ${HR}" aria-hidden="true">
      <defs>
        <clipPath id="mv-gh-clip"><polygon points="${outlinePts}"/></clipPath>
        <radialGradient id="mv-gh-cold" cx="0.24" cy="0.34" r="0.56">
          <stop offset="0" stop-color="#86ccff" stop-opacity="0.28"/>
          <stop offset="1" stop-color="#86ccff" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="mv-gh-warm" cx="0.72" cy="0.4" r="0.58">
          <stop offset="0" stop-color="#ffcaa0" stop-opacity="0.22"/>
          <stop offset="1" stop-color="#ffcaa0" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <g clip-path="url(#mv-gh-clip)">
        <rect x="0" y="0" width="${W}" height="${HR}" fill="url(#mv-gh-cold)"/>
        <rect x="0" y="0" width="${W}" height="${HR}" fill="url(#mv-gh-warm)"/>
        <g class="fem-mesh">${meshLines}</g>
      </g>
      <g class="jets-ext">
        <path class="flow cold pulse" d="M -34 12 L 2 14"/>
        <path class="flow cold pulse d2" d="M -34 20 L 2 20"/>
        <path class="flow cold pulse" d="M -34 28 L 2 26"/>
        <path class="flow warm pulse" d="M ${W - 2} 50 L ${W + 34} 50"/>
        <path class="flow warm pulse d2" d="M ${W - 2} 56 L ${W + 34} 56"/>
        <path class="flow warm pulse" d="M ${W - 2} 62 L ${W + 34} 62"/>
      </g>
      ${vortexPaths}
      <polygon class="truss-mid" points="${outlinePts}"/>
    </svg>`);

  // 屋脊上方：夜空长波辐射能量平衡波纹（ε_LW σ (T_sky⁴ - T⁴)）
  const radWrap = pane('mv-gh-rad', W, 56,
    `translate3d(0,${(D * 0.5).toFixed(1)}px,${BASE + HR + 2}px) rotateX(90deg)`,
    `<svg viewBox="0 0 ${W} 56" aria-hidden="true">
      <path class="rad-wave" d="M 74 8 Q 120 26 166 8"/>
      <path class="rad-wave" d="M 56 8 Q 120 34 184 8"/>
      <path class="rad-wave" d="M 38 8 Q 120 42 202 8"/>
    </svg>`);
  const radWaves = [...radWrap.querySelectorAll('.rad-wave')];

  // 前 / 后山墙（人字桁架 + 清透玻璃）
  const gableSvg = (isFront) => `<svg viewBox="0 0 ${W} ${HR}" aria-hidden="true">
    <polygon class="gable-fill${isFront ? ' is-front' : ''}" points="${outlinePts}"/>
    <line class="truss" x1="0" y1="${HE}" x2="${W}" y2="${HE}"/>
    <line class="truss" x1="${HALF}" y1="${HE}" x2="${HALF}" y2="${HR}"/>
    <line class="truss is-thin" x1="60" y1="0" x2="60" y2="${HE}"/>
    <line class="truss is-thin" x1="180" y1="0" x2="180" y2="${HE}"/>
    <line class="truss is-thin" x1="60" y1="${HE}" x2="${HALF}" y2="${HR}"/>
    <line class="truss is-thin" x1="180" y1="${HE}" x2="${HALF}" y2="${HR}"/>
    <polygon class="frame" points="${outlinePts}"/>
  </svg>`;
  pane('mv-gh-gable is-back', W, HR, `translate3d(0,0,${BASE}px) rotateX(90deg)`, gableSvg(false));
  pane('mv-gh-gable is-front', W, HR, `translate3d(0,${D}px,${BASE}px) rotateX(90deg)`, gableSvg(true));

  // 左右侧壁玻璃：左壁低进风口 (z = 12..28)，右壁高排风口 (z = 48..64)
  const wallSvg = (z0, z1, cls) => `<svg viewBox="0 0 ${HE} ${D}" aria-hidden="true">
    <rect class="wall-fill" x="0" y="0" width="${HE}" height="${D}"/>
    <line class="truss is-thin" x1="0" y1="${(D * 0.5).toFixed(1)}" x2="${HE}" y2="${(D * 0.5).toFixed(1)}"/>
    <rect class="vent ${cls}" x="${z0}" y="28" width="${z1 - z0}" height="${D - 56}" rx="1.5"/>
    <line class="vent-slat ${cls}" x1="${(z0 + 5.3).toFixed(1)}" y1="28" x2="${(z0 + 5.3).toFixed(1)}" y2="${D - 28}"/>
    <line class="vent-slat ${cls}" x1="${(z0 + 10.6).toFixed(1)}" y1="28" x2="${(z0 + 10.6).toFixed(1)}" y2="${D - 28}"/>
  </svg>`;
  pane('mv-gh-wall', HE, D, `translate3d(0,0,${BASE}px) rotateY(-90deg)`, wallSvg(12, 28, 'is-in'));
  pane('mv-gh-wall', HE, D, `translate3d(${W}px,0,${BASE}px) rotateY(-90deg)`, wallSvg(48, 64, 'is-out'));

  // 立体细立柱与檐口 / 屋脊纵梁
  [0, W - 2.6].forEach((px) => {
    [0, D / 2 - 1.3, D - 2.6].forEach((py) => {
      box(w, { x: px, y: py, w: 2.6, d: 2.6, h: HE, z: BASE, cls: 'mv-gh-beam' });
    });
    box(w, { x: px, y: 0, w: 2.6, d: D, h: 2.4, z: BASE + HE - 2, cls: 'mv-gh-beam' });
  });
  box(w, { x: HALF - 1.4, y: 0, w: 2.8, d: D, h: 2.6, z: BASE + HR - 1.5, cls: 'mv-gh-beam is-ridge' });

  // 双坡屋面玻璃（带细檩条与内侧结露呼吸露滴）
  const purlins = [0.25, 0.5, 0.75].map(
    (k) => `<line class="purlin" x1="${(slopeLen * k).toFixed(1)}" y1="0" x2="${(slopeLen * k).toFixed(1)}" y2="${D}"/>`
  ).join('') + `<line class="purlin is-main" x1="0" y1="${(D * 0.5).toFixed(1)}" x2="${slopeLen.toFixed(1)}" y2="${(D * 0.5).toFixed(1)}"/>`;

  const makeDrops = (coords) => coords.map(
    ([u, v], idx) => `<circle class="dew" data-idx="${idx}" cx="${(slopeLen * u).toFixed(1)}" cy="${(D * v).toFixed(1)}" r="2.2"/>`
  ).join('');

  const leftDrops = [[0.18, 0.22], [0.42, 0.34], [0.68, 0.18], [0.3, 0.66], [0.58, 0.78], [0.82, 0.58], [0.22, 0.86]];
  const rightDrops = [[0.2, 0.28], [0.48, 0.18], [0.76, 0.32], [0.34, 0.72], [0.64, 0.64], [0.84, 0.82], [0.52, 0.86]];

  const roofL = pane('mv-gh-roof', slopeLen, D,
    `translate3d(0,0,${BASE + HE}px) rotateY(${(-slopeAng).toFixed(3)}deg)`,
    `<svg viewBox="0 0 ${slopeLen.toFixed(1)} ${D}" aria-hidden="true">${purlins}<g>${makeDrops(leftDrops)}</g></svg>`);
  const roofR = pane('mv-gh-roof', slopeLen, D,
    `translate3d(${HALF}px,0,${BASE + HR}px) rotateY(${slopeAng.toFixed(3)}deg)`,
    `<svg viewBox="0 0 ${slopeLen.toFixed(1)} ${D}" aria-hidden="true">${purlins}<g>${makeDrops(rightDrops)}</g></svg>`);

  // 微悬浮光谱亲水膜覆层（高出屋面 5 px，周期脉冲点亮表示低发射率镀膜）
  const coatL = pane('mv-gh-coat', slopeLen, D,
    `translate3d(0,0,${BASE + HE + 5}px) rotateY(${(-slopeAng).toFixed(3)}deg)`);
  const coatR = pane('mv-gh-coat', slopeLen, D,
    `translate3d(${HALF}px,0,${BASE + HR + 5}px) rotateY(${slopeAng.toFixed(3)}deg)`);

  const dewEls = [...roofL.querySelectorAll('.dew'), ...roofR.querySelectorAll('.dew')];

  m.tick = (t) => {
    // 8.4 s 周期：亲水膜脉冲扫过（0.25 → 0.75），同时屋面露滴亮度温和收敛、长波辐射略降
    const p = (t % 8.4) / 8.4;
    const coatLevel = ease(seg(p, 0.12, 0.36)) * (1 - ease(seg(p, 0.68, 0.92)));
    const lift = 3.5 + coatLevel * 4.5;
    coatL.style.transform = `translate3d(0,0,${(BASE + HE + lift).toFixed(2)}px) rotateY(${(-slopeAng).toFixed(3)}deg)`;
    coatR.style.transform = `translate3d(${HALF}px,0,${(BASE + HR + lift).toFixed(2)}px) rotateY(${slopeAng.toFixed(3)}deg)`;
    coatL.style.opacity = (0.16 + coatLevel * 0.84).toFixed(3);
    coatR.style.opacity = (0.16 + coatLevel * 0.84).toFixed(3);

    dewEls.forEach((dot, i) => {
      const pulse = 0.55 + 0.45 * Math.sin(t * 2.1 + i * 1.13);
      const damp = 1 - coatLevel * 0.58;
      dot.style.opacity = (pulse * damp * 0.95).toFixed(3);
      dot.setAttribute('r', (1.4 + pulse * damp * 1.35).toFixed(2));
    });

    radWaves.forEach((wave, i) => {
      const u = (t * 0.38 + i / radWaves.length) % 1;
      const alpha = Math.sin(Math.PI * u) * (0.62 - coatLevel * 0.24);
      wave.style.opacity = alpha.toFixed(3);
      wave.style.transform = `translateY(${(u * 26).toFixed(1)}px)`;
    });
  };
  m.tick(2.4);
  return m;
}

// --------------------------------------------------------------------------
// 6. TMM 半透明 OPV 23 层非周期光子晶体（Nature Communications 2025 复现）：
//    Glass / ITO / SAM / Active (60 nm) / PFN-Br / Ag (11 nm) +
//    17 层真实渐宽比例 LiF/TeO₂ ABPF 透明薄片阵列；
//    实时求解 VIS 可见光透射波、NIR 700–900 nm 阻带指数衰减波与反射驻波
// --------------------------------------------------------------------------
function buildTmm(host) {
  const W = 300;
  const D = 108;
  const BASE = 6;
  const SY = 16;
  const SD = 76;
  const SZ = 13;
  const SH = 72;

  const m = shell(host, {
    world: { w: W, d: D },
    tilt: 58,
    yaw: -26,
    scale: 0.92,
    ox: 0,
    oy: 25,
  });
  const w = m.world;

  const pane = (cls, width, height, transform, html = '') => {
    const node = el('div', `mv-tmm-pane ${cls}`, w,
      `width:${width.toFixed(2)}px;height:${height.toFixed(2)}px;transform:${transform}`);
    if (html) node.innerHTML = html;
    return node;
  };

  // 17 层真实非周期 LiF / TeO₂ 厚度数组（nm，来自 build_stack.m）
  const abpfNm = [
    145.9, 89.9, 149.2, 93.7, 150.3, 93.8, 150.3, 93.9,
    151.2, 94.7, 152.1, 96.3, 154.4, 99.7, 162.8, 106.5, 84.3,
  ];
  const abpfStart = 98;
  const nmScale = 0.0815;
  let cursor = abpfStart;
  const abpfLayers = abpfNm.map((nm, i) => {
    const x = cursor;
    cursor += nm * nmScale;
    return { x, nm, mat: i % 2 === 0 ? 'lif' : 'teo2', idx: i };
  });

  // 光学载物台（顶面标尺刻度 + 中央光轴槽 + 各层投影光条）
  let stageTicks = '';
  for (let x = 14; x <= W - 14; x += 12) {
    const len = x % 48 === 2 ? 5 : 2.5;
    stageTicks += `<line class="tick" x1="${x}" y1="${D - 10}" x2="${x}" y2="${D - 10 + len}"/>`;
  }
  let shadows = '';
  const addShadow = (x, width, cls) => {
    shadows += `<rect class="sh-bar ${cls}" x="${x.toFixed(1)}" y="${SY + 4}" width="${width.toFixed(1)}" height="${SD - 8}" rx="1"/>`;
  };
  addShadow(32, 6, 'is-glass');
  addShadow(46, 1.8, 'is-ito');
  addShadow(53, 1, 'is-iface');
  addShadow(60, 7, 'is-active');
  addShadow(74, 1, 'is-iface');
  addShadow(82, 2.6, 'is-ag');
  abpfLayers.forEach((l) => addShadow(l.x - 0.6, l.mat === 'teo2' ? 1.8 : 1.1, `is-${l.mat}`));

  box(w, {
    x: 0, y: 0, w: W, d: D, h: BASE, cls: 'mv-tmm-stage',
    top: `<svg viewBox="0 0 ${W} ${D}" aria-hidden="true">
      <line class="axis" x1="8" y1="${D / 2}" x2="${W - 8}" y2="${D / 2}"/>
      <rect class="rail-line" x="22" y="${SY - 2}" width="${W - 44}" height="1.2"/>
      <rect class="rail-line" x="22" y="${SY + SD + 0.8}" width="${W - 44}" height="1.2"/>
      ${shadows}
      ${stageTicks}
    </svg>`,
  });

  // 1–6. 基底与半透明 OPV 核心器件（关键层用立体 box 呈现厚度与实体纵深）
  box(w, { x: 32, y: SY, w: 6, d: SD, h: SH, z: SZ, cls: 'mv-tmm-glass' });
  pane('mv-tmm-sheet is-ito', SH, SD, `translate3d(46px,${SY}px,${SZ}px) rotateY(-90deg)`);
  pane('mv-tmm-sheet is-iface', SH, SD, `translate3d(53px,${SY}px,${SZ}px) rotateY(-90deg)`);
  const activeBox = box(w, { x: 60, y: SY, w: 7, d: SD, h: SH, z: SZ, cls: 'mv-tmm-active' });
  pane('mv-tmm-sheet is-iface', SH, SD, `translate3d(74px,${SY}px,${SZ}px) rotateY(-90deg)`);
  box(w, { x: 82, y: SY, w: 2.6, d: SD, h: SH, z: SZ, cls: 'mv-tmm-ag' });

  // 7–23. 17 层非周期 LiF / TeO₂ ABPF 透明晶体薄片阵列
  const sheetEls = abpfLayers.map((l) => pane(
    `mv-tmm-sheet is-${l.mat}`,
    SH,
    SD,
    `translate3d(${l.x.toFixed(2)}px,${SY}px,${SZ}px) rotateY(-90deg)`
  ));

  // 中央光轴垂直波场切片：VIS 透射行波 + NIR 阻带指数衰减波 + 反射驻波
  const padX = 20;
  const waveW = W + padX * 2;
  const wavePane = pane('mv-tmm-waves', waveW, SH,
    `translate3d(${-padX}px,${D / 2}px,${SZ}px) rotateX(90deg)`,
    `<svg viewBox="0 0 ${waveW} ${SH}" aria-hidden="true">
      <defs>
        <radialGradient id="mv-tmm-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stop-color="#d6c4ff" stop-opacity="0.55"/>
          <stop offset="0.6" stop-color="#8fc8ff" stop-opacity="0.18"/>
          <stop offset="1" stop-color="#8fc8ff" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <ellipse class="active-glow" cx="${63.5 + padX}" cy="${SH / 2}" rx="18" ry="26" fill="url(#mv-tmm-glow)"/>
      <line class="opt-axis" x1="4" y1="49" x2="${waveW - 8}" y2="49"/>
      <line class="opt-axis is-nir" x1="4" y1="24" x2="210" y2="24"/>
      <path class="wave-vis-glow" d=""/>
      <path class="wave-vis" d=""/>
      <path class="wave-nir-env" d=""/>
      <path class="wave-nir-glow" d=""/>
      <path class="wave-nir" d=""/>
      <path class="wave-nir-ref" d=""/>
      <path class="arrow-vis" d="M 10 49 L 22 49 M 18 45.5 L 22.5 49 L 18 52.5"/>
      <path class="arrow-vis" d="M ${waveW - 24} 49 L ${waveW - 8} 49 M ${waveW - 12.5} 45.5 L ${waveW - 8} 49 L ${waveW - 12.5} 52.5"/>
      <path class="arrow-nir" d="M 10 24 L 22 24 M 18 20.5 L 22.5 24 L 18 27.5"/>
      <path class="arrow-nir is-ref" d="M 116 14 L 96 14 M 100.5 10.5 L 96 14 L 100.5 17.5"/>
    </svg>`);

  const visPath = wavePane.querySelector('.wave-vis');
  const visGlow = wavePane.querySelector('.wave-vis-glow');
  const nirGlow = wavePane.querySelector('.wave-nir-glow');
  const nirPath = wavePane.querySelector('.wave-nir');
  const nirEnv = wavePane.querySelector('.wave-nir-env');
  const nirRef = wavePane.querySelector('.wave-nir-ref');
  const activeGlow = wavePane.querySelector('.active-glow');

  // 采样点与静态 Bragg 阻带衰减包络预先构建，避免每帧重复计算
  const N = 84;
  const sampleX = Array.from({ length: N }, (_, i) => -14 + (i / (N - 1)) * (W + 24));
  const visY0 = 49;
  const nirY0 = 24;
  const kVis = (Math.PI * 2) / 26;
  const kNir = (Math.PI * 2) / 40;
  let dEnvTop = '';
  let dEnvBot = '';
  for (let i = 0; i < N; i += 1) {
    const x = sampleX[i];
    if (x >= abpfStart - 4 && x <= 250) {
      const sx = (x + padX).toFixed(1);
      const amp = 9.2 * Math.exp(-Math.max(0, x - abpfStart) / 36);
      dEnvTop += `${dEnvTop ? 'L' : 'M'}${sx} ${(nirY0 - amp).toFixed(1)}`;
      dEnvBot = `L${sx} ${(nirY0 + amp).toFixed(1)}${dEnvBot}`;
    }
  }
  nirEnv.setAttribute('d', `${dEnvTop}${dEnvBot}Z`);

  m.tick = (t) => {
    const omegaVis = t * 5.2;
    const omegaNir = t * 3.8;
    let dVis = '';
    let dNir = '';
    let dRef = '';

    for (let i = 0; i < N; i += 1) {
      const x = sampleX[i];
      const sx = (x + padX).toFixed(1);

      // VIS：穿透 Active 与 Ag 后温和衰减，畅通穿透 17 层 ABPF
      const attVis = x < 60 ? 1 : x < 86 ? 1 - ((x - 60) / 26) * 0.34 : 0.66 - Math.max(0, x - 98) * 0.0005;
      const yv = visY0 + Math.sin(x * kVis - omegaVis) * 9.8 * Math.max(0.56, attVis);
      dVis += `${i === 0 ? 'M' : 'L'}${sx} ${yv.toFixed(1)}`;

      // NIR：进入 ABPF (x >= 98) 后按 Bragg 阻带指数衰减，并在活性层附近与反射波叠加成驻波
      const decay = x <= abpfStart ? 1 : Math.exp(-(x - abpfStart) / 36);
      const fwd = Math.sin(x * kNir - omegaNir) * 8.6 * decay;
      const bwdMask = x <= 116 ? (x < 60 ? 0.42 + 0.5 * clamp01((x - 10) / 50) : 0.92) : Math.exp(-(x - 116) / 14) * 0.92;
      const bwd = Math.sin(-x * kNir - omegaNir + 1.4) * 6.8 * bwdMask;
      const yn = nirY0 + fwd + (x >= 40 && x <= 112 ? bwd * 0.55 : 0);
      dNir += `${i === 0 ? 'M' : 'L'}${sx} ${yn.toFixed(1)}`;

      if (x >= 44 && x <= 122) {
        const yr = nirY0 + bwd * 0.85;
        dRef += `${dRef ? 'L' : 'M'}${sx} ${yr.toFixed(1)}`;
      }
    }

    visPath.setAttribute('d', dVis);
    visGlow.setAttribute('d', dVis);
    nirGlow.setAttribute('d', dNir);
    nirPath.setAttribute('d', dNir);
    nirRef.setAttribute('d', dRef);

    // 活性层随驻波共振呼吸，ABPF 前若干层依次响应倏逝场穿透深度
    const absPulse = 0.55 + 0.45 * Math.sin(t * 2.6);
    activeBox.style.setProperty('--abs', absPulse.toFixed(3));
    activeGlow.style.opacity = (0.45 + absPulse * 0.55).toFixed(3);
    sheetEls.forEach((sheet, i) => {
      const depth = Math.exp(-i / 6.5);
      const wave = 0.5 + 0.5 * Math.sin(t * 3.8 - i * 0.55);
      sheet.style.setProperty('--res', (depth * wave).toFixed(3));
    });
  };
  m.tick(1.5);
  return m;
}

const BUILDERS = {
  iap: buildIap,
  svg: buildSvg,
  adas: buildAdas,
  dag: buildDag,
  greenhouse: buildGreenhouse,
  tmm: buildTmm,
  led: buildLed,
  uvo: buildUvo,
  oss: buildOss,
};

// --------------------------------------------------------------------------
// 控制器：只渲染当前可见项目的模型；鼠标在模型上时跟随转动；
// 点击模型放大到屏幕中央（FLIP 过渡），再次点击 / 滚轮 / Esc 退出
// --------------------------------------------------------------------------
export function initModels({ onZoomChange } = {}) {
  const models = [...document.querySelectorAll('[data-model]')].map((host) => {
    const build = BUILDERS[host.dataset.model];
    if (!build) return null;
    const m = build(host);
    m.host = host;
    m.yaw = m.baseYaw;
    m.tilt = m.baseTilt;
    m.targetYaw = m.baseYaw;
    m.targetTilt = m.baseTilt;
    m.hovering = false;

    if (finePointer && !reducedMotion) {
      host.addEventListener('pointermove', (e) => {
        const r = host.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width - 0.5;
        const ny = (e.clientY - r.top) / r.height - 0.5;
        m.hovering = true;
        m.targetYaw = m.baseYaw + nx * 70;
        m.targetTilt = Math.max(36, Math.min(72, m.baseTilt + ny * 26));
      });
      host.addEventListener('pointerleave', () => {
        m.hovering = false;
        m.targetTilt = m.baseTilt;
      });
    }
    return m;
  }).filter(Boolean);

  // 按容器尺寸自适应缩放（设计基准 440 × 210）
  function fit(m) {
    const width = m.host.clientWidth;
    const height = m.host.clientHeight;
    if (width > 0 && height > 0) {
      m.host.style.setProperty('--fit', Math.min(3, width / 440, height / 210).toFixed(3));
    }
  }
  models.forEach(fit);
  window.addEventListener('resize', () => models.forEach(fit));

  let active = null;
  let running = false;
  let raf = 0;
  let lastTick = 0;
  const t0 = performance.now();

  function frame(now) {
    if (!running || !active) return;
    const t = (now - t0) / 1000;
    const m = active;
    if (!m.hovering) m.targetYaw = m.baseYaw + Math.sin(t * 0.35) * 14;
    m.yaw += (m.targetYaw - m.yaw) * 0.08;
    m.tilt += (m.targetTilt - m.tilt) * 0.08;
    m.scene.style.setProperty('--tz', `${m.yaw.toFixed(2)}deg`);
    m.scene.style.setProperty('--tx', `${m.tilt.toFixed(2)}deg`);
    // SVG 路径与 DOM 状态节流至 ~30 fps，3D 视角微转仍保持满帧跟手
    if (m.tick && now - lastTick >= 33) {
      lastTick = now;
      m.tick(t);
    }
    raf = requestAnimationFrame(frame);
  }

  function setActive(host, visible) {
    models.forEach((m) => m.host.classList.toggle('is-live', m.host === host && visible));
    active = models.find((m) => m.host === host) || null;
    lastTick = 0;
    const shouldRun = Boolean(active) && visible && !reducedMotion;
    if (shouldRun && !running) {
      running = true;
      raf = requestAnimationFrame(frame);
    } else if (!shouldRun) {
      running = false;
      cancelAnimationFrame(raf);
    }
  }

  // ---------------- 放大查看 ----------------
  const overlay = el('div', 'mv-zoom', document.body);
  overlay.hidden = true;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', '模型放大查看');
  const zoomTip = el('span', 'mv-zoom-tip', overlay);
  zoomTip.textContent = '点击或滚动退出';

  let zoomed = null;
  let placeholder = null;
  let animating = false;
  const zoomDuration = reducedMotion ? 0 : 520;

  function flip(node, from, to, done) {
    node.style.transformOrigin = '0 0';
    node.style.transition = 'none';
    node.style.transform = `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`;
    node.getBoundingClientRect();
    node.style.transition = `transform ${zoomDuration}ms cubic-bezier(0.22, 1, 0.36, 1)`;
    node.style.transform = 'none';
    setTimeout(() => {
      node.style.transition = '';
      node.style.transform = '';
      node.style.transformOrigin = '';
      done();
    }, zoomDuration + 20);
  }

  function openZoom(m) {
    if (zoomed || animating) return;
    animating = true;
    zoomed = m;
    const from = m.host.getBoundingClientRect();
    placeholder = document.createElement('div');
    placeholder.className = 'model-view-ph';
    placeholder.style.height = `${from.height}px`;
    m.host.replaceWith(placeholder);
    overlay.hidden = false;
    overlay.appendChild(m.host);
    m.host.classList.add('is-zoomed');
    document.body.classList.add('model-zoom-open');
    if (onZoomChange) onZoomChange(true);
    fit(m);
    requestAnimationFrame(() => overlay.classList.add('open'));
    const to = m.host.getBoundingClientRect();
    flip(m.host, from, to, () => { animating = false; });
  }

  function closeZoom() {
    if (!zoomed || animating) return;
    animating = true;
    const m = zoomed;
    const from = m.host.getBoundingClientRect();
    overlay.classList.remove('open');
    // 先把模型放回卡片，再从放大位置反向过渡回去
    placeholder.replaceWith(m.host);
    m.host.classList.remove('is-zoomed');
    fit(m);
    const back = m.host.getBoundingClientRect();
    flip(m.host, from, back, () => {
      overlay.hidden = true;
      document.body.classList.remove('model-zoom-open');
      if (onZoomChange) onZoomChange(false);
      zoomed = null;
      placeholder = null;
      animating = false;
    });
  }

  models.forEach((m) => {
    let downX = 0;
    let downY = 0;
    m.host.addEventListener('pointerdown', (e) => {
      downX = e.clientX;
      downY = e.clientY;
    });
    m.host.addEventListener('click', (e) => {
      e.stopPropagation();
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 8) return;
      if (zoomed === m) {
        closeZoom();
        return;
      }
      const card = m.host.closest('.proj-card');
      if (card && card.dataset.pos !== 'active') return;
      const xp = m.host.closest('.xp-card');
      if (xp && xp.dataset.rel !== '0') return;
      openZoom(m);
    });
  });

  overlay.addEventListener('click', () => closeZoom());
  overlay.addEventListener('wheel', (e) => {
    e.preventDefault();
    e.stopPropagation();
    closeZoom();
  }, { passive: false });
  overlay.addEventListener('touchend', (e) => e.stopPropagation());
  window.addEventListener('keydown', (e) => {
    if (!zoomed) return;
    e.stopImmediatePropagation();
    if (e.key === 'Escape') closeZoom();
  }, true);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      running = false;
      cancelAnimationFrame(raf);
    }
  });

  return {
    isZoomed: () => Boolean(zoomed),
    close: closeZoom,
    // card：当前项目卡片元素；visible：项目板块是否在前台
    update(card, visible) {
      if (zoomed) closeZoom();
      const host = card ? card.querySelector('[data-model]') : null;
      const m = models.find((item) => item.host === host);
      if (m) fit(m);
      setActive(host, visible && !document.hidden);
    },
  };
}
