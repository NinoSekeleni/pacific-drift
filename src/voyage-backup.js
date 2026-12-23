// Carrying a voyage between browsers. A save lives in one browser, and browsers clear storage, so
// a voyage can be written out two ways: a complete file, and a short code or link with a thinned
// track for moving to another device. Nothing is uploaded; both are made and read on the device.
import { readSave } from './voyage.js';

const MARK = 'PD1.';
const toCode = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const fromCode = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

const spread = (list, max) => list.length <= max ? list : Array.from({ length: max }, (_, i) => list[Math.round(i * (list.length - 1) / (max - 1))]);

/** The voyage with only what another device needs: true position, a thinner track, a shorter log. */
export function compactVoyage(voyage, { points = 160, entries = 40 } = {}) {
  const out = structuredClone(voyage);
  out.track = spread(out.track, points);
  if (out.est?.track) out.est.track = spread(out.est.track, voyage.nav ? points : 2);
  if (out.log) out.log = out.log.length <= entries ? out.log : [out.log[0], ...out.log.slice(1).filter((e) => e.kind === 'landfall'), ...out.log.slice(-entries).filter((e) => e.kind !== 'landfall')];
  return out;
}

export async function voyageCode(voyage) {
  const bytes = new TextEncoder().encode(JSON.stringify({ kind: 'pacific-drift-voyage', voyage: compactVoyage(voyage) }));
  return MARK + toCode(await pipe(bytes, new CompressionStream('gzip')));
}

/** A complete backup, including the catch journal when there is one. */
export function voyageFile(voyage, extras = {}) {
  return JSON.stringify({ kind: 'pacific-drift-voyage', saved: new Date().toISOString(), voyage, extras });
}

/** Read a code, a link that contains one, or the text of a backup file. Throws with a plain reason. */
export async function readBackup(input) {
  const text = String(input || '').trim();
  const at = text.indexOf(MARK);
  let data;
  try {
    if (at >= 0 && text[0] !== '{') {
      const code = text.slice(at + MARK.length).match(/^[\w-]+/)?.[0] || '';
      data = JSON.parse(new TextDecoder().decode(await pipe(fromCode(code), new DecompressionStream('gzip'))));
    } else data = JSON.parse(text);
  } catch (e) { throw Error('That is not a complete Pacific Drift backup. Check that all of it was copied.'); }
  const voyage = data?.kind === 'pacific-drift-voyage' ? readSave(data.voyage) : null;
  if (!voyage) throw Error('That file does not hold a Pacific Drift voyage.');
  return { voyage, extras: data.extras && typeof data.extras === 'object' ? data.extras : {} };
}

/** Text shown before anything is replaced. */
export function describeVoyage(v) {
  const days = Math.max(1, Math.floor((v.t - v.start) / 864e5) + 1);
  return `Day ${days}, ${Math.round(v.dist / 1000).toLocaleString('en')} km travelled, at ${Math.abs(v.lat).toFixed(1)}° ${v.lat < 0 ? 'S' : 'N'} ${Math.abs(v.lng).toFixed(1)}° ${v.lng < 0 ? 'W' : 'E'}`;
}
