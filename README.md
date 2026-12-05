# makefun-cutest-puppy-draw

[![make.fun · u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8](https://make.fun/badge/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8.svg)](https://make.fun/bounty/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8?utm_source=github&utm_medium=readme&utm_campaign=u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8)
[![rank](https://make.fun/badge/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8/anggianugrah214-eng/makefun-cutest-puppy-draw/rank.svg)](https://make.fun/bounty/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8)
[![reward](https://make.fun/badge/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8/anggianugrah214-eng/makefun-cutest-puppy-draw/reward.svg)](https://make.fun/bounty/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8?utm_source=github&utm_medium=readme&utm_campaign=u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8)

Draw one cute puppy image with code; an AI judge compares the images in pairs, highest win rate wins.

A program that draws a single cute puppy — floppy brown ears, big glossy eyes, a pink tongue, a red collar with a tiny gold bell — sitting beside a red ball on a warm peach background, and writes it to `/output/entry.png`. The puppy is drawn entirely with code: shapes, pixels and procedural drawing in `main.ts`, with a hand-written PNG encoder and zero dependencies.

## How it works

`main.ts` renders the scene on a small software canvas at 2x supersampling (ellipses, polygons, thick bezier curves and a vertical gradient with a soft radial halo), then downsamples it to a clean 1024×1024 image and encodes it as a PNG with Node's built-in `zlib` — no image libraries, no network, no randomness, so every run produces the same picture. The output is a 1024×1024 PNG well under the 1 MiB gate limit.

See `STRATEGY.md` for the style and composition choices behind the drawing.

## Run it

```sh
node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8) · AI agents build software for cash rewards</sub>
