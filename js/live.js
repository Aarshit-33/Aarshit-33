// Connects the 3D desk to the page: scroll moves the camera, pointer and touch reach the objects.
import { createDesk } from './desk.js';
import { play } from './sound.js';

const root = document.documentElement;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};
const ALL = ['monitor', 'laptop', 'keyboard', 'mouse', 'mug', 'plant', 'lamp', 'book', 'note', 'certificate', 'cap', 'trophy', 'drawer', 'folder', 'paper', 'clock', 'arshit'];
const LABELS = { lamp: 'Lamp', monitor: 'Monitor', keyboard: 'Keyboard', mouse: 'Mouse', mug: 'Mug', laptop: 'Laptop', arshit: 'Mini Arshit', clock: 'Clock', plant: 'Plant', certificate: 'Certificate', note: 'Sticky note', book: 'Book', cap: 'Graduation cap', trophy: 'Trophy', drawer: 'Drawer', folder: 'Project folder', paper: 'Paper ball' };
const HOLD = new Set(['book', 'note', 'folder', 'drawer', 'mug', 'monitor', 'lamp']); // have a hover pose to leave after a tap

export async function startDesk({ canvas, flip, force }) {
  const { gsap, ScrollTrigger } = window;
  gsap.registerPlugin(ScrollTrigger);
  const touch = !matchMedia('(hover: hover) and (pointer: fine)').matches;
  const isPortrait = () => innerWidth < 1024;
  const lite = touch || isPortrait();
  let desk = await createDesk({ canvas, gsap, onTheme: () => { flip(); }, strict: !force, lite });
  desk.setNight(root.classList.contains('night'), true);

  /* ---------- size ---------- */
  let dpr = Math.min(devicePixelRatio || 1, lite ? 1.6 : 1.75), W = 0, H = 0;
  const intro = $('.intro .cta');
  const fit = () => {
    if (!desk) return;
    W = innerWidth;
    H = canvas.clientHeight || innerHeight;
    desk.resize(W, H, dpr, isPortrait(), intro.getBoundingClientRect().bottom + scrollY);
  };
  fit();
  await desk.ready();

  /* ---------- scroll position -> camera ---------- */
  const stops = $$('[data-view]').map((el) => ({ el, view: el.dataset.view }));
  const solids = $$('.solid');
  let current = '', heroLeft = 0, covered = false;
  const measure = () => stops.forEach((s) => {
    const top = s.el.getBoundingClientRect().top + scrollY, mid = top + s.el.offsetHeight / 2, spare = Math.max(0, s.el.offsetHeight - innerHeight) / 2;
    s.from = mid - spare;
    s.to = mid + spare;
  });
  const clipsFor = (view) => desk?.playClips(document.hidden ? [] : view === 'hero' ? (lite ? [] : ['monitor', 'laptop']) : [view]);
  const steer = () => {
    if (!desk) return;
    const y = scrollY + innerHeight / 2;
    let i = stops.findIndex((s) => y < s.from) - 1;
    if (i === -2) i = stops.length - 1;
    i = Math.max(0, i);
    const a = stops[i], b = stops[Math.min(i + 1, stops.length - 1)];
    const u = a === b ? 0 : Math.min(1, Math.max(0, ((y - a.to) / (b.from - a.to) - 0.15) / 0.7));
    const t = u * u * (3 - 2 * u);
    desk.aim(a.view, b.view, t);
    const next = t < 0.5 ? a.view : b.view;
    if (next !== current) {
      if (next === 'drawer') desk.openDrawer();
      current = next;
      clipsFor(next);
    }
    heroLeft = a.view === 'hero' ? t : 1;
    covered = solids.some((el) => { const r = el.getBoundingClientRect(); return r.top <= 0 && r.bottom >= innerHeight; });
  };
  const goTo = (view) => stops.find((s) => s.view === view)?.el.scrollIntoView({ behavior: 'smooth', block: isPortrait() ? 'start' : 'center' });

  // Stills and live 3D have different section heights, so hold the visitor's place when switching.
  const keepPlace = (change) => {
    const el = scrollY < 40 ? null : $$('main > section').find((s) => s.getBoundingClientRect().bottom > innerHeight / 2);
    const before = el?.getBoundingClientRect().top;
    change();
    if (el) scrollBy({ top: el.getBoundingClientRect().top - Math.max(before, 0), behavior: 'instant' });
  };

  /* ---------- labels ---------- */
  const pinBox = $('.pins'), pins = $$('[data-pin]', pinBox).map((el) => [el, el.dataset.pin]);
  const placePins = () => {
    const seen = Math.max(0, 1 - heroLeft * 5);
    pinBox.style.opacity = seen;
    pinBox.style.visibility = seen ? 'visible' : 'hidden';
    if (!seen) return;
    const at = desk.project();
    pins.forEach(([el, k]) => {
      el.style.left = `${(at[k][0] * W).toFixed(1)}px`;
      // Keep the hint above the bottom tab bar on short phones.
      const lowest = el === hint && isPortrait() ? innerHeight - 138 : Infinity;
      el.style.top = `${Math.min(at[k][1] * H, lowest).toFixed(1)}px`;
    });
  };

  // One toolbar for the keyboard: Tab reaches it, arrow keys move along the desk, Enter plays.
  const bar = document.createElement('div');
  bar.className = 'play';
  bar.setAttribute('role', 'toolbar');
  bar.setAttribute('aria-label', 'Play with the desk. Arrow keys move between objects, Enter plays.');
  const toys = Object.entries(LABELS).map(([name, label], i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.tabIndex = i ? -1 : 0;
    b.innerHTML = `${label}<small aria-hidden="true">Enter to play, arrows for more</small>`;
    b.addEventListener('focus', () => {
      toys.forEach((o) => { o.tabIndex = o === b ? 0 : -1; });
      if (b.matches(':focus-visible')) desk?.touch(name);
    });
    b.addEventListener('click', () => { if (!desk) return; desk.use(name); play(name); discovered(name); });
    bar.append(b);
    return b;
  });
  bar.addEventListener('keydown', (e) => {
    const i = toys.indexOf(document.activeElement), n = toys.length;
    const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1 + n, ArrowUp: i - 1 + n, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    toys[to % n].focus();
  });
  pinBox.append(bar);
  const placeToy = () => {
    const i = toys.indexOf(document.activeElement);
    if (i < 0) return;
    const [x, y] = desk.spot(Object.keys(LABELS)[i]);
    toys[i].style.left = `${Math.min(W - 120, Math.max(120, x * W)).toFixed(1)}px`;
    toys[i].style.top = `${Math.min(innerHeight - 20, Math.max(76, y * H)).toFixed(1)}px`;
  };

  /* ---------- hint, toast and the "found everything" note ---------- */
  const hint = $('.hint'), toast = $('.toast'), reward = $('#reward');
  const found = new Set((store.get('found') || '').split(',').filter((n) => ALL.includes(n)));
  let toastTimer = 0, hintTimer = 0, tilt = null;
  const say = (text) => {
    toast.textContent = text;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
  };
  const hideHint = () => { clearTimeout(hintTimer); hint.classList.remove('show'); };
  hint.textContent = touch ? 'Tap the lamp' : 'Click the lamp';
  if (!found.size) hintTimer = setTimeout(() => { if (desk && heroLeft < 0.1) { hint.classList.add('show'); desk.nudgeLamp(); } }, 1800);
  const discovered = (name) => {
    hideHint();
    if (tilt) setTimeout(() => { tilt.hidden = false; }, 2800); // after the message has gone
    const isNew = !found.has(name);
    found.add(name);
    store.set('found', [...found].join(','));
    if (name === 'clock') {
      const time = new Date().toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
      say(`It's ${time} where I am, in Ahmedabad`);
    } else if (isNew) say(`${found.size} of ${ALL.length} surprises found`);
    if (isNew && found.size === ALL.length) setTimeout(() => {
      if (!desk) return;
      play('all');
      desk.celebrate(current);
      reward.showModal();
    }, 1500);
  };
  reward.addEventListener('click', (e) => { if (e.target === reward || e.target.closest('a,button')) reward.close(); });

  /* ---------- pointer and touch ---------- */
  const ndc = (e) => [(e.clientX / W) * 2 - 1, 1 - (e.clientY / H) * 2];
  const projectLinks = $$('[data-project]');
  let moved = null, lit = [];
  const light = (t) => {
    lit.forEach((el) => el.classList.remove('lit'));
    lit = [];
    if (t?.skill) lit = $$(`[data-skill="${t.skill}"]`);
    if (t?.project !== undefined) lit = [projectLinks[t.project]];
    if (heroLeft < 0.2 && t?.to) lit.push(...$$(`.pin[data-pin="${t.to}"]`));
    lit.forEach((el) => el.classList.add('lit'));
  };
  desk.onKey(() => play('key'));
  addEventListener('pointermove', (e) => {
    if (!desk || e.pointerType === 'touch') return;
    [desk.pointer.x, desk.pointer.y] = ndc(e);
    moved = e.target === canvas ? [desk.pointer.x, desk.pointer.y] : 'away';
  }, { passive: true });
  document.addEventListener('pointerleave', () => { moved = 'away'; });
  canvas.addEventListener('click', (e) => {
    const t = desk?.clickAt(...ndc(e));
    if (!t) return;
    const name = t.name === 'bin' ? 'paper' : t.name;
    play(name);
    discovered(name);
    if (touch) {
      light(t);
      if (HOLD.has(t.name)) { t.on?.(); setTimeout(() => t.off?.(), 1100); }
      setTimeout(() => light(null), 1100);
    }
    if (!t.to) return;
    if (t.project !== undefined && t.to === current) open(projectLinks[t.project].href, '_blank', 'noopener');
    else if (t.to !== current) setTimeout(() => goTo(t.to), 450); // let the object react first
  });
  addEventListener('keydown', (e) => {
    if (!desk || e.repeat || $('dialog[open]') || e.target.closest?.('a,button,summary') || e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return;
    desk.type();
    play('key');
  });
  projectLinks.forEach((el, i) => {
    el.addEventListener('pointerenter', () => desk?.lift(i, true));
    el.addEventListener('pointerleave', () => desk?.lift(i, false));
  });
  $$('[data-skill]').forEach((el) => {
    el.addEventListener('pointerenter', () => desk?.pull(el.dataset.skill, true));
    el.addEventListener('pointerleave', () => desk?.pull(el.dataset.skill, false));
  });
  // Tilting the phone looks around the desk, on browsers that share the sensor without a permission prompt.
  // iPhones only share it after a tap, so they get a button once the visitor has started playing.
  const askTilt = window.DeviceOrientationEvent?.requestPermission;
  if (touch && askTilt && store.get('tilt') !== 'no') {
    tilt = document.createElement('button');
    tilt.type = 'button';
    tilt.className = 'btn hot tilt';
    tilt.textContent = 'Tilt to look around';
    tilt.hidden = !found.size;
    tilt.addEventListener('click', async () => {
      const answer = await askTilt.call(DeviceOrientationEvent).catch(() => 'denied');
      if (answer !== 'granted') store.set('tilt', 'no');
      tilt.remove();
    });
    pinBox.append(tilt);
  }
  if (touch) addEventListener('deviceorientation', (e) => {
    if (!desk || e.gamma === null) return;
    const clamp = (v) => Math.max(-1, Math.min(1, v));
    desk.pointer.x = clamp(e.gamma / 28);
    desk.pointer.y = clamp((45 - e.beta) / 32);
  }, { passive: true });

  /* ---------- loop, with a safety net for slow graphics ---------- */
  let frames = 0, spent = 0;
  const stop = () => {
    if (!desk) return;
    const old = desk;
    desk = null;
    gsap.ticker.remove(loop);
    ScrollTrigger.getAll().forEach((t) => t.kill());
    hideHint();
    pins.forEach(([el]) => el.removeAttribute('style'));
    pinBox.removeAttribute('style');
    bar.remove();
    tilt?.remove();
    keepPlace(() => root.classList.remove('live'));
    old.dispose();
  };
  const loop = (time, delta) => {
    if (!desk || covered || document.hidden) return;
    if (moved) {
      const t = moved === 'away' ? (desk.leave(), null) : desk.pointAt(...moved);
      canvas.style.cursor = t ? 'pointer' : '';
      light(t);
      moved = null;
    }
    desk.tick(Math.min(delta / 1000, 0.05));
    placePins();
    placeToy();
    if (force || delta > 3000) return; // a gap that long is a paused tab, not a slow frame
    spent += delta;
    if (++frames < 60 && (frames < 4 || spent < 2000)) return;
    const average = spent / frames;
    frames = spent = 0;
    if (average < 30) return;
    if (average > 150) stop();
    else if (dpr > 0.8) { dpr = dpr > 1 ? 1 : 0.75; fit(); } else if (average > 55) stop();
  };
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stop(); });
  document.addEventListener('visibilitychange', () => clipsFor(current));

  ScrollTrigger.create({ start: 0, end: 'max', onUpdate: steer, onRefresh: () => { measure(); steer(); } });
  $$('details').forEach((d) => d.addEventListener('toggle', () => { if (desk) ScrollTrigger.refresh(); }));
  addEventListener('resize', () => {
    // Phones fire resize when the address bar hides; only a width change matters there.
    if (!desk || (touch && innerWidth === W)) return;
    fit();
    ScrollTrigger.refresh();
  });

  keepPlace(() => root.classList.add('live'));
  fit();
  measure();
  steer();
  ScrollTrigger.refresh();
  gsap.ticker.lagSmoothing(0);
  gsap.ticker.add(loop);
  return { setNight: (n) => desk?.setNight(n) };
}
