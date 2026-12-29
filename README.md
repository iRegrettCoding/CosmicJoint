# CosmicJoint

The website of CosmicJoint, a small web studio in Kolkata, India. We build websites for small businesses anywhere in the world, and the first demo is free.

The idea of the site: your business is a star. It opens on a galaxy, flies into one star and tells its life as you scroll, from dust to black hole. Type a business name at the start and it appears on the star.

![The opening on a computer: a galaxy with the headline Outshine the galaxy](docs/desktop.jpg)

<img src="docs/phone.jpg" alt="The opening, the star and our work on a phone" width="640">

## Run it on your computer

You need [Node.js](https://nodejs.org) 22.23.4 or newer, and [Git](https://git-scm.com). Check your version with `node -v`.

1. Download the project.

   ```
   git clone https://github.com/iRegrettCoding/CosmicJoint.git
   cd CosmicJoint
   ```

2. Install what it needs. This is only required the first time.

   ```
   npm install
   ```

3. Start it.

   ```
   npm run dev
   ```

4. Open <http://localhost:4321>. The page updates by itself when you save a file. Press `Ctrl + C` in the terminal to stop.

There are no accounts, keys or settings to fill in first.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Runs the site while you work on it |
| `npm run check` | Looks for TypeScript errors |
| `npm run build` | Makes the finished site in `dist/` |
| `npm run preview` | Shows the finished site at <http://localhost:4321>. Run `npm run build` first |

To judge speed, use `build` and then `preview`. The `dev` version is always slower.

## Change the content

Most of it is in one file, `src/data/site.ts`: name, city, WhatsApp number, email, prices, founders, projects, and questions and answers.

| To change | Go to |
|---|---|
| Business details, prices, FAQ | `src/data/site.ts` |
| The headline and the star's story | `src/components/Film.astro` |
| Colours and fonts | `src/styles/global.css` |
| Any other wording | The section's own file in `src/components` |
| The web address, used by search engines and link previews | `astro.config.mjs` and `public/robots.txt` |

### Add a project to "Our work"

1. Put two screenshots in `src/assets/work`: one from a computer (1440 × 900) and one from a phone (390 × 720). Larger is fine if the shape is the same.
2. Import them at the top of `src/data/site.ts` and add an entry to `works`, like the one that's there.
3. Fill in `url` when the project is online. While it's empty, the page says "Going live soon".

### Contact form

The form opens WhatsApp with everything filled in. To get enquiries by email instead, create a free key at [Web3Forms](https://web3forms.com) and paste it into `accessKey` in `src/data/site.ts`.

## Put it online with Cloudflare

1. In the Cloudflare dashboard, open **Workers & Pages** and create a new application from this GitHub repository.
2. Set the build command to `npm run build` and the deploy command to `npx wrangler deploy`.
3. Deploy. Every push to `main` then updates the site.

The `name` in `wrangler.jsonc` must match the project's name in Cloudflare.

## What it is built with

| Part | Used |
|---|---|
| Framework | [Astro](https://astro.build) 7, static output |
| Language | TypeScript |
| Styling | Tailwind CSS 4 and plain CSS |
| Space scenes | WebGL2, written for this site, with no 3D library |
| Hosting | Cloudflare |

```
src/
  components/        Page sections
  data/              Content
  layouts/           Page shell, search and sharing details
  pages/             The page itself
  scripts/           Scrolling, stretching type, shared state
  scripts/cosmos/    The space scenes: camera, story and shaders
  styles/            Colours, fonts and global styles
  assets/            Logo font and project screenshots
brand/               Logo files
public/              Icons and the sharing image
```

The space scenes need a browser with WebGL2, which all current ones have. Without it, visitors get the same page with no moving sky. Visitors who ask their device for less motion get a still version.

`index.html` in the main folder is an early design, kept for reference. The site doesn't use it.

## Credits

[Archivo](https://github.com/Omnibus-Type/Archivo) and [Unbounded](https://github.com/w3f/unbounded) are used under the SIL Open Font License. The sample photos in the Siyahi screenshots are from [Unsplash](https://unsplash.com/license).

Made by Souradip Maiti and Zeeshan Ali.
