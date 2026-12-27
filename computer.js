// The player terminal: an old beige computer on a steel office desk in the facility. The screen shows the MonkeyOS canvas.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { K, surfaced } from './materials.js';

export const SPOT = { x: -1.3, z: 35.4, ry: Math.PI };
export const SCREEN = { w: .64, h: .48, y: .87, z: .17 };
export function buildComputer(scene, canvas) {
  const root = new T.Group(); root.position.set(SPOT.x, 0, SPOT.z); root.rotation.y = SPOT.ry; scene.add(root);
  const mat = (c, r = .6, o = {}, kind = K.plastic) => surfaced(new T.MeshStandardMaterial({ color: c, roughness: r, ...o }), { kind, size: kind === K.wood ? 1 : 2, much: o.map ? 0 : 1 }), beige = mat(0xcfc5a8, .55), dark = mat(0xaaa083, .65), black = mat(0x15171a, .4), steel = mat(0xe3d3b2, .5, {}, K.paint), trim = mat(0xc4613a, .55, {}, K.paint), top = mat(0xa8703f, .5, {}, K.wood), brass = mat(0xb78d48, .35, { metalness: .4 }, K.steel), foot = mat(0x4a2f1e, .7, {}, K.wood), paper = mat(0xfff6e2, .9);
  const add = (g, m, x = 0, y = 0, z = 0, p = root) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const slab = (w, h, d, r = .015) => { const s = new T.Shape(), a = w / 2 - r, b = h / 2 - r; s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b); s.lineTo(-a, b); s.closePath(); return new T.ExtrudeGeometry(s, { depth: d - 2 * r, bevelThickness: r, bevelSize: r, bevelSegments: 3, curveSegments: 1 }).translate(0, 0, -d / 2 + r); };
  // desk: a steel office desk with a wooden top, two banks of drawers and brass handles
  const tall = new T.Group(), low = new T.Group(); root.add(tall, low); low.visible = false; // in VR the whole desk is lower, and stands on short legs instead of sinking into the floor
  add(slab(1.72, .036, .8, .01), top, 0, .441, 0); add(slab(1.7, .03, .78, .006), trim, 0, .411, 0); add(slab(.68, .036, .24, .01), top, -.12, .441, .5); add(slab(.66, .03, .23, .006), trim, -.12, .411, .49); add(new T.BoxGeometry(1.5, .3, .02), steel, 0, .25, -.33, tall); // the leaf in front holds the keyboard
  for (const x of [-.62, .62]) { add(slab(.4, .36, .7, .012), steel, x, .22, 0, tall); add(new T.BoxGeometry(.36, .04, .66), foot, x, .02, 0, tall); add(slab(.4, .06, .7, .008), steel, x, .37, 0, low); add(new T.BoxGeometry(.36, .024, .66), foot, x, .332, 0, low); for (let i = 0; i < 3; i++) { add(slab(.35, .104, .016, .005), beige, x, .345 - i * .113, .354, tall); add(slab(.1, .014, .02, .004), brass, x, .355 - i * .113, .368, tall); add(new T.BoxGeometry(.07, .026, .004), paper, x, .327 - i * .113, .3635, tall); } }
  // monitor
  const mon = new T.Group(); mon.position.set(-.1, SCREEN.y, 0); root.add(mon);
  const fr = new T.Shape(); { const a = .405, b = .33, r = .035; fr.moveTo(-a + r, -b); fr.lineTo(a - r, -b); fr.quadraticCurveTo(a, -b, a, -b + r); fr.lineTo(a, b - r); fr.quadraticCurveTo(a, b, a - r, b); fr.lineTo(-a + r, b); fr.quadraticCurveTo(-a, b, -a, b - r); fr.lineTo(-a, -b + r); fr.quadraticCurveTo(-a, -b, -a + r, -b); }
  const hole = new T.Path(); { const a = SCREEN.w / 2 + .004, b = SCREEN.h / 2 + .004, y = .03; hole.moveTo(-a, y - b); hole.lineTo(-a, y + b); hole.lineTo(a, y + b); hole.lineTo(a, y - b); hole.closePath(); } fr.holes.push(hole);
  add(new T.ExtrudeGeometry(fr, { depth: .1, bevelThickness: .012, bevelSize: .01, bevelSegments: 3 }), beige, 0, 0, .075, mon);
  const back = new T.BoxGeometry(.76, .62, .44, 1, 1, 6), bp = back.attributes.position; for (let i = 0; i < bp.count; i++) { const k = (bp.getZ(i) + .22) / .44, s = .62 + .38 * Math.min(1, k * 1.5); bp.setX(i, bp.getX(i) * s); bp.setY(i, bp.getY(i) * s - (1 - s) * .1); } back.computeVertexNormals(); add(back, beige, 0, 0, -.14, mon);
  for (let i = 0; i < 9; i++) add(new T.BoxGeometry(.3, .006, .012), black, 0, .318, .03 - i * .024, mon);
  add(new T.CylinderGeometry(.12, .17, .05, 28), dark, 0, -.355, -.04, mon); add(new T.CylinderGeometry(.2, .22, .034, 32), beige, 0, -.394, -.03, mon);
  const label = document.createElement('canvas'); label.width = 512; label.height = 64; { const q = label.getContext('2d'); q.fillStyle = '#cfc5a8'; q.fillRect(0, 0, 512, 64); q.font = 'bold 40px Tahoma, Verdana, Arial, sans-serif'; q.textBaseline = 'middle'; q.fillStyle = '#3a3830'; q.fillText('Monkey', 20, 34); const w = q.measureText('Monkey').width; ['#d92b2b', '#2f8f28'].forEach((c, i) => { q.fillStyle = c; q.fillText('64'[i], 34 + w + i * 27, 34); }); }
  const lt = new T.CanvasTexture(label); lt.colorSpace = T.SRGBColorSpace; add(new T.PlaneGeometry(.26, .0325), mat(0xffffff, .6, { map: lt }), -.2, -.272, .1885, mon).castShadow = false;
  for (let i = 0; i < 3; i++) add(new T.CylinderGeometry(.011, .011, .014, 14).rotateX(Math.PI / 2), dark, .12 + i * .04, -.272, .19, mon);
  add(slab(.05, .03, .016, .005), trim, .29, -.272, .192, mon); const led = add(new T.SphereGeometry(.006, 10, 8), new T.MeshBasicMaterial({ color: 0xffa31f }), .34, -.272, .19, mon);
  // glass, bulging a little like a real tube
  const sg = new T.PlaneGeometry(SCREEN.w, SCREEN.h, 24, 18), sp = sg.attributes.position; for (let i = 0; i < sp.count; i++) sp.setZ(i, .016 * (1 - (sp.getX(i) / SCREEN.w * 2) ** 2) * (1 - (sp.getY(i) / SCREEN.h * 2) ** 2));
  const tex = new T.CanvasTexture(canvas); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8; tex.generateMipmaps = true; tex.minFilter = T.LinearMipmapLinearFilter;
  const screen = new T.Mesh(sg, new T.MeshBasicMaterial({ map: tex, toneMapped: false, fog: false })); screen.position.set(0, .03, .168); mon.add(screen); add(new T.BoxGeometry(SCREEN.w + .02, SCREEN.h + .02, .01), black, 0, .03, .135, mon);
  // tower
  const tw = new T.Group(); tw.position.set(.58, .769, -.06); root.add(tw); add(slab(.23, .62, .5), beige, 0, 0, 0, tw);
  add(slab(.19, .05, .012, .004), dark, 0, .24, .25, tw); add(new T.BoxGeometry(.17, .005, .004), black, 0, .24, .258, tw); add(slab(.19, .05, .012, .004), dark, 0, .175, .25, tw); add(new T.BoxGeometry(.12, .009, .004), black, -.01, .182, .258, tw); add(slab(.03, .014, .012, .003), beige, .065, .165, .256, tw);
  add(new T.CylinderGeometry(.022, .022, .016, 20).rotateX(Math.PI / 2), dark, .055, .08, .252, tw); add(new T.SphereGeometry(.006, 8, 8), new T.MeshBasicMaterial({ color: 0x3cff6a }), -.06, .09, .251, tw); add(new T.SphereGeometry(.006, 8, 8), new T.MeshBasicMaterial({ color: 0xff5a2a }), -.06, .07, .251, tw);
  for (let i = 0; i < 9; i++) add(new T.BoxGeometry(.16, .007, .006), black, 0, -.05 - i * .024, .25, tw);
  // mouse, cable, banana, leaves
  const ms = add(new T.SphereGeometry(.045, 20, 14).scale(.72, .5, 1.1), beige, .3, .47, .28); add(new T.BoxGeometry(.002, .006, .04), black, 0, .021, .026, ms).rotation.x = .3;
  const tube = (p, r, m) => add(new T.TubeGeometry(new T.CatmullRomCurve3(p.map(q => new T.Vector3(...q))), 30, r, 8), m); tube([[.3, .475, .23], [.33, .468, .12], [.4, .468, 0], [.44, .47, -.2]], .005, dark); tube([[-.12, .48, .27], [-.36, .47, .15], [-.55, .468, .02], [-.5, .468, -.3]], .006, dark);
  const ban = add(new T.TorusGeometry(.085, .021, 12, 24, 2.2), mat(0xf2c414, .5), -.62, .482, .2); ban.rotation.set(-Math.PI / 2, 0, .4); for (const a of [0, 2.2]) add(new T.SphereGeometry(.019, 10, 8).scale(1, 1.2, 1), mat(0x4a3518, .9), Math.cos(a) * .085, Math.sin(a) * .085, 0, ban);
  // on the desk: a mug, floppy disks and a stack of papers
  add(new T.CylinderGeometry(.036, .032, .085, 24, 1, true), mat(0xc4613a, .45, { side: T.DoubleSide }), -.7, .502, -.12); add(new T.CylinderGeometry(.034, .034, .004, 24), mat(0x3a1f10, .3), -.7, .53, -.12); add(new T.TorusGeometry(.024, .006, 8, 18), trim, -.742, .502, -.12);
  for (let i = 0; i < 4; i++) add(new T.BoxGeometry(.19, .003, .26), paper, .74, .461 + i * .0032, .2).rotation.y = -.12 + i * .05;
  [0x3a2c22, 0xc4613a, 0xd99f38].forEach((c, i) => { const f = add(new T.BoxGeometry(.09, .004, .09), mat(c, .5), .73 + i * .008, .476 + i * .0045, .21 - i * .006); f.rotation.y = .2 - i * .25; add(new T.BoxGeometry(.05, .0012, .034), paper, 0, .0024, .018, f); });
  // about a hundred small parts become one mesh per color, which is much quicker to draw
  root.updateMatrixWorld(true); const fuse = (home, stay) => { const by = new Map(), gone = [], inv = home.matrixWorld.clone().invert(); (function walk(o) { for (const c of o.children) { if (stay.includes(c)) continue; if (c.isMesh) { const g = (c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone()).applyMatrix4(c.matrixWorld).applyMatrix4(inv); if (!by.has(c.material)) by.set(c.material, []); by.get(c.material).push(g); gone.push(c); } walk(c); } })(home); for (const c of gone) c.removeFromParent(); for (const [m, list] of by) { const o = new T.Mesh(mergeGeometries(list), m); o.castShadow = !m.isMeshBasicMaterial; o.receiveShadow = true; home.add(o); } };
  mon.remove(screen); fuse(tall, []); fuse(low, []); fuse(root, [tall, low]); mon.add(screen);
  root.updateMatrixWorld(true);
  const centre = screen.getWorldPosition(new T.Vector3()), normal = new T.Vector3(0, 0, 1).applyQuaternion(root.quaternion);
  const setLow = on => { tall.visible = !on; low.visible = on; };
  return { root, setLow, screen, tex, led, centre, normal, front: centre.clone().addScaledVector(normal, .95).setY(0) };
}
// what the player bumps into, or can hop up on: desk, keyboard leaf, monitor, tower
export const computerBoxes = [[-.86, .86, 0, .459, -.4, .4], [-.46, .22, .39, .459, .38, .62], [-.51, .31, .459, 1.21, -.36, .19], [.46, .7, .459, 1.08, -.31, .2]].map(([x0, x1, y0, y1, z0, z1]) => ({ x0: SPOT.x - x1, x1: SPOT.x - x0, y0, y1, z0: SPOT.z - z1, z1: SPOT.z - z0, pc: true })); // the desk faces the other way
