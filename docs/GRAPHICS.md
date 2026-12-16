# Graphics Provenance

This file records how Emberfall's visual assets were made. The assignment asked for graphics produced with the help of generative AI tools, so the provenance is kept explicit.

## AI-generated hero illustration

| Field | Value |
| --- | --- |
| Asset | `public/assets/art/hero.jpg` |
| Purpose | Welcome-screen hero illustration |
| Tool | [Pollinations](https://pollinations.ai/) image generation endpoint (`image.pollinations.ai`) |
| Date generated | 2026-12-16 |
| Seed | `13579` |
| Requested size | 1024 x 1280 |
| Delivered preview | 686 x 858 JPEG, cropped to 645 x 806 (4:5) for the final asset |

### Prompt

```text
Majestic dark fantasy landscape painting, wide open valley at twilight, in the foreground a cloaked traveler seen from behind holding a small glowing amber lantern stands on a cliff edge, a winding river leads through the valley to a tall ancient stone beacon tower with a bright burning brazier on a hill at the right, dramatic teal and gold storm clouds, jagged mountains along the horizon, drifting embers, painterly concept art, cinematic lighting, vertical composition, no text
```

### Endpoint request

```text
https://image.pollinations.ai/prompt/<url-encoded prompt>?width=1024&height=1280&seed=13579&nologo=true
```

The free preview returned a service mark at the bottom-right edge. The mark was outside the final 4:5 crop, so the used image does not contain it. Pollinations is credited here and in the main README. Check the service's current terms before redistributing the image elsewhere.

The hero image is the only raster asset in the game.

## Original SVG artwork

All other graphics are SVG files drawn for this project. They use gradients, simple paths and no external fonts or embedded raster images.

### Terrain tiles (`public/assets/tiles/`)

| File | Used for |
| --- | --- |
| `glade.svg` | Sunlit Glade; also the base look for open ground and many item tiles. |
| `forest.svg` | Whispering Woods. |
| `marsh.svg` | Reed Marsh and Drowning Mire tiles. |
| `ruins.svg` | Mossgrown Ruins, the Sunforged Blade location and the Gloom Wraith lair. |
| `water.svg` | Blocked Black Water. |
| `cliff.svg` | Blocked Jagged Cliff. |
| `camp.svg` | Base Camp, the starting tile. |
| `beacon.svg` | The Ember Beacon. |

### Sprites (`public/assets/sprites/`)

| File | Used for |
| --- | --- |
| `wanderer.svg` | Player token on the map and the "You" legend. |
| `ember-shard.svg` | Three shard tokens, HUD pips and the Shard legend. |
| `sunblade.svg` | Sunforged Blade token and pack icon. |
| `meadowwort.svg` | Meadowwort token and pack icon. |
| `gloom-wraith.svg` | Wraith hazard token, location icon and legend. |
| `mire.svg` | Mire hazard token, location icon and legend. |

`public/assets/favicon.svg` is a small vector emblem built from the same fire and stone palette.

## CSS-only visual effects

The page background, grid texture, panel glass, map shading, glow rings, flames, fog, ember particles and button states are CSS effects, not image files. The full animation inventory is documented in [PART_A_DESIGN.md](PART_A_DESIGN.md#9-css-architecture-and-animations).

## Screenshots

The files in `docs/screenshots/` were captured from the running game in Chrome 159 on 2026-12-16. They show:

- `welcome.jpg` - desktop welcome screen;
- `gameplay.jpg` - seed 2025 after collecting the blade and two shards;
- `victory.jpg` - victory dialog after completing seed 2025 in 24 turns;
- `mobile-welcome.jpg` and `mobile-game.jpg` - a 390 x 844 mobile viewport.

The screenshots were produced by a headless Chrome session controlled through the DevTools Protocol while the local Node server was running. They contain no mock-up content.
