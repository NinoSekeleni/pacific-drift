// Arriving somewhere. When the hull touches bottom the voyage pauses, not the game: the player can
// step over the side, walk the shore, light a fire, look at the chart, and put to sea again on the
// same voyage. This module holds that sequence and its small panel; main.js supplies the world.
import * as THREE from 'three';
import { bearing, R_EARTH } from './geo.js';
import { putToSea, recordLanding } from './voyage.js';
import { createShoreWalker } from './shore.js';

const DEG = Math.PI / 180, turn = (a, b) => ((((b - a) % 360) + 540) % 360) - 180;
const TROPIC_FINDS = ['a money cowrie', 'a tiger cowrie', 'a turban shell', 'a spider conch', 'a drift seed', 'a piece of sea glass', 'a sundial shell'];
const COOL_FINDS = ['a limpet', 'a dog whelk', 'a scallop shell', 'a piece of sea glass', 'a razor shell', 'a top shell', 'a cork float'];
export const DRAFT = { rowboat: .26, launch: .85 };
export const landName = (name) => !name || name === 'an unnamed shore' ? 'An unnamed shore' : name;

export function createAshore({ shore, modes, log, toast, hint, getVoyage, getOrigin, getBoat, save, now, duration, onChart, onAboard = () => {}, onAshore = () => {}, step = () => {}, compact = () => false }) {
  const isLaunch = () => getVoyage()?.boat === 'launch';
  // The hull is solid from the beach: a row of circles from stern to bow.
  const hull = () => { const b = getBoat(), h = getVoyage().heading * DEG, big = isLaunch(), L = big ? 3 : 1.75, r = big ? 1.65 : 1; return [-1, -.5, 0, .5, 1].map((k) => ({ x: b.x + Math.sin(h) * L * k, z: b.z - Math.cos(h) * L * k, r: r * (Math.abs(k) === 1 ? .7 : 1) })); };
  const walker = createShoreWalker(shore, { onStep: step, hull });
  let leaving = null, settledFor = null; const bowReach = () => isLaunch() ? 3.4 : 2.4;
  const card = document.createElement('section'); card.className = 'arrival-card'; card.setAttribute('role', 'status'); card.innerHTML = '<h2></h2><p></p>'; document.body.append(card);
  const panel = document.createElement('div'); panel.className = 'shore-panel'; panel.hidden = true; panel.setAttribute('role', 'group');
  panel.innerHTML = '<span class="shore-place"></span><button type="button" data-a="step">Step ashore <kbd>E</kbd></button><button type="button" data-a="chart">Voyage chart</button><button type="button" data-a="leave">Put to sea <kbd>B</kbd></button>';
  const button = (a) => panel.querySelector(`[data-a="${a}"]`);
  button('step').onclick = () => interact(true); button('chart').onclick = () => onChart(); button('leave').onclick = () => depart();
  let cardTimer = 0;
  function showCard(title, text) { card.querySelector('h2').textContent = title; card.querySelector('p').textContent = text; card.classList.add('show'); clearTimeout(cardTimer); cardTimer = setTimeout(() => card.classList.remove('show'), 9000); }

  const aground = () => !!getVoyage()?.landfall, onFoot = () => modes.mode === 'shore';
  function sync() {
    const v = getVoyage(); panel.hidden = !aground() || !!leaving; if (panel.hidden) return;
    panel.setAttribute('aria-label', 'Ashore'); panel.querySelector('.shore-place').textContent = landName(v.landfall.name);
    button('step').hidden = onFoot(); button('leave').hidden = onFoot();
  }
  /** Called when the keel touches, or a coast polygon is crossed before the detailed shore was ready. */
  function touchBottom(hit) {
    const v = getVoyage(); if (!v.landfall) v.landfall = { t: v.t, name: hit?.name || 'an unnamed shore', lat: v.lat, lng: v.lng, kind: hit?.kind };
    const first = recordLanding(v); v.speed = 0; v.sail = false; settledFor = null;
    const L = v.landfall, km = Math.round(v.dist / 1000).toLocaleString();
    if (first) { log.add(`Landfall. ${landName(L.name)}, after ${duration(L.t - v.start)} at sea.`, 'landfall', L.t); showCard(landName(L.name), `Land, after ${duration(L.t - v.start)} and ${km} km.`); }
    else log.add(`Back on the beach at ${landName(L.name)}.`, 'canoe');
    save(v); sync(); hint(compact() ? 'The keel is on the sand. Step ashore when you are ready.' : 'The keel is on the sand. E to step ashore · B to put to sea again.', 9000);
  }
  const boatPos = () => getBoat();
  function stepAshore() {
    if (!aground() || onFoot() || !shore.ready) { if (aground() && !shore.ready) toast('The shore is still coming into view.'); return; }
    const b = boatPos(), out = shore.outward(b.x, b.z); let x = b.x, z = b.z;
    // Over the bow, to the first ground shallow enough to stand on and clear of the hull
    const clear = isLaunch() ? 5.2 : 3.2;
    for (let d = clear; d < 30; d += .25) { x = b.x - out.x * d; z = b.z - out.z * d; if ( shore.groundAt(x, z) > -.55) break; }
    walker.place(x, z); modes.ashore(); onAshore(Math.atan2(-out.x, out.z)); sync();
    const v = getVoyage(); v.landfall.ashore ??= v.t; shore.hideFinds(v.landfall.finds || []); save(v);
  }
  function backAboard() { modes.aboard(); onAboard(); sync(); }
  function depart() {
    const v = getVoyage(); if (!aground() || leaving) return; if (onFoot()) backAboard();
    const b = boatPos(), out = shore.ready ? shore.outward(b.x, b.z) : null, land = v.landfall;
    const head = out ? (Math.atan2(out.x, -out.z) / DEG + 360) % 360 : (v.heading + 180) % 360;
    log.add(`Put to sea again from ${landName(land.name)}.`, 'canoe'); shore.light(false);
    putToSea(v, now()); leaving = { heading: head, t: 0, name: land.name }; save(v); sync(); toast('Pushed off. The same voyage carries on.', 4500);
  }
  function near() {
    const p = walker.position, b = boatPos(); if (Math.hypot(p.x - b.x, p.z - b.z) < (isLaunch() ? 6.8 : 4.4)) return { kind: 'boat', text: 'Get back in the boat' };
    const h = shore.hearth(); if (h && Math.hypot(p.x - h.x, p.z - h.z) < 2.6) return { kind: 'fire', text: shore.burning ? 'Put the fire out' : 'Light the fire' };
    const f = shore.nearestFind(p.x, p.z); if (f) return { kind: 'find', id: f.id, text: 'Pick it up' }; return null;
  }
  function interact(fromButton = false) {
    if (!aground()) return false; if (!onFoot()) { stepAshore(); return true; }
    const n = near(), v = getVoyage(); if (!n) { if (!fromButton) hint('Walk back beside the boat to get aboard.', 3000); return true; }
    if (n.kind === 'boat') backAboard();
    else if (n.kind === 'fire') { const on = !shore.burning; shore.light(on); if (on && !v.landfall.fire) { v.landfall.fire = v.t; log.add(`Lit a driftwood fire above the tide line on ${landName(v.landfall.name)}.`, 'note'); } }
    else { const names = shore.patch.tropical ? TROPIC_FINDS : COOL_FINDS, what = names[n.id % names.length]; (v.landfall.finds ??= []).push(n.id); shore.hideFinds([n.id]); (v.finds ??= []).push({ t: v.t, what, where: v.landfall.name }); log.add(`Found ${what} along the tide mark on ${landName(v.landfall.name)}.`, 'note'); toast(`${what[0].toUpperCase() + what.slice(1)}. Noted in the log.`, 3500); save(v); }
    return true;
  }
  /** Slide a beached boat along the sea bed until just the bow rests on it. */
  function settle() {
    const v = getVoyage(), L = v.landfall; if (!L || !shore.ready || settledFor === L) return; const o = getOrigin(), b = boatPos();
    if (shore.seawardAt(b.x, b.z) === Infinity) return; settledFor = L; const want = DRAFT[v.boat === 'launch' ? 'launch' : 'rowboat'] * .8;
    const out = shore.outward(b.x, b.z); let x = b.x, z = b.z;
    const bow = () => shore.depthAt(x - out.x * bowReach(), z - out.z * bowReach());
    for (let i = 0; i < 400 && bow() < want; i++) { x += out.x * .25; z += out.z * .25; } for (let i = 0; i < 400 && bow() > want + .06; i++) { x -= out.x * .25; z -= out.z * .25; }
    v.lat = o.lat - z / (DEG * R_EARTH); v.lng = o.lng + x / (DEG * R_EARTH * Math.cos(o.lat * DEG)); L.head = (Math.atan2(-out.x, out.z) / DEG + 360) % 360;
  }
  let promptText = '';
  return {
    panel, walker, get onFoot() { return onFoot(); }, get aground() { return aground(); }, get leaving() { return !!leaving; }, touchBottom, interact, depart, sync, showCard, near,
    /** While pushing off, the coast is let go of and the boat gathers way straight out. */
    ignoreLand: () => !!leaving,
    checkKeel() {
      const v = getVoyage(); if (!v || v.landfall || leaving || !shore.ready) return; const b = boatPos(), h = v.heading * DEG, r = v.boat === 'launch' ? 'launch' : 'rowboat', reach = bowReach();
      const d = Math.min(shore.depthAt(b.x + Math.sin(h) * reach, b.z - Math.cos(h) * reach), shore.depthAt(b.x, b.z)); if (d < DRAFT[r] && shore.seawardAt(b.x, b.z) < 60) touchBottom(shore.patch.poly);
    },
    update(dt, { yaw, input, brisk }) {
      const v = getVoyage(); if (!v) return; settle();
      if (aground() && v.landfall.head !== undefined && settledFor === v.landfall) v.heading = (v.heading + turn(v.heading, v.landfall.head) * Math.min(1, dt * .8) + 360) % 360;
      if (leaving) {
        leaving.t += dt; const off = turn(v.heading, leaving.heading); v.heading = (v.heading + Math.sign(off) * Math.min(Math.abs(off), dt * 34) + 360) % 360;
        // Backed off first, then away once she points to sea
        const seaward = Math.cos(off * DEG); v.speed += ((seaward > .2 ? 1.9 : seaward < -.2 ? -1.5 : 0) - v.speed) * Math.min(1, dt * 1.1);
        const b = boatPos(), s = shore.ready ? shore.seawardAt(b.x, b.z) : 99; if ((s > 46 && Math.abs(off) < 8) || leaving.t > 40) { leaving = null; hint(compact() ? 'Hold Row to pull away.' : 'W to row · E for the sail. The wind will set you back if you wait.', 7000); sync(); }
      }
      if (onFoot()) {
        if (!aground()) { modes.aboard(); return; }
        walker.update(dt, { forward: input.forward, right: input.right, yaw, brisk }); const n = near(), text = n ? `${compact() ? 'Use' : 'E'}  ${n.text}` : ''; if (text !== promptText) { promptText = text; hint(text, 0); }
      } else promptText = '';
    },
    camera(camera, yaw, pitch, euler) { walker.eye(camera.position); camera.quaternion.setFromEuler(euler.set(pitch, -yaw, 0, 'YXZ')); }
  };
}
