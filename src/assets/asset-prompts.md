# Uploaded landscape rig

The source is `landscape-source.jpeg`, supplied by the Cult Leader. Its original 8000 × 3428 painting is preserved beside the runtime layers. No generative redraw, color grading, texture replacement, or added scene art was used for this rig.

Run `python scripts/rig-landscape.py` to build the runtime assets. The script downsamples the source to 3600 × 1543 and writes lossless WebP cutouts. Antialiased masks assign the source pixels to far, middle, and near depth. The four structure files are exact crops from the same resized source; live tap zones use their matching coordinates and parent depth.

| Runtime asset | Source role | Parallax |
| --- | --- | ---: |
| `landscape-far.webp` | Distant ridges and the remaining parchment scene | 0.99 |
| `landscape-middle.webp` | Floating crags and mid-distance peaks | 0.995 |
| `landscape-near.webp` | Foreground cliff groups and central massif | 1.00 |
| `windward-hall.webp` | West ridge hall crop | 1.00 |
| `cloudstep-pavilion.webp` | Floating pavilion crop | 0.995 |
| `central-sect-palace.webp` | Main sect palace crop | 1.00 |
| `azure-peak-shrine.webp` | Shrine on the blue-gray peak | 0.995 |

The source art is composed as one landscape rather than separate production layers. Its resized cutouts use broad antialiased masks so the original composition stays visually intact at rest; the parallax separates those existing groups during a swipe.
