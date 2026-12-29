/**
 * Directs the sky. One canvas, several scenes that are never on screen together:
 * - film():    the opening. One number, p (0 to 8.2), is the life of a star, from
 *              a speck in a galaxy to a black hole.
 * - finale():  the contact form's star, which lights up as the form is filled.
 * - orders():  the calculator's galaxy: one star for every extra order.
 * - worlds():  a planet above each price tag.
 * - pair():    the two founders, a double star.
 *
 * Unit of length: the radius of the grown-up star, which sits at 0,0,0.
 */
import { getShop, onShop, shopName } from '../shop-state';
import { compiled, Layer, Mesh, Program, type GL, type V3 } from './gl';
import * as S from './shaders';

const { PI, sin, cos, log, exp, pow, max, min, sqrt, random, abs, hypot } = Math;
const clamp = (v: number, a = 0, b = 1) => min(b, max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const rad = (d: number) => (d * PI) / 180;
/** 0 before a, 1 after b, eased in between. */
const ease = (p: number, a: number, b: number) => {
  const t = clamp((p - a) / (b - a));
  return t * t * t * (t * (6 * t - 15) + 10);
};
/** Up between a and b, down between c and d. */
const hump = (p: number, a: number, b: number, c: number, d: number) => ease(p, a, b) * (1 - ease(p, c, d));
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => {
  const l = hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const hex = (h: string): V3 => [1, 3, 5].map((i) => pow(parseInt(h.slice(i, i + 2), 16) / 255, 1.6)) as V3;
const bell = () => (random() + random() + random() + random() - 2) / 1.15;

/** Where the camera looks (target), from what angle, and how much must fit where on screen. */
interface Shot {
  from: number;
  to: number;
  target: V3;
  az: number;
  el: number;
  roll: number;
  /** Size of the subject */
  w: number;
  h: number;
  /** Wide screens: the subject's centre and the share of the screen it may fill */
  wide: [cx: number, cy: number, w: number, h: number];
  /** Upright screens */
  tall: [cx: number, cy: number, w: number, h: number];
}

const O: V3 = [0, 0, 0];
const SHOTS: Shot[] = [
  // Galaxy
  { from: 0, to: 0.02, target: O, az: 18, el: 36, roll: -17, w: 18, h: 11, wide: [0.67, 0.62, 0.98, 1.16], tall: [0.52, 0.6, 1.62, 0.56] },
  // The cloud
  { from: 0.62, to: 0.98, target: O, az: 34, el: 13, roll: -5, w: 12, h: 10.6, wide: [0.68, 0.5, 0.7, 1.12], tall: [0.5, 0.34, 1.25, 0.66] },
  // Birth
  { from: 1.28, to: 1.6, target: O, az: 52, el: 17, roll: -13, w: 11, h: 6.4, wide: [0.69, 0.5, 0.62, 0.86], tall: [0.5, 0.34, 1.12, 0.5] },
  // The star and its name
  { from: 2.26, to: 2.72, target: O, az: 78, el: 13, roll: -8, w: 4.7, h: 3.4, wide: [0.7, 0.51, 0.54, 0.8], tall: [0.5, 0.33, 0.94, 0.44] },
  // Its worlds
  { from: 3.2, to: 3.68, target: [5.35, -0.05, -6.35], az: 38, el: 10, roll: -8, w: 5.6, h: 3.4, wide: [0.7, 0.52, 0.58, 0.82], tall: [0.52, 0.33, 1.02, 0.44] },
  // Red giant
  { from: 4.28, to: 4.62, target: O, az: 60, el: 6, roll: -4, w: 8.6, h: 8.6, wide: [0.8, 0.54, 0.62, 1.16], tall: [0.62, 0.3, 1.3, 0.66] },
  // Supernova
  { from: 5.04, to: 5.44, target: O, az: 84, el: 12, roll: 4, w: 9.4, h: 9.4, wide: [0.7, 0.5, 0.62, 0.98], tall: [0.5, 0.33, 1.06, 0.6] },
  // Lights out
  { from: 6.1, to: 6.5, target: O, az: 96, el: 9, roll: 6, w: 26, h: 15, wide: [0.5, 0.66, 0.9, 0.7], tall: [0.5, 0.5, 1.6, 0.5] },
  // The black hole
  { from: 7.08, to: 7.5, target: O, az: 118, el: 7.5, roll: 11, w: 19.5, h: 9.5, wide: [0.68, 0.5, 0.72, 0.72], tall: [0.5, 0.35, 1.3, 0.42] },
  { from: 8.1, to: 9, target: O, az: 150, el: 3, roll: 34, w: 1.7, h: 1.3, wide: [0.5, 0.5, 1, 1], tall: [0.5, 0.5, 1, 1] },
];
export const END = 8.2;

interface World {
  kind: number;
  a: V3;
  b: V3;
  glow: V3;
  seed: number;
  ring?: V3;
}
const world = (kind: number, a: string, b: string, glow: string, seed: number, ring?: string): World => ({ kind, a: hex(a), b: hex(b), glow: hex(glow), seed, ring: ring ? hex(ring) : undefined });

const ROCK = world(0, '#5a3b34', '#c48a6a', '#ff9d6e', 1.3);
const OCEAN = world(1, '#0d3f9c', '#4f9a62', '#6fb4ff', 4.2);
const GIANT = world(2, '#ff9cc9', '#a43f86', '#ffb3da', 8.1, '#ffd9b0');
const ICE = world(3, '#2b57c9', '#dff0ff', '#8fc4ff', 12.4);
/** The film's planets: how far out (and once the star has swollen), how big, where on their orbit. */
const FAMILY: { w: World; orbit: number; inner: number; size: number; at: number }[] = [
  { w: ROCK, orbit: 6.7, inner: 2.2, size: 0.2, at: -44 },
  { w: OCEAN, orbit: 7.25, inner: 3.1, size: 0.44, at: -55 },
  { w: GIANT, orbit: 9, inner: 5.1, size: 0.9, at: -46 },
  { w: ICE, orbit: 10.6, inner: 7, size: 0.42, at: -62 },
];
/** What orbits the visitor's own star in the contact form, by what they sell. */
const TRADES: Record<string, World[]> = {
  shop: [GIANT, OCEAN, ICE],
  food: [world(2, '#ffcf8a', '#c4572a', '#ffc27a', 3.3, '#fff0cf'), world(0, '#6b3a1e', '#e8a55a', '#ffb066', 6.1), world(3, '#b5482f', '#ffe9c9', '#ffb9a0', 9.7)],
  beauty: [world(2, '#d9c6ff', '#7a5bd0', '#cdb4ff', 5.2, '#ffe1f1'), world(3, '#2f8f78', '#dbfff0', '#a6ffe0', 2.8), world(1, '#8a3f9e', '#ffb3da', '#ffc4ea', 7.7)],
  services: [world(0, '#4a5570', '#c9d4ea', '#9db8ff', 2.1), world(2, '#ffd35c', '#d1761a', '#ffd98a', 10.4, '#cfe0ff'), world(1, '#12447a', '#8a93a8', '#7fb0ff', 14.2)],
  other: [ICE, ROCK, GIANT],
};
/** Above the three price tags */
const PRICED: World[] = [ROCK, OCEAN, world(2, '#ffd9a0', '#b3528e', '#ffb3da', 8.8, '#ffe2c4')];

const FONT = '"Archivo Variable", Archivo, sans-serif';
/** Picks the shapes of everything made of gas. Look at the supernova and the cloud after changing it. */
const SEED = 7;
const HOLE_STEPS = { small: 70, large: 120 };

/** Which parts of the contact form's star have been earned so far. */
export interface Built {
  sign: boolean;
  cloth: boolean;
  door: boolean;
  open: boolean;
}
export interface Spot {
  x: number;
  y: number;
  r: number;
}

export class Cosmos {
  private gl: GL;
  private prog!: Record<'stars' | 'galaxy' | 'glow' | 'nebula' | 'sun' | 'planet' | 'disc' | 'beam' | 'remnant' | 'hole' | 'ring' | 'line' | 'flare' | 'spark' | 'tally' | 'blit', Program>;
  private quad!: Mesh;
  private starMesh!: Mesh;
  private galaxyMesh!: Mesh;
  private stripMesh!: Mesh;
  private circleMesh!: Mesh;
  private tallyMesh!: Mesh;
  private sparkMesh!: Mesh;
  private sparkData = new Float32Array(420 * 8);
  private sparkCount = 0;
  private soft!: Layer;
  private sign!: { canvas: HTMLCanvasElement; texture: WebGLTexture };
  private small: boolean;
  private ratio: number;
  /** 1 = everything; lower on devices that stay slow even with fewer pixels */
  private detail = 1;
  private eased = 0;
  /** True while the browser has taken the graphics memory back, until we've rebuilt */
  private lost = false;
  /** Set by shared.ts: whether this frame should be painted, or only waited for */
  due = true;
  /** The canvas was just cleared, so the next frame has to be painted */
  stale = true;
  private owed = 0;
  /** Time since the last painted frame */
  private passed = 0;
  private width = 1;
  private height = 1;

  // Camera
  private eye: V3 = [0, 0, 10];
  private r: V3 = [1, 0, 0];
  private u: V3 = [0, 1, 0];
  private f: V3 = [0, 0, -1];
  private tan = Math.tan(rad(20));
  private asp = 1;
  private shift: [number, number] = [0, 0];
  private time = 0;

  /** The visitor's star: its place in the galaxy, on one of the arms */
  private readonly home = (() => {
    const r = 4.5;
    return { r, a: log(r + 0.2) / 0.34 };
  })();
  /** Where that star is on screen, for the label (0 to 1), or null when it's not worth pointing at */
  spot: { x: number; y: number } | null = null;

  private age = 0;
  private pointer = [0, 0];
  private lean = [0, 0];
  private flare = 0;
  private sparks: { at: V3; go: V3; age: number; life: number; colour: V3 }[] = [];
  private falling: { r: number; a: number; y: number; tail: number[] }[] = [];
  private wait = 0;
  private grown = { sign: 0, cloth: 0, door: 0, open: 0 };
  private tallied = 0;

  constructor(
    readonly canvas: HTMLCanvasElement,
    readonly still: boolean,
  ) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('No WebGL2');
    this.gl = gl;
    this.small = min(screen.width, screen.height) < 700;
    this.ratio = min(devicePixelRatio, this.small ? 1.6 : 1.75);
    this.build();

    // Phones short of memory take it back, often while the visitor is in another app.
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault(); // asks to have it returned
      this.lost = true;
      canvas.style.visibility = 'hidden';
    });
    canvas.addEventListener('webglcontextrestored', async () => {
      try {
        this.build();
        await this.prepare();
        this.lost = false;
        this.write();
        this.stale = true;
        canvas.style.visibility = '';
      } catch {
        // Taken away again meanwhile: the next return starts over.
      }
    });
  }

  /** Everything that lives in graphics memory. */
  private build() {
    const { gl } = this;
    const make = (vs: string, fs: string) => new Program(gl, vs, fs);
    this.prog = {
      stars: make(S.STARS_VS, S.STARS_FS),
      galaxy: make(S.GALAXY_VS, S.GALAXY_FS),
      glow: make(S.GLOW_VS, S.GLOW_FS),
      nebula: make(S.NEBULA_VS, S.NEBULA_FS),
      sun: make(S.SUN_VS, S.SUN_FS),
      planet: make(S.PLANET_VS, S.PLANET_FS),
      disc: make(S.DISC_VS, S.DISC_FS),
      beam: make(S.BEAM_VS, S.BEAM_FS),
      remnant: make(S.REMNANT_VS, S.REMNANT_FS),
      hole: make(S.HOLE_VS, S.holeFs(this.small ? HOLE_STEPS.small : HOLE_STEPS.large)),
      ring: make(S.RING_VS, S.RING_FS),
      line: make(S.LINE_VS, S.LINE_FS),
      flare: make(S.FLARE_VS, S.FLARE_FS),
      spark: make(S.SPARK_VS, S.SPARK_FS),
      tally: make(S.TALLY_VS, S.GALAXY_FS),
      blit: make(S.BLIT_VS, S.BLIT_FS),
    };

    this.quad = new Mesh(gl, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), [2]);
    this.starMesh = this.makeStars();
    this.galaxyMesh = this.makeGalaxy(this.small ? 34000 : 90000);
    const strip: number[] = [];
    const circle: number[] = [];
    for (let i = 0; i <= 160; i++) {
      strip.push(i / 160, -1, i / 160, 1);
      circle.push(i / 160, 0);
    }
    this.stripMesh = new Mesh(gl, new Float32Array(strip), [2]);
    this.circleMesh = new Mesh(gl, new Float32Array(circle), [2]);
    this.tallyMesh = this.makeTally(1000);
    this.sparkMesh = new Mesh(gl, this.sparkData, [4, 4], gl.DYNAMIC_DRAW);
    this.soft = new Layer(gl);

    // Noise. Always the same, so the clouds and explosions have shapes we've chosen.
    const n = 32;
    let seed = SEED;
    const grain = new Uint8Array(n ** 3).map(() => ((seed = (seed * 48271) % 2147483647) / 2147483647) * 256);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_3D, gl.createTexture());
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, n, n, n, 0, gl.RED, gl.UNSIGNED_BYTE, grain);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.activeTexture(gl.TEXTURE0);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);

    const sign = document.createElement('canvas');
    sign.width = 2048;
    sign.height = 128;
    this.sign = { canvas: sign, texture: gl.createTexture()! };
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  private async prepare() {
    await compiled(this.gl, Object.values(this.prog));
    for (const p of Object.values(this.prog)) p.use().unit('uN', 1).unit('uT', 0);
  }

  async ready() {
    await this.prepare();
    onShop((_, changed) => {
      if ('name' in changed) this.write();
      if ('kind' in changed) this.grown.cloth = min(this.grown.cloth, 0.25);
      if (this.age > 1) this.flare = max(this.flare, 0.5);
    });
  }

  // ---- Things made once ------------------------------------------------------------------
  private makeStars() {
    const n = this.small ? 1700 : 3200;
    const d: number[] = [];
    for (let i = 0; i < n; i++) {
      const v = norm([bell(), bell(), bell()]);
      const big = i < 44;
      d.push(v[0] * 90, v[1] * 90, v[2] * 90, big ? 12 + random() * 22 : 1.25 + pow(random(), 4) * 4, pow(random(), 1.4), big ? 0.06 + 0.86 * (i / 44) : random(), random());
    }
    // Neighbours, in the part of the sky we look at while "everyone shuts"
    for (let i = 0; i < 46; i++) {
      const az = rad(96 + 180 + (random() - 0.5) * 78);
      const el = rad(-13 + random() * 27);
      d.push(sin(az) * cos(el) * 90, sin(el) * 90, cos(az) * cos(el) * 90, 14 + pow(random(), 2) * 34, pow(random(), 1.2), 0.1 + 0.85 * (i / 46), random());
    }
    return new Mesh(this.gl, new Float32Array(d), [3, 4]);
  }

  private makeGalaxy(n: number) {
    const d = new Float32Array(n * 7);
    for (let i = 0; i < n; i++) {
      const k = random();
      let x, y, z;
      let c: V3;
      let size = 0.45 + pow(random(), 9) * 2.4;
      if (k < 0.2) {
        // The old, golden heart
        const r = pow(random(), 1.7) * 2.7;
        const v = norm([bell(), bell() * 0.62, bell()]);
        [x, y, z] = [v[0] * r, v[1] * r * 0.72, v[2] * r];
        c = [1, 0.74 + random() * 0.16, 0.44 + random() * 0.24];
      } else {
        const r = 0.7 + -log(1 - random() * 0.955) * 3.15;
        const loose = k > 0.84;
        const arm = random() < 0.5 ? 0 : PI;
        const a = loose ? random() * PI * 2 : log(r + 0.2) / 0.34 + arm + bell() * (0.36 + 0.5 / (r + 0.6));
        [x, y, z] = [cos(a) * r, (bell() * 0.2) / (1 + r * 0.16), sin(a) * r];
        const t = random();
        if (!loose && t < 0.085) {
          c = [1, 0.36, 0.62]; // clouds where stars are being born
          size *= 1.9;
        } else if (t < 0.62) c = [0.55, 0.7, 1];
        else c = [1, 0.88, 0.74];
      }
      const b = 0.42 + random() * 0.8;
      d.set([x, y, z, c[0] * b, c[1] * b, c[2] * b, size], i * 7);
    }
    return new Mesh(this.gl, d, [3, 4]);
  }

  private makeTally(n: number) {
    const d = new Float32Array(n * 8);
    for (let i = 0; i < n; i++) {
      const r = 0.7 + sqrt((i + 1) / n) * 7.4 * (0.9 + 0.2 * random());
      const a = log(r + 0.2) / 0.34 + (i % 2) * PI + bell() * 0.42;
      const c: V3 = i % 9 === 4 ? [1, 0.5, 0.75] : random() < 0.4 ? [0.72, 0.84, 1] : [1, 0.8, 0.5];
      d.set([cos(a) * r, bell() * 0.22, sin(a) * r, i, ...c, 105 + random() * 95], i * 8);
    }
    return new Mesh(this.gl, d, [4, 4]);
  }

  /** Paints the visitor's name for the ring, as many times as fits. */
  private write() {
    if (this.lost) return;
    const { gl } = this;
    const { canvas, texture } = this.sign;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#fff';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.font = `800 96px ${FONT}`;
    if ('fontStretch' in ctx) ctx.fontStretch = 'expanded';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
    const text = shopName().toUpperCase();
    const w = ctx.measureText(text).width + 150;
    const times = max(1, Math.floor(canvas.width / w));
    const step = canvas.width / times;
    const squeeze = min(1, step / w);
    for (let i = 0; i < times; i++) {
      ctx.save();
      ctx.translate(step * (i + 0.5), 68);
      ctx.scale(squeeze, 1);
      ctx.fillText(text, 0, 0);
      ctx.restore();
      ctx.beginPath();
      ctx.arc(step * i, 64, 11, 0, PI * 2);
      ctx.arc(canvas.width - (canvas.width - step * i), 64, 11, 0, PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(canvas.width, 64, 11, 0, PI * 2);
    ctx.fill();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  }

  // ---- Being touched ---------------------------------------------------------------------------
  setPointer(x: number, y: number) {
    this.pointer = [x, y];
  }

  /** The star answers: a flare, and sparks thrown out. */
  poke() {
    this.flare = 1.6;
    if (this.still) return;
    for (let i = 0; i < 46; i++) {
      const v = norm([bell(), bell(), bell()]);
      const s = 2.2 + random() * 4.5;
      this.sparks.push({ at: [v[0], v[1], v[2]], go: [v[0] * s, v[1] * s, v[2] * s], age: 0, life: 1 + random() * 1.4, colour: random() < 0.4 ? [1, 0.55, 0.78] : [1, 0.8, 0.48] });
    }
    if (this.sparks.length > 160) this.sparks.splice(0, this.sparks.length - 160);
  }

  resize(w: number, h: number) {
    this.width = max(1, w);
    this.height = max(1, h);
    this.canvas.width = Math.round(this.width * this.ratio);
    this.canvas.height = Math.round(this.height * this.ratio);
    this.stale = true;
  }

  /** Called when frames are slow: draw fewer pixels, and after that fewer stars and softer gas. */
  ease() {
    this.eased++;
    if (this.ratio > 0.75) {
      this.ratio = max(0.75, this.ratio * 0.82);
      this.resize(this.width, this.height);
    } else if (this.detail > 0.45) this.detail *= 0.8;
  }

  /** True on a device that has needed help twice: not a passing hiccup */
  get tired() {
    return this.eased > 1;
  }

  // ---- Camera ----------------------------------------------------------------------------------
  private distance(s: Shot, tall: boolean) {
    const [, , sw, sh] = tall ? s.tall : s.wide;
    return max(s.h / sh / (2 * this.tan), s.w / sw / (2 * this.tan * this.asp));
  }
  private aim(a: Shot, b: Shot, t: number, drift: number, freedom: number) {
    this.asp = this.width / this.height;
    const tall = this.asp < 0.95;
    const d = exp(lerp(log(this.distance(a, tall)), log(this.distance(b, tall)), t));
    const az = rad(lerp(a.az, b.az, t) + drift + this.lean[0] * 7 * freedom);
    const el = rad(lerp(a.el, b.el, t) + this.lean[1] * 4 * freedom);
    const target = add(a.target, add(b.target, a.target, -1), t);
    const [ax, ay] = tall ? a.tall : a.wide;
    const [bx, by] = tall ? b.tall : b.wide;
    this.place(target, az, el, d, rad(lerp(a.roll, b.roll, t)), lerp(ax, bx, t), lerp(ay, by, t));
  }
  private place(target: V3, az: number, el: number, d: number, roll: number, cx: number, cy: number) {
    this.eye = [target[0] + sin(az) * cos(el) * d, target[1] + sin(el) * d, target[2] + cos(az) * cos(el) * d];
    this.f = norm(add(target, this.eye, -1));
    const r = norm(cross(this.f, [0, 1, 0]));
    const u = cross(r, this.f);
    this.r = add([r[0] * cos(roll), r[1] * cos(roll), r[2] * cos(roll)], u, sin(roll));
    this.u = cross(this.r, this.f);
    this.shift = [cx * 2 - 1, 1 - cy * 2];
  }
  private see(p: Program) {
    return p.use().set({ uEye: this.eye, uR: this.r, uU: this.u, uF: this.f, uSh: this.shift, uTan: this.tan, uAsp: this.asp, uTime: this.time, uPx: this.canvas.height / 800 });
  }
  /** A point in space, as a place on the canvas (0 to 1). */
  private onScreen(w: V3) {
    const d = add(w, this.eye, -1);
    const z = dot(d, this.f);
    if (z <= 0.01) return null;
    return { x: (dot(d, this.r) / (this.tan * this.asp) / z + this.shift[0]) * 0.5 + 0.5, y: 0.5 - (dot(d, this.u) / this.tan / z + this.shift[1]) * 0.5 };
  }

  // ---- Drawing ------------------------------------------------------------------------------------
  private softly(scale: number, draw: () => void) {
    const { gl, soft, canvas } = this;
    scale *= this.detail;
    soft.size(canvas.width * scale, canvas.height * scale);
    soft.begin();
    draw();
    this.screen();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, soft.texture);
    this.see(this.prog.blit).set({ uAlpha: 1 });
    this.quad.draw(gl.TRIANGLE_STRIP);
  }
  private screen() {
    const { gl, canvas } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  private clear() {
    const { gl } = this;
    this.screen();
    gl.clearColor(4 / 255, 5 / 255, 11 / 255, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  private stars(light: number) {
    if (light <= 0.005) return;
    this.see(this.prog.stars).set({ uLight: light });
    this.starMesh.draw(this.gl.POINTS);
  }
  private sun(c: V3, size: number, temp: number, o: { ext?: number; grain?: number; corona?: number; flare?: number; alpha?: number } = {}) {
    if (size <= 0.001 || o.alpha === 0) return;
    const ext = o.ext ?? 3.6;
    this.see(this.prog.sun).set({ uC: c, uS: size * ext, uExt: ext, uTemp: temp, uGrain: o.grain ?? 3.2, uCorona: o.corona ?? 1, uFlare: o.flare ?? 0, uAlpha: o.alpha ?? 1 });
    this.quad.draw(this.gl.TRIANGLE_STRIP);
  }
  private flash(c: V3, size: number, colour: V3, alpha: number, hard = 30) {
    if (alpha <= 0.003) return;
    this.see(this.prog.flare).set({ uC: c, uS: size, uA: colour, uAlpha: alpha, uHard: hard });
    this.quad.draw(this.gl.TRIANGLE_STRIP);
  }
  private disc(kind: number, c: V3, size: number, inner: number, x: V3, z: V3, side: number, alpha: number, colour: V3 = [1, 1, 1]) {
    if (alpha <= 0.003) return;
    this.see(this.prog.disc).set({ uKind: kind, uC: c, uS: size, uIn: inner, uX: x, uZ: z, uSide: side, uAlpha: alpha, uA: colour });
    this.quad.draw(this.gl.TRIANGLE_STRIP);
  }
  private planet(w: World, c: V3, size: number, lit: V3, alpha = 1) {
    if (size <= 0.001 || alpha <= 0.003) return;
    const tiltX = norm([1, 0.34, 0.1]);
    const tiltZ = norm(cross(tiltX, norm([-0.34, 1, 0.22])));
    if (w.ring) this.disc(1, c, size * 2.35, 0.56, tiltX, tiltZ, -1, alpha, w.ring);
    this.see(this.prog.planet).set({ uC: c, uS: size * 1.22, uLit: lit, uA: w.a, uB: w.b, uG: w.glow, uKind: w.kind, uTurn: this.time * 0.09 + w.seed, uSeed: w.seed, uAlpha: alpha });
    this.quad.draw(this.gl.TRIANGLE_STRIP);
    if (w.ring) this.disc(1, c, size * 2.35, 0.56, tiltX, tiltZ, 1, alpha, w.ring);
  }
  private orbit(size: number, x: V3, z: V3, alpha: number) {
    if (alpha <= 0.003) return;
    this.see(this.prog.line).set({ uC: O, uS: size, uX: x, uZ: z, uA: [0.55, 0.68, 1], uAlpha: alpha });
    this.circleMesh.draw(this.gl.LINE_STRIP);
  }
  private nameRing(size: number, high: number, side: number, alpha: number, colour: V3, tilt = 0.2) {
    if (alpha <= 0.003) return;
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sign.texture);
    const x: V3 = norm([1, tilt, 0]);
    this.see(this.prog.ring).set({ uC: O, uS: size, uH: high, uX: x, uZ: [0, 0, 1], uSlide: this.time * 0.035, uAlpha: alpha, uSide: side, uA: colour });
    this.stripMesh.draw(gl.TRIANGLE_STRIP);
  }
  private beam(axis: V3, long: number, wide: number, colour: V3, alpha: number, spread: number) {
    if (alpha <= 0.003) return;
    this.see(this.prog.beam).set({ uC: O, uX: axis, uL: long, uW: wide, uA: colour, uAlpha: alpha, uWide: spread });
    this.quad.draw(this.gl.TRIANGLE_STRIP);
  }

  private dot(at: V3, size: number, c: V3, a: number) {
    if (this.sparkCount >= 420 || a <= 0.01) return;
    this.sparkData.set([at[0], at[1], at[2], size, c[0], c[1], c[2], a], this.sparkCount++ * 8);
  }
  private flushDots() {
    if (!this.sparkCount) return;
    this.sparkMesh.fill(this.sparkData);
    this.see(this.prog.spark);
    this.sparkMesh.draw(this.gl.POINTS, this.sparkCount);
    this.sparkCount = 0;
  }
  /** Sparks fly from `heart`, the star they belong to; `reach` scales the burst, `big` each spark. */
  private moveSparks(dt: number, heart = O, reach = 1, big = 90) {
    this.sparks = this.sparks.filter((s) => (s.age += dt) < s.life);
    for (const s of this.sparks) {
      const slow = exp(-dt * 0.9);
      s.go = [s.go[0] * slow, s.go[1] * slow, s.go[2] * slow];
      s.at = add(s.at, s.go, dt);
      this.dot(add(heart, s.at, reach), big, s.colour, pow(1 - s.age / s.life, 1.4));
    }
  }
  /** The planets of a star, the far ones first. Returns those still to be drawn in front of it. */
  private family(list: { w: World; at: V3; size: number; alpha: number }[], behind: boolean) {
    const deep = (v: V3) => dot(v, this.f);
    for (const q of [...list].sort((a, b) => deep(b.at) - deep(a.at))) {
      if (deep(q.at) > 0 !== behind) continue;
      this.planet(q.w, q.at, q.size, norm([-q.at[0], -q.at[1], -q.at[2]]), q.alpha);
    }
  }

  /** Moves things on. False when there's nothing to paint this frame. */
  private tick(dt: number, time: number) {
    this.owed += dt;
    if (this.lost || !this.due) return false;
    dt = this.passed = min(0.05, this.owed);
    this.owed = 0;
    this.stale = false;
    this.time = this.still ? 40 : 40 + time;
    this.age += dt;
    const k = min(1, dt * 3.5);
    this.lean[0] += (this.pointer[0] - this.lean[0]) * k;
    this.lean[1] += (this.pointer[1] - this.lean[1]) * k;
    this.flare *= exp(-dt * 2.1);
    return true;
  }

  // ---- The opening: the life of a star -------------------------------------------------------------------
  film(p: number, dt: number, time: number) {
    if (!this.tick(dt, time)) return;
    dt = this.passed;
    const { gl } = this;
    let i = 0;
    while (i < SHOTS.length - 2 && p > SHOTS[i + 1].from) i++;
    const a = SHOTS[i];
    const b = SHOTS[i + 1];
    const t = ease(p, a.to, b.from);
    // While a shot holds, the camera keeps creeping, so scrolling always moves something.
    const creep = (clamp((p - a.from) / (a.to - a.from)) - 0.5) * 7 * (1 - t);
    this.aim(a, b, t, this.still ? 0 : creep, this.still ? 0 : 1 - ease(p, 7.6, 8));
    this.clear();

    // The visitor's star, turning with its galaxy
    const spin = 1.98 + (this.still ? 0 : this.time * 0.012);
    const ha = this.home.a + spin;
    const home: V3 = [cos(ha) * this.home.r, 0, sin(ha) * this.home.r];
    const dive = ease(p, 0.06, 0.6);
    const scale = exp(dive * log(150));
    // Drift over to the star first, then fall
    const k = ease(p, 0.02, 0.36);
    const focus: V3 = [home[0] * k, 0, home[2] * k];
    const galaxy = 1 - ease(p, 0.4, 0.62);

    const cloud = hump(p, 0.24, 0.58, 1.32, 1.9);
    const fall = ease(p, 0.84, 1.36);
    const disc = hump(p, 1.0, 1.36, 1.72, 2.16);
    const giant = ease(p, 3.86, 4.36);
    const crush = ease(p, 4.7, 4.83);
    const boom = p - 4.82;
    const blast = boom > 0 ? exp(-boom * 13) : 0;
    const shell = boom > 0 ? 1 - ease(p, 5.6, 6.2) : 0;
    // (Eased by hand: the lights should still be going out while the words are up.)
    const light = 1 - clamp((p - 5.92) / 0.72);
    const hole = ease(p, 6.42, 7.04);

    // Soft things
    if (galaxy > 0 && scale < 30) {
      this.softly(0.5, () => {
        this.see(this.prog.glow).set({ uFocus: focus, uScale: scale, uSpin: spin, uAlpha: galaxy * (1 - ease(p, 0.2, 0.42)) * min(1, this.age / 1.6) });
        this.quad.draw(gl.TRIANGLE_STRIP);
      });
    } else if (cloud > 0.003 && p < 2) {
      this.softly(this.small ? 0.36 : 0.46, () => {
        this.see(this.prog.nebula).set({ uAlpha: cloud * 0.8, uFall: fall, uHeart: 0.25 + 1.5 * ease(p, 0.7, 1.25) });
        this.quad.draw(gl.TRIANGLE_STRIP);
      });
    } else if (shell > 0.003) {
      this.softly(this.small ? 0.4 : 0.5, () => {
        const grow = 1 - exp(-boom * 5.2);
        this.see(this.prog.remnant).set({ uAlpha: shell * 1.6 * ease(boom, 0.04, 0.24), uRad: 0.3 + 4.3 * grow + boom * 0.9, uAge: this.time * 0.05 + boom });
        this.quad.draw(gl.TRIANGLE_STRIP);
      });
    } else if (hole > 0.003) {
      this.softly(this.small ? 0.5 : 0.62, () => {
        this.see(this.prog.hole).set({ uAlpha: hole, uSky: 0.5 * ease(p, 6.7, 7.1), uFlare: this.flare * 0.6 });
        this.quad.draw(gl.TRIANGLE_STRIP);
      });
    }

    this.stars(light);

    // Out in the galaxy the visitor's star is off to one side, and small
    let heart = O;
    let reach = 1;
    let big = 90;
    if (galaxy > 0.003) {
      this.see(this.prog.galaxy).set({ uFocus: focus, uScale: scale, uSpin: spin, uAlpha: galaxy * min(1, this.age / 1.2) });
      this.galaxyMesh.draw(gl.POINTS, Math.round(this.galaxyMesh.count * this.detail));
      const at: V3 = [(home[0] - focus[0]) * scale, 0, (home[2] - focus[2]) * scale];
      heart = at;
      reach = lerp(0.46, 1, k);
      big = lerp(300, 90, k); // or they'd be lost among the galaxy's own stars
      const pulse = 1 + 0.18 * sin(this.time * 2.4) + this.flare;
      this.flash(at, 1.15 * pulse, [1, 0.8, 0.5], 0.9 * galaxy, 60);
      this.spot = p < 0.4 ? this.onScreen(at) : null;
    } else this.spot = null;

    // The star itself
    const born = ease(p, 0.96, 1.42);
    let size = 0.62 * born + 0.38 * ease(p, 1.86, 2.2);
    size = lerp(size, 3.7 + (this.still ? 0 : 0.05 * sin(this.time * 1.1)), giant);
    size = lerp(size, 0.12, crush);
    let temp = lerp(0.2, 0.47, ease(p, 1.8, 2.22));
    temp = lerp(lerp(temp, 0.1, giant), 1.05, crush);
    const alive = p > 0.96 && p < 6.3;
    const flat: [V3, V3] = [[1, 0, 0], [0, 0, 1]];

    if (alive) {
      const show = hump(p, 2.9, 3.2, 4.4, 4.72);
      const swollen = ease(p, 3.66, 4.3);
      const list = FAMILY.map((q, n) => {
        const orbit = lerp(q.orbit, q.inner, swollen);
        const ang = rad(q.at + swollen * [80, 50, 62, 110][n]) + (this.still ? 0 : sin(this.time * 0.13 + n) * 0.02) + (p - 3.4) * 0.12;
        const eaten = orbit < size * 1.02 ? 0 : 1;
        return { w: q.w, at: [cos(ang) * orbit, 0, sin(ang) * orbit] as V3, size: q.size * ease(p, 2.86 + n * 0.07, 3.16 + n * 0.07), alpha: show * eaten };
      });
      const name = hump(p, 1.98, 2.3, 3.7, 3.98);
      const warm: V3 = [1, 0.9, 0.74];
      for (const q of FAMILY) this.orbit(lerp(q.orbit, q.inner, swollen), ...flat, 0.34 * show);
      this.nameRing(1.62, 0.19, -1, name, warm);
      this.disc(0, O, 5.6, size / 5.6 + 0.02, ...flat, -1, disc);
      this.beam([0, 1, 0], 6.5, 1.1, [0.5, 0.68, 1], disc * 0.9, 1.3);
      if (show > 0) this.family(list, true);
      const lit = p > 4.83 ? 1 - ease(p, 5.7, 6.15) : 1;
      const calm = 1 + 0.5 * exp(-pow((p - 2.06) * 9, 2) * 1) * 2;
      this.sun(O, size, temp, { ext: lerp(3.6, 1.75, giant * (1 - crush)), grain: lerp(3.4, 1.7, giant), corona: calm * lerp(1, 0.85, giant) * born, flare: this.flare, alpha: lit });
      if (show > 0) this.family(list, false);
      this.disc(0, O, 5.6, size / 5.6 + 0.02, ...flat, 1, disc);
      this.nameRing(1.62, 0.19, 1, name, warm);
      // The pulsar sweeps round like a lighthouse
      const sweep = hump(p, 4.96, 5.1, 5.6, 6);
      const w = this.time * 1.5;
      this.beam(norm([cos(w) * 0.9, 0.62, sin(w) * 0.9]), 7.5, 1.5, [0.62, 0.8, 1], sweep * 0.85, 0.9);
      this.flash(O, 1.6, [0.7, 0.85, 1], sweep * (0.75 + 0.25 * sin(this.time * 9)), 70);
      // Collapse, then the brightest thing in the sky
      this.flash(O, 24, [1, 0.88, 0.8], blast * 1.9, 2.2);
      this.flash(O, 2.4, [0.8, 0.9, 1], crush * (boom < 0 ? 1 : 0) * 1.2, 24);
    }

    // It never stops pulling things in
    if (hole > 0.4 && p < 7.9) this.fallIn(dt, p);
    else this.falling.length = 0;
    this.moveSparks(dt, heart, reach, big);
    this.flushDots();
    // The star that's still lit has a name
    if (p > 6.95 && p < 7.5) this.spot = this.onScreen(add([this.r[0] * 1.1, this.r[1] * 1.1, this.r[2] * 1.1], this.u, 4.1));
  }

  private fallIn(dt: number, p: number) {
    if (this.still) return;
    this.wait -= dt;
    if (this.wait <= 0 && p > 6.9) {
      this.wait = 0.42;
      this.falling.push({ r: 11, a: random() * PI * 2, y: bell() * 0.9, tail: [] });
    }
    this.falling = this.falling.filter((o) => {
      const pull = 2.7 + 26 / (o.r * o.r);
      o.a += dt * 11 * pow(o.r, -1.28);
      o.r -= dt * pull;
      o.y *= exp(-dt * 0.7);
      o.tail.unshift(o.a, o.r, o.y);
      o.tail.length = min(o.tail.length, 27);
      const c: V3 = [1, 0.86, 0.62];
      for (let i = 0; i < o.tail.length; i += 3) {
        const at: V3 = [cos(o.tail[i]) * o.tail[i + 1], o.tail[i + 2], sin(o.tail[i]) * o.tail[i + 1]];
        // Behind the hole: hidden by it
        const deep = dot(at, this.f);
        const off = hypot(...add(at, this.f, -deep));
        if (deep > 0 && off < 2.7) continue;
        this.dot(at, 300 - i * 7, c, (1 - i / 27) * 0.95);
      }
      if (o.r > 1.3) return true;
      this.flare = max(this.flare, 0.35);
      return false;
    });
  }

  // ---- The contact form's star ----------------------------------------------------------------------------
  private closing: Shot = { from: 0, to: 1, target: O, az: 24, el: 15, roll: -9, w: 10.4, h: 8, wide: [0.5, 0.5, 1, 1], tall: [0.5, 0.5, 1.04, 1.16] };

  finale(built: Built, dt: number, time: number) {
    if (!this.tick(dt, time)) return;
    dt = this.passed;
    const g = this.grown;
    for (const k of Object.keys(g) as (keyof Built)[]) g[k] += ((built[k] ? 1 : 0) - g[k]) * (this.still ? 1 : 1 - exp(-dt * (k === 'open' ? 1.6 : 2.6)));
    this.aim(this.closing, this.closing, 0, this.still ? 0 : sin(time * 0.16) * 9, this.still ? 0 : 1.7);
    this.clear();
    const { gl } = this;
    this.softly(this.small ? 0.3 : 0.36, () => {
      this.see(this.prog.nebula).set({ uAlpha: 0.95 - 0.55 * g.door, uFall: 0.12 + 0.55 * g.sign + 0.33 * g.door, uHeart: 0.2 + 0.7 * g.sign });
      this.quad.draw(gl.TRIANGLE_STRIP);
    });
    this.stars(0.85);
    const worlds = TRADES[getShop().kind] ?? TRADES.other;
    const list = worlds.map((w, n) => {
      const orbit = [4.15, 2.75, 5.3][n];
      const ang = [0.6, 2.7, 4.1][n] + this.time * [0.1, 0.17, 0.07][n];
      return { w, at: [cos(ang) * orbit, 0, sin(ang) * orbit] as V3, size: [0.62, 0.32, 0.4][n] * g.cloth, alpha: 1 };
    });
    for (const o of [2.75, 4.15, 5.3]) this.orbit(o, [1, 0, 0], [0, 0, 1], 0.32 * g.cloth);
    const size = 0.34 + 0.2 * g.sign + 0.26 * g.door + 0.3 * g.open;
    const warm: V3 = [1, 0.9, 0.74];
    this.nameRing(1.75, 0.21, -1, g.sign, warm);
    this.family(list, true);
    this.sun(O, size, 0.04 + 0.14 * g.sign + 0.2 * g.door + 0.26 * g.open, { corona: 0.35 + 0.25 * g.sign + 0.35 * g.door + 0.6 * g.open, flare: this.flare });
    this.family(list, false);
    this.nameRing(1.75, 0.21, 1, g.sign, warm);
    this.moveSparks(dt);
    this.flushDots();
  }

  // ---- The calculator: a star for every order ---------------------------------------------------------------
  orders(count: number, dt: number, time: number) {
    if (!this.tick(dt, time)) return;
    dt = this.passed;
    this.tallied += (count - this.tallied) * (this.still ? 1 : 1 - exp(-dt * 2.4));
    if (abs(count - this.tallied) < 0.3) this.tallied = count;
    this.asp = this.width / this.height;
    const tall = this.asp < 0.95;
    const d = max(14 / (2 * this.tan * this.asp), 8.6 / (2 * this.tan)) * (tall ? 0.66 : 1);
    this.place(O, rad(26 + this.lean[0] * 6 + time * 0.4), rad(38 + this.lean[1] * 5), d, rad(-13), tall ? 0.5 : 0.62, tall ? 0.52 : 0.56);
    this.clear();
    const rich = clamp(this.tallied / 420);
    this.softly(0.42, () => {
      this.see(this.prog.glow).set({ uFocus: O, uScale: 0.82, uSpin: this.time * 0.05, uAlpha: 0.13 + 0.55 * sqrt(rich) });
      this.quad.draw(this.gl.TRIANGLE_STRIP);
    });
    this.stars(0.5);
    this.see(this.prog.tally).set({ uCount: this.tallied, uSpin: this.time * 0.05 });
    this.tallyMesh.draw(this.gl.POINTS, min(1000, Math.ceil(this.tallied) + 1));
  }

  // ---- Things lined up with the page ----------------------------------------------------------------------------
  /** Looks straight ahead, so a place on the page can be turned into a place in space. */
  private front(turn: number) {
    this.asp = this.width / this.height;
    this.place(O, turn, 0, 10, 0, 0.5, 0.5);
    this.clear();
    this.stars(0.7);
  }
  private spotToSpace(s: Spot): { at: V3; size: number } {
    const k = (2 * this.tan * 10) / this.height;
    const x = (s.x - this.width / 2) * k;
    const y = (this.height / 2 - s.y) * k;
    return { at: add([this.r[0] * x, this.r[1] * x, this.r[2] * x], this.u, y), size: s.r * k };
  }

  worlds(spots: Spot[], dt: number, time: number) {
    if (!this.tick(dt, time)) return;
    dt = this.passed;
    this.front(this.lean[0] * 0.05);
    const lit = norm(add(add([this.r[0] * -0.75, this.r[1] * -0.75, this.r[2] * -0.75], this.u, 0.5), this.f, -0.55));
    spots.forEach((s, i) => {
      if (s.y < -s.r * 2.6 || s.y > this.height + s.r * 2.6) return;
      const q = this.spotToSpace(s);
      this.planet(PRICED[i % PRICED.length], q.at, q.size, lit);
    });
  }

  /** Two stars, with gas streaming between them. */
  pair(spots: Spot[], dt: number, time: number) {
    if (!this.tick(dt, time)) return;
    dt = this.passed;
    this.front(this.lean[0] * 0.05);
    const [a, b] = spots.map((s) => this.spotToSpace(s));
    if (!a || !b) return;
    const n = 260;
    const across = add(b.at, a.at, -1);
    const side = norm(cross(across, this.f));
    for (let i = 0; i < n; i++) {
      const k = (((i * 0.618) % 1) + this.time * (0.035 + 0.03 * ((i * 0.37) % 1))) % 1;
      const way = i % 2 ? 1 : -1;
      const s = way > 0 ? k : 1 - k;
      const wob = sin(i * 12.9) * 0.34 * sin(PI * s) + 0.05 * sin(this.time + i);
      const at = add(add(a.at, across, s), side, way * sin(PI * s) * (0.5 + wob) * a.size);
      this.dot(at, 64 + 46 * sin(i * 4.1), way > 0 ? [1, 0.78, 0.45] : [0.62, 0.78, 1], sin(PI * s) * 0.8);
    }
    this.flushDots();
    this.sun(a.at, a.size, 0.56, { ext: 2.1, corona: 0.95, flare: this.flare });
    this.sun(b.at, b.size, 1.02, { ext: 2.1, corona: 0.85, grain: 3.8, flare: this.flare });
  }
}
