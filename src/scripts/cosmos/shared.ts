/**
 * One sky for the whole page. The sections that use it are never on screen
 * together, so they take turns with the same canvas.
 */
import { reducedMotion } from '../elastic';
import type { Cosmos } from './cosmos';

let loading: Promise<Cosmos | null> | undefined;

/** Builds the sky, once. Resolves to null without WebGL2. */
export function loadCosmos() {
  loading ??= (async () => {
    try {
      // Names are painted with the site's font, so it has to be there first.
      const [{ Cosmos }] = await Promise.all([import('./cosmos'), document.fonts.load('800 96px "Archivo Variable"')]);
      const canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      const cosmos = new Cosmos(canvas, reducedMotion());
      await cosmos.ready();
      return cosmos;
    } catch (error) {
      console.warn('The sky could not be drawn', error);
      return null;
    }
  })();
  return loading;
}

/** Sections using the sky that are on screen now, latest last */
const onstage: (() => void)[] = [];

/**
 * Draws into `host` for as long as it's on screen.
 * Slow frames lower the drawing resolution until things are smooth.
 */
export function perform(cosmos: Cosmos, host: HTMLElement, draw: (dt: number, time: number) => void) {
  let visible = false;
  let running = false;
  let before = 0;
  let slow = 0;

  const frame = (now: number) => {
    // Stop when out of sight, or when another section has taken the canvas.
    if (!visible || cosmos.canvas.parentElement !== host) {
      running = false;
      return;
    }
    const gap = (now - before) / 1000;
    before = now;
    slow = gap > 0.027 && gap < 0.25 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 18) {
      slow = 0;
      cosmos.ease();
    }
    // (The first frame's timestamp can be a hair before `before`.)
    draw(Math.min(0.05, Math.max(0, gap)), now / 1000);
    requestAnimationFrame(frame);
  };

  const fit = () => {
    if (cosmos.canvas.parentElement === host) cosmos.resize(host.clientWidth, host.clientHeight);
  };
  new ResizeObserver(fit).observe(host);
  const enter = () => {
    if (running) return;
    host.append(cosmos.canvas);
    fit();
    running = true;
    before = performance.now();
    requestAnimationFrame(frame);
  };
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting === visible) return;
    visible = entry.isIntersecting;
    if (visible) {
      onstage.push(enter);
      enter();
    } else {
      onstage.splice(onstage.indexOf(enter), 1);
      onstage.at(-1)?.();
    }
  }).observe(host);
}
