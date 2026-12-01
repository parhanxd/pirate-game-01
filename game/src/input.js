// Keyboard and mouse input: the helm (A/D or arrows), the sails (W/S), cannon
// fire (Space or click), port trade (E), pause (P) and mute (M). The mouse aim
// point decides which broadside the cannons fire from.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_FIRE = 4;
export const ACTION_TRADE = 8;
export const ACTION_MUTE = 16;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let mouseX = 0;
  let mouseY = 0;
  let mouseDown = false;

  function keyDown(event) {
    const key = event.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(key);
    if (key === ' ' || key === 'enter') actions |= ACTION_CONFIRM;
    if (key === 'p' || key === 'escape') actions |= ACTION_PAUSE;
    if (key === 'f') actions |= ACTION_FIRE;
    if (key === 'e') actions |= ACTION_TRADE;
    if (key === 'm') actions |= ACTION_MUTE;
  }
  function keyUp(event) { keys.delete(event.key.toLowerCase()); }
  function mouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouseX = (event.clientX - rect.left) * (canvas.width / rect.width);
    mouseY = (event.clientY - rect.top) * (canvas.height / rect.height);
  }
  function mouseDownHandler(event) {
    mouseMove(event);
    mouseDown = true;
    actions |= ACTION_FIRE;
  }
  function mouseUpHandler() { mouseDown = false; }
  function blur() { keys.clear(); mouseDown = false; }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  window.addEventListener('blur', blur);
  canvas.addEventListener('mousemove', mouseMove);
  canvas.addEventListener('mousedown', mouseDownHandler);
  window.addEventListener('mouseup', mouseUpHandler);

  return {
    /** -1 port, 0 straight, +1 starboard. */
    helm() {
      const left = keys.has('a') || keys.has('arrowleft');
      const right = keys.has('d') || keys.has('arrowright');
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    /** -1 lower sail, 0 hold, +1 raise sail. */
    sail() {
      const up = keys.has('w') || keys.has('arrowup');
      const down = keys.has('s') || keys.has('arrowdown');
      return (up ? 1 : 0) - (down ? 1 : 0);
    },
    firing() { return keys.has(' ') || mouseDown; },
    mouse() { return { x: mouseX, y: mouseY }; },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
