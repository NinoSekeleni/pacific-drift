// The coast beside the boat, in full detail: ground, reef, plants, driftwood and a fire ring. One
// patch exists at a time, built around the nearest stretch of real coastline as the boat comes in.
import * as THREE from 'three';
import { toLocal, distance, R_EARTH } from './geo.js';
import { LAYER_NEAR, NOISE_GLSL } from './sky.js';
import { createShoreShape, coastAround, surfHeight, shoalFactor, noise2, SHORE_RADIUS, DEEP, SURF_LENGTH, SURF_SPEED } from './shore-shape.js';

const GRID = 288;
export const BUILD_AT = 2600, REBUILD_AT = 190;

export function createShore(scene, land, islands, ocean, { low = false } = {}) {
  let patch = null, building = null, surf = .7;
  const group = new THREE.Group(); group.name = 'Shore'; group.visible = false; scene.add(group);
  const clock = { value: 0 };
  const uniforms = Object.assign({}, islands.uniforms, { uSand: { value: new THREE.Vector3() }, uGrass: { value: new THREE.Vector3() }, uIce: { value: 0 }, uBelt: { value: 1 }, uSwash: clock, uSurfK: { value: .7 }, uFire: { value: new THREE.Vector4(0, -99, 0, 0) } });
  const ground = new THREE.ShaderMaterial({ uniforms,
    vertexShader: `attribute float inland;varying vec3 vP,vN,vL;varying float vI;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vL=position;vN=normal;vI=inland;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: NOISE_GLSL + `
      uniform vec3 uSunDir,uMoonDir,uZen,uHor,uSunCol,uFog,uSand,uGrass;uniform float uMoonLight,uDarkness,uVis,uBelt,uIce,uSwash,uSurfK;uniform vec4 uFire;
      varying vec3 vP,vN,vL;varying float vI;
      void main(){
        float D=length(vP-cameraPosition),near=1.-smoothstep(18.,120.,D);
        vec3 N=normalize(vN);
        float grain=noise(vL.xz*31.)*near+noise(vL.xz*7.)*.6,patchy=fbm(vL.xz*.055,4),fine=fbm(vL.xz*.9,3);
        // ripples and footprints-scale unevenness in dry sand
        float rip=sin(dot(vL.xz,vec2(1.9,1.1))*2.4+fbm(vL.xz*.35,3)*9.);
        N=normalize(N+vec3((fine-.45)*.34+rip*.045*near,0.,(noise(vL.zx*2.3)-.5)*.30));
        vec3 sand=uSand*(.86+.12*grain+.16*patchy);
        float veg=smoothstep(26.,44.,vI/uBelt+(patchy*34.-17.))*(1.-uIce);
        vec3 grass=mix(uGrass*vec3(1.35,1.18,.85),uGrass*.72,smoothstep(.3,.62,fine))*(.8+.35*grain);
        vec3 c=mix(sand,grass,veg);
        float steep=smoothstep(.80,.62,normalize(vN).y)*smoothstep(35.,70.,vI);
        float strata=noise(vec2(vL.y*.55+fbm(vL.xz*.03,3)*5.,vI*.02)),crag=fbm(vL.xz*.13+vL.y*.07,4),chip=fbm(vL.zx*.7+vL.y*.4,3);vec3 rock=mix(vec3(.50,.40,.30),vec3(.36,.33,.31),crag)*(.52+.34*strata+.42*crag+.24*chip);rock=mix(rock,grass*.85,smoothstep(.52,.68,fbm(vL.xz*.045+9.,4))*.8);c=mix(c,rock,steep*(1.-uIce));
        // the reach of each wave: wet sand, and a thin sheet with a lace edge
        float ph=(uSwash*${SURF_SPEED})/${SURF_LENGTH}.0;
        float al=sin(vL.x*.043+vL.z*.051+floor(ph+.5)*2.13),q=fract(ph+.5);
        float reach=(.10+.30*uSurfK*(.62+.38*al))*(smoothstep(0.,.28,q)*(1.-smoothstep(.3,1.,q)))+.05*(noise(vL.xz*.35)-.5)+.02;
        float wet=1.-smoothstep(.06,.62,vP.y);c*=mix(1.,.66,wet*(1.-veg));
        float sheet=smoothstep(.012,-.012,vP.y-reach);
        float edge=smoothstep(.055,.0,abs(vP.y-reach))*smoothstep(.25,.65,noise(vL.xz*5.)+.35)*smoothstep(1.,.45,q);
        vec3 V=normalize(cameraPosition-vP);
        float up=smoothstep(-.05,.05,uSunDir.y);
        vec3 key=uSunCol*max(dot(N,uSunDir),0.)*.62*up*(1.-.72*uDarkness)+vec3(.55,.62,.78)*max(dot(N,uMoonDir),0.)*uMoonLight*.20*(1.-up);
        vec3 amb=mix(uHor*.36,uZen*.55+uHor*.36,.5+.5*N.y)*(1.-.35*uDarkness);
        // starlight: enough to tell sand from sea with adapted eyes
        amb+=vec3(.045,.058,.080)*(1.-up)*(1.-.45*uDarkness);
        vec3 col=c*(key+amb);
        float F=.03+.97*pow(1.-max(V.y,0.),5.);
        col=mix(col,mix(col*vec3(.92,1.10,1.10),uHor*.7+uZen*.3,.16+F*.6),sheet*.75);
        col=mix(col,mix(col,uHor*.6+uZen*.35,F*.5),wet*(1.-sheet)*.6);
        col=mix(col,(amb*1.1+uSunCol*up*.55*(1.-.7*uDarkness)),clamp(edge,0.,.9));
        float fd=length(uFire.xyz-vP);col+=c*vec3(1.,.48,.16)*uFire.w*max(.15,dot(N,normalize(uFire.xyz-vP)))/(1.+fd*fd*.16);
        col=mix(col,uFog,1.-exp(-D/uVis));gl_FragColor=vec4(col,1.);
      }` });

  /* ---------- Plants and beach things: one mesh per kind, drawn as instances ---------- */
  const sway = { value: 0 }, gust = { value: 4 };
  function plantMaterial(bend = 0, fold = false) {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: fold ? THREE.DoubleSide : THREE.FrontSide });
    m.onBeforeCompile = (s) => { s.uniforms.uSwayT = sway; s.uniforms.uGust = gust;
      s.vertexShader = 'uniform float uSwayT,uGust;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        {float o=instanceMatrix[3].x*.13+instanceMatrix[3].z*.17,b=${bend.toFixed(4)}*position.y*position.y*clamp(uGust/9.,.12,1.6);transformed.x+=b*(.6+sin(uSwayT*1.3+o)+.35*sin(uSwayT*3.1+o*2.+position.x*2.));transformed.z+=b*.5*sin(uSwayT*1.1+o);}
        #endif`); };
    return m;
  }
  const paint = (g, f) => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.set(f(p.getX(i), p.getY(i), p.getZ(i), i), i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); if (!g.attributes.normal) g.computeVertexNormals(); return g; };
  const join = (list) => { const n = list.reduce((a, g) => a + g.attributes.position.count, 0), out = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) { const a = new Float32Array(n * 3); let o = 0; for (const g of list) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(a, 3)); } return out; };

  // Soft shading for rounded things built from separate triangles
  const soften = (g, k = .75) => { const p = g.attributes.position, n = g.attributes.normal, a = new THREE.Vector3(), b = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i).normalize(); b.fromBufferAttribute(n, i).lerp(a, k).normalize(); n.setXYZ(i, b.x, b.y, b.z); } return g; };

  function palmGeometry(H = 7.6, lean = 1.5) {
    const parts = [], pts = []; for (let i = 0; i <= 9; i++) { const t = i / 9; pts.push(new THREE.Vector3(lean * t * t, H * t, .25 * Math.sin(t * 3))); }
    const curve = new THREE.CatmullRomCurve3(pts), trunk = new THREE.TubeGeometry(curve, 16, .13, 7);
    { const p = trunk.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / H, c = curve.getPoint(Math.max(0, Math.min(1, t))), k = 1.35 - .65 * t + .10 * Math.sin(t * 95) + .5 * Math.max(0, .06 - t) * 12; p.setX(i, c.x + (p.getX(i) - c.x) * k); p.setZ(i, c.z + (p.getZ(i) - c.z) * k); } trunk.computeVertexNormals(); }
    parts.push(paint(trunk, (x, y) => { const b = .82 + .18 * Math.sin(y * 12); return [.50 * b, .43 * b, .34 * b]; }));
    const top = pts.at(-1), fronds = 13;
    for (let f = 0; f < fronds; f++) {
      const a = f * 2.399, up = .75 - (f / fronds) * 1.15, L = 3.0 + .5 * Math.sin(f * 7.1), pos = [], n = low ? 9 : 14;
      const at = (t) => { const r = L * t * (1 - .13 * t), y = up * L * t * .75 - 1.75 * t * t * (1.0 + .3 * Math.sin(f * 3.3)); return new THREE.Vector3(top.x + Math.cos(a) * r, top.y + y, top.z + Math.sin(a) * r); };
      const side = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
      for (let i = 1; i < n; i++) { const t0 = i / n, t1 = (i + .82) / n, p0 = at(t0), p1 = at(Math.min(1, t1)), w = .95 * Math.sin(Math.PI * Math.min(1, t0 * .86 + .12)) ** .7;
        for (const s of [-1, 1]) { const tip = p0.clone().lerp(p1, .5).addScaledVector(side, s * w).add(new THREE.Vector3(Math.cos(a) * w * .55, -w * (.34 + .28 * t0), Math.sin(a) * w * .55)); pos.push(...(s > 0 ? [p0, tip, p1] : [p0, p1, tip]).flatMap((v) => v.toArray())); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
      // Leaves catch the sky from either side; tilt their normals upward so none go black.
      const nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(nn, i); if (v.y < 0) v.negate(); v.y += .55; v.normalize(); nn.setXYZ(i, v.x, v.y, v.z); }
      const old = f > fronds - 3; parts.push(paint(g, (x, y, z, i) => { const e = i % 3 ? .82 : 1.05; return old ? [.66 * e, .54 * e, .30 * e] : [.44 * e, .60 * e, .24 * e]; }));
    }
    for (let i = 0; i < 5; i++) { const g = new THREE.IcosahedronGeometry(.15, 1); g.translate(top.x + Math.cos(i * 1.3) * .24, top.y - .24, top.z + Math.sin(i * 1.3) * .24); parts.push(paint(g, () => [.42, .36, .16])); }
    return join(parts);
  }
  function blobTree() { const parts = [], tr = new THREE.CylinderGeometry(.09, .17, 2.4, 6); tr.translate(0, 1.2, 0); parts.push(paint(tr, () => [.36, .29, .22]));
    for (const [x, y, z, r] of [[0, 3.3, 0, 1.55], [1.0, 2.7, .35, 1.05], [-.85, 2.8, -.5, 1.15], [.1, 2.6, -1.0, .95], [-.2, 4.2, .3, .95]]) { const g = new THREE.IcosahedronGeometry(r, low ? 1 : 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), k = .80 + .42 * noise2(X * 2.6 + x * 9 + Y * 1.7, Z * 2.6 + Y * 2.1 + z * 5); p.setXYZ(i, X * k, Y * k * .8, Z * k); } g.computeVertexNormals(); soften(g); g.translate(x, y, z); parts.push(paint(g, (a, b, c) => { const l = .55 + .5 * Math.max(0, Math.min(1, (b - 1.6) / 3.2)) + .24 * (noise2(a * 5, c * 5 + b * 3) - .5); return [.46 * l, .60 * l, .27 * l]; })); } return join(parts); }
  function tuft(n, h, w, col) { const pos = []; for (let i = 0; i < n; i++) { const a = i * 2.4, r = .05 + .16 * ((i * .618) % 1), x = Math.cos(a) * r, z = Math.sin(a) * r, H = h * (.6 + .5 * ((i * .37) % 1)), out = .30 + .5 * ((i * .73) % 1); const s = [-Math.sin(a) * w, Math.cos(a) * w], m = [x + Math.cos(a) * out * H * .3, H * .62, z + Math.sin(a) * out * H * .3], t = [x + Math.cos(a) * out * H, H * .92, z + Math.sin(a) * out * H]; pos.push(x - s[0], 0, z - s[1], x + s[0], 0, z + s[1], m[0] + s[0] * .7, m[1], m[2] + s[1] * .7, x - s[0], 0, z - s[1], m[0] + s[0] * .7, m[1], m[2] + s[1] * .7, m[0] - s[0] * .7, m[1], m[2] - s[1] * .7, m[0] - s[0] * .7, m[1], m[2] - s[1] * .7, m[0] + s[0] * .7, m[1], m[2] + s[1] * .7, ...t); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? .95 : .2), 3)); return paint(g, (x, y) => { const l = .62 + .5 * Math.min(1, y / h); return col.map((c) => c * l); }); }
  function stone() { const g = new THREE.IcosahedronGeometry(.5, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .72 + .55 * noise2(x * 2.4 + y * 1.3 + 4, z * 2.4 - y * 1.9); p.setXYZ(i, x * k * 1.15, y * k * .72, z * k); } g.computeVertexNormals(); soften(g, .6); return paint(g, (x, y, z) => { const l = .72 + .4 * noise2(x * 9, z * 9 + y * 6); return [.43 * l, .40 * l, .37 * l]; }); }
  function driftwood() { const c = new THREE.CatmullRomCurve3([[-1.4, .06, 0], [-.6, .13, .13], [.3, .10, -.05], [1.3, .19, .16]].map((a) => new THREE.Vector3(...a))), a = new THREE.TubeGeometry(c, 14, .085, 7), b = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[.2, .1, 0], [.5, .34, -.25], [.62, .55, -.55]].map((v) => new THREE.Vector3(...v))), 6, .035, 5); return join([a, b].map((g) => paint(g, (x, y, z) => { const l = .8 + .25 * noise2(x * 14, y * 9 + z * 9); return [.60 * l, .55 * l, .48 * l]; }))); }
  const kinds = {
    palm: { build: () => palmGeometry(), bend: .0022, fold: true }, palm2: { build: () => palmGeometry(5.6, -1.1), bend: .003, fold: true }, tree: { build: blobTree, bend: .004 },
    shrub: { build: () => tuft(low ? 14 : 24, .95, .030, [.50, .62, .30]), bend: .05, fold: true }, grass: { build: () => tuft(low ? 7 : 12, .55, .012, [.80, .76, .46]), bend: .12, fold: true },
    stone: { build: stone, bend: 0 }, drift: { build: driftwood, bend: 0 }
  };
  const drawn = {};
  function instances(kind, places) {
    const k = kinds[kind]; k.geometry ??= k.build(); k.material ??= plantMaterial(k.bend, k.fold);
    if (drawn[kind]) { group.remove(drawn[kind]); drawn[kind].dispose(); delete drawn[kind]; }
    if (!places.length) return;
    const m = new THREE.InstancedMesh(k.geometry, k.material, places.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
    places.forEach((p, i) => { e.set(p.tx || 0, p.yaw, p.tz || 0); M.compose(new THREE.Vector3(p.x, p.y, p.z), q.setFromEuler(e), new THREE.Vector3(p.s, p.s * (p.h || 1), p.s)); m.setMatrixAt(i, M); m.setColorAt(i, c.setScalar(p.tone || 1)); });
    m.layers.set(LAYER_NEAR); m.frustumCulled = false; group.add(m); drawn[kind] = m;
  }

  /* ---------- Fire ring and things to find ---------- */
  const fire = new THREE.Group(); fire.visible = false; group.add(fire);
  const ember = { uT: clock, uOn: { value: 0 } };
  {
    const rock = kinds.stone.geometry = stone(), rm = kinds.stone.material = plantMaterial(0);
    for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(rock, rm); m.position.set(Math.cos(i * .698) * .52, .05, Math.sin(i * .698) * .52); m.scale.setScalar(.26 + .06 * (i % 3)); m.rotation.y = i * 2; fire.add(m); }
    const wood = new THREE.MeshLambertMaterial({ color: 0x6b5541 }); for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.035, .045, .72, 7), wood); m.position.set(Math.cos(i * 1.05) * .13, .20, Math.sin(i * 1.05) * .13); m.rotation.set(Math.sin(i * 1.05) * -.75, 0, Math.cos(i * 1.05) * .75); fire.add(m); }
    const flame = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: ember,
      vertexShader: `varying vec2 v;void main(){v=uv;vec3 o=(modelMatrix*vec4(0.,0.,0.,1.)).xyz;vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));gl_Position=projectionMatrix*viewMatrix*vec4(o+r*position.x+vec3(0.,position.y,0.),1.);}`,
      fragmentShader: NOISE_GLSL + `uniform float uT,uOn;varying vec2 v;void main(){vec2 p=vec2((v.x-.5)*2.,v.y);float n=fbm(vec2(p.x*2.2,p.y*2.-uT*2.1),4),m=fbm(vec2(p.x*5.+3.,p.y*4.-uT*3.4),3);float w=(.62-.52*p.y)*(.7+.6*m);float f=smoothstep(w,w*.25,abs(p.x+(n-.45)*.55*p.y))*smoothstep(1.,.45,p.y+n*.42)*smoothstep(0.,.10,p.y);vec3 c=mix(vec3(1.,.28,.04),vec3(1.,.82,.42),smoothstep(.35,1.,f*(1.25-p.y)));gl_FragColor=vec4(c*f*uOn*1.5,1.);}` })); flame.position.y = .82; flame.renderOrder = 5; fire.add(flame);
    fire.traverse((o) => o.layers.set(LAYER_NEAR));
  }
  // The light exists from the start so lighting the fire never makes the boat's materials recompile.
  const fireLight = new THREE.PointLight(0xff8a3c, 0, 26, 1.7); fireLight.layers.enableAll(); scene.add(fireLight);
  let burning = 0, burnTarget = 0;
  const finds = new THREE.Group(); group.add(finds);
  const shellGeo = (() => { const p = []; const spiral = new THREE.CylinderGeometry(.002, .05, .12, 14, 9), a = spiral.attributes.position; for (let i = 0; i < a.count; i++) { const y = a.getY(i) / .12 + .5, th = Math.atan2(a.getZ(i), a.getX(i)), r = Math.hypot(a.getX(i), a.getZ(i)) * (1 + .22 * Math.sin(th + y * 34)); a.setX(i, Math.cos(th) * r); a.setZ(i, Math.sin(th) * r); } spiral.rotateZ(1.45); spiral.computeVertexNormals(); p.push(paint(spiral, (x, y, z) => { const l = .82 + .18 * Math.sin(x * 210); return [.96 * l, .84 * l, .70 * l]; })); return join(p); })();
  const shellMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x1a140e });

  /* ---------- Building ---------- */
  function polar(rings, seg) { const pos = [0, 0, 0], idx = [], k = Math.pow(SHORE_RADIUS / 1.2, 1 / (rings - 1)); for (let j = 0; j < rings; j++) { const r = Math.min(SHORE_RADIUS, 1.2 * j * .82 * (1 - j / rings) + 1.2 * Math.pow(k, j)); for (let i = 0; i < seg; i++) { const a = (i + (j % 2) * .5) / seg * Math.PI * 2; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); } } for (let i = 0; i < seg; i++) idx.push(0, 1 + (i + 1) % seg, 1 + i); for (let j = 0; j < rings - 1; j++) for (let i = 0; i < seg; i++) { const a = 1 + j * seg + i, b = 1 + j * seg + (i + 1) % seg, c = a + seg, d = b + seg; idx.push(a, b, c, b, d, c); } return { pos, idx }; }

  // Built over several frames as a generator, so the approach never stutters.
  function* build(at) {
    const poly = at.poly, lat = at.lat, lng = at.lng, { edges, insideAt } = coastAround(land, lat, lng, SHORE_RADIUS, R_EARTH);
    if (!edges.length) return null;
    const tropical = Math.abs(lat) < 30, ice = poly.kind === 'ice', seed = (poly.id * 7.3) % 97;
    // The distant atoll mesh is drawn at treetop height; up close the ground is low and the trees are real.
    const far = islands.heightSampler(poly.id, lat, lng), low_ = (x, z) => { const k = Math.max(0, Math.min(1, (Math.hypot(x, z) / SHORE_RADIUS - .84) / .12)); return 2.8 + (far(x, z) - 2.8) * k; };
    const shape = createShoreShape({ edges, insideAt, tropical, ice, seed, inland: poly.kind === 'atoll' ? low_ : far });
    yield;
    const { pos, idx } = polar(low ? 120 : 168, low ? 150 : 220), n = pos.length / 3, inland = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = pos[i * 3], z = pos[i * 3 + 2], d = shape.inlandDistance(x, z), r = Math.hypot(x, z); inland[i] = d; pos[i * 3 + 1] = shape.heightFrom(d, x, z) - (r > SHORE_RADIUS * .985 ? 4 : 0); if (i % 2600 === 0) yield; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('inland', new THREE.BufferAttribute(inland, 1)); g.setIndex(idx); g.computeVertexNormals();
    yield;
    const half = SHORE_RADIUS * .98, map = new Uint16Array(GRID * GRID * 4), grid = new Float32Array(GRID * GRID * 2), H = THREE.DataUtils.toHalfFloat, one = H(1);
    for (let j = 0; j < GRID; j++) { for (let i = 0; i < GRID; i++) { const x = ((i + .5) / GRID - .5) * 2 * half, z = ((j + .5) / GRID - .5) * 2 * half, d = shape.inlandDistance(x, z), k = j * GRID + i, depth = -shape.heightFrom(d, x, z); grid[k * 2] = depth; grid[k * 2 + 1] = -d; map[k * 4] = H(depth); map[k * 4 + 1] = H(-d); map[k * 4 + 3] = one; } if (j % 14 === 0) yield; }
    // Where things stand
    let r = (poly.id * 9301 + Math.round(lat * 1e4) * 49297) % 233280; const rand = () => { r = (Math.abs(r) * 9301 + 49297) % 233280; return r / 233280; };
    const put = Object.fromEntries(Object.keys(kinds).map((k) => [k, []])), many = low ? .45 : 1;
    const belt = shape.scale, scatter = (tries, test) => { for (let i = 0; i < tries * many; i++) { const a = rand() * 6.283, q = Math.sqrt(rand()) * SHORE_RADIUS * .94, x = Math.cos(a) * q, z = Math.sin(a) * q, d = shape.inlandDistance(x, z); test(x, z, d > 0 ? d / belt : d, d > 0 ? shape.heightFrom(d, x, z) : 0, q); } };
    const slope = (x, z, y) => Math.max(Math.abs(shape.height(x + 1.5, z) - y), Math.abs(shape.height(x, z + 1.5) - y)) / 1.5;
    if (!ice) {
      if (tropical) scatter(900, (x, z, d, y) => { if (d > 23 && d < 130 && rand() < .75 * (1 - Math.max(0, d - 60) / 80) && slope(x, z, y) < .7) put[rand() < .6 ? 'palm' : 'palm2'].push({ x, y: y - .15, z, yaw: rand() * 6.3, s: .8 + rand() * .5, tx: (rand() - .5) * .14, tz: (rand() - .5) * .14, tone: .85 + rand() * .3 }); });
      yield;
      scatter(tropical ? 2300 : 900, (x, z, d, y) => { if (d > (tropical ? 58 : 80) && noise2(x / 46 + seed, z / 46) > (tropical ? .28 : .55) && slope(x, z, y) < 1.1) put.tree.push({ x, y: y - .3, z, yaw: rand() * 6.3, s: (tropical ? .9 : .6) + rand() * .8, h: .75 + rand() * .5, tone: .7 + rand() * .5 }); });
      yield;
      scatter(3600, (x, z, d, y) => { if (d > 27 + rand() * 10 && d < 190 && slope(x, z, y) < 1) put[rand() < .42 ? 'shrub' : 'grass'].push({ x, y: y - .03, z, yaw: rand() * 6.3, s: .7 + rand() * 1.1, tone: .8 + rand() * .4 }); });
      // More grass right behind the landing, where the player will actually stand
      for (let i = 0; i < 900 * many; i++) { const a = rand() * 6.283, q = 8 + rand() * 62, x = Math.cos(a) * q, z = Math.sin(a) * q, d = shape.inlandDistance(x, z); if (d / belt > 26 + rand() * 9) put[rand() < .3 ? 'shrub' : 'grass'].push({ x, y: shape.heightFrom(d, x, z) - .03, z, yaw: rand() * 6.3, s: .6 + rand() * .9, tone: .8 + rand() * .4 }); }
    }
    yield;
    scatter(900, (x, z, d, y) => { if (ice || d < -3 && !tropical) return; if ((d > 2 && d < 40 && noise2(x / 30, z / 30 + seed) > (tropical ? .74 : .52)) || (d > 120 && rand() < .3)) put.stone.push({ x, y: y - .08, z, yaw: rand() * 6.3, s: .25 + rand() ** 3 * 2.4, tone: tropical && d < 40 ? 1.25 : .9 + rand() * .3 }); });
    for (let i = 0; i < 26 && !ice; i++) { const a = rand() * 6.283, q = 6 + rand() * 170, x = Math.cos(a) * q, z = Math.sin(a) * q, d = shape.inlandDistance(x, z); if (d > 9 && d < 22) put.drift.push({ x, y: shape.heightFrom(d, x, z) - .02, z, yaw: rand() * 6.3, s: .6 + rand() * .9 }); }
    // A level spot above the tide line for a fire, and a few shells along the last tide mark
    const seek = (want, x0 = 0, z0 = 0) => { let best = null; for (let i = 0; i < 260; i++) { const a = i * 2.399, q = 1.3 * Math.sqrt(i) * 1.7, x = x0 + Math.cos(a) * q, z = z0 + Math.sin(a) * q, e = Math.abs(shape.inlandDistance(x, z) - want) + q * .06; if (!best || e < best.e) best = { x, z, e }; } return { x: best.x, z: best.z, y: shape.height(best.x, best.z) }; };
    const hearth = seek(Math.max(9, 18 * belt), 7, 5), shells = []; for (let i = 0; i < 7; i++) shells.push({ id: i, ...seek(3.5 + rand() * 5, (rand() - .5) * 90, (rand() - .5) * 90) });
    return { key: poly.id + ':' + lat.toFixed(4) + ':' + lng.toFixed(4), poly, lat, lng, shape, geometry: g, map, grid, half, put, hearth, shells, tropical, ice, solid: [...put.palm, ...put.palm2].map((p) => ({ x: p.x, z: p.z, r: .38 })).concat(put.tree.map((p) => ({ x: p.x, z: p.z, r: .45 }))).concat(put.stone.filter((p) => p.s > 1.1).map((p) => ({ x: p.x, z: p.z, r: p.s * .48 }))) };
  }
  let mesh = null, texture = null;
  function adopt(next) {
    release(); patch = next;
    mesh = new THREE.Mesh(next.geometry, ground); mesh.layers.set(LAYER_NEAR); mesh.frustumCulled = false; group.add(mesh);
    texture = new THREE.DataTexture(next.map, GRID, GRID, THREE.RGBAFormat, THREE.HalfFloatType); texture.minFilter = texture.magFilter = THREE.LinearFilter; texture.needsUpdate = true;
    const o = ocean.uniforms; o.tShore.value = texture;
    const sand = next.ice ? [.90, .94, .98] : next.tropical ? (next.poly.kind === 'atoll' ? [.98, .93, .82] : [.90, .81, .65]) : [.62, .56, .46];
    uniforms.uSand.value.set(...sand); o.uShoreSand.value.set(...sand); uniforms.uGrass.value.set(...(next.tropical ? [.27, .35, .15] : [.38, .39, .23])); uniforms.uIce.value = next.ice ? 1 : 0; uniforms.uBelt.value = next.shape.scale;
    for (const k of Object.keys(kinds)) instances(k, next.put[k]);
    fire.position.set(next.hearth.x, next.hearth.y, next.hearth.z); fire.visible = !next.ice; burning = burnTarget = 0;
    finds.clear(); if (!next.ice) for (const s of next.shells) { const m = new THREE.Mesh(shellGeo, shellMat); m.position.set(s.x, s.y + .03, s.z); m.rotation.y = s.id * 1.7; m.scale.setScalar(1.35); m.layers.set(LAYER_NEAR); m.userData.id = s.id; finds.add(m); }
    ocean.setShore(field); group.visible = true;
  }
  function release() {
    if (!patch) return;
    if (mesh) { group.remove(mesh); mesh.geometry.dispose(); mesh = null; } texture?.dispose(); texture = null;
    for (const k of Object.keys(drawn)) { group.remove(drawn[k]); drawn[k].dispose(); delete drawn[k]; }
    patch = null; group.visible = false; ocean.setShore(null); ocean.uniforms.uShore.value.w = 0; islands.setPatch(null); burning = burnTarget = 0; fireLight.intensity = 0;
  }

  /* ---------- What the sea and the player ask ---------- */
  const centre = { x: 0, z: 0 };
  const field = {
    /** depth and metres seaward at a scene position, or null outside the patch. */
    at(x, z, out) {
      if (!patch) return null;
      const u = ((x - centre.x) / (patch.half * 2) + .5) * GRID - .5, v = ((z - centre.z) / (patch.half * 2) + .5) * GRID - .5;
      if (u < 0 || v < 0 || u >= GRID - 1 || v >= GRID - 1) return null;
      const i = u | 0, j = v | 0, a = u - i, b = v - j, g = patch.grid, k = (j * GRID + i) * 2, m = k + GRID * 2, L = (o) => (g[k + o] * (1 - a) + g[k + 2 + o] * a) * (1 - b) + (g[m + o] * (1 - a) + g[m + 2 + o] * a) * b;
      const rim = Math.max(Math.abs(x - centre.x), Math.abs(z - centre.z)) / patch.half, e = Math.max(0, Math.min(1, (rim - .86) / .14)), w = e * e * (3 - 2 * e);
      out.depth = L(0); if (out.depth > 0) out.depth += (DEEP - out.depth) * w; out.seaward = L(1); return out;
    },
    surf: (x, z, s, depth, t) => surfHeight(x, z, s, depth, t, surf), shoal: shoalFactor
  };
  const tmp = {}, probe = {};
  return {
    group, field, get ready() { return !!patch; }, get patch() { return patch; }, get centre() { return centre; },
    /** Exact ground height at a scene position. */
    groundAt(x, z) { return patch ? patch.shape.height(x - centre.x, z - centre.z) : -DEEP; },
    depthAt(x, z) { const p = field.at(x, z, probe); return p ? p.depth : DEEP; },
    seawardAt(x, z) { const p = field.at(x, z, probe); return p ? p.seaward : Infinity; },
    /** Unit vector pointing out to sea. */
    outward(x, z) { let ox = 0, oz = 0; for (const d of [6, 18, 40]) { ox += this.seawardAt(x + d, z) - this.seawardAt(x - d, z); oz += this.seawardAt(x, z + d) - this.seawardAt(x, z - d); } const l = Math.hypot(ox, oz); return Number.isFinite(l) && l > .01 ? { x: ox / l, z: oz / l } : { x: 0, z: 1 }; },
    solids: () => patch?.solid ?? [],
    hearth() { return patch && !patch.ice ? { x: patch.hearth.x + centre.x, y: patch.hearth.y, z: patch.hearth.z + centre.z } : null; },
    get burning() { return burnTarget > 0; }, light(on = true) { burnTarget = on ? 1 : 0; },
    nearestFind(x, z, reach = 1.9) { let best = null; for (const m of finds.children) { if (!m.visible) continue; const d = Math.hypot(m.position.x + centre.x - x, m.position.z + centre.z - z); if (d < (best?.d ?? reach)) best = { d, mesh: m, id: m.userData.id }; } return best; },
    hideFinds(ids = []) { for (const m of finds.children) if (ids.includes(m.userData.id)) m.visible = false; },
    /**
     * Each frame. Builds the nearest coast as the boat closes with it and lets it go once well away.
     * hold keeps the present patch while the player is ashore.
     */
    update(dt, t, { lat, lng, origin, nearest, wind = 4, swell = 1, hold = false }) {
      clock.value = sway.value = t; gust.value += (wind - gust.value) * Math.min(1, dt);
      surf += (Math.max(.35, Math.min(1.35, .35 + swell * .42)) - surf) * Math.min(1, dt * .3); ocean.uniforms.uSurf.value = uniforms.uSurfK.value = surf;
      if (building) { const until = performance.now() + (hold || !patch ? 5 : 3); while (performance.now() < until) { const r = building.run.next(); if (r.done) { building = null; if (r.value) adopt(r.value); break; } } }
      else if (!hold && nearest?.poly && nearest.d < BUILD_AT && islands.hasMesh(nearest.poly.id)) {
        const c = land.coastDistance(lat, lng, BUILD_AT);
        if (c.poly && (!patch || distance(c.lat, c.lng, patch.lat, patch.lng) > REBUILD_AT)) building = { run: build(c) };
      } else if (patch && !hold && distance(lat, lng, patch.lat, patch.lng) > BUILD_AT * 1.6) release();
      if (!patch) return;
      toLocal(patch.lat, patch.lng, origin.lat, origin.lng, tmp); centre.x = tmp.x; centre.z = tmp.z; group.position.set(tmp.x, 0, tmp.z);
      ocean.uniforms.uShore.value.set(tmp.x, tmp.z, patch.half, 1); islands.setPatch({ x: tmp.x, z: tmp.z, r: SHORE_RADIUS * .965 });
      burning += (burnTarget - burning) * Math.min(1, dt * .9); ember.uOn.value = burning;
      const flick = burning * (.82 + .11 * Math.sin(t * 11.3) + .07 * Math.sin(t * 23.7 + 1)); fireLight.intensity = flick * 5.5; fireLight.position.set(fire.position.x + tmp.x, fire.position.y + .75, fire.position.z + tmp.z); uniforms.uFire.value.set(fireLight.position.x, fireLight.position.y, fireLight.position.z, flick * 1.1);
    }
  };
}

/* ---------- Walking on the beach ---------- */
export const WADE = .95, EYE_HEIGHT = 1.64;
export function createShoreWalker(shore, { onStep = () => {}, hull = () => [] } = {}) {
  const pos = new THREE.Vector3(), vel = new THREE.Vector2(); let bob = 0, stride = 0, y = 0;
  const footing = (x, z) => { const h = shore.groundAt(x, z); return h > -WADE ? h : null; };
  return {
    get position() { return pos; }, get wading() { return y < -.03; },
    place(x, z) { pos.set(x, 0, z); y = Math.max(-WADE, shore.groundAt(x, z)); pos.y = y; vel.set(0, 0); },
    /** yaw is the compass heading looked along, radians. */
    update(dt, { forward = 0, right = 0, yaw = 0, brisk = false } = {}) {
      dt = Math.min(dt, .1); const s = Math.sin(yaw), c = Math.cos(yaw); let wx = s * forward + c * right, wz = -c * forward + s * right; const l = Math.hypot(wx, wz); if (l > 1) { wx /= l; wz /= l; }
      const depth = Math.max(0, -y), speed = (brisk ? 3.3 : 1.65) * (1 - .55 * Math.min(1, depth / WADE)), k = 1 - Math.exp(-9 * dt); vel.x += (wx * speed - vel.x) * k; vel.y += (wz * speed - vel.y) * k;
      const dx = vel.x * dt, dz = vel.y * dt; let nx = pos.x, nz = pos.z; const free = (x, z) => { const g = footing(x, z); if (g === null) return false; const run = Math.hypot(x - pos.x, z - pos.z); return !(run > 1e-5 && (g - shore.groundAt(pos.x, pos.z)) / run > 1.25) && Math.hypot(x - shore.centre.x, z - shore.centre.z) < SHORE_RADIUS * .9; };
      if (free(pos.x + dx, pos.z + dz)) { nx += dx; nz += dz; } else if (free(pos.x + dx, pos.z)) nx += dx; else if (free(pos.x, pos.z + dz)) nz += dz;
      for (const o of shore.solids()) { const ox = nx - shore.centre.x - o.x, oz = nz - shore.centre.z - o.z, d = Math.hypot(ox, oz); if (d < o.r && d > 1e-4) { nx += ox / d * (o.r - d); nz += oz / d * (o.r - d); } }
      for (const o of hull()) { const ox = nx - o.x, oz = nz - o.z, d = Math.hypot(ox, oz); if (d < o.r && d > 1e-4) { nx += ox / d * (o.r - d); nz += oz / d * (o.r - d); } }
      const moved = Math.hypot(nx - pos.x, nz - pos.z); pos.x = nx; pos.z = nz; const g = shore.groundAt(nx, nz); y += (g - y) * (1 - Math.exp(-14 * dt)); pos.y = y;
      bob += moved * 4.1; stride += moved; if (stride > .78) { stride = 0; onStep(y < .02); } return moved;
    },
    eye(out) { return out.set(pos.x, y + EYE_HEIGHT + Math.sin(bob) * .024, pos.z); }
  };
}
