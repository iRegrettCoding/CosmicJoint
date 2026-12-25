/**
 * Directs the 3D street. Two scenes share one renderer:
 * - film():   the opening. One number, p (0 to 8.2), decides everything: where
 *             the camera is, what time it is and what the shop is doing.
 * - finale(): the contact form's shop, which gets built as the form is filled.
 */
import {
  Color,
  DirectionalLight,
  DynamicDrawUsage,
  Group,
  HemisphereLight,
  InstancedMesh,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  PointLight,
  Points,
  PointsMaterial,
  BufferGeometry,
  Float32BufferAttribute,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { getShop, onShop, shopAddress, shopName } from '../shop-state';
import { bagGeometry, buildShop, buildStreet, C, cloud, island, mapPin, moon } from './models';
import { drawBar, drawSign, repaint } from './textures';

const { lerp, clamp, degToRad } = MathUtils;
/** 0 before a, 1 after b, eased in between. */
const ease = (p: number, a: number, b: number) => {
  const t = clamp((p - a) / (b - a), 0, 1);
  return t * t * t * (t * (6 * t - 15) + 10);
};
const spring = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.exp(-6.5 * t) * Math.cos(t * 11));

/** Where the camera looks (target), from what angle, and how much must fit where on screen. */
interface Shot {
  from: number;
  to: number;
  target: [number, number, number];
  az: number;
  el: number;
  /** Size of the subject, in metres */
  w: number;
  h: number;
  /** Wide screens: the subject's centre and the share of the screen it may fill */
  wide: [cx: number, cy: number, w: number, h: number];
  /** Upright screens */
  tall: [cx: number, cy: number, w: number, h: number];
}

const SHOTS: Shot[] = [
  { from: 0, to: 0.02, target: [0.15, 1.95, 0], az: -19, el: 8, w: 6.7, h: 5.1, wide: [0.775, 0.645, 0.43, 0.62], tall: [0.5, 0.545, 0.9, 0.31] },
  { from: 0.55, to: 1.65, target: [0, 2.1, 0], az: 0, el: 1.5, w: 5.4, h: 4.9, wide: [0.69, 0.54, 0.5, 0.74], tall: [0.5, 0.36, 0.86, 0.42] },
  { from: 2.25, to: 2.75, target: [0, 3.05, 1.5], az: 24, el: -7, w: 4.3, h: 2.2, wide: [0.68, 0.5, 0.56, 0.6], tall: [0.5, 0.34, 0.98, 0.34] },
  { from: 3.2, to: 3.7, target: [-0.78, 1.3, 1.9], az: -26, el: 6, w: 3, h: 2.6, wide: [0.71, 0.55, 0.5, 0.7], tall: [0.5, 0.36, 0.92, 0.4] },
  { from: 4.15, to: 4.65, target: [1.3, 1.45, 1.6], az: 30, el: 5, w: 2.7, h: 3.1, wide: [0.76, 0.55, 0.5, 0.74], tall: [0.5, 0.36, 0.9, 0.42] },
  { from: 5.05, to: 5.5, target: [0, 3.1, 0], az: -36, el: 27, w: 7.8, h: 8.4, wide: [0.69, 0.52, 0.56, 0.9], tall: [0.5, 0.35, 0.98, 0.52] },
  { from: 6.15, to: 6.65, target: [0, 2.3, 0], az: -10, el: 7, w: 26, h: 8.4, wide: [0.5, 0.72, 0.98, 0.6], tall: [0.5, 0.56, 2, 0.64] },
  { from: 7.1, to: 7.6, target: [0, 2.1, 0], az: 13, el: 4, w: 9.2, h: 5.2, wide: [0.69, 0.62, 0.62, 0.66], tall: [0.5, 0.36, 1.05, 0.42] },
  { from: 8.2, to: 9, target: [-0.78, 1.36, 1.46], az: 0, el: 0, w: 0.55, h: 0.4, wide: [0.5, 0.5, 1, 1], tall: [0.5, 0.5, 1, 1] },
];
export const END = 8.2;

/** Sky behind the canvas, by p. Dark enough throughout for white text. */
const SKY: [number, string][] = [
  [0, '#2563EB'],
  [2.2, '#2563EB'],
  [3.3, '#1D6BD8'],
  [4.3, '#2C5BD0'],
  [5.1, '#BE456B'],
  [6.1, '#5E2F86'],
  [6.9, '#0D1330'],
  [9, '#0D1330'],
];
const SKIES = SKY.map(([p, c]) => [p, new Color(c)] as const);
const mixed = new Color();
export function skyAt(p: number) {
  let i = 0;
  while (i < SKIES.length - 2 && p > SKIES[i + 1][0]) i++;
  const [a, from] = SKIES[i];
  const [b, to] = SKIES[i + 1];
  return `#${mixed.lerpColors(from, to, clamp((p - a) / (b - a), 0, 1)).getHexString()}`;
}

const DOOR = new Vector3(1.33, 0.9, 1.9);
const BAG_COLOURS = [C.blush, C.white, C.mint, C.sun, C.clay, C.blue];
const BAGS = 70;

/** Paper bags: thrown about on a click, or drifting out of the door at night. */
class Bags {
  readonly mesh: InstancedMesh;
  private items = Array.from({ length: BAGS }, () => ({
    pos: new Vector3(),
    vel: new Vector3(),
    rot: new Vector3(),
    spin: new Vector3(),
    age: 99,
    life: 0,
    size: 1,
    gravity: 0,
  }));
  private next = 0;
  private dummy = new Object3D();
  active = false;

  constructor() {
    this.mesh = new InstancedMesh(bagGeometry(), new MeshStandardMaterial({ roughness: 0.85, emissive: '#ffffff', emissiveIntensity: 0 }), BAGS);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.items.forEach((_, i) => this.mesh.setColorAt(i, new Color(BAG_COLOURS[i % BAG_COLOURS.length])));
    this.update(0);
  }

  throw(from: Vector3, floating: boolean) {
    const b = this.items[this.next];
    this.next = (this.next + 1) % BAGS;
    const r = Math.random;
    b.pos.copy(from);
    if (floating) b.vel.set(-1.6 + r() * 3.6, 1.5 + r() * 1.6, 1.2 + r() * 1.4);
    else b.vel.set((r() - 0.5) * 6.5, 4.5 + r() * 4, 1.5 + r() * 4);
    b.gravity = floating ? 0.35 : -11;
    b.rot.set(0, r() * 6, 0);
    b.spin.set((r() - 0.5) * 5, (r() - 0.5) * 6, (r() - 0.5) * 5).multiplyScalar(floating ? 0.35 : 1);
    b.age = 0;
    b.life = floating ? 5.5 : 2.6;
    b.size = 0.75 + r() * 0.45;
    this.active = true;
  }

  update(dt: number) {
    let any = false;
    this.items.forEach((b, i) => {
      const { dummy } = this;
      if (b.age < b.life) {
        any = true;
        b.age += dt;
        b.vel.y += b.gravity * dt;
        b.pos.addScaledVector(b.vel, dt);
        b.rot.addScaledVector(b.spin, dt);
        if (b.gravity < 0 && b.pos.y < 0.05 && b.pos.length() < 5) {
          b.pos.y = 0.05;
          b.vel.y = Math.abs(b.vel.y) * 0.42;
          b.vel.x *= 0.7;
          b.vel.z *= 0.7;
          b.spin.multiplyScalar(0.55);
        }
        const s = b.size * Math.min(1, b.age * 5, Math.max(0, (b.life - b.age) * 2.2));
        dummy.position.copy(b.pos);
        dummy.rotation.set(b.rot.x, b.rot.y, b.rot.z);
        dummy.scale.setScalar(Math.max(s, 0.0001));
      } else {
        dummy.position.set(0, -50, 0);
        dummy.scale.setScalar(0.0001);
      }
      dummy.updateMatrix();
      this.mesh.setMatrixAt(i, dummy.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    this.active = any;
  }
}

/** Which parts of the finale's shop have been earned so far. */
export interface Built {
  sign: boolean;
  cloth: boolean;
  door: boolean;
  open: boolean;
}

const KIND_LOOKS: Record<string, { a: string; b: string; inside: string }> = {
  shop: { a: C.blue, b: C.white, inside: C.blush },
  food: { a: C.clay, b: C.white, inside: '#FFE0B8' },
  beauty: { a: C.forest, b: C.mint, inside: '#F3E7FF' },
  services: { a: C.sun, b: C.white, inside: '#CFE0FF' },
};

export class World {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(28, 1, 0.12, 130);
  private shop = buildShop();
  private street = buildStreet();
  private patch = island();
  private pin = mapPin();
  private bags = new Bags();
  private sun = new DirectionalLight('#FFFFFF', 2.3);
  private fill = new HemisphereLight('#FFFFFF', '#A9C0F5', 1.75);
  private lampLight = new PointLight(C.warm, 0, 14, 1.5);
  private moon = moon();
  private clouds = [cloud(), cloud(), cloud()];
  private stars: Points;
  private width = 1;
  private height = 1;
  private ratio: number;

  private frames = 0;

  /** Seconds since the shop first appeared */
  private born = -1;
  private squash = 0;
  private squashSpeed = 0;
  private swing = 0.5;
  private swingSpeed = 0;
  private doorPush = 0;
  private stream = 0;
  private landed = false;
  private pointer = new Vector2();
  private look = new Vector2();
  private pops = { sign: 1, cloth: 1, door: 1, goods: 1 };
  private popSpeeds = { sign: 0, cloth: 0, door: 0, goods: 0 };
  /** Called each time an order leaves the shop at night */
  onOrder = () => {};

  constructor(
    readonly canvas: HTMLCanvasElement,
    readonly still: boolean,
  ) {
    const small = Math.min(screen.width, screen.height) < 700;
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.ratio = Math.min(devicePixelRatio, small ? 1.75 : 2);
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.autoUpdate = false;

    const { sun, scene, shop, street, patch, pin, bags, clouds, moon: m } = this;
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 5;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 60;
    this.lampLight.position.set(0.2, 2, 3.4);

    const count = 260;
    const at = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      at[i * 3] = (Math.random() - 0.5) * 110;
      at[i * 3 + 1] = 3 + Math.random() * 42;
      at[i * 3 + 2] = -45 - Math.random() * 10;
    }
    const starGeometry = new BufferGeometry();
    starGeometry.setAttribute('position', new Float32BufferAttribute(at, 3));
    this.stars = new Points(starGeometry, new PointsMaterial({ color: '#DCE7FF', size: 0.2, transparent: true, opacity: 0 }));

    pin.visible = false;
    pin.scale.setScalar(0.85);
    m.group.position.set(-9, 13, -26);
    clouds.forEach((c, i) => {
      c.group.position.set([4.9, 6.6, 3.2][i], [4.9, 3.9, 6.4][i], [-6, -5, -8][i]);
      c.group.scale.setScalar([0.8, 1, 0.65][i]);
    });
    scene.add(sun, sun.target, this.fill, this.lampLight, shop.root, street.root, patch, pin, bags.mesh, this.stars, m.group, ...clouds.map((c) => c.group));

    onShop((_, changed) => {
      if ('name' in changed) this.rename();
      if ('kind' in changed) this.dress();
    });
  }

  private rename() {
    const name = shopName();
    repaint(this.shop.signTexture, drawSign(name));
    repaint(this.shop.barTexture, drawBar(shopAddress()));
    this.hop(1.1);
  }

  private dress() {
    const kind = getShop().kind in KIND_LOOKS ? getShop().kind : 'shop';
    const look = KIND_LOOKS[kind];
    const [a, b] = this.shop.cloth.children as Mesh<BufferGeometry, MeshStandardMaterial>[];
    a.material.color.set(look.a);
    b.material.color.set(look.b);
    this.shop.inside.color.set(look.inside);
    this.shop.inside.emissive.set(look.inside);
    for (const set of this.shop.sets) set.visible = set.name === kind;
    this.pops.goods = 0.2;
    this.hop(1.4);
  }

  /** A little squash and stretch */
  hop(force: number) {
    if (!this.still) this.squashSpeed -= force;
  }

  setPointer(x: number, y: number) {
    const push = x - this.pointer.x;
    this.pointer.set(x, y);
    this.swingSpeed += clamp(push * 5, -1.4, 1.4);
  }

  nudge(amount: number) {
    this.swingSpeed += clamp(amount, -0.5, 0.5);
  }

  /** Is this point of the screen on the shop? */
  hits(x: number, y: number) {
    const ray = new Raycaster();
    ray.setFromCamera(new Vector2(x, -y), this.camera);
    return ray.intersectObject(this.shop.root, true).length > 0;
  }

  /** The shop reacts to being poked: door flies open, bags everywhere. */
  poke() {
    this.hop(3.2);
    this.doorPush = 1.6;
    if (!this.still) for (let i = 0; i < 13; i++) this.bags.throw(DOOR, false);
  }

  resize(w: number, h: number) {
    // Upright screens: the taller the headline (tablets), the lower the shop sits.
    SHOTS[0].tall[1] = 0.522 + clamp((w / h - 0.49) * 0.68, 0, 0.135);
    this.width = w;
    this.height = h;
    this.renderer.setSize(w, h, false);
  }

  /** Called when frames are slow: draw fewer pixels. */
  ease() {
    if (this.ratio <= 1) return;
    this.ratio = Math.max(1, this.ratio * 0.8);
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(this.width, this.height, false);
  }

  start() {
    this.born = 0;
  }

  // ---- Moving parts shared by both scenes -----------------------------------
  private physics(dt: number) {
    this.squashSpeed += (-this.squash * 260 - this.squashSpeed * 11) * dt;
    this.squash = clamp(this.squash + this.squashSpeed * dt, -0.3, 0.3);
    this.swingSpeed += (-this.swing * 16 - this.swingSpeed * 0.9) * dt;
    this.swing = clamp(this.swing + this.swingSpeed * dt, -1.1, 1.1);
    this.doorPush = Math.max(0, this.doorPush - dt * 0.75);
    this.look.x += (this.pointer.x - this.look.x) * Math.min(1, dt * 4);
    this.look.y += (this.pointer.y - this.look.y) * Math.min(1, dt * 4);
    this.bags.update(dt);
  }

  private popTo(targets: Record<keyof World['pops'], number>, dt: number) {
    for (const k of Object.keys(targets) as (keyof World['pops'])[]) {
      if (this.still) {
        this.pops[k] = targets[k];
        continue;
      }
      this.popSpeeds[k] += ((targets[k] - this.pops[k]) * 190 - this.popSpeeds[k] * 13) * dt;
      this.pops[k] = Math.max(0, this.pops[k] + this.popSpeeds[k] * dt);
    }
  }

  /** Places the shop's parts. `flat` turns it into a web page, `open` swings the door. */
  private pose(flat: number, open: number, lights: number) {
    const s = this.shop;
    const age = this.still ? 9 : this.born;
    const pop = (delay: number, length = 0.9) => spring((age - delay) / length);
    const up = 1 - flat;
    const v = (o: Object3D, x: number, y = x, z = x) => {
      o.visible = Math.min(x, y, z) > 0.004;
      if (o.visible) o.scale.set(x, y, z);
    };
    const q = this.squash;
    s.root.scale.set(1 - q * 0.5, 1 + q, 1 - q * 0.5);
    s.deep.scale.z = lerp(1, 0.09, flat);

    v(s.plinth, pop(0.05), Math.min(pop(0.05), up));
    v(s.wall, 1, pop(0.15, 1.1), 1);
    v(s.roof, pop(0.5), pop(0.5) * up, pop(0.5));
    v(s.sign, pop(0.85) * this.pops.sign);
    v(s.cloth, pop(0.7) * Math.min(1, this.pops.cloth * 1.4), pop(0.7) * this.pops.cloth, pop(0.7) * this.pops.cloth);
    v(s.bay, pop(0.6), pop(0.6), pop(0.6));
    s.sets.forEach((set) => set.visible && set.scale.setScalar(Math.max(0.001, this.pops.goods)));
    const door = this.pops.door * pop(0.6);
    v(s.hinge, door, door * up, 1);
    v(s.doorway, door, door * up, 1);
    v(s.step, up * pop(0.4));
    v(s.mat, up * pop(0.4));
    v(s.bracket, up * pop(1.05));
    s.plants.forEach((p, i) => v(p, up * pop(0.9 + i * 0.12) * (i ? 0.8 : 1.05)));
    s.hinge.rotation.y = -Math.min(1.9, open * 1.75 + this.doorPush);
    s.tag.rotation.z = this.swing * 0.55;
    s.tag.rotation.x = Math.sin(this.swing * 1.7) * 0.12;

    s.page.visible = flat > 0.01;
    if (s.page.visible) {
      s.page.scale.setScalar(lerp(0.86, 1, flat));
      const late = ease(flat, 0.55, 1);
      v(s.button, late);
      s.lines.scale.x = Math.max(0.001, late);
    }

    s.inside.emissiveIntensity = lerp(0.12, 0.85, lights);
    s.signFace.emissiveIntensity = lerp(0, 0.75, lights);
    s.doorGlass.emissiveIntensity = lights * 0.8;
    (s.doorway.material as MeshStandardMaterial).emissiveIntensity = lerp(0.35, 1, lights);
    s.windowGlow.material.opacity = lights * 0.42;
    this.lampLight.intensity = lights * 26;
  }

  private render() {
    // Shadows are the dearest part and nobody sees them lag by a frame.
    if (this.frames++ % 2 === 0) this.renderer.shadowMap.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
  }

  private daylight(dusk: number, night: number) {
    this.sun.intensity = lerp(lerp(2.3, 1.9, dusk), 0.3, night);
    this.sun.color.set('#FFFFFF').lerp(mixed.set('#FFC79A'), dusk * (1 - night)).lerp(mixed.set('#9DB4FF'), night);
    this.sun.position.set(lerp(-6, -13, dusk), lerp(12, 6.5, dusk) + night * 6, lerp(11, 9, dusk));
    this.fill.intensity = lerp(lerp(1.75, 1.35, dusk), 0.5, night);
    (this.bags.mesh.material as MeshStandardMaterial).emissiveIntensity = night * 0.05;
    this.fill.color.set('#FFFFFF').lerp(mixed.set('#FFD9E6'), dusk).lerp(mixed.set('#7F95DE'), night);
    this.fill.groundColor.set('#A9C0F5').lerp(mixed.set('#8A5A9E'), dusk).lerp(mixed.set('#27306B'), night);
  }

  private aim(a: Shot, b: Shot, t: number, drift: number, freedom: number) {
    const { camera, width: w, height: h } = this;
    const aspect = w / h;
    const tall = aspect < 0.95;
    const half = Math.tan(degToRad(camera.fov / 2));
    const distance = (s: Shot) => {
      const [, , sw, sh] = tall ? s.tall : s.wide;
      return Math.max(s.h / sh / (2 * half), s.w / sw / (2 * half * aspect));
    };
    const d = Math.exp(lerp(Math.log(distance(a)), Math.log(distance(b)), t));
    const az = degToRad(lerp(a.az, b.az, t) + drift + this.look.x * 9 * freedom);
    const el = degToRad(lerp(a.el, b.el, t) + this.look.y * 4 * freedom);
    const x = lerp(a.target[0], b.target[0], t);
    const y = lerp(a.target[1], b.target[1], t);
    const z = lerp(a.target[2], b.target[2], t);
    camera.position.set(x + Math.sin(az) * Math.cos(el) * d, Math.max(0.12, y + Math.sin(el) * d), z + Math.cos(az) * Math.cos(el) * d);
    camera.lookAt(x, y, z);
    const [ax, ay] = tall ? a.tall : a.wide;
    const [bx, by] = tall ? b.tall : b.wide;
    camera.aspect = aspect;
    camera.setViewOffset(w, h, (0.5 - lerp(ax, bx, t)) * w, (0.5 - lerp(ay, by, t)) * h, w, h);
    camera.updateProjectionMatrix();
  }

  // ---- The opening ------------------------------------------------------------
  film(p: number, dt: number, time: number) {
    const { street, shop, pin, clouds } = this;
    if (this.born >= 0) this.born += dt;
    this.physics(dt);
    this.popTo({ sign: 1, cloth: 1, door: 1, goods: 1 }, dt);

    let i = 0;
    while (i < SHOTS.length - 2 && p > SHOTS[i + 1].from) i++;
    const a = SHOTS[i];
    const b = SHOTS[i + 1];
    const t = ease(p, a.to, b.from);
    // While a shot holds, the camera keeps creeping, so scrolling always moves something.
    const creep = (clamp((p - a.from) / (a.to - a.from), 0, 1) - 0.5) * 5 * (1 - t) * (i === 1 ? 0.3 : 1);
    this.aim(a, b, t, this.still ? 0 : creep, this.still ? 0 : 1 - ease(p, 7.6, 8));

    const dusk = ease(p, 4.6, 5.9);
    const night = ease(p, 6.2, 7);
    this.daylight(dusk, night);

    const flat = ease(p, 0.98, 1.24) * (1 - ease(p, 1.68, 2.02));
    const lights = Math.max(ease(p, 5.9, 6.6), ease(p, 3.8, 4.2) * 0.12);
    this.pose(flat, ease(p, 4.02, 4.4) * (1 - ease(p, 5, 5.4)) + ease(p, 6.8, 7.1), lights);
    shop.sets.forEach((set) => set.children.forEach((item, k) => (item.rotation.y = this.still ? 0 : Math.sin(time * 0.9 + k * 2) * 0.35)));

    // The pin drops onto the roof, then lifts off again
    const fall = ease(p, 4.72, 5.04);
    pin.visible = p > 4.72 && p < 5.95;
    pin.position.set(0, 3.98 + (1 - fall * fall) * 9 + ease(p, 5.55, 5.95) * 12, 0);
    pin.rotation.y = degToRad(-30) + Math.sin(time * 1.6) * 0.25;
    if (fall > 0.985 && !this.landed) {
      this.landed = true;
      this.hop(3);
    }
    if (fall < 0.9) this.landed = false;

    // The street slides out and the neighbours come up
    const grow = ease(p, 5.4, 6.05);
    street.root.visible = grow > 0.001;
    if (street.root.visible) {
      street.ground.scale.set(Math.max(0.12, grow), 1, 1);
      street.shops.forEach((s, k) => {
        const g = spring(clamp((p - 5.55 - Math.floor(k / 2) * 0.13) / 0.75, 0, 1));
        s.group.visible = g > 0.01;
        s.group.scale.y = Math.max(0.01, g);
        s.roll.scale.y = Math.max(0.02, ease(p, 6.28 + ((k * 5) % 6) * 0.055, 6.42 + ((k * 5) % 6) * 0.055));
      });
      street.trees.forEach((tr, k) => tr.scale.setScalar(Math.max(0.001, spring((p - 5.7 - k * 0.05) / 0.6))));
      street.lamps.forEach((l, k) => {
        l.group.scale.y = Math.max(0.001, ease(p, 5.6 + k * 0.05, 5.95 + k * 0.05));
        const on = ease(p, 6.05 + k * 0.05, 6.15 + k * 0.05);
        l.bulb.emissiveIntensity = on * 1.2;
        l.halo.material.opacity = on * 0.55;
      });
      street.lit.emissiveIntensity = lerp(0.25, 0.95, dusk);
      street.cosy.emissiveIntensity = night;
    }
    this.patch.visible = grow < 0.98;
    const island = (this.still ? 1 : spring(this.born / 0.9)) * (1 - ease(p, 5.5, 5.9));
    this.patch.scale.set(Math.max(0.001, island), 1, Math.max(0.001, island));

    // Shadows only need to cover what's on screen
    const reach = lerp(6, 18, grow);
    const cam = this.sun.shadow.camera;
    if (Math.abs(cam.right - reach) > 0.05) {
      cam.left = -reach;
      cam.right = reach;
      cam.top = reach * 0.75;
      cam.bottom = -reach * 0.75;
      cam.updateProjectionMatrix();
    }

    // Sky
    clouds.forEach((c, k) => {
      c.group.position.x += this.still ? 0 : Math.sin(time * 0.25 + k) * 0.0012;
      c.material.opacity = (this.width < this.height ? ease(p, 0.4, 0.8) : clamp(this.born - 0.6, 0, 1)) * (1 - ease(p, 4.7, 5.3)) * (1 - ease(p, 0.5, 0.95) * (1 - ease(p, 1.8, 2.2)));
      c.group.visible = c.material.opacity > 0.01;
    });
    this.moon.group.visible = night > 0.01;
    this.moon.group.position.y = lerp(3, 13, night);
    this.moon.halo.material.opacity = night * 0.5;
    (this.stars.material as PointsMaterial).opacity = night * 0.9;
    this.stars.visible = night > 0.01;

    // Orders leave all night
    if (p > 6.98 && p < 7.85 && !this.still) {
      this.stream += dt;
      if (this.stream > 0.42) {
        this.stream = 0;
        this.bags.throw(DOOR, true);
        this.onOrder();
      }
    }
    this.render();
  }

  // ---- The contact form's shop ---------------------------------------------------
  private closing: Shot = { from: 0, to: 1, target: [0.1, 1.95, 0], az: -22, el: 10, w: 7.4, h: 6, wide: [0.5, 0.53, 0.98, 0.94], tall: [0.5, 0.53, 0.98, 0.94] };

  finale(built: Built, dt: number, time: number) {
    if (this.born >= 0) this.born += dt;
    this.physics(dt);
    this.popTo({ sign: +built.sign, cloth: +built.cloth, door: +built.door, goods: +built.cloth }, dt);
    this.daylight(0.1, 0);
    const sway = this.still ? 0 : Math.sin(time * 0.35) * 5;
    this.aim(this.closing, this.closing, 0, sway, this.still ? 0 : 1.6);
    this.pose(0, built.open ? 1 : 0, built.open ? 0.5 : 0);
    this.shop.sets.forEach((set) => set.children.forEach((item, k) => (item.rotation.y = this.still ? 0 : Math.sin(time * 0.9 + k * 2) * 0.35)));
    this.street.root.visible = false;
    this.pin.visible = false;
    this.moon.group.visible = false;
    this.stars.visible = false;
    this.clouds.forEach((c) => (c.group.visible = false));
    this.patch.visible = true;
    this.patch.scale.set(1, 1, 1);
    this.render();
  }
}

export type { Group };
