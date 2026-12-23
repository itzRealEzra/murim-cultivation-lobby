# Cloud Veil Sect lobby

A phone-first HTML5 lobby built with Phaser 4 and TypeScript. The mountain scene is assembled from three separate transparent landscape layers and rendered with distinct parallax speeds. Horizontal swipes stop exactly where the player releases and the map position is saved locally.

Soft cloud wisps and a small bird flock add low-cost ambient motion. They pause when the page is hidden and remain still when the device requests reduced motion. Three muted, noninteractive structure silhouettes sit at staggered depths behind the foreground as placeholders for the Spirit Herb Garden, Sword Hall, and Alchemy Pavilion systems.

## Run locally

```sh
npm install
npm run dev
```

Run the production checks and build with:

```sh
npm run build
npm run preview
```

## Controls

- Drag or swipe horizontally to explore the grounds.
- The map does not ease, snap, or recenter after release.
- Its relative position is restored from local browser storage.
- The map is designed for portrait phone screens and adapts to viewport resizing.
- Desktop pointers show a grab cursor; the top and bottom safe rails stay visually clear.
- Structure silhouettes are placeholders only and do not open or accept input yet.

## Landscape layers

- `src/assets/far-ridge.webp` — distant mountains, 0.16 parallax factor.
- `src/assets/mid-forest.webp` — pine ridges, 0.48 parallax factor.
- `src/assets/foreground-terrace.webp` — nearest terrace and pines, 1.0 parallax factor.

The original transparent PNG renders are kept beside the WebP runtime copies for future art edits. The WebP files total about 0.5 MB, down from 3.4 MB of PNG downloads.

## GitHub Pages

The included workflow builds the `dist` directory and deploys it to GitHub Pages on every push to `main`. The Vite base path is relative, so the site does not depend on a particular repository name.
