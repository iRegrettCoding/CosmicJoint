/**
 * What the visitor has told us about their business. The name typed in the
 * opening goes on their star, under our work and into the contact form, so
 * the whole page is about their business. Kept for the visit only.
 */
export interface Shop {
  name: string;
  kind: string;
  /** True once they've said what they sell, rather than it being our default */
  picked: boolean;
}

const KEY = 'shop';
const shop: Shop = { name: '', kind: 'shop', picked: false };
try {
  Object.assign(shop, JSON.parse(sessionStorage.getItem(KEY) ?? '{}'));
} catch {}

type Listener = (shop: Shop, changed: Partial<Shop>) => void;
const listeners = new Set<Listener>();

export const getShop = () => shop;
export const shopName = () => shop.name.trim() || 'Your Business';

export function setShop(change: Partial<Shop>) {
  Object.assign(shop, change);
  try {
    sessionStorage.setItem(KEY, JSON.stringify(shop));
  } catch {}
  for (const l of listeners) l(shop, change);
}

/** Runs now and after every change. */
export function onShop(listener: Listener) {
  listeners.add(listener);
  listener(shop, shop);
}

/** Ties a text field to the shop's name, in both directions. */
export function bindName(input: HTMLInputElement) {
  input.addEventListener('input', () => setShop({ name: input.value }));
  onShop((s) => {
    if (input.value !== s.name && document.activeElement !== input) input.value = s.name;
  });
}
