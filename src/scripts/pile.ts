/**
 * A heap of shopping bags: one for every extra order. Bags fall from the top of
 * the section, land on its floor and can be picked up and thrown.
 * Physics by matter-js, drawn on a 2D canvas.
 */
import Matter from 'matter-js';

const { Bodies, Body, Composite, Constraint, Engine, Query, Sleeping } = Matter;
const COLOURS = ['#2563EB', '#FFB3DA', '#FFFFFF', '#0F172A', '#F26B4A'];
export const MOST = 130;

export class Pile {
  private engine = Engine.create({ enableSleeping: true, gravity: { x: 0, y: 1.25, scale: 0.001 } });
  private bags: { body: Matter.Body; size: number; colour: string; age: number }[] = [];
  private walls: Matter.Body[] = [];
  private ctx: CanvasRenderingContext2D;
  private hold: Matter.Constraint | null = null;
  private goal = 0;
  private wait = 0;
  private running = false;
  private visible = false;
  private before = 0;
  private w = 0;
  private h = 0;
  private ratio = 1;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    new ResizeObserver(() => this.fit()).observe(canvas);
    this.fit();
    new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      this.wake();
    }).observe(canvas);
    this.grab();
  }

  private get size() {
    return this.w < 700 ? 34 : Math.min(70, 34 + this.w / 50);
  }

  private fit() {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (!w || (w === this.w && h === this.h)) return;
    this.w = w;
    this.h = h;
    this.ratio = Math.min(devicePixelRatio, 2);
    this.canvas.width = w * this.ratio;
    this.canvas.height = h * this.ratio;
    Composite.remove(this.engine.world, this.walls);
    const fixed = { isStatic: true, friction: 0.9 };
    this.walls = [
      Bodies.rectangle(w / 2, h + 50, w + 400, 100, fixed),
      Bodies.rectangle(-50, h / 2 - 500, 100, h + 2000, fixed),
      Bodies.rectangle(w + 50, h / 2 - 500, 100, h + 2000, fixed),
    ];
    Composite.add(this.engine.world, this.walls);
    for (const b of this.bags) {
      if (b.body.position.x > w || b.body.position.y > h) Body.setPosition(b.body, { x: Math.random() * w, y: h - 80 });
      Sleeping.set(b.body, false);
    }
    this.wake();
  }

  /** How many bags there should be */
  set(count: number) {
    this.goal = Math.min(MOST, count);
    for (const b of this.bags) Sleeping.set(b.body, false);
    this.wake();
  }

  private add() {
    const size = this.size * (0.85 + Math.random() * 0.3);
    const body = Bodies.rectangle(this.w * (0.08 + Math.random() * 0.84), -60, size * 0.86, size, {
      restitution: 0.32,
      friction: 0.55,
      density: 0.0012,
      chamfer: { radius: 3 },
      angle: (Math.random() - 0.5) * 1.6,
    });
    Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.2);
    this.bags.push({ body, size, colour: COLOURS[this.bags.length % COLOURS.length], age: 0 });
    Composite.add(this.engine.world, body);
  }

  private wake() {
    if (this.running || !this.visible) return;
    this.running = true;
    this.before = performance.now();
    requestAnimationFrame(this.frame);
  }

  private frame = (now: number) => {
    const dt = Math.min(33, Math.max(1, now - this.before));
    this.before = now;
    if (!this.visible) {
      this.running = false;
      return;
    }
    this.wait -= dt;
    if (this.bags.length < this.goal && this.wait <= 0) {
      this.wait = Math.max(14, 520 / Math.max(6, this.goal - this.bags.length));
      this.add();
    } else if (this.bags.length > this.goal) {
      for (let i = 0; i < Math.max(1, (this.bags.length - this.goal) / 12); i++) {
        const gone = this.bags.pop();
        if (gone) Composite.remove(this.engine.world, gone.body);
      }
    }
    for (let t = dt; t > 0; t -= 16.7) Engine.update(this.engine, Math.min(16.7, t));
    this.draw(dt);
    const busy = this.hold || this.bags.length !== this.goal || this.bags.some((b) => !b.body.isSleeping);
    if (busy) requestAnimationFrame(this.frame);
    else this.running = false;
  };

  private draw(dt: number) {
    const { ctx, ratio } = this;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    for (const b of this.bags) {
      b.age += dt;
      const { x, y } = b.body.position;
      const w = b.size * 0.86;
      const h = b.size;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(b.body.angle);
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = Math.max(2, b.size * 0.06);
      ctx.beginPath();
      ctx.arc(0, -h / 2, w * 0.22, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = b.colour;
      ctx.beginPath();
      ctx.roundRect(-w / 2, -h / 2, w, h, 3);
      ctx.fill();
      // A folded side, so it reads as paper
      ctx.fillStyle = b.colour === '#0F172A' ? 'rgb(255 255 255 / .14)' : 'rgb(15 23 42 / .13)';
      ctx.fillRect(w / 2 - w * 0.2, -h / 2, w * 0.2, h);
      ctx.restore();
    }
  }

  private grab() {
    const at = (e: PointerEvent) => {
      const r = this.canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    this.canvas.addEventListener('pointerdown', (e) => {
      const point = at(e);
      const [body] = Query.point(this.bags.map((b) => b.body), point);
      if (!body) return;
      Sleeping.set(body, false);
      const c = Math.cos(-body.angle);
      const s = Math.sin(-body.angle);
      const dx = point.x - body.position.x;
      const dy = point.y - body.position.y;
      this.hold = Constraint.create({ pointA: point, bodyB: body, pointB: { x: dx * c - dy * s, y: dx * s + dy * c }, stiffness: 0.12, damping: 0.08, length: 0 });
      Composite.add(this.engine.world, this.hold);
      this.canvas.setPointerCapture(e.pointerId);
      for (const b of this.bags) Sleeping.set(b.body, false);
      this.wake();
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (this.hold) this.hold.pointA = at(e);
      else if (e.pointerType === 'mouse') this.canvas.style.cursor = Query.point(this.bags.map((b) => b.body), at(e)).length ? 'grab' : '';
    });
    for (const type of ['pointerup', 'pointercancel'] as const) {
      this.canvas.addEventListener(type, () => {
        if (this.hold) Composite.remove(this.engine.world, this.hold);
        this.hold = null;
      });
    }
  }
}
