// Input handling for keyboard and pointer with one-shot actions and persistent flight axes.

export const ACTION_CONFIRM = 1 << 0;
export const ACTION_PAUSE = 1 << 1;
export const ACTION_RESTART = 1 << 2;
export const ACTION_MISSION_1 = 1 << 3;
export const ACTION_MISSION_2 = 1 << 4;
export const ACTION_MISSION_3 = 1 << 5;

export function createInput(targetElement) {
  const keys = new Set();
  let queuedActions = 0;
  let mouseSteerX = 0;
  let mouseSteerY = 0;
  let isPointerDown = false;
  let lastClickPos = null;

  function onKeyDown(e) {
    keys.add(e.code);

    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (!e.repeat) queuedActions |= ACTION_PAUSE;
    } else if (e.code === 'Space' || e.code === 'Enter') {
      if (!e.repeat) queuedActions |= ACTION_CONFIRM;
    } else if (e.code === 'KeyR') {
      if (!e.repeat) queuedActions |= ACTION_RESTART;
    } else if (e.code === 'Digit1') {
      queuedActions |= ACTION_MISSION_1;
    } else if (e.code === 'Digit2') {
      queuedActions |= ACTION_MISSION_2;
    } else if (e.code === 'Digit3') {
      queuedActions |= ACTION_MISSION_3;
    }

    // Prevent scrolling with arrows/space
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  function onBlur() {
    keys.clear();
    mouseSteerX = 0;
    mouseSteerY = 0;
    isPointerDown = false;
  }

  function onPointerDown(e) {
    isPointerDown = true;
    queuedActions |= ACTION_CONFIRM;
    const rect = targetElement.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    mouseSteerX = Math.max(-1, Math.min(1, (e.clientX - rect.left - cx) / (cx * 0.8)));
    mouseSteerY = Math.max(-1, Math.min(1, (e.clientY - rect.top - cy) / (cy * 0.8)));
    lastClickPos = {
      x: ((e.clientX - rect.left) / rect.width) * 1280,
      y: ((e.clientY - rect.top) / rect.height) * 720,
    };
  }

  function onPointerMove(e) {
    if (!isPointerDown) return;
    const rect = targetElement.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    mouseSteerX = Math.max(-1, Math.min(1, (e.clientX - rect.left - cx) / (cx * 0.8)));
    mouseSteerY = Math.max(-1, Math.min(1, (e.clientY - rect.top - cy) / (cy * 0.8)));
  }

  function onPointerUp() {
    isPointerDown = false;
    mouseSteerX = 0;
    mouseSteerY = 0;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  if (targetElement) {
    targetElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
  }

  return {
    // Flight control readings: -1 to +1
    getTurn() {
      let turn = 0;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) turn -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) turn += 1;
      if (turn === 0 && isPointerDown) turn = mouseSteerX;
      return Math.max(-1, Math.min(1, turn));
    },

    getPitch() {
      let pitch = 0;
      // In flight controls: Up/W pushes nose down (dive), Down/S pulls nose up (climb)
      if (keys.has('ArrowDown') || keys.has('KeyS')) pitch += 1; // climb
      if (keys.has('ArrowUp') || keys.has('KeyW')) pitch -= 1; // dive
      if (pitch === 0 && isPointerDown) pitch = mouseSteerY;
      return Math.max(-1, Math.min(1, pitch));
    },

    getThrottleDelta() {
      let delta = 0;
      if (keys.has('ShiftLeft') || keys.has('KeyE') || keys.has('KeyI')) delta += 1;
      if (keys.has('ControlLeft') || keys.has('KeyQ') || keys.has('KeyK')) delta -= 1;
      if (keys.has('Space')) delta -= 2; // airbrake
      return delta;
    },

    isBraking() {
      return keys.has('Space');
    },

    takeActions() {
      const actions = queuedActions;
      queuedActions = 0;
      return actions;
    },

    takeLastClick() {
      const click = lastClickPos;
      lastClickPos = null;
      return click;
    },
  };
}
