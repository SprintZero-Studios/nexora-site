# Nexora

Marketing site for Nexora, the night shift for your busywork. Three pages: home, pricing and customers, plus a 404.

The page is built around one idea: you clock out at 18:00, Nexora works the night, and you are back at 09:00. The hero is a single continuous shot from sunset to sunrise that you can scrub, and the rest of the page moves through the night hour by hour.

## Stack

- Vite, multi-page, plain HTML, CSS and JavaScript. No UI or design library.
- GSAP (ScrollTrigger, SplitText) for motion and Lenis for smooth scrolling.
- Hand-written WebGL for the hero film, the living stills and the sky. A 2D canvas draws the building facade.
- A small Vite plugin (`vite.config.js`) includes `src/partials/nav.html` and `footer.html` in every page.

## Run it

```bash
npm install
npm run dev      # local dev server
npm run build    # production build in dist/
npm run preview  # serve the build
```

## Where things are

- `index.html`, `pricing/index.html`, `customers/index.html`, `404.html`: the pages.
- `src/styles.css`: every style, tokens at the top.
- `src/core.js`: shared behaviour (page clock, nav, reveals, billing toggle, sign-up, trailer).
- `src/home.js`, `src/pricing.js`, `src/customers.js`: page-specific motion.
- `src/gl.js`: the film player. `src/sky.js`: the starfield.
- `public/img`, `public/video`: generated photography and the hero film.

Motion respects `prefers-reduced-motion`, and everything falls back to still images when WebGL or video is not available.

Nexora is a fictional company. Names and numbers on the site are made up.
