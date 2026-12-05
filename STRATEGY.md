# Strategy — Draw the Cutest Puppy

## The brief, in one line

An AI judge compares puppy images two at a time and picks the cuter one, weighing
(1) cuteness at first glance, (2) craft, (3) originality, (4) fit to the theme.
So the image has to land its "aww" in the first half-second — everything else
is support for that first glance.

## Style choice

A soft cartoon / sticker style: warm cream-and-gold fur, big round shapes, a
peach gradient background. I chose cartoon over watercolour or pixel-art
because oversized glossy eyes, a round head and a tongue-out smile read
instantly as "cute puppy" even at thumbnail size, which is how the judge
first sees the image. The palette stays warm and low-contrast (peach, cream,
gold, soft brown) so nothing in the frame fights the puppy for attention.

## Composition

- **One subject, dead centre, filling the frame.** The puppy's head is the
  largest shape in the image; the body, paws and red ball sit below it and
  frame it, never compete with it.
- **Face-first.** The eyes sit on the upper third of the head, the nose and
  tongue in the centre — the viewer's gaze lands on the eyes first, then the
  smile.
- **Cuteness cues, stacked:** oversized glossy eyes with double highlights,
  long floppy brown ears drooping past the cheeks, pink blush, a small pink
  tongue, tiny front paws with toe lines and pink pads, a red collar with a
  gold bell, and a red ball as a single playful prop.
- **Background as a stage, not a scene.** A soft radial halo behind the puppy
  and a few faint hearts and paw prints give warmth and context without adding
  a second subject.

## What I iterated on

1. **First version:** the full puppy was already readable, but the forehead
   tuft read as a little roof/hat and the rim light made a hard white band
   across the top of the head.
2. **Second version:** replaced the tuft with a three-spike cowlick, enlarged
   the tongue, added the red collar and bell for charm, and softened the rim
   light. The cowlick still poked up like small extra ears.
3. **Third version (final):** shrank the cowlick so it barely peeks above the
   head outline, pulled the cheek fluff in tighter, and kept the collar. The
   result is clean: face, ears, tongue, collar, ball — nothing ambiguous.

## Technical notes

- `main.ts` is zero-dependency (only `node:fs`, `node:zlib`, `node:path`),
  deterministic (no randomness, no network), and renders at 2x supersampling
  before downsampling to 1024×1024, so edges are smooth. The PNG encoder is
  hand-written. Output is a 1024×1024 PNG of about 98 KB, well under the
  1 MiB / 1024×1024 gate.
