/**
 * ALL business details for the site live in this one file.
 * Edit the values below and every section updates.
 *
 * To reuse this site as a template for a client demo, copy the project and
 * change this file.
 *
 * Items marked [PLACEHOLDER] still need real details from the owner.
 */
import type { ImageMetadata } from 'astro';
import siyahiDesktop from '../assets/work/siyahi-desktop.webp';
import siyahiPhone from '../assets/work/siyahi-phone.webp';

// Founder photos: put the files in src/assets/ and import them here, e.g.
//   import founder1Photo from '../assets/founder-1.jpg';
// then set `photo: founder1Photo` on the founder below.
// Until a photo is set, the card shows the placeholder box with `photoLabel`.

export interface Founder {
  name: string;
  role: string;
  bio: string;
  photo?: ImageMetadata;
  /** Alt text for the photo, e.g. "Priya smiling at her desk" */
  photoAlt?: string;
  /** Text shown in the grey box until a photo is set */
  photoLabel?: string;
}

export interface Work {
  name: string;
  /** What kind of business it is */
  kind: string;
  /** One or two sentences on what the website does */
  line: string;
  features: string[];
  /** The live website. While it's empty, the section says "Going live soon". */
  url: string;
  /** Small print, e.g. to say that a project is a sample */
  note?: string;
  /** The website's main colour, for the light around its screens */
  glow: string;
  /** A screenshot on a computer, 1440×900 (larger is fine, same shape) */
  desktop: ImageMetadata;
  /** Another part of it on a phone, 390×720 */
  phone: ImageMetadata;
}

export interface Plan {
  name: string;
  blurb: string;
  /** Price in US dollars, e.g. '499'. Shown as "$499". Until it's a number, the tag says "Fixed quote". */
  price: string;
  features: string[];
  featured?: boolean;
}

export interface FaqItem {
  question: string;
  answer: string;
}

// ---------------------------------------------------------------------------
// Basics
// ---------------------------------------------------------------------------
const name = 'CosmicJoint';
/** Short slogan, shown under the name in the header. */
const tagline = 'Build. Grow. Sell.';
const city = 'Kolkata';
const country = 'India';
/** City and country together, e.g. in "based in Kolkata, India" */
const location = `${city}, ${country}`;

/** How the number is shown on the page, e.g. '+1 555 123 4567' */
const phoneDisplay = '+91 70474 55114';

/**
 * WhatsApp number for https://wa.me/<number>: digits only, international
 * format, no '+', spaces or dashes (e.g. '15551234567').
 * While empty, WhatsApp buttons scroll to the contact form instead.
 */
const whatsappNumber = '917047455114';

const email = 'souradipmaiti6@gmail.com';

/** Pre-filled message when someone taps a WhatsApp button. */
const whatsappMessage = `Hi ${name}, I'd like a free demo website for my business.`;

export const site = {
  name,
  tagline,
  city,
  country,
  location,
  phoneDisplay,
  whatsappNumber,
  email,

  /** Link used by every WhatsApp button. */
  whatsappUrl: whatsappNumber
    ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(whatsappMessage)}`
    : '#contact',

  /** Phone link for tap-to-call. */
  phoneUrl: whatsappNumber ? `tel:+${whatsappNumber}` : undefined,

  // -------------------------------------------------------------------------
  // SEO
  // -------------------------------------------------------------------------
  seo: {
    title: `${name} — Websites built to sell`,
    description:
      'We design and build websites that turn visitors into orders, bookings and enquiries. You see a working demo first, and pay nothing until you like it.',
    /** Social share image in /public */
    ogImage: '/og-image.png',
    ogImageAlt: `${name} — Outshine the galaxy. Your business is a star, and we build the website that makes it shine the brightest.`,
  },

  // -------------------------------------------------------------------------
  // Contact form (Web3Forms — https://web3forms.com)
  // Get a free access key by entering the studio's email on web3forms.com,
  // then paste it here. Submissions are emailed to that address.
  // The access key is meant to be public, so it's safe to keep it here.
  // -------------------------------------------------------------------------
  form: {
    endpoint: 'https://api.web3forms.com/submit',
    accessKey: 'YOUR_WEB3FORMS_ACCESS_KEY', // [PLACEHOLDER]
    subject: `New free demo request — ${name}`,
  },

  // -------------------------------------------------------------------------
  // Our work (websites we've built, newest first)
  // -------------------------------------------------------------------------
  works: [
    {
      name: 'Siyahi',
      kind: 'Tattoo and piercing studio',
      line: 'Dark, photo-led and sure of itself. Visitors price their own tattoo by size and style, then book it on WhatsApp.',
      features: ['Live price calculator', 'Sideways gallery', 'WhatsApp booking'],
      url: '', // [PLACEHOLDER] paste the link here once it's online
      note: "A sample project: the studio is made up, the website isn't.",
      glow: '#7d1a20',
      desktop: siyahiDesktop,
      phone: siyahiPhone,
    },
  ] satisfies Work[] as Work[],

  // -------------------------------------------------------------------------
  // Pricing (US dollars)
  // -------------------------------------------------------------------------
  plans: [
    {
      name: 'Starter',
      blurb: 'One page that says what you do and gets people in touch.',
      price: '[PRICE]', // [PLACEHOLDER]
      features: [
        '1-page mobile website',
        'Call, WhatsApp & map buttons',
        'Google Maps link',
        '1 round of changes',
      ],
    },
    {
      name: 'Business',
      blurb: 'A full site for a business that lives on enquiries and bookings.',
      price: '[PRICE]', // [PLACEHOLDER]
      featured: true,
      features: [
        'Up to 5 pages',
        'Photo gallery & services list',
        'Enquiry or booking form',
        'Google Business Profile setup',
        '3 rounds of changes',
      ],
    },
    {
      name: 'Store',
      blurb: 'For shops and brands with products to show and sell.',
      price: '[PRICE]', // [PLACEHOLDER]
      features: [
        'Everything in Business',
        'Product catalogue with prices',
        'Order on WhatsApp buttons',
        'Offers & new-arrivals section',
      ],
    },
  ] satisfies Plan[],

  // -------------------------------------------------------------------------
  // Founders (About section + promise sign-off)
  // -------------------------------------------------------------------------
  founders: [
    {
      name: 'Souradip Maiti',
      role: 'Founder · Design & Development',
      bio: 'B.Tech graduate in Computer Science & Engineering with hands-on experience as an app development intern. Designs and builds every site: fast, mobile-first and made to sell.',
      photoLabel: "Souradip's photo", // [PLACEHOLDER] photo to come
    },
    {
      name: 'Zeeshan Ali',
      role: 'Co-founder · Client Relations & Development',
      bio: 'Freelance web developer who has built and delivered dozens of websites for clients, with a computer science background focused on cybersecurity.',
      photoLabel: "Zeeshan's photo", // [PLACEHOLDER] photo to come
    },
  ] as Founder[],

  /** Sign-off under "Our promise" */
  founderNames: 'Souradip & Zeeshan',

  // -------------------------------------------------------------------------
  // FAQ
  // -------------------------------------------------------------------------
  faq: [
    {
      question: 'I got a message from you. Is this genuine?',
      answer: `Yes. We're a small, founder-run studio based in ${location}. Call or WhatsApp us on ${phoneDisplay} and you'll speak to one of the founders.`,
    },
    {
      question: "Is the demo really free? What's the catch?",
      answer:
        "No catch. We build it at our own cost because seeing it is the easiest way for you to decide. If you don't want it, you pay nothing.",
    },
    {
      question: 'I already have Instagram or Facebook. Why a website?',
      answer:
        "Keep them! A website ties your social pages together, shows up on Google, and is the one place online that's fully yours.",
    },
    {
      question: 'How much does a website cost?',
      answer:
        "It depends on what you need — see our three plans above. You'll get a fixed price before any work begins.",
    },
    {
      question: 'How long does it take?',
      answer:
        'Your free demo is usually ready in 2–3 days. Most sites go live within about a week of approval.',
    },
    {
      question: "I'm not good with technology. Is that a problem?",
      answer:
        'Not at all. We handle everything — you just send us photos and details, and we take care of the rest.',
    },
    {
      question: 'Can I make changes later?',
      answer: "Yes. Message us with new prices, photos or offers and we'll update your site.",
    },
  ] satisfies FaqItem[],

  /** Copyright year in the footers (fixed, so it never depends on the build computer's clock) */
  year: 2026,
};
