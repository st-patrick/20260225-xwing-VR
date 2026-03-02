const keys = {};
const prevKeys = {};

// Keys we care about — only preventDefault on these to avoid breaking browser shortcuts
const GAME_KEYS = new Set([
  'KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE',
  'KeyC','KeyR','KeyX','Space',
  'ShiftLeft','ShiftRight','ControlLeft','ControlRight',
]);

export function initInput() {
  window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (GAME_KEYS.has(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', e => {
    keys[e.code] = false;
    if (GAME_KEYS.has(e.code)) e.preventDefault();
  });
  // Prevent keys sticking when window loses focus
  window.addEventListener('blur', () => {
    for (const k in keys) keys[k] = false;
  });
}

export function isDown(code) {
  return !!keys[code];
}

export function justPressed(code) {
  return !!keys[code] && !prevKeys[code];
}

export function endFrame() {
  for (const k in keys) prevKeys[k] = keys[k];
}
