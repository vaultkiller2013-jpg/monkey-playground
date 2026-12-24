// A flat screen with buttons on it, pressed with a fingertip in VR or a click.
// A button with off set is not on the screen right now. W, H: its size in pixels. w, h: its size in metres. buttons: [{ x, y, w, h }] in pixels.
import * as T from 'three';
export function screen(W, H, w, h, buttons) {
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H; const g = canvas.getContext('2d'), tex = new T.CanvasTexture(canvas); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
  const mat = new T.MeshBasicMaterial({ map: tex, toneMapped: false }), geo = new T.PlaneGeometry(w, h), tips = new Map(), L = new T.Vector3();
  const at = (X, Y) => buttons.findIndex(b => !b.off && X > b.x - 3 && X < b.x + b.w + 3 && Y > b.y - 3 && Y < b.y + b.h + 3);
  return {
    g, tex, mesh: () => new T.Mesh(geo, mat), at, forget: key => tips.delete(key), hit: uv => at(uv.x * W, (1 - uv.y) * H),
    // A fingertip presses by going through the front, and must come back out before the next press. Returns the button, or -1.
    touch(key, mesh, size, tip) { mesh.worldToLocal(L.copy(tip)); const z = L.z * size, was = tips.get(key); if (z > .014) tips.set(key, true); else if (z < .002) { tips.set(key, false); if (was && z > -.12) return at((L.x / w + .5) * W, (.5 - L.y / h) * H); } return -1; },
  };
}
export const F1 = '"Lilita One", Nunito, "Arial Black", sans-serif', F2 = 'Nunito, Verdana, sans-serif';
export const label = (g, s, x, y, font, c, max) => { g.font = font; g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y, max); };
// A raised button: a shadow under it, a lighter top edge and a darker bottom, the same on every screen in the game.
export const slab = (g, b, c, r) => {
  const shape = (y, h) => { g.beginPath(); g.roundRect(b.x, y, b.w, h, r); }; g.fillStyle = '#0008'; shape(b.y + 5, b.h); g.fill(); g.fillStyle = c; shape(b.y, b.h); g.fill();
  const k = g.createLinearGradient(0, b.y, 0, b.y + b.h); k.addColorStop(0, '#ffffff38'); k.addColorStop(.45, '#ffffff00'); k.addColorStop(1, '#00000024'); g.fillStyle = k; g.fill();
  g.save(); g.clip(); g.strokeStyle = '#ffffff40'; g.lineWidth = 3; g.beginPath(); g.roundRect(b.x + .5, b.y + 1, b.w - 1, b.h + 6, r); g.stroke(); g.restore();
};
