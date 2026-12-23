// The dialog for carrying a voyage out of this browser and back in.
import { voyageCode, voyageFile, readBackup, describeVoyage } from './voyage-backup.js';
const JOURNAL = 'pacific-drift-fishing-v1', NOTED = 'pacific-drift-last-backup';

export function createBackupPanel({ shell, toast, getVoyage, onRestore, isTest = false }) {
  const $ = (id) => document.getElementById(id), box = $('backup'), status = (t) => { $('backupStatus').textContent = t; };
  let found = null;
  const mark = () => { try { localStorage.setItem(NOTED, String(Date.now())); } catch (e) { /* only a reminder */ } };
  function open() { const v = getVoyage(); if (!v) return; if (document.pointerLockElement) document.exitPointerLock(); $('backupNow').textContent = `This voyage: ${describeVoyage(v)}.`; status(''); found = null; $('backupFound').hidden = true; shell.close(); shell.openModal(box, { initialFocus: $('backupFile') }); }
  const close = () => shell.closeModal(box);
  $('openBackup').onclick = open; $('backupClose').onclick = close;
  box.addEventListener('keydown', (e) => { if (e.code === 'Escape') { e.stopPropagation(); close(); } });
  $('backupFile').onclick = () => {
    const v = getVoyage(), extras = {}; try { const j = localStorage.getItem(JOURNAL); if (j) extras.journal = j; } catch (e) { /* no journal */ }
    const a = document.createElement('a'), day = Math.floor((v.t - v.start) / 864e5) + 1; a.href = URL.createObjectURL(new Blob([voyageFile(v, extras)], { type: 'application/json' })); a.download = `pacific-drift-day-${day}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); mark(); status('Saved to your downloads.');
  };
  $('backupLink').onclick = async () => {
    if (typeof CompressionStream === 'undefined') { status('This browser cannot make a link. Save a file instead.'); return; }
    const link = `${location.origin}${location.pathname}#voyage=${await voyageCode(getVoyage())}`;
    try { await navigator.clipboard.writeText(link); mark(); status('Link copied. Open it on the other device to continue there.'); } catch (e) { $('backupText').value = link; $('backupText').select(); status('The link is selected in the box, ready to copy.'); }
  };
  async function read(text) { found = null; $('backupFound').hidden = true; try { found = await readBackup(text); $('backupFound').querySelector('p').textContent = `Found: ${describeVoyage(found.voyage)}.`; $('backupFound').hidden = false; status(''); } catch (e) { status(e.message); } }
  $('backupRead').onclick = () => read($('backupText').value);
  $('backupPick').onchange = async (e) => { const f = e.target.files[0]; if (f) await read(await f.text()); e.target.value = ''; };
  $('backupUse').onclick = () => { if (!found) return; if (typeof found.extras.journal === 'string') try { JSON.parse(found.extras.journal); localStorage.setItem(isTest ? JOURNAL + '-test' : JOURNAL, found.extras.journal); } catch (e) { /* voyage still restores */ } onRestore(found.voyage); };
  const menu = document.querySelector('.menu-links'); if (menu) { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Back up voyage'; b.onclick = open; menu.append(b); }
  return {
    open,
    /** After loading: take in a link that was opened, or mention a long voyage with no recent backup. */
    ready() {
      navigator.storage?.persist?.().catch(() => {});
      const linked = location.hash.match(/voyage=(PD1\.[\w-]+)/)?.[1];
      if (linked) { history.replaceState(null, '', location.pathname + location.search); open(); $('backupText').value = linked; read(linked); return; }
      const v = getVoyage(); let last = 0; try { last = Number(localStorage.getItem(NOTED)) || 0; } catch (e) { /* storage unavailable */ }
      if (v && v.t - v.start > 3 * 864e5 && Date.now() - last > 7 * 864e5) $('openBackup').textContent = `Back up this ${Math.floor((v.t - v.start) / 864e5) + 1}-day voyage`;
    }
  };
}
