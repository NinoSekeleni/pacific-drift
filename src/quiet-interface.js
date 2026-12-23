// Leave the sky alone. The utility bar fades once the player settles into rowing or looking, and
// comes straight back when they reach for it: a pointer near the top, a tap, a panel key or Tab.
export function createQuietInterface({ active, after = 7000, root = document.body } = {}) {
  let last = performance.now(), quiet = false;
  const set = (v) => { if (v === quiet) return; quiet = v; root.classList.toggle('quiet', v); };
  const wake = () => { last = performance.now(); set(false); };
  addEventListener('pointermove', (e) => { if (document.pointerLockElement || e.pointerType === 'touch') return; if (e.clientY < 130 || !e.buttons && Math.hypot(e.movementX, e.movementY) > 26) wake(); }, { passive: true });
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' || e.clientY < 130) wake(); }, { passive: true });
  addEventListener('keydown', (e) => { if (['Tab', 'Escape', 'KeyH', 'KeyN', 'KeyV', 'KeyI', 'KeyJ', 'KeyR', 'KeyK', 'KeyP', 'KeyG'].includes(e.code)) wake(); });
  addEventListener('focusin', (e) => { if (e.target.closest?.('.utility-bar')) wake(); });
  setInterval(() => { if (!active() || document.querySelector('.utility-bar:focus-within, .utility-bar:hover')) { wake(); return; } if (performance.now() - last > after) set(true); }, 400);
  return { wake, get quiet() { return quiet; } };
}
