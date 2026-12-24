// Page behaviour. The page works without any of this: stills, links and text are all in the HTML.
// Where the device can handle it, the stills are replaced by the live 3D desk (see live.js).
import * as sound from './sound.js';

const root = document.documentElement;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const media = (q) => matchMedia(q).matches;
const force = new URLSearchParams(location.search).get('desk'); // ?desk=live or ?desk=still, for testing

$('#year').textContent = new Date().getFullYear();

/* ---------- day and night ---------- */
let live = null;
const lights = $('#lights');
const setTheme = (night) => {
  root.classList.toggle('night', night);
  lights.setAttribute('aria-pressed', String(night));
  $('meta[name=theme-color]').content = night ? '#0f2c33' : '#bfe5d1';
  $$('picture [srcset], picture img').forEach((el) => {
    const attr = el.hasAttribute('srcset') ? 'srcset' : 'src';
    el.setAttribute(attr, el.getAttribute(attr).replace(/-(day|night)\./, night ? '-night.' : '-day.'));
  });
  live?.setNight(night);
  try { localStorage.setItem('lights', night ? 'off' : 'on'); } catch { /* private mode */ }
};
const flip = () => setTheme(!root.classList.contains('night'));
lights.addEventListener('click', () => { flip(); sound.play('lamp'); });
if (root.classList.contains('night')) setTheme(true);

/* ---------- sound ---------- */
['pointerdown', 'pointerup', 'touchend', 'keydown'].forEach((type) => addEventListener(type, sound.unlock, { passive: true, capture: true }));
const soundButton = $('#sound');
const showSound = () => soundButton.setAttribute('aria-pressed', String(sound.isOn()));
soundButton.addEventListener('click', () => { sound.setOn(!sound.isOn()); showSound(); sound.play('toggle'); });
showSound();

/* ---------- quick view, at #quick so it can be linked to ---------- */
const quick = $('#quick');
const syncQuick = () => {
  if (location.hash === '#quick') { if (!quick.open) quick.showModal(); } else if (quick.open) quick.close();
};
addEventListener('hashchange', syncQuick);
quick.addEventListener('close', () => { if (location.hash === '#quick') history.replaceState(null, '', location.pathname + location.search); });
quick.addEventListener('click', (e) => { if (e.target === quick || e.target.closest('[data-close]')) quick.close(); });
$$('a[href="#quick"]').forEach((a) => a.addEventListener('click', (e) => {
  e.preventDefault();
  if (location.hash !== '#quick') history.pushState(null, '', '#quick');
  syncQuick();
}));
addEventListener('popstate', syncQuick);
syncQuick();

/* ---------- copy email ---------- */
const copyText = async (text, near) => {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* older browsers and plain http */ }
  const box = document.createElement('textarea');
  box.value = text;
  box.readOnly = true;
  box.style.cssText = 'position:fixed;top:0;opacity:0';
  near.parentElement.append(box);
  box.select();
  const done = document.execCommand('copy');
  box.remove();
  near.focus({ preventScroll: true });
  return done;
};
$$('[data-copy]').forEach((button) => {
  const label = $('span', button), text = label.textContent;
  let timer = 0;
  button.hidden = false;
  button.addEventListener('click', async () => {
    label.textContent = await copyText(button.dataset.copy, button) ? 'Copied' : 'Copy failed';
    clearTimeout(timer);
    timer = setTimeout(() => { label.textContent = text; }, 2000);
  });
});

/* ---------- menus ---------- */
const marks = $$('.tabs a, .links a');
const spy = new IntersectionObserver((entries) => entries.forEach((e) => {
  if (!e.isIntersecting) return;
  const { tab, link = tab } = e.target.dataset;
  marks.forEach((a) => {
    const here = a.hash.slice(1) === (a.closest('.tabs') ? tab : link);
    if (here) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  });
}), { rootMargin: '-45% 0px -50% 0px' });
$$('[data-tab]').forEach((s) => spy.observe(s));
new IntersectionObserver(([e]) => root.classList.toggle('scrolled', !e.isIntersecting)).observe($('.top-mark'));

/* ---------- live 3D ---------- */
const canRunLive = () => {
  if (force) return force === 'live';
  if (media('(prefers-reduced-motion: reduce)') || navigator.connection?.saveData) return false;
  return (navigator.deviceMemory || 8) >= 4 && (navigator.hardwareConcurrency || 8) >= 4;
};
const addScript = (src) => new Promise((ok, fail) => {
  const s = document.createElement('script');
  s.src = src;
  s.onload = ok;
  s.onerror = fail;
  document.head.append(s);
});
const goLive = async () => {
  try {
    const [{ startDesk }] = await Promise.all([import('./live.js'), addScript('vendor/gsap.min.js').then(() => addScript('vendor/ScrollTrigger.min.js'))]);
    live = await startDesk({ canvas: $('#desk'), flip, force });
    live.setNight(root.classList.contains('night'));
  } catch (err) {
    console.info('Showing still pictures instead of the live 3D desk.', err);
    root.classList.remove('live');
  }
};
if (canRunLive()) {
  const start = () => ('requestIdleCallback' in window ? requestIdleCallback(goLive, { timeout: 1500 }) : setTimeout(goLive, 200));
  if (document.readyState === 'complete') start();
  else addEventListener('load', start, { once: true });
}
