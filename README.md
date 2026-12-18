# KS1 maths practice

Randomly generated Key Stage 1 maths practice papers, pitched up to the end of Year 2.
One self-contained HTML file: no network, no account. Landscape tablet or laptop, 1024×768 and up.

## Playing

```bash
npm install
npm run build
python3 tools/serve.py          # prints http://<this machine>:8380/ for the tablet
```

`dist/index.html` also works opened straight from disk.

The build also makes `dist/avatars.html`, a page for previewing the animals' reactions while
they are tuned (`http://<this machine>:8380/avatars.html`, from `tools/serve.py` or the
container). It is not linked from the game.

Or in a container (the image is just the built file and BusyBox's web server):

```bash
podman build -t ks1-maths .
podman run --rm -p 8380:8380 ks1-maths
```

1. **Pick an animal** — that is the difficulty:
   - **Buffalo** (easy): numbers to 20, o'clock and half past, two coins.
   - **Capybara** (medium): two-digit numbers, crossing tens, quarter past.
   - **Baboon** (hard): end of Year 2 — 48 + 65, 72 − 37, 5 more than 97, seven hundred
     and six, which two make 1000, three coins, quarter to.
2. **Pick a mode**: the **practice paper** (20 questions across the kinds, mostly number and
   calculation), or **one kind on its own** (8 questions for Buffalo, 10 for Capybara, 12 for
   Baboon).

One question at a time. The animal beside the question reacts the moment the child presses
**Check** — pleased, or a little sad. A right answer moves on by itself; a wrong one shows the
right answer and waits for **Next**. The end screen gives the score and goes through every
miss. Best scores are remembered per animal and mode (localStorage `ks1-maths.progress.v1`).

`?seed=7` makes the papers reproducible.

## Question kinds

| Kind | What it asks | How it is answered |
|---|---|---|
| Ordering numbers | write numbers smallest to largest | tap the numbers in order, or type into the boxes |
| Place value | tens and ones, 47 = 40 + ?, < > =, number lines | number pad; tap <, > or = |
| Number sequences | missing numbers, what comes next | type into the empty boxes |
| Adding and taking away | 48 + 65, 14 − ? = 6, 5 more than 97 | number pad |
| Word problems | short stories with one sum in them | number pad |
| Times tables | 2, 5 and 10 × and ÷, arrays, double and half (Baboon: some 3s, missing numbers) | number pad |
| Numbers in words | seven hundred and six | number pad |
| Odd and even | circle the even numbers, or the odd ones | tap to circle |
| Number bonds | which two make 1000? | circle two |
| Fractions | shade ½ ¼ ⅓ ¾ ⅔ of a shape, name the shaded fraction, ¼ of 12, 2/4 = ½ | tap parts to shade; tap a fraction; number pad |
| Money | pay 26p exactly with three coins | tap coins into the purse |
| Counting cubes | how many cubes in a cuboid | number pad |
| 2D and 3D shapes | name the shape; sides and corners; faces, edges and vertices (hidden edges dashed); is the dashed line a line of symmetry; what shape is a face | tap a word; number pad |
| Measuring | read a cm ruler (Baboon: not always from 0), a jug, a thermometer, weighing scales (higher levels read the unnumbered marks); pick the unit; which is heavier | number pad; tap a choice |
| Clocks | o'clock, half past, quarter past and to | read: pick the words and type the hour; draw: drag or turn the hands |
| Position and direction | quarter, half and three-quarter turns, clockwise and anticlockwise; left, right, above, below in a grid; repeating patterns | tap an arrow, animal or shape |
| Block graphs | read and draw | read: number pad; draw: tap blocks to colour columns |
| Tally charts | read a tally or a chart (how many, how many more, altogether); make a tally, sometimes by counting pictures | number pad; tap in marks |

The 20-question practice paper has one of each of the 14 number, money, time and graph kinds,
two of the four shape, measures, position and tally kinds (a different two each time), plus two
more sums, one more word problem and one more sequence.

## Developing

```bash
npm run verify     # typecheck + unit/component tests + build + smoke
npm test           # vitest: engine (every topic × level × 400 seeds) and UI (happy-dom)
npm run smoke      # builds, then plays whole papers in Lightpanda through the real widgets
BROWSER=chromium SHOTS=/some/dir npm run smoke   # Chromium instead, with a screenshot per question
ROUNDS=baboon:fractions,buffalo:exam npm run smoke # play just these rounds
```

```
src/engine/          question generators (topics/), grading, paper builder — pure, seeded
src/ui/              preact screens and answer widgets
src/ui/avatar*.ts    the buffalo/capybara/baboon avatars and their runtime, from the clockface game
avatars/             the artists' SVGs
tools/               smoke test, LAN server
```

`src/engine/grade.ts` is the only place an answer is judged. Every generator is a function of
`(level, rng)`; `test/engine/topics.test.ts` checks each one produces well-formed questions
whose own answer grades right.

The graphs use emoji for the animals and fruit; any current tablet or laptop has an emoji font.
