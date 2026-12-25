// The card that floats in front of you in VR when the owner gives you something. On a computer or phone the page says it instead.
import * as T from 'three';
import { ITEMS } from './cosmetics.js';
import { label, F1, F2 } from './panel.js';

export function createPresent({ scene, cam, shop }) {
  const c = document.createElement('canvas'); c.width = 640; c.height = 300; const g = c.getContext('2d'), tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
  const card = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); card.scale.set(.64, .3, 1); card.renderOrder = 50; card.visible = false; scene.add(card);
  const to = new T.Vector3(), way = new T.Vector3(); let left = 0;
  const aim = () => { cam.getWorldDirection(way); to.setFromMatrixPosition(cam.matrixWorld).addScaledVector(way, 1.1); to.y -= .12; };
  return {
    card,
    show(id) {
      const it = ITEMS[id]; g.clearRect(0, 0, 640, 300); g.fillStyle = '#c4613a'; g.beginPath(); g.roundRect(4, 4, 632, 292, 34); g.fill(); g.fillStyle = '#f7ecd4'; g.beginPath(); g.roundRect(18, 18, 604, 264, 24); g.fill(); if (shop.pics[id]) g.drawImage(shop.pics[id], 36, 60, 180, 180);
      label(g, 'A GIFT FOR YOU!', 420, 78, `400 46px ${F1}`, '#c4613a', 380); label(g, it.gives ?? it.name, 420, 144, `400 42px ${F1}`, '#4a2f1e', 380); label(g, 'From the owner', 420, 196, `800 28px ${F2}`, '#4a2f1e', 380); label(g, 'Wear it at the equip station', 420, 236, `800 25px ${F2}`, '#4a2f1e', 380);
      tex.needsUpdate = true; aim(); card.position.copy(to); card.visible = true; left = 7;
    },
    note(title, text) { // news without a present
      g.clearRect(0, 0, 640, 300); g.fillStyle = '#c4613a'; g.beginPath(); g.roundRect(4, 60, 632, 180, 34); g.fill(); g.fillStyle = '#f7ecd4'; g.beginPath(); g.roundRect(18, 74, 604, 152, 24); g.fill(); label(g, title, 320, 122, `400 46px ${F1}`, '#c4613a', 570); label(g, text, 320, 180, `800 30px ${F2}`, '#4a2f1e', 570); tex.needsUpdate = true; aim(); card.position.copy(to); card.visible = true; left = 5;
    },
    update(dt, on) { if (!card.visible) return; if (!on || (left -= dt) < 0) { card.visible = false; return; } aim(); card.position.lerp(to, 1 - Math.exp(-dt * 4)); }, // it drifts along with your view
  };
}
