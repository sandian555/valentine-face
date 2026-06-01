const acceptBtn = document.getElementById('acceptBtn');
const rejectBtn = document.getElementById('rejectBtn');
const toast = document.getElementById('toast');

const success = document.getElementById('success');
const closeSuccess = document.getElementById('closeSuccess');
const hearts = document.querySelector('.hearts');

const app = document.querySelector('.app');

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
});

closeSuccess.addEventListener('click', () => {
  success.classList.add('hidden');
});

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
})();
