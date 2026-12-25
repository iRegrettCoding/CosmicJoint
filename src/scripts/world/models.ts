/**
 * The street, built from simple shapes in code (no model files to download).
 * Sizes are in metres-ish: the visitor's shop is about 4 wide and 3.6 tall,
 * its front faces +z, and the pavement's top is y = 0.
 */
import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CapsuleGeometry,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  LatheGeometry,
  Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Shape,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  Vector2,
  type CanvasTexture,
  type ColorRepresentation,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { drawBar, drawButton, drawGlow, drawSign, drawTag, paint } from './textures';

export const C = {
  blue: '#2563EB',
  deep: '#1D4ED8',
  navy: '#0F172A',
  white: '#FFFFFF',
  ice: '#DCE7FF',
  blush: '#FFB3DA',
  mint: '#BFF3D2',
  forest: '#0C4A28',
  leaf: '#1F9D55',
  sun: '#FFC94D',
  clay: '#F26B4A',
  warm: '#FFE2A8',
};

const cache = new Map<string, MeshStandardMaterial>();
/** Matt paint. Shared, so the whole street uses a couple of dozen materials. */
export const matt = (color: string) => {
  let m = cache.get(color);
  if (!m) cache.set(color, (m = new MeshStandardMaterial({ color, roughness: 0.82 })));
  return m;
};

export function mesh(geometry: BufferGeometry, material: Material | string, x = 0, y = 0, z = 0) {
  const m = new Mesh(geometry, typeof material === 'string' ? matt(material) : material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/**
 * Joins everything in a group that never moves on its own: one mesh per paint
 * instead of dozens, which is what keeps phones smooth. `keep` lists the parts
 * that do move.
 */
export function bake<T extends Object3D>(group: T, keep: Object3D[] = []) {
  group.updateMatrixWorld(true);
  const home = new Matrix4().copy(group.matrixWorld).invert();
  const sets = new Map<Material, { shapes: BufferGeometry[]; shadow: boolean }>();
  const old: Mesh[] = [];
  const visit = (o: Object3D) => {
    if (keep.includes(o)) return;
    if (o instanceof Mesh) {
      const material = o.material as MeshStandardMaterial;
      const g: BufferGeometry = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      if (!material.map) g.deleteAttribute('uv');
      g.applyMatrix4(new Matrix4().multiplyMatrices(home, o.matrixWorld));
      const set = sets.get(material) ?? { shapes: [], shadow: o.castShadow };
      set.shapes.push(g);
      sets.set(material, set);
      old.push(o);
    }
    o.children.forEach(visit);
  };
  group.children.forEach(visit);
  for (const o of old) o.parent?.remove(o);
  for (const [material, { shapes, shadow }] of sets) {
    const m = mesh(mergeGeometries(shapes), material);
    m.castShadow = shadow;
    m.receiveShadow = shadow;
    group.add(m);
  }
  return group;
}

const box = (w: number, h: number, d: number, r = 0.05) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));

/** Striped cloth: curves out from the wall and ends in scallops. Hangs from y = 0, z = 0. */
export function awning(width: number, out: number, drop: number, stripes: number, a: string, b: string) {
  const group = new Group();
  const sw = width / stripes;
  const sets: BufferGeometry[][] = [[], []];
  const seg = 9;
  for (let i = 0; i < stripes; i++) {
    const x0 = -width / 2 + i * sw;
    const pos: number[] = [];
    const index: number[] = [];
    const rows: [number, number][] = [];
    for (let k = 0; k <= seg; k++) {
      const t = (k / seg) * Math.PI * 0.5;
      rows.push([-drop * (1 - Math.cos(t)), out * Math.sin(t)]);
    }
    for (const [y, z] of rows) pos.push(x0, y, z, x0 + sw, y, z);
    for (let k = 0; k < seg; k++) {
      const n = k * 2;
      index.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
    }
    // The scallop
    const at = pos.length / 3;
    pos.push(x0 + sw / 2, -drop - 0.07, out);
    const arc = 10;
    pos.push(x0, -drop, out, x0, -drop - 0.07, out);
    for (let k = 1; k < arc; k++) {
      const t = Math.PI * (1 + k / arc);
      pos.push(x0 + sw / 2 + (Math.cos(t) * sw) / 2, -drop - 0.07 + (Math.sin(t) * sw) / 2, out);
    }
    pos.push(x0 + sw, -drop - 0.07, out, x0 + sw, -drop, out);
    const count = pos.length / 3 - at - 1;
    for (let k = 1; k <= count; k++) index.push(at, at + k, at + (k % count) + 1);
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    sets[i % 2].push(g);
  }
  sets.forEach((set, i) => {
    const material = new MeshStandardMaterial({ color: i ? b : a, roughness: 0.9, side: DoubleSide });
    group.add(mesh(mergeGeometries(set), material));
  });
  return group;
}

/** A price tag: cut corners, a hole, the offer on both sides. Hangs from its hole at 0,0. */
export function priceTag() {
  const w = 0.74;
  const h = 1.02;
  const s = new Shape();
  s.moveTo(-w * 0.26, 0.11);
  s.lineTo(w * 0.26, 0.11);
  s.lineTo(w / 2, -0.07);
  s.lineTo(w / 2, 0.11 - h);
  s.lineTo(-w / 2, 0.11 - h);
  s.lineTo(-w / 2, -0.07);
  s.closePath();
  const group = new Group();
  const body = mesh(new ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: false }), C.blush, 0, 0, -0.0175);
  const face = new PlaneGeometry(w * 0.96, w * 0.96);
  const print = new MeshStandardMaterial({ map: paint(384, 512, drawTag), roughness: 0.8 });
  // The print covers the lower part of the tag, so crop the drawing to match.
  const uv = face.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 0.76);
  const front = mesh(face, print, 0, 0.11 - h + w * 0.49, 0.0185);
  const back = mesh(face, print, 0, 0.11 - h + w * 0.49, -0.0185);
  back.rotation.y = Math.PI;
  const ring = mesh(new TorusGeometry(0.045, 0.016, 8, 20), C.white, 0, 0, 0.02);
  group.add(body, front, back, ring);
  return group;
}

function plant(size = 1, pot = C.blue as string) {
  const g = new Group();
  g.add(mesh(new CylinderGeometry(0.24, 0.18, 0.36, 20), pot, 0, 0.18, 0));
  const leaves = mesh(new IcosahedronGeometry(0.36, 2), C.leaf, 0, 0.66, 0);
  leaves.scale.y = 1.15;
  g.add(leaves);
  bake(g);
  g.scale.setScalar(size);
  return g;
}

/** What's in the window, three things for each kind of business. */
function goods(kind: string) {
  const g = new Group();
  const add = (x: number, ...parts: Mesh[]) => {
    const item = new Group();
    item.position.set(x, 0, 0);
    item.add(...parts);
    bake(item);
    g.add(item);
  };
  const flat = (shape: Shape, color: string, y: number) => {
    const m = mesh(new ExtrudeGeometry(shape, { depth: 0.09, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 }), color, 0, y, -0.045);
    return m;
  };
  if (kind === 'food') {
    add(
      -0.62,
      mesh(new CylinderGeometry(0.06, 0.16, 0.2, 20), C.white, 0, 0.1),
      mesh(new CylinderGeometry(0.3, 0.3, 0.03, 32), C.white, 0, 0.21),
      mesh(new CylinderGeometry(0.23, 0.23, 0.2, 32), C.blush, 0, 0.33),
      mesh(new CylinderGeometry(0.15, 0.15, 0.16, 32), C.white, 0, 0.51),
      mesh(new SphereGeometry(0.05, 16, 12), C.clay, 0, 0.63),
    );
    const cup = mesh(new TorusGeometry(0.09, 0.028, 8, 20), C.blue, 0.18, 0.2);
    add(0.06, mesh(new CylinderGeometry(0.17, 0.12, 0.3, 24), C.blue, 0, 0.16), cup);
    const loaf = mesh(new CapsuleGeometry(0.13, 0.32, 6, 16), '#D98E4A', 0, 0.14);
    loaf.rotation.z = Math.PI / 2;
    const loaf2 = loaf.clone();
    loaf2.position.set(0.03, 0.37, -0.02);
    add(0.7, loaf, loaf2);
  } else if (kind === 'beauty') {
    add(
      -0.62,
      mesh(new CylinderGeometry(0.15, 0.15, 0.46, 24), C.mint, 0, 0.23),
      mesh(new CylinderGeometry(0.05, 0.05, 0.12, 16), C.navy, 0, 0.52),
      mesh(box(0.2, 0.06, 0.09), C.navy, 0.05, 0.6),
    );
    const mirror = mesh(new CylinderGeometry(0.27, 0.27, 0.04, 40), C.blush, 0, 0.55);
    mirror.rotation.x = Math.PI / 2;
    const glass = mesh(new CylinderGeometry(0.22, 0.22, 0.05, 40), C.ice, 0, 0.55, 0.005);
    glass.rotation.x = Math.PI / 2;
    add(0.06, mesh(new CylinderGeometry(0.14, 0.16, 0.05, 24), C.navy, 0, 0.025), mesh(new CylinderGeometry(0.025, 0.025, 0.3, 10), C.navy, 0, 0.17), mirror, glass);
    add(0.68, mesh(new CylinderGeometry(0.17, 0.17, 0.2, 28), C.white, 0, 0.1), mesh(new CylinderGeometry(0.18, 0.18, 0.09, 28), C.clay, 0, 0.24));
  } else if (kind === 'services') {
    add(-0.6, mesh(box(0.5, 0.32, 0.24), C.clay, 0, 0.16), mesh(new TorusGeometry(0.11, 0.025, 8, 20, Math.PI), C.navy, 0, 0.32));
    const roller = mesh(new CylinderGeometry(0.09, 0.09, 0.36, 20), C.blue, 0, 0.66);
    roller.rotation.z = Math.PI / 2;
    add(0.08, mesh(new CylinderGeometry(0.03, 0.03, 0.5, 10), C.navy, 0, 0.33), roller);
    add(0.68, mesh(new CylinderGeometry(0.17, 0.15, 0.32, 24), C.white, 0, 0.16), mesh(new CylinderGeometry(0.15, 0.15, 0.04, 24), C.blush, 0, 0.31));
  } else {
    // A shirt, a lamp and a bag
    const shirt = new Shape();
    shirt.moveTo(-0.11, 0.56);
    shirt.quadraticCurveTo(0, 0.47, 0.11, 0.56);
    [[0.3, 0.46], [0.36, 0.26], [0.23, 0.22], [0.21, 0.3], [0.21, -0.06], [-0.21, -0.06], [-0.21, 0.3], [-0.23, 0.22], [-0.36, 0.26], [-0.3, 0.46]].forEach(([x, y]) => shirt.lineTo(x, y));
    shirt.closePath();
    add(-0.62, mesh(new CylinderGeometry(0.02, 0.02, 0.4, 8), C.navy, 0, 0.18), mesh(new CylinderGeometry(0.14, 0.14, 0.03, 20), C.navy, 0, 0.015), flat(shirt, C.leaf, 0.24));
    add(
      0.06,
      mesh(new CylinderGeometry(0.13, 0.15, 0.04, 24), C.navy, 0, 0.02),
      mesh(new SphereGeometry(0.13, 24, 16), C.blue, 0, 0.16),
      mesh(new CylinderGeometry(0.02, 0.02, 0.2, 8), C.navy, 0, 0.36),
      mesh(new CylinderGeometry(0.13, 0.25, 0.27, 28, 1, true), new MeshStandardMaterial({ color: C.sun, side: DoubleSide, emissive: C.sun, emissiveIntensity: 0.25 }), 0, 0.55),
    );
    const bag = mesh(bagGeometry(), C.clay, 0, 0);
    bag.scale.setScalar(0.85);
    add(0.7, bag);
  }
  g.name = kind;
  return g;
}

/** A paper shopping bag with two handles, standing on y = 0. */
export function bagGeometry() {
  const body = new BoxGeometry(0.46, 0.56, 0.24, 1, 1, 1).toNonIndexed();
  body.translate(0, 0.28, 0);
  const p = body.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.3) p.setX(i, p.getX(i) * 1.08);
  body.computeVertexNormals();
  const handles = [0.09, -0.09].map((z) => {
    const h = new TorusGeometry(0.1, 0.014, 6, 14, Math.PI).toNonIndexed();
    h.translate(0, 0.55, z);
    return h;
  });
  return mergeGeometries([body, ...handles]);
}

/** Roller shutter: slats, hung from its top edge so scale.y rolls it down. */
function shutter(w: number, h: number, color: string) {
  const g = new Group();
  const n = Math.round(h / 0.13);
  const slats = Array.from({ length: n }, (_, i) => {
    const s = new BoxGeometry(w, (h / n) * 0.86, 0.05);
    s.translate(0, -(i + 0.5) * (h / n), 0);
    return s;
  });
  g.add(mesh(mergeGeometries(slats), color), mesh(new PlaneGeometry(w, h), '#7D8CAB', 0, -h / 2, -0.005));
  return g;
}

const glowTexture = { current: null as CanvasTexture | null };
export function glow(color: ColorRepresentation, size: number, x: number, y: number, z: number) {
  glowTexture.current ??= paint(128, 128, drawGlow);
  const s = new Sprite(new SpriteMaterial({ map: glowTexture.current, color, blending: AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
  s.scale.setScalar(size);
  s.position.set(x, y, z);
  return s;
}

/** The visitor's shop. Every part that moves is returned by name. */
export function buildShop() {
  const root = new Group();
  const deep = new Group(); // everything that gets flattened when the shop turns into a web page
  root.add(deep);
  const D = 1.45; // front wall

  const plinth = mesh(box(4.5, 0.24, 3.3), C.navy, 0, 0.12, 0);
  const wall = mesh(box(4.2, 3.55, 2.9, 0.08), C.white, 0, 0.2 + 1.775, 0);
  const roof = new Group();
  roof.add(mesh(box(4.56, 0.26, 3.26), C.blue, 0, 3.83, 0), mesh(box(1, 0.5, 0.7), C.blue, -1.1, 4.15, -0.6), mesh(new CylinderGeometry(0.14, 0.14, 0.4, 20), C.navy, 1.2, 4.1, -0.7));
  bake(roof);
  deep.add(plinth, wall, roof);

  // Sign, with two little lamps over it
  const signTexture = paint(1536, 300, drawSign('Your Shop'));
  const sign = new Group();
  sign.position.set(0, 3.17, D + 0.1);
  const signFace = new MeshStandardMaterial({ map: signTexture, roughness: 0.6, emissive: '#ffffff', emissiveMap: signTexture, emissiveIntensity: 0 });
  sign.add(mesh(box(3.94, 0.84, 0.16), C.navy), mesh(new PlaneGeometry(3.8, 0.742), signFace, 0, 0, 0.1));
  deep.add(sign);

  const cloth = awning(4.3, 0.92, 0.5, 11, C.blue, C.white);
  cloth.position.set(0, 2.68, D);
  deep.add(cloth);

  // Bay window
  const bay = new Group();
  bay.position.set(-0.78, 0, D);
  const W = 2.24;
  const inside = new MeshStandardMaterial({ color: C.blush, roughness: 0.9, emissive: C.blush, emissiveIntensity: 0.12 });
  const back = mesh(new PlaneGeometry(W - 0.1, 1.5), inside, 0, 1.33, 0.012);
  const pane = mesh(new PlaneGeometry(W - 0.12, 1.42), new MeshStandardMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.1, roughness: 0.05, metalness: 0.1 }), 0, 1.33, 0.52);
  pane.castShadow = false;
  const post = (x: number) => mesh(box(0.1, 1.62, 0.56, 0.02), C.navy, x, 1.33, 0.28);
  bay.add(
    back,
    mesh(box(W + 0.12, 0.62, 0.62, 0.03), C.blue, 0, 0.29, 0.29),
    mesh(box(W + 0.12, 0.09, 0.64, 0.02), C.navy, 0, 2.13, 0.3),
    post(-W / 2),
    post(W / 2),
    pane,
  );
  const shelf = new Group();
  shelf.position.set(0, 0.61, 0.28);
  const sets = ['shop', 'food', 'beauty', 'services'].map(goods);
  shelf.add(...sets);
  bay.add(shelf);
  const windowGlow = glow(C.warm, 5, 0, 1.3, 0.9);
  bay.add(windowGlow);
  bake(bay, [shelf, windowGlow, pane]);
  deep.add(bay);

  // Door, hinged on its left edge
  const doorway = mesh(new PlaneGeometry(1.06, 2.1), new MeshStandardMaterial({ color: C.warm, emissive: C.warm, emissiveIntensity: 0.35 }), 1.33, 1.28, D + 0.006);
  const hinge = new Group();
  hinge.position.set(0.8, 0.23, D + 0.05);
  const doorGlass = new MeshStandardMaterial({ color: '#9CC2FF', roughness: 0.15, emissive: C.warm, emissiveIntensity: 0 });
  hinge.add(
    mesh(box(1.06, 2.1, 0.08, 0.02), C.blue, 0.53, 1.05, 0),
    mesh(box(0.74, 1.2, 0.1, 0.02), doorGlass, 0.53, 1.32, 0),
    mesh(new CapsuleGeometry(0.03, 0.26, 4, 10), C.sun, 0.92, 1.0, 0.09),
  );
  bake(hinge);
  const mat = mesh(box(1.1, 0.05, 0.5, 0.02), C.clay, 1.33, 0.03, D + 0.62);
  const step = mesh(box(1.3, 0.13, 0.42, 0.03), C.ice, 1.33, 0.065, D + 0.32);
  deep.add(doorway, hinge, step, mat);

  // The offer, swinging from a bracket on the corner
  const bracket = new Group();
  bracket.position.set(2.1, 2.46, D - 0.25);
  const arm = mesh(new CylinderGeometry(0.028, 0.028, 0.9, 10), C.navy, 0.45, 0, 0);
  arm.rotation.z = Math.PI / 2;
  const tag = new Group();
  tag.position.set(0.62, 0, 0);
  const cord = mesh(new CylinderGeometry(0.01, 0.01, 0.22, 6), C.navy, 0, -0.11, 0);
  const card = priceTag();
  card.position.y = -0.26;
  tag.add(cord, card);
  bracket.add(arm, tag);
  root.add(bracket);

  const plants = [plant(1.05), plant(0.8, C.clay)];
  plants[0].position.set(2.35, 0, D + 0.5);
  plants[1].position.set(-2.4, 0, D + 0.35);
  root.add(...plants);

  // The same shop as a web page: browser bar, white page, a button where the door was
  const page = new Group();
  page.position.z = 0;
  const barTexture = paint(1536, 144, drawBar('yourshop.com'));
  const bar = mesh(new PlaneGeometry(4.86, 0.455), new MeshBasicMaterial({ map: barTexture }), 0, 4.12, 0.075);
  const sheet = mesh(box(4.86, 4.2, 0.1, 0.02), new MeshBasicMaterial({ color: '#FFFFFF' }), 0, 2.02, 0);
  const lip = mesh(box(4.86, 0.46, 0.14, 0.04), C.navy, 0, 4.12, 0);
  const button = mesh(new PlaneGeometry(1.36, 0.46), new MeshBasicMaterial({ map: paint(544, 184, drawButton('Shop now')) }), 1.33, 0.86, 0.3);
  const lines = new Group();
  [1.3, 1.12, 0.8].forEach((w, i) => lines.add(mesh(new PlaneGeometry(w, 0.1), new MeshBasicMaterial({ color: '#B9C6DF' }), 1.33 - (1.36 - w) / 2, 1.86 - i * 0.2, 0.3)));
  page.add(sheet, lip, bar, button, lines);
  page.visible = false;
  root.add(page);

  return { root, deep, plinth, wall, roof, sign, signTexture, signFace, cloth, bay, inside, sets, windowGlow, hinge, doorway, doorGlass, step, mat, bracket, tag, plants, page, button, lines, barTexture, D };
}
export type ShopModel = ReturnType<typeof buildShop>;

const NEIGHBOURS = [
  { name: 'Bakery', x: -4.75, w: 3.9, floors: 2, wall: C.blush, trim: C.clay, a: C.clay, b: C.white },
  { name: 'Books', x: 4.75, w: 3.7, floors: 3, wall: C.mint, trim: C.forest, a: C.forest, b: C.mint },
  { name: 'Flowers', x: 9, w: 4, floors: 1, wall: '#FFE7B0', trim: C.clay, a: C.white, b: C.blush },
  { name: 'Tailor', x: -9.1, w: 4, floors: 3, wall: '#9DB8FF', trim: C.navy, a: C.navy, b: C.white },
  { name: 'Café', x: 13.3, w: 3.8, floors: 2, wall: C.white, trim: C.blue, a: C.sun, b: C.white },
  { name: 'Repairs', x: -13.4, w: 3.8, floors: 2, wall: '#F6C9A8', trim: C.forest, a: C.forest, b: C.white },
];

/** One of the other shops. Its shutter comes down in the evening. */
function neighbour(n: (typeof NEIGHBOURS)[number], at: number, lit: Material, dark: Material, cosy: Material) {
  const g = new Group();
  const h = 2.9 + (n.floors - 1) * 1.75;
  g.position.set(n.x, 0, 0);
  g.add(mesh(box(n.w, h, 2.9, 0.08), n.wall, 0, h / 2, 0), mesh(box(n.w + 0.24, 0.24, 3.1), n.trim, 0, h + 0.08, 0));
  const sign = mesh(new PlaneGeometry(n.w * 0.84, 0.54), new MeshStandardMaterial({ map: paint(768, 128, drawSign(n.name, n.trim, '#FFFFFF')), roughness: 0.8 }), 0, 2.55, 1.462);
  g.add(sign);
  const cloth = awning(n.w * 0.94, 0.72, 0.4, 9, n.a, n.b);
  cloth.position.set(0, 2.24, 1.45);
  g.add(cloth);
  const shop = mesh(new PlaneGeometry(n.w * 0.86, 1.72), lit, 0, 0.98, 1.456);
  const roll = shutter(n.w * 0.88, 1.8, '#A9B7D2');
  roll.position.set(0, 1.9, 1.5);
  roll.scale.y = 0.02;
  g.add(shop, roll, mesh(box(n.w * 0.9, 0.18, 0.12, 0.02), n.trim, 0, 0.09, 1.5));
  let count = 0;
  for (let f = 1; f < n.floors; f++) {
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * n.w * 0.3;
      const y = 2.05 + f * 1.68;
      // A few people live above the shops: their windows light up at night
      const home = (at * 3 + count++ * 2) % 5 === 1;
      const pane = mesh(new PlaneGeometry(0.62, 0.92), home ? cosy : dark, x, y, 1.458);
      g.add(pane, mesh(box(0.78, 0.08, 0.14, 0.02), n.trim, x, y - 0.52, 1.5));
    }
  }
  bake(g, [roll]);
  return { group: g, roll };
}

function lamp(x: number) {
  const g = new Group();
  g.position.set(x, 0, 3.05);
  g.add(mesh(new CylinderGeometry(0.05, 0.08, 3, 12), C.navy, 0, 1.5, 0), mesh(new CylinderGeometry(0.16, 0.2, 0.12, 16), C.navy, 0, 0.06, 0));
  const bulb = new MeshStandardMaterial({ color: '#FFF3D6', emissive: C.warm, emissiveIntensity: 0 });
  g.add(mesh(new SphereGeometry(0.2, 20, 14), bulb, 0, 3.12, 0));
  bake(g);
  const halo = glow(C.warm, 3.4, 0, 3.12, 0.1);
  g.add(halo);
  return { group: g, bulb, halo };
}

export function buildStreet() {
  const root = new Group();
  const lit = new MeshStandardMaterial({ color: '#FFF1CF', emissive: C.warm, emissiveIntensity: 0.25, roughness: 0.9 });
  const dark = new MeshStandardMaterial({ color: '#7F9BE0', roughness: 0.4 });
  const cosy = new MeshStandardMaterial({ color: '#7F9BE0', emissive: C.warm, emissiveIntensity: 0, roughness: 0.6 });

  const slab = mesh(box(33, 0.34, 7.4, 0.12), C.ice, 0, -0.17, 1.9);
  const road = mesh(box(33, 0.36, 3.6, 0.1), '#33415F', 0, -0.24, 5.6);
  const dashes = new Group();
  for (let i = -7; i <= 7; i++) dashes.add(mesh(new BoxGeometry(1.1, 0.02, 0.12), C.white, i * 2.1, -0.055, 5.75));
  const ground = new Group();
  ground.add(slab, road, dashes);

  bake(ground);
  const shops = NEIGHBOURS.map((n, i) => neighbour(n, i, lit, dark, cosy));
  const lamps = [-7, 7, -14.2, 14.2].map(lamp);
  const trees = [-11.2, -6.9, 6.9, 11.3].map((x, i) => {
    const t = new Group();
    t.position.set(x, 0, 2.7);
    t.add(mesh(new CylinderGeometry(0.08, 0.11, 1.3, 10), '#7A4A2B', 0, 0.65, 0));
    const crown = mesh(new IcosahedronGeometry(0.78, 2), i % 2 ? '#2BB673' : C.leaf, 0, 1.85, 0);
    crown.scale.y = 1.18;
    t.add(crown);
    return t;
  });

  root.add(ground, ...shops.map((s) => s.group), ...lamps.map((l) => l.group), ...trees);
  return { root, ground, shops, lamps, trees, lit, cosy };
}
export type StreetModel = ReturnType<typeof buildStreet>;

/** The round patch of pavement the shop stands on at the start. */
export const island = () => mesh(new CylinderGeometry(3.75, 3.75, 0.34, 72), C.ice, 0, -0.17, 0.35);

/** A map pin, its point at 0,0. */
export function mapPin() {
  // A point that widens into a ball
  const profile = [new Vector2(0, 0)];
  for (let i = 0; i <= 26; i++) {
    const a = -0.55 + (i / 26) * (Math.PI / 2 + 0.55);
    profile.push(new Vector2(Math.cos(a) * 0.72, 1.62 + Math.sin(a) * 0.72));
  }
  const g = new Group();
  g.add(mesh(new LatheGeometry(profile, 40), C.clay));
  const eye = mesh(new SphereGeometry(0.33, 28, 20), C.white, 0, 1.62, 0.6);
  eye.scale.z = 0.5;
  g.add(eye);
  return g;
}

export function cloud() {
  const g = new Group();
  const m = new MeshStandardMaterial({ color: '#FFFFFF', roughness: 1, transparent: true });
  [[0, 0, 0.62], [0.66, -0.1, 0.46], [-0.66, -0.12, 0.44], [0.24, 0.3, 0.42]].forEach(([x, y, r]) => {
    const puff = mesh(new SphereGeometry(r, 24, 16), m, x, y, 0);
    puff.castShadow = false;
    puff.receiveShadow = false;
    g.add(puff);
  });
  bake(g);
  return { group: g, material: m };
}

export function moon() {
  const g = new Group();
  const m = new MeshBasicMaterial({ color: '#FFF4D9' });
  g.add(mesh(new SphereGeometry(1.15, 40, 28), m));
  const halo = glow('#C9D8FF', 7.5, 0, 0, 0.2);
  g.add(halo);
  g.traverse((o) => ((o as Mesh).castShadow = false));
  return { group: g, halo };
}
