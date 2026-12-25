/** Everything with writing on it: drawn on a canvas in the site's own fonts. */
import { CanvasTexture, SRGBColorSpace } from 'three';

type Draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

export function paint(w: number, h: number, draw: Draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, w, h);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Repaints an existing texture in place. */
export function repaint(texture: CanvasTexture, draw: Draw) {
  const canvas = texture.image as HTMLCanvasElement;
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  draw(ctx, canvas.width, canvas.height);
  texture.needsUpdate = true;
}

const FONT = '"Archivo Variable", Archivo, sans-serif';
/** Canvas understands width keywords rather than percentages. */
const WIDTHS: CanvasFontStretch[] = ['expanded', 'semi-expanded', 'normal', 'semi-condensed', 'condensed', 'extra-condensed'];

/** One line of text, as wide a cut of the font as fits. */
function fitText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, box: number, size: number, weight = 800) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let s = size;
  for (;;) {
    ctx.font = `${weight} ${s}px ${FONT}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${-s * 0.03}px`;
    let fits = false;
    for (const width of WIDTHS) {
      if ('fontStretch' in ctx) ctx.fontStretch = width;
      if (ctx.measureText(text).width <= box) {
        fits = true;
        break;
      }
    }
    if (fits || s < 20) break;
    s *= 0.92;
  }
  ctx.fillText(text, x, y + s * 0.04, box);
}

export const drawSign =
  (name: string, bg = '#0F172A', ink = '#FFFFFF'): Draw =>
  (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = ink;
    fitText(ctx, name, w / 2, h / 2, w * 0.9, h * 0.68);
  };

export const drawTag: Draw = (ctx, w, h) => {
  ctx.fillStyle = '#FFB3DA';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#0F172A';
  fitText(ctx, '$0', w / 2, h * 0.5, w * 0.8, h * 0.44, 900);
  fitText(ctx, 'until you', w / 2, h * 0.76, w * 0.82, h * 0.125);
  fitText(ctx, 'like it', w / 2, h * 0.88, w * 0.82, h * 0.125);
};

/** The top of a browser window, with the shop's address in it. */
export const drawBar =
  (address: string): Draw =>
  (ctx, w, h) => {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, w, h);
    ['#FFB3DA', '#BFF3D2', '#FFFFFF'].forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(h * (0.6 + i * 0.52), h / 2, h * 0.16, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = '#26324D';
    ctx.beginPath();
    ctx.roundRect(w * 0.24, h * 0.18, w * 0.52, h * 0.64, h * 0.32);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    fitText(ctx, address, w / 2, h / 2, w * 0.46, h * 0.4, 600);
  };

export const drawButton =
  (label: string): Draw =>
  (ctx, w, h) => {
    ctx.fillStyle = '#2563EB';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#FFFFFF';
    fitText(ctx, label, w / 2, h / 2, w * 0.8, h * 0.42, 700);
  };

/** Soft round glow for lamps, the moon and the lit window. */
export const drawGlow: Draw = (ctx, w, h) => {
  const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,.42)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
};
