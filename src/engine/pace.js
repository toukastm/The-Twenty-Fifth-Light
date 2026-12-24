/* Decides, about once a second, whether the picture should become cheaper or may become finer again.

   Two things make a game feel rough: missing the screen's rhythm, and a quality that keeps changing its mind. So the
   judge remembers. A step up that had to be taken back is not tried again until much later, each time later than before.
   And when cheaper pictures did not make frames any shorter, the picture was not the problem (a screen that runs at 30 Hz
   to save its battery, a busy processor): the fine one comes back and the slower rhythm is accepted. */
const WINDOW = 0.95; // seconds of play per verdict
const LONG = 1.55; // a frame this many times the rhythm was visibly late

export class Pace {
  /* levels: 0 is the finest, `lowest` the cheapest that may be chosen */
  constructor(lowest = 4) {
    this.lowest = lowest;
    this.restart(0);
  }
  restart(level, lowest = this.lowest) {
    this.lowest = lowest;
    this.level = level;
    this.rhythm = 1 / 60;
    this.warm = 6; // the first verdicts act at once and in bigger steps: a slow machine should not suffer for long
    this.bad = this.good = this.rest = 0;
    this.patience = 8; // good verdicts in a row before a finer picture is tried
    this.trial = 0; // verdicts since the last step up
    this.before = null; // where the last descent began: { level, mean }
    this.clear();
  }
  clear() {
    this.time = this.frames = this.late = this.skip = 0;
  }
  get fps() {
    return this.shown || 0;
  }
  /* one frame of `t` seconds; returns true when `level` has changed */
  frame(t) {
    // the page was away, something loaded, or the buffers were just rebuilt: not a verdict on the picture
    if (t > 0.5 || this.skip-- > 0) return false;
    this.time += t;
    this.frames++;
    if (t > this.rhythm * LONG) this.late++;
    return this.time >= WINDOW && this.judge();
  }
  judge() {
    const mean = this.time / this.frames,
      late = this.late / this.frames;
    this.shown = Math.round(1 / mean);
    this.clear();
    if (this.trial > 0) this.trial++;
    if (this.rest > 0) {
      this.rest--;
      return false;
    }
    const slow = mean > this.rhythm * 1.24 || late > 0.16,
      smooth = mean < this.rhythm * 1.07 && late < 0.04,
      warm = this.warm > 0;
    if (warm) this.warm--;
    this.bad = slow ? this.bad + 1 : 0;
    this.good = smooth ? this.good + 1 : 0;
    if (this.bad >= (warm ? 1 : 2) && this.level < this.lowest) {
      // the finer picture was too much: wait longer before asking again
      if (this.trial > 0 && this.trial < 30) this.patience = Math.min(900, this.patience * 4);
      this.trial = 0;
      this.before ||= { level: this.level, mean };
      return this.change(Math.min(this.lowest, this.level + (warm && mean > this.rhythm * 2.4 ? 2 : 1)), warm ? 0 : 1);
    }
    if (this.bad >= 2 && this.level === this.lowest && this.before && mean > this.before.mean * 0.93) {
      this.rhythm = mean;
      this.patience = 900;
      return this.change(this.before.level, 1);
    }
    if (!slow) this.before = null;
    if (this.good >= this.patience && this.level > 0) {
      this.trial = 1;
      return this.change(this.level - 1, 1);
    }
    return false;
  }
  change(level, rest) {
    this.level = level;
    this.rest = rest;
    this.skip = 2;
    this.bad = this.good = 0;
    return true;
  }
}
