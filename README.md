# Cloud Veil Sect lobby

A phone-first HTML5 lobby built with Phaser 4 and TypeScript. The mountain scene is assembled from three separate transparent landscape layers and rendered with distinct parallax speeds. Horizontal swipes stop exactly where the player releases and the map position is saved locally.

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

## Landscape layers

- `src/assets/far-ridge.webp` — distant mountains, 0.16 parallax factor.
- `src/assets/mid-forest.webp` — pine ridges, 0.48 parallax factor.
- `src/assets/foreground-terrace.webp` — nearest terrace and pines, 1.0 parallax factor.

The original transparent PNG renders are kept beside the WebP runtime copies for future art edits. The WebP files total about 0.5 MB, down from 3.4 MB of PNG downloads.

## GitHub Pages

The included workflow builds the `dist` directory and deploys it to GitHub Pages on every push to `main`. The Vite base path is relative, so the site does not depend on a particular repository name.
