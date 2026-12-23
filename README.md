# Cloud Veil Sect lobby

A phone-first HTML5 lobby built with Phaser 4 and TypeScript. The mountain scene is assembled from three separate transparent landscape layers and rendered with distinct parallax speeds. Horizontal swipes stop exactly where the player releases and the map position is saved locally.

Soft cloud wisps and a small bird flock add low-cost ambient motion. They pause when the page is hidden and remain still when the device requests reduced motion. The middle landscape now carries three painted cultivation complexes on separate mountain summits; they are scenic art and do not open or accept input yet.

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
- Sect architecture is integrated into summit rock shelves and does not open or accept input yet.

## Landscape layers

- `src/assets/far-ridge.webp` — towering cloud-sea peaks, 0.16 parallax factor.
- `src/assets/mid-forest.webp` — pine-covered sacred peaks with summit sect architecture, 0.48 parallax factor.
- `src/assets/foreground-terrace.webp` — nearest terrace and pines, 1.0 parallax factor.

The transparent PNG source renders are kept beside the WebP runtime copies for future art edits. The runtime WebP layers total about 0.8 MB; their source PNGs total about 4.7 MB.

## GitHub Pages

The included workflow builds the `dist` directory and deploys it to GitHub Pages on every push to `main`. The Vite base path is relative, so the site does not depend on a particular repository name.
