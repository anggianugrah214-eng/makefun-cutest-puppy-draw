// Draw the Cutest Puppy — a program that draws ONE cute puppy image
// with code (shapes and pixels only) and writes it to /output/entry.png.
//
// No dependencies: only node:fs, node:zlib, node:path. The PNG encoder is
// hand-written (signature + IHDR + IDAT with zlib deflate + IEND).
// Deterministic: no randomness, no network. The canvas is rendered at 2x
// supersampling and downsampled with a box filter for soft, anti-aliased edges.

import * as fs from "node:fs";
import * as zlib from "node:zlib";
import * as path from "node:path";

const OUT_W = 1024;
const OUT_H = 1024;
const SS = 2; // supersampling factor
const W = OUT_W * SS;
const H = OUT_H * SS;

type RGB = [number, number, number];

// ---------------------------------------------------------------------------
// Canvas: an RGBA buffer in supersampled space, with alpha compositing.
// ---------------------------------------------------------------------------
class Canvas {
  readonly w: number;
  readonly h: number;
  readonly buf: Uint8ClampedArray;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.buf = new Uint8ClampedArray(w * h * 4);
    // opaque white base
    for (let i = 0; i < w * h; i++) {
      this.buf[i * 4 + 3] = 255;
    }
  }

  // Blend one pixel (supersampled coords).
  px(x: number, y: number, c: RGB, a: number): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    const inv = 1 - a;
    this.buf[i] = Math.round(c[0] * a + this.buf[i] * inv);
    this.buf[i + 1] = Math.round(c[1] * a + this.buf[i + 1] * inv);
    this.buf[i + 2] = Math.round(c[2] * a + this.buf[i + 2] * inv);
  }

  // Filled ellipse, optionally rotated (degrees), centred at (cx, cy) in
  // final-pixel coordinates.
  ellipse(cx: number, cy: number, rx: number, ry: number, rotDeg: number, c: RGB, a = 1): void {
    const rot = (rotDeg * Math.PI) / 180;
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    const R = Math.max(rx, ry) + 2;
    const x0 = Math.max(0, Math.floor((cx - R) * SS));
    const x1 = Math.min(this.w - 1, Math.ceil((cx + R) * SS));
    const y0 = Math.max(0, Math.floor((cy - R) * SS));
    const y1 = Math.min(this.h - 1, Math.ceil((cy + R) * SS));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const px = (x + 0.5) / SS - cx;
        const py = (y + 0.5) / SS - cy;
        const dx = px * cos + py * sin;
        const dy = -px * sin + py * cos;
        const v = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry);
        if (v <= 1) {
          // 1px soft edge in final-pixel space
          const edge = Math.min(1, (1 - Math.sqrt(v)) * Math.min(rx, ry) / 1.2 + 0.35);
          this.px(x, y, c, a * Math.max(0, Math.min(1, edge)));
        }
      }
    }
  }

  circle(cx: number, cy: number, r: number, c: RGB, a = 1): void {
    this.ellipse(cx, cy, r, r, 0, c, a);
  }

  // Filled polygon (final-pixel coords, flat list [x0,y0,x1,y1,...]).
  poly(pts: number[], c: RGB, a = 1): void {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < pts.length; i += 2) {
      minX = Math.min(minX, pts[i]); maxX = Math.max(maxX, pts[i]);
      minY = Math.min(minY, pts[i + 1]); maxY = Math.max(maxY, pts[i + 1]);
    }
    const x0 = Math.max(0, Math.floor(minX * SS));
    const x1 = Math.min(this.w - 1, Math.ceil(maxX * SS));
    const y0 = Math.max(0, Math.floor(minY * SS));
    const y1 = Math.min(this.h - 1, Math.ceil(maxY * SS));
    const n = pts.length / 2;
    for (let y = y0; y <= y1; y++) {
      const py = (y + 0.5) / SS;
      for (let x = x0; x <= x1; x++) {
        const px = (x + 0.5) / SS;
        let inside = false;
        for (let i = 0, j = n - 1; i < n; j = i++) {
          const xi = pts[i * 2], yi = pts[i * 2 + 1];
          const xj = pts[j * 2], yj = pts[j * 2 + 1];
          if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) {
            inside = !inside;
          }
        }
        if (inside) this.px(x, y, c, a);
      }
    }
  }

  // Thick line with round caps.
  line(x0: number, y0: number, x1: number, y1: number, width: number, c: RGB, a = 1): void {
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * (width / 2), ny = (dx / len) * (width / 2);
    this.poly([x0 + nx, y0 + ny, x1 + nx, y1 + ny, x1 - nx, y1 - ny, x0 - nx, y0 - ny], c, a);
    this.circle(x0, y0, width / 2, c, a);
    this.circle(x1, y1, width / 2, c, a);
  }

  // Quadratic bezier sampled as a thick polyline.
  quad(x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, width: number, c: RGB, a = 1): void {
    const steps = 24;
    let px = x0, py = y0;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const mt = 1 - t;
      const qx = mt * mt * x0 + 2 * mt * t * cx + t * t * x1;
      const qy = mt * mt * y0 + 2 * mt * t * cy + t * t * y1;
      this.line(px, py, qx, qy, width, c, a);
      px = qx; py = qy;
    }
  }

  // Rounded rectangle.
  roundRect(x: number, y: number, w: number, h: number, r: number, c: RGB, a = 1): void {
    this.poly([x + r, y, x + w - r, y, x + w, y + r, x + w, y + h - r, x + w - r, y + h, x + r, y + h, x, y + h - r, x, y + r], c, a);
    this.circle(x + r, y + r, r, c, a);
    this.circle(x + w - r, y + r, r, c, a);
    this.circle(x + r, y + h - r, r, c, a);
    this.circle(x + w - r, y + h - r, r, c, a);
  }

  // Downsample to final size with a box filter, returning RGB bytes.
  downsample(): Buffer {
    const out = Buffer.alloc(OUT_W * OUT_H * 3);
    for (let y = 0; y < OUT_H; y++) {
      for (let x = 0; x < OUT_W; x++) {
        let r = 0, g = 0, b = 0;
        for (let sy = 0; sy < SS; sy++) {
          for (let sx = 0; sx < SS; sx++) {
            const i = ((y * SS + sy) * this.w + (x * SS + sx)) * 4;
            r += this.buf[i]; g += this.buf[i + 1]; b += this.buf[i + 2];
          }
        }
        const n = SS * SS;
        const o = (y * OUT_W + x) * 3;
        out[o] = Math.round(r / n);
        out[o + 1] = Math.round(g / n);
        out[o + 2] = Math.round(b / n);
      }
    }
    return out;
  }
}

// ---------------------------------------------------------------------------
// PNG encoder (RGB, 8-bit, filter 0 rows, zlib level 9).
// ---------------------------------------------------------------------------
function crc32(buf: Buffer): number {
  let table = (crc32 as unknown as { t?: Int32Array }).t;
  if (!table) {
    table = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c;
    }
    (crc32 as unknown as { t: Int32Array }).t = table;
  }
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}

function encodePNG(rgb: Buffer, w: number, h: number): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace
  const raw = Buffer.alloc(h * (1 + w * 3));
  for (let y = 0; y < h; y++) {
    raw[y * (1 + w * 3)] = 0;
    rgb.copy(raw, y * (1 + w * 3) + 1, y * w * 3, (y + 1) * w * 3);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------------------
// Palette (warm, soft, puppy-like).
// ---------------------------------------------------------------------------
const CREAM: RGB = [250, 226, 178];
const CREAM_LIGHT: RGB = [255, 240, 205];
const GOLD: RGB = [232, 178, 105];
const GOLD_DARK: RGB = [214, 154, 76];
const BROWN: RGB = [146, 96, 52];
const BROWN_DARK: RGB = [112, 70, 34];
const BROWN_LIGHT: RGB = [178, 128, 76];
const INK: RGB = [58, 38, 26];
const NOSE: RGB = [52, 32, 28];
const PINK: RGB = [245, 150, 160];
const PINK_SOFT: RGB = [248, 178, 186];
const TONGUE: RGB = [240, 120, 135];
const RED: RGB = [224, 84, 84];
const WHITE: RGB = [255, 255, 255];
const BG_TOP: RGB = [255, 233, 210];
const BG_BOT: RGB = [255, 205, 176];
const HALO: RGB = [255, 246, 228];
const SHADOW: RGB = [190, 130, 90];

// ---------------------------------------------------------------------------
// Draw the scene.
// ---------------------------------------------------------------------------
function draw(): Canvas {
  const cv = new Canvas(W, H);

  // ---- background: vertical gradient + soft radial halo ----
  for (let y = 0; y < H; y++) {
    const t = y / H;
    const r = BG_TOP[0] + (BG_BOT[0] - BG_TOP[0]) * t;
    const g = BG_TOP[1] + (BG_BOT[1] - BG_TOP[1]) * t;
    const b = BG_TOP[2] + (BG_BOT[2] - BG_TOP[2]) * t;
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      cv.buf[i] = r; cv.buf[i + 1] = g; cv.buf[i + 2] = b; cv.buf[i + 3] = 255;
    }
  }
  // halo glow behind the puppy
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dx = (x + 0.5) / SS - 512;
      const dy = (y + 0.5) / SS - 500;
      const d = Math.sqrt(dx * dx + dy * dy);
      const a = Math.max(0, 1 - d / 470) * 0.55;
      if (a > 0.004) cv.px(x, y, HALO, a);
    }
  }

  // ---- tiny floating hearts and paw prints in the background ----
  const heart = (cx: number, cy: number, s: number, c: RGB, a: number) => {
    cv.circle(cx - s * 0.45, cy - s * 0.25, s * 0.5, c, a);
    cv.circle(cx + s * 0.45, cy - s * 0.25, s * 0.5, c, a);
    cv.poly([cx - s * 0.95, cy - s * 0.05, cx + s * 0.95, cy - s * 0.05, cx, cy + s * 0.95], c, a);
  };
  heart(150, 190, 16, PINK_SOFT, 0.55);
  heart(880, 150, 13, PINK_SOFT, 0.5);
  heart(905, 300, 10, PINK_SOFT, 0.45);
  heart(120, 360, 11, PINK_SOFT, 0.4);
  heart(845, 880, 12, PINK_SOFT, 0.4);

  const pawPrint = (cx: number, cy: number, s: number, rot: number, a: number) => {
    const rad = (rot * Math.PI) / 180;
    const rotPt = (dx: number, dy: number): [number, number] => [
      cx + dx * Math.cos(rad) - dy * Math.sin(rad),
      cy + dx * Math.sin(rad) + dy * Math.cos(rad),
    ];
    const [mx, my] = rotPt(0, 6 * s);
    cv.ellipse(mx, my, 11 * s, 9 * s, rot, BROWN_LIGHT, a);
    const toes: [number, number][] = [[-13, -6], [0, -11], [13, -6]];
    for (const [tx, ty] of toes) {
      const [px, py] = rotPt(tx * s, ty * s);
      cv.circle(px, py, 4.5 * s, BROWN_LIGHT, a);
    }
  };
  pawPrint(165, 700, 1.1, -18, 0.28);
  pawPrint(880, 640, 1.0, 20, 0.25);
  pawPrint(120, 890, 0.9, 12, 0.22);

  // ---- ground shadow ----
  cv.ellipse(512, 905, 285, 42, 0, SHADOW, 0.35);
  cv.ellipse(512, 905, 235, 32, 0, SHADOW, 0.3);

  // ---- red ball (charm prop, lower right) ----
  cv.circle(845, 838, 62, RED);
  cv.ellipse(845, 838, 62, 62, 0, [255, 120, 120], 0.0); // placeholder no-op
  cv.ellipse(822, 812, 22, 15, -30, [255, 170, 170], 0.85);
  cv.ellipse(845, 838, 62, 20, 0, [255, 255, 255], 0.18);
  cv.ellipse(845, 878, 52, 12, 0, [176, 52, 52], 0.5);

  // ---- body (small, sitting, below the head) ----
  cv.ellipse(512, 800, 215, 165, 0, CREAM);
  cv.ellipse(512, 800, 215, 165, 0, GOLD, 0.12); // warm tint
  // belly patch
  cv.ellipse(512, 830, 130, 105, 0, CREAM_LIGHT);

  // ---- floppy ears (behind the head, big and droopy) ----
  // left ear
  cv.ellipse(268, 470, 105, 185, 24, BROWN_DARK);
  cv.ellipse(272, 478, 88, 165, 24, BROWN);
  cv.ellipse(278, 500, 55, 120, 24, BROWN_LIGHT, 0.55);
  // right ear
  cv.ellipse(756, 470, 105, 185, -24, BROWN_DARK);
  cv.ellipse(752, 478, 88, 165, -24, BROWN);
  cv.ellipse(746, 500, 55, 120, -24, BROWN_LIGHT, 0.55);

  // ---- head ----
  cv.ellipse(512, 440, 285, 255, 0, GOLD_DARK); // soft outline
  cv.ellipse(512, 438, 272, 242, 0, CREAM);
  // golden patch over the left eye and forehead
  cv.ellipse(392, 360, 118, 96, -18, GOLD);
  cv.ellipse(392, 360, 118, 96, -18, GOLD_DARK, 0.12);
  // golden patch on the right cheek
  cv.ellipse(655, 520, 92, 70, 14, GOLD, 0.85);
  // forehead cowlick: three short soft spikes of fur, barely peeking up
  cv.ellipse(484, 208, 13, 24, -20, GOLD);
  cv.ellipse(512, 202, 13, 28, 0, GOLD);
  cv.ellipse(540, 208, 13, 24, 20, GOLD);
  cv.ellipse(512, 206, 8, 18, 0, CREAM_LIGHT, 0.8);

  // ---- muzzle ----
  cv.ellipse(512, 548, 150, 104, 0, CREAM_LIGHT);
  cv.ellipse(512, 548, 150, 104, 0, WHITE, 0.25);

  // ---- blush ----
  cv.ellipse(338, 540, 42, 26, -8, PINK, 0.55);
  cv.ellipse(686, 540, 42, 26, 8, PINK, 0.55);

  // ---- eyes: big, round, glossy ----
  const eye = (cx: number, cy: number) => {
    cv.circle(cx, cy, 56, INK);
    cv.circle(cx, cy, 56, [30, 18, 14], 0.35);
    // iris glow
    cv.circle(cx, cy + 2, 44, [74, 48, 32], 0.9);
    // big highlight
    cv.circle(cx - 18, cy - 20, 17, WHITE, 0.95);
    // small sparkle
    cv.circle(cx + 16, cy + 16, 8, WHITE, 0.9);
    cv.circle(cx + 24, cy - 4, 4, WHITE, 0.9);
  };
  eye(398, 428);
  eye(626, 428);
  // happy eyelid arcs above the eyes
  cv.quad(344, 392, 398, 362, 452, 392, 7, BROWN_DARK, 0.85);
  cv.quad(572, 392, 626, 362, 680, 392, 7, BROWN_DARK, 0.85);
  // tiny lashes
  cv.line(356, 384, 342, 372, 5, BROWN_DARK, 0.9);
  cv.line(668, 384, 682, 372, 5, BROWN_DARK, 0.9);

  // ---- nose ----
  cv.ellipse(512, 500, 42, 30, 0, NOSE);
  cv.ellipse(512, 492, 26, 14, 0, [90, 60, 56], 0.8);
  cv.circle(498, 492, 6, WHITE, 0.75);

  // ---- mouth + tongue ----
  cv.quad(512, 528, 470, 566, 448, 540, 6, BROWN_DARK, 0.9);
  cv.quad(512, 528, 554, 566, 576, 540, 6, BROWN_DARK, 0.9);
  // tongue sticking out, centre — a little bigger and rounder
  cv.roundRect(484, 560, 56, 74, 26, TONGUE);
  cv.roundRect(484, 560, 56, 74, 26, [255, 160, 170], 0.35);
  cv.line(512, 566, 512, 624, 4, [214, 96, 112], 0.8);

  // ---- red collar with a tiny gold bell (peeking below the chin) ----
  cv.ellipse(512, 688, 196, 36, 0, RED);
  cv.ellipse(512, 682, 196, 30, 0, [236, 110, 110], 0.6);
  cv.circle(512, 722, 20, [240, 190, 90]);
  cv.circle(512, 722, 20, [255, 220, 130], 0.45);
  cv.circle(506, 716, 6, WHITE, 0.9);
  cv.line(512, 700, 512, 706, 4, BROWN_DARK, 0.7);

  // ---- front paws with tiny toes ----
  const paw = (cx: number, cy: number) => {
    cv.ellipse(cx, cy, 78, 58, 0, CREAM);
    cv.ellipse(cx, cy + 6, 78, 52, 0, CREAM_LIGHT, 0.7);
    cv.line(cx - 26, cy - 18, cx - 26, cy + 22, 4, GOLD_DARK, 0.55);
    cv.line(cx + 26, cy - 18, cx + 26, cy + 22, 4, GOLD_DARK, 0.55);
    // tiny pink pads peeking
    cv.circle(cx - 30, cy + 34, 7, PINK_SOFT, 0.85);
    cv.circle(cx + 30, cy + 34, 7, PINK_SOFT, 0.85);
  };
  paw(398, 872);
  paw(626, 872);

  // ---- soft rim light on the head's top edge ----
  cv.ellipse(512, 232, 200, 30, 0, WHITE, 0.10);

  // ---- cheek fluff: tiny tufts at the sides of the face ----
  cv.ellipse(258, 556, 18, 28, -28, CREAM);
  cv.ellipse(766, 556, 18, 28, 28, CREAM);

  return cv;
}

function main(): void {
  const outPath = "/output/entry.png";
  const cv = draw();
  const rgb = cv.downsample();
  const png = encodePNG(rgb, OUT_W, OUT_H);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, png);
  console.log(`wrote ${outPath}: ${png.length} bytes, ${OUT_W}x${OUT_H}`);
}

main();
