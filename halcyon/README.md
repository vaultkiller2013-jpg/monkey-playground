# Halcyon

A warm, liminal Frutiger Aero dreamcore game for Meta Quest and other WebXR headsets. It also plays on a computer or phone.

Open `index.html` from any https website. In a Quest, open that address in the headset's browser and choose **Enter VR**.

- **Move (VR):** push off the ground, walls and ledges with your hands. Right stick turns.
- **Move (computer):** WASD, mouse, Space to jump, hold Space at a wall to climb, M for sound.
- **Goal:** keep nine warm bubbles, then touch the glass globe in the meadow.

## Things to swap

| File | What it is |
| --- | --- |
| `assets/startup.wav` | Loading screen sound. **Replace before release**: this one is a Windows 95 startup sound. Keep the same file name. |
| `assets/music.ogg` | Background loop |
| `assets/loading.webp` | Loading screen picture |
| `uGlow` in `world.js` | Strength of the glow (1 = slight, 0 = off) |

`world.js` draws the place, `physics.js` is the arm movement, `game.js` runs the game, `art.js` the signs, `sound.js` all sound.
The font is Hind (`fonts/HIND-LICENSE`), the 3D library is three.js (`lib/LICENSE`).
