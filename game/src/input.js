// Keyboard and mouse input. Keys are tracked by code, so WASD and the arrows both
// steer; the mouse steers too when its button is held. `pressed` is true for exactly
// one step after the key goes down, so menus can act on a single tap.

const KEYMAP = {
  KeyW: 'throttleUp',
  ArrowUp: 'throttleUp',
  KeyS: 'throttleDown',
  ArrowDown: 'throttleDown',
  KeyA: 'bankLeft',
  ArrowLeft: 'bankLeft',
  KeyD: 'bankRight',
  ArrowRight: 'bankRight',
  KeyG: 'gear',
  KeyP: 'pause',
  KeyM: 'mute',
  KeyR: 'restart',
  Enter: 'confirm',
  Digit1: 'mission1',
  Digit2: 'mission2',
  Digit3: 'mission3',
};

export class Input {
  constructor(canvas) {
    this.down = {};
    this.pressed = {};
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouseDown = false;
    this.mouseSeen = false;
    this.canvas = canvas;
    this.onKeyDown = (event) => {
      const action = KEYMAP[event.code];
      if (!action) return;
      if (!this.down[action]) this.pressed[action] = true;
      this.down[action] = true;
      if (action === 'throttleUp' || action === 'throttleDown' || action === 'bankLeft' || action === 'bankRight') {
        event.preventDefault();
      }
    };
    this.onKeyUp = (event) => {
      const action = KEYMAP[event.code];
      if (action) this.down[action] = false;
    };
    this.onMouseMove = (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouseX = ((event.clientX - rect.left) / rect.width) * 1280;
      this.mouseY = ((event.clientY - rect.top) / rect.height) * 720;
      this.mouseSeen = true;
    };
    this.onMouseDown = (event) => {
      this.mouseDown = true;
      this.onMouseMove(event);
    };
    this.onMouseUp = () => {
      this.mouseDown = false;
    };
    this.onBlur = () => {
      this.down = {};
      this.mouseDown = false;
    };
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    canvas.addEventListener('mousemove', this.onMouseMove);
    canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
  }

  /** True while the action is held. */
  held(action) {
    return !!this.down[action];
  }

  /** True for exactly one step after the action goes down. */
  tapped(action) {
    return !!this.pressed[action];
  }

  /** Clear the one-step taps; call once per simulation step. */
  endStep() {
    this.pressed = {};
  }
}
