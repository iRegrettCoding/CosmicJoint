/** Runs `draw` at most once per frame after a scroll or resize, and once now. */
export function onScrollFrame(draw: () => void) {
  let queued = false;
  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      draw();
    });
  };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  draw();
}

/** Calls `change` whenever `el` enters or leaves the screen. */
export function whileVisible(el: Element, change: (visible: boolean) => void) {
  new IntersectionObserver(([entry]) => change(entry.isIntersecting)).observe(el);
}
