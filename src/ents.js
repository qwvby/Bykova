import * as THREE from 'three';
import { B, ATLAS, cubeGeo, boxGeo } from './world.js';
import { sfx } from './audio.js';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const mats = new Map();
export function M(c, o = {}) { const k = c + JSON.stringify(o); if (!mats.has(k)) { const { glow, ...r } = o; mats.set(k, G.high ? new THREE.MeshStandardMaterial({ color: c, roughness: .7, ...(glow ? { emissive: c, emissiveIntensity: glow } : {}), ...r }) : new THREE.MeshLambertMaterial({ color: c, ...(glow ? { emissive: c, emissiveIntensity: glow } : {}), ...Object.fromEntries(Object.entries(r).filter(([k]) => !/rough|metal/.test(k))) })); } return mats.get(k); }
export let G = null; export const bind = g => { G = g; };
export function box(w, h, d, m, x = 0, y = 0, z = 0) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; return b; }
export function blockMesh(b, w = 1, h = 1, d = 1) { const m = new THREE.Mesh(boxGeo(b, w, h, d), ATLAS.mat); m.castShadow = m.receiveShadow = true; return m; }
export function label(text, w = 6, h = 3, o = {}) { // табличка з текстом
  const c = document.createElement('canvas'), k = 128; c.width = w * k; c.height = h * k; const g = c.getContext('2d');
  g.fillStyle = o.bg || '#2b1c12'; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = o.border || '#d9a441'; g.lineWidth = 12; g.strokeRect(10, 10, c.width - 20, c.height - 20);
  g.fillStyle = o.color || '#ffeccb'; g.textAlign = 'center'; g.textBaseline = 'middle'; const L = text.split('\n'); let s = Math.min(c.height / (L.length * 1.35 + .6), 90); g.font = `700 ${s}px system-ui,sans-serif`; const mw = Math.max(...L.map(l => g.measureText(l).width)); if (mw > c.width - 70) { s *= (c.width - 70) / mw; g.font = `700 ${s}px system-ui,sans-serif`; }
  L.forEach((l, i) => g.fillText(l, c.width / 2, c.height / 2 + (i - (L.length - 1) / 2) * s * 1.35));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, color: 0xdddddd })); return m;
}
export function sign(text, x, y, z, ry, w = 6, h = 3, o) { const m = label(text, w, h, o); m.position.set(x, y, z); m.rotation.y = ry; return G.add({ mesh: m }); }

// Кожна сутність: {mesh, update(dt), solid:{hx,hy,hz}, pos, use, prompt, touch}
export function solidEnt(mesh, x, y, z, w, h, d, o = {}) { mesh.position.set(x, y, z); return G.add({ mesh, pos: mesh.position, half: V(w / 2, h / 2, d / 2), solid: true, ...o }); }
export function platform(b, x, y, z, w, d, path) { const m = blockMesh(b, w, .5, d), o = V(x, y, z); return solidEnt(m, x, y, z, w, .5, d, { update() { const p = path(G.time); this.pos.set(o.x + (p.x || 0), o.y + (p.y || 0), o.z + (p.z || 0)); } }); }
export function door(b, x0, y0, z0, x1, y1, z1) { const w = x1 - x0 + 1, h = y1 - y0 + 1, d = z1 - z0 + 1, y = y0 + h / 2; return solidEnt(blockMesh(b, w, h, d), x0 + w / 2, y, z0 + d / 2, w, h, d, { k: 0, open: false, setOpen(q) { if (!this.open) { this.open = true; if (!q) sfx('door'); else this.k = 1; } }, update(dt) { if (this.open && this.k < 1) { this.k = Math.min(1, this.k + dt / 1.1); if (this.k < 1) G.shake = Math.max(G.shake, .06); } this.pos.y = y - (h + .02) * this.k; if (this.k >= 1) this.solid = false; } }); }
export function starMesh(s = .7, col = 0xffd24a) { const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? s * .45 : s; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const g = new THREE.ExtrudeGeometry(sh, { depth: s * .25, bevelEnabled: true, bevelSize: s * .08, bevelThickness: s * .08, bevelSegments: 2 }); g.translate(0, 0, -s * .12); const m = new THREE.Mesh(g, M(col, { glow: .9, roughness: .25, metalness: .4 })); m.castShadow = true; const gr = new THREE.Group(); gr.add(m, glow(col, s * 4.5, .55)); return gr; }
let gtex; export function glow(c, s = 3, o = .6) { if (!gtex) { const k = document.createElement('canvas'); k.width = k.height = 64; const g = k.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); gtex = new THREE.CanvasTexture(k); } const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: gtex, color: c, opacity: o, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.scale.setScalar(s); return m; }
export function star(x, y, z, cb) { const m = starMesh(); m.position.set(x, y, z); const l = new THREE.PointLight(0xffcc55, 14, 12); m.add(l); return G.add({ mesh: m, pos: m.position, isStar: true, update(dt) { m.rotation.y += dt * 1.6; m.position.y = y + Math.sin(G.time * 2) * .18; if (!this.got && this.pos.distanceTo(G.p.mid()) < 1.6) { this.got = true; sfx('star'); G.burst(this.pos, 0xffd24a, 60, 7); G.remove(this); cb(); } } }); }
export function checkpoint(x, y, z, idx, yaw) { // x,z центр, y підлога
  const g = new THREE.Group(), pole = box(.16, 2.6, .16, M(0x8a93a8, { metalness: .6, roughness: .4 }), 0, 1.3, 0), fl = box(1, .6, .08, M(0x55657d), .55, 2.2, 0), base = box(.7, .2, .7, M(0x39455c), 0, .1, 0); g.add(pole, fl, base); g.position.set(x, y, z);
  return G.add({ mesh: g, pos: g.position, idx, update() { fl.rotation.y = Math.sin(G.time * 3 + x) * .18; if (!this.on && Math.hypot(G.p.pos.x - x, G.p.pos.z - z) < 3.2 && Math.abs(G.p.pos.y - y) < 2.5 && G.p.ground) { this.on = true; fl.material = M(0x39d98a, { glow: .7 }); if ((G.cp?.idx ?? -1) < idx) { G.setCheckpoint(idx, V(x, y + .05, z), yaw ?? G.cam.yaw); if (idx) { sfx('check'); G.toast('Чекпойнт збережено'); G.burst(V(x, y + 2, z), 0x39d98a, 24, 4); } } } } });
}
export function usable(mesh, x, y, z, prompt, use, o = {}) { mesh.position.set(x, y, z); return G.add({ mesh, pos: mesh.position, prompt, use, ...o }); }
export function lever(x, y, z, prompt, use) { const g = new THREE.Group(), s = box(.14, .8, .14, M(0xc9ced9, { metalness: .7, roughness: .3 }), 0, .5, 0); s.add(box(.26, .26, .26, M(0xe5484d, { glow: .4 }), 0, .45, 0)); g.add(box(.7, .3, .7, M(0x475066), 0, .15, 0), s); s.rotation.z = .5; return usable(g, x, y, z, prompt, function () { s.rotation.z *= -1; sfx('lever'); use.call(this); }); }
export function pickup(kind, x, y, z) { }

// ---------- блоковий чоловічок ----------
export function human(o = {}) {
  const g = new THREE.Group(), skin = M(o.skin || 0xf0c19a, { roughness: .8 }), top = M(o.top || 0x2f6fed, { roughness: .9 }), pants = M(o.pants || 0x27304a, { roughness: .95 }), shoe = M(o.shoe || 0xf2f2f2), hair = M(o.hair || 0x4a2f1d, { roughness: 1 });
  const limb = (w, h, d, m, x, y, foot) => { const p = new THREE.Group(); p.position.set(x, y, 0); p.add(box(w, h, d, m, 0, -h / 2, 0)); if (foot) p.add(foot); g.add(p); return p; };
  const body = new THREE.Group(); body.position.y = 1; g.add(body); body.add(box(.56, .62, .32, top, 0, 0, 0));
  const head = new THREE.Group(); head.position.y = 1.32; g.add(head);
  const fc = document.createElement('canvas'); fc.width = fc.height = 64; const c = fc.getContext('2d'); c.fillStyle = '#' + new THREE.Color(o.skin || 0xf0c19a).getHexString(); c.fillRect(0, 0, 64, 64);
  c.fillStyle = '#fff'; c.fillRect(12, 28, 13, 12); c.fillRect(39, 28, 13, 12); c.fillStyle = o.eyes || '#2a5fa8'; c.fillRect(17, 29, 8, 11); c.fillRect(39, 29, 8, 11); c.fillStyle = '#111'; c.fillRect(20, 32, 4, 6); c.fillRect(40, 32, 4, 6);
  c.fillStyle = '#' + new THREE.Color(o.hair || 0x4a2f1d).getHexString(); c.fillRect(11, 22, 14, 4); c.fillRect(39, 22, 14, 4); if (!o.beard) { c.fillStyle = '#8f4a3a'; c.fillRect(24, 49, 16, 3); c.fillRect(22, 47, 3, 3); c.fillRect(39, 47, 3, 3); }
  const ft = new THREE.CanvasTexture(fc); ft.colorSpace = THREE.SRGBColorSpace; ft.magFilter = THREE.NearestFilter; const face = G.high ? new THREE.MeshStandardMaterial({ map: ft, roughness: .8 }) : new THREE.MeshLambertMaterial({ map: ft });
  const hd = new THREE.Mesh(new THREE.BoxGeometry(.5, .5, .5), [skin, skin, hair, skin, face, skin]); hd.position.y = .25; hd.castShadow = true; head.add(hd);
  if (o.beard) { head.add(box(.54, .3, .2, M(0xffffff, { roughness: 1 }), 0, .06, .22), box(.4, .2, .16, M(0xffffff, { roughness: 1 }), 0, -.12, .2), box(.3, .07, .08, M(0xffffff), 0, .2, .3)); }
  if (o.hat) { head.add(box(.58, .14, .58, M(0xffffff, { roughness: 1 }), 0, .5, 0), box(.46, .22, .46, M(o.hat, { roughness: 1 }), 0, .66, 0), box(.28, .2, .28, M(o.hat, { roughness: 1 }), .06, .84, -.02), box(.16, .16, .16, M(0xffffff, { roughness: 1 }), .2, .92, -.04)); }
  else { head.add(box(.54, .16, .54, hair, 0, .48, -.01), box(.54, .3, .14, hair, 0, .3, -.21), box(.2, .08, .1, hair, -.12, .42, .26), box(.16, .06, .1, hair, .12, .43, .26)); }
  if (o.ears) head.add(box(.16, .1, .06, skin, .32, .28, 0), box(.16, .1, .06, skin, -.32, .28, 0));
  if (o.phones) { const pm = M(0x16181f, { roughness: .3, metalness: .4 }), pl = M(0x35e0ff, { glow: 1.2 }); head.add(box(.64, .08, .12, pm, 0, .6, 0), box(.07, .34, .1, pm, .31, .44, 0), box(.07, .34, .1, pm, -.31, .44, 0), box(.12, .26, .26, pm, .31, .24, 0), box(.12, .26, .26, pm, -.31, .24, 0), box(.02, .12, .12, pl, .375, .24, 0), box(.02, .12, .12, pl, -.375, .24, 0)); }
  if (o.scarf) body.add(box(.6, .14, .38, M(o.scarf, { roughness: 1 }), 0, .3, 0), box(.14, .34, .06, M(o.scarf, { roughness: 1 }), .15, .1, .19));
  if (o.stripe) body.add(box(.57, .1, .33, M(o.stripe, { roughness: .9 }), 0, -.05, 0));
  if (o.belt) body.add(box(.6, .1, .36, M(0x17181d), 0, -.2, 0), box(.14, .12, .05, M(0xffc83d, { metalness: .7, roughness: .3 }), 0, -.2, .18));
  const aL = limb(.2, .6, .24, top, .39, 1.29, box(.19, .16, .22, o.glove ? M(o.glove) : skin, 0, -.62, 0)), aR = limb(.2, .6, .24, top, -.39, 1.29, box(.19, .16, .22, o.glove ? M(o.glove) : skin, 0, -.62, 0));
  const lL = limb(.25, .56, .28, pants, .14, .7, box(.26, .16, .36, shoe, 0, -.62, .04)), lR = limb(.25, .56, .28, pants, -.14, .7, box(.26, .16, .36, shoe, 0, -.62, .04));
  const hand = new THREE.Group(); hand.position.set(0, -.66, .08); aR.add(hand);
  return { g, head, body, aL, aR, lL, lR, hand, walk(ph, amt) { const s = Math.sin(ph) * amt; aL.rotation.x = s; aR.rotation.x = -s; lL.rotation.x = -s; lR.rotation.x = s; aL.rotation.z = .06; aR.rotation.z = -.06; } };
}
export function tool(kind, tier) { const g = new THREE.Group(), c = [0xa87542, 0xa87542, 0x8d93a1, 0xdfe6f2, 0xffc93c][tier] || 0xa87542, h = M(0x6d4726), m = M(c, { roughness: .35, metalness: tier > 1 ? .6 : 0 }); if (kind === 'sword') { g.add(box(.07, .3, .07, h, 0, 0, 0), box(.3, .07, .1, m, 0, .17, 0), box(.1, .8, .04, m, 0, .6, 0)); } else { g.add(box(.07, .85, .07, h, 0, .2, 0), box(.62, .12, .1, m, 0, .6, 0), box(.1, .14, .1, m, .3, .52, 0), box(.1, .14, .1, m, -.3, .52, 0)); } g.rotation.x = Math.PI / 2 - .35; if (kind !== 'sword') g.rotation.order = 'YXZ', g.rotation.y = Math.PI / 2; return g; }

// ---------- вороги ----------
export function slime(x, y, z, o = {}) {
  const s = o.size || .9, g = new THREE.Group(), col = o.color || 0x6fd6ff, bm = new THREE.Mesh(new THREE.BoxGeometry(s, s * .8, s), M(col, { transparent: true, opacity: .8, roughness: .1, glow: .15 })); bm.position.y = s * .4; bm.castShadow = true; g.add(bm, box(s * .45, s * .4, s * .45, M(0x1d5f9e, { glow: .4 }), 0, s * .4, 0), box(s * .14, s * .18, .04, M(0x0b1020), s * .2, s * .5, s * .5), box(s * .14, s * .18, .04, M(0x0b1020), -s * .2, s * .5, s * .5)); g.position.set(x, y, z);
  const e = G.add({ mesh: g, pos: g.position, enemy: true, hp: o.hp || 3, maxHp: o.hp || 3, r: s * .6, v: V(), cd: Math.random(), home: V(x, y, z), hurt: 0, h: s * .8, boss: o.boss,
    update(dt) {
      const p = G.p, d = V().subVectors(p.pos, this.pos), dist = d.length(), see = dist < (o.sight || 13); this.v.y -= 22 * dt; this.hurt = Math.max(0, this.hurt - dt);
      const ground = G.moveBox(this.pos, this.v, s * .42, s * .8, dt); if (ground) { this.v.x *= .8; this.v.z *= .8; this.cd -= dt; if (this.cd <= 0) { const a = see ? Math.atan2(d.x, d.z) : Math.random() * 6.28, k = see ? (o.speed || 4.2) : 1.5; this.v.set(Math.sin(a) * k, see ? 7 + Math.random() * 2 : 4, Math.cos(a) * k); this.cd = (see ? .55 : 1.6) + Math.random() * .7; if (see && dist < 12) sfx('step'); g.rotation.y = a; } }
      const q = ground ? 1 - Math.max(0, .15 - this.cd) * 2 : 1 + Math.min(.25, Math.abs(this.v.y) * .02); bm.scale.y = q; if (this.pos.y < -5) G.remove(this);
      const b = G.world.get(Math.floor(this.pos.x), Math.floor(this.pos.y + .2), Math.floor(this.pos.z)); if (b === B.LAVA) { this.v.y = 9; }
      if (dist < s * .5 + .55 && Math.abs(d.y) < 1.6 && this.hurt <= 0) p.damage(o.dmg || 1, this.pos);
    },
    hit(n, from) { this.hp -= n; this.hurt = .3; sfx('hit'); const k = V().subVectors(this.pos, from).setY(0).normalize(); this.v.set(k.x * 6 / s, 5, k.z * 6 / s); G.burst(V().copy(this.pos).setY(this.pos.y + .5), col, 10, 4); if (this.hp <= 0) { G.burst(V().copy(this.pos).setY(this.pos.y + .5), col, 34, 6); sfx('brk'); G.remove(this); o.onDie?.(); } } });
  return e;
}
export { cubeGeo };
