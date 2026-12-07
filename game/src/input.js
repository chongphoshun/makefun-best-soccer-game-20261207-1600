// Keyboard and mouse, read fresh every frame. Movement is WASD or arrows; a
// mouse click passes toward the click (or aims a penalty); Space shoots (hold
// to charge, release to strike); Shift sprints; X tackles; P pauses; Enter
// starts or restarts; M mutes. Nothing here knows about the world — it only
// reports what the player's hands did.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let click = null; // {x, y, button} in canvas pixels, consumed by the loop
  let shootHeld = false;
  let shootTime = 0;

  function code(e) {
    return e.code;
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(code(e));
    if (e.code === 'Enter' || e.code === 'Space') actions |= ACTION_CONFIRM;
    if (e.code === 'KeyP' || e.code === 'Escape') actions |= ACTION_PAUSE;
    if (e.code === 'Space') { shootHeld = true; shootTime = 0; }
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(code(e));
    if (e.code === 'Space') shootHeld = false;
  });
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    click = { x, y, button: e.button };
    if (e.button === 0) actions |= ACTION_CONFIRM;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  function direction() {
    let mx = 0;
    let my = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
    return { mx, my };
  }

  return {
    direction,
    sprint() {
      return keys.has('ShiftLeft') || keys.has('ShiftRight');
    },
    tackle() {
      return keys.has('KeyX');
    },
    muted() {
      return keys.has('KeyM');
    },
    shootHeld() {
      return shootHeld;
    },
    chargeShoot(dt) {
      if (shootHeld) shootTime += dt;
      return shootTime;
    },
    releaseShoot() {
      // Space released: the charge becomes a shot, 0 when never held.
      const power = shootHeld ? 0 : Math.min(1, shootTime / 0.7);
      const fired = !shootHeld && shootTime > 0.05;
      shootTime = 0;
      return fired ? Math.max(0.3, power) : 0;
    },
    takeClick() {
      const c = click;
      click = null;
      return c;
    },
    takeActions() {
      const a = actions;
      actions = 0;
      return a;
    },
  };
}
