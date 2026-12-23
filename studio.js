// The photo studio: shapes with soft edges, materials, light, and the final picture.
window.makeStudio = (T, renderer, lite) => {
  'use strict';
  const { sin, cos, min, max, abs, PI, sign, pow, hypot } = Math;

  // ---------------------------------------------------------------- shapes
  // A box with round corners (r) and a soft edge (b), standing on y = 0
  const soft = (w, h, d, r = .12, b) => {
    r = min(r, w / 2 - .0005, d / 2 - .0005); b = min(b ?? r * .6, h / 2 - .0005, r);
    const C = r > .15 ? 10 : 5, B = b > .05 ? 6 : 3, ring = [], pos = [], nor = [], uv = [], idx = [];
    [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].forEach(([sx, sz, q]) => {
      for (let i = 0; i <= C; i++) { const a = (q + i / C) * PI / 2; ring.push([sx * (w / 2 - r), sz * (d / 2 - r), cos(a), sin(a)]); }
    });
    const rows = [];
    for (let i = 0; i <= B; i++) { const a = -PI / 2 + i / B * PI / 2; rows.push([b + b * sin(a), cos(a), sin(a)]); }
    for (let i = 0; i <= B; i++) { const a = i / B * PI / 2; rows.push([h - b + b * sin(a), cos(a), sin(a)]); }
    const N = ring.length;
    for (const [y, c, s] of rows) { let far = 0; ring.forEach(([x, z, nx, nz], i) => {
      const R = r - b + b * c, X = x + nx * R, Z = z + nz * R; if (i) far += hypot(X - pos[pos.length - 3], Z - pos[pos.length - 1]);
      pos.push(X, y, Z); nor.push(nx * c, s, nz * c); uv.push(far, y);
    }); }
    for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * N + i, e = j * N + (i + 1) % N; idx.push(a, a + N, e, e, a + N, e + N); }
    for (const top of [0, 1]) {
      const m = pos.length / 3, y = top ? h : 0; pos.push(0, y, 0); nor.push(0, top ? 1 : -1, 0); uv.push(0, 0);
      ring.forEach(([x, z, nx, nz]) => { const X = x + nx * (r - b), Z = z + nz * (r - b); pos.push(X, y, Z); nor.push(0, top ? 1 : -1, 0); uv.push(X, Z); });
      for (let i = 0; i < N; i++) { const a = m + 1 + i, e = m + 1 + (i + 1) % N; top ? idx.push(m, e, a) : idx.push(m, a, e); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
  };
  // Round body from a side view [[radius, y], ...] with corners cut softly
  const turned = (points, b = .02, n = 48) => {
    const out = []; points.forEach((p, i) => {
      const a = points[i - 1], c = points[i + 1]; if (!a || !c) return out.push(new T.Vector2(...p));
      const cut = (q) => { const l = hypot(q[0] - p[0], q[1] - p[1]) || 1, k = min(b, l * .45) / l; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; };
      const s = cut(a), e = cut(c); for (let k = 0; k <= 4; k++) { const t = k / 4, u = 1 - t; out.push(new T.Vector2(u * u * s[0] + 2 * u * t * p[0] + t * t * e[0], u * u * s[1] + 2 * u * t * p[1] + t * t * e[1])); }
    });
    return new T.LatheGeometry(out, n);
  };
  const disc = (r, h, b = .02, n = 48) => turned([[0, 0], [r, 0], [r, h], [0, h]], min(b, h * .45), n);
  // Skin over a row of rounded cross sections along x: at(x) gives { w, lo, hi, round, lean }
  const skin = (x0, x1, at, n = 56, m = 40) => {
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= n; i++) { const t = -cos(i / n * PI) * .5 + .5, x = x0 + (x1 - x0) * t, s = at(x, t), k = 2 / s.round;
      for (let j = 0; j < m; j++) { const a = j / m * PI * 2, c = cos(a), v = sin(a), up = sign(v) * pow(abs(v), k); pos.push(x, (s.lo + s.hi) / 2 + up * (s.hi - s.lo) / 2, sign(c) * pow(abs(c), k) * s.w * (1 - (s.lean || 0) * (up + 1) / 2)); uv.push(x, up); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m; idx.push(a, a + m, b, b, a + m, b + m); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  // Smooth the curves of an extruded shape but keep its sharp corners
  const crease = (g, limit = .72) => {
    const p = g.attributes.position, n = p.count, face = new Float32Array(n * 3), map = new Map(), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
    for (let i = 0; i < n; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); b.cross(c); for (let k = 0; k < 3; k++) face.set([b.x, b.y, b.z], (i + k) * 3); }
    const key = i => `${Math.round(p.getX(i) * 2e3)},${Math.round(p.getY(i) * 2e3)},${Math.round(p.getZ(i) * 2e3)}`;
    for (let i = 0; i < n; i++) { const k = key(i); map.has(k) ? map.get(k).push(i) : map.set(k, [i]); }
    const out = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a.fromArray(face, i * 3); const l = a.length() || 1; c.set(0, 0, 0); for (const j of map.get(key(i))) { b.fromArray(face, j * 3); if (a.dot(b) >= limit * l * (b.length() || 1)) c.add(b); } c.normalize().toArray(out, i * 3); }
    g.setAttribute('normal', new T.BufferAttribute(out, 3)); return g;
  };

  // -------------------------------------------------------------- materials
  const paint = (color, more) => new T.MeshStandardMaterial({ color, roughness: .48, ...more });
  const lacquer = (color, more = {}) => lite ? new T.MeshStandardMaterial({ color, roughness: .27, ...(more.map && { map: more.map }), ...(more.metalness && { metalness: more.metalness }), ...(more.envMapIntensity && { envMapIntensity: more.envMapIntensity }) }) : new T.MeshPhysicalMaterial({ color, roughness: .42, clearcoat: 1, clearcoatRoughness: .1, ...more });
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const picture = (w, h, draw, repeat) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); draw(x, w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...repeat); } return t;
  };
  const speck = (base, spread, size = 256) => (x, w, h) => { const d = x.createImageData(w, h); for (let i = 0; i < w * h; i++) { const n = (rnd() + rnd() + rnd() - 1.5) * spread; for (let k = 0; k < 3; k++) d.data[i * 4 + k] = base[k] + n; d.data[i * 4 + 3] = 255; } x.putImageData(d, 0, 0); };
  const wood = (base, dark) => (x, w, h) => {
    x.fillStyle = base; x.fillRect(0, 0, w, h); x.strokeStyle = dark;
    for (let i = 0; i < 150; i++) { const y = rnd() * h, a = rnd() * 7, f = .004 + rnd() * .008, p = rnd() * 6; x.globalAlpha = .04 + rnd() * .13; x.lineWidth = .6 + rnd() * 2.4; x.beginPath(); for (let u = 0; u <= w; u += 8) x.lineTo(u, y + sin(u * f + p) * a); x.stroke(); }
    x.globalAlpha = 1;
  };
  const M = {
    shell: lacquer(0xe6e8ed), white: paint(0xe8eaee, { roughness: .42 }), rubber: paint(0x17191e, { roughness: .88 }), dark: paint(0x20242e, { roughness: .38 }),
    steel: paint(0xc8cdd6, { metalness: 1, roughness: .27 }), grey: paint(0x8d95a6, { roughness: .55 }), glass: lacquer(0x05070c, { roughness: .16, clearcoatRoughness: .03, envMapIntensity: .42 }),
    oak: paint(0xffffff, { map: picture(512, 512, wood('#d6a873', '#7d4d22'), [.36, .36]), roughness: .52 }),
    pine: paint(0xffffff, { map: picture(256, 256, wood('#dcb98a', '#99683a'), [.6, .6]), roughness: .75 }),
    card: paint(0xffffff, { map: picture(256, 256, speck([196, 151, 104], 16), [.8, .8]), roughness: .85 }),
    asphalt: paint(0xffffff, { map: picture(512, 512, speck([82, 87, 98], 46), [.42, .42]), roughness: .93 }),
    stone: paint(0xffffff, { map: picture(256, 256, speck([214, 218, 224], 16), [.5, .5]), roughness: .9 }),
  };

  // ------------------------------------------------------------------ light
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  // Shadows that are sharp where things touch and soft further away
  {
    const chunk = T.ShaderChunk.shadowmap_pars_fragment, a = chunk.indexOf('#if defined( SHADOWMAP_TYPE_PCF )'), b = chunk.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )');
    if (a > 0 && b > a) T.ShaderChunk.shadowmap_pars_fragment = chunk.slice(0, a) + `#if defined( SHADOWMAP_TYPE_PCF )
      vec2 texel = 1. / shadowMapSize; vec3 dx = dFdx(shadowCoord.xyz), dy = dFdy(shadowCoord.xyz); float det = dx.x * dy.y - dx.y * dy.x;
      vec2 grad = abs(det) < 1e-12 ? vec2(0.) : vec2(dy.y * dx.z - dx.y * dy.z, dx.x * dy.z - dy.x * dx.z) / det; grad = clamp(grad, -.9, .9);
      float turn = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), found = 0., depth = 0.;
      for (int i = 0; i < ${lite ? 5 : 9}; i++) { float f = float(i), an = f * 2.4 + turn; vec2 o = vec2(cos(an), sin(an)) * sqrt((f + .5) / ${lite ? 5 : 9}.) * 22. * texel;
        float z = unpackRGBAToDepth(texture2D(shadowMap, shadowCoord.xy + o)); if (z < shadowCoord.z + dot(grad, o) - .0004) { found += 1.; depth += z; } }
      if (found < .5) shadow = 1.; else {
        float wide = clamp((shadowCoord.z - depth / found) * 260., 1.3, 24.); shadow = 0.;
        for (int i = 0; i < ${lite ? 10 : 20}; i++) { float f = float(i), an = f * 2.4 + turn; vec2 o = vec2(cos(an), sin(an)) * sqrt((f + .5) / ${lite ? 10 : 20}.) * wide * texel; shadow += texture2DCompare(shadowMap, shadowCoord.xy + o, shadowCoord.z + dot(grad, o)); }
        shadow /= ${lite ? 10 : 20}.; }
    ` + chunk.slice(b);
  }
  const lamps = scene => {
    const room = new T.Scene(), lamp = (k, w, h, x, y, z, color = '#ffffff') => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
    const wall = new T.Mesh(new T.SphereGeometry(30, 32, 16), new T.ShaderMaterial({ side: T.BackSide, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){gl_FragColor=vec4(mix(vec3(.34,.37,.45),vec3(.66,.72,.84),smoothstep(-.4,.9,p.y)),1.);}' })); room.add(wall);
    lamp(7, 9, 5, -7, 9, 7, '#fff6ea'); lamp(4.5, 3, 10, 11, 5, 3, '#eef4ff'); lamp(3.5, 12, 1.6, 0, 6, -11); lamp(2.2, 2, 9, -12, 4, -4);
    const make = new T.PMREMGenerator(renderer); scene.environment = make.fromScene(room, .02).texture; make.dispose();
  };

  // ---------------------------------------------------- floor and final picture
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), flat = new T.Scene(), eye = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; flat.add(quad);
  const mirror = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
  const shape = new T.WebGLRenderTarget(4, 4, { depthTexture: new T.DepthTexture(4, 4, T.UnsignedIntType), minFilter: T.NearestFilter, magFilter: T.NearestFilter });
  const dirt = new T.WebGLRenderTarget(4, 4, { depthBuffer: false }), clean = dirt.clone(), photo = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 });
  const F = { sky: { value: new T.Color() }, focus: { value: new T.Vector2() }, glass: { value: mirror.texture }, size: { value: new T.Vector2() }, shine: { value: 1 } };
  const floor = new T.Mesh(new T.PlaneGeometry(700, 300), new T.ShaderMaterial({ uniforms: F,
    vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader: `varying vec3 w;uniform vec3 sky;uniform vec2 focus,size;uniform sampler2D glass;uniform float shine;
      void main(){ vec2 d=(w.xz-focus)*vec2(.8,1.); float l=length(d); vec3 c=mix(sky*1.05,pow(sky,vec3(1.75))*.86,smoothstep(4.,46.,l));
        if(shine>0.){ vec2 u=gl_FragCoord.xy/size;u.x=1.-u.x; float a=6.2832*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); vec4 r=vec4(0.);
          for(int i=0;i<8;i++){float f=float(i);vec2 o=vec2(cos(f*2.4+a),1.7*sin(f*2.4+a))*sqrt((f+.5)/8.)*.0065;r+=textureLod(glass,u+o,1.6);} r/=8.;
          c=mix(c,r.rgb/max(r.a,.001),min(r.a,1.)*.20*shine); }
        gl_FragColor=vec4(c,1.); }` }));
  floor.rotation.x = -PI / 2; floor.position.y = -.004;
  const V = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const O = { depth: { value: shape.depthTexture }, normal: { value: shape.texture }, P: { value: new T.Matrix4() }, Q: { value: new T.Matrix4() } };
  const occlude = new T.ShaderMaterial({ uniforms: O, depthTest: false, depthWrite: false, vertexShader: V, fragmentShader: `varying vec2 u;uniform sampler2D depth,normal;uniform mat4 P,Q;
    vec3 at(vec2 q){q=clamp(q,vec2(.002),vec2(.998));vec4 v=Q*vec4(vec3(q,texture2D(depth,q).x)*2.-1.,1.);return v.xyz/v.w;}
    void main(){ vec3 p=at(u),n=normalize(texture2D(normal,u).xyz*2.-1.); float a=6.2832*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837)))),s=0.;
      vec2 R=vec2(P[0][0],P[1][1])*.5*1.25/-p.z;
      for(int i=0;i<16;i++){float f=(float(i)+.5)/16.;float t=float(i)*2.4+a;vec3 v=at(u+vec2(cos(t),sin(t))*f*R)-p;float vv=dot(v,v);float vn=dot(v,n)-.02;s+=max(0.,1.-vv/1.6)*max(vn,0.)/(vv+.04);}
      gl_FragColor=vec4(clamp(1.-s*.19,0.,1.),0.,0.,1.); }` });
  const B = { map: { value: dirt.texture }, depth: { value: shape.depthTexture }, px: { value: new T.Vector2() } };
  const wipe = new T.ShaderMaterial({ uniforms: B, depthTest: false, depthWrite: false, vertexShader: V, fragmentShader: `varying vec2 u;uniform sampler2D map,depth;uniform vec2 px;
    void main(){float z=texture2D(depth,u).x,s=0.,w=0.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 q=u+vec2(x,y)*px;float k=exp(-abs(texture2D(depth,q).x-z)*2600.)+.0001;s+=texture2D(map,q).x*k;w+=k;}gl_FragColor=vec4(s/w);}` });
  const S = { map: { value: photo.texture }, soot: { value: clean.texture }, deep: { value: 1 } };
  const develop = new T.ShaderMaterial({ uniforms: S, depthTest: false, depthWrite: false, vertexShader: V, fragmentShader: `varying vec2 u;uniform sampler2D map,soot;uniform float deep;
    void main(){ vec3 c=texture2D(map,u).rgb; float a=mix(1.,texture2D(soot,u).x,deep); c*=mix(vec3(a),pow(vec3(a),vec3(1.15,1.06,.88)),.8);
      vec3 hi=max(c-.72,0.);c=min(c,.72)+.30*(1.-exp(-hi/.30));
      c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));
      gl_FragColor=vec4(c+(fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5)/200.,1.); }` });
  const look = new T.MeshNormalMaterial(), twin = new T.PerspectiveCamera(), clear = new T.Color(0), m = new T.Matrix4();
  let fancy = !lite; if (lite) F.shine.value = S.deep.value = 0;
  const pass = (material, target) => { quad.material = material; renderer.setRenderTarget(target); renderer.render(flat, eye); };
  return {
    soft, turned, disc, skin, crease, paint, lacquer, picture, M, lamps, floor, sky: F.sky.value, focus: F.focus.value,
    get fancy() { return fancy; }, set fancy(v) { fancy = v; F.shine.value = S.deep.value = v ? 1 : 0; },
    size(w, h) { w = max(2, Math.round(w)); h = max(2, Math.round(h)); const a = Math.ceil(w / 2), b = Math.ceil(h / 2); photo.setSize(w, h); mirror.setSize(a, b); for (const t of [shape, dirt, clean]) t.setSize(a, b); B.px.value.set(1 / a, 1 / b); F.size.value.set(w, h); },
    draw(scene, camera, shade) {
      renderer.shadowMap.needsUpdate = true; camera.updateMatrixWorld();
      if (fancy) {
        // the floor mirrors what stands on it
        floor.visible = shade.visible = false; camera.layers.set(0);
        twin.position.copy(camera.position); twin.position.y *= -1; twin.up.set(0, -1, 0);
        const e = camera.matrixWorld.elements; twin.lookAt(camera.position.x - e[8], -(camera.position.y - e[9]), camera.position.z - e[10]);
        twin.updateMatrixWorld(); twin.projectionMatrix.copy(camera.projectionMatrix); twin.projectionMatrix.elements[8] *= -1; twin.projectionMatrixInverse.copy(twin.projectionMatrix).invert();
        renderer.setRenderTarget(mirror); renderer.setClearColor(clear, 0); renderer.clear(); renderer.render(scene, twin);
        // shape of everything, for the dirt in the corners
        floor.visible = true; scene.overrideMaterial = look; renderer.setRenderTarget(shape); renderer.clear(); renderer.render(scene, camera); scene.overrideMaterial = null;
        O.P.value.copy(camera.projectionMatrix); O.Q.value.copy(camera.projectionMatrixInverse); pass(occlude, dirt); pass(wipe, clean);
        shade.visible = true; camera.layers.enable(1);
      }
      camera.layers.enable(1); renderer.setRenderTarget(photo); renderer.clear(); renderer.render(scene, camera); pass(develop, null);
    },
  };
};
