/**
 * Type that stretches. Archivo is a variable font with a width axis, from
 * 62% (condensed) to 125% (extra wide).
 *
 * - ElasticLine: every letter gets its own width, so the letters near the
 *   pointer swell and the rest squeeze up. The line always fills its box.
 * - fitLine: one width for the whole line, for text that changes (the
 *   calculator total, the business name in the contact preview).
 */
export const MIN = 62;
export const MAX = 125;
const MID = 100;

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export class ElasticLine {
  private widths: { min: number; mid: number; max: number }[] = [];
  private centres: number[] = [];
  private box = 0;
  private last: number[] = [];

  constructor(
    readonly el: HTMLElement,
    readonly letters: HTMLElement[],
  ) {
    this.measure();
  }

  /** Letter sizes at three widths. Call again after a resize. */
  measure() {
    const at = (w: number) => {
      for (const l of this.letters) l.style.fontStretch = `${w}%`;
      return this.letters.map((l) => l.getBoundingClientRect().width);
    };
    const max = at(MAX);
    const min = at(MIN);
    const mid = at(MID);
    this.widths = min.map((m, i) => ({ min: m, mid: mid[i], max: max[i] }));
    // Space between words isn't part of any letter: leave room for it.
    const from = this.letters[0].getBoundingClientRect().left;
    const to = this.letters[this.letters.length - 1].getBoundingClientRect().right;
    const gaps = Math.max(0, to - from - mid.reduce((a, b) => a + b, 0));
    this.box = this.el.clientWidth - gaps;
    this.last = [];
    this.draw(null, 0);
  }

  private advance(i: number, w: number) {
    const s = this.widths[i];
    return w < MID
      ? s.min + ((s.mid - s.min) * (w - MIN)) / (MID - MIN)
      : s.mid + ((s.max - s.mid) * (w - MID)) / (MAX - MID);
  }

  /**
   * @param at    where the swell is, 0 to 1 across the line (null = none)
   * @param amp   how strong it is, 0 to 1
   * @param open  0 = fully condensed, 1 = fills the line (for the entrance)
   */
  draw(at: number | null, amp: number, open = 1) {
    const n = this.letters.length;
    // Use last frame's letter positions; on the first frame, spread them evenly.
    const centres = this.centres.length === n ? this.centres : this.letters.map((_, i) => (i + 0.5) / n);
    const swell = centres.map((c) => (at === null ? 0 : amp * 58 * Math.exp(-(((c - at) / 0.13) ** 2))));

    // Find the base width that makes the whole line exactly as wide as its box.
    let lo = MIN - 60;
    let hi = MAX;
    const total = (base: number) => {
      let sum = 0;
      for (let i = 0; i < n; i++) sum += this.advance(i, clamp(base + swell[i], MIN, MAX));
      return sum;
    };
    for (let k = 0; k < 14; k++) {
      const mid = (lo + hi) / 2;
      if (total(mid) > this.box) hi = mid;
      else lo = mid;
    }

    let x = 0;
    const next: number[] = [];
    for (let i = 0; i < n; i++) {
      const full = clamp(lo + swell[i], MIN, MAX);
      const w = Math.round((MIN + (full - MIN) * open) * 10) / 10;
      const a = this.advance(i, w);
      next.push((x + a / 2) / this.box);
      x += a;
      if (this.last[i] !== w) {
        this.letters[i].style.fontStretch = `${w}%`;
        this.last[i] = w;
      }
    }
    this.centres = next;
  }
}

/** Picks a size and width so one line of text fills `box` pixels (never taller than maxSize). */
export function fitLine(el: HTMLElement, box: number, maxSize: number) {
  const width = (stretch: number) => {
    el.style.fontStretch = `${stretch}%`;
    return el.getBoundingClientRect().width;
  };
  el.style.fontSize = '100px';
  const size = Math.min(maxSize, (box / Math.max(width(MID), 1)) * 100);
  el.style.fontSize = `${size}px`;
  // Tight letter-spacing pulls the measured edge inside the last letter: allow for it.
  box -= size * 0.09;
  const min = width(MIN);
  const max = width(MAX);
  const stretch = max > min ? MIN + ((box - min) / (max - min)) * (MAX - MIN) : MID;
  // A touch narrower than the maths says, so rounding never spills over.
  el.style.fontStretch = `${clamp(stretch - 1, MIN, MAX).toFixed(1)}%`;
}
