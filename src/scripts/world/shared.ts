/**
 * One 3D world for the whole page. The opening and the contact form are never
 * on screen together, so they take turns with the same canvas.
 */
import { reducedMotion } from '../elastic';
import type { World } from './world';

let loading: Promise<World | null> | undefined;

/** Downloads three.js and builds the street, once. Resolves to null without WebGL. */
export function loadWorld() {
  loading ??= (async () => {
    try {
      // The signs are painted with the site's font, so it has to be there first.
      const [{ World }] = await Promise.all([import('./world'), document.fonts.load('800 100px "Archivo Variable"')]);
      const canvas = document.createElement('canvas');
      canvas.className = 'world';
      canvas.setAttribute('aria-hidden', 'true');
      const world = new World(canvas, reducedMotion());
      world.start();
      return world;
    } catch (error) {
      console.warn('3D scene unavailable', error);
      return null;
    }
  })();
  return loading;
}

/**
 * Draws into `host` for as long as it's on screen.
 * Slow frames lower the drawing resolution until things are smooth.
 */
export function perform(world: World, host: HTMLElement, draw: (dt: number, time: number) => void) {
  let visible = false;
  let running = false;
  let before = 0;
  let slow = 0;

  const frame = (now: number) => {
    if (!visible) {
      running = false;
      return;
    }
    const gap = (now - before) / 1000;
    before = now;
    slow = gap > 0.027 && gap < 0.25 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 24) {
      slow = 0;
      world.ease();
    }
    // (The first frame's timestamp can be a hair before `before`.)
    draw(Math.min(0.05, Math.max(0, gap)), now / 1000);
    requestAnimationFrame(frame);
  };

  const fit = () => {
    if (world.canvas.parentElement === host) world.resize(host.clientWidth, host.clientHeight);
  };
  new ResizeObserver(fit).observe(host);
  new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      if (!visible || running) return;
      host.append(world.canvas);
      fit();
      running = true;
      before = performance.now();
      requestAnimationFrame(frame);
    },
    { rootMargin: '10% 0px' },
  ).observe(host);
}
