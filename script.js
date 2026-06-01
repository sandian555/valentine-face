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
const mouthFill = document.getElementById('mouthFill');
const mouthLine = document.getElementById('mouthLine');
const tooth = document.getElementById('tooth');
const tears = document.getElementById('tears');
const cheekL = document.getElementById('cheekL');
const cheekR = document.getElementById('cheekR');

// Eye geometry (SVG coordinates)
const eyeL = { x: 120, y: 130, r: 34 };
const eyeR = { x: 200, y: 130, r: 34 };
const pupilBaseL = { x: 132, y: 142 };
const pupilBaseR = { x: 188, y: 122 };
const pupilMaxOffset = 12; // px in SVG space

// Mouth shapes
const MOUTH = {
  happyFill:
    'M95 198 C 115 235, 185 235, 205 198 C 206 196, 207 194, 208 192 C 190 198, 110 198, 92 192 C 93 194, 94 196, 95 198 Z',
  happyLine: 'M110 212 C 125 230, 175 230, 190 212',

  sadFill:
    'M95 222 C 115 190, 185 190, 205 222 C 206 224, 207 226, 208 228 C 190 220, 110 220, 92 228 C 93 226, 94 224, 95 222 Z',
  sadLine: 'M110 220 C 130 202, 170 202, 190 220',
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

function setPupilTowards(eye, pupilBase, target, t) {
  // Vector from eye center to target in SVG space
  const dx = target.x - eye.x;
  const dy = target.y - eye.y;

  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;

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
  // Mouth morph by interpolating between happy and sad (we do a simple swap + stroke width)
  // For smoothness, we interpolate stroke width and opacity, but path d swap near mid.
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
  // We use CSS variables for smoothness.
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

  // Pupils follow pointer (in SVG space)
  const p = getSvgPointFromClient(pointer.x, pointer.y);
  const newL = setPupilTowards(eyeL, pupilBaseL, p, sadness);
  const newR = setPupilTowards(eyeR, pupilBaseR, p, sadness);

  pupilL.setAttribute('cx', newL.x.toFixed(2));
  pupilL.setAttribute('cy', newL.y.toFixed(2));
  pupilR.setAttribute('cx', newR.x.toFixed(2));
  pupilR.setAttribute('cy', newR.y.toFixed(2));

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
  // Prevent immediate click on mobile from triggering other things.
  e.preventDefault();
  e.stopPropagation();

  rejectCount++;
  showToast(rejectMessages[(rejectCount - 1) % rejectMessages.length]);

  const scale = clamp(1 - rejectCount * 0.04, 0.55, 1);
  rejectBtn.style.transform = `scale(${scale})`;

  moveRejectButton();
});

// Keep layout sane on resize
window.addEventListener('resize', () => {
  // If the reject button is already fixed-positioned, relocate it to stay inside viewport
  if (rejectBtn.style.position === 'fixed') moveRejectButton();
});

// Initialize the question from dataset if present
(function init() {
  const q = app?.dataset?.question;
  if (q) {
    const el = document.getElementById('question');
    if (el) el.textContent = q;
    document.title = q;
  }

  // Start in happy state
  setSadness(0);
  requestAnimationFrame(animate);
})();
