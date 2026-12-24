# Cloud Veil Sect lobby

A phone-first HTML5 lobby built with Phaser 4 and TypeScript. It uses the supplied 8000 × 3428 landscape as the source for three pixel-preserving depth layers, with four tap targets registered over the painted structures. The map responds directly to horizontal swipes, never eases or snaps after release, and restores its position from local storage.

Soft mist and a small bird flock add low-cost ambient motion. They pause while the page is hidden and stay still when reduced motion is enabled. The four mountain sites open detail cards and have matching keyboard-accessible controls.

## Run locally

```sh
npm install
npm run dev
```

Build the app with:

```sh
npm run build
```

To rebuild the rig from the supplied source image, install Pillow and run:

```sh
python scripts/rig-landscape.py
```

## Controls

- Drag or swipe horizontally to explore the grounds.
- Release leaves the map exactly where the gesture ended.
- The map position is restored from local browser storage.
- Tap a mountain site to open its detail card; keyboard users can select the site list.
- The portrait phone layout respects iOS safe areas and suppresses browser zoom gestures.

## Landscape layers

- `src/assets/landscape-far.webp` — distant peaks and parchment, 0.99 parallax factor.
- `src/assets/landscape-middle.webp` — floating crags and mid-distance ridges, 0.995 factor.
- `src/assets/landscape-near.webp` — foreground cliffs and the central massif, 1.00 factor.
- Four lossless WebP site crops are kept as separate source assets; their live hit zones follow the matching parent layer.
- `src/assets/landscape-source.jpeg` keeps the original upload for future rig edits.

The runtime panorama keeps the source aspect ratio and expands to fill the viewport height on portrait phones.

## GitHub Pages

The included workflow builds the `dist` directory and deploys it to GitHub Pages on every push to `main`. The Vite base path is relative, so the site does not depend on a particular repository name.
