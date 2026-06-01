const acceptBtn = document.getElementById('acceptBtn');
const rejectBtn = document.getElementById('rejectBtn');
const toast = document.getElementById('toast');

const success = document.getElementById('success');
const closeSuccess = document.getElementById('closeSuccess');
const hearts = document.querySelector('.hearts');

const app = document.querySelector('.app');

// Face parts
const faceSvg = document.getElementById('faceSvg');
const pupilL = document.getElementById('pupilL');
const pupilR = document.getElementById('pupilR');
const pupilShineL = document.getElementById('pupilShineL');
const pupilShineR = document.getElementById('pupilShineR');
const sparkL = document.getElementById('sparkL');
const sparkR = document.getElementById('sparkR');
const sparkL2 = document.getElementById('sparkL2');
const sparkR2 = document.getElementById('sparkR2');
// Mouth
const mouthCavity = document.getElementById('mouthCavity');
const lipFill = document.getElementById('lipFill');
const tooth = document.getElementById('tooth');
const tongue = document.getElementById('tongue');
// Cheeks & brows
const cheekL = document.getElementById('cheekL');
const cheekR = document.getElementById('cheekR');
const browL = document.getElementById('browL');
const browR = document.getElementById('browR');

// Eye geometry (SVG coordinates)
const eyeL = { x: 112, y: 132, r: 34 };
const eyeR = { x: 188, y: 132, r: 34 };

// Symmetric pupil bases
const pupilBaseL = { x: 112, y: 140 };
const pupilBaseR = { x: 188, y: 140 };
const pupilMaxOffset = 12; // px in SVG space

// How much to keep eyes "focused" (0..1):
//  - 0: each eye looks independently at the pointer (more lively)
//  - 1: both eyes share the same gaze direction (more emoji-like)
// User preference: more follow => lower cohesion
const GAZE_COHESION = 0.45;

// Pupil size (A): sadder => bigger
const PUPIL_BASE_R = 14;
const PUPIL_MAX_EXTRA = 6;

// Mouth shape parameters for smooth interpolation
const MOUTH_PARAMS = {
  // 😄 开心——嘴角上扬，上下弧饱满圆润
  happy: { lx: 86, ly: 206, ux1: 96, uy1: 191, ux2: 204, uy2: 191, rx: 214, ry: 206, lx1: 204, ly1: 262, lx2: 96, ly2: 262, fillRx: 64, fillRy: 30, fillCy: 210 },
  // 😐 中性——上唇平直，下唇圆润
  neutral: { lx: 92, ly: 195, ux1: 92, uy1: 195, ux2: 208, uy2: 195, rx: 208, ry: 195, lx1: 202, ly1: 258, lx2: 98, ly2: 258, fillRx: 58, fillRy: 32, fillCy: 208 },
  // 😢 伤心——嘴角下垂，下弧不对称耷拉
  sad: { lx: 96, ly: 228, ux1: 98, uy1: 184, ux2: 202, uy2: 184, rx: 204, ry: 228, lx1: 218, ly1: 260, lx2: 82, ly2: 260, fillRx: 52, fillRy: 28, fillCy: 224 },
};

function buildMouthPath(p) {
  return `M${p.lx} ${p.ly} C ${p.ux1} ${p.uy1}, ${p.ux2} ${p.uy2}, ${p.rx} ${p.ry} C ${p.lx1} ${p.ly1}, ${p.lx2} ${p.ly2}, ${p.lx} ${p.ly} Z`;
}

function lerpParams(a, b, t) {
  const result = {};
  for (const key of Object.keys(a)) {
    result[key] = lerp(a[key], b[key], t);
  }
  return result;
}

// Eyebrow shapes
const BROWS = {
  // Happy: arched up (＾▽＾)
  happyL: 'M82 96 C 96 78, 124 78, 136 94',
  happyR: 'M164 94 C 176 78, 204 78, 218 96',
  // Sad: slanted down (T_T)
  sadL: 'M84 90 C 96 98, 114 102, 132 100',
  sadR: 'M168 100 C 186 102, 204 98, 216 90',
};

const rejectMessages = [
  '欸？别点拒绝嘛…',
  '你再想想？',
  '拒绝按钮也太残忍了…',
  '我会伤心的…',
  '好啦好啦，点接受嘛！',
  '我已经把旺仔放购物车了…',
  '再拒绝我就要躲起来了！',
];

let rejectCount = 0;

function showToast(text) {
  toast.textContent = text;
  toast.classList.add('show');
  window.clearTimeout(showToast._t);
  showToast._t = window.setTimeout(() => toast.classList.remove('show'), 1200);
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function rand(min, max) {
  return Math.random() * (max - min) + min;
}

function normalize(dx, dy) {
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len };
}

function getAvoidRect() {
  const title = document.getElementById('question');
  const subtitle = document.getElementById('subtitle');
  const face = document.querySelector('.face-wrap');
  const accept = document.getElementById('acceptBtn');

  const rects = [title, subtitle, face, accept].map(el => el.getBoundingClientRect());

  const left = Math.min(...rects.map(r => r.left));
  const right = Math.max(...rects.map(r => r.right));
  const top = Math.min(...rects.map(r => r.top));
  const bottom = Math.max(...rects.map(r => r.bottom));

  return { left, right, top, bottom };
}

function moveRejectButton() {
  const btnRect = rejectBtn.getBoundingClientRect();
  const padding = 16;

  const vw = window.innerWidth;
  const vh = window.innerHeight;

  const maxX = vw - btnRect.width - padding;
  const maxY = vh - btnRect.height - padding;

  const minX = padding;
  const minY = padding;

  const avoid = getAvoidRect();

  // Try a few times to find a position not overlapping the title area.
  for (let i = 0; i < 18; i++) {
    const x = rand(minX, maxX);
    const y = rand(minY, maxY);

    const overlapsAvoid =
      x < avoid.right &&
      x + btnRect.width > avoid.left &&
      y < avoid.bottom &&
      y + btnRect.height > avoid.top;

    if (!overlapsAvoid) {
      rejectBtn.style.position = 'fixed';
      rejectBtn.style.left = `${x}px`;
      rejectBtn.style.top = `${y}px`;
      return;
    }
  }

  // Fallback: just place it somewhere.
  rejectBtn.style.position = 'fixed';
  rejectBtn.style.left = `${rand(minX, maxX)}px`;
  rejectBtn.style.top = `${rand(minY, maxY)}px`;
}

function spawnHearts(count = 18) {
  hearts.innerHTML = '';

  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    el.className = 'heart';
    el.textContent = '❤️';
    el.style.left = `${rand(10, 90)}%`;
    el.style.bottom = `${rand(10, 30)}px`;
    el.style.fontSize = `${rand(14, 28)}px`;
    el.style.animationDelay = `${rand(0, 1.2)}s`;
    hearts.appendChild(el);
  }
}

acceptBtn.addEventListener('click', () => {
  showToast('已接受！旺仔牛奶出发～');
  spawnHearts(26);
  success.classList.remove('hidden');

  // Reset sadness to happy
  setSadness(0);
});

closeSuccess.addEventListener('click', () => {
  success.classList.add('hidden');
});

// ---- Expressive face ----

let pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
let sadness = 0; // 0..1
let sadnessTarget = 0;
let happiness = 0; // 0..1
let happinessTarget = 0;

function getSvgPointFromClient(clientX, clientY) {
  const rect = faceSvg.getBoundingClientRect();
  const x = ((clientX - rect.left) / rect.width) * 300;
  const y = ((clientY - rect.top) / rect.height) * 300;
  return { x, y };
}

function setPupilByUnitVector(pupilBase, ux, uy, t) {
  // Offset magnitude shrinks slightly when very sad (like looking down)
  const mag = pupilMaxOffset * (1 - 0.25 * t);
  return {
    x: pupilBase.x + ux * mag,
    y: pupilBase.y + uy * mag,
  };
}

function setSadness(t) {
  sadnessTarget = clamp(t, 0, 1);
}

function setHappiness(t) {
  happinessTarget = clamp(t, 0, 1);
}

function applySadness(t, h) {
  // Power curve: 离按钮越近变化越明显 (平方 = 远处几乎不变，近处快速变化)
  const pT = t * t;
  const pH = h * h;

  // 谁占主导就向谁渐变：中性 ↔ 开心 / 中性 ↔ 伤心
  const params = pH > pT
    ? lerpParams(MOUTH_PARAMS.neutral, MOUTH_PARAMS.happy, pH)
    : lerpParams(MOUTH_PARAMS.neutral, MOUTH_PARAMS.sad, pT);

  // Mouth cavity — 平滑渐变
  mouthCavity.setAttribute('d', buildMouthPath(params));

  // Lip fill — 平滑渐变
  lipFill.setAttribute('rx', String(params.fillRx));
  lipFill.setAttribute('ry', String(params.fillRy));
  lipFill.setAttribute('cy', String(params.fillCy));

  // Tooth — 平滑消失/出现
  const toothAmt = pT; // 伤心时牙齿逐渐隐藏
  tooth.setAttribute('opacity', String(1 - toothAmt));
  tooth.setAttribute('width', String(lerp(26, 8, toothAmt)));
  tooth.setAttribute('height', String(lerp(20, 6, toothAmt)));
  tooth.setAttribute('x', String(lerp(137, 146, toothAmt)));
  tooth.setAttribute('y', String(lerp(192, 218, toothAmt)));
  tooth.setAttribute('rx', String(lerp(6, 3, toothAmt)));

  // Tongue — 伤心时渐显
  tongue.setAttribute('opacity', String(clamp(pT * pT * 3, 0, 1)));

  // Eyebrows: 温柔切换（取主导情绪）
  if (pH > 0.15) {
    browL.setAttribute('d', BROWS.happyL);
    browR.setAttribute('d', BROWS.happyR);
  } else if (pT > 0.15) {
    browL.setAttribute('d', BROWS.sadL);
    browR.setAttribute('d', BROWS.sadR);
  } else {
    browL.setAttribute('d', BROWS.happyL);
    browR.setAttribute('d', BROWS.happyR);
  }

  // Cheeks — 伤心时渐渐褪色
  const cheekOpacity = 1 - 0.85 * pT;
  cheekL.setAttribute('opacity', String(clamp(cheekOpacity, 0.15, 1)));
  cheekR.setAttribute('opacity', String(clamp(cheekOpacity, 0.15, 1)));
}

function computeSadnessFromDistance(clientX, clientY) {
  const r = rejectBtn.getBoundingClientRect();
  const a = acceptBtn.getBoundingClientRect();

  const dReject = Math.hypot(clientX - (r.left + r.width / 2), clientY - (r.top + r.height / 2));
  const dAccept = Math.hypot(clientX - (a.left + a.width / 2), clientY - (a.top + a.height / 2));

  // 离拒绝更近 → 按距离计算悲伤程度
  if (dAccept > dReject) {
    const t = 1 - (dReject - 80) / (420 - 80);
    return clamp(t, 0, 1);
  }
  return 0;
}

function computeHappinessFromDistance(clientX, clientY) {
  const a = acceptBtn.getBoundingClientRect();
  const dAccept = Math.hypot(clientX - (a.left + a.width / 2), clientY - (a.top + a.height / 2));

  // 靠近接受 → 开心
  const t = 1 - (dAccept - 40) / (280 - 40);
  return clamp(t, 0, 1);
}

// ---- Expressive face ----

function animate() {
  // Smooth sadness & happiness
  sadness = lerp(sadness, sadnessTarget, 0.12);
  happiness = lerp(happiness, happinessTarget, 0.12);
  applySadness(sadness, happiness);

  // Pupils follow pointer (in SVG space) with a more natural "cohesive" gaze.
  const p = getSvgPointFromClient(pointer.x, pointer.y);

  // Independent gaze per eye
  const vL = normalize(p.x - eyeL.x, p.y - eyeL.y);
  const vR = normalize(p.x - eyeR.x, p.y - eyeR.y);

  // Shared gaze direction based on face center
  const faceCenter = { x: 150, y: 150 };
  const vC = normalize(p.x - faceCenter.x, p.y - faceCenter.y);

  // Blend: mostly shared direction, slightly eye-specific
  const uxL = lerp(vL.x, vC.x, GAZE_COHESION);
  const uyL = lerp(vL.y, vC.y, GAZE_COHESION);
  const uxR = lerp(vR.x, vC.x, GAZE_COHESION);
  const uyR = lerp(vR.y, vC.y, GAZE_COHESION);

  // Normalize blended vectors to keep consistent movement
  const nL = normalize(uxL, uyL);
  const nR = normalize(uxR, uyR);

  const newL = setPupilByUnitVector(pupilBaseL, nL.x, nL.y, sadness);
  const newR = setPupilByUnitVector(pupilBaseR, nR.x, nR.y, sadness);

  pupilL.setAttribute('cx', newL.x.toFixed(2));
  pupilL.setAttribute('cy', newL.y.toFixed(2));
  pupilR.setAttribute('cx', newR.x.toFixed(2));
  pupilR.setAttribute('cy', newR.y.toFixed(2));

  // Pupil size: sadder => bigger
  const rNow = PUPIL_BASE_R + PUPIL_MAX_EXTRA * sadness;
  pupilL.setAttribute('r', rNow.toFixed(2));
  pupilR.setAttribute('r', rNow.toFixed(2));

  // Keep eye highlights aligned with pupil
  if (sparkL && sparkR) {
    sparkL.setAttribute('cx', (newL.x - 6).toFixed(2));
    sparkL.setAttribute('cy', (newL.y - 6).toFixed(2));
    sparkR.setAttribute('cx', (newR.x - 6).toFixed(2));
    sparkR.setAttribute('cy', (newR.y - 6).toFixed(2));
  }

  // Small highlights
  if (sparkL2 && sparkR2) {
    sparkL2.setAttribute('cx', (newL.x + 7).toFixed(2));
    sparkL2.setAttribute('cy', (newL.y - 10).toFixed(2));
    sparkR2.setAttribute('cx', (newR.x + 7).toFixed(2));
    sparkR2.setAttribute('cy', (newR.y - 10).toFixed(2));
  }

  // Pupil inner shine
  if (pupilShineL && pupilShineR) {
    pupilShineL.setAttribute('cx', (newL.x - 4).toFixed(2));
    pupilShineL.setAttribute('cy', (newL.y - 4).toFixed(2));
    pupilShineR.setAttribute('cx', (newR.x - 4).toFixed(2));
    pupilShineR.setAttribute('cy', (newR.y - 4).toFixed(2));
  }

  requestAnimationFrame(animate);
}

function onPointerMove(e) {
  pointer = { x: e.clientX, y: e.clientY };
  setSadness(computeSadnessFromDistance(e.clientX, e.clientY));
  setHappiness(computeHappinessFromDistance(e.clientX, e.clientY));
}

window.addEventListener('pointermove', onPointerMove, { passive: true });

// Also make it work on touch-drag
window.addEventListener(
  'touchmove',
  (e) => {
    const t = e.touches?.[0];
    if (!t) return;
    pointer = { x: t.clientX, y: t.clientY };
    setSadness(computeSadnessFromDistance(t.clientX, t.clientY));
    setHappiness(computeHappinessFromDistance(t.clientX, t.clientY));
  },
  { passive: true }
);

// Desktop: 悬停只触发小黄脸表情变化，无其他行为
rejectBtn.addEventListener('mouseenter', () => {
  // 啥也不做，表情变化由 pointermove 驱动
});

// Click: 拒绝按钮跳走 + 小黄脸震惊摇晃
rejectBtn.addEventListener('click', (e) => {
  e.preventDefault();
  e.stopPropagation();

  rejectCount++;
  showToast(rejectMessages[(rejectCount - 1) % rejectMessages.length]);

  const scale = clamp(1 - rejectCount * 0.04, 0.55, 1);
  rejectBtn.style.transform = `scale(${scale})`;

  // 先摇晃再跳走
  rejectBtn.classList.remove('shake');
  void rejectBtn.offsetWidth;
  rejectBtn.classList.add('shake');
  rejectBtn.addEventListener('animationend', () => {
    rejectBtn.classList.remove('shake');
    moveRejectButton();
  }, { once: true });
});

window.addEventListener('resize', () => {
  if (rejectBtn.style.position === 'fixed') moveRejectButton();
});

(function init() {
  const q = app?.dataset?.question;
  if (q) {
    const el = document.getElementById('question');
    if (el) el.textContent = q;
    document.title = q;
  }

  setSadness(0);
  requestAnimationFrame(animate);
})();
