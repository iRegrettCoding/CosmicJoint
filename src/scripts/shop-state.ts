/**
 * What the visitor has told us about their business. The name typed in the
 * opening goes on the 3D shop's sign, into the style lab and into the contact
 * form, so every part of the page is about their shop. Kept for the visit only.
 */
export interface Shop {
  name: string;
  kind: string;
  /** The design they chose in the styles section, if any */
  look: string;
  /** True once they've said what they sell, rather than it being our default */
  picked: boolean;
  /** True once they've played with the styles section (or closed its invitation) */
  tried: boolean;
}

const KEY = 'shop';
const shop: Shop = { name: '', kind: 'shop', look: '', picked: false, tried: false };
try {
  Object.assign(shop, JSON.parse(sessionStorage.getItem(KEY) ?? '{}'));
} catch {}

type Listener = (shop: Shop, changed: Partial<Shop>) => void;
const listeners = new Set<Listener>();

export const getShop = () => shop;
export const shopName = () => shop.name.trim() || 'Your Shop';
/**
 * The name as one to three lines. Small words stay with the next one, so an
 * "&" never sits on a line of its own.
 */
export function nameRows() {
  const rows: string[] = [];
  let carry = '';
  for (const word of shopName().split(/\s+/)) {
    if (word.length <= 1 || /^(and|the|of|by|la|le|el)$/i.test(word)) {
      carry += `${word} `;
    } else {
      rows.push(carry + word);
      carry = '';
    }
  }
  if (carry) rows.push((rows.pop() ?? '') + ` ${carry.trim()}`);
  return rows.length > 3 ? [rows[0], rows[1], rows.slice(2).join(' ')] : rows.map((r) => r.trim());
}
export const shopAddress = () => {
  // Letters and digits from any alphabet.
  const slug = shopName().toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  return `${slug || 'yourshop'}.com`;
};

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
