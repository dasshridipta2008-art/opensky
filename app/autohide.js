// Keeps the bar out of the way. When nothing is happening it slides up and
// leaves only a thin line at the top edge. It comes back when the pointer rests
// on that edge, when the shortcut is pressed, or while Opensky is listening or
// working, and tucks away again a couple of seconds after that is over.
const edge = 10; // How far down from the top of the screen counts as the edge.
const reach = 60; // How far to the side of the bar the edge still counts.
const dwell = 250; // The pointer has to rest there, so a pass-by does nothing.
const stay = 2000; // How long the bar lingers once it has no reason to stay.

class AutoHide {
  constructor({
    win,
    screen,
    enabled,
    busy,
    send,
    now = Date.now,
    every = 80,
  }) {
    Object.assign(this, { win, screen, enabled, busy, send, now, every });
    this.tucked = false;
    this.until = 0;
    this.edgeSince = null;
  }
  start() {
    this.until = this.now() + stay;
    this.timer = setInterval(() => this.tick(), this.every);
    this.timer.unref?.();
  }
  stop() {
    clearInterval(this.timer);
    this.timer = null;
  }
  // Show the bar now, and keep it for at least this long.
  reveal(ms = stay) {
    this.until = Math.max(this.until, this.now() + ms);
    this.edgeSince = null;
    if (this.tucked) this.set(false);
  }
  set(tucked) {
    if (this.win.isDestroyed() || this.tucked === tucked) return;
    this.tucked = tucked;
    // A tucked bar has nothing to click, so the page under it stays usable.
    this.win.setIgnoreMouseEvents(tucked);
    this.send(tucked);
  }
  tick() {
    const { win } = this;
    if (win.isDestroyed()) return this.stop();
    const t = this.now();
    if (!this.enabled() || !win.isVisible()) {
      // Whatever shows the bar next should find it in view.
      this.until = Math.max(this.until, t + stay);
      this.edgeSince = null;
      return this.set(false);
    }
    const at = this.screen.getCursorScreenPoint();
    const box = win.getBounds();
    const { bounds: area } = this.screen.getDisplayMatching(box);
    const level = at.y >= area.y && at.y <= area.y + edge;
    const along = at.x >= box.x - reach && at.x < box.x + box.width + reach;
    if (this.tucked) {
      this.edgeSince = level && along ? (this.edgeSince ?? t) : null;
      const resting = this.edgeSince !== null && t - this.edgeSince >= dwell;
      if (resting || this.busy()) this.reveal();
      return;
    }
    const over =
      at.x >= box.x - 6 &&
      at.x < box.x + box.width + 6 &&
      at.y >= area.y &&
      at.y < box.y + box.height + 6;
    if (over || win.isFocused() || this.busy())
      this.until = Math.max(this.until, t + stay);
    else if (t >= this.until) this.set(true);
  }
}
module.exports = { AutoHide, edge, reach, dwell, stay };
