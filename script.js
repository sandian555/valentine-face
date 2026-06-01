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
const sparkL = document.getElementById('sparkL');
const sparkR = document.getElementById('sparkR');
const mouthFill = document.getElementById('mouthFill');
const mouthLine = document.getElementById('mouthLine');
const tooth = document.getElementById('tooth');
const tears = document.getElementById('tears');
const cheekL = document.getElementById('cheekL');
const cheekR = document.getElementById('cheekR');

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

// Mouth shapes
const MOUTH = {
  happyFill:
    'M98 200 C 116 236, 184 236, 202 200 C 203 198, 204 196, 205 194 C 186 200, 114 200, 95 194 C 96 196, 97 198, 98 200 Z',
  happyLine: 'M112 214 C 126 232, 174 232, 188 214',

  sadFill:
    'M98 224 C 116 190, 184 190, 202 224 C 203 226, 204 228, 205 230 C 186 222, 114 222, 95 230 C 96 228, 97 226, 98 224 Z',
  sadLine: 'M112 222 C 130 204, 170 204, 188 222',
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
  // Avoid placing the reject button under the title area.
  const title = document.getElementById('question');
  const subtitle = document.getElementById('subtitle');
  const a = title.getBoundingClientRect();
  const b = subtitle.getBoundingClientRect();

  const left = Math.min(a.left, b.left);
  const right = Math.max(a.right, b.right);
  const top = a.top;
  const bottom = Math.max(a.bottom, b.bottom);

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

function applySadness(t) {
  const swap = t > 0.45;

  mouthFill.setAttribute('d', swap ? MOUTH.sadFill : MOUTH.happyFill);
  mouthLine.setAttribute('d', swap ? MOUTH.sadLine : MOUTH.happyLine);

  // Turn off tooth as sadness increases
  tooth.setAttribute('opacity', String(1 - t));

  // Tears show up later
  const tearsOpacity = t < 0.55 ? 0 : (t - 0.55) / 0.45;
  tears.setAttribute('opacity', String(clamp(tearsOpacity, 0, 1)));

  // Cheeks fade when sad
  const cheekOpacity = 1 - 0.8 * t;
  cheekL.setAttribute('opacity', String(clamp(cheekOpacity, 0.15, 1)));
  cheekR.setAttribute('opacity', String(clamp(cheekOpacity, 0.15, 1)));

  // Global tone: darker + a bit desaturated when sad
  app.style.setProperty('--face-dim', String(lerp(0, 0.22, t)));
  app.style.setProperty('--face-sat', String(lerp(1, 0.78, t)));
}

function computeSadnessFromDistance(clientX, clientY) {
  const r = rejectBtn.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;

  const d = Math.hypot(clientX - cx, clientY - cy);

  // Map distance to sadness: within ~80px -> max sad; beyond ~420px -> happy.
  const t = 1 - (d - 80) / (420 - 80);
  return clamp(t, 0, 1);
}

function animate() {
  // Smooth sadness
  sadness = lerp(sadness, sadnessTarget, 0.12);
  applySadness(sadness);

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

  // Pupil size: sadder => bigger (A)
  const rNow = PUPIL_BASE_R + PUPIL_MAX_EXTRA * sadness;
  pupilL.setAttribute('r', rNow.toFixed(2));
  pupilR.setAttribute('r', rNow.toFixed(2));

  // Keep eye highlights aligned with pupil for nicer look
  if (sparkL && sparkR) {
    sparkL.setAttribute('cx', (newL.x - 6).toFixed(2));
    sparkL.setAttribute('cy', (newL.y - 6).toFixed(2));
    sparkR.setAttribute('cx', (newR.x - 6).toFixed(2));
    sparkR.setAttribute('cy', (newR.y - 6).toFixed(2));
  }

  requestAnimationFrame(animate);
}

function onPointerMove(e) {
  pointer = { x: e.clientX, y: e.clientY };
  setSadness(computeSadnessFromDistance(e.clientX, e.clientY));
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
  },
  { passive: true }
);

// Desktop: avoid cursor
rejectBtn.addEventListener('mouseenter', () => {
  rejectCount++;
  showToast(rejectMessages[(rejectCount - 1) % rejectMessages.length]);

  // Increase difficulty slightly
  const scale = clamp(1 - rejectCount * 0.035, 0.6, 1);
  rejectBtn.style.transform = `scale(${scale})`;

  moveRejectButton();
});

// Mobile: on click, it escapes
rejectBtn.addEventListener('click', (e) => {
  e.preventDefault();
  e.stopPropagation();

  rejectCount++;
  showToast(rejectMessages[(rejectCount - 1) % rejectMessages.length]);

  const scale = clamp(1 - rejectCount * 0.04, 0.55, 1);
  rejectBtn.style.transform = `scale(${scale})`;

  moveRejectButton();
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
