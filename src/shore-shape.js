// The shape of a real coast close up. Natural Earth gives the outline of an island in edges a few
// hundred metres long; this fills in what you would row through and step onto: a reef and lagoon in
// the tropics or a shelving bottom elsewhere, a beach, low dunes, and then the island's own hills.
// Pure functions, shared by the mesh, the sea and the walker, so all three always agree.
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise2(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

export const SHORE_RADIUS = 520;   // metres of coast given full detail
export const DEEP = 40;

/**
 * edges: [[x0,z0,x1,z1], ...] coast edges in metres around the patch centre (z south).
 * insideAt(x,z): true on the land side of the raw outline.
 */
export function createShoreShape({ edges, insideAt, tropical = true, ice = false, seed = 0, inland = () => 0 }) {
  function rawDistance(x, z) {
    let best = Infinity;
    for (const [ax, az, bx, bz] of edges) {
      const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
      const ex = x - ax - dx * t, ez = z - az - dz * t, d = ex * ex + ez * ez;
      if (d < best) best = d;
    }
    return Math.sqrt(best) * (insideAt(x, z) ? 1 : -1);
  }
  // A small islet carries the same belts of beach, dune and trees, drawn in to fit.
  let widest = 0; for (let i = 0; i < 700; i++) { const a = i * 2.399, r = Math.sqrt(i / 700) * 300; widest = Math.max(widest, rawDistance(Math.cos(a) * r, Math.sin(a) * r)); }
  const scale = Math.max(.26, Math.min(1, (widest + 13) / 105));
  /** Metres inland of the waterline; negative at sea. The waterline always lies seaward of the raw outline. */
  const inlandDistance = (x, z) => rawDistance(x, z) + 13 + 11 * (noise2(x / 41 + seed, z / 41) - .5) + 3 * (noise2(x / 9, z / 9 + seed) - .5);

  function seabed(s, x, z) {
    if (!tropical) return s * .075 + (s / 70) ** 2 * 1.5;
    const lip = 118 + 34 * (noise2(x / 90 + seed, z / 90) - .5);
    const lagoon = Math.min(s * .085, 2.1 + 1.1 * noise2(x / 34, z / 34 + seed));
    const head = 1.25 + .5 * noise2(x / 12, z / 12);
    const toReef = mix(lagoon, head, step(lip - 26, lip, s));
    return s < lip + 16 ? toReef : head + (s - lip - 16) * .24 + ((s - lip - 16) / 60) ** 2;
  }
  /** Ground height in metres above still water. */
  function heightFrom(d, x, z) {
    if (d < 0) return -Math.min(DEEP, seabed(-d, x, z));
    if (ice) return Math.min(d * .16, 2.2) + step(24, 90, d) * Math.max(0, inland(x, z) - 2) + .5 * noise2(x / 14, z / 14) * step(5, 20, d);
    const beach = 2.3 * (1 - Math.exp(-d / 19));
    d /= scale;
    const dune = step(20, 46, d) * (.35 + 1.5 * noise2(x / 23 + seed, z / 23)) * (1 - step(90, 170, d) * .6);
    const back = Math.max(0, inland(x, z)), rough = 1.6 * (noise2(x / 13, z / 13) - .5) + .5 * (noise2(x / 4, z / 4) - .5);
    const k = step(46, 165, d);
    return beach + dune + k * Math.max(0, back - beach - dune) + rough * step(60, 130, d);
  }
  return { scale, inlandDistance, seabed, heightFrom, height: (x, z) => heightFrom(inlandDistance(x, z), x, z), tropical, ice };
}

/** Coast edges near a point, and a quick inside test that only looks at edges crossing this latitude band. */
export function coastAround(land, lat, lng, radius, R) {
  const D = Math.PI / 180, kx = D * R * Math.cos(lat * D), ky = D * R, edges = [], crossing = [];
  const wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180;
  for (const p of land.near(lat, lng, radius * 1.6)) {
    const n = p.pts.length / 2, ring = [], own = p.shift && lng < 0 ? lng + 360 : lng; crossing.push(ring);
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const jx = p.pts[j * 2], ix = p.pts[i * 2], az = -(p.pts[j * 2 + 1] - lat) * ky, bz = -(p.pts[i * 2 + 1] - lat) * ky;
      if (Math.min(az, bz) < radius * 1.5 && Math.max(az, bz) > -radius * 1.5) {
        // Rings are planar, cut at the antimeridian, so the inside test must not wrap their edges.
        ring.push([(jx - own) * kx, az, (ix - own) * kx, bz]);
        const ax = wrap(jx - lng) * kx, bx = wrap(ix - lng) * kx;
        if (Math.abs(ix - jx) < 180 && Math.abs(bx - ax) < 180 * kx && Math.min(ax, bx) < radius * 1.5 && Math.max(ax, bx) > -radius * 1.5) edges.push([ax, az, bx, bz]);
      }
    }
  }
  const insideAt = (x, z) => { for (const ring of crossing) { let c = false; for (const [ax, az, bx, bz] of ring) if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; if (c) return true; } return false; };
  return { edges, insideAt };
}

/* ---------- Surf: one description for the shader and for the boat riding through it ---------- */
export const SURF_LENGTH = 27, SURF_SPEED = 2.7;
/** s: metres seaward of the waterline; depth in metres. Returns extra surface height. */
export function surfHeight(x, z, s, depth, t, strength) {
  if (s <= 0 || s > 190 || depth <= 0) return 0;
  const phase = (s + t * SURF_SPEED) / SURF_LENGTH, i = Math.floor(phase), p = phase - i;
  const along = .62 + .38 * Math.sin(x * .043 + z * .051 + i * 2.13);
  const zone = step(1.5, 9, s) * (1 - step(38, 74, s)) + (1 - step(1.4, 2.3, depth)) * step(70, 92, s) * .9;
  return strength * zone * along * Math.min(.62, depth * .42) * Math.exp(-((p - .5) ** 2) / .011);
}
export const SURF_GLSL = `
  uniform vec4 uShore; // patch centre x z, half width, on
  uniform sampler2D tShore; // depth, metres seaward of the waterline
  uniform float uSurf;
  vec2 shoreAt(vec2 p){
    if(uShore.w<.5)return vec2(${DEEP}.,1e4);
    vec2 uv=(p-uShore.xy)/(uShore.z*2.)+.5;
    if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return vec2(${DEEP}.,1e4);
    vec2 e=abs(uv-.5)*2.;float rim=smoothstep(.86,1.,max(e.x,e.y));
    vec2 v=texture2D(tShore,uv).rg;return vec2(v.x<0.?v.x:mix(v.x,${DEEP}.,rim),v.y);
  }
  // Open-ocean waves lose height over a shoaling bottom.
  float shoal(float depth){float k=clamp(depth/7.,0.,1.);return .035+.965*k*k*(3.-2.*k);}
  // height, foam, slope toward the open sea
  vec3 surfAt(vec2 p,vec2 sh,float t){
    float s=sh.y,depth=sh.x;if(s<=0.||s>190.||depth<=0.)return vec3(0.);
    float phase=(s+t*${SURF_SPEED})/${SURF_LENGTH}.,i=floor(phase),q=phase-i;
    float along=.62+.38*sin(p.x*.043+p.y*.051+i*2.13);
    float zone=smoothstep(1.5,9.,s)*(1.-smoothstep(38.,74.,s))+(1.-smoothstep(1.4,2.3,depth))*smoothstep(70.,92.,s)*.9;
    float a=uSurf*zone*along*min(.62,depth*.42),g=exp(-(q-.5)*(q-.5)/.011);
    float front=smoothstep(.455,.5,q)*exp(-max(q-.5,0.)*7.5);
    return vec3(a*g,front*zone*along*min(1.,.35+uSurf),a*g*(-2.*(q-.5)/.011)/${SURF_LENGTH}.);
  }`;
export const shoalFactor = (depth) => { const k = Math.max(0, Math.min(1, depth / 7)); return .035 + .965 * k * k * (3 - 2 * k); };
