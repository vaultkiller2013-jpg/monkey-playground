# ST. Monk's

A 3D browser game where you play a furry, legless monkey who runs on long arms. You start in the facility, a warm, safe lobby with a door out to a jungle clearing. The game opens on the facility's old beige computer running MonkeyOS 64, where you pick a name, color your monkey and enter a join code to play with friends.

## Play

- **Computer:** WASD to run, Shift to sprint, Space to jump, drag to look. Run into a tree to climb it. Press E at the computer.
- **VR headset:** Open the page in the headset's browser and choose **Enter VR**. Your hands are the only way to move, unless you are Mayday, who walks with the left thumbstick. Push off the ground, trees and rocks to run, jump and climb. A hand that only brushes past something slides along it. Turn with the right thumbstick. Your fingers bend with your own: trigger for the pointer, grip for the others, or bare hands if the headset tracks them. Press keys and screen buttons with the yellow pointer fingertip. Hold the grip button on the keyboard to move it, or pinch its yellow bar with bare hands.
- **Phone:** Use the on-screen stick and jump button.

## The look

`index.html` opens on a title screen with a loading bar, then **Play** and, when there is a headset, **Enter VR**. `game.js` tells it how far loading is (`window.title`). Colors for everything on the page are at the top of its styles, and the game's own screens and boards use the same green, cream, terracotta and gold with buttons from `slab` in `panel.js`. The `?` button shows the controls. `brand/` holds the emblem, the app icons and the title picture, and `fonts/` the three typefaces, so the signs look right without asking another website.

`surfaces.js` draws the bark, leaves, stone and soil of the jungle into one small texture. Keep it to that one: it adds no draw calls and costs no more than the plain colors did.

`materials.js` does the same for everything else: the horror levels, the lobby, the shop, the Christmas things, the cosmetics, the tractors and what you hold. One grey picture, `textures/surfaces.webp`, holds sixteen surfaces (wood, bark, steel, painted metal, cloth, knitted wool, stone, snow and so on). The color still comes from the shape, and the surface makes it lighter and darker. To say what a thing is made of:

- In a level, wrap its color: `as(K.wood, color)`. A `Pile` in `hollow.js` remembers it for every corner, so a level still is a few draw calls.
- For a shape of its own, use `mark(geometry, K.cloth)`, and for a normal material `surfaced(material, { kind: K.steel, size: 3 })`. A larger `size` makes the surface finer, for small things.

`python3 source/make-surfaces.py` draws the picture again (it needs numpy, scipy and pillow). Do not add a second picture or a relief map: every pixel looks up one spot, which is what the levels already did before they had surfaces, and that keeps headsets fast.

## The forest

A training trail starts by the facility door: climb the pole, jump between two walls, then run up a ramp into the trees. Walkways go from deck to deck over the river and down again, and a bridge crosses it lower down. Every branch holds your weight. `forest.js` builds the course and `shapes.js` works out what sloped planks and branches feel like.

The river can be swum in. In VR, pull the water back to go where you look, and press down to rise. Reaching forward for the next stroke does not slow you. On a computer, Space jumps out and Shift dives. Logs float and sink a little under you. The code is in `water.js`.

On a computer, jump again beside a wall to kick off it.

## Down river: Meltwater Falls

Swim east, down the river in the forest, and go through the wooden gate. It takes you to a lake where the snow is melting (`falls-plan.js` is the map, `falls.js` draws it and runs it). No monster can come here. It is a place of its own, far away from the lobby, and it is only drawn while you are in it, so the lobby does not get slower.

- **The waterfall** comes down a 9 m cliff. Two ramps go up, and in VR you can also climb the ledges. There is a diving board at the top.
- **The cave** behind the waterfall has a chest: 100 coins once a day (`PRIZE`).
- **The Meltwater Queen** is a paddle steamer that ran aground. The horn is in the wheelhouse on the upper deck, and everyone in the room hears it.
- **Ice floes** on the lake float and sink a little under you. There are also a log bridge, a hot spring, a cabin with a fire, two otters and a map.

To leave, swim west, up the river, and you are back in the forest. The portal by the dock goes to the lobby. `window.__game.falls` has the test hooks.

## Up river: The Deep

Go west, up the river in the forest, and through the gate that says THE DEEP. You come out on the ocean floor (`sea-plan.js` is the map, `sea.js` draws it and runs it). Nobody swims here: you walk on the sand, jump twice as high and come down slowly, and there is no air to run out of. There is no level to finish. It is a place for coins, and it is only drawn while you are in it.

- **Coins** lie everywhere, 2 each, and come back after 75 seconds. **Pearls** are 8. The three **giant clams** hold a pearl worth 20, which you can only take while the shell is open. `PAY` and `BACK_IN` in `sea.js` set all of this. Everything goes through `wallet.earn`, so it counts towards the most that one day can pay.
- **The shipwreck** has the captain's chest: 100 coins once a day.
- **Bubbles** carry you up the five rock pillars, where there are more coins.
- **Undertow** walks its round between the wreck and the temple and drops a pearl every 23 seconds. It walks by the clock, so everyone sees it in the same spot. It is harmless. To make it dangerous, set `HUNTS` in `sea.js` to `true`: whoever stands in its light for 1.8 seconds is blown back to the entrance, and loses no coins.

To leave, walk back east, or take the green portal to the lobby. `window.__game.sea` has the test hooks.

## Behind the shop: The Wasteland

Walk round the coin shop (there are signs) and through the gap in the red rocks. You come out in a desert where nearly everybody has left (`waste-plan.js` is the map, `waste.js` draws it and runs it). There is no level to finish and nothing can hurt you. It is only drawn while you are in it.

- **The river is drying up.** The water sinks for 14 minutes, then rain in the mountains fills it again in one. It goes by the clock, so everyone sees the same water. `level()` in `waste-plan.js` works it out, and `FULL`, `LOW`, `DRY` and `FILL` set it.
- **Gold** lies in the river bed, 10 coins each, and you can only take it once the water is lower than the gold. **Coins** are 2 each. `PAY` and `BACK_IN` in `waste.js` set this. It all counts towards the most that one day can pay.
- **The plane** broke in two. Go in through the side door or the torn end. The radio in the cockpit talks, the wing that is left is a ramp up to the roof, and the secret cargo in the tail is 100 coins once a day.
- **The outlaw village** has a saloon with an upstairs and a piano, a jail that was blown open, a loot store, a campfire and a lookout tower. Touch the bell up there and everyone in the room hears it. Four outlaws (`OUTLAWS`) talk when you come near.

To leave, go back through the rocks in the south, or take the green portal to the lobby. The pictures in the gap are `portals/wasteland.jpg` and `portals/jungle.jpg`. `window.__game.waste` has the test hooks.

## Sector B

The striped door in the lobby's west wall opens when you come close. Behind it is a dark, abandoned factory with eight rooms, catwalks and a crawlway. Somewhere inside is a key, in one of six places, and it opens the huge door. Its lock has no power until the three glowing fuses are found too: they lie in three of the other places (`FUSES`), and three lamps on the lock count them. The Stoker hears every fuse that is pulled. When he throws you out, the fuses you found stay found for two minutes. The map on the wall by the entrance marks the places with question marks, and the key jingles when you are near. In VR, touch the key and then the lock with your hand. Otherwise walk up to them.

Everyone in a room shares the key and the doors. If the one who carries it leaves, it goes back. When everybody has left Sector B, the huge door shuts and the key moves somewhere else. Getting into the vault gives 250 coins once a day. The lobby stays safe: nothing from Sector B comes out.

**Every monster has one ability of its own.** A monster in a level uses his while he chases you, and so do the monsters of the Night Shift. A player who is a monster, through the menu or in Become the Monster, presses R, the yellow button on a phone, or X on the left controller. Each one is announced first, can be dodged, and does not go through walls or into places where that monster cannot get you:

| Monster | Ability | What it does | How to dodge it |
|---|---|---|---|
| The Stoker | Fire Trail | A line of fire runs over the floor. Whoever steps in it hops and is slow for a moment | Step aside or jump |
| The skull monster | Dark Scream | Your screen goes dark for five seconds | Get behind something |
| Mayday | Siren Shock | A ring of sound runs out over the ground and knocks you down | Jump over it |
| The Barker | Vanishing Act | He vanishes in confetti and stands somewhere else | Look for the confetti |
| Rime | Frost Breath | You are in a block of ice for two seconds | Get out from in front of him |
| Major Nobody | Gravity Well | Gravity turns over inside a violet ring: you are thrown up, and slow for a moment | Get out of the ring |
| The flesh monkey | Pounce | A long leap at the spot where you were | Leave the glowing ring |
| The lifeguard | Tidal Wave | A wave knocks you over | Step aside |

`skills-plan.js` has the names, times and distances, `skills.js` draws them and decides on your own computer whether one got you, and `hunter.js` decides when a monster uses his. A player's is shared as `ab`. In a headset none of them moves your view: a scream only makes it darker, and the Barker's jump goes dark for a moment. `window.__game.skills` has the test hooks.

**The Stoker** walks around in there: a burnt-out ape with a boiler door in its chest and the fire still lit behind it. It sees best what stands in front of it, and sooner when you shine your lamp at it, and it hears you sprint. When it has seen you it stops and roars, and then it chases whoever is closest on all fours. It is a little faster than you can sprint, and slower after someone in VR, so the roar is your head start: hide in the crawlway, get back to the entry, or climb something high, and it gives up after a while. If it catches you the screen goes dark and you are back in the lobby, without the key. It never goes into the entry, the crawlway, the vault or the lobby. Everyone in a room sees the same one.

It also hears voices. When a player's microphone is on, it walks slowly towards the one it hears best, faster and from further away the louder they are, and it searches there when they go quiet. Alone in Sector B you can switch the microphone on too, with V, the button or the left thumbstick. Only the loudness is used: nothing is recorded, and in a room the others get a number from 0 to 100.

**Be the Stoker** is a mod for owners and admins (`skin.js`). Everyone sees you as the monster, you run a little faster, R roars, and in Sector B you catch monkeys by touching them. The other Stoker is gone while a player is one in there. In VR you keep seeing your own arms, in dark fur.

`monster.js` draws and moves it, and `hunter.js` decides what it does; the speeds and distances are at the top. It has no recorded animations: feet and knuckles are planted on the floor and the joints follow. `monster-model.js` is made by `source/make-monster.py`, which sculpts it out of simple shapes and takes about two minutes (`python3 source/make-monster.py monster-model.js`).

It is spooky, not gory. Lamps fail slowly instead of flashing, and with reduced motion switched on they stay steady.

`sector-plan.js` describes the map, `sector.js` draws it and runs the key and the doors, and `sector-light.js` is its light. After changing the plan run `node source/bake-facility.mjs sector` (see "Changing the facility"). While the lobby door is shut only one side of it is drawn, so the factory does not slow the jungle down, or the other way round.

## Level 2: Sector 2, the dark forest

Behind the huge door of Sector B, in the vault, a wooden door leads to **Sector 2**: a dark, scary forest at night (`hollow-plan.js` is the map, `hollow.js` draws it and runs the game in it). Once you have been there, the portal room takes you straight back.

Three bells hang in the forest: on the red watchtower, in the stone circle and in the old mine. Each one sleeps until you have caught its ghost light (blue, green or pink) three times: touch it, and it flits to another spot (`WISPS` in `hollow-plan.js`), and the third time into its bell. Ring all three and the gate in the north opens, which leads back to the lobby and pays 300 coins once a day. Everyone in a room shares the bells and the gate. The next visit starts over once nobody has been in there for a while.

**The skull monster** lives there. It goes on all fours on its long arms, and like the Stoker nothing about it is a recorded animation: `monster.js` plants its hands and feet on the uneven ground and works out the joints. It hears running and voices, and it comes to every bell. It is too big for the low stones, it cannot come into the cabin, and it cannot reach the top of the tower or high up in a tree. If it catches you, you are back at the cabin. It thinks the same way as the Stoker (`hunter.js`), with its own `map`. The model is made by `source/make-skull.py` (`python3 source/make-skull.py skull-model.js 16000`, needs numpy, scipy, scikit-image, fast-simplification, xatlas and pillow).

**Be the skull monster** is a mod for owners and admins (`skin.js`). In a headset you really are it: its arms, claws and fingers follow yours, you stand twice as tall and reach twice as far, and its pointer claw presses buttons. X on the left controller roars, or R on a keyboard. Near a computer or another screen you crouch and your hands get smaller, so that you can press things.

The moon's shadows are drawn once while the game loads and then kept. `window.__game.hollow` has the test hooks.

## Level 3: the long road

The gate of Level 2 leads to a truck stop beside a road through a big forest of tall pines at night, by far the biggest map in the game (`pines-plan.js` is the map, `pines.js` draws it and runs the game in it). Once you have been there, the portal room takes you straight back.

**The ride.** Step into the bubble at the truck stop. The number above it says how many of you are in it, 1/4 to 4/4, and it counts down, faster when it is full. Fewer than four can go, also one alone. Everyone in it rides in the old red truck to the gas station, where the level begins. On a computer the camera follows the truck, in a headset you sit in it and can look around. The truck really stands still at the gas station the whole time and the forest is moved past it, so that nobody's place is out of step and a headset stays comfortable.

**The goal.** The truck is out of gas. Four gas cans are hidden in the forest: on the lookout, by the camper, in the logging camp and under the siren mast. Everyone in a room shares them. The map in the ranger station and on the gas station's wall shows where to look. With all four, go back to the truck to drive away. When everyone has left, the cans are hidden again.

**The way out.** The truck waits until everyone who is still in the level is at it, but at most 45 seconds, and then leaves with up to four (`crew.js`). The road is closed: a barrier and a ROAD CLOSED sign stand across it (`roadblock.js`). You drive straight through, they fly to pieces, and it goes on to the carnival of Level 4: 500 coins once a day. As on the way in, the truck stands still and the forest is moved past it.

**Mayday** lives there: a giant more than seven metres tall, grown around a broken power pole, with a big storm siren for a mouth. In the dark he looks like one of the poles along the road, except for the amber lamp on his head. He walks with long, slow steps, sees far, hears running and voices, and wails when he has seen you. When he catches you he bends down, picks you up, lifts you to his horn and eats you, and you are back at the truck. The cans you found stay found. In a headset, or with reduced motion, it goes dark for a moment instead of flying you up to his mouth. He cannot get into the **ranger station** or the **campsite**. He can reach you on the lookout and a little way up a tree.

**Be Mayday** is a mod for owners and admins (`skin.js`). In the forest you are as big as he is. Everywhere else you are the same monster at 3.2 metres, three times as tall as a monkey and only just below the lobby's ceiling, and he ducks by himself under doorways and low ceilings (`FITS`, `sizeOf` and `bend` there). Only in a duct too low even for that does he make himself smaller. In a headset you really are him: you look out from his height, his long arms, claws and fingers follow yours, and the left thumbstick walks him where you look, because he is far too tall to push himself along by hand (`walk` in `vr.js`). A jumps, crouching makes him crouch, and he goes down on his knees at the computer. You catch monkeys by walking up to them or with your claws. X on the left controller wails, or R on a keyboard.

`source/make-siren.py` sculpts him and makes `siren-model.js`, and `source/make-siren-sounds.py` makes his sounds and the truck's. `window.__game.pines` has the test hooks.

## Level 4: the carnival

Once you have finished Level 3, by driving away in the truck, you arrive in Level 4: the truck drives in beside the entrance arch and parks. From then on its portal in the portal room is open too. It is an abandoned carnival on a lot at night (`carnival-plan.js` is the map, `carnival.js` draws it and runs the game in it). Owners and admins can always use the portal. A carousel, a tall wheel, a funhouse, a ring of game booths and a string of dead bulbs stand dark on a round midway inside a chain-link fence, with a locked exit gate on the far side and a staff trailer off in the corner. An old organ plays in the merry-go-round (`organ.js`, from notes, as the radio does): slow and droning without power, and as it should once you have thrown its switch.

**The goal.** The power is out. Four breaker switches are hidden around the lot: one on the midway's main pole, and one each by the carousel, the wheel and the funhouse. Throw all four and the lights come up in waves as each zone powers on, and three games wake up. Each one gives a ticket, and with three tickets the Ferris wheel is ready to go. Get to it: 600 coins once a day. The exit gate lifts as well, and is a quiet way back to the lobby for the same coins. Everyone in a room shares the switches and the gate. When everyone has left, the breakers trip again.

**The games.** A pillar of light stands over each one, and stepping into its ring starts it. In the red big top you pop every balloon before the time is up, in the blue one you hit the clown when he pops up, and on the midway you copy a row of lights that grows. You play alone, on your own computer, and the ticket counts for everyone in the room. The Barker leaves you alone while you play and for four seconds after, but he hears every ticket. `fair.js` runs them, and how hard they are is at its top (`POP`, `WHACK`, `COPY`).

**The Ferris wheel.** It waits for your friends as the truck does and takes up to four, each in a car of their own. At the top it stops with a jolt, breaks off its legs, rolls through the fence and down the mountain, and crashes in the snow of Level 5 (`wheel.js`: the trip is worked out once at the start, so it is the same for everyone). The wheel stays where it is and the carnival and the mountain are moved past it. Just after it breaks off it cuts to the fall. On a computer the camera shows the wheel going over the edge, then you in your car, then the crash from below. In a headset your car has come off and falls straight and evenly beside the wheel (`falling`), because a seat that goes round with the wheel would make you sick, and the edges of what you see are darkened until you have landed. With reduced motion it goes dark instead and you only hear the rest. Those who stay behind see it roll away, and get it back afterwards.

**The Barker** lives there: a tall, thin ringmaster in a maroon tailcoat and top hat, with a painted white grin and two bulbs for eyes, who walks the midway on steel stilt-legs. He hunts by sight and by sound, and in the dark he is lit only by whichever lamp is nearest and powered, so a zone you have just switched on can show him to you a moment too late. The **ticket booth** and the **funhouse** are safe spots he cannot enter, and the **staff trailer** in the corner is a shortcut across the lot. When he catches you, you are back at the gate and the switches you threw and the tickets you won stay. In a headset, or with reduced motion, it goes dark for a moment instead.

**Be the Barker** is a mod for owners and admins (`skin.js`), on the mod menu's Monsters page. In a headset you really are him: his stilt body, arms and gloved hands follow yours, and his two footlight eyes and grin glow in the dark. The carnival's own Barker is gone while you are him.

`source/make-carnival.py` sculpts him and makes `carnival-model.js` on the shared monster skeleton, `hunter.js` thinks for him and `dressBarker` lights his eyes and grin. `window.__game.carnival` has the test hooks. The whole level is loaded lazily and fails safe: if anything in it cannot build, the carnival is simply absent and the rest of the game is untouched.

## Level 5: Frostfall Pass

Once you have finished Level 4, you are in Level 5: the wheel lies broken in the snow behind the cabin and one of its cars in the camp, and you have a few seconds before anything can catch you. Its portal in the portal room is open from then on too. It is a snowed-in camp high in the mountains at night (`frost-plan.js` is the map, `frost.js` draws it and runs the game in it). Owners and admins can always use the portal. By the portal you arrive in a warm cabin. Around a frozen lake lie a ship stuck in the ice, a crashed plane, an ice cave and a lookout hill, with a dead cable car station on the far side.

**The goal.** Light the four beacons, so that the cable car can find its way up. Touch any fire to light your torch, and carry the flame to a beacon before it burns out (`TORCH` seconds, faster in a storm). A lit beacon is a fire of its own, where you can light the torch again. When all four burn, the cable car comes. Step in and you ride out: 750 coins once a day, and the car takes you down to the desert (below). Everyone in a room shares the beacons and the storm. When everyone has left, the beacons go out again.

**The cold.** Away from a fire you slowly get colder, much faster in a storm, and frost creeps in from the edges of what you see. A fire, a burning beacon or the cabin warms you up. If you freeze, you wake up in the cabin and the beacons stay lit.

**Rime** the yeti walks the pass. He sees a burning torch from far away, but in a **storm**, which blows for `STORM` of every `ROUND` seconds, he can hardly see or hear you. So wait by a fire, or cross in the storm and freeze. He cannot get into the cabin. The lake is ice, so you slide on it. When he catches you, you are back in the cabin and the beacons stay lit.

**Be Rime** is a mod for owners and admins (`skin.js`), on the mod menu's Monsters page.

`source/make-yeti.py` sculpts him and makes `yeti-model.js` on the shared monster skeleton, `hunter.js` thinks for him and `dressYeti` lights his eyes. `window.__game.frost` has the test hooks. Like Level 4, the whole level is loaded lazily and fails safe.

## The desert: Dusty Flats

A quick stop between Level 5 and Level 6, with no monster in it (`desert-plan.js` is the map, `desert.js` draws it and runs the game in it). The cable car of Frostfall Pass glides down to a station on the edge of a sunny desert. A rocket stands on a pad in the middle, but its tank is empty.

**The goal.** Find the three red fuel cans and pour them in at the pump beside the rocket, one at a time. They lie in three of the seven places in `HIDES`, others on every visit, and vultures circle over one of them. With all three in, stand in the yellow ring. The rocket waits for your friends (`crew.js`), and then up to four monkeys fly on to Moonbase Echo: 250 coins once a day. Everyone in a room shares the cans and the rocket. When everyone has left, the cans are hidden again somewhere else. A portal beside the station goes back to the lobby.

`window.__game.desert` has the test hooks. If the desert cannot load, the cable car goes to the lobby as before.

## Level 6: Moonbase Echo

An abandoned base on the moon (`moon-plan.js` is the map, `moon.js` draws it and runs the game in it). Its portal in the portal room opens when you have finished Level 5, and owners and admins can always use it. You arrive in a glass dome, the only place Major Nobody cannot enter. Out in the big crater are a rocket on its pad, a broken greenhouse, a crashed saucer, a giant dish on a tower, a crystal cave, an old lander and a rover.

**The goal.** Bring the four power cells to the rack in front of the rocket, one at a time. One is in the greenhouse, one on the saucer, one up in the big dish and one in the cave. Touch a cell to carry it. With all four in, stand in the yellow ring beside the rocket. It waits for your friends like the truck and the Ferris wheel do (`crew.js`), and then up to four monkeys fly home in its glass nose: 1,000 coins once a day. In a headset the moon sinks away while your seat stays still. Everyone in a room shares the cells, the meteors and the rocket. When everyone has left, the cells go back.

**The moon.** Outside you weigh `PULL` of what you weigh at home, so you jump almost four metres high, and the yellow pads throw you higher. The air in your tank lasts `AIR` seconds. A green tank or the dome fills it, and without air you wake up in the dome. Every `ROUND` seconds a **meteor shower** comes: get under a roof, or stay out of the red rings, because a hit costs a quarter of your air.

**Major Nobody** is a space suit that walks by itself, with nobody in it. When he catches you, you are back in the dome and your cell is back where it was. The cells already in the rack stay there. **Be Major Nobody** is a mod for owners and admins (`skin.js`). `source/make-nobody.py` sculpts him and makes `nobody-model.js`, and `dressNobody` in `hunter.js` lights his eyes. `window.__game.moon` has the test hooks. Like Level 4, the level fails safe.

## The gamemode portal and Night Shift

The violet **GAME MODES** portal beside the Christmas tree leads to the game modes room (`hub-plan.js` is the plan of it, `night-room.js` draws it). Night Shift starts there. The boarded door to Become the Monster is on its right-hand wall, and there is room on the walls for the doors of later modes.

**Night Shift** is a game for one to twelve players. Stand in the green ring: the night starts after 20 seconds, or after 5 as soon as everybody in the room stands in it. Every night draws a map, a monster, a twist and two or three jobs by chance, and it does not repeat itself while there is something you have not had lately. Do every job (pillars of light show where), take the loot on the way, and run to the way out with the green light. The monster sleeps for the first 9 seconds. When the time is up it knows where you are, and a minute later the night is lost. Standing in a door for 3 seconds before the jobs are done gives up.

What the crew made is multiplied by the night and the twist and goes into your pot. Then you cash out in the gold ring, or risk the pot for one more night, which pays more. If the monster catches you, you keep a quarter of it. The first time you cash out each day pays 50 coins extra. Closing the game or walking back to the lobby with a pot pays it out, except in the middle of a night.

- **Maps**: the three of Become the Monster, the Rust Yard, Blackwater and the Night Mall, with their upper floors. The monster can climb the ramps and escalators.
- **Monsters**: the Stoker, the Skull, the Barker, the Lifeguard and the Flesh One. They hunt as they do in the levels (`hunter.js`), and hear you talk.
- **Twists**: quiet night, lights out (only your lamp shines), low gravity, sugar rush, thick fog, hungry monster, sleepy monster, payday and rush job. Your very first night is always a quiet one.
- **Jobs**: pick up trash, light lanterns in order, scrub slime, close valves (loud!), bring a fuse to its box and deliver pizza.

In a headset the time, the loot and the jobs float over your left hand, and touching a thing with a hand is enough. `night-plan.js` has every number and decides what a night is made of from one number (the seed), so that everyone in a room gets the same night. `night.js` runs it. Nobody is in charge: the newest night wins, and what is done stays done. To add a job, a twist or a kind of loot, add a line to its list in `night-plan.js` (a new job also needs its model in `night-room.js`).

## The recording studio

The black portal with the film strip in the lobby's east wall leads to the **recording studio**, where players film videos of the game. Stand on the red cross, pick one of 12 backdrops and one of four lights, and press RECORD. The big camera follows you, the screen over it shows what it sees, and the large screen by the sofa plays the videos you made. Everyone in the room sees the same backdrop and light.

The camera also works everywhere else in the game. On a computer C opens it and K records and stops, on a phone there is a **Camera** button, and in a headset clicking the right thumbstick holds a remote with a small screen over your left hand (while you have a hammer, that click still belongs to the hammer). It has six places to be: Tripod (in a headset you can grab it and put it anywhere), Follow, Selfie, Drone, My view, and Stage in the studio. There are five looks, three lenses, and a wide and a tall shape. A video is at most 5 minutes, or 3 in a headset.

Videos and photos go on a **shelf** of 12, in this browser on this device. They are not sent anywhere, unless you go live (below). **Save** puts one in the downloads and **Share** hands it to another app, where the browser can do that. When someone films, the others in the room see their camera with a red light and are told once. The voices of other players are never in a video, and your own only is if you switch on **My voice**.

**Going live.** The same camera can be streamed to Twitch, YouTube or TikTok. The game sends its picture and sound straight to `live.html` on a computer, and a streaming app such as OBS shows that page:

1. In OBS, add a **Browser** source with the address of the game plus `live.html#` and your code, 1280 wide and 720 high (720 by 1280 for the tall shape). Tick "Control audio via OBS". Without OBS, open `live.html` in a browser and type the code.
2. In the game, open the camera (right thumbstick in VR, C on a computer) and press **GO LIVE**. The picture starts by itself, and comes back by itself after a break.

The code stays the same on a device until **New code** is pressed on the page. Whoever has it can watch, up to three screens at once. The picture is only drawn while a screen is watching. Like in a video, the voices of friends are not in it, and yours only is with **My voice** (in VR the microphone must have been allowed on the title screen). The others in the room are told once that you are livestreaming. `stream.js` has both ends of the connection. LIV itself cannot be used, because its kit only works in Unity and Unreal games.

`film.js` is the camera: it draws the game a second time from another place (`shoot`), reads that picture back and hands it to the browser's own video recorder, with the game's sound. A slow device gets a smaller picture. `film-page.js` is the panel on the page, `film-shelf.js` the shelf, `studio-plan.js` says where everything in the studio stands, and `studio-room.js` draws it. To add a backdrop, put a wide picture of 1600 by 720 with its horizon three quarters of the way down in `studio/`, and add a line to `SETS`. The six pictures that are not painted in code were taken in the game's own levels.

## Become the Monster

**Closed for now.** Its door is boarded up. It is in the game modes room, behind the gamemode portal. Set `OPEN` to `true` at the top of `arena-plan.js` to open it again.

The door leads to a red theatre (`arena-plan.js` is the plan of it and of the maps, `arena.js` draws them, `rounds-plan.js` has the numbers and `rounds.js` runs the game). Stand in front of a poster to vote for a map and a game mode. The clock on the wall runs for 30 seconds, and drops to 8 once everybody has voted. The only mode so far is **1 Monster**: one player, never the same one twice in a row, becomes the monster and the others get 12 seconds to hide. The monkeys win by doing all their jobs or by lasting until the time is up. The monster wins by pulling off every head.

A monkey that loses its head goes back to the theatre with no head and no arms, and gets both back when the round ends. This is the only place where somebody who isn't an owner or admin can pull off a head, and only the round's monster can (`allow` and `may` in `plush.js`). In a headset the monster's hands follow yours and you walk with the joysticks.

Rounds give points and coins. Points raise your level (kept in this browser), and levels unlock monsters: the Stoker at 1, the Skull at 3, the Barker at 5, the guard at 8, and two more at 11 and 15. Alone, you practice as the monster against three plush monkeys, for less.

The maps are the Rust Yard, Blackwater and the Night Mall. The jobs, where they are and a twist for the round are drawn from a shared number, so every round is different and everybody sees the same one. `window.__game.rounds` has the test hooks.

## Dreamcore (work in progress)

A white portal in the dark forest of Level 2 leads to dreamcore. It is hidden in one of the forest's four corners (`CORNERS` in `hollow-plan.js`), and nearly dark until you come close. Whoever enters the empty forest first picks a corner at random, and everyone in the room finds it there; the bells you rang stay rung while someone is in dreamcore. Dreamcore is a few empty places that feel like a memory you never quite had.

**The town.** You fall out of the sky into the first place: green hills full of the same yellow houses, two water towers, and a big speaker that plays music when you come close. By day a normal monkey walks around. At night it shifts into the **flesh monkey**, a big monster with arms of bone, which chases you. Go into any house and it gives up and leaves. If it catches you, you fall from the sky again. The goal is to fill the water towers: turn on all the pumps that stand around the town, and the map board shows where they are. That pays 500 coins once a day. Everyone in a room shares the clock, the pumps and the monster. `town-plan.js` is the map, `town.js` draws it and runs the game in it, `hunter.js` thinks for the monster, and `source/make-flesh.py` sculpts it. `window.__game.town` has the test hooks.

**Be the flesh monkey** is a mod for owners and admins (`skin.js`). You look like a normal monkey until you press B, the Shift button, or B on the right controller. Press it again to shift back. He is too big to shift inside a house. The town's own monster is gone while you are shifted.

**The pool.** Behind the two blue doors at the end of the hallway is an endless flooded swimming pool: white-tiled halls and corridors, half of them under warm, still water, with lane lines in the deep basins, skylights, floating rings and beach balls, and `NO RUNNING` signs on the walls. A tall, pale **lifeguard** in red trunks and a white swim cap wades the water with a yellow duck ring around him. He hears you splash and run, and if he catches you in the water he carries you back to the shallow entry; climb out onto any dry tile and he cannot reach you. The goal is to pull the plug at the bottom of all five deep basins: stay down by a plug until it comes loose, and when the last one is out the water drains away, the lifeguard leaves, and you win 500 coins once a day. Everyone in a room shares the plugs and the water. `pool-plan.js` is the map, `pool.js` draws it and runs the game in it, `hunter.js` thinks for the lifeguard, and `source/make-guard.py` sculpts him. `window.__game.pool` has the test hooks.

**Be the lifeguard** is a mod for owners and admins (`skin.js`). Everyone sees you as the lifeguard, and in a headset his long arms are your own. R blows the whistle, or X on the left controller. Touch monkeys in the water to catch them. The pool's own lifeguard is gone while a player is him.

**The quiet places.** A door marked with a question mark in the town leads to a dim hallway where one doorway is full of daylight. Behind it is a huge lawn with a lone playground, a rainbow, a television that looks back at you, and a white door with a red question mark, which is the way back to the hallway. A second white door near the playground leads to a street where every house is the same and every house is number 7. Both ends of the street are not finished yet, but the two blue doors at the end of the hallway now lead to the pool. The portal in the hallway leads back to the town, and the portal in the town leads back to the forest, where the monster cannot catch you for the first four seconds. Nothing in the quiet places can hurt you.

The quiet places lie out of reach under the hills east of the jungle, and the town and the pool lie far away from everything else. The three quiet places are stacked on top of each other, and only the one you are in is drawn, so neither they nor the rest of the game slow each other down. `dream-plan.js` says where everything stands, where each door leads and what is solid. `dream.js` draws it, moves it, runs the doors and plays its song, which `source/make-dreamcore-song.py` makes from notes. Light and shadows are worked out when the game starts, so nothing has to be baked. The grain of an old photo is only drawn on a computer or phone, never in a headset, and it stands still for people who asked for less motion. To add a place, give it a height in `FLOOR`, doors in `GATES`, its solid parts in `dreamSolids()` and its looks in `buildDream()`.

## The portal room

The purple portal in the lobby, between the snack machine and Sector B, leads to a hall with a portal to Level 1, Level 2, Level 3, Level 4, Level 5, Level 6 and Dreamcore. It is the only shortcut: Sector B's entry has just a sign that points to it. Each one is chained up until you have got to that level by yourself, and the ones to Level 4, Level 5 and Level 6 until you have finished the level before, and the note on it says how. The first time you come back after that, its chains break. What you unlocked is saved in your browser. Owners and admins can go through all of them, like the other doors.

`guide.js` shows where to go. Someone who has never been in Level 1 sees a trail of arrows on the lobby's floor, up to the striped door, and the line `Go through the striped door to start Level 1`. In VR a card appears above your left hand whenever you look at that hand. It says what there is to do where you are, and in the lobby how to unlock the next portal.

`portals-plan.js` says where everything is, `portals.js` draws the room and runs the locks, and `portals/` holds the pictures you see in the portals. `frames.js` makes the textured frames, also those of the white portals and of the doors between the levels. To add a portal, add a line to `LEVELS` with a free wall, a frame and a picture. `window.__game.portals` has the test hooks.

## The vent, titles and the mod menu

A vent in the back wall of the lobby is there for the owner and admins only, who are known by their player id. Everyone else sees and touches a plain wall (`cover` in `vent.js`). There are no codes. The owner's own ids are in `OWNERS` in `staff.js`, and only the owner can give others a title, in the owner menu: ADMIN or BETA TEST. Beta testers cannot open the vent or use the mods. They equip their beta menu, and put their tag on or off, at the equip station in the coin shop. After that G, the **Beta menu** button, or Y on the left controller in VR opens a menu with the abilities, the whistle for Jordan, two monsters (the Stoker and the skull monster, see `TESTED` in `mods.js`) and the beta cosmetics. A beta tester who is a monster catches monkeys like anyone else, but only owners and admins can pull off heads.

The board in the room behind the vent picks the tag you wear: your own title, one below it, or none.

The mod menu is in the same room: fly, platforms, long arms, speed boost, moon gravity, rainbow fur, a page with all the monsters you can be, the abilities, and a soundboard that everyone in your room hears. Once you have used it there it comes with you: press G or the **Mods** button, or Y on the left controller in VR. On a computer, 1 to 8 play the sounds.

The **Monsters** page is bigger than the others: on the page, on the wall and in your hand in VR (`BIG` and `WALL` in `mods.js`, `#mods.big` in `index.html`). Every button also names the monster's ability.

**Jordan the cockatiel** (`bird.js`) flies round and round low over the jungle, and everyone sees the same bird. **Whistle for Jordan**, at the top of the abilities on the page and at the bottom of them in VR, calls the bird down onto your right shoulder, through the door if you are in the lobby or the coin shop. Press it again and Jordan flies off. With little wrtb's perch on, Jordan takes the left shoulder, and with the lizard on as well, your head. In levels the bird cannot fly to, it comes from close by. One player at a time can have Jordan, and monsters cannot whistle. `ROUND` is the way round, and it rises by itself over trees that stand in the way.

The menu has three pages: mods, sounds and abilities. Abilities are switched on one at a time. The **slingshot punch** is in `punch.js`: an arm stretches up to 7 metres and snaps back when the fist hits the ground, a wall or its full length. A player it hits goes limp for about two seconds and gets up again. On a computer, F, a click or the Punch button throws it, and it helps you aim at a player who is nearly in line. In VR, point a hand and pull its trigger, or pinch. A knocked player in VR keeps a still, dimmed view, because being thrown about in a headset makes people sick. Players at the computer, players who muted you, and anyone who just got up cannot be knocked over.

**Purple Nova** is in `nova.js`, and is thrown the same way. A blue and a red ball grow in your hands, merge, and fly up to 24 metres as one big purple ball that knocks over every player it rolls through, by the same rules as the punch. In VR you hold up both hands, and it goes where the hand that pulled the trigger points. Its light only ever fades in and out, and it turns see-through close to your eyes.

**Phantom Slash** is in `slash.js`. Three thin curved blades fly up to 18 metres, one behind the other and about twice a second, and leave cut marks that fade after a few seconds. It knocks players over by the same rules as the punch and hurts nobody. In VR it goes where your hand points, and turning your hand turns the blades.

The **pistol** is in `pistol.js`. Everyone sees it in your right hand while it is on. It holds 12 shots, flies up to 30 metres and reloads by itself. A hit knocks a player over by the same rules as the punch and hurts nobody. In VR it shoots where your right hand points. The model is built from many small parts, and it kicks back with every shot. In VR only the gun kicks, never the view.

**The monkeys are plush toys** (`plush.js`). A shot never takes anything off: it burns a small hole in the fur, right where it hits (under the pointer on a computer, along the gun in VR, and aim assist only helps shots that would miss), up to six on one monkey (four on a Quest 2), with a scorched edge that glows for a moment, a little smoke, and cotton coming out. The holes are drawn in the fur's own shader (`rig.js`) and mend after 35 seconds. A player who is one of the monsters, so only an owner or admin, can pull off another player's head: stand close and hold T or the button, and press T again to throw it. In VR, squeeze next to the head and pull. The further it goes, the more stitches pop and the wider the seam opens. Letting go early makes it spring back. Cotton, yarn and springs fly out, bounce off the floor and the walls and lie around for a while. The head is sewn on again after six seconds, and nobody can pull it for two seconds after that. In VR the view of whoever loses their head does not move. It is a toy on purpose: only stuffing inside, and never a wound. All the soft pieces are one draw call and all the springs another. A practice dummy that only you see stands in the room behind the vent.

**Endless Night** is in `domain.js`: a cutscene of about eight seconds. A dark ball grows around you, and everyone within 6 metres who does not run out in time is taken to a night sky with a black hole. Players outside only see the ball. Everyone in there stands still, and afterwards the others are knocked over by the same rules as the punch. It needs 25 seconds of rest, and nobody can be taken twice in a row right away. On a computer the camera moves like in a film. In VR your view is never moved, and everything fades slowly. `source/make-ability-sounds.py` makes the sounds of these and of the bonk stick.

Four more abilities share `powers.js`, and none of them hurts anybody:

- **Dawn Cannon**: light gathers between your hands for a second and goes off as a beam of up to 28 metres.
- **Thunder Step**: you turn into lightning, stand up to 9 metres further on, and knock over whoever was in between. In VR only the lightning goes and you stay where you are.
- **Frost Garden**: ice crystals race 13 metres over the ground. Whoever they reach stands in a block of ice for two seconds and then tumbles out of it. In VR a frozen player only sees ice at their feet.
- **Monkey Troop**: four copies of you run at the nearest players and burst into smoke when they touch one.

**Undertow** is another of the owner's powers, also only in the owner menu: a giant from the deep sea with a lantern on its head. Under the open sky it is more than seven metres tall, and it shrinks by itself to fit through doors and under ceilings (`deepOf` in `skin.js`). Its ability is the **tractor beam**: F, R, a click or the yellow button on a computer or phone, a trigger or X on the left controller in VR. The beam goes where you look for 3.4 seconds, tears stones out of the ground, lifts players up and drags them to you, and makes the monster of a level stagger. A wall stops it. A player in a headset is not moved: it gets darker for them and they are slow. The model is only fetched when somebody in the room is Undertow (`summon` in `game.js`). `source/make-undertow.py` sculpts it and makes `undertow-model.js`, `dressUndertow` in `hunter.js` lights the lantern, and the beam is in `skills.js`. It is shared as `ut` (who is Undertow) and `ua` (the spot the beam points at, null when it is off).

**Quake** is the owner's own power, in `quake.js`. It is not in the mod menu: it is switched on in the owner menu, under **Your powers** on the page and on the **Powers** page in VR and on the wall. `OWNED` in `mods.js` lists the owner's powers, and `has` only lets the owner use them. Your fist and body vibrate for 0.7 seconds, the ground trembles and stones hop, and then your punch cracks the air like a window. The pieces fall out, and shockwaves fly up to 22 metres the way you punched, tear up the ground and throw whoever they reach off their feet, by the same rules as the bonk stick. A wall stops them and cracks too. On a computer, F, a click or the button does it, and the picture shakes a little for everyone near (not with reduced motion). In VR, hold a trigger until your fist shakes and really punch, or point and let go. There you feel it in the controller and your view never moves. It stuns the monsters of the levels and of dreamcore for 6 seconds (`STUNNED` in `hunter.js`): they stand still, slump and see stars, cannot catch anyone, and everyone in the room sees it. It helps you aim at a monster in sight, and reaches one past a tree or a post. The Night Shift switches all powers off, so it does not work there. It runs through `powers.js` and is shared as `pw` like the four above.

**The jet** is the owner's other power, in `jet.js`, and is switched on in the same place. Switching it on puts you in it, and T (or X on the left controller) gets you out. W flies, A and D steer, Space and Shift go up and down, and F or a click boosts for a moment to the top speed in `JET`. In VR the sticks fly it, a trigger boosts, and it is slower and hardly tilts, so that the view stays calm. It turns away from the edge of the jungle by itself (`jetLimit` in `game.js`), goes slower in buildings and levels, and `hops` moves it in small steps so that it never goes through a wall. Everyone in the room sees and hears it: it is shared like a tractor, with a 2 as the last number of `rd`. If you switch it off in the air you float down.

The **bonk stick** is in `stick.js`: a thick branch in your right hand. On a computer F or a click swings it at the nearest player in front of you, and in VR you really swing it. A bonked player flies about 10 metres, limp and head over heels, bounces once and gets up after about 3.5 seconds. The rules are the same as for the punch. A bonked player in VR stays where they are with a still, dimmed view, like with the punch.

The owner has an **owner menu**, which nobody else can open or see: press O or the **Owner menu** button, use the screen in the room behind the vent, or press Y on the left controller in VR until it is in your hand. It lists the players in your room, the ones you met before, everyone who is banned and everyone without perms, with a name search. Press **Manage** on one of them to:

- **Ban** them for 1 to 7, 14 or 30 days, or for good. A ban that has an end stops by itself, and until then the player reads when that is. Unban ends it sooner. A banned player is kept out of rooms.
- **Kick** them. A kicked player may join again.
- **Remove perms**: they are no longer an admin or beta tester, lose the mods, the vent, the tag and the cosmetics that came with it, **Make admin** or **Make beta tester** gives them back.
- **Remove all items**, which asks for a second press because it cannot be undone, or press one item to take only that one. Coins stay. Single items need the player in your room. Everything else also works when they are away, and reaches them the next time they join a room with someone who has the new list.

The menu also hands you the **kick hammer** and the **ban hammer**, which bans for good: press F or click to swing on a computer, or hold the right trigger and swing in VR, where clicking the right stick puts the hammer away.

Kicks and bans are signed with the key of the owner's own browser, and every copy of the game checks the signature, so other players cannot fake one. Players pass the signed ban list on to each other, so it holds while the owner is away. There is no server, so the menu cannot show or ban people outside your room, and a banned player can come back by clearing the browser's data, using another device or changing their copy of the game. The same signed list holds when a ban ends, whose perms are gone and whose items were taken. `bans.js` is the list and the signatures, `banmenu.js` the owner menu, and `hammers.js` the hammers.

**New versions.** `newest.js` looks for a newer version when the page opens and every two minutes, and loads the page again, back in the same room. In a headset it waits until you leave VR. Pages from before version 117 have no such thing, so the files that a page only asks for later (`lib/peerjs.min.js` and everything loaded with `import()`) begin with a line that sends old pages to the newest version.

**The anti-cheat** is in `guard.js`. There is no server, so every copy of the game checks the other players by itself:

- **Player ids.** Each browser has a key pair, and its id is a fingerprint of the public half. Seeing an id does not help anyone to use it, because every proof is signed with the private half, for this room and this visit, and says when it was made. Whoever has not proved an id after eight seconds is not seen or heard. The owner menu shows ids and copies them, and everyone finds their own on the leaderboard page (P).
- **Titles.** The owner is whoever has an id in `OWNERS` in `staff.js`. The owner picks admins and beta testers in the owner menu (**Make admin**, **Make beta tester**), and their id goes on the owner's signed list (`ranks` in `bans.js`). Orders and the owner's badge are signed with the key of the owner's browser, which never leaves it. When that browser's data is cleared, its id is gone: put the new id in `OWNERS` and publish.
- **Signed powers.** Whatever needs a title (`SIGNED`) is signed again and again while it is used, so the host of a room, who passes it on, cannot add to it, and a recording is worthless after half a minute. Everything else that a player says about these things is left out before the rest of the game hears it (`clean`).
- **Floods and broken data.** The host cuts off whoever sends more than 90 messages a second (`p2p.js`), and data that makes no sense cannot stop the game (`net.js`).
- **Receipts.** A gift from the owner is kept with its signature, and others only see a bundle or admin cosmetic with one. Gifts from before version 112 have none: the owner is told when someone wears such a thing, and can give it again.
- **Moves.** Without a badge nobody can run faster than `LIMIT` for long, hang in the air in the jungle or the lobby, jump about, or have a clock that runs too fast. Whoever does it twice within a minute is not seen or heard for five minutes by the players who noticed, and the owner gets a report. The owner goes on seeing them. After a power that shoves people nobody is judged for six seconds.
- **Blocking.** **Report** on the leaderboard also has **Block**: you do not see or hear that player any more, in any room, until you unblock them (`monkey-blocked` in the browser's storage). Nobody who is blocked by the host gets into their room.
- **Locked rooms.** Whoever made the room can press **Lock room** in the Room window of the computer, and nobody new gets in. New room codes have six letters.
- **Names.** A name that pretends to be staff, such as 0WNER, is shown as MONKEY unless its player has a title.
- **Copies of the game.** The game on another address, such as a fork, has rooms of its own (`ROOMS` in `net.js`). Someone can change that too, and then everything above still holds.
- **Coins.** `wallet.js` seals the wallet with something of this browser in it, so typed numbers and wallets copied from someone else are put back. Days come from the server's clock (`clock.js`), not the computer's. A prize (`wallet.prize`) and the daily coins pay once a day, what you earn by playing (`wallet.earn`) ends at `CAP` a day, and coins at risk in Night Shift are in the wallet too (`hold`). The game makes one wallet: a script that makes a second one takes the bait and is banned. Use these calls for anything new that pays coins, and never count coins anywhere else.

- **Automatic bans.** Only the owner's copy of the game can ban, so this happens while the owner is in the room, and only with proof that nobody else can have made up (`punish` in `net.js`). Either the player's own game says it: `gate.js` puts bait in the browser's console, functions such as `cheats.fly()` that nothing in the game calls, and signs a confession with the player's own key when somebody calls one. Or the owner runs the room, hears the player directly, and catches them moving impossibly twice within three minutes. The ban is for good and takes their perms. In someone else's room the owner gets a report instead, because the host could have changed what others sent. At most 20 a visit, and never an id in `OWNERS`.
- **The door.** `gate.js` runs before anything else. Someone who is banned, has called the bait, or uses a browser that a program drives gets a page that says **You broke the rules**, every time, and nothing of the game loads or connects. **Unban** in the owner menu and then **Copy unban link** lets them back in: the link carries the newest signed list. The search field there also takes a player id.

The button **Anti-cheat is on** in the owner menu, and on its Reports page, switches it off for everyone, also the automatic bans. A new power that is shared with others must be added to the lists at the top of `guard.js`, or nobody will see it move people without blame. Someone who rewrites their own game can still give themselves coins and things that coins buy, and cheat a little within the limits.

`staff.js` holds the owner's ids and the titles. An id is no secret, because nobody can use it without its key. Someone who rewrites the game in their own browser can get past it, but others do not see a title without a badge. `vent.js` is the vent, and `mods.js` is the menu.

## Coins and the coin shop

You get 100 coins the first time you open the game each day. The coin shop is straight across the bridge. It is built like the facility, with its light worked out ahead of time. It sells hats, glasses, wings and more for 100 to 2,000 coins, and companions for 3,000 (below). Pick something and the monkey on the turntable tries it on. The equip station next to it puts on what you own, one thing in each place. Everyone in your room sees what you wear. On a computer or phone, press E or the button on the page, or click the screens.

In the room behind the vent, owners and admins have a **+1000 coins** button, and the owner has a button that unlocks every cosmetic.

The owner can also **give cosmetics and bundles away** at the coin shop's screen: pick a thing, press Give as a gift, then pick a player in the room. It costs no coins. A gift is signed with the owner's key and made out to one browser, like a ban (`bans.js`, `net.js`), so other players cannot send one. The player must be in the room at that moment, and keeps the gift in that browser.

**These bundles cannot be bought: VIP ($5.99), OG ($2.99), the galaxy skin ($1.99) and the see-through glass skin ($1.99).** They show a price in dollars, but the game has no accounts and no server, so it cannot take or check a payment. Selling them would need a payment account set up by an adult and a server that remembers who paid.

Coins and cosmetics are saved in your browser only. Another device starts from nothing, and someone who knows how can change their own numbers, so coins should never be worth real money.

To add a cosmetic, add a line at the end of `ITEMS` in `cosmetics.js`. `wallet.js` keeps the coins, `shop.js` builds the shop and its screens, `shop-page.js` is the panel on the page, and `shop-plan.js` says where everything stands. After changing `shop-plan.js`, run `node source/bake-facility.mjs shop` to work out the light in `shop-light.js` again. The galaxy and glass skins are drawn in `rig.js`.

### The tech tree

The board between the coin shop and the equip station sells upgrades that stay for good. There are three branches with four levels each, for 1,000, 2,000, 3,000 and 5,000 coins, one after the other:

| Branch | Each level | All four |
|---|---|---|
| Speed | +1% running, and pushing off in VR | +4% |
| Arm length | +2% reach in VR. On a computer the arms are longer too, and jumps a little higher | +8% |
| Coin boost | +2% on daily coins, prizes and coins from playing, and always at least one coin more | +8% |

They are tiny on purpose. Pressing a level picks it, and the button at the bottom buys it. While you are a monster, speed and arms do not count. Buying gives XP like everything else that costs coins. `tech-plan.js` has the prices and the steps, and `tech.js` draws the board and the panel on the page. The levels are in the wallet (`wallet.js`), under the same seal as the coins. `LIMIT` in `guard.js` must stay above what a player with everything can do, which is 5.6 metres a second running and 6.8 pushing off in VR.

### New Year's things, clothes and the coin bundles

The **New Year** tab sells 2027 glasses, a 2027 sash, hats, a clock, fireworks for your back, a sparkler and a party popper. They stay for sale after the holidays: take `ny: true` away to move one to its normal tab. The other tabs have some new things too.

Four bundles are sold for **coins**, and buying one gives all its pieces:

| Bundle | Coins | What is in it |
|---|---|---|
| Football pack | 4,500 | Jersey with your own name, number and color, helmet and cleats in ten colors |
| Gentleman's bundle | 4,500 | Suit in navy or black, glasses blacked out or clear, dress shoes in brown or black |
| Cowboy bundle | 7,500 | Outlaw hat, scarf, glasses and a revolver |
| Army bundle | 10,500 | Helmet, vest and boots in green, winter or desert camo, and an M4A1 |

**Colors:** press **Choose colors** in the shop or at the equip station (COLORS on the screens). Your choice is kept under `monkey-looks` (`looks.js`) and shared as `oz`. A name on a jersey has at most 10 letters and digits. Rude words and names that pretend to be staff are refused when you type them, and left out again on the screens of the others (`RUDE` in `looks.js`).

**Things in your hand** are only for show (`props.js`): F, a click or the button uses them, and R spins the revolver or reloads the M4A1. In VR the right trigger uses them and the left one does the trick. Nothing flies out that could hit someone, so everybody may use them. They are put away by themselves while the hand has an ability, a hammer or something else to do. They are shared as `oy`, a number that counts up and which of the two it was, never a place or a direction.

`outfits.js` has all these things and their prices. Clothes are the monkey's own body, a little bigger, with a painted picture on it (`cloth.js`), so they bend along. Monkeys have no legs, so shoes sit right under the body.

### Player levels and XP

Everyone has a **player level** from 1 to 100, which is not the same as the maps called Level 1 to 6. The game always writes it as "player level" or LVL. XP comes from two things:

- **Buying with coins:** 1 XP for every 5 coins. Gifts and free items give none.
- **Night Shift:** 10 XP for each job place you finish yourself, also when the monster catches you, and 75 more for getting out of night 1, 100 for night 2 and so on up to 200.

Level 2 takes 100 XP, and each level takes 25 more than the one before, up to 1,000. Your level is at the top of the page, on the computer, on your name tag and on the leaderboard, so friends in your room see it. In VR a card says when you reach a new one.

`xp.js` has all the numbers. To give XP for something else, add a line to `XP` there and call `xp.gain(...)` where it happens. XP is kept in the browser with a seal like the coins, under a key of its own (`monkey-xp`). Players share their level as `lvl`. Other games cannot check it, so it must never unlock anything that others rely on.

**Monsters.** A player level also unlocks the monsters you can be, in the levels and everywhere else: the Stoker at 3, the skull monster at 5, the lifeguard at 8, the flesh monkey at 11, the Barker at 14, Rime at 18, Major Nobody at 22 and Mayday at 26 (`UNLOCKS` in `xp.js`). Everyone has the **Monsters** button and G for it, and in VR the second press of Y on the left controller. Owners and admins still have all of them, and beta testers still have their two. A monster from a level has his ability, but cannot pull heads off. **Remove perms** in the owner menu takes a player's monsters away too.

Others let you be a monster when the level you share is high enough (`clean` in `guard.js`). They cannot check that level, so someone who rewrites their own game can make it up. All it gets them is a monster: no powers, no title, and the limits on speed, flying and teleporting still count for them.

### Companions

The **Pets** tab sells five companions for 3,000 coins each: a tiger, a floating goldfish, a baby elephant, a dog and a cat. One at a time follows you, everywhere: through doors, across the river and into every level. It sits down when you stand still, looks at you, and likes to be petted (click or tap it, or touch its head in VR). Send it home or call another one at the coin shop or the equip station. It waits while you are a monster, in the jet, or on a ride.

**Only you can see your companion.** `solo: true` in `ITEMS` keeps it out of what the game tells other players (`seen` in `cosmetics.js`). The owner menu does list who owns which one, like everything else.

`companion.js` moves and draws them, and `KINDS` at its top says how each one behaves. Their shapes are in `companion-model.js`. To change one, edit `source/make-companions.mjs` and run `node source/make-companions.mjs`. New things in `ITEMS` must go at the end of the list.

### Admin cosmetics

The **Admin** tab at the coin shop and the equip station, and the **Admin cosmetics** page of the mod menu, hold things that cannot be bought: nerd glasses with nerd teeth, **Spotty** the lizard as a shoulder pet (`pet.js`), and a **tractor** you can drive (`tractor.js`). Owners and admins have them as soon as the game knows their title. The owner gives them to anyone else in the room with **Give as a gift** at the coin shop's screen. Giving one to a player who already has it offers to take it back, and so does the owner menu.

The owner gives away the **Content Creator tag** the same way. It goes on by itself, above the player's name. Admins do not get it automatically and cannot give it. Like all titles it is only checked by the game itself, so someone who rewrites the game in their own browser could fake it.

**Driving:** wear the tractor, then press T or the button at the top, or X on the left controller in VR. W and S drive, A and D steer, Shift is faster and Space is the horn. In VR the left thumbstick drives and steers, the right one turns you and the tractor, and A is the horn. It cannot swim, fit in the vent or be driven by a monster, and in the horror levels it is no faster than a sprinting monkey.

**little wrtb's perch** lets you carry him on your shoulder, see "The baby monkey".

**Wings:** only the owner's red tractor has them. While riding it, B (on the right controller in VR) or the **Wings** button makes them grow, and it lifts off and hangs in the air. Space goes up, Shift goes down and H is the horn. In VR the right thumbstick goes up and down, and the left one still drives and steers. On a phone, hold Up to climb and let go to sink. B again folds the wings, and it glides down softly. Getting off in the air lands first. It flies up to 30 metres high (without a limit in Dreamcore) and stays above water. Everyone in the room sees the wings.

The **beta tractor** is green, with a striped roof and a BETA sign, and drives the same. Beta testers have it as soon as the game knows their title, and so do owners and admins.

To add an admin cosmetic, give a line in `ITEMS` `admin: true` instead of a price. Add `beta: true` too, and beta testers get it.

## The baby monkey

A little baby monkey wanders the facility, waves when you come close and gets out of your way. Pick **Name the baby** on the computer to name him. Your browser remembers the name. In a room, everyone sees the same baby, and anyone can rename him. His code is in `baby.js`.

**Picking him up:** press E next to him, or the button on a phone, and again to put him down. In VR squeeze the grip next to him, or pinch with a bare hand, and let go to put him down. He hangs from your pointer finger, swings when you move, and copies you like a mirror: his free arm, his head and his mouth do what yours do. Everyone in a room sees who holds him. If you let go of him outside the facility, he waves and goes back home to the lobby.

**Spotty** the lizard roams the facility too. When the two get close, the lizard holds still and the baby walks up and pets him, then they leave each other alone for a little while. Everyone in a room sees the same lizard. His looks are at the top of `lizard.js`.

**little wrtb** roams the facility as well: a small monkey in the lizard's black and orange, with slanted eyes and a wide red mouth (`wrtb.js`, his colors are in `LOOK` at the top and drawn by `PAINT`). Beta testers, admins and the owner have his **perch**, a cushion for the right shoulder, on the Admin (or Beta) cosmetics page and at the equip station. With it on he holds up his arms when you come close, and you can pick him up: E or the button, or in VR squeeze next to him. He rides on your shoulder wherever you go until you do the same again, take the perch off or turn into a monster. Put down outside the facility, he waves and goes home. Everyone in a room sees who carries him, and only one player can at a time.

## Christmas

From December 1 to 26, at the same moment all over the world (UTC), so friends in a room always see the same map, the lobby, the jungle, the river and the coin shop are dressed for Christmas. The horror levels and Dreamcore stay as they are, apart from one sad little tree by the door of Sector B. Run up the ramp around the giant tree in the clearing and touch the star. Santa flies over about every minute and a half, and the radio plays carols.

- **Switch it on or off:** near the top of `index.html`, `CHRISTMAS` is `'auto'` (the dates above), `'on'` or `'off'`. Add `?xmas=1` or `?xmas=0` to the address to try either one. When it is off, `xmas.js` is not even loaded and the game looks and runs as it always did.
- **Change the decorations:** `xmas-plan.js` has the places and colors, `xmas.js` builds everything, and the carols are in `music.js`. The carols are old songs in the public domain, played from notes.
- **Light:** the red and green rooms have light of their own in `facility-light-xmas.js` and `shop-light-xmas.js`. After changing them run `node source/bake-facility.mjs xmas` (see Changing the facility).

## New Year's Eve

From December 27 to January 6 (UTC) the sun is back, the last snow melts, and a **clocktower** stands in the clearing where the giant tree was. It counts down to the new year on all four sides, over its door and on a board in the lobby. A ramp winds up to its balcony, where you can ring the bell for confetti.

- **When:** the countdown ends at midnight in **US Central** time (`MIDNIGHT` in `newyear-plan.js`), at the same moment for everybody in the world, so a room celebrates together. The game sets its clock by the web server, because a computer's own clock can be wrong.
- **The show:** the sun goes down in the last three minutes, the gold ball drops in the last one, and at midnight there are bells, confetti and ten minutes of fireworks. Then the sun comes up again. Everything follows from the time, so nothing is sent between players.
- **The snow** melts a little every day and is gone two days into the year (`snowLeft`).
- **Try it:** `?newyear=1` or `?newyear=0` at the end of the address switches it on or off, and `?countdown=60` starts a minute before midnight. Only you see that. `NEWYEAR` near the top of `index.html` is `'auto'`, `'on'` or `'off'`, like `CHRISTMAS`.
- **Change it:** `newyear.js` builds everything with the tools of `xmas.js`. The tower plays Auld Lang Syne, an old Scottish tune, from notes in `music.js`.

## Sound

The lobby hums, ticks and gurgles, and the jungle has wind, birds, bugs and frogs that you can hear through the open door. Hands sound different on tile, rug, wood, metal, grass, dirt, bark and rock. Sector B always has a hollow, windy drone, with groaning metal, creaks, whispers and a heartbeat that quickens when the monster is near. These are real recordings, all in the public domain, and `sounds/CREDITS.md` lists who made them. `sound.js` plays them. If you change a file in `sounds/`, raise `PACK` in `sound.js`.

The radio on the lounge table has an on/off button and three channels with original music, which `music.js` plays from notes. In a room, everyone hears the same channel. **Settings** on the computer sets the volume of game sounds, the radio and players' voices.

Press M, the speaker button or **Sound on** on the computer to mute.

## The leaderboard and reports

A board in the lobby, under the safe zone sign, lists everyone in your room, with a **Mute** and a **Report** button for each. Press P or the **Players** button for the same list anywhere on a computer or phone. In VR, Y on the left controller holds up a small copy (staff and beta testers get their mod menu first, and the leaderboard on the second press). Muting is only for you, and your browser remembers it for the next time you meet. Someone who left can still be reported for five minutes.

A report has one of three reasons: hate speech, hacking or toxicity. It goes to the **owner menu**, which has a page for reports with Kick, Manage and Remove. With it come the reporter's name and three facts about the last minute: how many seconds the player talked, their top speed and the tag they wore. These come from the reporter's browser, so treat them as a hint and not as proof. No voice, picture or video is recorded.

There is no server, so a report waits in the reporter's browser until the reporter is in a room with the owner, and is sent then. It is locked with the owner's public key, so the other players cannot read it, and the owner's game answers with a signed receipt. The reports are kept in the owner's browser, 100 at most and 12 from one player. Reports from players who own the Content Creator tag are above all others, also when the tag is off. `roster.js` is the board, `reports.js` the reports.

## Voice chat

In a room, players hear each other from where their monkeys stand, and each monkey's mouth opens as wide as its player is loud. The browser asks for the microphone when you join. Press V, the microphone button, the left thumbstick in VR, or **Microphone** in **Settings** on the computer to switch yours on or off. Settings also turns everyone's voices up or down, and pressing a name in the room window or **Mute** on the leaderboard mutes that player for you. The code is in `voice.js`. Voices go straight between players and are never recorded.

## Playing online

Up to 12 players can share a code. Voice goes from each player to every other one, and everything else through the player who opened the room. All of it travels through a relay (`relay.js`), so nobody in a room sees anyone's internet (IP) address. The relay and the introduction service do see it. The game tries the relay before every room. When it is down, the public lobbies are closed, and a room with a code connects the players directly, which the computer says in red. The public [PeerJS](https://peerjs.com) service introduces them. Share codes only with people you trust. Nothing is stored.

**Public lobbies** are six rooms that anybody can join without a code. Press **Public lobbies** on the computer: the list shows how many are in each one, and **Quick join** picks the busiest one with room left. `lobbies.js` has their names. There is no server with a list, so the computer asks whoever runs each lobby for its number of players (`look` in `p2p.js`). The question and the answer travel as notes on connections that are never made, so looking at the list shows nobody your IP address. The first time, a page says what playing with strangers means and asks. The free relay is shared by many people. `OWN` at the top of `relay.js` takes one of your own.

The live camera (`live.html`) does not use the relay: it is meant for your own computer, so keep its code to yourself.

In a lobby the microphone starts off, whatever your setting is, nobody can lock the lobby, and blocking someone hides them from you but does not throw them out.

Poses go out about 20 times a second, 12 in a room of more than seven. `motion.js` plays them back smoothly and copes with a shaky connection, and `p2p.js` sends only what changed. Other players' monkeys get a simpler model and less fur the further away they are (`FULL` in `net.js`). If the player who opened the room leaves, someone else takes over and nobody disappears meanwhile.

## Run it yourself

There is no build step. Serve this folder with any web server, for example `npx http-server`. VR needs HTTPS or localhost.

## Changing the facility

`facility-plan.js` describes the building and `facility.js` draws it. Its light is worked out ahead of time and stored in `facility-light.js`, so after changing the plan run `npm i --no-save three three-mesh-bvh pngjs && node source/bake-facility.mjs`.

## Credits

Uses [three.js](https://threejs.org) and [PeerJS](https://peerjs.com), both under the MIT license. The typefaces Lilita One, Nunito and VT323 are under the SIL Open Font License, see `fonts/LICENSES.txt`. Their licenses are in `lib/`.

## Older headsets

A Quest 2 gets a lighter game by itself, and the corner of the page then says `light mode`: a smaller picture, less grass and fur, simpler trees, a smaller mirror and half the leaves. The Quest Pro and older Pico headsets get it too. The Quest 3 and 3S, computers and phones are not changed by it. `device.js` decides from the browser's name (`LITE`), and `?lite=1` or `?lite=0` at the end of the address tries either one anywhere. `cull.js` leaves out what walls hide while you are in the lobby or the shop, and tiny things far away. Every headset uses it, also the Quest 3 and 3S. In VR those also get simpler models for your own monkey, your friends, the baby, little wrtb and the doll in the shop. Give new places the `light` flag in `game.js`, and keep what one picture draws under about a million triangles there.

`fast.js` keeps the game quick in a world with this many levels. Instead of going through every wall and trunk of every level, the game asks `world.near.boxes.at(x, z, r)` or `world.near.posts.at(x, z, r)` what is within `r` metres. Something solid that moves sideways while you play needs `loose: true`, or a call to `moved()` after it has moved, or the game looks for it in its old place. Moving up and down is always fine. It also leaves out the work of placing things in hidden levels and things that have not moved.

In every headset the mirror draws one eye at a time, shadows move in every other picture, leaves and grass far from you are thinner, and friends behind you are not drawn. VR starts at 72 pictures a second. The shaders for the mirror are made while the game loads, because making them at the mirror froze the view.

**Enter VR** asks the headset for VR before anything else. Never put a question or a wait in front of it: headsets only allow VR right after a press. The microphone therefore has its own button on the title screen, and joining a room inside VR does not ask for it. If VR does not start, the title screen says why.

**The Meta button** opens the headset's own menu over the game, and takes your hands away until it closes. You hang where you are meanwhile, and alone the world waits for you (`away` in `vr.js`, `pausing()` in `game.js`). Hands also vanish for a moment when you switch between controllers and bare hands, so only ask a hand for `h.src` while `h.live` is true. A mistake in one picture is written to the console and the game goes on (`safely()`), because three.js would otherwise never ask for another picture.

## Keeping it fast

A monkey is the heaviest thing on the screen, so its model has fewer triangles as soon as you are not close to it, your own monkey too (`lighten()` in `rig.js`). Monsters look for their way a few milliseconds at a time (`begin()` in `hunter.js`), because a long way through a big map takes longer than one picture may take. The materials and pictures of every place are made ready soon after the game opens (`prepare()` in `game.js`), so nothing stands still the first time you go somewhere. A headset or computer that cannot keep up gets less grass and less fur. Shadows are drawn anew for every picture: skipping some makes a moving monkey flicker, because it wears its own old shadow.
