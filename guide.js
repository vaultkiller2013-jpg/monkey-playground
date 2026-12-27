// Shows where to go. Someone who has never been in Level 1 gets a trail of arrows on the lobby's floor, up to the striped door.
// In VR a small card at your left hand says what there is to do whenever you look at that hand, because the words in front of you go away again.
import * as T from 'three';
import { SECTOR_DOOR as GATE } from './facility-plan.js';
import { LEVELS } from './portals-plan.js';
import { F1 } from './panel.js';

const TRAIL = [[-2.3, 33.1], [-3.5, 31.8], [-5, 30.3], [-6.4, 29.5], [-7.8, 29.5]], END = { x: GATE.x, z: 29.5 }; // the arrows, from the computer to the door
const W = 640, H = 230, SIZE = .32, GOLD = 0xffd21f; // the card, in pixels, and its width in metres
const FIRST = 'Go through the striped door to start Level 1';

// got(key): whether you have reached that level. goal(): what the place you are in wants from you
export function createGuide({ scene, got, goal, tell, calm }) {
  const S = { goal: '', in: false, on: false, look: 0, told: 0, tip: 0 }, trail = new T.Group(); scene.add(trail); trail.visible = false;

  // ---- the trail
  const chevron = new T.Shape(); for (const [i, [x, y]] of [[0, .26], [.3, -.04], [.3, -.24], [0, .06], [-.3, -.24], [-.3, -.04]].entries()) chevron[i ? 'lineTo' : 'moveTo'](x, y); const flat = new T.ShapeGeometry(chevron).rotateX(-Math.PI / 2).rotateY(Math.PI); // points along +z
  const arrows = TRAIL.map(([x, z], i) => { const to = TRAIL[i + 1] ?? [END.x, END.z], m = new T.Mesh(flat, new T.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: .8, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.position.set(x, .014, z); m.rotation.y = Math.atan2(to[0] - x, to[1] - z); m.renderOrder = 2; trail.add(m); return m; });

  // ---- the card
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
  const card = new T.Mesh(new T.PlaneGeometry(SIZE, SIZE * H / W), new T.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); card.renderOrder = 44; card.frustumCulled = false; card.visible = false; scene.add(card); let was = '';
  function write(text) {
    if (text === was) return; was = text; g.clearRect(0, 0, W, H); g.fillStyle = '#0f2a1df0'; g.beginPath(); g.roundRect(5, 5, W - 10, H - 10, 34); g.fill(); g.strokeStyle = '#ffd21f'; g.lineWidth = 5; g.stroke(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffd21f'; g.font = `400 32px ${F1}`; g.fillText('WHAT TO DO', W / 2, 42);
    let px = 54, lines; do { g.font = `400 ${px}px ${F1}`; lines = ['']; for (const w of text.split(' ')) { const l = lines.at(-1), n = l ? `${l} ${w}` : w; if (l && g.measureText(n).width > W - 60) lines.push(w); else lines[lines.length - 1] = n; } } while ((lines.length > 2 || g.measureText(lines[0]).width > W - 60) && (px -= 3) > 30);
    g.fillStyle = '#fff8e6'; lines.forEach((l, i) => g.fillText(l, W / 2, 138 + (i - (lines.length - 1) / 2) * px * 1.12, W - 50)); tex.needsUpdate = true;
  }
  document.fonts?.load?.(`400 40px "Lilita One"`).then(() => { was = ''; }).catch(() => {});

  const eye = new T.Vector3(), up = new T.Vector3(0, 1, 0), m4 = new T.Matrix4(); let t = 0;
  // home: you are in the lobby. quiet: something else is telling you what to do. way: where you look. note: words are floating in front of you
  function update(dt, { home, quiet, vr, hands, head, way, k, busy, note }) {
    t += dt; S.in = home; const fresh = !got('level1'), before = S.goal; S.goal = home && fresh && !quiet ? FIRST : ''; trail.visible = !!S.goal; if (S.goal !== before) S.changed = true;
    if (trail.visible) arrows.forEach((m, i) => { const u = calm ? .5 : (t * .9 - i / arrows.length + 9) % 1; m.material.opacity = calm ? .85 : .6 + .4 * Math.max(0, 1 - u * 1.8); });
    if (!vr) { card.visible = false; S.look = S.told = 0; return; }
    if (S.goal && S.told < 5 && (S.told += dt) >= 5) tell(FIRST); // once, a moment after you put the headset on
    const next = LEVELS.find(l => !got(l.key)), text = quiet ? '' : goal() || S.goal || (home && next ? next.how.join(' ') : ''), h = text && !busy && !note && hands.find(h => h.live && h.side === 'left' && !h.hold);
    const seen = h && eye.copy(h.pos).sub(head).normalize().dot(way) > (S.look > 0 ? .86 : .92); S.look = seen ? Math.min(1, S.look + dt * 5) : Math.max(0, S.look - dt * 6); // you have to look at your hand, so that it is never in the way
    card.visible = !!h && S.look > .5; if (!card.visible) return; write(text); card.material.opacity = Math.min(1, S.look * 2 - 1); card.scale.setScalar(k); card.position.copy(h.pos).addScaledVector(up, .15 * k); card.quaternion.setFromRotationMatrix(m4.lookAt(head, card.position, up));
  }
  return { S, card, trail, update };
}
