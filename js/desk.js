// The 3D desk. Everything is built from primitives, so there are no model files to load.
// Each object is a "thing" with its own hover and click behaviour (see the THINGS section).
import * as T from '../vendor/three.module.min.js';

// Camera stops: position, look-at, vertical fov, and how far the subject sits from centre (fraction of the viewport).
export const VIEWS = {
  hero: { p: [-3.4, 3.5, 14.6], l: [-0.1, 1, 0], f: 33, s: [0.19, 0.01], a: 1.6 },
  monitor: { p: [-1.5, 1.9, 6], l: [-0.55, 1.3, -0.4], f: 40, s: [0.17, 0], a: 1.756 },
  laptop: { p: [1, 1.5, 4.2], l: [2.15, 0.5, 0], f: 40, s: [-0.17, 0.02], a: 1.756 },
  notes: { p: [-0.75, 3.15, 2.5], l: [-0.35, 3.05, -1.7], f: 40, s: [-0.24, 0], a: 1.756 },
  shelf: { p: [2.7, 3.1, 2.9], l: [2.4, 3, -1.3], f: 42, s: [-0.2, 0], a: 1.756 },
  drawer: { p: [2, 1.75, 4.6], l: [2.35, -0.5, 1.7], f: 36, s: [-0.22, 0], a: 1.756 },
  about: { p: [-2.4, 3.2, 2.9], l: [-2.72, 3.08, -1.6], f: 42, s: [0.2, 0], a: 1.756 },
  mug: { p: [0.3, 1.35, 3.7], l: [1, 0.3, 0.4], f: 38, s: [0.2, 0.05], a: 1.756 },
};

// The same stops framed for phones and upright tablets: the subject sits in the top part, above the card.
const PORTRAIT = {
  hero: { p: [-1.3, 3.2, 15.2], l: [0.05, 1.15, 0], f: 53, s: [0, 0.12], a: 0.4621 },
  monitor: { p: [-1.4, 1.8, 5.6], l: [-0.55, 1.25, -0.4], f: 42, s: [0, -0.27], a: 1.22 },
  laptop: { p: [1.3, 1.4, 3.6], l: [2.1, 0.45, 0], f: 42, s: [0, -0.27], a: 1.22 },
  notes: { p: [-0.4, 3.2, 2.6], l: [-0.2, 3.2, -1.7], f: 34, s: [0, -0.27], a: 1.7 },
  shelf: { p: [1.9, 3.1, 3.6], l: [2.3, 3, -1.3], f: 44, s: [0, -0.27], a: 1.39 },
  drawer: { p: [2.05, 1.6, 4.3], l: [2.35, -0.5, 1.7], f: 40, s: [0, -0.27], a: 1.22 },
  about: { p: [-2.5, 3.2, 2.6], l: [-2.72, 3.05, -1.6], f: 48, s: [0, -0.27], a: 1.39 },
  mug: { p: [0.5, 1.3, 3.9], l: [1.02, 0.3, 0.4], f: 44, s: [0, 0.13], a: 0.4621 },
};

const PINS = {
  lamp: [-2.5, -0.22, 1.45],
  monitor: [-0.55, 2.44, -0.6], laptop: [2.35, 1.12, -0.35], shelf: [2.3, 3.98, -1.1],
  about: [-1.95, 3.9, -1.6], drawer: [2.35, -0.3, 1.8], mug: [1.05, 0.45, 0.55],
};

const INK = '#10332d', CREAM = '#f7efe4', WOOD = '#e38b4d', CORAL = '#ff6b4a', SUN = '#ffc23d', BLUE = '#2b7de0', GREEN = '#1f8a5f';
const lerp = (a, b, t) => a + (b - a) * t;

export async function createDesk({ canvas, gsap, assets = 'assets/', onTheme = () => {}, strict = false, lite = false }) {
  const R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: strict });
  R.shadowMap.enabled = true;
  R.shadowMap.type = T.PCFShadowMap;
  R.shadowMap.autoUpdate = false;
  R.toneMapping = T.NoToneMapping;

  const scene = new T.Scene();
  const things = [];
  const loader = new T.TextureLoader();
  const loadTex = async (file) => {
    const t = await loader.loadAsync(assets + file);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const [gridTex, xcTex, certTex] = await Promise.all([
    loadTex('growthgrid-home.jpg'), loadTex('xconcile-home.jpg'), loadTex('claude-certified-developer-foundations.webp'),
    document.fonts.load('700 40px Rubik').catch(() => {}),
  ]);

  /* ---------- helpers ---------- */
  const materials = new Map();
  const mat = (color, extra) => {
    if (extra) return new T.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
    if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({ color, roughness: 0.6 }));
    return materials.get(color);
  };
  const v3 = (...a) => new T.Vector3(...a);
  const group = (x, y, z, parent = scene) => {
    const g = new T.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };
  const mesh = (geo, material, x = 0, y = 0, z = 0, parent = scene, cast = true) => {
    const m = new T.Mesh(geo, typeof material === 'string' ? mat(material) : material);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const cyl = (rt, rb, h, seg = 32, open = false) => new T.CylinderGeometry(rt, rb, h, seg, 1, open);
  const box = (w, h, d, r = 0.06, seg = 4) => {
    const b = Math.min(r, w / 2.01, h / 2.01, d / 2.01), W = w / 2 - b, H = h / 2 - b, s = new T.Shape();
    s.moveTo(-W, -H); s.lineTo(W, -H); s.lineTo(W, H); s.lineTo(-W, H); s.closePath();
    const g = new T.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: seg });
    g.translate(0, 0, -(d - 2 * b) / 2);
    return g;
  };
  const label = (lines, { bg, fg = INK, w, h, size = 62, px = 512 }) => {
    const c = document.createElement('canvas');
    c.width = px;
    c.height = Math.round((px * h) / w);
    const g = c.getContext('2d');
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); }
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    [].concat(lines).forEach((t, i, all) => {
      g.font = `700 ${[].concat(size)[i] || size}px Rubik, sans-serif`;
      g.fillText(t, c.width / 2, (c.height * (i + 1)) / (all.length + 1) + (i ? 6 : 0));
    });
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const decal = (map, w, h, parent, x, y, z, transparent = false) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map, roughness: 0.85, transparent }));
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const screen = (map, w, h, parent, y, z) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }));
    m.position.set(0, y, z);
    parent.add(m);
    return m;
  };

  const canvasTexture = (w, h, draw) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d'));
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };

  let shadowUntil = 0;
  const wake = (seconds = 1.4) => { shadowUntil = Math.max(shadowUntil, performance.now() + seconds * 1000); };
  // Register an interactive object. `to` is the page section it belongs to.
  const thing = (root, def) => {
    const t = { root, ...def };
    root.userData.thing = t;
    things.push(t);
    return t;
  };
  const tw = (target, vars) => { wake((vars.duration || 0.5) * ((vars.repeat || 0) + 1) + (vars.delay || 0) + 0.2); return gsap.to(target, { overwrite: 'auto', ...vars }); };

  /* ---------- room ---------- */
  const wallMat = new T.MeshStandardMaterial({ roughness: 0.9 }), floorMat = new T.MeshStandardMaterial({ roughness: 0.9 });
  mesh(new T.PlaneGeometry(60, 30), wallMat, 0, 8, -1.75, scene, false);
  mesh(new T.PlaneGeometry(60, 30), floorMat, 0, -3, 5, scene, false).rotation.x = -Math.PI / 2;
  mesh(cyl(3.3, 3.3, 0.05, 80), CREAM, -0.2, -2.97, 1.3, scene, false);
  mesh(cyl(2.75, 2.75, 0.06, 80), '#ff8a66', -0.2, -2.965, 1.3, scene, false);

  mesh(box(7.4, 0.2, 2.9, 0.08), WOOD, 0, -0.1, 0);
  for (const x of [-3.2, 3.2]) for (const z of [-1.1, 1.1]) mesh(cyl(0.09, 0.06, 2.85, 18), CREAM, x, -1.6, z);

  /* ---------- THINGS ---------- */

  // Monitor: turns towards the pointer, shows the visitor's cursor, reboots on click.
  const monitor = group(-0.55, 0, -0.65);
  mesh(box(0.35, 0.9, 0.12, 0.04), CREAM, 0, 0.42, -0.1, monitor);
  mesh(box(1.25, 0.08, 0.7, 0.04), CREAM, 0, 0.04, 0.05, monitor);
  const panel = group(0, 1.42, 0, monitor);
  mesh(box(3.5, 1.95, 0.16, 0.07), INK, 0, 0, 0, panel);
  const gridScreen = screen(gridTex, 3.3, 1.707, panel, 0.03, 0.09);
  const arrowShape = new T.Shape([[0, 0], [0, -0.15], [0.036, -0.115], [0.062, -0.17], [0.085, -0.16], [0.06, -0.106], [0.108, -0.104]].map((p) => new T.Vector2(...p)));
  const pointerOnScreen = new T.Mesh(new T.ShapeGeometry(arrowShape), new T.MeshBasicMaterial({ color: '#ffffff' }));
  pointerOnScreen.position.set(0.5, -0.2, 0.1);
  pointerOnScreen.raycast = () => {};
  panel.add(pointerOnScreen);
  const reboot = (s) => {
    gsap.killTweensOf([s.scale, s.material.color]);
    gsap.timeline()
      .to(s.scale, { y: 0.012, duration: 0.14, ease: 'power3.in' })
      .to(s.scale, { x: 0.01, duration: 0.12 })
      .set(s.material.color, { r: 0.1, g: 0.1, b: 0.1 })
      .set(s.scale, { x: 1, y: 1, delay: 0.35 })
      .to(s.material.color, { r: 1, g: 1, b: 1, duration: 0.5, ease: 'steps(5)' });
  };
  thing(monitor, {
    name: 'monitor', to: 'monitor',
    on: () => tw(panel.rotation, { x: -0.05, duration: 0.4, ease: 'back.out(3)' }),
    off: () => tw(panel.rotation, { x: 0, duration: 0.5 }),
    click: () => reboot(gridScreen),
  });

  // Laptop: lid nods on hover, closes and reopens on click.
  const laptop = group(2.15, 0.05, 0.1);
  laptop.rotation.y = -0.42;
  mesh(box(1.75, 0.08, 1.15, 0.035), '#dfe7ea', 0, 0, 0, laptop);
  mesh(new T.PlaneGeometry(1.5, 0.55), '#2a3f45', 0, 0.045, -0.15, laptop, false).rotation.x = -Math.PI / 2;
  const lid = group(0, 0.03, -0.56, laptop);
  lid.rotation.x = -0.28;
  mesh(box(1.75, 1, 0.05, 0.03), '#dfe7ea', 0, 0.5, 0, lid);
  const xcScreen = screen(xcTex, 1.64, 0.85, lid, 0.5, 0.03);
  let lidBusy = false;
  thing(laptop, {
    name: 'laptop', to: 'laptop',
    on: () => lidBusy || tw(lid.rotation, { x: -0.12, duration: 0.35, ease: 'back.out(2)' }),
    off: () => lidBusy || tw(lid.rotation, { x: -0.28, duration: 0.6, ease: 'elastic.out(1,.5)' }),
    click: () => {
      if (lidBusy) return;
      lidBusy = true;
      wake(2.6);
      gsap.killTweensOf(lid.rotation);
      gsap.timeline({ onComplete: () => { lidBusy = false; } })
        .to(lid.rotation, { x: 1.5, duration: 0.45, ease: 'power2.in' })
        .set(xcScreen.material.color, { r: 0.05, g: 0.05, b: 0.05 })
        .to(lid.rotation, { x: -0.28, duration: 0.9, delay: 0.25, ease: 'back.out(1.6)' })
        .to(xcScreen.material.color, { r: 1, g: 1, b: 1, duration: 0.4, ease: 'steps(4)' }, '-=.4');
    },
  });

  // Keyboard: the key under the pointer goes down, a click sends a wave, and real typing presses keys too.
  const keyboard = group(-0.6, 0.05, 0.72);
  mesh(box(1.9, 0.1, 0.62, 0.04), CREAM, 0, 0, 0, keyboard);
  const keyGeo = box(0.115, 0.06, 0.115, 0.025, 2), keys = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 13; c++) {
    const colour = (r === 3 && c === 12) || (r === 0 && c === 0) ? CORAL : (c + r) % 7 ? '#ffffff' : SUN;
    const k = mesh(keyGeo, colour, -0.83 + c * 0.138, 0.075, -0.21 + r * 0.14, keyboard, false);
    k.userData.key = keys.length;
    keys.push(k);
  }
  const press = (i, delay = 0) => gsap.fromTo(keys[i].position, { y: 0.075 }, { y: 0.035, duration: 0.07, delay, yoyo: true, repeat: 1, overwrite: true });
  let lastKey = -1;
  thing(keyboard, {
    name: 'keyboard',
    move: (hit) => {
      const k = hit.object.userData.key;
      if (k !== undefined && k !== lastKey) { press(k); onKey(); }
      lastKey = k ?? -1;
    },
    click: (hit) => {
      const from = keys[hit?.object.userData.key ?? 26].position;
      keys.forEach((k, i) => press(i, k.position.distanceTo(from) * 0.35));
    },
  });

  // Mouse: scurries across the desk.
  const mouse = group(0.68, 0, 0.74);
  mouse.rotation.y = -0.1;
  const mouseGeo = new T.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2);
  {
    // Flatten the dome, make the back fuller than the front, and map the texture from above.
    const p = mouseGeo.attributes.position, uv = mouseGeo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      uv.setXY(i, x / 2 + 0.5, 0.5 - z / 2);
      p.setXYZ(i, x * (0.128 + 0.012 * z), Math.pow(y, 0.62) * (0.078 + 0.018 * z), z * 0.215);
    }
    mouseGeo.computeVertexNormals();
  }
  const mouseTop = canvasTexture(256, 256, (g) => {
    g.fillStyle = '#f4f7f6';
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#8ba39c';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(128, 0); g.lineTo(128, 112);
    g.moveTo(0, 122); g.quadraticCurveTo(128, 100, 256, 122);
    g.stroke();
  });
  mesh(mouseGeo, new T.MeshStandardMaterial({ map: mouseTop, roughness: 0.5 }), 0, 0.004, 0, mouse);
  mesh(cyl(0.026, 0.026, 0.024, 18), CORAL, 0, 0.062, -0.115, mouse, false).rotation.z = Math.PI / 2;
  const cable = new T.CatmullRomCurve3([v3(0, 0.03, -0.2), v3(0.01, 0.014, -0.45), v3(0.16, 0.014, -0.75), v3(0.1, 0.014, -1.15), v3(-0.2, 0.014, -1.7)]);
  mesh(new T.TubeGeometry(cable, 40, 0.011, 8), '#dfe9e5', 0, 0, 0, mouse, false);
  thing(mouse, {
    name: 'mouse',
    on: () => tw(mouse.rotation, { keyframes: { y: [-0.1, 0.12, -0.3, -0.1] }, duration: 0.4 }),
    click: () => tw(mouse.position, { keyframes: { x: [0.68, 0.6, 0.74, 0.66, 0.68], z: [0.74, 0.92, 1.05, 0.88, 0.74] }, duration: 0.9, ease: 'power1.inOut' }),
  });

  // Mug: always steaming, steams harder on hover, wobbles on click.
  const mug = group(1.05, 0, 0.55);
  mesh(cyl(0.18, 0.16, 0.38, 40), CORAL, 0, 0.19, 0, mug);
  const coffee = mesh(cyl(0.155, 0.155, 0.01, 40), '#4a2417', 0, 0.383, 0, mug, false);
  mesh(new T.TorusGeometry(0.11, 0.033, 14, 30), CORAL, 0.19, 0.2, 0, mug);
  const puffCanvas = document.createElement('canvas');
  puffCanvas.width = puffCanvas.height = 64;
  const pg = puffCanvas.getContext('2d'), grad = pg.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,.9)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  pg.fillStyle = grad;
  pg.fillRect(0, 0, 64, 64);
  const puffTex = new T.CanvasTexture(puffCanvas);
  const steam = Array.from({ length: 12 }, (_, i) => {
    const s = new T.Sprite(new T.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0 }));
    s.raycast = () => {};
    s.userData.o = i / 12;
    mug.add(s);
    return s;
  });
  const heat = { v: 0.42 };
  thing(mug, {
    name: 'mug', to: 'mug',
    on: () => { gsap.to(heat, { v: 0.95, duration: 0.4 }); tw(mug.rotation, { y: 0.35, duration: 0.5, ease: 'back.out(2)' }); },
    off: () => { gsap.to(heat, { v: 0.42, duration: 1.5 }); tw(mug.rotation, { y: 0, duration: 0.6 }); },
    click: () => {
      tw(mug.rotation, { keyframes: { z: [0, 0.16, -0.12, 0.07, -0.03, 0] }, duration: 0.9 });
      gsap.to(coffee.rotation, { keyframes: { z: [0, -0.14, 0.12, -0.06, 0] }, duration: 1 });
    },
  });

  // Plant: sways gently, rustles when touched.
  const plant = group(-3.05, 0, -0.55);
  mesh(cyl(0.3, 0.22, 0.46, 40), '#ffffff', 0, 0.23, 0, plant);
  const leafGeo = new T.SphereGeometry(0.17, 18, 12), leaves = [];
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4, l = mesh(leafGeo, i % 3 ? GREEN : '#2fa873', Math.cos(a) * (0.1 + i * 0.02), 0.72 + i * 0.05, Math.sin(a) * (0.1 + i * 0.014), plant);
    l.scale.set(0.55, 1.75, 0.3);
    l.rotation.set(Math.sin(a) * 0.6, -a, -Math.cos(a) * 0.75);
    leaves.push({ l, x: l.rotation.x, z: l.rotation.z, o: a });
  }
  const breeze = { v: 0.035, s: 1.3 };
  const rustle = (v) => { wake(1.6); gsap.fromTo(breeze, { v }, { v: 0.035, duration: 1.6, ease: 'power2.out', overwrite: true }); };
  thing(plant, { name: 'plant', on: () => rustle(0.14), click: () => { rustle(0.3); tw(plant.scale, { keyframes: { y: [1, 0.92, 1.08, 1], x: [1, 1.05, 0.97, 1] }, duration: 0.6 }); } });

  // Lamp: head nods, click is the light switch for the whole page.
  const lamp = group(0, 0, 0);
  mesh(cyl(0.3, 0.33, 0.08, 40), SUN, -2.55, 0.04, 0.45, lamp);
  const rod = (a, b) => {
    const d = b.clone().sub(a), k = mesh(cyl(0.035, 0.035, d.length(), 14), SUN, 0, 0, 0, lamp);
    k.position.copy(a).add(b).multiplyScalar(0.5);
    k.quaternion.setFromUnitVectors(v3(0, 1, 0), d.normalize());
  };
  rod(v3(-2.55, 0.05, 0.45), v3(-2.95, 1.15, 0.35));
  rod(v3(-2.95, 1.15, 0.35), v3(-2.35, 1.95, 0.4));
  mesh(new T.SphereGeometry(0.07, 18, 12), INK, -2.95, 1.15, 0.35, lamp);
  const head = group(-2.35, 1.95, 0.4, lamp);
  const shadeMat = mat(SUN, { side: T.DoubleSide, emissive: '#ffab2e' });
  mesh(cyl(0.1, 0.33, 0.42, 40, true), shadeMat, 0.1, -0.1, 0.02, head).rotation.z = 0.6;
  const bulbMat = new T.MeshBasicMaterial({ color: '#fff6d8' });
  const bulb = new T.Mesh(new T.SphereGeometry(0.12, 18, 12), bulbMat);
  bulb.position.set(0.15, -0.19, 0.02);
  head.add(bulb);
  thing(lamp, {
    name: 'lamp',
    on: () => tw(head.rotation, { z: -0.14, duration: 0.35, ease: 'back.out(3)' }),
    off: () => tw(head.rotation, { z: 0, duration: 0.7, ease: 'elastic.out(1,.4)' }),
    click: () => { tw(head.rotation, { keyframes: { z: [0, 0.2, 0] }, duration: 0.35 }); onTheme(); },
  });

  // Books: each one slides out on its own.
  mesh(box(3.1, 0.12, 0.75, 0.04), WOOD, 2.35, 2.5, -1.35);
  const books = [];
  let bx = 1;
  [['React', BLUE], ['Next.js', INK], ['TypeScript', '#ffffff'], ['Node.js', GREEN], ['Three.js', CORAL], ['MongoDB', SUN], ['Python', CREAM], ['Docker', BLUE]].forEach(([name, colour], i) => {
    const w = 0.27 + (i % 3) * 0.03, h = 1.05 + ((i * 37) % 5) * 0.07;
    const b = group(bx + w / 2, 2.56, -1.32);
    mesh(box(w, h, 0.52, 0.02, 2), colour, 0, h / 2, 0, b);
    const dark = ['#ffffff', SUN, CREAM, CORAL].includes(colour);
    decal(label(name, { fg: dark ? INK : '#ffffff', w: 0.98, h: 0.184 }), 0.98, 0.184, b, 0, h / 2, 0.265, true).rotation.z = -Math.PI / 2;
    bx += w + 0.03;
    books.push(b);
    thing(b, {
      name: 'book', to: 'shelf', skill: name,
      on: () => { tw(b.position, { z: -1.05, duration: 0.35, ease: 'back.out(2)' }); tw(b.rotation, { x: 0.1, duration: 0.35 }); },
      off: () => { tw(b.position, { z: -1.32, y: 2.56, duration: 0.45 }); tw(b.rotation, { x: 0, y: 0, z: 0, duration: 0.45 }); },
      click: () => {
        tw(b.position, { keyframes: { y: [2.56, 2.86, 2.56] }, duration: 0.6, ease: 'power1.inOut' });
        books.forEach((o, j) => j !== i && tw(o.rotation, { keyframes: { z: [0, (j < i ? 1 : -1) * 0.05, 0] }, duration: 0.5, delay: Math.abs(j - i) * 0.04 }));
      },
    });
  });

  // Certificate: hangs from a nail and swings.
  const cert = group(-1.95, 3.88, -1.68);
  mesh(box(1.5, 1.2, 0.09, 0.03), '#ffffff', 0, -0.63, 0, cert);
  const ratio = certTex.image.width / certTex.image.height, cw = Math.min(1.36, 1.06 * ratio);
  const paper = new T.Mesh(new T.PlaneGeometry(cw, cw / ratio), new T.MeshStandardMaterial({ map: certTex, roughness: 0.9 }));
  paper.position.set(0, -0.63, 0.06);
  cert.add(paper);
  const swing = (a) => tw(cert.rotation, { keyframes: { z: [0, a, -a * 0.7, a * 0.4, -a * 0.2, 0] }, duration: 1.8, ease: 'sine.inOut' });
  thing(cert, { name: 'certificate', to: 'about', on: () => swing(0.05), click: () => swing(0.16) });

  // Sticky notes: lift from the bottom edge on hover, flutter on click.
  [['1,500+', 'page views', '#ffd667', -0.86, 0.05], ['~50%', 'faster images', '#ff9d80', -0.2, -0.04], ['2.5 wks', 'CI/CD setup', '#a9d6ff', 0.46, 0.03]].forEach(([a, b, colour, x, tilt]) => {
    const n = group(x, 3.46, -1.7);
    n.rotation.z = tilt;
    mesh(box(0.6, 0.6, 0.02, 0.008, 1), colour, 0, -0.24, 0, n);
    decal(label([a, b], { bg: colour, w: 0.58, h: 0.58, size: [118, 56] }), 0.58, 0.58, n, 0, -0.24, 0.0125);
    mesh(new T.SphereGeometry(0.035, 14, 10), INK, 0, 0, 0.03, n);
    thing(n, {
      name: 'note', to: 'notes',
      on: () => tw(n.rotation, { x: -0.38, duration: 0.35, ease: 'power2.out' }),
      off: () => tw(n.rotation, { x: 0, z: tilt, duration: 0.8, ease: 'bounce.out' }),
      click: () => tw(n.rotation, { keyframes: { x: [-0.38, -0.95, -0.1, -0.7, -0.2, -0.38], z: [tilt, 0.16, -0.12, 0.08, tilt] }, duration: 1.1 }),
    });
  });

  // Graduation cap: hops, and gets thrown in the air on click.
  mesh(box(1.35, 0.1, 0.7, 0.035), WOOD, -3.6, 2.55, -1.38);
  const cap = group(-3.87, 2.6, -1.3);
  cap.rotation.y = 0.35;
  mesh(cyl(0.2, 0.23, 0.2, 36), INK, 0, 0.1, 0, cap);
  mesh(box(0.66, 0.66, 0.035, 0.012, 2), '#17463e', 0, 0.22, 0, cap).rotation.x = Math.PI / 2;
  mesh(new T.SphereGeometry(0.03, 12, 8), SUN, 0, 0.25, 0, cap, false);
  mesh(box(0.02, 0.02, 0.3, 0.005, 1), SUN, 0, 0.245, 0.16, cap, false);
  const tassel = group(0, 0.24, 0.335, cap);
  mesh(cyl(0.018, 0.03, 0.24, 12), SUN, 0, -0.11, 0, tassel, false);
  const swishTassel = () => gsap.to(tassel.rotation, { keyframes: { z: [0, 0.6, -0.45, 0.25, -0.1, 0] }, duration: 1.4, overwrite: true });
  let capBusy = false;
  thing(cap, {
    name: 'cap', to: 'about',
    on: () => { swishTassel(); if (!capBusy) tw(cap.position, { keyframes: { y: [2.6, 2.72, 2.6] }, duration: 0.4 }); },
    click: () => {
      if (capBusy) return;
      capBusy = true;
      wake(1.6);
      swishTassel();
      gsap.killTweensOf(cap.position);
      gsap.timeline({ onComplete: () => { capBusy = false; } })
        .to(cap.position, { y: 3.75, duration: 0.5, ease: 'power2.out' })
        .to(cap.position, { y: 2.6, duration: 0.6, ease: 'bounce.out' })
        .fromTo(cap.rotation, { z: 0, y: 0.35 }, { z: Math.PI * 2, y: 0.35 + Math.PI * 2, duration: 0.85, ease: 'power1.inOut' }, 0);
    },
  });

  // Trophy: wiggles, spins and throws confetti on click.
  const trophy = group(-3.27, 2.6, -1.3);
  const bronze = mat('#d98a45', { metalness: 0.35, roughness: 0.3 });
  mesh(box(0.3, 0.13, 0.3, 0.02, 2), INK, 0, 0.065, 0, trophy);
  mesh(new T.LatheGeometry([[0, 0.13], [0.09, 0.13], [0.03, 0.2], [0.03, 0.27], [0.13, 0.34], [0.17, 0.46], [0.18, 0.6], [0.155, 0.6], [0.14, 0.46], [0, 0.36]].map((p) => new T.Vector2(...p)), 36), bronze, 0, 0, 0, trophy);
  for (const x of [-1, 1]) mesh(new T.TorusGeometry(0.08, 0.017, 10, 24), bronze, x * 0.19, 0.49, 0, trophy);
  decal(label('3', { w: 0.13, h: 0.13, size: 400 }), 0.13, 0.13, trophy, 0, 0.49, 0.182, true);
  const bitGeo = new T.PlaneGeometry(0.05, 0.03);
  const confetti = Array.from({ length: 40 }, (_, i) => {
    const m = new T.Mesh(bitGeo, new T.MeshBasicMaterial({ color: [SUN, CORAL, BLUE, '#ffffff', '#2fa873'][i % 5], side: T.DoubleSide }));
    m.visible = false;
    m.raycast = () => {};
    m.userData.v = v3();
    scene.add(m);
    return m;
  });
  const throwConfetti = (at) => confetti.forEach((c) => {
    c.position.copy(at);
    c.userData.v.set((Math.random() - 0.5) * 2, 1.6 + Math.random() * 1.8, 0.5 + Math.random() * 0.9);
    c.userData.life = 1.8 + Math.random() * 0.7;
    c.visible = true;
  });
  thing(trophy, {
    name: 'trophy', to: 'about',
    on: () => tw(trophy.rotation, { keyframes: { z: [0, 0.1, -0.08, 0.04, 0] }, duration: 0.6 }),
    click: () => {
      wake(1.5);
      gsap.fromTo(trophy.rotation, { y: 0 }, { y: Math.PI * 4, duration: 1.3, ease: 'power3.out' });
      throwConfetti(v3(-3.27, 3.2, -1.2));
    },
  });

  // Drawer: slides on its own rails; each folder inside lifts separately.
  mesh(box(1.9, 0.85, 2.2, 0.08), CREAM, 2.35, -0.66, 0);
  const drawer = group(2.35, -0.66, 0);
  mesh(box(1.62, 0.52, 0.07, 0.03), '#ffffff', 0, 0, 2.12, drawer);
  mesh(cyl(0.045, 0.045, 0.42, 14), INK, 0, 0, 2.2, drawer).rotation.z = Math.PI / 2;
  mesh(box(1.5, 0.05, 1.05, 0.02, 2), '#e9dfd0', 0, -0.22, 1.6, drawer);
  for (const x of [-0.75, 0.75]) mesh(box(0.05, 0.4, 1.05, 0.02, 2), CREAM, x, -0.04, 1.6, drawer);
  const folders = [];
  let drawerOpen = true;
  const slide = (open, extra = 0) => {
    drawerOpen = open;
    tw(drawer.position, { z: open ? extra : -0.93, duration: 0.7, ease: open ? 'back.out(1.3)' : 'power2.inOut' });
  };
  thing(drawer, {
    name: 'drawer', to: 'drawer',
    on: () => drawerOpen ? tw(drawer.position, { z: -0.12, duration: 0.3 }) : tw(drawer.position, { z: -0.8, duration: 0.3 }),
    off: () => slide(drawerOpen),
    click: () => slide(!drawerOpen),
  });
  ['API Mock CLI', 'CLEAR', 'Nexus Business', 'AI Quizzer', 'Smart Docs', 'PixelCrypt'].forEach((name, i) => {
    const f = group(0, 0, 1.52 + i * 0.1, drawer), x = [-0.42, 0, 0.42][i % 3], colour = [BLUE, SUN, CORAL, GREEN, CREAM, BLUE][i];
    mesh(box(1.36, 0.42, 0.035, 0.015, 2), colour, 0, 0, 0, f).rotation.x = -0.12;
    mesh(box(0.44, 0.17, 0.03, 0.012, 2), colour, x, 0.25, -0.03, f);
    decal(label(name, { bg: '#ffffff', w: 0.41, h: 0.12, size: 58 }), 0.41, 0.12, f, x, 0.26, -0.012);
    folders.push(thing(f, {
      name: 'folder', to: 'drawer', project: i,
      on: () => tw(f.position, { y: 0.2, duration: 0.3, ease: 'back.out(2.5)' }),
      off: () => tw(f.position, { y: 0, duration: 0.4 }),
      click: () => tw(f.position, { keyframes: { y: [0.2, 0.42, 0.2] }, duration: 0.5 }),
    }));
  });

  // Bin and paper ball: click either one to take the shot.
  const bin = group(-2.35, -2.97, 0.35);
  mesh(cyl(0.42, 0.33, 0.85, 40, true), mat(BLUE, { side: T.DoubleSide }), 0, 0.42, 0, bin);
  const ballGeo = new T.IcosahedronGeometry(0.17, 0);
  mesh(ballGeo, '#ffffff', 0, 0.87, 0, bin);
  mesh(ballGeo, '#ffffff', 0.17, 0.82, 0.15, bin);
  const ball = group(-1.6, -2.8, 1.1);
  mesh(ballGeo, '#ffffff', 0, 0, 0, ball);
  let shooting = false;
  const wobbleBin = () => tw(bin.rotation, { keyframes: { z: [0, 0.09, -0.07, 0.03, 0] }, duration: 0.6 });
  const shoot = () => {
    if (shooting) return;
    shooting = true;
    wake(4.5);
    gsap.timeline({ onComplete: () => { shooting = false; } })
      .to(ball.position, { x: -2.35, z: 0.35, duration: 0.8, ease: 'none' }, 0)
      .to(ball.position, { y: -0.7, duration: 0.42, ease: 'power2.out' }, 0)
      .to(ball.position, { y: -2.15, duration: 0.38, ease: 'power2.in' }, 0.42)
      .to(ball.rotation, { x: 7, z: 5, duration: 0.8, ease: 'none' }, 0)
      .add(wobbleBin, 0.8)
      .set(ball.scale, { x: 0.001, y: 0.001, z: 0.001 }, 0.85)
      .set(ball.position, { x: -1.6, y: -2.8, z: 1.1 }, 2.6)
      .to(ball.scale, { x: 1, y: 1, z: 1, duration: 0.5, ease: 'back.out(3)' }, 2.7);
  };
  thing(bin, { name: 'bin', on: wobbleBin, click: shoot });
  thing(ball, { name: 'paper', on: () => shooting || tw(ball.rotation, { y: '+=1.2', duration: 0.5 }), click: shoot });

  // Wall clock: shows the real time in Ahmedabad.
  const clockFace = group(1.93, 1.93, -1.72);
  mesh(cyl(0.31, 0.31, 0.06, 48), INK, 0, 0, 0, clockFace).rotation.x = Math.PI / 2;
  const dial = canvasTexture(256, 256, (g) => {
    g.fillStyle = '#fffaf0';
    g.fillRect(0, 0, 256, 256);
    g.translate(128, 128);
    for (let i = 0; i < 12; i++) { g.fillStyle = i % 3 ? '#9db8af' : INK; g.fillRect(-4, -112, 8, i % 3 ? 14 : 24); g.rotate(Math.PI / 6); }
  });
  const dialMesh = new T.Mesh(new T.CircleGeometry(0.27, 48), new T.MeshStandardMaterial({ map: dial, roughness: 0.9 }));
  dialMesh.position.z = 0.032;
  clockFace.add(dialMesh);
  const hand = (len, w, colour, z) => { const g = group(0, 0, z, clockFace); mesh(box(w, len, 0.012, 0.004, 1), colour, 0, len / 2 - 0.02, 0, g, false); return g; };
  const hours = hand(0.15, 0.026, INK, 0.042), minutes = hand(0.215, 0.018, INK, 0.05), seconds = hand(0.23, 0.008, CORAL, 0.058);
  const spin = { v: 0 };
  let clockStill = false;
  const setHands = () => {
    const d = clockStill ? new Date(Date.UTC(2026, 0, 1, 4, 38, 30)) : new Date();
    const s = (d.getTime() / 1000 + 19800) % 43200; // India is UTC+5:30 all year
    hours.rotation.z = -(s / 43200) * Math.PI * 2 - spin.v;
    minutes.rotation.z = -((s % 3600) / 3600) * Math.PI * 2 - spin.v * 3;
    seconds.rotation.z = -(Math.floor(s % 60) / 60) * Math.PI * 2;
  };
  thing(clockFace, {
    name: 'clock',
    on: () => tw(clockFace.rotation, { keyframes: { z: [0, 0.12, -0.09, 0.04, 0] }, duration: 0.6 }),
    click: () => gsap.fromTo(spin, { v: 0 }, { v: Math.PI * 2, duration: 1.2, ease: 'power2.inOut', onComplete: () => { spin.v = 0; } }),
  });

  // Desk figure, after the cartoon avatar: head on a spring, waves back.
  const figure = group(3.32, 0, 0.62);
  figure.rotation.y = -0.42;
  const SKIN = '#cf9470', HAIR = '#2b1d18', SHIRT = '#2173c4', ball2 = new T.SphereGeometry(1, 28, 20);
  const blob = (colour, x, y, z, sx, sy, sz, parent) => { const m = mesh(ball2, colour, x, y, z, parent); m.scale.set(sx, sy, sz); return m; };
  mesh(cyl(0.21, 0.23, 0.06, 40), INK, 0, 0.03, 0, figure);
  mesh(cyl(0.125, 0.15, 0.26, 28), SHIRT, 0, 0.18, 0, figure);
  blob(SHIRT, 0, 0.31, 0, 0.128, 0.05, 0.128, figure);
  const arm = (side) => { const g = group(side * 0.125, 0.29, 0, figure); mesh(new T.CapsuleGeometry(0.036, 0.08, 4, 12), SHIRT, 0, -0.05, 0, g); mesh(new T.CapsuleGeometry(0.028, 0.06, 4, 12), SKIN, 0, -0.13, 0, g); blob(SKIN, 0, -0.185, 0, 0.038, 0.042, 0.03, g); return g; };
  const waving = arm(-1), resting = arm(1);
  resting.rotation.z = 0.32;
  waving.rotation.z = -2.45;
  const noggin = group(0, 0.33, 0, figure);
  mesh(cyl(0.04, 0.045, 0.08, 16), SKIN, 0, 0.02, 0, noggin);
  blob(SKIN, 0, 0.24, 0, 0.18, 0.2, 0.175, noggin);
  for (const x of [-1, 1]) blob(SKIN, x * 0.18, 0.23, 0, 0.032, 0.045, 0.025, noggin);
  const hairCap = mesh(new T.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.42), HAIR, 0, 0.255, -0.022, noggin);
  hairCap.scale.set(0.196, 0.215, 0.19);
  hairCap.rotation.x = -0.24;
  blob(HAIR, -0.03, 0.425, 0.085, 0.13, 0.05, 0.075, noggin).rotation.z = 0.14;
  const beard = mesh(new T.SphereGeometry(1, 28, 14, 0, Math.PI * 2, Math.PI * 0.6, Math.PI * 0.4), HAIR, 0, 0.245, 0.012, noggin);
  beard.scale.set(0.19, 0.212, 0.186);
  blob(HAIR, 0, 0.186, 0.168, 0.062, 0.014, 0.02, noggin);
  blob('#b9675c', 0, 0.158, 0.178, 0.036, 0.011, 0.014, noggin);
  blob(SKIN, 0, 0.222, 0.182, 0.022, 0.03, 0.024, noggin);
  const rim = new T.TorusGeometry(0.052, 0.007, 8, 28);
  for (const x of [-1, 1]) {
    blob('#ffffff', x * 0.066, 0.262, 0.158, 0.027, 0.021, 0.014, noggin);
    blob('#3a2318', x * 0.066, 0.262, 0.17, 0.012, 0.014, 0.008, noggin);
    mesh(rim, '#7a4a52', x * 0.066, 0.26, 0.186, noggin, false);
    blob(HAIR, x * 0.068, 0.328, 0.166, 0.044, 0.01, 0.014, noggin).rotation.z = x * -0.1;
  }
  mesh(cyl(0.006, 0.006, 0.03, 8), '#7a4a52', 0, 0.266, 0.192, noggin, false).rotation.z = Math.PI / 2;
  const hi = new T.Sprite(new T.SpriteMaterial({ map: canvasTexture(256, 160, (g) => {
    g.fillStyle = '#ffffff';
    g.beginPath(); g.roundRect(8, 8, 240, 112, 34); g.fill();
    g.beginPath(); g.moveTo(80, 112); g.lineTo(98, 154); g.lineTo(132, 112); g.fill();
    g.fillStyle = INK;
    g.font = '700 74px Rubik, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('Hi!', 128, 70);
  }), transparent: true, depthTest: false }));
  hi.position.set(0.1, 1.06, 0.1);
  hi.scale.set(0, 0, 1);
  hi.raycast = () => {};
  figure.add(hi);
  const bob = { v: 0 };
  const wave = (big) => {
    tw(waving.rotation, { keyframes: { z: big ? [-2.45, -2.95, -2.05, -2.95, -2.05, -2.45] : [-2.45, -2.8, -2.2, -2.45] }, duration: big ? 1.3 : 0.7 });
    gsap.fromTo(bob, { v: big ? 0.22 : 0.1 }, { v: 0, duration: 1.6, ease: 'power2.out', overwrite: true });
  };
  thing(figure, {
    name: 'arshit', to: 'mug',
    on: () => wave(false),
    click: () => {
      wave(true);
      gsap.killTweensOf(hi.scale);
      gsap.timeline().to(hi.scale, { x: 0.5, y: 0.3125, duration: 0.35, ease: 'back.out(2.5)' }).to(hi.scale, { x: 0, y: 0, duration: 0.2, delay: 1.3 });
    },
  });

  /* ---------- light ---------- */
  const envScene = new T.Scene();
  envScene.background = new T.Color('#9fb5b0');
  const glow = new T.Mesh(new T.SphereGeometry(3, 20, 12), new T.MeshBasicMaterial({ color: new T.Color(5, 4.7, 4.2) }));
  glow.position.set(-5, 7, 5);
  envScene.add(glow);
  const pmrem = new T.PMREMGenerator(R), env = pmrem.fromScene(envScene, 0.04).texture;
  const lit = new Set();
  scene.traverse((o) => { if (o.material?.isMeshStandardMaterial) lit.add(o.material); });
  lit.forEach((m) => { m.envMap = env; });

  const hemi = new T.HemisphereLight();
  scene.add(hemi);
  const suns = (lite ? [[0, 0]] : [[0, 0], [0.5, 0.2], [-0.45, -0.35]]).map(([a, b]) => {
    const d = new T.DirectionalLight();
    d.position.set(-5 + a * 0.7, 8 + b * 0.7, 7 - a * 0.5);
    d.castShadow = true;
    d.shadow.mapSize.setScalar(2048);
    Object.assign(d.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7 });
    d.shadow.radius = lite ? 3 : 4.5;
    d.shadow.bias = -0.0004;
    d.shadow.normalBias = 0.02;
    scene.add(d);
    return d;
  });
  const spot = new T.SpotLight('#ffd08a', 0, 9, 0.95, 0.7, 2);
  spot.position.set(-2.2, 1.72, 0.42);
  spot.target.position.set(-1.3, 0, 0.5);
  spot.castShadow = !lite;
  spot.shadow.mapSize.set(1024, 1024);
  spot.shadow.bias = -0.001;
  scene.add(spot, spot.target);
  const lampsAtNight = [[spot, 46]];
  [['#ffc277', 9, 7, [-2.6, 2.5, -0.6]], ['#59f0b0', 4.5, 5, [-0.55, 1.3, 0.5]], ['#8fd0ff', 2.2, 3.5, [2, 0.7, 0.7]], ['#ffc277', 7, 6, [2.3, 4.7, -0.4]]].forEach(([c, power, dist, pos]) => {
    const p = new T.PointLight(c, 0, dist, 2);
    p.position.set(...pos);
    scene.add(p);
    lampsAtNight.push([p, power]);
  });

  const C = (a, b) => [new T.Color(a), new T.Color(b)];
  const pal = {
    wall: C('#c4eadf', '#2f6f6c'), floor: C('#aadccd', '#2a5f5e'), sky: C('#ffffff', '#7fa8d8'), ground: C('#a5d8c8', '#163a44'),
    sun: C('#fff0da', '#8fb4ff'), bulb: C('#fff6d8', '#ffdf9a'),
  };
  const mood = { n: 0 };
  const applyMood = () => {
    const n = mood.n, mix = (target, [a, b]) => target.lerpColors(a, b, n);
    mix(wallMat.color, pal.wall);
    mix(floorMat.color, pal.floor);
    mix(hemi.color, pal.sky);
    mix(hemi.groundColor, pal.ground);
    mix(bulbMat.color, pal.bulb);
    shadeMat.emissiveIntensity = 0.75 * n;
    hemi.intensity = lerp(1.35, 0.55, n);
    suns.forEach((s) => { mix(s.color, pal.sun); s.intensity = lerp(2.25, 0.35, n) / suns.length; });
    lampsAtNight.forEach(([l, p]) => { l.intensity = p * n; });
    lit.forEach((m) => { m.envMapIntensity = lerp(0.32, 0.07, n); });
  };
  const setNight = (on, instant) => {
    gsap.killTweensOf(mood);
    if (instant) { mood.n = on ? 1 : 0; applyMood(); wake(0.3); return; }
    gsap.to(mood, { n: on ? 1 : 0, duration: 0.7, ease: 'power2.inOut', onUpdate: applyMood });
  };
  applyMood();

  /* ---------- camera ---------- */
  const cam = new T.PerspectiveCamera(33, 1, 0.1, 100);
  const CUSTOM = {};
  const viewOf = (name) => CUSTOM[name] || (portrait ? PORTRAIT : VIEWS)[name];
  let portrait = false, heroFloor = 0;
  const now = { p: v3(...VIEWS.hero.p), l: v3(...VIEWS.hero.l), h: 0, s: [...VIEWS.hero.s] };
  const goal = { p: v3(), l: v3(), h: 0, s: [0, 0] };
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  let W = 1, H = 1;
  // On phones the overview starts just below the intro text, whatever the screen height.
  const heroShift = () => {
    if (!portrait) return Math.max(0, 760 - H) / H * 0.3; // short desktop windows: clear the header
    return Math.min(0.34, Math.max(0.02, (heroFloor + 20 + 0.53 * Math.min(W, H * 0.8)) / H - 0.5)) - PORTRAIT.hero.s[1];
  };
  // Keep the same horizontal framing when the window is narrower than the view was designed for.
  const halfHeight = (v) => Math.tan((v.f * Math.PI) / 360) * (portrait ? (v.a / (W / H)) * Math.max(1, W / (H * 0.8)) : Math.max(1, v.a / (W / H)));
  const aim = (from, to, t) => {
    const a = viewOf(from), b = viewOf(to);
    goal.p.set(...a.p).lerp(v3(...b.p), t);
    goal.l.set(...a.l).lerp(v3(...b.l), t);
    // Pull back a little mid-flight so the move reads as a glide, not a slide.
    goal.p.z += Math.sin(Math.PI * t) * (portrait ? 0.5 : 1.1);
    goal.h = lerp(halfHeight(a), halfHeight(b), t);
    const drop = (v) => (v === VIEWS.hero || v === PORTRAIT.hero ? heroShift() : 0);
    goal.s = [lerp(a.s[0], b.s[0], t), lerp(a.s[1] + drop(a), b.s[1] + drop(b), t)];
  };
  const placeCamera = (k, drift) => {
    now.p.lerp(goal.p, k);
    now.l.lerp(goal.l, k);
    now.h = now.h ? lerp(now.h, goal.h, k) : goal.h;
    now.s = now.s.map((s, i) => lerp(s, goal.s[i], k));
    const reach = now.p.distanceTo(now.l) * drift;
    cam.position.set(now.p.x + pointer.sx * reach, now.p.y + pointer.sy * reach * 0.6, now.p.z);
    cam.lookAt(now.l);
    cam.fov = (Math.atan(now.h) * 360) / Math.PI;
    cam.aspect = W / H;
    cam.setViewOffset(W, H, -now.s[0] * W, -now.s[1] * H, W, H);
    cam.updateMatrixWorld();
  };
  const resize = (w, h, dpr, upright = false, floor = 0) => {
    W = w; H = h; portrait = upright; heroFloor = floor;
    R.setPixelRatio(dpr);
    R.setSize(w, h, false);
  };
  const project = () => Object.fromEntries(Object.entries(PINS).map(([k, p]) => {
    const q = v3(...p).project(cam);
    return [k, [(q.x + 1) / 2, (1 - q.y) / 2]];
  }));

  /* ---------- clips on the screens ---------- */
  const clips = {};
  const addClip = (name, target, file) => {
    const el = document.createElement('video');
    Object.assign(el, { src: assets + 'clips/' + file, muted: true, loop: true, playsInline: true, preload: 'none', crossOrigin: 'anonymous' });
    clips[name] = { el, start() {
      if (!el.paused) return;
      el.play().then(() => {
        if (clips[name].shown) return;
        clips[name].shown = true;
        const map = new T.VideoTexture(el);
        map.colorSpace = T.SRGBColorSpace;
        target.material.map = map;
        target.material.needsUpdate = true;
      }).catch(() => {});
    } };
  };
  addClip('monitor', gridScreen, 'growthgrid.mp4');
  addClip('laptop', xcScreen, 'xconcile.mp4');
  const playClips = (names) => Object.entries(clips).forEach(([n, c]) => (names.includes(n) ? c.start() : c.el.pause()));

  /* ---------- pointer ---------- */
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  let hovered = null;
  const pick = (x, y) => {
    ray.setFromCamera(ndc.set(x, y), cam);
    const hit = ray.intersectObjects(scene.children, true)[0];
    let o = hit?.object;
    while (o && !o.userData.thing) o = o.parent;
    return o ? { thing: o.userData.thing, hit } : null;
  };
  const hover = (t) => {
    if (t === hovered) return;
    hovered?.off?.();
    hovered = t;
    t?.on?.();
  };
  let onKey = () => {};
  const pointAt = (x, y) => {
    const got = pick(x, y);
    hover(got?.thing || null);
    got?.thing.move?.(got.hit);
    return got?.thing || null;
  };
  const clickAt = (x, y) => {
    const got = pick(x, y);
    got?.thing.click?.(got.hit);
    return got?.thing || null;
  };

  /* ---------- life ---------- */
  // Now and then something moves by itself, but only while the visitor is not touching anything.
  const by = (n) => things.filter((t) => t.name === n);
  const any = (a) => a[Math.floor(Math.random() * a.length)];
  const nudge = (t) => { t.on?.(); gsap.delayedCall(0.7, () => { if (hovered !== t) t.off?.(); }); };
  const idleActs = [
    () => { for (let i = 0; i < 9; i++) press(Math.floor(Math.random() * keys.length), i * 0.13); },
    () => nudge(any(by('book'))), () => nudge(any(by('note'))), () => nudge(any(folders)),
    () => rustle(0.12), () => swishTassel(), () => nudge(by('mouse')[0]), () => swing(0.03), () => wave(false),
  ];
  let nextIdle = 3, clock = 0;
  const tick = (dt) => {
    clock += dt;
    pointer.sx = lerp(pointer.sx, pointer.x, 1 - Math.exp(-dt * 4));
    pointer.sy = lerp(pointer.sy, pointer.y, 1 - Math.exp(-dt * 4));
    placeCamera(1 - Math.exp(-dt * 5.5), 0.035);

    panel.rotation.y = pointer.sx * 0.05;
    pointerOnScreen.position.x = pointer.sx * 1.5;
    pointerOnScreen.position.y = 0.05 + pointer.sy * 0.75;
    leaves.forEach(({ l, x, z, o }) => {
      l.rotation.z = z + Math.sin(clock * breeze.s + o) * breeze.v;
      l.rotation.x = x + Math.cos(clock * breeze.s * 1.4 + o) * breeze.v * 0.7;
    });
    steam.forEach((s) => {
      const u = (clock * 0.22 + s.userData.o) % 1;
      s.position.set(Math.sin(u * 5 + s.userData.o * 9 + clock * 0.5) * 0.06 * (0.4 + u), 0.42 + u * 0.75, 0);
      s.scale.setScalar(0.12 + u * 0.24);
      s.material.opacity = Math.sin(Math.PI * u) * heat.v * 0.55;
    });
    confetti.forEach((c) => {
      if (!c.visible) return;
      c.userData.life -= dt;
      if (c.userData.life < 0) { c.visible = false; return; }
      c.userData.v.y -= 4.2 * dt;
      c.position.addScaledVector(c.userData.v, dt);
      c.rotation.x += dt * 9;
      c.rotation.y += dt * 6;
    });
    setHands();
    noggin.rotation.z = Math.sin(clock * 13) * bob.v + Math.sin(clock * 1.6) * 0.018;
    noggin.rotation.x = Math.cos(clock * 11) * bob.v * 0.5;
    if (hovered) nextIdle = clock + 4;
    else if (clock > nextIdle) { any(idleActs)(); nextIdle = clock + 2.5 + Math.random() * 3; }

    if (performance.now() < shadowUntil) R.shadowMap.needsUpdate = true;
    R.render(scene, cam);
  };

  const ready = async () => {
    aim('hero', 'hero', 0);
    placeCamera(1, 0);
    await R.compileAsync(scene, cam);
    R.shadowMap.needsUpdate = true;
    R.render(scene, cam);
  };

  return {
    playClips,
    onKey: (fn) => { onKey = fn; },
    nudgeLamp: () => nudge(by('lamp')[0]),
    celebrate: (view) => throwConfetti(v3(...viewOf(view).l).lerp(v3(...viewOf(view).p), 0.35)),
    things, pointer, resize, aim, tick, project, ready, setNight, pointAt, clickAt,
    leave: () => hover(null),
    // For keyboard users: where an object is on screen, and playing with it without a pointer.
    spot: (name) => {
      const b = new T.Box3().setFromObject(by(name)[0].root), q = b.getCenter(v3(0, 0, 0)).setY(b.max.y).project(cam);
      return [(q.x + 1) / 2, (1 - q.y) / 2];
    },
    touch: (name) => nudge(by(name)[0]),
    use: (name) => { const t = by(name)[0]; t.click({ point: t.root.getWorldPosition(v3(0, 0, 0)), object: t.root }); },
    type: () => press(Math.floor(Math.random() * keys.length)),
    openDrawer: () => drawerOpen || slide(true),
    // Hovering a project in the page lifts its folder, hovering a skill pulls its book.
    lift: (i, on) => (on ? folders[i]?.on() : folders[i]?.off()),
    pull: (name, on) => { const b = by('book').find((t) => t.skill === name); if (b) (on ? b.on() : b.off()); },
    dispose: () => { Object.values(clips).forEach((c) => c.el.pause()); R.dispose(); pmrem.dispose(); },
    // Used by the script that renders the still images.
    shot: (view, w, h, type = 'image/webp', quality = 0.86) => {
      resize(w, h, 1);
      const v = typeof view === 'string' ? VIEWS[view] : view;
      clockStill = true;
      setHands();
      CUSTOM.shot = { a: w / h, ...v };
      aim('shot', 'shot', 0);
      placeCamera(1, 0);
      delete CUSTOM.shot;
      pointerOnScreen.visible = false;
      steam.forEach((s) => { s.material.opacity = 0; });
      R.shadowMap.needsUpdate = true;
      R.render(scene, cam);
      const url = canvas.toDataURL(type, quality);
      return { url, pins: project() };
    },
  };
}
