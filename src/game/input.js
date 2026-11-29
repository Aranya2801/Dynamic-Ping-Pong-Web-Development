import { COURT } from '../core/config.js';

// Keyboard gives a digital -1/0/1. Touch/mouse gives a target y and we turn
// that into an intent each frame, same as the bots do.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pointers = new Map(); // pointerId -> { side, y }
    this.canvas = canvas;
    this.handlers = {};
    this.mouseY = null;
    this.mouseFollow = false;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', ' '].includes(e.key)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.key.toLowerCase());
      if (['w', 's', 'arrowup', 'arrowdown'].includes(e.key.toLowerCase())) this.mouseFollow = false;
      this.handlers.key && this.handlers.key(e.key.toLowerCase());
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());

    const toCourt = (e) => {
      const r = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - r.left) / r.width) * COURT.w,
        y: ((e.clientY - r.top) / r.height) * COURT.h,
      };
    };
    canvas.addEventListener('pointerdown', (e) => {
      const p = toCourt(e);
      this.pointers.set(e.pointerId, { side: p.x < COURT.w / 2 ? 0 : 1, y: p.y });
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      const ptr = this.pointers.get(e.pointerId);
      if (ptr) ptr.y = toCourt(e).y;
      else if (e.pointerType === 'mouse') {
        this.mouseY = toCourt(e).y;
        this.mouseFollow = true; // moving the mouse takes over until a key is pressed
      }
    });
    const end = (e) => this.pointers.delete(e.pointerId);
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('pointerleave', () => (this.mouseY = null));
  }

  on(name, fn) {
    this.handlers[name] = fn;
  }

  intent(side, paddle, twoPlayer) {
    let k = 0;
    if (side === 0) {
      if (this.keys.has('w')) k -= 1;
      if (this.keys.has('s')) k += 1;
      // in single player the arrows also move the left paddle
      if (!twoPlayer) {
        if (this.keys.has('arrowup')) k -= 1;
        if (this.keys.has('arrowdown')) k += 1;
      }
    } else {
      if (this.keys.has('arrowup')) k -= 1;
      if (this.keys.has('arrowdown')) k += 1;
    }
    if (k !== 0) return Math.max(-1, Math.min(1, k));

    for (const ptr of this.pointers.values()) {
      if (ptr.side === side || !twoPlayer) return this.follow(ptr.y, paddle);
    }
    if (side === 0 && !twoPlayer && this.mouseY != null && this.mouseFollow) {
      return this.follow(this.mouseY, paddle);
    }
    return 0;
  }

  follow(y, paddle) {
    const d = y - paddle.y;
    if (Math.abs(d) < 4) return 0;
    return Math.max(-1, Math.min(1, d / 30));
  }
}
