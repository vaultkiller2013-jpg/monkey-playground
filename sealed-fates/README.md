# Sealed Fates
Browser game, flat screen and WebXR. No build step: serve this folder over HTTPS (or localhost) and open index.html.
- js/data.js: every cost, damage number, boss, spell and perk
- js/human.js, js/beasts.js: sculpted people, races, animals and Alphas
- js/world.js: the island. js/build.js: base building. js/combat.js: fights, gathering, spells
- js/skills.js: the twelve skill trees, their odds and their skills
- js/ui.js: in-game menus (shared by screen and VR). js/lobby.js: character menu and shop
- js/main.js: controls, VR, camera, lives
Saves live in the browser's localStorage. Rendering uses three.js (MIT), in vendor/.
