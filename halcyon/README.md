# Halcyon

A warm, liminal dreamcore game for Meta Quest and other WebXR headsets. It also plays on a computer or phone.

Open `index.html` from any https website. Press the power button on the little computer, then pick **Public room**, **Private room** or **Alone**. In a headset that takes you straight into VR.

- **Move (VR):** push off the ground, walls and ledges with your hands. Right stick turns. Only your head is solid, not your body.
- **Move (computer):** WASD, mouse, Space to jump, hold Space at a wall to climb, M for sound.
- **The way through:** keep five warm bubbles, pop the big one in the meadow, start the glowing washing machine, look inside, go home. The small bubble by the porch takes you back.

## Playing together

Public rooms hold 12 people and there are six of them. Private rooms use a five-digit number. There is no account and no server to run: `p2p.js` lets browsers find each other through the free PeerJS service, and `relay.js` sends everything through Open Relay so nobody sees anyone's address. Names come from a fixed list and there is no chat or voice.

If the relay is down, public rooms say so and you play alone. A private room then still works, but connects the players directly.

## Things to swap

| File | What it is |
| --- | --- |
| `assets/startup.wav` | Sound of the little computer starting. **Replace before release**: this one is the Windows 95 startup sound. Keep the same file name. |
| `assets/music.ogg` | Background loop |
| `sounds/` | Every other sound, all public domain recordings. See `sounds/CREDITS.md` |
| `uGlow` in `kit.js` | Strength of the glow (0 = off) |
| `SWEATERS` in `people.js` | Sweater colors |

`kit.js` is what all places share, `world.js` is the meadow and pools, `places.js` the laundry and the house, `below.js` the ruined house on the cliff and the hill with the doorway, `road.js` the night road, `circus.js` the toadstool wood and the tent with Kinger, `train.js` the last train, `playground.js` the islands in the sky, `watchtower.js` the lookout and the campfire (its `HARD` line sets how fast you are chased), `observatory.js` the hall with the mirrors, `mall.js` the mall after closing (its `HARD` line sets how hard it is), `sea.js` the ocean in the sky past the water tower, `giant.js` the sunset street and the one who hunts you there (the `HARD` line at the top sets how hard it is), `people.js` the player model, `physics.js` the arm movement, `rooms.js` online rooms, `computer.js` the start screen, `game.js` runs it all.
Licenses: font Hind (`fonts/HIND-LICENSE`), three.js (`lib/LICENSE`), PeerJS (`lib/peerjs-license.txt`).

## Fan content

Kinger is a character from The Amazing Digital Circus by Glitch Productions. This is a free fan game and is not connected to them. His model here is made from a fan rig by Malik Radwan.

## Putting a new version online

This folder is made by `build/release.mjs`. It gives every file its own version in its address and writes `version.json`, so the game notices a newer version by itself.

## Models that came from elsewhere

The figure in `watchtower.js` is a fan model of Siren Head, a character created by Trevor Henderson. The winged eye is the "Glazik" observer eye model. Both were supplied as downloads without an author or licence in the files, so check where they came from before using them in anything you sell.
