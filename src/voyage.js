// The canoe's voyage: state, physics, offline catch-up and saving.
import { weatherAt, currentAt, lowsAt } from './weather.js';
import { distance, R_EARTH } from './geo.js';

const DEG = Math.PI / 180;
let KEY = 'pacific-drift-voyage-v1';
export function useStorageKey(k) { KEY = k; }
export const POINT_NEMO = { lat: -48.8767, lng: -123.3933 };
export const DEFAULT_PLAYLIST = 'spotify:playlist:5n2ooBPVSatZeogCIYbMmh';

export function newVoyage(now = Date.now()) {
  return {
    v: 1,
    lat: POINT_NEMO.lat,
    lng: POINT_NEMO.lng,
    heading: 0,
    sail: false,
    speed: 0,
    t: now,
    start: now,
    weatherClimateLat: POINT_NEMO.lat,
    dist: 0,
    track: [[now, POINT_NEMO.lat, POINT_NEMO.lng]],
    playlist: '',
    nav: false,
    landfall: null
  };
}

export function readSave(raw) {
  try {
    const s = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (s && s.v === 1 && Number.isFinite(s.lat) && Number.isFinite(s.lng) && Math.abs(s.lat) <= 90 && Number.isFinite(s.t) && Number.isFinite(s.start) && Array.isArray(s.track)) return s;
  } catch (e) { /* not a voyage */ }
  return null;
}

export function loadVoyage() {
  try {
    const main = readSave(localStorage.getItem(KEY));
    if (main) return main;
  } catch (e) { /* storage unavailable */ }
  // A save cut short by a crash or a full disk falls back to the last daily copy.
  try { return readSave(localStorage.getItem(KEY + '-copy')); } catch (e) { return null; }
}

let copied = 0;
export function saveVoyage(s) {
  let text;
  try { text = JSON.stringify(s); localStorage.setItem(KEY, text); } catch (e) { return false; }
  if (Math.abs(s.t - copied) > 6 * 3600e3) { copied = s.t; try { localStorage.setItem(KEY + '-copy', text); } catch (e) { /* the main save is what matters */ } }
  return true;
}

export function clearVoyage() {
  try { localStorage.removeItem(KEY); localStorage.removeItem(KEY + '-copy'); } catch (e) { /* storage unavailable */ }
}

const angleDiff = (a, b) => ((((a - b) % 360) + 540) % 360) - 180;

/** Sailing speed factor of a small canoe sail by true-wind angle (0 = head to wind). */
function polar(twa) {
  const a = Math.abs(twa);
  if (a < 52) return 0;
  if (a < 75) return 0.42 * ((a - 52) / 23);
  if (a < 100) return 0.42 + 0.1 * ((a - 75) / 25);
  if (a < 140) return 0.52 - 0.02 * ((a - 100) / 40);
  return 0.5 - 0.1 * ((a - 140) / 40);
}

export const PADDLE_SPEED = 1.45; // m/s, a steady single paddler in a Canadian canoe
const MAX_SAIL = 2.7;             // m/s, about 5 knots
export const LAUNCH_SPEED = 4.5;  // m/s at full ahead

/**
 * Advance the voyage by dt seconds.
 * input: { paddle: 0..1, steer: -1..1 }; optional paddleForce supplies
 * the actual immersed stroke instead of the legacy steady speed request.
 * Returns the conditions used, for rendering and audio.
 */
export function step(s, dt, input, land, cache = {}) {
  const t = s.t + dt * 1000;
  if (!cache.lows || Math.abs(cache.lowsT - t) > 30 * 60e3) { cache.lows = lowsAt(t); cache.lowsT = t; }
  const simulated = weatherAt(s.lat, s.lng, t, cache.lows);
  const w = cache.resolveWeather?.(simulated,s.lat,s.lng,t) || simulated;
  const c = currentAt(s.lat, s.lng, t);

  // Steering
  const motor=s.boat==='launch';
  const steerRate = (motor?5:9) * (0.35 + 0.65 * Math.min(1, Math.abs(s.speed) / 1.4)); // degrees per second
  // Going astern, the launch's rudder turns the stern rather than the bow.
  s.heading = (s.heading + input.steer * steerRate * dt * (motor && s.speed < -0.05 ? -1 : 1) + 360) % 360;

  // Speed through the water
  let sailSpeed = 0;
  let twa = angleDiff(w.from, s.heading);
  if (s.sail&&!motor) {
    const eff = w.speed > 13 ? 13 + (w.speed - 13) * 0.3 : w.speed; // reefed in strong wind
    sailSpeed = Math.min(MAX_SAIL, polar(twa) * eff);
  }
  const physicalStroke=Number.isFinite(input.paddleForce);
  const paddleSpeed = physicalStroke ? 0 : input.paddle * PADDLE_SPEED;
  // Launch: throttle -0.5 (astern) .. 1 (ahead). 4.5 m/s is about 8.7 knots at full ahead.
  const throttle = Number.isFinite(input.throttle) ? Math.max(-0.5, Math.min(1, input.throttle)) : (input.paddleRequested ? 1 : 0);
  const target = motor?(throttle >= 0 ? throttle * LAUNCH_SPEED : throttle * 2.4):Math.max(sailSpeed, paddleSpeed) + 0.25 * Math.min(sailSpeed, paddleSpeed);
  const k = 1 - Math.exp(-dt / (Math.abs(target) > Math.abs(s.speed) ? (motor ? 5 : 7) : (motor ? 9 : 12)));
  s.speed += (target - s.speed) * k;
  // A blade supplies a short impulse, followed by the existing hull coasting.
  // Fade its contribution near a brisk paddling speed; sailing remains free
  // to exceed that speed. Slow-motion contact already scales its force.
  if(physicalStroke&&!motor)s.speed+=Math.max(0,Math.min(1,input.paddleForce))*.72*dt*Math.max(0,1-(s.speed/2.6)**2);

  const hx = Math.sin(s.heading * DEG), hy = Math.cos(s.heading * DEG);
  // Leeway: windage pushes the canoe downwind, more when sailing across the wind
  const windage = 0.022 + (s.sail ? 0.012 * Math.abs(Math.sin(twa * DEG)) : 0);
  const ve = hx * s.speed + c.u + w.u * windage;
  const vn = hy * s.speed + c.v + w.v * windage;

  const prevLat = s.lat, prevLng = s.lng;
  s.lat += (vn * dt) / (R_EARTH * DEG);
  s.lng += (ve * dt) / (R_EARTH * DEG * Math.max(0.05, Math.cos(s.lat * DEG)));
  if (s.lng > 180) s.lng -= 360;
  if (s.lng < -180) s.lng += 360;
  s.lat = Math.max(-85, Math.min(85, s.lat));
  s.dist += distance(prevLat, prevLng, s.lat, s.lng);
  s.t = t;

  // Dead reckoning: what a navigator would plot from compass heading and speed through the water.
  // Currents and leeway are invisible to it, so the estimate slowly parts from the truth.
  s.estDist = (s.estDist || 0) + s.speed * dt;
  if (!s.est) s.est = { lat: s.lat, lng: s.lng, track: [[t, +s.lat.toFixed(4), +s.lng.toFixed(4)]] };
  s.est.lat += (hy * s.speed * dt) / (R_EARTH * DEG);
  s.est.lng += (hx * s.speed * dt) / (R_EARTH * DEG * Math.max(0.05, Math.cos(s.est.lat * DEG)));
  if (s.est.lng > 180) s.est.lng -= 360;
  if (s.est.lng < -180) s.est.lng += 360;

  if (!s.track.length || t - s.track[s.track.length - 1][0] > 600e3) {
    s.track.push([t, +s.lat.toFixed(4), +s.lng.toFixed(4)]);
    s.est.track.push([t, +s.est.lat.toFixed(4), +s.est.lng.toFixed(4)]);
  }

  if (land) {
    const hit = land.landAt(s.lat, s.lng);
    if (hit) {
      s.lat = prevLat;
      s.lng = prevLng;
      s.speed = 0;
      s.landfall = { t, name: hit.name || 'an unnamed shore', lat: s.lat, lng: s.lng, kind: hit.kind };
      s.track.push([t, +s.lat.toFixed(4), +s.lng.toFixed(4)]);
    }
  }
  return { w, c, sog: Math.hypot(ve, vn), ve, vn, twa };
}

/** How far off an unattended boat waits when it comes in toward a coast. */
export const HOLD_OFF = 1800;
const SEARCH = 300e3;     // how far out a coast is looked for
const TOP_SPEED = 9;      // m/s, faster than any hull, sail and current together

/**
 * Replay the time nobody was aboard, a minute at a time, yielding now and then so a caller can
 * keep the page alive. The lashed steering oar holds the heading.
 *
 * Coastlines are only consulted when the boat could have reached one: the distance to the nearest
 * shore says how long the sea must stay open, which is what makes weeks at sea quick to replay.
 * With providers.holdOffshore the boat heaves to HOLD_OFF metres out instead of coming ashore
 * alone, so the landing always belongs to the player.
 */
export function* replay(s, now, land, onStep, providers = {}) {
  const from = s.t, fromDist = s.dist, cache = { ...providers }, STEP = 60;
  const hold = !!providers.holdOffshore && !!land?.coastDistance;
  let clearUntil = -Infinity, peak = 0, n = 0, arrived = false;
  while (!s.landfall && !s.holding && now - s.t > 0) {
    const dt = Math.min(STEP, (now - s.t) / 1000);
    let near = land;
    if (land?.coastDistance) {
      if (s.t >= clearUntil) {
        const next = land.coastDistance(s.lat, s.lng, SEARCH), d = Math.min(next.d, SEARCH);
        // Only an approach is held. A boat leaving a coast may slip back a little while it gathers way.
        if (hold && next.d < HOLD_OFF && peak > 0 && next.d < Math.max(peak - 150, 500)) {
          s.holding = { t: s.t, name: next.poly?.name || 'an unnamed shore', d: Math.round(next.d), lat: next.lat, lng: next.lng };
          s.speed = 0; s.sail = false; arrived = true;
          break;
        }
        peak = next.d < HOLD_OFF * 2 ? Math.max(peak, next.d) : HOLD_OFF * 2;
        clearUntil = s.t + Math.max(0, d - HOLD_OFF) / TOP_SPEED * 1000;
      }
      if (s.t < clearUntil) near = null;
    }
    const conditions = step(s, dt, { paddle: 0, steer: 0 }, near, cache);
    onStep?.(conditions);
    if (++n % 240 === 0) yield { done: (s.t - from) / Math.max(1, now - from), steps: n };
    if (n > 800000) break;
  }
  if (s.holding || s.landfall) s.t = Math.max(s.t, now);
  thinTracks(s);
  return { away: now - from, distance: s.dist - fromDist, landed: !!s.landfall, held: arrived };
}

export function catchUp(s, now, land, onStep, providers = {}) {
  const run = replay(s, now, land, onStep, providers);
  for (;;) { const r = run.next(); if (r.done) return r.value; }
}

/** The same replay in short slices, so the page can draw the track while it is worked out. */
export async function catchUpGently(s, now, land, onStep, providers = {}, { onProgress = null, slice = 12 } = {}) {
  const run = replay(s, now, land, onStep, providers);
  let began = performance.now();
  for (;;) {
    const r = run.next();
    if (r.done) return r.value;
    if (performance.now() - began > slice) {
      onProgress?.(r.value.done, s);
      await new Promise((resolve) => setTimeout(resolve, 0));
      began = performance.now();
    }
  }
}

/** Keep long voyages light: the recent track stays at ten-minute detail, older track is thinned. */
export function thinTracks(s, max = 2400) {
  const thin = (track) => {
    while (track.length > max) {
      const keep = Math.floor(track.length / 2);
      const old = track.slice(0, keep).filter((_, i) => i % 2 === 0);
      track.splice(0, keep, ...old);
    }
  };
  if (s.track) thin(s.track);
  if (s.est?.track) thin(s.est.track);
}

/** Leave the beach: the voyage goes on from here, and the landing stays in its record. */
export function putToSea(s, now, headingDeg) {
  s.landfall = null; s.holding = null; s.sail = false;
  s.t = now; s.speed = 0;
  if (Number.isFinite(headingDeg)) s.heading = (headingDeg + 360) % 360;
}

/** Remember a landing. Returns true the first time this shore is reached on this voyage. */
export function recordLanding(s) {
  const L = s.landfall; if (!L) return false;
  s.landings ??= [];
  const known = s.landings.some((p) => p.name === L.name && distance(p.lat, p.lng, L.lat, L.lng) < 60e3);
  if (!known) s.landings.push({ t: L.t, name: L.name, lat: +L.lat.toFixed(4), lng: +L.lng.toFixed(4), dist: Math.round(s.dist) });
  return !known;
}
