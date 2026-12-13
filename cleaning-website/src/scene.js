import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

(function main () {
  const canvas = document.getElementById('gl');
  const lowPower = matchMedia('(max-width:820px)').matches;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowPower });
  } catch (e) { document.body.classList.add('no-gl'); return; }

  renderer.setPixelRatio(Math.min(devicePixelRatio, lowPower ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x06121f, 0.026);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 600);

  /* ---------- sky + floor ---------- */
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(400, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 p;void main(){float h=clamp(p.y*1.3+.1,0.,1.);vec3 a=vec3(.024,.07,.12);vec3 b=vec3(.06,.24,.42);gl_FragColor=vec4(mix(a,b,pow(h,1.3)),1.);}'
    })
  );
  scene.add(dome);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(700, 700),
    new THREE.MeshStandardMaterial({ color: 0x071b30, roughness: 0.55, metalness: 0.25, envMapIntensity: 0.25 })
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const grid = new THREE.GridHelper(700, 350, 0x1f6a88, 0x0e2c44);
  grid.position.y = 0.01; grid.material.transparent = true; grid.material.opacity = 0.35;
  scene.add(grid);

  /* ---------- lights ---------- */
  scene.add(new THREE.HemisphereLight(0x9fd8ff, 0x061423, 0.6));
  const sun = new THREE.DirectionalLight(0xffffff, 2.3); scene.add(sun);
  const aquaL = new THREE.PointLight(0x2de2d0, 140, 0, 2); scene.add(aquaL);
  const blueL = new THREE.PointLight(0x3b8cff, 120, 0, 2); scene.add(blueL);

  /* ---------- helpers ---------- */
  const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.05, ...o });
  const glow = (c, i = 1.5) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i, roughness: 0.3 });
  const glass = (c, o = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.06, metalness: 0.1, clearcoat: 1, iridescence: 0.6, transparent: true, opacity: 0.5, ...o });
  const box = (w, h, d, m, x, y, z, p) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); if (p) p.add(o); return o; };
  const cyl = (rt, rb, h, m, x, y, z, p, seg = 24) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); o.position.set(x, y, z); if (p) p.add(o); return o; };
  const rbox = (w, h, d, m, r = 0.08) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, r), m);
  const animators = [];

  function base (r = 3.4) {
    const g = new THREE.Group();
    cyl(r, r + 0.15, 0.3, mat(0x0d2a48, { metalness: 0.5, roughness: 0.3 }), 0, 0.15, 0, g, 80);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.05, 12, 120), glow(0x2de2d0, 2.4));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.3; g.add(ring);
    return g;
  }

  function windows (g, w, h, cols, rows, x0, y0, z, dx, dy, lit = 0.72) {
    const geo = new THREE.BoxGeometry(w, h, 0.05);
    const on = [], off = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) (Math.random() < lit ? on : off).push([x0 + c * dx, y0 + r * dy]);
    [[on, glow(0xfff0b8, 1.15)], [off, mat(0x24415f, { metalness: 0.6, roughness: 0.2 })]].forEach(([list, m]) => {
      const im = new THREE.InstancedMesh(geo, m, Math.max(list.length, 1)); const d = new THREE.Object3D();
      list.forEach(([x, y], i) => { d.position.set(x, y, z); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
      im.count = list.length; g.add(im);
    });
  }

  /* ---------- models ---------- */
  function core (c = 0x6fd8ff) {
    const g = new THREE.Group();
    const inner = new THREE.Group(); inner.position.y = 2.4; g.add(inner);
    const ico = new THREE.Mesh(new THREE.IcosahedronGeometry(1.35, 1), new THREE.MeshPhysicalMaterial({ color: c, metalness: 0.5, roughness: 0.12, clearcoat: 1, flatShading: true, transparent: true, opacity: 0.62 }));
    const wire = new THREE.Mesh(new THREE.IcosahedronGeometry(1.52, 1), new THREE.MeshBasicMaterial({ color: 0x2de2d0, wireframe: true, transparent: true, opacity: 0.4 }));
    const heart = new THREE.Mesh(new THREE.SphereGeometry(0.6, 32, 32), glow(0x2de2d0, 2.6));
    inner.add(ico, wire, heart);
    const rings = [];
    [[2.2, 0.2, 0], [2.6, 1.2, 0.8], [3.0, 0.5, 2]].forEach(([r, rx, rz], i) => {
      const pivot = new THREE.Group(); pivot.rotation.set(rx, 0, rz);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.025, 8, 128), glow(i === 1 ? 0xffc857 : 0x3b8cff, 1.6));
      ring.rotation.x = Math.PI / 2; pivot.add(ring);
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 16), glow(0xffffff, 2));
      pivot.add(dot); pivot.userData = { r, dot, s: 0.5 + i * 0.3 }; inner.add(pivot); rings.push(pivot);
    });
    g.add(base(3.2));
    animators.push((t, dt) => {
      ico.rotation.y += dt * 0.35; ico.rotation.x += dt * 0.15; wire.rotation.y -= dt * 0.2;
      inner.position.y = 2.4 + Math.sin(t * 1.1) * 0.15;
      heart.scale.setScalar(1 + Math.sin(t * 2.2) * 0.08);
      rings.forEach((p, i) => { p.rotation.y += dt * (0.2 + i * 0.1); const a = t * p.userData.s * 2; p.userData.dot.position.set(Math.cos(a) * p.userData.r, 0, Math.sin(a) * p.userData.r); });
    });
    return g;
  }

  function house () {
    const g = new THREE.Group();
    box(2.8, 1.7, 2.3, mat(0xf2f7ff), 0, 0.85, 0, g);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.45, 1.3, 4), mat(0x3b8cff, { roughness: 0.35 }));
    roof.rotation.y = Math.PI / 4; roof.scale.z = 0.9; roof.position.y = 2.3; g.add(roof);
    box(0.62, 1.05, 0.08, mat(0xffc857), -0.55, 0.53, 1.17, g);
    box(0.62, 0.55, 0.06, glow(0xffe3a0, 1.3), 0.7, 1.0, 1.16, g);
    box(0.62, 0.55, 0.06, glow(0xffe3a0, 1.3), -0.7, 1.15, -1.16, g);
    box(0.4, 0.9, 0.4, mat(0xb04a3a), 0.9, 2.6, -0.4, g);
    box(0.5, 0.06, 0.5, mat(0xdbe6f5), -0.55, 0.03, 1.5, g);
    cyl(0.1, 0.12, 0.7, mat(0x6b4a2e), 2.3, 0.35, 0.9, g, 12);
    [0.95, 1.5].forEach((y, i) => { const s = new THREE.Mesh(new THREE.SphereGeometry(0.62 - i * 0.18, 20, 20), mat(0x2fbf71, { roughness: 0.7 })); s.position.set(2.3, y, 0.9); g.add(s); });
    return g;
  }

  function hotel () {
    const g = new THREE.Group();
    box(4.0, 1.4, 2.7, mat(0xe9f2ff), 0, 0.7, 0, g);
    box(2.2, 5.2, 2.0, mat(0xcfe0f7, { metalness: 0.3, roughness: 0.3 }), 0, 4.0, 0, g);
    windows(g, 0.34, 0.4, 4, 10, -0.78, 1.75, 1.03, 0.52, 0.48);
    windows(g, 0.34, 0.4, 4, 10, 0.78, 1.75, -1.03, -0.52, 0.48);
    box(2.5, 0.55, 0.3, glow(0xffc857, 1.5), 0, 6.85, 0, g);
    box(1.7, 0.12, 1.1, mat(0x3b8cff), 0, 1.2, 1.7, g);
    [-0.75, 0.75].forEach(x => cyl(0.04, 0.04, 1.2, mat(0xdbe6f5), x, 0.6, 2.15, g, 8));
    box(1.0, 0.95, 0.06, glow(0x7fe9ff, 0.9), 0, 0.5, 1.37, g);
    windows(g, 0.5, 0.45, 5, 1, -1.5, 0.95, 1.37, 0.75, 0, 0.8);
    return g;
  }

  function restaurant () {
    const g = new THREE.Group();
    box(3.6, 1.9, 2.6, mat(0xffe2b8), 0, 0.95, 0, g);
    box(3.9, 0.2, 2.9, mat(0x8b2d2d), 0, 2.0, 0, g);
    for (let i = 0; i < 9; i++) {
      const s = box(0.4, 0.06, 1.1, mat(i % 2 ? 0xffffff : 0xe23d3d), -1.6 + i * 0.4, 1.78, 1.6, g); s.rotation.x = 0.4;
    }
    box(2.5, 0.9, 0.05, glow(0xffd28a, 1.0), 0, 0.85, 1.31, g);
    box(2.2, 0.5, 0.14, glow(0xff7a59, 1.6), 0, 2.55, 0.9, g);
    [-0.9, 0.9].forEach(x => cyl(0.04, 0.04, 0.5, mat(0xdbe6f5), x, 2.25, 0.9, g, 8));
    box(0.4, 0.9, 0.4, mat(0x8a5a44), 1.3, 2.5, -0.8, g);
    [-1.2, 1.2].forEach(x => {
      cyl(0.4, 0.4, 0.05, mat(0xffffff), x, 0.75, 2.7, g); cyl(0.04, 0.04, 0.7, mat(0x555e6b), x, 0.38, 2.7, g, 8);
      [-0.55, 0.55].forEach(dx => box(0.3, 0.45, 0.3, mat(0x3b8cff), x + dx, 0.25, 2.7, g));
    });
    const steam = []; for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4 })); g.add(s); steam.push(s); }
    animators.push(t => steam.forEach((s, i) => { const k = ((t * 0.35 + i / 5) % 1); s.position.set(1.3 + Math.sin(k * 6 + i) * 0.15, 3.0 + k * 1.8, -0.8); s.scale.setScalar(0.6 + k * 1.4); s.material.opacity = 0.45 * (1 - k); }));
    return g;
  }

  function office () {
    const g = new THREE.Group();
    const gm = mat(0x4fa3ff, { metalness: 0.85, roughness: 0.1 });
    box(2.1, 5.4, 2.1, gm, 0, 2.7, 0, g); box(1.7, 3.7, 1.7, gm, 2.0, 1.85, 0.3, g); box(1.5, 2.4, 1.5, gm, -1.9, 1.2, 0.2, g);
    [[0, 2.1, 5.4], [2.0, 1.7, 3.7], [-1.9, 1.5, 2.4]].forEach(([x, w, h]) => {
      const n = Math.floor(h / 0.55), im = new THREE.InstancedMesh(new THREE.BoxGeometry(w + 0.03, 0.14, w + 0.03), glow(0x9ff4ff, 0.7), n); const d = new THREE.Object3D();
      for (let i = 0; i < n; i++) { d.position.set(x, 0.4 + i * 0.55, x === 0 ? 0 : (x > 0 ? 0.3 : 0.2)); d.updateMatrix(); im.setMatrixAt(i, d.matrix); } g.add(im);
    });
    cyl(0.03, 0.05, 1.3, mat(0xdbe6f5), 0, 6.05, 0, g, 8);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 12), glow(0xff4d4d, 2.5)); tip.position.y = 6.7; g.add(tip);
    animators.push(t => { tip.material.emissiveIntensity = 1.2 + Math.abs(Math.sin(t * 2.4)) * 2; });
    return g;
  }

  function toolkit () {
    const g = new THREE.Group(); g.add(base(3.4));
    const items = [];
    // bucket
    const bucket = new THREE.Group();
    const bm = mat(0xffc857, { roughness: 0.35 }); bm.side = THREE.DoubleSide;
    bucket.add(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.46, 0.9, 40, 1, true), bm));
    cyl(0.46, 0.46, 0.05, bm, 0, -0.45, 0, bucket, 40);
    const water = new THREE.Mesh(new THREE.CircleGeometry(0.58, 40), glass(0x2de2d0, { opacity: 0.8 })); water.rotation.x = -Math.PI / 2; water.position.y = 0.3; bucket.add(water);
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.03, 8, 32, Math.PI), mat(0xcfd8e3, { metalness: 0.8 })); h.position.y = 0.45; bucket.add(h);
    bucket.position.set(-1.7, 0.9, 0.4); items.push(bucket);
    // mop
    const mop = new THREE.Group();
    cyl(0.04, 0.04, 3.0, mat(0xcfd8e3, { metalness: 0.8, roughness: 0.2 }), 0, 1.5, 0, mop, 12);
    box(0.9, 0.12, 0.4, mat(0x3b8cff), 0, 0.05, 0, mop);
    for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; cyl(0.03, 0.02, 0.55, mat(0xffffff), Math.cos(a) * 0.28, -0.25, Math.sin(a) * 0.14, mop, 6); }
    mop.position.set(1.9, 0.9, -0.2); mop.rotation.z = 0.28; mop.scale.setScalar(0.75); items.push(mop);
    // spray bottle
    const sp = new THREE.Group();
    const body = rbox(0.55, 1.0, 0.36, glass(0x3b8cff, { opacity: 0.75 }), 0.12); sp.add(body);
    box(0.4, 0.35, 0.37, glow(0x2de2d0, 0.8), 0, -0.1, 0, sp);
    cyl(0.1, 0.12, 0.25, mat(0xffffff), 0, 0.62, 0, sp, 16);
    box(0.55, 0.22, 0.24, mat(0xffffff), 0.12, 0.85, 0, sp); cyl(0.06, 0.06, 0.2, mat(0xffffff), 0.45, 0.85, 0, sp, 12).rotation.z = Math.PI / 2;
    box(0.08, 0.35, 0.1, mat(0xffc857), 0.0, 0.58, 0.2, sp).rotation.x = 0.3;
    sp.position.set(0.1, 1.5, 0.9); sp.rotation.y = -0.5; items.push(sp);
    // sponge
    const sg = new THREE.Group();
    sg.add(rbox(0.9, 0.3, 0.6, mat(0xffe14d, { roughness: 0.8 }), 0.08)); const gp = rbox(0.9, 0.12, 0.6, mat(0x2fbf71, { roughness: 0.8 }), 0.05); gp.position.y = 0.2; sg.add(gp);
    sg.position.set(-0.2, 0.6, -1.6); sg.rotation.y = 0.5; items.push(sg);
    items.forEach(i => g.add(i));
    const y0 = items.map(i => i.position.y);
    animators.push(t => items.forEach((it, i) => { it.position.y = y0[i] + Math.sin(t * 1.3 + i * 1.7) * 0.15; it.rotation.y += 0.004 * (i % 2 ? 1 : -1); }));
    return g;
  }

  function stack () {
    const g = new THREE.Group(); g.add(base(3.2));
    const cols = [0x10375f, 0x1b6fb5, 0x1cb3b0, 0x2de2d0]; const plates = [];
    cols.forEach((c, i) => { const p = rbox(3.0, 0.22, 3.0, mat(c, { metalness: 0.4, roughness: 0.25, emissive: c, emissiveIntensity: 0.15 }), 0.1); g.add(p); plates.push(p); const e = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.015, 6, 4), glow(0xffffff, 1)); });
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), glow(0xffc857, 2)); g.add(star);
    animators.push(t => { const gap = 0.55 + (Math.sin(t * 0.9) * 0.5 + 0.5) * 0.45; plates.forEach((p, i) => { p.position.y = 0.6 + i * gap; p.rotation.y = Math.sin(t * 0.5 + i) * 0.25 * (i / 3); }); star.position.y = 0.6 + 3 * gap + 0.75; star.rotation.y = t; });
    return g;
  }

  function label (txt) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    x.fillStyle = 'rgba(0,0,0,0)'; x.fillRect(0, 0, 128, 128); x.font = '800 84px Outfit, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = '#04121d'; x.fillText(txt, 64, 70);
    return new THREE.CanvasTexture(c);
  }
  function orbs () {
    const g = new THREE.Group(); const spheres = [];
    const cols = [0x2de2d0, 0x35b9e8, 0x3b8cff, 0xffc857]; const pts = [];
    cols.forEach((c, i) => {
      const x = -4.8 + i * 3.2, y = 1.3 + (i % 2) * 0.7;
      const s = new THREE.Group(); s.position.set(x, y, 0);
      s.add(new THREE.Mesh(new THREE.SphereGeometry(0.85, 48, 48), new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.1, clearcoat: 1, metalness: 0.2, emissive: c, emissiveIntensity: 0.25 })));
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: label(String(i + 1)), depthTest: false })); sp.scale.setScalar(1.3); sp.renderOrder = 5; s.add(sp);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.025, 8, 64), glow(c, 1.8)); ring.rotation.x = 1.2; s.add(ring);
      g.add(s); spheres.push(s); pts.push(new THREE.Vector3(x, y, 0));
    });
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.035, 8), glow(0x2de2d0, 1.6)); g.add(tube);
    animators.push((t) => spheres.forEach((s, i) => { s.position.y = pts[i].y + Math.sin(t * 1.4 + i) * 0.2; s.children[2].rotation.z = t * 0.6 + i; s.scale.setScalar(1 + Math.sin(t * 2 + i) * 0.04); }));
    return g;
  }

  /* ---------- stations ---------- */
  const SP = 26;
  // side: where the model appears on screen (1 right, -1 left, 0 centre)
  const defs = [
    { id: 'home', make: () => core(), side: 1, dist: 11, camH: 3.6, lookY: 2.4 },
    { id: 'apartment', make: house, side: -1, dist: 11.5, camH: 3.6, lookY: 1.7, service: ['Apartment / Home', 'Regular cleaning'], hit: true },
    { id: 'hotel', make: hotel, side: 1, dist: 17, camH: 4.6, lookY: 3.4, mo: 0.2, service: ['Hotel', 'Recurring contract'], hit: true },
    { id: 'restaurant', make: restaurant, side: -1, dist: 11.5, camH: 3.6, lookY: 1.6, service: ['Restaurant / Kitchen', 'Deep cleaning'], hit: true },
    { id: 'office', make: office, side: 1, dist: 15, camH: 4.2, lookY: 2.8, mo: 0.27, service: ['Office / Commercial', 'Recurring contract'], hit: true },
    { id: 'more', make: toolkit, side: -1, dist: 10.5, camH: 3.4, lookY: 1.4 },
    { id: 'why', make: stack, side: 1, dist: 11.5, camH: 3.4, lookY: 1.8 },
    { id: 'process', make: orbs, side: 0, dist: 13, camH: 2.6, lookY: -1.1 },
    { id: 'inquiry', make: () => core(0xffd98a), side: -1, dist: 11, camH: 3.6, lookY: 2.4 }
  ];
  const secs = defs.map(d => document.querySelector(`[data-st="${d.id}"]`));
  const hitGroups = [];
  defs.forEach((d, i) => {
    const holder = new THREE.Group(); holder.position.set(0, 0, -i * SP);
    const inner = d.make(); if (d.hit) { const b = base(3.5); holder.add(b); inner.position.y = 0.3; }
    holder.add(inner); scene.add(holder); d.holder = holder; d.model = inner; d.z = -i * SP;
    if (d.hit) { inner.userData.service = d.service; inner.userData.name = d.id; hitGroups.push(inner); inner.userData.s = 1; }
  });

  /* ---------- ambient: bubbles + sparkles ---------- */
  const bubbleCount = lowPower ? 45 : 95, bubbles = [];
  const bGeo = new THREE.SphereGeometry(1, 24, 24);
  const bMat = new THREE.MeshPhysicalMaterial({ color: 0xbfefff, roughness: 0.02, metalness: 0, transparent: true, opacity: 0.22, iridescence: 1, clearcoat: 1, envMapIntensity: 2, depthWrite: false });
  const Z0 = -SP * (defs.length - 1) - 12, ZR = SP * (defs.length - 1) + 30;
  for (let i = 0; i < bubbleCount; i++) {
    const m = new THREE.Mesh(bGeo, bMat); const s = 0.1 + Math.random() * 0.4; m.scale.setScalar(s);
    m.position.set((Math.random() - 0.5) * 30, Math.random() * 13, Z0 + Math.random() * ZR);
    m.userData = { v: 0.25 + Math.random() * 0.5, ph: Math.random() * 6, a: Math.random() * 0.6 }; scene.add(m); bubbles.push(m);
  }
  const sc = document.createElement('canvas'); sc.width = sc.height = 64; const sx = sc.getContext('2d');
  const sg = sx.createRadialGradient(32, 32, 0, 32, 32, 32); sg.addColorStop(0, 'rgba(255,255,255,1)'); sg.addColorStop(0.25, 'rgba(120,240,255,.7)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
  sx.fillStyle = sg; sx.fillRect(0, 0, 64, 64); sx.fillStyle = 'rgba(255,255,255,.9)'; sx.fillRect(31, 6, 2, 52); sx.fillRect(6, 31, 52, 2);
  const N = lowPower ? 350 : 800, sPos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { sPos[i * 3] = (Math.random() - 0.5) * 34; sPos[i * 3 + 1] = Math.random() * 14; sPos[i * 3 + 2] = Z0 + Math.random() * ZR; }
  const sGeo = new THREE.BufferGeometry(); sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  const sparks = new THREE.Points(sGeo, new THREE.PointsMaterial({ size: 0.34, map: new THREE.CanvasTexture(sc), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: 0x9ff4ff }));
  scene.add(sparks);

  /* ---------- camera rig ---------- */
  const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  let W = 1, H = 1, narrow = false;
  function layout () {
    W = innerWidth; H = innerHeight; narrow = W < 860;
    renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix();
    const asp = W / H;
    defs.forEach(d => {
      const half = tan * d.dist * asp; const shift = narrow ? 0 : half * 0.42 * d.side;
      const L = new THREE.Vector3(-shift, d.lookY - (narrow ? d.dist * (d.mo || 0.38) : 0), d.z);
      const C = new THREE.Vector3(L.x - (narrow ? 0 : d.side * 1.8), d.camH + (narrow ? 0.6 : 0), d.z + d.dist * (narrow ? 1.6 : 1));
      d.camPos = C; d.look = L;
    });
    centers = secs.map(s => s.offsetTop + s.offsetHeight / 2);
  }
  let centers = [];
  const camPos = new THREE.Vector3(), look = new THREE.Vector3(), tPos = new THREE.Vector3(), tLook = new THREE.Vector3();
  const ss = x => x * x * (3 - 2 * x);
  let px = 0, py = 0, tpx = 0, tpy = 0, current = 0, snapped = false;

  function target () {
    const y = scrollY + H * 0.5; let i = 0;
    while (i < centers.length - 1 && y >= centers[i + 1]) i++;
    let k = 0;
    if (i < centers.length - 1) k = ss(Math.min(1, Math.max(0, ((y - centers[i]) / (centers[i + 1] - centers[i]) - 0.18) / 0.64)));
    const a = defs[i], b = defs[Math.min(i + 1, defs.length - 1)];
    tPos.lerpVectors(a.camPos, b.camPos, k); tLook.lerpVectors(a.look, b.look, k);
    tPos.y += Math.sin(k * Math.PI) * 3.2; tPos.x += Math.sin(k * Math.PI) * (a.side - b.side) * 1.2;
    current = k > 0.5 ? i + 1 : i;
  }

  /* ---------- interaction ---------- */
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(); let hovered = null, pointerMoved = false;
  const hint = document.getElementById('hint');
  const ui = e => e.target.closest && e.target.closest('.panel,nav,form,a,button,.card,.dots,.step,.hero-cta');
  addEventListener('pointermove', e => {
    tpx = (e.clientX / W - 0.5) * 2; tpy = (e.clientY / H - 0.5) * 2;
    mouse.set((e.clientX / W) * 2 - 1, -(e.clientY / H) * 2 + 1); pointerMoved = !ui(e);
    if (ui(e)) { hovered = null; hint.classList.remove('on'); document.body.style.cursor = ''; }
  });
  addEventListener('click', e => {
    if (ui(e) || !hovered) return;
    window.pickService && window.pickService(hovered.userData.service[0], hovered.userData.service[1]);
  });
  function pick () {
    if (!pointerMoved) return; pointerMoved = false;
    ray.setFromCamera(mouse, camera);
    const hit = ray.intersectObjects(hitGroups, true)[0];
    let g = null; if (hit) { let o = hit.object; while (o && !hitGroups.includes(o)) o = o.parent; g = o; }
    hovered = g; document.body.style.cursor = g ? 'pointer' : '';
    if (g) { hint.textContent = 'Click to request a quote for: ' + g.userData.service[0]; hint.classList.add('on'); } else hint.classList.remove('on');
  }

  /* ---------- loop ---------- */
  const clock = new THREE.Clock(); let first = true;
  function frame () {
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    target();
    const damp = snapped ? 1 - Math.exp(-dt * 4.5) : 1; snapped = true;
    camPos.lerp(tPos, damp); look.lerp(tLook, damp);
    px += (tpx - px) * 0.05; py += (tpy - py) * 0.05;
    camera.position.set(camPos.x + px * 0.7, camPos.y - py * 0.35, camPos.z); camera.lookAt(look);
    dome.position.copy(camera.position);
    sun.position.set(camera.position.x + 6, 11, camera.position.z + 6); sun.target.position.copy(look); sun.target.updateMatrixWorld();
    aquaL.position.set(camera.position.x - 6, 4, camera.position.z + 1); blueL.position.set(camera.position.x + 6, 3, camera.position.z - 4);

    animators.forEach(f => f(t, dt));
    defs.forEach((d, i) => { if (d.hit) { const g = d.model; const s = hovered === g ? 1.07 : 1; g.userData.s += (s - g.userData.s) * 0.12; g.scale.setScalar(g.userData.s); g.rotation.y = Math.sin(t * 0.45 + i) * 0.3 + (hovered === g ? 0.15 : 0); } });
    bubbles.forEach(b => { const u = b.userData; b.position.y += u.v * dt; b.position.x += Math.sin(t * 0.8 + u.ph) * 0.004; if (b.position.y > 14) b.position.y = 0; });
    const p = sGeo.attributes.position.array; for (let i = 0; i < N; i++) { p[i * 3 + 1] += dt * 0.25; if (p[i * 3 + 1] > 14) p[i * 3 + 1] = 0; } sGeo.attributes.position.needsUpdate = true;
    pick();
    document.dispatchEvent(new CustomEvent('station', { detail: current }));
    renderer.render(scene, camera);
    if (first) { first = false; document.body.classList.add('ready'); }
    requestAnimationFrame(frame);
  }
  addEventListener('resize', layout);
  addEventListener('load', layout);
  if (document.fonts) document.fonts.ready.then(layout);
  layout(); requestAnimationFrame(frame);
  window.__three = { scene, camera };
})();
