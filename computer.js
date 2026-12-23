// The computer in the clearing: a 90s beige desktop on a jungle-made desk. The screen shows the MonkeyOS canvas.
import * as T from 'three';

export const SPOT = { x: -1.5, z: -1.3, ry: .43 };
export const SCREEN = { w: .64, h: .48, y: .87, z: .17 };
export function buildComputer(scene, canvas) {
  const root = new T.Group(); root.position.set(SPOT.x, 0, SPOT.z); root.rotation.y = SPOT.ry; scene.add(root);
  const mat = (c, r = .6, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: r, ...o }), beige = mat(0xcfc5a8, .55), dark = mat(0xaaa083, .65), black = mat(0x15171a, .4), wood = mat(0x9a6234, .85), wood2 = mat(0x7d4c26, .9), bark = mat(0x4a3018, 1), green = mat(0x2f8f28, .7, { side: T.DoubleSide });
  const add = (g, m, x = 0, y = 0, z = 0, p = root) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const slab = (w, h, d, r = .015) => { const s = new T.Shape(), a = w / 2 - r, b = h / 2 - r; s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b); s.lineTo(-a, b); s.closePath(); return new T.ExtrudeGeometry(s, { depth: d - 2 * r, bevelThickness: r, bevelSize: r, bevelSegments: 3, curveSegments: 1 }).translate(0, 0, -d / 2 + r); };
  // desk: four planks lashed onto two sawn logs
  for (let i = 0; i < 4; i++) add(slab(1.62 + (i % 2) * .06, .05, .182, .012), i % 2 ? wood : wood2, (i - 1.5) * .012, .435, -.285 + i * .19);
  for (const x of [-.6, .6]) { add(new T.CylinderGeometry(.17, .2, .42, 18), bark, x, .2, -.16); add(new T.CylinderGeometry(.13, .16, .42, 18), bark, x, .2, .18); }
  for (const x of [-.72, .72]) for (const z of [-.19, 0, .19]) add(new T.CylinderGeometry(.012, .014, .012, 8), black, x, .463, z);
  // monitor
  const mon = new T.Group(); mon.position.set(-.1, SCREEN.y, 0); root.add(mon);
  const fr = new T.Shape(); { const a = .405, b = .33, r = .035; fr.moveTo(-a + r, -b); fr.lineTo(a - r, -b); fr.quadraticCurveTo(a, -b, a, -b + r); fr.lineTo(a, b - r); fr.quadraticCurveTo(a, b, a - r, b); fr.lineTo(-a + r, b); fr.quadraticCurveTo(-a, b, -a, b - r); fr.lineTo(-a, -b + r); fr.quadraticCurveTo(-a, -b, -a + r, -b); }
  const hole = new T.Path(); { const a = SCREEN.w / 2 + .004, b = SCREEN.h / 2 + .004, y = .03; hole.moveTo(-a, y - b); hole.lineTo(-a, y + b); hole.lineTo(a, y + b); hole.lineTo(a, y - b); hole.closePath(); } fr.holes.push(hole);
  add(new T.ExtrudeGeometry(fr, { depth: .1, bevelThickness: .012, bevelSize: .01, bevelSegments: 3 }), beige, 0, 0, .075, mon);
  const back = new T.BoxGeometry(.76, .62, .44, 1, 1, 6), bp = back.attributes.position; for (let i = 0; i < bp.count; i++) { const k = (bp.getZ(i) + .22) / .44, s = .62 + .38 * Math.min(1, k * 1.5); bp.setX(i, bp.getX(i) * s); bp.setY(i, bp.getY(i) * s - (1 - s) * .1); } back.computeVertexNormals(); add(back, beige, 0, 0, -.14, mon);
  for (let i = 0; i < 9; i++) add(new T.BoxGeometry(.3, .006, .012), black, 0, .318, .03 - i * .024, mon);
  add(new T.CylinderGeometry(.12, .17, .05, 28), dark, 0, -.355, -.04, mon); add(new T.CylinderGeometry(.2, .22, .024, 32), beige, 0, -.39, -.03, mon);
  const label = document.createElement('canvas'); label.width = 512; label.height = 64; { const q = label.getContext('2d'); q.fillStyle = '#cfc5a8'; q.fillRect(0, 0, 512, 64); q.font = 'bold 40px Tahoma, Verdana, Arial, sans-serif'; q.textBaseline = 'middle'; q.fillStyle = '#3a3830'; q.fillText('Monkey', 20, 34); const w = q.measureText('Monkey').width; ['#d92b2b', '#2f8f28'].forEach((c, i) => { q.fillStyle = c; q.fillText('64'[i], 34 + w + i * 27, 34); }); }
  const lt = new T.CanvasTexture(label); lt.colorSpace = T.SRGBColorSpace; add(new T.PlaneGeometry(.26, .0325), mat(0xffffff, .6, { map: lt }), -.2, -.272, .1885, mon).castShadow = false;
  for (let i = 0; i < 3; i++) add(new T.CylinderGeometry(.011, .011, .014, 14).rotateX(Math.PI / 2), dark, .12 + i * .04, -.272, .19, mon);
  add(slab(.05, .03, .016, .005), dark, .29, -.272, .192, mon); const led = add(new T.SphereGeometry(.006, 10, 8), new T.MeshBasicMaterial({ color: 0xffa31f }), .34, -.272, .19, mon);
  // glass, bulging a little like a real tube
  const sg = new T.PlaneGeometry(SCREEN.w, SCREEN.h, 24, 18), sp = sg.attributes.position; for (let i = 0; i < sp.count; i++) sp.setZ(i, .016 * (1 - (sp.getX(i) / SCREEN.w * 2) ** 2) * (1 - (sp.getY(i) / SCREEN.h * 2) ** 2));
  const tex = new T.CanvasTexture(canvas); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8; tex.generateMipmaps = true; tex.minFilter = T.LinearMipmapLinearFilter;
  const screen = new T.Mesh(sg, new T.MeshBasicMaterial({ map: tex, toneMapped: false, fog: false })); screen.position.set(0, .03, .168); mon.add(screen); add(new T.BoxGeometry(SCREEN.w + .02, SCREEN.h + .02, .01), black, 0, .03, .135, mon);
  // tower
  const tw = new T.Group(); tw.position.set(.58, .775, -.06); root.add(tw); add(slab(.23, .62, .5), beige, 0, 0, 0, tw);
  add(slab(.19, .05, .012, .004), dark, 0, .24, .25, tw); add(new T.BoxGeometry(.17, .005, .004), black, 0, .24, .258, tw); add(slab(.19, .05, .012, .004), dark, 0, .175, .25, tw); add(new T.BoxGeometry(.12, .009, .004), black, -.01, .182, .258, tw); add(slab(.03, .014, .012, .003), beige, .065, .165, .256, tw);
  add(new T.CylinderGeometry(.022, .022, .016, 20).rotateX(Math.PI / 2), dark, .055, .08, .252, tw); add(new T.SphereGeometry(.006, 8, 8), new T.MeshBasicMaterial({ color: 0x3cff6a }), -.06, .09, .251, tw); add(new T.SphereGeometry(.006, 8, 8), new T.MeshBasicMaterial({ color: 0xff5a2a }), -.06, .07, .251, tw);
  for (let i = 0; i < 9; i++) add(new T.BoxGeometry(.16, .007, .006), black, 0, -.05 - i * .024, .25, tw);
  // mouse, cable, banana, leaves
  const ms = add(new T.SphereGeometry(.045, 20, 14).scale(.72, .5, 1.1), beige, .3, .47, .28); add(new T.BoxGeometry(.002, .006, .04), black, 0, .021, .026, ms).rotation.x = .3;
  const tube = (p, r, m) => add(new T.TubeGeometry(new T.CatmullRomCurve3(p.map(q => new T.Vector3(...q))), 30, r, 8), m); tube([[.3, .475, .23], [.33, .468, .12], [.4, .468, 0], [.44, .47, -.2]], .005, dark); tube([[-.12, .48, .27], [-.36, .47, .15], [-.55, .468, .02], [-.5, .468, -.3]], .006, dark);
  const ban = add(new T.TorusGeometry(.085, .021, 12, 24, 2.2), mat(0xf2c414, .5), -.62, .482, .2); ban.rotation.set(-Math.PI / 2, 0, .4); for (const a of [0, 2.2]) add(new T.SphereGeometry(.019, 10, 8).scale(1, 1.2, 1), mat(0x4a3518, .9), Math.cos(a) * .085, Math.sin(a) * .085, 0, ban);
  tube([[-.82, .47, -.3], [-.6, .62, -.34], [-.48, 1.12, -.16], [-.2, 1.235, -.08], [.14, 1.23, -.1], [.4, 1.12, -.22], [.52, 1.11, -.1], [.7, 1.1, .02], [.72, .8, .1]], .009, mat(0x3f6b22, .9));
  const lf = new T.Shape(); lf.moveTo(0, 0); lf.quadraticCurveTo(.045, .04, 0, .12); lf.quadraticCurveTo(-.045, .04, 0, 0); const lg = new T.ShapeGeometry(lf, 6);
  [[-.6, .62, -.32], [-.53, .85, -.25], [-.49, 1.08, -.16], [-.36, 1.2, -.1], [-.2, 1.24, -.07], [-.02, 1.24, -.07], [.13, 1.23, -.08], [.4, 1.12, -.2], [.6, 1.11, -.03], [.7, 1.08, .03], [.72, .92, .09], [.72, .8, .11]].forEach((p, i) => { for (let j = 0; j < 2; j++) add(lg, green, ...p).rotation.set(-.6 + Math.sin(i * 3 + j) * .7, i * 1.9 + j * 2.6, Math.sin(i * 5 + j * 2) * 1.2); });
  root.updateMatrixWorld(true);
  const centre = screen.getWorldPosition(new T.Vector3()), normal = new T.Vector3(0, 0, 1).applyQuaternion(root.quaternion);
  return { root, screen, tex, led, centre, normal, front: centre.clone().addScaledVector(normal, .95).setY(0) };
}
// round shapes the player bumps into, or can hop up on
export const computerColliders = [[-.62, 0, .3, .47], [-.1, -.03, .4, 1.23], [.58, -.06, .27, 1.1]].map(([x, z, r, top]) => ({ x: SPOT.x + x * Math.cos(SPOT.ry) + z * Math.sin(SPOT.ry), z: SPOT.z - x * Math.sin(SPOT.ry) + z * Math.cos(SPOT.ry), r, top, climbTo: 0, pc: true }));
