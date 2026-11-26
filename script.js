/* Stack Atlas — interactions */
document.documentElement.classList.add('js');

const root = document.documentElement;
const storage = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* storage may be blocked */ } }
};

/* ---------- Translation ---------- */
const i18nEls = Array.from(document.querySelectorAll('[data-ne], [data-ne-html], [data-ne-title], [data-ne-aria-label]'));
i18nEls.forEach((el) => {
  if (el.hasAttribute('data-ne')) el.dataset.enText = el.textContent;
  if (el.hasAttribute('data-ne-html')) el.dataset.enHtml = el.innerHTML;
  if (el.hasAttribute('data-ne-title')) el.dataset.enTitle = el.getAttribute('title') || '';
  if (el.hasAttribute('data-ne-aria-label')) el.dataset.enAria = el.getAttribute('aria-label') || '';
});

const langToggle = document.getElementById('langToggle');
const langLabel = document.getElementById('langLabel');
const themeToggle = document.getElementById('themeToggle');
const menuToggle = document.getElementById('menuToggle');
const primaryNav = document.getElementById('primary-nav');
const flowStatus = document.getElementById('flowStatus');
const replayFlow = document.getElementById('replayFlow');

/* Flow state is declared early so language switching can reset it safely. */
const stage = document.getElementById('flowStage');
const packet = document.getElementById('packet');
const flowNodes = Array.from(document.querySelectorAll('.flow-node'));
const flowSteps = Array.from(document.querySelectorAll('.flow-step'));
const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let flowFrame = null;
let flowActive = -1;

/* TOC state is also needed during the first language pass. */
const tocLinks = Array.from(document.querySelectorAll('.toc a[href^="#"]'));
const watchedSections = tocLinks
  .map((link) => document.querySelector(link.getAttribute('href')))
  .filter(Boolean);
let tocTicking = false;

function updateThemeUi() {
  const isDark = root.dataset.theme === 'dark';
  const isNe = root.lang === 'ne';
  themeToggle.setAttribute('aria-pressed', String(isDark));
  themeToggle.setAttribute('aria-label', isNe
    ? (isDark ? 'लाइट थिममा बदल्नुहोस्' : 'डार्क थिममा बदल्नुहोस्')
    : (isDark ? 'Switch to light theme' : 'Switch to dark theme'));
}

function updateLangUi() {
  const isNe = root.lang === 'ne';
  langLabel.textContent = isNe ? 'English' : 'नेपाली';
  langToggle.setAttribute('aria-label', isNe ? 'Switch to English' : 'भाषा नेपालीमा बदल्नुहोस्');
}

function updateMenuUi(open) {
  const isNe = root.lang === 'ne';
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', isNe
    ? (open ? 'मेन्यु बन्द गर्नुहोस्' : 'मेन्यु खोल्नुहोस्')
    : (open ? 'Close menu' : 'Open menu'));
}

function updateCopyLabels() {
  const isNe = root.lang === 'ne';
  document.querySelectorAll('.copy-label').forEach((label) => {
    label.textContent = label.dataset[isNe ? 'copyNe' : 'copyEn'];
  });
}

function resetFlowStatus() {
  if (!flowStatus) return;
  flowStatus.textContent = root.lang === 'ne' ? flowStatus.dataset.defaultNe : flowStatus.dataset.defaultEn;
}

function applyLanguage(lang) {
  root.lang = lang;
  i18nEls.forEach((el) => {
    if (el.hasAttribute('data-ne')) el.textContent = lang === 'ne' ? el.getAttribute('data-ne') : el.dataset.enText;
    if (el.hasAttribute('data-ne-html')) el.innerHTML = lang === 'ne' ? el.getAttribute('data-ne-html') : el.dataset.enHtml;
    if (el.hasAttribute('data-ne-title')) {
      const value = lang === 'ne' ? el.getAttribute('data-ne-title') : el.dataset.enTitle;
      if (value) el.setAttribute('title', value); else el.removeAttribute('title');
    }
    if (el.hasAttribute('data-ne-aria-label')) {
      el.setAttribute('aria-label', lang === 'ne' ? el.getAttribute('data-ne-aria-label') : el.dataset.enAria);
    }
  });
  document.title = lang === 'ne'
    ? 'क्लिकबाट साइफरसम्म — Stack Atlas'
    : 'From Click to Cipher — Stack Atlas';
  storage.set('sa-lang', lang);
  updateThemeUi();
  updateLangUi();
  updateMenuUi(primaryNav.classList.contains('open'));
  updateCopyLabels();
  stopFlow();
  resetFlowStatus();
  updateActiveToc();
}

/* ---------- Theme ---------- */
function applyTheme(theme) {
  root.dataset.theme = theme;
  storage.set('sa-theme', theme);
  updateThemeUi();
}

const savedTheme = storage.get('sa-theme');
const systemDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
applyTheme(savedTheme === 'dark' || savedTheme === 'light' ? savedTheme : (systemDark ? 'dark' : 'light'));
applyLanguage(storage.get('sa-lang') === 'ne' ? 'ne' : 'en');

themeToggle.addEventListener('click', () => {
  applyTheme(root.dataset.theme === 'dark' ? 'light' : 'dark');
});
langToggle.addEventListener('click', () => {
  applyLanguage(root.lang === 'ne' ? 'en' : 'ne');
});

/* ---------- Mobile navigation ---------- */
menuToggle.addEventListener('click', () => {
  const open = primaryNav.classList.toggle('open');
  updateMenuUi(open);
});
primaryNav.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', () => {
    primaryNav.classList.remove('open');
    updateMenuUi(false);
  });
});

/* ---------- Copy buttons ---------- */
async function writeToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const area = document.createElement('textarea');
  area.value = text;
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  const ok = document.execCommand('copy');
  area.remove();
  if (!ok) throw new Error('Clipboard command was blocked');
}

function showManualCopy(card, text, isNe) {
  let box = card.querySelector('.copy-fallback');
  if (!box) {
    box = document.createElement('textarea');
    box.className = 'copy-fallback';
    box.setAttribute('aria-label', isNe ? 'कपी गर्न कोड छान्नुहोस्' : 'Select code to copy manually');
    box.readOnly = true;
    card.appendChild(box);
  }
  box.value = text;
  box.focus();
  box.select();
}

document.querySelectorAll('.copy-btn').forEach((button) => {
  button.addEventListener('click', async () => {
    const card = button.closest('.code-card');
    const code = card.querySelector('code');
    const label = button.querySelector('.copy-label');
    const text = code.innerText || code.textContent;
    try {
      await writeToClipboard(text);
      button.classList.add('copied');
      label.textContent = root.lang === 'ne' ? 'कपी भयो!' : 'Copied!';
      window.setTimeout(() => {
        button.classList.remove('copied');
        label.textContent = label.dataset[root.lang === 'ne' ? 'copyNe' : 'copyEn'];
      }, 1700);
    } catch {
      button.classList.remove('copied');
      label.textContent = root.lang === 'ne' ? 'म्यानुअल कपी' : 'Manual copy';
      showManualCopy(card, text, root.lang === 'ne');
      window.setTimeout(() => {
        label.textContent = label.dataset[root.lang === 'ne' ? 'copyNe' : 'copyEn'];
      }, 2600);
    }
  });
});

/* ---------- Scroll reveal ---------- */
const revealEls = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window) {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: .08 });
  revealEls.forEach((el) => revealObserver.observe(el));
} else {
  revealEls.forEach((el) => el.classList.add('is-visible'));
}

/* ---------- Active TOC ---------- */
function updateActiveToc() {
  const line = window.scrollY + 150;
  let active = watchedSections[0];
  watchedSections.forEach((section) => {
    if (section.getBoundingClientRect().top + window.scrollY <= line) active = section;
  });
  tocLinks.forEach((link) => {
    const isActive = active && link.getAttribute('href') === '#' + active.id;
    link.classList.toggle('active', Boolean(isActive));
    if (isActive) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
  tocTicking = false;
}
window.addEventListener('scroll', () => {
  if (!tocTicking) {
    tocTicking = true;
    window.requestAnimationFrame(updateActiveToc);
  }
}, { passive: true });
updateActiveToc();

/* ---------- Live request flow ---------- */
function flowPoints() {
  const stageRect = stage.getBoundingClientRect();
  return flowNodes.map((node) => {
    const icon = node.querySelector('.node-icon').getBoundingClientRect();
    return {
      x: icon.left + icon.width / 2 - stageRect.left,
      y: icon.top + icon.height / 2 - stageRect.top
    };
  });
}

function pointAt(points, progress) {
  const last = points.length - 1;
  const scaled = Math.min(Math.max(progress, 0), 1) * last;
  const index = Math.min(Math.floor(scaled), last - 1);
  const local = scaled - index;
  const a = points[index];
  const b = points[index + 1];
  return { x: a.x + (b.x - a.x) * local, y: a.y + (b.y - a.y) * local };
}

function setFlowActive(index) {
  if (index === flowActive) return;
  flowActive = index;
  flowNodes.forEach((node, i) => {
    node.classList.toggle('active', i === index);
    node.classList.toggle('visited', i < index);
  });
  flowSteps.forEach((step, i) => step.classList.toggle('active', i === index));
  const node = flowNodes[index];
  if (node && flowStatus) {
    flowStatus.textContent = root.lang === 'ne' ? node.dataset.statusNe : node.dataset.statusEn;
  }
}

function stopFlow() {
  if (flowFrame) window.cancelAnimationFrame(flowFrame);
  flowFrame = null;
  packet.classList.remove('visible');
  flowActive = -1;
  flowNodes.forEach((node) => node.classList.remove('active', 'visited'));
  flowSteps.forEach((step) => step.classList.remove('active'));
}

function finishFlow() {
  setFlowActive(flowNodes.length - 1);
  flowNodes.forEach((node) => node.classList.add('visited'));
  flowSteps.forEach((step) => step.classList.add('active'));
  flowStatus.textContent = root.lang === 'ne'
    ? 'यात्रा सकियो: इन्क्रिप्टेड अनुरोध भित्र, JSON जवाफ बाहिर, र लिनक्सले सबैलाई समातिरहेको छ।'
    : 'Round trip complete: encrypted request in, JSON response out, and Linux still holding everything together.';
  packet.classList.remove('visible');
  flowFrame = null;
}

function playFlow() {
  stopFlow();
  if (prefersReducedMotion) { finishFlow(); return; }
  const points = flowPoints();
  const duration = 6200;
  const start = performance.now();
  packet.classList.add('visible');
  setFlowActive(0);

  function frame(now) {
    const progress = Math.min((now - start) / duration, 1);
    const position = pointAt(points, progress);
    packet.style.left = position.x + 'px';
    packet.style.top = position.y + 'px';
    const index = Math.min(flowNodes.length - 1, Math.floor(progress * flowNodes.length));
    setFlowActive(index);
    if (progress < 1) flowFrame = window.requestAnimationFrame(frame);
    else finishFlow();
  }
  flowFrame = window.requestAnimationFrame(frame);
}

if (replayFlow) replayFlow.addEventListener('click', playFlow);
if (stage && 'IntersectionObserver' in window) {
  let played = false;
  const flowObserver = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting) && !played) {
      played = true;
      playFlow();
      flowObserver.disconnect();
    }
  }, { threshold: .35 });
  flowObserver.observe(stage);
} else if (stage) {
  playFlow();
}

let resizeTimer;
window.addEventListener('resize', () => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => {
    if (flowFrame) playFlow();
  }, 180);
});
