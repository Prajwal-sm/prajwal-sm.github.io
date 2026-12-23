// Scroll drives the robot from one small scene to the next.
(() => {
  'use strict';
  const T = window.THREE, { sin, cos, abs, min, max, exp, PI, hypot, floor, atan2 } = Math;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, k) => a + (b - a) * k;
  const smooth = (v, a = 0, b = 1) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
  const ease = (rate, dt) => 1 - exp(-rate * dt);
  const sections = [...document.querySelectorAll('main section')], stays = sections.map(s => s.firstElementChild);

  // sky: background and floor. accent: the one strong colour of a scene.
  // spot: where the robot stops, from the middle of the scene. wide, high: how much has to be in view.
  const STOPS = [
    { sky: '#d9e6f7', accent: '#2563ff', spot: [0, 6.6], wide: 19.5, high: 13, turn: 0, look: [0, 1.2, 2.6] },
    { sky: '#bfe0fb', accent: '#1668f5', spot: [-8.6, 3.6], wide: 23, high: 15, turn: -.34, look: [-.3, .6, .2] },
    { sky: '#c5efd6', accent: '#0d9f5c', spot: [-4.4, 5.4], wide: 20.5, high: 14, turn: .3, look: [.7, .8, .6] },
    { sky: '#dfd6fd', accent: '#6b3df5', spot: [-6.6, 4.4], wide: 19, high: 14, turn: -.3, look: [-.5, 1.4, 0] },
    { sky: '#fdd3df', accent: '#e62e6b', spot: [-4.2, 5.2], wide: 18.5, high: 13, turn: .3, look: [1, .8, .2] },
    { sky: '#c9ecef', accent: '#078a99', spot: [-6, 3.6], wide: 18, high: 15.5, turn: -.26, look: [-.6, 2.6, 0] },
    { sky: '#d9e6f7', accent: '#2563ff', spot: [0, .4], wide: 11, high: 8.5, turn: .2, look: [0, 1.3, 0] },
  ];
  const GAP = 34, LAST = STOPS.length - 1;
  STOPS.forEach((s, i) => { s.x = i * GAP; s.skyColor = new T.Color(s.sky); s.accentColor = new T.Color(s.accent); });

  // ---------------------------------------------------------------- scroll
  let height = stays[0].offsetHeight;
  const travel = () => sections[1].offsetTop;  // scroll distance from one stop to the next
  const progress = () => {
    const t = clamp(scrollY / travel(), 0, LAST), i = min(LAST - 1, floor(t));
    const hold = 1 - height / travel();       // the text rests, then the robot drives
    return i + smooth(t - i, hold * .9, .97);
  };
  const nav = document.querySelector('.stops');
  sections.forEach(s => {
    const a = document.createElement('a'), label = document.createElement('span');
    a.href = '#' + s.id; label.textContent = s.dataset.name; a.append(label); nav.append(a);
  });
  const goTo = i => scrollTo({ top: sections[clamp(i, 0, LAST)].offsetTop, behavior: calm ? 'auto' : 'smooth' });
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'), i = a ? sections.findIndex(s => '#' + s.id === a.getAttribute('href')) : -1;
    if (i >= 0) { e.preventDefault(); goTo(i); }
  });
  let current = -1;
  const page = () => {
    const t = scrollY / travel(), hold = 1 - height / travel();
    stays.forEach((el, i) => {
      const d = t - i, o = d < 0 ? smooth(d, -.34, -.08) : i === LAST ? 1 : 1 - smooth(d, hold - .02, hold + .15);
      el.style.opacity = o; el.style.visibility = o < .02 ? 'hidden' : '';
    });
    const n = clamp(Math.round(t - .1), 0, LAST);
    if (n === current) return;
    nav.children[current]?.removeAttribute('aria-current');
    nav.children[current = n].setAttribute('aria-current', 'true');
  };
  addEventListener('keydown', e => {
    const by = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key];
    if (by && !e.altKey && !e.metaKey && !e.ctrlKey) { e.preventDefault(); goTo(current + by); }
  });

  // -------------------------------------------------------------- renderer
  let renderer;
  try { renderer = new T.WebGLRenderer({ canvas: document.getElementById('world'), antialias: false, powerPreference: 'high-performance' }); }
  catch { document.body.classList.add('plain'); nav.hidden = true; return; }
  renderer.autoClear = false;
  const lite = matchMedia('(pointer: coarse)').matches;  // phones and tablets: a sharp picture instead of extra effects
  const studio = makeStudio(T, renderer, lite), { soft, turned, disc, skin, crease, paint, lacquer, picture, M } = studio;
  const scene = new T.Scene(), sky = new T.Color(STOPS[0].sky), accent = new T.Color(STOPS[0].accent);
  studio.lamps(scene);
  const camera = new T.PerspectiveCamera(26, 1, 6, 260);
  const bounce = new T.HemisphereLight(0xffffff, 0xffffff, .42); scene.add(bounce);
  const sun = new T.DirectionalLight(0xfff1e0, 2.25);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(lite ? 1536 : 2048); sun.shadow.bias = -.0003; sun.shadow.normalBias = .03;
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 80 });
  scene.add(sun, sun.target);
  const ground = new T.Mesh(new T.PlaneGeometry(700, 300), new T.ShadowMaterial({ color: 0x101a3a, opacity: .42 }));
  ground.rotation.x = -PI / 2; ground.position.x = studio.floor.position.x = LAST * GAP / 2; ground.receiveShadow = true; ground.layers.set(1); ground.renderOrder = 1; scene.add(studio.floor, ground);

  // ---------------------------------------------------------- small helpers
  const WHITE = M.white, INK = M.dark, GREY = M.grey, STEEL = M.steel;
  const tone = STOPS.map(s => lacquer(s.accent, { roughness: .4, clearcoat: .7 })), pale = STOPS.map(s => paint(new T.Color(s.accent).lerp(new T.Color('#fff'), .52), { roughness: .55 }));
  const add = (parent, geometry, material, x = 0, y = 0, z = 0) => {
    const m = new T.Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
  };
  const lay = (parent, geometry, material, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = add(parent, geometry, material, x, y, z); m.rotation.set(rx, ry, rz); return m; };
  const tube = (r, h, n = 40) => { const g = disc(r, h, min(.02, r * .3), n); g.translate(0, -h / 2, 0); return g; };
  const many = (parent, geometry, material, list) => {
    const m = new T.InstancedMesh(geometry, material, list.length), o = new T.Object3D();
    list.forEach(([x, y, z, rx = 0, ry = 0, rz = 0, k = 1], i) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); typeof k === 'number' ? o.scale.setScalar(k) : o.scale.set(...k); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.castShadow = m.receiveShadow = true; parent.add(m); return m;
  };
  const wire = (parent, points, r, material) => add(parent, new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p))), 28, r, 8), material);
  // Light, lines and labels: no shadow, no reflection
  const thin = m => { m.traverse(o => { o.layers.set(1); o.castShadow = o.receiveShadow = false; }); m.renderOrder = 3; return m; };
  // A real wheel: tyre with tread, rim with spokes and bolts. It rolls around z.
  const wheel = (parent, r, w, x, z, rim = STEEL, lugs = 20) => {
    const g = new T.Group(), spin = new T.Group(); g.position.set(x, r, z); g.add(spin); g.spin = spin; parent.add(g);
    const tyre = turned([[r * .60, 0], [r * .90, 0], [r * .965, w * .16], [r * .965, w * .84], [r * .90, w], [r * .60, w]], w * .14, 44); tyre.translate(0, -w / 2, 0); lay(spin, tyre, M.rubber, 0, 0, 0, PI / 2);
    const list = []; for (let i = 0; i < lugs; i++) for (const s of [-1, 1]) { const a = (i + (s > 0 ? .5 : 0)) / lugs * PI * 2; list.push([cos(a) * r * .965, sin(a) * r * .965, s * w * .23, 0, 0, a]); }
    many(spin, soft(r * .075, r * .15, w * .40, .008).translate(0, -r * .075, 0), M.rubber, list);
    for (const s of [-1, 1]) {
      lay(spin, turned([[0, 0], [r * .60, 0], [r * .60, w * .07], [r * .53, w * .07], [r * .49, w * .02], [r * .18, w * .02], [r * .16, w * .10], [0, w * .10]], .006, 40), rim, 0, 0, s * w * .44, s * PI / 2);
      const spokes = []; for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; spokes.push([cos(a) * r * .33, sin(a) * r * .33, s * w * .47, 0, 0, a]); }
      many(spin, new T.BoxGeometry(r * .36, r * .13, w * .09), rim, spokes);
      many(spin, new T.CylinderGeometry(r * .032, r * .032, w * .05, 8), M.dark, spokes.map(([x, y, , , , a]) => [cos(a + .63) * r * .11, sin(a + .63) * r * .11, s * w * .545, PI / 2]));
    }
    return g;
  };

  // Things grow out of the floor when the robot comes near, and wobble when tapped
  const props = [];
  const rooms = STOPS.map(s => { const g = new T.Group(); g.position.x = s.x; scene.add(g); return g; });
  const prop = (stop, x, z, delay = 0) => {
    const g = new T.Group(); g.position.set(x, 0, z); g.scale.setScalar(.001); rooms[stop].add(g);
    g.prop = { g, stop, delay, size: 0, speed: 0, jump: 0, up: 0, y: 0 }; props.push(g.prop); return g;
  };

  // ------------------------------------------------------------- the robot
  const bot = new T.Group(), shell = new T.Group(), headJoint = new T.Group();
  scene.add(bot); bot.add(shell); shell.add(headJoint);
  const botTone = lacquer(0x2563ff, { roughness: .4 }), strip = new T.MeshBasicMaterial({ color: 0x2563ff });
  // forward is +z. Chassis: painted shell on a dark frame, with real joints and lights
  add(shell, soft(1.52, .3, 1.98, .2, .05), M.dark, 0, .3, 0);
  add(shell, soft(1.7, .84, 1.9, .34, .16), M.shell, 0, .48, 0);
  add(shell, soft(1.712, .012, 1.912, .345, .004), M.dark, 0, 1.03, 0);
  add(shell, soft(1.722, .10, 1.922, .35, .03), botTone, 0, .62, 0);
  add(shell, soft(1.1, .05, 1.2, .2, .02), M.dark, 0, 1.31, 0);
  for (const s of [-1, 1]) {
    lay(shell, soft(1.44, .10, .2, .09, .04), M.rubber, 0, .34, s * .99);
    lay(shell, soft(.012, .34, .9, .004), M.dark, s * .848, .80, 0);
    many(shell, new T.CylinderGeometry(.022, .022, .012, 12), STEEL, [[s * .853, .84, -.52, 0, 0, PI / 2], [s * .853, .84, .52, 0, 0, PI / 2], [s * .853, 1.12, -.52, 0, 0, PI / 2], [s * .853, 1.12, .52, 0, 0, PI / 2]]);
    many(shell, soft(.012, .03, .36, .004), M.dark, [0, 1, 2, 3].map(i => [s * .85, .82 + i * .07, .24]));
    for (const z of [-.54, .54]) lay(shell, tube(.07, .5, 16), STEEL, s * .7, .44, z, 0, 0, PI / 2);
    // headlight
    lay(shell, disc(.13, .05, .015, 28), M.dark, s * .54, .88, .935, PI / 2); lay(shell, disc(.095, .02, .008, 28), new T.MeshBasicMaterial({ color: 0xfdfcf4 }), s * .54, .88, .985, PI / 2);
  }
  // depth camera in the chest
  lay(shell, soft(.62, .07, .17, .075, .02), M.glass, 0, .885, .93, PI / 2); many(shell, new T.CylinderGeometry(.043, .043, .02, 20), INK, [-.2, .04, .2].map(x => [x, .885, 1.003, PI / 2])); many(shell, new T.CylinderGeometry(.022, .022, .022, 16), STEEL, [-.2, .04, .2].map(x => [x, .885, 1.004, PI / 2]));
  // back: emergency stop and antenna
  add(shell, disc(.13, .05), paint(0xf2c230), .46, 1.32, -.66); add(shell, disc(.09, .09, .03), paint(0xd4232f, { roughness: .35 }), .46, 1.36, -.66);
  add(shell, disc(.05, .07), M.dark, -.5, 1.32, -.7); lay(shell, new T.CylinderGeometry(.012, .018, 1.1, 10), M.rubber, -.5, 1.9, -.75, -.09);
  const wheels = [-1, 1].flatMap(s => [-.5, .5].map(z => { const w = wheel(shell, .44, .34, 0, 0); w.position.set(s * .93, .44, z * 1.08); w.rotation.y = PI / 2; return w; }));
  add(shell, turned([[.34, 0], [.34, .06], [.24, .09], [.27, .13], [.23, .17], [.27, .21], [.23, .25], [.27, .29], [.24, .33], [.0, .33]], .015), M.rubber, 0, 1.33, 0);
  headJoint.position.y = 1.5;
  add(headJoint, soft(1.95, 1.3, 1.35, .42, .24), M.shell);
  add(headJoint, soft(1.958, .012, 1.358, .424, .004), M.dark, 0, .30, 0);
  lay(headJoint, soft(1.68, .1, 1.02, .33, .03), M.dark, 0, .66, .605, PI / 2); lay(headJoint, soft(1.60, .1, .94, .3, .035), M.glass, 0, .66, .63, PI / 2);
  for (const s of [-1, 1]) { lay(headJoint, disc(.3, .1, .03), M.dark, s * .95, .66, 0, 0, 0, -s * PI / 2); lay(headJoint, disc(.25, .12, .04), botTone, s * 1.0, .66, 0, 0, 0, -s * PI / 2); lay(headJoint, disc(.07, .13, .02), STEEL, s * 1.0, .66, 0, 0, 0, -s * PI / 2); }
  // lidar: still housing, dark window, turning head inside
  add(headJoint, turned([[0, 0], [.46, 0], [.42, .06], [0, .06]], .015), botTone, 0, 1.285, 0); add(headJoint, disc(.36, .1, .02), STEEL, 0, 1.33, 0); add(headJoint, turned([[0, 0], [.35, 0], [.35, .2], [0, .2]], .01), M.glass, 0, 1.43, 0); add(headJoint, turned([[0, 0], [.37, 0], [.37, .06], [.28, .11], [0, .11]], .025), M.dark, 0, 1.62, 0);
  const lidar = new T.Group(); lidar.position.y = 1.53; headJoint.add(lidar); add(lidar, new T.BoxGeometry(.10, .09, .02), strip, 0, 0, .352);
  const light = new T.MeshBasicMaterial({ color: 0xf2fbff });
  const eyes = [-1, 1].map(s => {
    const e = new T.Group(); e.position.set(s * .34, .68, .737); headJoint.add(e);
    const open = new T.Mesh(new T.CapsuleGeometry(.115, .17, 8, 28), light); open.scale.z = .06;
    const glad = new T.Mesh(new T.TorusGeometry(.14, .05, 12, 32, PI), light); glad.scale.z = .15; glad.position.y = -.06; glad.visible = false;
    e.add(open, glad); return { e, open, glad, s };
  });
  const ring = new T.Mesh(new T.RingGeometry(.982, 1, 128), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }));
  thin(ring); ring.rotation.x = -PI / 2; ring.position.y = .02; scene.add(ring);
  bot.traverse(o => { o.isBot = true; });

  // The road between the stops, with a bend so that the robot really has to steer
  const road = [];
  STOPS.forEach((s, i) => {
    road.push(new T.Vector3(s.x + s.spot[0], 0, s.spot[1]));
    if (i === LAST) return;
    const n = STOPS[i + 1], side = i === 0 ? 9 : 10.5;
    road.push(new T.Vector3(s.x + 8, 0, side), new T.Vector3(n.x - 13, 0, i % 2 ? 8 : 5));
  });
  const curve = new T.CatmullRomCurve3(road, false, 'centripetal');
  // The planned path, drawn on the floor in front of the robot while it drives
  const plan = { bot: { value: 0 }, on: { value: 0 }, tone: { value: accent } };
  {
    const N = 1300, data = [], side = [], index = [], a = new T.Vector3(), t = new T.Vector3();
    for (let i = 0; i <= N; i++) { const k = i / N; curve.getPoint(k, a); curve.getTangent(k, t); for (const s of [-1, 1]) { data.push(a.x - t.z * s * .17, .012, a.z + t.x * s * .17); side.push(s, k * LAST); } if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(data, 3)); g.setAttribute('side', new T.Float32BufferAttribute(side, 2)); g.setIndex(index);
    const line = new T.Mesh(g, new T.ShaderMaterial({ uniforms: plan, transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: 'attribute vec2 side;varying vec2 v;void main(){v=side;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 v;uniform float bot,on;uniform vec3 tone;void main(){float d=v.y-bot;gl_FragColor=vec4(tone,on*smoothstep(1.,.6,abs(v.x))*smoothstep(.0,.05,d)*smoothstep(.42,.12,d)*.85);}' }));
    line.frustumCulled = false; thin(line); scene.add(line);
  }
  const onRoad = (p, out) => curve.getPoint(clamp(p / LAST), out);

  // ------------------------------------------------------------- 0: my name
  {
    const word = 'PRAJWAL', S = 4.1, total = [...word].reduce((n, c) => n + LETTERS[c][0], 0) * S;
    let x = -total / 2;
    [...word].forEach((c, i) => {
      const [w, ops] = LETTERS[c], path = new T.ShapePath();
      for (const [op, ...a] of ops) op === 'M' ? path.moveTo(...a) : op === 'L' ? path.lineTo(...a) : path.quadraticCurveTo(...a);
      const g = new T.ExtrudeGeometry(path.toShapes(false), { depth: .2, bevelEnabled: true, bevelSize: .014, bevelThickness: .022, bevelSegments: 7, curveSegments: 22 });
      g.translate(-w / 2, .012, -.1); g.scale(S, S, S); crease(g);
      const p = prop(0, x + w * S / 2, -1.2 + (i % 2) * .25, .25 + i * .09); p.rotation.y = [.1, -.07, .05, -.1, .06, -.05, .09][i];
      add(p, g, i === 3 ? tone[0] : M.shell);
      x += w * S;
    });
  }

  // ---------------------------------------------------- 1: the recorded run
  let playRun;
  {
    const bytes = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
    const { w, h, path } = RUN, seen = bytes(RUN.seen), wall = bytes(RUN.wall), S = 12.6 / w;
    const p = prop(1, 1.4, -.6, .1), at = v => (v - w / 2) * S;
    add(p, soft(13.5, .26, 13.5, .5, .08), M.shell, 0, .04, 0); add(p, soft(13.2, .06, 13.2, .4, .02), M.dark);
    const blocks = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let n = 0, t = 255;
      while (x + n < w && n < 12) { const i = y * w + x + n; if (!(wall[i >> 3] >> (7 - (i & 7)) & 1)) break; t = min(t, seen[i]); n++; }
      if (n) { blocks.push([x + n / 2, y + .5, n, t]); x += n - 1; }
    }
    const walls = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1).translate(0, .5, 0), paint(STOPS[1].accent, { roughness: .5 }), blocks.length);
    walls.castShadow = walls.receiveShadow = true; walls.frustumCulled = false; p.add(walls);
    const Z = lite ? 3 : 5, small = document.createElement('canvas'), c = document.createElement('canvas'); small.width = w; small.height = h; c.width = w * Z; c.height = h * Z;
    const dots = small.getContext('2d'), ctx = c.getContext('2d'), image = dots.createImageData(w, h), texture = new T.CanvasTexture(c); texture.anisotropy = 8;
    texture.colorSpace = T.SRGBColorSpace;
    const floorMap = add(p, new T.PlaneGeometry(12.6, 12.6), new T.MeshStandardMaterial({ map: texture, transparent: true, roughness: .8 }), 0, .315, 0);
    floorMap.rotation.x = -PI / 2; floorMap.castShadow = false;
    const mini = new T.Group(); p.add(mini);
    add(mini, disc(.42, .2, .05), lacquer(0xff4d5e), 0, .07, 0); add(mini, disc(.40, .05, .01), M.dark, 0, .15, 0); add(mini, disc(.2, .1), STEEL, 0, .27, 0); add(mini, disc(.19, .12), M.glass, 0, .36, 0); add(mini, disc(.2, .04), M.dark, 0, .48, 0);
    for (const z of [-.36, .36]) lay(mini, disc(.12, .08), M.rubber, 0, .12, z - .04, PI / 2);
    const LONG = 22, m = new T.Matrix4(), q = new T.Quaternion(), at3 = new T.Vector3(), big = new T.Vector3();
    let drawn = -1;
    playRun = time => {
      const part = calm ? 1 : clamp((time % (LONG + 5)) / LONG), limit = part * 250, f = part * (path.length - 1), i = min(path.length - 2, floor(f));
      const [ax, ay] = path[i], [bx, by] = path[i + 1];
      mini.position.set(at(mix(ax, bx, f - i)), .3, at(mix(ay, by, f - i)));
      if (hypot(bx - ax, by - ay) > .3) mini.rotation.y = -atan2(by - ay, bx - ax);
      if (abs(limit - drawn) < .6) return;
      drawn = limit;
      blocks.forEach(([x, y, n, t], k) => { const up = clamp((limit - t) / 5 + .02, .02); m.compose(at3.set(at(x), .3, at(y)), q, big.set(n * S, up * .85, S)); walls.setMatrixAt(k, m); });
      walls.instanceMatrix.needsUpdate = true;
      for (let k = 0; k < seen.length; k++) { const known = seen[k] <= limit; image.data[k * 4] = 205; image.data[k * 4 + 1] = 226; image.data[k * 4 + 2] = 250; image.data[k * 4 + 3] = known ? 255 : 0; }
      dots.putImageData(image, 0, 0); ctx.clearRect(0, 0, c.width, c.height); ctx.imageSmoothingEnabled = true; ctx.drawImage(small, 0, 0, c.width, c.height);
      ctx.strokeStyle = '#ff4d5e'; ctx.lineWidth = Z * 1.4; ctx.lineJoin = ctx.lineCap = 'round'; ctx.beginPath(); for (const [x, y] of path.slice(0, i + 1)) ctx.lineTo(x * Z, y * Z); ctx.stroke(); texture.needsUpdate = true;
    };
  }

  // ------------------------------------------------- 2: car, ball and a brake
  let playCar;
  {
    const street = prop(2, 1, -.4, .1), bar = new T.MeshBasicMaterial({ color: 0xffffff });
    add(street, soft(15.6, .16, 5.2, .2, .03), M.asphalt);
    for (const z of [-2.85, 2.85]) { add(street, soft(15.6, .26, .7, .1, .04), M.stone, 0, 0, z); many(street, new T.BoxGeometry(.02, .012, .7), GREY, Array.from({ length: 9 }, (_, i) => [-6.9 + i * 1.72, .258, z])); }
    const mark = paint(0xf4f5f2, { roughness: .8 });
    many(street, new T.BoxGeometry(1.2, .012, .13), mark, [-3, -2, -1, 0, 2.6].map(i => [i * 2.4 - .2, .164, 0]));
    many(street, new T.BoxGeometry(1.5, .012, .4), mark, [0, 1, 2, 3, 4, 5].map(i => [3.6, .164, -2.1 + i * .84]));
    many(street, new T.BoxGeometry(.2, .012, 2.2), mark, [[2.1, .164, 1.2]]);
    // trees with real leaves
    const leaf = new T.IcosahedronGeometry(1, 0), bark = paint(0x7a5b43, { roughness: .95 }), greens = ['#2f7d4b', '#3f9a5d', '#57b574', '#2a6b46'].map(c => new T.Color(c));
    for (const [x, z, k] of [[-5.6, -4.7, 1], [-3.2, -5.3, .78], [6.8, -4.7, 1.12]]) {
      const tree = prop(2, x, z, .3 + k * .1), list = []; tree.name = 'tree';
      add(tree, turned([[0, 0], [.62 * k, 0], [.62 * k, .2], [.54 * k, .2], [.5 * k, .14], [0, .14]], .02), M.stone); add(tree, new T.CylinderGeometry(.08 * k, .15 * k, 1.5 * k, 14), bark, 0, .75 * k, 0);
      for (const [a, b, c] of [[.5, .3, .2], [-.6, .2, .25], [.1, -.4, .3]]) lay(tree, new T.CylinderGeometry(.03 * k, .06 * k, .9 * k, 8), bark, a * .4 * k, 1.6 * k, b * .5 * k, b, 0, -a);
      for (let i = 0; i < 620; i++) { const u = sin(i * 12.9898) * 43758.5453, v = sin(i * 78.233) * 24634.6345, t = sin(i * 39.425) * 9871.123, a = (u - floor(u)) * PI * 2, h = (v - floor(v)) * 2 - 1, q = .72 + .30 * (t - floor(t)), l = Math.sqrt(1 - h * h), lump = 1 + .13 * sin(a * 3 + x) + .1 * sin(h * 5 + z);
        list.push([cos(a) * l * q * lump * 1.05 * k, 2.1 * k + h * q * .95 * k, sin(a) * l * q * lump * 1.05 * k, u % 3, v % 3, t % 3, [.20 * k, .045 * k, .13 * k]]); }
      const crown = many(tree, leaf, paint(0xffffff, { roughness: .7 }), list); list.forEach((_, i) => crown.setColorAt(i, greens[(i * 7) % 4]));
      add(tree, new T.IcosahedronGeometry(.74 * k, 2), paint(0x1f5a38, { roughness: 1 }), 0, 2.1 * k, 0);
    }
    const lampPost = prop(2, 1.4, -4.1, .35); add(lampPost, disc(.18, .12), M.dark); add(lampPost, new T.CylinderGeometry(.045, .07, 4.1, 14), M.dark, 0, 2.05, 0); lay(lampPost, new T.CylinderGeometry(.035, .04, 1.1, 10), M.dark, 0, 4.1, .5, PI / 2 - .1); add(lampPost, soft(.24, .09, .6, .08, .03), M.dark, 0, 4.1, 1.1); add(lampPost, soft(.16, .02, .46, .05), bar, 0, 4.085, 1.1);

    // the car: a real body shape, glass, lights, mirrors and sensors
    const car = new T.Group(), body = new T.Group(); street.add(car); car.add(body); body.position.y = .16;
    const line = (list, x) => { let i = 0; while (i < list.length - 2 && x > list[i + 1][0]) i++; const [a, u] = list[i], [b, v] = list[i + 1], k = clamp((x - a) / (b - a)); return mix(u, v, k * k * (3 - 2 * k)); };
    const end = (x, l, p) => pow(max(0, 1 - pow(abs(x / l), p)), 1 / p), { pow } = Math;
    const coat = lacquer(STOPS[2].accent, { roughness: .38, metalness: .35 });
    add(body, skin(-2.12, 2.12, x => { const e = end(x, 2.121, 7), hi = line([[-2.12, .98], [-1.5, 1.10], [.7, 1.08], [1.6, 1.0], [2.12, .86]], x), lo = line([[-2.12, .42], [-1.5, .26], [1.5, .26], [2.12, .36]], x), m = (hi + lo) / 2, h = (hi - lo) / 2 * (.55 + .45 * e); return { w: (.93 + .05 * cos(x * .9)) * (.62 + .38 * e), lo: m - h, hi: m + h, round: 4.6, lean: .08 }; }, 72, 48), coat);
    const cab = (x0, x1, grow, lift) => skin(x0, x1, x => { const roof = line([[-1.72, 1.02], [-1.05, 1.58], [-.2, 1.66], [.35, 1.60], [1.28, 1.0]], x) + lift; return { w: .83 + grow, lo: .92, hi: max(.95, roof), round: 5, lean: .22 }; }, 60, 40);
    add(body, cab(-1.72, 1.28, 0, 0), M.glass);
    const roof = add(body, skin(-1.12, .40, x => ({ w: .675, lo: 1.42, hi: line([[-1.12, 1.60], [-.35, 1.70], [.40, 1.62]], x), round: 6, lean: .04 }), 30, 36), coat); roof.position.y = .012;
    for (const s of [-1, 1]) {
      for (const [x, a, l] of [[-.36, 0, .60], [-1.62, -.80, .72], [1.17, .96, 1.0]]) lay(body, soft(.07, l, .04, .016), coat, x, 1.03, s * .80, s * -.235, 0, a);
      many(body, new T.BoxGeometry(.012, .52, .012), M.dark, [[-1.15, .72, s * .967], [-.34, .72, s * .985], [.62, .72, s * .975]]); many(body, soft(.17, .028, .02, .009), STEEL, [[-1.02, .93, s * .966], [-.2, .93, s * .972]]);
      add(body, soft(.2, .13, .12, .05), coat, .66, 1.06, s * 1.0); lay(body, soft(2.4, .05, .04, .015), M.dark, 0, .33, s * .965);
      lay(body, soft(.10, .12, .42, .045, .03), M.glass, 1.955, .72, s * .56, 0, s * .42); lay(body, soft(.05, .035, .34, .012), bar, 1.995, .79, s * .56, 0, s * .42);
    }
    add(body, soft(.08, .16, .9, .03), M.dark, 2.055, .42, 0); add(body, soft(.02, .12, .5, .008), WHITE, -2.115, .60, 0);
    const brake = new T.MeshBasicMaterial({ color: 0x8c1a2b }); add(body, soft(.05, .05, 1.36, .015), brake, -2.085, .86, 0); for (const z of [-.62, .62]) add(body, soft(.06, .13, .2, .02), brake, -2.065, .80, z);
    // roof rack with lidar and cameras
    many(body, soft(.05, .06, 1.2, .015), M.dark, [[-.75, 1.68, 0], [.02, 1.68, 0]]); add(body, soft(.34, .05, .34, .05), M.dark, -.36, 1.71, 0); add(body, disc(.17, .08), STEEL, -.36, 1.76, 0); add(body, disc(.165, .16), M.glass, -.36, 1.84, 0); add(body, disc(.175, .06, .025), M.dark, -.36, 2.0, 0);
    add(body, soft(.86, .04, .05, .015), M.dark, -.36, 1.71, 0); for (const z of [-.42, .42]) add(body, soft(.12, .09, .14, .025), M.dark, .06, 1.73, z);
    const carWheels = [[-1.28, -.86], [-1.28, .86], [1.28, -.86], [1.28, .86]].map(([x, z]) => { lay(body, disc(.49, .3, .04), M.rubber, x, .42, z > 0 ? .69 : -.69, z > 0 ? PI / 2 : -PI / 2); return wheel(body, .42, .27, x, z, STEEL, 30); });
    // its lidar view: sweeping rings on the road
    const fan = new T.Mesh(new T.CircleGeometry(5.6, 60, -.36, .72), new T.ShaderMaterial({ uniforms: { tone: { value: new T.Color(1, 1, 1) }, time: { value: 0 } }, transparent: true, depthWrite: false, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 p;uniform vec3 tone;uniform float time;void main(){float l=length(p),a=abs(atan(p.y,p.x));float g=smoothstep(.62,1.,sin(l*17.-time*9.)*.5+.5);gl_FragColor=vec4(tone,(.16+.62*g)*smoothstep(5.6,2.,l)*smoothstep(.36,.31,a)*smoothstep(.2,.9,l));}' }));
    fan.rotation.x = -PI / 2; fan.position.set(1.9, .19, 0); thin(fan); car.add(fan);
    const ball = add(street, new T.SphereGeometry(.42, 48, 32), lacquer(0xe8354c, { roughness: .45, clearcoat: .5 }), 3.6, .58, 0); for (const a of [0, PI / 2]) lay(ball, new T.TorusGeometry(.418, .012, 8, 64), WHITE, 0, 0, 0, 0, a);
    // what the car's software sees: a box around the ball, and how far it is
    const seen = new T.Group(); street.add(seen); seen.add(new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1.08, 1.08, 1.08)), new T.LineBasicMaterial({ color: 0xe8354c })));
    const text = document.createElement('canvas'); text.width = 384; text.height = 112; const pen = text.getContext('2d'), words = new T.CanvasTexture(text); words.colorSpace = T.SRGBColorSpace; let said = '';
    const tag = new T.Sprite(new T.SpriteMaterial({ map: words, transparent: true, depthTest: false })); tag.scale.set(2.3, .67, 1); tag.position.set(0, 1.1, 0); seen.add(tag); thin(seen);
    const say = t => { if (t === said) return; said = t; pen.clearRect(0, 0, 384, 112); pen.fillStyle = '#17203a'; pen.beginPath(); pen.roundRect ? pen.roundRect(4, 4, 376, 104, 30) : pen.rect(4, 4, 376, 104); pen.fill(); pen.fillStyle = '#fff'; pen.font = '600 54px Rubik, sans-serif'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillText(t, 192, 60); words.needsUpdate = true; };
    let lastX = 0;
    playCar = (time, dt) => {
      const t = calm ? 3 : time % 7.6;
      // drive in, see the ball, brake, wait, drive on
      const stopAt = -1.2, u = clamp(t / 2.7), x = t < 2.7 ? mix(-6.3, stopAt, 1 - (1 - u) ** 2.1) : t < 4.9 ? stopAt : stopAt + 1.9 * (t - 4.9) ** 2;
      const shown = smooth(t, 0, .5) * (1 - smooth(x, 5, 6.6));
      car.position.x = min(x, 6.6); car.scale.setScalar(max(.001, shown));
      car.rotation.z = -.035 * smooth(t, 1.1, 1.8) * (1 - smooth(t, 2.7, 3));
      brake.color.set(t > 1 && t < 4.8 ? 0xff3048 : 0x8c1a2b);
      fan.material.uniforms.tone.value.set(t > 1 && t < 4.6 ? 0xff5a6e : 0xffffff); fan.material.uniforms.time.value = calm ? 0 : time;
      for (const g of carWheels) g.spin.rotation.z -= clamp((x - lastX) / .42, 0, 1); lastX = x;
      const b = clamp((t - .8) / 3.9), z = mix(-5.6, 5.4, b);
      ball.position.set(3.6, .58 + abs(sin(b * 14)) * .7 * (1 - b), z); ball.rotation.x = z * 2;
      ball.scale.setScalar(max(.001, smooth(b, 0, .07) * (1 - smooth(b, .93, 1))));
      seen.visible = t > 1 && b < .86 && shown > .9; seen.position.copy(ball.position); if (seen.visible) say(`Ball ${hypot(3.6 - x - 2, z).toFixed(1)} m`);
    };
  }

  // ----------------------------------------- 3: racks and a sideways robot
  let playSlide;
  {
    const tape = paint(0xe6d3a8, { roughness: .35 }), print = paint(0xffffff, { roughness: .7, map: picture(128, 96, x => { x.fillStyle = '#fbfbf8'; x.fillRect(0, 0, 128, 96); x.fillStyle = '#1c2030'; for (let i = 0; i < 30; i++) x.fillRect(12 + i * 3.4, 12, 1 + (i * 7 % 3) * .8, 40); x.fillRect(12, 62, 70, 6); x.fillRect(12, 74, 48, 5); }) });
    // a cardboard parcel, or a plastic box with a lid
    const crate = (parent, s, parcel, x, y, z, turn = 0) => {
      const g = new T.Group(), h = s * (parcel ? .86 : .72); g.position.set(x, y, z); g.rotation.y = turn; parent.add(g);
      if (parcel) { add(g, soft(s, h, s, .025, .02), M.card); add(g, soft(s * .16, .006, s * .99, .002), tape, 0, h, 0); for (const q of [-1, 1]) add(g, soft(s * .16, h * .28, .006, .002), tape, 0, h * .72, q * s / 2); const l = add(g, new T.PlaneGeometry(s * .36, s * .27), print, s * .24, h * .34, s / 2 + .004); l.castShadow = false; }
      else { add(g, soft(s * .94, h, s * .94, .08, .03), tone[3]); add(g, soft(s, .1, s, .09, .03), tone[3], 0, h - .06, 0); many(g, soft(.05, h * .7, .03, .012), tone[3], [-.3, -.15, 0, .15, .3].map(q => [q * s, .06, s * .475])); add(g, soft(s * .3, .07, .02, .008), M.dark, 0, h * .6, s * .49); }
      return g;
    };
    const steel = lacquer(0x5a34d6, { roughness: .45, clearcoat: .4 }), beam = paint(0xeceef3, { roughness: .4, metalness: .2 }), slats = Array.from({ length: 13 }, (_, i) => [-2.16 + i * .36, 0, 0]);
    [[-4.6, -4.4], [1.2, -4.4], [6.6, -3.2]].forEach(([x, z], k) => {
      const p = prop(3, x, z, .1 + k * .14); if (k === 2) p.rotation.y = -PI / 2.6;
      for (const px of [-2.3, 2.3]) {
        for (const pz of [-.75, .75]) { add(p, soft(.14, 5.1, .11, .015), steel, px, 0, pz); add(p, soft(.26, .03, .24, .02), STEEL, px, 0, pz); }
        many(p, new T.BoxGeometry(.03, .06, .004), INK, Array.from({ length: 24 }, (_, i) => [px, .3 + i * .2, .806]));
        many(p, new T.CylinderGeometry(.022, .022, 1.86, 8), STEEL, [0, 1, 2, 3].map(i => [px, 1 + i * 1.1, 0, (i % 2 ? 1 : -1) * .95]));
      }
      [.5, 2.1, 3.7].forEach((y, l) => {
        for (const pz of [-.75, .75]) add(p, soft(4.56, .15, .07, .015), beam, 0, y - .07, pz); many(p, soft(.26, .035, 1.5, .008), M.pine, slats.map(([a]) => [a, y + .06, 0]));
        for (let i = 0; i < 3; i++) if ((i * 7 + l * 5 + k * 3) % 5) crate(p, 1 + ((i + l) % 2) * .16, (i + l + k) % 3 > 0, -1.45 + i * 1.45, y + .096, .02, ((i * 5 + l * 3) % 4 - 1.5) * .05);
      });
    });
    const p = prop(3, 1.4, 2.2, .3), amr = new T.Group(); p.add(amr);
    // the loop it drives, taped on the floor
    { const w = 3.6, d = 1.6, shape = new T.Shape(), hole = new T.Path(), box = (t, a, b) => { t.moveTo(-a, -b); t.lineTo(a, -b); t.lineTo(a, b); t.lineTo(-a, b); t.closePath(); }; box(shape, w + .05, d + .05); box(hole, w - .05, d - .05); shape.holes.push(hole);
      const loop = new T.Mesh(new T.ShapeGeometry(shape), new T.MeshBasicMaterial({ color: STOPS[3].accent, transparent: true, opacity: .75, depthWrite: false })); loop.rotation.x = -PI / 2; loop.position.set(.1, .012, .3); p.add(thin(loop)); }
    add(amr, soft(2.3, .2, 1.5, .16, .04), M.dark, 0, .26, 0); add(amr, soft(2.5, .44, 1.72, .26, .08), M.shell, 0, .42, 0); add(amr, soft(2.51, .05, 1.73, .262, .015), new T.MeshBasicMaterial({ color: STOPS[3].accent }), 0, .5, 0); add(amr, soft(2.1, .05, 1.4, .12, .02), M.rubber, 0, .85, 0);
    for (const q of [-1, 1]) { add(amr, disc(.13, .16), M.glass, q * 1.12, .84, q * .72); add(amr, disc(.14, .04), M.dark, q * 1.12, 1.0, q * .72); add(amr, soft(.04, .12, .7, .015), M.glass, q * 1.24, .6, 0); }
    add(amr, disc(.09, .05), paint(0xd4232f), -1.0, .86, .62);
    // mecanum wheels: rollers at 45 degrees let it slide sideways
    const rollers = [[-.82, -.98], [-.82, .98], [.82, -.98], [.82, .98]].map(([x, z], i) => {
      const g = new T.Group(), spin = new T.Group(); g.position.set(x, .42, z); g.add(spin); g.spin = spin; amr.add(g);
      for (const q of [-.13, .13]) lay(spin, disc(.35, .03, .008), STEEL, 0, 0, q - .015, PI / 2); lay(spin, tube(.12, .36), M.dark, 0, 0, 0, PI / 2);
      for (let k = 0; k < 10; k++) { const a = k * PI / 5, r = add(spin, new T.CapsuleGeometry(.062, .27, 6, 14), M.rubber, cos(a) * .355, sin(a) * .355, 0); r.quaternion.setFromAxisAngle(new T.Vector3(cos(a), sin(a), 0), (i % 3 ? 1 : -1) * PI / 4).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), PI / 2)); }
      return g;
    });
    add(amr, soft(1.5, .06, 1.24, .02), M.pine, 0, 1.0, 0); many(amr, soft(.16, .1, 1.24, .015), M.pine, [[-.62, .9, 0], [0, .9, 0], [.62, .9, 0]]); crate(amr, 1.06, true, 0, 1.06, 0);
    // forward, sideways, spin on the spot, and back again
    const tour = [[-3.4, -1.3, 0], [3.6, -1.3, 0], [3.6, 1.9, 0], [3.6, 1.9, PI], [-3.4, 1.9, PI], [-3.4, -1.3, PI], [-3.4, -1.3, PI * 2]];
    playSlide = time => {
      const t = calm ? 1.4 : (time * .62) % (tour.length - 1), i = floor(t), k = smooth(t - i, .06, .94), a = tour[i], b = tour[i + 1];
      amr.position.set(mix(a[0], b[0], k), 0, mix(a[1], b[1], k)); amr.rotation.y = mix(a[2], b[2], k);
      rollers.forEach((g, n) => { g.spin.rotation.z = -(amr.position.x + (n % 3 ? 1 : -1) * amr.position.z) / .42; });
    };
  }

  // ------------------------------------------------- 4: between the tables
  let playTables;
  {
    const tables = [[-2.6, -1.6], [3.2, -1.6], [.3, -5.4], [6.6, -5]];
    const china = lacquer(0xfafafa, { roughness: .25 }), cloth = paint(STOPS[4].accent, { roughness: .85 }), plate = turned([[0, 0], [.3, 0], [.5, .06], [.49, .075], [.3, .025], [0, .025]], .01), mug = turned([[0, 0], [.13, 0], [.16, .05], [.165, .3], [.145, .3], [.14, .06], [0, .05]], .008), coffee = new T.CircleGeometry(.142, 32), brown = paint(0x3b2115, { roughness: .15 });
    tables.forEach(([x, z], i) => {
      const p = prop(4, x, z, .1 + i * .1);
      add(p, turned([[0, 0], [.82, 0], [.82, .05], [.2, .11], [.09, .2], [.075, 1.3], [.2, 1.46], [0, 1.46]], .03), M.dark); add(p, disc(1.55, .11, .03, 72), M.oak, 0, 1.46, 0);
      add(p, disc(.62, .008, .002), cloth, -.45, 1.57, .3); add(p, plate, china, -.45, 1.578, .3); add(p, disc(.62, .008, .002), cloth, .55, 1.57, -.45); add(p, plate, china, .55, 1.578, -.45);
      add(p, mug, china, .62, 1.575, .42); lay(p, coffee, brown, .62, 1.84, .42, -PI / 2); lay(p, new T.TorusGeometry(.085, .022, 10, 24), china, .81, 1.73, .42);
      add(p, turned([[0, 0], [.12, 0], [.13, .06], [.07, .2], [.05, .34], [.06, .36], [0, .3]], .01), tone[4], -.1, 1.572, -.35); for (const [a, b] of [[.2, .1], [-.18, .12], [.02, -.2]]) { lay(p, new T.CylinderGeometry(.008, .008, .4, 6), paint(0x3b8a4e), -.1 + a * .4, 2.05, -.35 + b * .4, b, 0, -a); add(p, new T.IcosahedronGeometry(.075, 1), pale[4], -.1 + a * .85, 2.25, -.35 + b * .85); }
      many(p, soft(.03, .012, .5, .006), STEEL, [[-1.08, 1.574, .3], [.12, 1.574, .36], [-.05 + .0, 1.574, -.62], [1.18, 1.574, -.45]]);
      for (const s of [-1, 1]) {
        if (i > 1 && s < 0) continue; const c = new T.Group(); c.position.set(0, 0, s * 2.05); c.rotation.y = s > 0 ? 0 : PI; p.add(c);
        add(c, soft(1.0, .07, .96, .16, .03), M.oak, 0, .8, 0); add(c, soft(.92, .11, .88, .16, .05), cloth, 0, .86, 0); lay(c, soft(1.0, .5, .08, .035, .03), M.oak, 0, 1.38, .46, .08);
        for (const a of [-.42, .42]) { lay(c, new T.CylinderGeometry(.04, .028, .84, 12), M.oak, a * 1.04, .41, -.36, .05, 0, a * .12); lay(c, new T.CylinderGeometry(.036, .03, 1.72, 12), M.oak, a * 1.02, .84, .43, .05, 0, 0); }
      }
    });
    // my first robot: acrylic plates, an Arduino, a small computer, a lidar and too many wires
    const p = prop(4, .3, -1.6, .35), g = new T.Group(); p.add(g);
    const acrylic = lacquer(0xdfe9f5, { roughness: .1 }), nylon = [], board = paint(0x00797c, { roughness: .45 }), black = M.dark;
    for (const y of [.38, .82, 1.26]) add(g, disc(.8, .045, .012, 56), acrylic, 0, y, 0);
    for (let k = 0; k < 4; k++) for (const y of [.425, .865]) { const a = k * PI / 2 + .8; nylon.push([cos(a) * .66, y + .2, sin(a) * .66]); }
    many(g, new T.CylinderGeometry(.034, .034, .4, 6), paint(0xd9a441, { metalness: 1, roughness: .3 }), nylon); many(g, new T.CylinderGeometry(.05, .05, .03, 6), STEEL, [0, 1, 2, 3].map(k => [cos(k * PI / 2 + .8) * .66, 1.32, sin(k * PI / 2 + .8) * .66]));
    add(g, soft(.74, .03, .52, .03), board, .08, .47, .12); add(g, soft(.17, .12, .13, .01), STEEL, -.27, .5, .24); add(g, soft(.17, .10, .1, .01), black, -.27, .5, -.02); lay(g, soft(.32, .04, .09, .006), black, .2, .5, .1); many(g, soft(.4, .08, .035, .004), black, [[.12, .5, -.1], [.12, .5, .345]]);
    add(g, soft(.78, .3, .78, .09, .02), black, 0, .87, 0); add(g, soft(.6, .008, .6, .05), M.glass, 0, 1.17, 0); many(g, soft(.09, .05, .01, .004), STEEL, [[-.16, .98, .392], [0, .98, .392]]); add(g, soft(.1, .07, .012, .004), new T.MeshBasicMaterial({ color: 0x2f7dff }), .2, .97, .388);
    add(g, disc(.3, .1), black, 0, 1.305, 0); add(g, disc(.27, .13), black, 0, 1.42, 0); add(g, disc(.275, .03, .008), tone[4], 0, 1.55, 0); add(g, soft(.16, .07, .02, .006), M.glass, 0, 1.45, .265);
    [[0xd4232f, .3], [0x17191e, .37], [0xf0b429, .44], [0x2f7dff, .5]].forEach(([c, a], i) => wire(g, [[-.2 + i * .1, .56, .33], [-.1 + a * .7, .66, .62], [.32 + i * .05, .84, .66], [.26, 1.0, .42]], .014, paint(c)));
    const driven = [-.78, .78].map(z => wheel(g, .33, .15, 0, z, paint(0xf2c230), 16)); add(g, soft(.5, .2, .24, .04), paint(0xf2c230), .0, .2, .52); add(g, soft(.5, .2, .24, .04), paint(0xf2c230), 0, .2, -.52); add(g, new T.SphereGeometry(.1, 20, 14), STEEL, .6, .1, 0); add(g, tube(.13, .2), black, .6, .28, 0);
    playTables = time => {
      // an eight around the two front tables, outside of the chairs
      const at = a => [4.9 * sin(a) * 1.12, 3.5 * sin(2 * a) * .98], a = calm ? 1.2 : time * .5, [x, z] = at(a), [u, v] = at(a + .01);
      g.position.set(x, 0, z); g.rotation.y = -atan2(v - z, u - x); for (const w of driven) w.spin.rotation.z = -a * 14;
    };
  }

  // ------------------------------------------------------------ 5: the blocks
  {
    const face = (text, back, front) => {
      const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.scale(2, 2);
      const texture = new T.CanvasTexture(c); texture.colorSpace = T.SRGBColorSpace; texture.anisotropy = 8;
      const draw = () => {
        x.fillStyle = back; x.fillRect(0, 0, 256, 256); x.fillStyle = front; x.textAlign = 'center'; x.textBaseline = 'middle';
        let size = 92; do x.font = `700 ${size -= 2}px Rubik, sans-serif`; while (x.measureText(text).width > 212);
        x.fillText(text, 128, 134); texture.needsUpdate = true;
      };
      draw(); document.fonts?.load('700 60px Rubik').then(draw, () => {});
      return lacquer(0xffffff, { map: texture, roughness: .4, clearcoat: .7 });
    };
    const rows = [['Gazebo', 'C++', 'Nav2', 'ROS 2', 'CARLA'], ['OpenCV', 'SLAM', 'Python', 'EKF'], ['PCL', 'YOLO', 'Docker'], ['Isaac Sim']];
    const S = 2.05, looks = [['#e6e8ed', '#17203a', M.shell], ['#078a99', '#ffffff', tone[5]], ['#93cdd4', '#17203a', lacquer('#93cdd4', { roughness: .4, clearcoat: .7 })]];
    rows.forEach((row, y) => row.forEach((text, i) => {
      const [back, front, side] = looks[(i * 2 + y) % 3], p = prop(5, 1.6 + (i - (row.length - 1) / 2) * (S + .12), -1 + sin(i * 5 + y * 3) * .12, .1 + y * .22 + i * .06);
      p.prop.y = y * S; p.rotation.y = sin(i * 3.3 + y * 2.1) * .09;
      add(p, soft(S, S, S, .2, .16), side);
      const label = add(p, new T.PlaneGeometry(S * .82, S * .82), face(text, back, front), 0, S / 2, S / 2 + .004); label.castShadow = false;
    }));
  }

  // ------------------------------------------------------------- 6: the dock
  let charge;
  {
    const p = prop(6, 0, 0, 0);
    add(p, turned([[0, 0], [2.42, 0], [2.42, .03], [2.2, .11], [0, .11]], .03, 96), M.shell, 0, 0, .2); add(p, disc(1.72, .02, .006, 80), M.dark, 0, .1, .2); many(p, soft(.26, .02, .9, .05), paint(0xd9a441, { metalness: 1, roughness: .28 }), [[-.3, .112, .1], [.3, .112, .1]]);
    const back = prop(6, 0, -2.3, .15); add(back, soft(3.3, 3.9, .8, .36, .16), M.shell); add(back, soft(3.306, .012, .806, .363, .004), M.dark, 0, 2.72, 0); add(back, soft(3.1, .1, .72, .3, .03), M.dark, 0, -.02, 0);
    lay(back, soft(2.7, .05, .62, .14, .02), M.glass, 0, 3.3, .385, PI / 2); many(back, soft(1.1, .035, .02, .008), INK, [0, 1, 2, 3, 4].map(i => [0, 2.05 + i * .09, .4]));
    for (const q of [-.42, .42]) { add(back, soft(.3, .5, .1, .06), M.dark, q, .75, .39); many(back, soft(.07, .34, .05, .015), paint(0xd9a441, { metalness: 1, roughness: .28 }), [[q, .83, .46]]); }
    many(back, new T.CylinderGeometry(.035, .035, .02, 14), STEEL, [[-1.4, 3.62, .4, PI / 2], [1.4, 3.62, .4, PI / 2], [-1.4, .3, .4, PI / 2], [1.4, .3, .4, PI / 2]]);
    wire(back, [[1.3, .35, -.4], [1.5, .1, -.9], [2.4, .05, -1.3], [4, .05, -.9], [5.6, .05, -1.6], [8, .05, -1.2]], .05, M.rubber);
    const glow = new T.MeshBasicMaterial({ color: 0x2f74ff }), halo = new T.Mesh(new T.RingGeometry(1.9, 2.0, 96), glow); halo.rotation.x = -PI / 2; halo.position.set(0, .126, .2); p.add(halo);
    const cells = [0, 1, 2, 3, 4].map(i => { const m = new T.MeshBasicMaterial({ color: 0x2563ff }); const c = new T.Mesh(soft(.42, .3, .03, .012), m); c.position.set(-1 + i * .5, 3.15, .43); back.add(c); return m; });
    charge = time => { const n = calm ? 5 : (time * 1.4) % 7; cells.forEach((m, i) => m.color.set(n > i ? 0x3f80ff : 0x1c2742)); };
  }

  // ------------------------------------------------------------------ driving
  const here = new T.Vector3(), before = new T.Vector3(), ahead = new T.Vector3(), focus = new T.Vector3(), p1 = new T.Vector3();
  const pointer = { x: 0, y: 0, active: 0 };
  let at = -.16, speed = 0, yaw = PI / 2, time = 0, glad = 0, hop = 0, hopSpeed = 0, spin = 0, pulse = 0, blink = 2, talk = 0;
  const turnTo = (from, to) => { let d = (to - from) % (PI * 2); if (d > PI) d -= PI * 2; if (d < -PI) d += PI * 2; return d; };
  const place = (p, out) => p < 0 ? out.set(road[0].x + p * 95, 0, road[0].z) : onRoad(p, out);
  onRoad(0, here); place(at, before);

  const hello = () => { if (hop > .05) return; hopSpeed = 7.4; glad = 1.6; spin = calm ? 0 : PI * 2; };
  const poke = p => { p.up = p.up || 7; p.speed += 2.4; };

  const live = [null, () => playRun(clock[1]), dt => playCar(clock[2], dt), () => playSlide(clock[3]), () => playTables(clock[4]), null, () => charge(clock[6])];
  const clock = STOPS.map(() => 0);

  const step = dt => {
    time += dt;
    const goal = progress();
    before.copy(place(at, p1));
    const old = at;
    at = calm ? goal : at + clamp((goal - at) * ease(3.4, dt), -dt * 1.5, dt * (at < 0 ? .12 : 1.5));
    place(at, here);
    const moved = here.distanceTo(before), v = moved / max(dt, .001), near = Math.round(clamp(at, 0, LAST));
    speed = mix(speed, v, ease(8, dt));

    // Look where it drives. Close to a stop, turn to the visitor.
    place(at + (at >= old ? .004 : -.004), ahead);
    const resting = 1 - smooth(speed, .5, 2.6), way = moved > .0005 ? atan2(ahead.x - here.x, ahead.z - here.z) : yaw;
    const goalYaw = resting > .5 && at > -.03 ? STOPS[near].turn * -.4 + [.12, .55, .5, .5, .5, .5, 0][near] : way;
    yaw += turnTo(yaw, goalYaw) * (calm ? 1 : ease(resting > .5 ? 4.5 : 9, dt));
    hopSpeed -= 22 * dt; hop = max(0, hop + hopSpeed * dt); if (!hop) hopSpeed = max(0, hopSpeed);
    spin = max(0, spin - dt * 9.5);
    bot.position.set(here.x, hop + (near === LAST ? smooth(at, LAST - .06, LAST) * .1 : 0), here.z); bot.rotation.y = yaw + spin;
    for (const w of wheels) w.spin.rotation.z += moved / .44;
    plan.bot.value = at; plan.on.value = mix(plan.on.value, goal > at + .004 && at >= 0 ? 1 - resting : 0, ease(7, dt));
    lidar.rotation.y += dt * 7;
    const push = clamp((v - speed) * .012, -.12, .12);
    shell.rotation.x = mix(shell.rotation.x, -push, ease(8, dt)); shell.position.y = calm ? 0 : sin(time * 26) * .012 * clamp(speed / 5);

    // Face
    strip.color.copy(accent);
    const lookX = clamp(pointer.x * pointer.active, -1, 1), lookY = clamp(pointer.y * pointer.active, -1, 1);
    headJoint.rotation.y = mix(headJoint.rotation.y, resting > .5 ? lookX * .5 : 0, ease(6, dt));
    headJoint.rotation.x = mix(headJoint.rotation.x, resting > .5 ? -lookY * .16 - .06 : .04, ease(6, dt));
    headJoint.position.y = 1.5 + (calm ? 0 : sin(time * 2.1) * .025);
    glad = max(0, glad - dt); blink -= dt; if (blink < -.13) blink = 1.8 + (sin(time * 91.7) + 1) * 1.7;
    for (const { e, open, glad: arc, s } of eyes) {
      const happy = glad > 0 || (near === LAST && resting > .5);
      open.visible = !happy; arc.visible = happy;
      open.scale.y = blink < 0 && !calm ? .12 : 1;
      e.position.x = mix(e.position.x, s * .34 + lookX * .13, ease(12, dt)); e.position.y = mix(e.position.y, .68 + lookY * .08, ease(12, dt));
    }

    // Lidar ring
    pulse = (pulse + dt / 2.4) % 1;
    const r = mix(1.2, 9, 1 - (1 - pulse) ** 2); ring.scale.set(r, r, 1); ring.position.x = here.x; ring.position.z = here.z;
    ring.material.opacity = calm ? 0 : .75 * (1 - pulse) * smooth(pulse, 0, .1);

    // Scenes
    rooms.forEach((g, i) => {
      g.visible = abs(at - i) < .92;
      if (!g.visible) return;
      if (abs(at - i) < .5) clock[i] += dt;
      if (live[i] && abs(at - i) < .75) live[i](dt);
    });
    for (const p of props) {
      if (p.delay > -1 && (abs(at - p.stop) < (p.stop ? .46 : .12) || at > p.stop)) { p.delay -= dt; if (calm || p.delay <= 0) p.delay = -2; }
      if (p.delay > -1) continue;
      if (calm) p.size = 1;
      else for (let k = 0; k < 2; k++) { p.speed += ((1 - p.size) * 130 - p.speed * 11) * dt / 2; p.size += p.speed * dt / 2; }
      if (p.up || p.jump) { p.jump = max(0, p.jump + p.up * dt); p.up = p.jump ? p.up - 24 * dt : 0; if (!p.jump) p.up = 0; }
      const wide = 1 + (1 - p.size) * .35; p.g.scale.set(max(.001, min(p.size, 1.4) * wide), max(.001, p.size), max(.001, min(p.size, 1.4) * wide));
      p.g.position.y = p.y + p.jump;
    }
  };

  // ------------------------------------------------------------------- camera
  const view = { x: 0, y: 0, z: 0, dist: 60, turn: 0, ox: 0, oy: 0 };
  let W = 1, H = 1, tall = false, sharp = lite ? 2.5 : 2;
  const shot = (i, out) => {
    const s = STOPS[i], hero = i === 0, tan = Math.tan(camera.fov * PI / 360), a = W / H;
    const fx = tall ? .96 : hero ? .94 : .56, fy = tall ? hero ? .6 : .42 : hero ? .66 : .82;
    const wide = tall && hero ? 21 : s.wide * (tall ? .93 : 1);
    return Object.assign(out, { x: s.x + s.look[0], y: s.look[1], z: s.look[2], dist: max(wide / (2 * tan * a * fx), s.high / (2 * tan * fy)), turn: s.turn,
      ox: tall || hero ? 0 : -.21, oy: tall ? hero ? .1 : .235 : hero ? .13 : -.01 });
  };
  const A = {}, B = {};
  const aim = () => {
    const p = clamp(at, 0, LAST), i = min(LAST - 1, floor(p)), k = p - i, e = smooth(k, .06, .94);
    shot(i, A); shot(i + 1, B);
    for (const key in view) view[key] = mix(A[key], B[key], e);
    // On the way, follow the robot closely
    const far = sin(k * PI) ** 2; view.x = mix(view.x, here.x + 1, far * .85); view.z = mix(view.z, here.z - 1.5, far * .7); view.dist *= 1 - far * .22;
    const up = .5, flat = cos(up) * view.dist;
    camera.position.set(view.x + sin(view.turn) * flat, view.y + sin(up) * view.dist, view.z + cos(view.turn) * flat);
    camera.lookAt(focus.set(view.x, view.y, view.z));
    camera.setViewOffset(W, H, view.ox * W, view.oy * H, W, H);
    sky.copy(STOPS[i].skyColor).lerp(STOPS[i + 1].skyColor, e); accent.copy(STOPS[i].accentColor).lerp(STOPS[i + 1].accentColor, e);
    botTone.color.copy(accent); studio.sky.copy(sky); studio.focus.set(view.x, view.z); bounce.groundColor.copy(sky); document.documentElement.style.setProperty('--sky', '#' + sky.getHexString());
    sun.target.position.set(view.x, 0, view.z); sun.position.set(view.x - 12, 22, view.z + 13);
  };
  const size = again => {
    height = stays[0].offsetHeight;
    const box = renderer.domElement.getBoundingClientRect(), w = box.width || innerWidth, h = box.height || innerHeight;
    if (w === W && h === H && !again) return;  // a phone hiding its address bar
    W = w; H = h;
    tall = innerWidth <= 820 || W / H <= 1;
    renderer.setPixelRatio(min(devicePixelRatio || 1, sharp)); renderer.setSize(W, H, false); studio.size(W * renderer.getPixelRatio(), H * renderer.getPixelRatio()); camera.aspect = W / H; camera.updateProjectionMatrix();
  };
  addEventListener('resize', () => { size(); draw(); }); size();

  // ------------------------------------------------------------------ touching
  const ray = new T.Raycaster(), mouse = new T.Vector2();
  const hit = e => {
    mouse.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2); ray.setFromCamera(mouse, camera);
    const near = clamp(Math.round(at), 0, LAST);
    for (const { object } of ray.intersectObjects([bot, rooms[near]], true)) {
      if (object.isBot) return hello;
      let o = object; while (o && !o.prop) o = o.parent;
      if (o) return () => poke(o.prop);
    }
  };
  const free = e => !e.target.closest('a,button');
  addEventListener('pointermove', e => {
    bot.getWorldPosition(p1).setY(2.2).project(camera);
    pointer.x = clamp((e.clientX / W * 2 - 1 - p1.x) * 1.4, -1, 1); pointer.y = clamp((1 - e.clientY / H * 2 - p1.y) * 1.4, -1, 1); pointer.active = 1;
    if (e.pointerType === 'mouse') document.body.style.cursor = free(e) && hit(e) ? 'pointer' : '';
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { pointer.active = 0; });
  addEventListener('click', e => { if (free(e)) hit(e)?.(); });

  // --------------------------------------------------------------------- loop
  const draw = () => { aim(); studio.draw(scene, camera, ground); };
  let last = performance.now(), paused = false, slow = 0, warm = 0;
  const frame = now => {
    requestAnimationFrame(frame);
    if (paused) return;
    const gone = now - last, dt = clamp(gone / 1000, 0, .05); last = now;
    // On a slow device: first no reflections, then a little less sharp, but never blurry.
    // 30 frames a second is fine: phones do that to save battery. The first seconds don't count.
    if (gone < 400) { warm += gone; if (warm > 3000) slow = clamp(slow + (gone > 42 ? 1 : -1), 0, 50); }
    if (slow >= 50) {
      slow = 0; const real = devicePixelRatio || 1, now = min(real, sharp), least = min(real, 1.75);
      if (studio.fancy) studio.fancy = false; else if (now > least) { sharp = max(least, now * .85); size(true); }
    }
    page(); step(dt); draw();
  };
  page(); requestAnimationFrame(frame);
  window.ride = { studio, step, draw, page, hello, props, poke, get at() { return at; }, get glad() { return glad; }, pause: v => { paused = v; }, info: renderer.info };
})();
