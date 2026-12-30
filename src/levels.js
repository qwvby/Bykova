import * as THREE from 'three';
import { B, noise, rng, ATLAS } from './world.js';
import { V, M, G, box, blockMesh, sign, label, platform, door, star, checkpoint, usable, lever, human, slime, solidEnt, glow, starMesh, boxGeo } from './ents.js';
import { sfx, note } from './audio.js';
import { ui } from './ui.js';
const P = () => G.p.pos, has = (k, n) => (G.p.items[k] || 0) >= n;
const hexc = c => new THREE.Color(c);
function elf(x, y, z, ry, prompt, use) { const h = human({ top: 0x2f9e5b, pants: 0x7a3b2a, hat: 0x2f9e5b, ears: true, scarf: 0xffd24a, skin: 0xf5d0b0, hair: 0xd98a3d, shoe: 0x7a2b2b }); h.g.scale.setScalar(.8); h.g.rotation.y = ry; const e = usable(h.g, x, y, z, prompt, use, { reach: 4.2, update() { const d = Math.atan2(P().x - x, P().z - z); h.g.rotation.y += Math.atan2(Math.sin(d - h.g.rotation.y), Math.cos(d - h.g.rotation.y)) * .08; h.aR.rotation.x = Math.sin(G.time * 2) * .15; h.body.position.y = 1 + Math.sin(G.time * 2.4) * .015; } }); e.aim = V(x, y + 1.2, z); return e; }
function finish(n) { G.onLevelDone(n); }

// ============ 1. ЛІС ============
const L1 = {
  name: 'Ліс, де зникло світло', sub: 'Рівень 1. Копай, майструй, будуй', size: [80, 42, 80], spawn: [16.5, 14, 10.5, Math.PI], canDig: true, mood: 'calm', killY: 0, torch: 5, items: {},
  sky: { top: '#050d2a', mid: '#23507e', bot: '#1a3556', dir: [-.5, .75, -.45], sun: '#cfe0ff', aurora: 1, stars: 1, hemi: '#9fc2f5', ground: '#4a5674', amb: 1.25, light: '#bcd2ff', pow: 1.7, fog: '#23466e', near: 28, far: 95, env: .45 },
  H(x, z) { if (z >= 38 && z <= 52) return 12; const n = this.n, e = Math.min(1, Math.max(0, Math.abs(z - 45) - 7) / 8); let h = 12 + (n(x / 14, 0, z / 14) * 7 - 3) * e; const r = Math.hypot(x - 58, z - 20); if (r < 15) h += (15 - r) * .85; if (x > 26 && x < 50 && z > 52 && z < 72) h = 12; if (Math.hypot(x - 16, z - 11) < 6) h = 12; return Math.round(h); },
  build(w) {
    this.n = noise(7); const R = rng(77);
    for (let x = 0; x < 80; x++) for (let z = 0; z < 80; z++) {
      const h = this.H(x, z), rock = Math.hypot(x - 58, z - 20) < 13 + this.n(x / 4, 3, z / 4) * 3;
      const rav = z >= 42 && z <= 47; if (rav) { w.fill(x, 0, z, x, 1, z, B.BEDROCK); w.fill(x, 2, z, x, 3, z, B.WATER); continue; }
      for (let y = 0; y <= h; y++) w.put(x, y, z, y === 0 ? B.BEDROCK : rock ? (this.n(x / 2.2, y / 2.2, z / 2.2) > .8 ? B.COAL : B.STONE) : y === h ? B.SNOW : y > h - 3 ? B.DIRT : B.STONE, y === 0 ? 1 : 0);
      if (rock && h > 20 && y1(h)) w.put(x, h, z, B.PACK);
    }
    function y1() { return R() > .3; }
    const tree = (x, z) => { const h = w.top(x, z); if (w.get(x, h, z) !== B.SNOW) return; const t = 5 + (R() * 3 | 0); for (let k = 0; k <= 3; k++) { const y = h + t - 2 + k, r = 2.6 - k * .75; for (let a = -3; a <= 3; a++) for (let c = -3; c <= 3; c++) if (Math.hypot(a, c) <= r && !w.get(x + a, y, z + c)) w.put(x + a, y, z + c, B.LEAF); } for (let y = 1; y <= t; y++) w.put(x, h + y, z, B.LOG); w.put(x, h + t + 2, z, B.LEAF); };
    const spots = []; for (let i = 0; i < 900 && spots.length < 62; i++) { const x = 4 + (R() * 72 | 0), z = 4 + (R() * 72 | 0); if (z > 37 && z < 53 || Math.hypot(x - 58, z - 20) < 17 || Math.hypot(x - 16, z - 9) < 10 || (x > 25 && x < 51 && z > 50 && z < 74) || spots.some(s => Math.hypot(s[0] - x, s[1] - z) < 5)) continue; spots.push([x, z]); tree(x, z); }
    // вежа
    const x0 = 32, x1 = 44, z0 = 57, z1 = 69; w.fill(x0, 12, z0, x1, 12, z1, B.TILE); for (let y = 13; y <= 24; y++) for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const e = x === x0 || x === x1 || z === z0 || z === z1, c = (x === x0 || x === x1) && (z === z0 || z === z1); if (e) w.put(x, y, z, c ? B.TILE : (y === 19 ? B.LAMP : B.BRICK), 1); else w.put(x, y, z, 0, 0); }
    w.fill(x0, 25, z0, x1, 25, z1, B.TILE); w.fill(34, 26, 59, 42, 26, 67, B.PACK); for (let x = x0; x <= x1; x += 2) for (const z of [z0, z1]) w.put(x, 26, z, B.TILE, 1); for (let z = z0; z <= z1; z += 2) for (const x of [x0, x1]) w.put(x, 26, z, B.TILE, 1);
    w.fill(37, 13, z0, 39, 16, z0, 0); w.fill(36, 17, z0, 40, 17, z0, B.TILE); for (const [x, z] of [[34, 59], [42, 59], [34, 67], [42, 67]]) { w.fill(x, 13, z, x, 15, z, B.TILE); w.put(x, 16, z, B.LAMP, 1); }
    w.fill(36, 12, 50, 40, 12, 56, B.BRICK); for (const x of [30, 46]) { w.fill(x, 13, 52, x, 14, 52, B.TILE); w.put(x, 15, 52, B.LAMP, 1); } w.fill(37, 13, 62, 39, 13, 64, B.GOLDB);
    for (const x of [12, 20]) { w.fill(x, 13, 13, x, 14, 13, B.TILE); w.put(x, 15, 13, B.LAMP, 1); }
  },
  start() {
    const L = this; L.talked = false; L.runes = [];
    elf(18.5, 13, 14.5, Math.PI, 'Поговорити з ельфом', () => ui.talk('Ельф Лумі', L.talked ? ['Кирка, камінь, міст через ущелину. Саме в такому порядку, інакше буде мокро й холодно.'] : [`О, ${G.voc || 'друже'}, нарешті! Я Лумі. Santa Claus сказав шукати людину, яка не панікує біля прірви.`, 'Крижаний Велетень розбив Зоряний Компас. П\'ять зірок розлетілися по п\'яти світах, і без них сани не знайдуть дороги.', 'Перша зірка у вежі за ущелиною. Мосту більше немає, тож доведеться збудувати свій.', 'Почни з дерева: наведи приціл на стовбур і тримай удар. Далі майструй. Щасти!'], () => { L.talked = true; }));
    L.door = door(B.GOLDB, 37, 13, 57, 39, 16, 57);
    const S = [['❄', 0x9fe0ff, 'Сніг'], ['🔥', 0xff7a3d, 'Вогонь'], ['⭐', 0xffd84a, 'Зоря'], ['🌲', 0x55d98a, 'Дерево']], sol = [3, 1, 0, 2]; L.seq = [];
    S.forEach(([ic, c, nm], i) => { const x = [33.5, 36, 41, 43.5][i], z = 54.5, g = new THREE.Group(), cr = box(.7, .7, .7, M(c, { glow: .15 }), 0, 1.55, 0), pl = label(ic, 1, 1, { bg: '#1a2036', border: '#8fa3d6' }); pl.position.set(0, .7, -.46); pl.rotation.y = Math.PI; g.add(blockMesh(B.TILE, .9, 1.2, .9).translateY(.6), cr, pl);
      const e = usable(g, x, 13, z, () => 'Запалити: ' + nm, () => { if (e.lit || L.door.open) return; e.lit = true; cr.material = M(c, { glow: 1.6 }); note(67 + i * 4); L.seq.push(i); if (L.seq.length === 4) { if (L.seq.every((v, k) => v === sol[k])) { L.door.setOpen(); L.solved = true; sfx('good'); } else { setTimeout(() => { sfx('bad'); ui.toast('Порядок неправильний, руни згасли'); L.runes.forEach(r => { r.lit = false; r.dim(); }); L.seq = []; }, 350); } } }, { aim: V(x, 14.4, z) }); e.dim = () => { cr.material = M(c, { glow: .15 }); }; L.runes.push(e); });
    sign('ЗАПАЛИ РУНИ ПО ЧЕРЗІ\nВогонь не перший і не останній.\nЗоря спалахує одразу після Снігу.\nДерево загоряється раніше за Вогонь.', 38.5, 20.9, 56.9, Math.PI, 9, 3.4);
    star(38.5, 15.2, 63.5, () => finish(1)); for (const [x, z] of [[50, 30], [62, 34], [44, 14]]) slime(x, G.world.top(x, z) + 1.2, z, { hp: 2 });
  },
  stages: [
    { text: 'Поговори з ельфом Лумі', done: () => L1.talked, mark: () => V(18.5, 13, 14.5), hint: 'Підійди до ельфа в зеленому ковпаку й натисни кнопку взаємодії.' },
    { text: 'Нарубай 5 колод', done: () => has('wood', 5) || G.p.tier >= 1, hint: 'Наведи приціл на стовбур дерева й тримай удар.' },
    { text: "Зроби дерев'яну кирку", done: () => G.p.tier >= 1, hint: 'Відкрий майстерню (клавіша C або кнопка з молотком) і вибери кирку. Не витрать усе дерево на дошки.' },
    { text: 'Видобудь 10 каменів на скелі', done: () => has('stone', 10) || G.p.tier >= 2, mark: () => V(52, L1.H(52, 20) + 1, 20), hint: 'Скеля позначена світлим стовпом. Наведи приціл на сірий камінь і тримай удар.' },
    { text: 'Збудуй міст через ущелину', done: () => P().z > 48.5, mark: () => V(38.5, 13, 45), hint: 'Стань на край, дивися вперед і тисни «будувати»: блоки лягають під ноги. Треба 6 блоків, підійдуть камінь, дошки або земля.' },
    { text: 'Відчини вежу: запали руни у правильному порядку', done: () => L1.solved, mark: () => V(38.5, 13, 55), hint: 'Вогонь другий або третій. Сніг і Зоря завжди йдуть парою, тож Вогонь не може стояти третім: для пари не лишиться місця.' },
    { text: 'Забери зірку', mark: () => V(38.5, 14, 63.5), hint: 'Вона всередині вежі.' }],
};

// ============ 2. ОСТРОВИ ============
const L2 = {
  name: 'Острови над безоднею', sub: 'Рівень 2. Паркур без права на паніку', size: [48, 64, 184], spawn: [24.5, 21.1, 5, Math.PI], cpYaw: Math.PI, resume: true, walls: false, mood: 'sky', killY: 6,
  sky: { top: '#2a4f9c', mid: '#f3a77c', bot: '#7d6aa8', dir: [.55, .42, .75], sun: '#ffd9a0', aurora: 0, stars: .25, hemi: '#cfd6ff', ground: '#a5748c', amb: 1.15, light: '#ffd2a1', pow: 2.7, fog: '#d99a8c', near: 45, far: 170, env: .6 },
  isle(w, x0, z0, x1, z1, y, top = B.SNOW) { w.fill(x0, y, z0, x1, y, z1, top); const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, R = Math.max(x1 - x0, z1 - z0) / 2 + 1, n = this.n; for (let k = 1; k < R * 1.5; k++) for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) if (Math.max(Math.abs(x - cx) / (x1 - x0 + 1), Math.abs(z - cz) / (z1 - z0 + 1)) * 2 + n(x / 3, k / 2, z / 3) * .5 < 1.25 - k / (R * 1.5)) w.put(x, y - k, z, k < 2 ? B.DIRT : B.STONE, 1); },
  build(w) {
    const n = this.n = noise(3), I = (...a) => this.isle(w, ...a);
    I(20, 2, 29, 8, 20); I(23, 11, 24, 12, 20); I(22, 16, 23, 17, 21); I(26, 21, 26, 21, 21, B.PACK); I(24, 25, 24, 25, 21, B.PACK); I(22, 28, 26, 31, 22); // CP1
    I(21, 53, 27, 57, 28); // CP2
    I(21, 82, 27, 86, 30); // CP3
    for (const z of [89, 98]) { w.fill(21, 30, z, 27, 30, z + 6, B.TILE); w.fill(22, 28, z + 1, 26, 29, z + 5, B.STONE); w.fill(23, 26, z + 2, 25, 27, z + 4, B.STONE); w.put(24, 25, z + 3, B.CRYSTAL, 1); } I(23, 107, 25, 109, 30);
    I(21, 113, 27, 117, 30); // CP4
    I(21, 146, 27, 151, 31); // CP5
    I(22, 154, 26, 157, 36); // після батута 1
    for (let z = 160; z <= 171; z++) { const x = 24 + Math.round(Math.sin((z - 160) / 2.1) * 2.2); w.fill(Math.min(x, 24 + Math.round(Math.sin((z - 161) / 2.1) * 2.2)), 36, z, x, 36, z, B.ICE); w.fill(x, 36, z, Math.max(x, 24 + Math.round(Math.sin((z - 161) / 2.1) * 2.2)), 36, z, B.ICE); }
    I(19, 173, 29, 181, 36); w.fill(23, 37, 178, 25, 37, 180, B.GOLDB); for (const x of [20, 28]) { w.fill(x, 37, 180, x, 39, 180, B.CANDY); w.put(x, 40, 180, B.LAMP, 1); }
    for (const [x, z, y] of [[21, 3, 21], [28, 3, 21], [21, 57, 29], [27, 57, 29], [21, 82, 31], [27, 82, 31], [21, 146, 32], [27, 146, 32]]) { w.fill(x, y, z, x, y + 1, z, B.LOG); w.put(x, y + 2, z, B.LAMP, 1); }
    const R = rng(5); for (let i = 0; i < 26; i++) { const x = R() < .5 ? (R() * 9 | 0) : 37 + (R() * 7 | 0), z = R() * 175 | 0, s = 2 + (R() * 4 | 0); I(x, z, Math.min(47, x + s), Math.min(183, z + s), 14 + (R() * 28 | 0)); }
  },
  start() {
    const L = this, C = [[24.5, 21, 5], [24.5, 23, 30], [24.5, 29, 55], [24.5, 31, 84], [24.5, 31, 115], [24.5, 32, 148]]; C.forEach((c, i) => i && checkpoint(c[0] + 1.6, c[1], c[2], i, Math.PI));
    platform(B.PLANK, 24.5, 22.75, 35, 2.6, 2.6, t => ({ x: Math.sin(t * 1.1) * 3.2 })); platform(B.PLANK, 24.5, 22.75, 41.2, 2.6, 2.6, t => ({ z: Math.sin(t * .95) * 2.2 })); platform(B.PLANK, 24.5, 25.4, 48.4, 3, 3, t => ({ y: -Math.cos(t * .8) * 2.9 }));
    // зникомі плити
    [[24.5, 60], [26.5, 63], [24, 66], [21.5, 68.6], [23.5, 71.8], [26.5, 74], [25, 77], [23, 79.8]].forEach(([x, z], i) => { const m = blockMesh(B.ICE, 1.8, .4, 1.8), y = 28.8 + i * .22; const e = solidEnt(m, x, y, z, 1.8, .4, 1.8, { t: 0, onStep() { if (!this.t) { this.t = .001; sfx('ice'); } }, update(dt) { if (this.t) { this.t += dt; const k = this.t; if (k < .65) m.position.x = x + Math.sin(k * 70) * .04; else { this.solid = false; m.position.y -= dt * 9; m.visible = k < 1.4; if (k > 2.6) { this.t = 0; this.solid = true; m.visible = true; m.position.set(x, y, z); } } } } }); });
    // обертові балки
    [92.5, 101.5].forEach((z, i) => { const g = new THREE.Group(), arm = blockMesh(B.CANDY, 6.4, .4, .4); g.add(arm, box(.5, 1, .5, M(0x39455c, { metalness: .6 }), 0, -.1, 0)); g.position.set(24.5, 31.45, z); const s = [1.6, -2.1][i]; G.add({ mesh: g, pos: g.position, update(dt) { g.rotation.y += s * dt; const p = P(), dx = p.x - 24.5, dz = p.z - z, r = Math.hypot(dx, dz), a = g.rotation.y, along = dx * Math.cos(a) - dz * Math.sin(a), off = dx * Math.sin(a) + dz * Math.cos(a); if (Math.abs(along) < 3.25 && Math.abs(off) < .32 && p.y < 31.45 && p.y > 29.6 && !G.p.dead && !(G.p.kb > 0)) { const q = Math.sign(s) * Math.sign(along || 1); const vx = -Math.sin(a) * q, vz = -Math.cos(a) * q; G.p.v.set(vx * 9, 6, vz * 9); G.p.kb = .35; sfx('hit'); G.shake = .25; } } }); });
    // ритм-блоки
    L.beat = 0; const cols = [0xff9d2e, 0x35c97a]; [[24.5, 120.6], [22, 124], [24.5, 127.4], [27, 130.8], [24.5, 134.2], [22.5, 137.6], [24.5, 141.4]].forEach(([x, z], i) => { const c = i % 2, on = M(cols[c], { glow: .55, roughness: .3 }), off = new THREE.MeshBasicMaterial({ color: cols[c], transparent: true, opacity: .16, depthWrite: false }), m = box(2.3, .5, 2.3, on); solidEnt(m, x, 30.75 + (i > 4 ? .5 : 0), z, 2.3, .5, 2.3, { update() { const T = 1.55, k = Math.floor(G.time / T) % 2, f = G.time % T; const a = k === c; this.solid = a || f < .22; m.material = a ? (f > T - .45 && Math.floor(f * 12) % 2 ? off : on) : off; m.castShadow = a; } }); });
    // батути
    const pad = (x, y, z, v) => { const m = box(2, .25, 2, M(0x35e08a, { glow: .8 })); m.position.set(x, y + .12, z); G.add({ mesh: m, pos: m.position, update() { const p = P(); if (Math.abs(p.x - x) < 1.1 && Math.abs(p.z - z) < 1.1 && p.y - y < .35 && p.y > y - .3 && G.p.v.y <= 0) { G.p.v.y = v; p.y += .3; G.p.ground = false; sfx('pad'); } } }); };
    pad(24.5, 32, 150.5, 17.6); sign('БАТУТ', 24.5, 34, 151.9, Math.PI, 2, .8);
    star(24.5, 39.3, 179.5, () => finish(2));
    sign('Далі самі прірви.\nПрапорці зберігають прогрес.', 24.5, 23.2, 8.9, Math.PI, 4.4, 1.5); sign('Лід тріскається.\nНе стій на місці!', 21.6, 31, 57.9, Math.PI, 3, 1.2); sign('Помаранчеві та\nзелені блоки чергуються', 21.6, 33, 117.9, Math.PI, 3, 1.2);
  },
  stages: [{ text: 'Дістанься зірки на останньому острові', mark: () => V(24.5, 38, 179.5), hint: 'Стрибай з самого краю. На рухомих платформах спершу зрівняйся з ними, потім стрибай. Ритм-блоки блимають перед тим, як зникнути. На льоду відпускай керування раніше.' }],
};

// ============ 3. ХРАМ ============
const SOKO = ['#########', '#   @$.##', '# #. $  #', '#.    ###', '#    $# #', '#      ##', '# #     #', '#########'];
const tomb = (w, b) => { w.fill(0, 0, 0, w.X - 1, w.Y - 1, w.Z - 1, b); return (x0, z0, x1, z1, h, y = 5) => w.fill(x0, y, z0, x1, y + h - 1, z1, 0); };
const L3 = {
  name: 'Храм світла', sub: 'Рівень 3. Тут б\'ються головою, а не мечем', size: [48, 20, 104], spawn: [24.5, 5.1, 7.5, Math.PI], cpYaw: Math.PI, resume: true, dark: true, torch: 9, mood: 'cave',
  sky: { top: '#05060f', mid: '#0a1026', dir: [.3, 1, .2], sun: '#000000', amb: 1.5, hemi: '#a9b8ff', ground: '#8a7fb0', pow: 0, fog: '#0a0f22', near: 20, far: 70, snow: false, env: .25 },
  build(w) {
    const c = tomb(w, B.TILE), lamp = (x, y, z, b = B.LAMP) => w.put(x, y, z, b, 1); c(19, 3, 29, 9, 7); c(23, 10, 25, 12, 4); c(12, 13, 36, 34, 9); c(23, 35, 25, 38, 4); c(23, 55, 25, 59, 4); c(15, 60, 33, 76, 9); c(23, 77, 25, 80, 4); c(17, 81, 31, 95, 10);
    c(15, 39, 32, 54, 9); SOKO.forEach((r, j) => [...r].forEach((q, i) => { if (q === '#') w.fill(15 + i * 2, 5, 39 + j * 2, 16 + i * 2, 6 + (j === 0 || j === 7 || i === 0 || i === 8 ? 6 : 0), 40 + j * 2, B.BRICK); if (q === '.' || q === '*') w.fill(15 + i * 2, 4, 39 + j * 2, 16 + i * 2, 4, 40 + j * 2, B.GOLDB); }));
    c(23, 39, 24, 40, 4); c(23, 53, 24, 54, 4); // вхід і вихід
    for (const [x, z] of [[20, 4], [28, 4], [20, 8], [28, 8]]) { w.fill(x, 5, z, x, 10, z, B.BRICK); lamp(x, 8, z); } for (const x of [12, 36]) for (const z of [13, 20, 27, 34]) { w.fill(x, 5, z, x, 13, z, B.BRICK); lamp(x, 8, z); } for (const x of [18, 24, 30]) for (const z of [18, 24, 30]) lamp(x, 14, z);
    for (const x of [18, 24, 29]) for (const z of [42, 47, 51]) lamp(x, 14, z); for (const x of [15, 33]) for (const z of [60, 68, 76]) { w.fill(x, 5, z, x, 13, z, B.BRICK); lamp(x, 8, z, B.CRYSTAL); } for (const x of [20, 28]) for (const z of [64, 72]) lamp(x, 14, z);
    for (const x of [17, 31]) for (const z of [81, 88, 95]) { w.fill(x, 5, z, x, 14, z, B.BRICK); lamp(x, 9, z, B.CRYSTAL); } w.fill(22, 5, 88, 26, 5, 92, B.BRICK); w.fill(23, 6, 89, 25, 6, 91, B.GOLDB); lamp(24, 4, 57); lamp(24, 4, 37); w.fill(20, 4, 63, 28, 4, 73, B.CARPET);
  },
  start() {
    const L = this; L.d1 = door(B.GOLDB, 23, 5, 35, 25, 8, 35); L.d2 = door(B.GOLDB, 23, 5, 55, 25, 8, 55); L.d3 = door(B.GOLDB, 23, 5, 77, 25, 8, 77); L.ok = [0, 0, 0];
    checkpoint(26.2, 5, 11, 1, Math.PI); checkpoint(25.6, 5, 37, 2, Math.PI); checkpoint(25.6, 5, 58, 3, Math.PI);
    // --- промінь і дзеркала ---
    const W = 11, H = 9, cells = [87, 98, 81, 4, 73, 68, 51, 90, 8], base = [1, 1, 0, 1, 1, 1, 1, 0, 1], grp = [0, 1, 2, 3, 4, 5, 0, 1, 2], goals = [72, 7], col = [0xff5c7a, 0xffb02e, 0x3ddc84, 0x4da3ff, 0xb57bff, 0xf2f2f2], st = L.mir = [0, 0, 0, 0, 0, 0], cx = c => 14 + (c % W) * 2, cz = c => 16 + Math.floor(c / W) * 2, Y = 6.4;
    const mirrors = cells.map((c, k) => { const g = new THREE.Group(), t = new THREE.Group(); t.position.y = 1.4; t.add(box(1.5, 1, .1, M(0xe8f4ff, { metalness: 1, roughness: .05, glow: .12 })), box(1.6, .14, .2, M(col[grp[k]], { glow: .7 }), 0, .55, 0), box(1.6, .14, .2, M(col[grp[k]], { glow: .7 }), 0, -.55, 0)); g.add(box(.7, .8, .7, M(0x39455c)), t); g.children[0].position.y = .4; const e = usable(g, cx(c), 5, cz(c), 'Повернути дзеркало', () => { if (L.ok[0]) return; st[grp[k]] ^= 1; sfx('lever'); trace(); }, { aim: V(cx(c), 6.4, cz(c)), solid: true, half: V(.35, .4, .35), noCam: true, reach: 3 }); e.pos = V(cx(c), 5.4, cz(c)); const want = () => (base[k] ^ st[grp[k]]) ? -Math.PI / 4 : Math.PI / 4; t.rotation.y = want(); e.update = dt => { t.rotation.y += (want() - t.rotation.y) * Math.min(1, dt * 12); }; return e; });
    const cr = goals.map(c => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(.42), M(0x46506e, { roughness: .2 })); m.position.set(cx(c), Y, cz(c)); G.add({ mesh: m, update(dt) { m.rotation.y += dt; } }); const ped = box(.5, .7, .5, M(0x39455c)); ped.position.set(cx(c), 5.35, cz(c)); G.add({ mesh: ped }); return m; });
    const bg = new THREE.Group(); G.add({ mesh: bg }); const bm = new THREE.MeshBasicMaterial({ color: 0xffe9a0 }); const em = box(.8, .8, .8, M(0xffd24a, { glow: 1 })); em.position.set(12.4, Y, cz(44)); G.add({ mesh: em });
    const trace = L.trace = () => { bg.clear(); let x = -1, y = 4, dx = 1, dy = 0, hit = new Set(), a = V(12.6, Y, cz(44)); const seg = b => { const l = a.distanceTo(b); if (l > .01) { const m = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(a.x - b.x) + .1, .1, Math.abs(a.z - b.z) + .1), bm); m.position.copy(a).add(b).multiplyScalar(.5); bg.add(m); } a = b; }; const wp = (i, j) => V(14 + i * 2, Y, 16 + j * 2);
      for (let k = 0; k < 200; k++) { x += dx; y += dy; if (x < 0 || y < 0 || x >= W || y >= H) { seg(V(Math.max(12, Math.min(37, 14 + x * 2)), Y, Math.max(13, Math.min(35, 16 + y * 2)))); break; } const c = x + W * y; if (goals.includes(c)) hit.add(c); const i = cells.indexOf(c); if (i >= 0) { seg(wp(x, y)); if (base[i] ^ st[grp[i]]) [dx, dy] = [dy, dx]; else [dx, dy] = [-dy, -dx]; } }
      goals.forEach((c, i) => { cr[i].material = hit.has(c) ? M(0xffe07a, { glow: 1.8 }) : M(0x46506e, { roughness: .2 }); }); if (hit.size === goals.length && !L.ok[0]) { L.ok[0] = 1; L.d1.setOpen(); sfx('good'); } return hit.size; }; trace();
    sign('Один промінь, два кристали.\nПройди світлом крізь обидва.\nОднакові кольори обертаються разом.', 24.5, 11, 34.9, Math.PI, 7, 2.2);
    // --- статуї ---
    L.cr = []; const at = (i, j) => V(16 + i * 2, 5.9, 40 + j * 2), wall = (i, j) => (SOKO[j]?.[i] ?? '#') === '#'; SOKO.forEach((r, j) => [...r].forEach((q, i) => { if (q !== '$' && q !== '*') return; const m = blockMesh(B.ICE, 1.7, 1.8, 1.7), cg = box(.6, .6, .6, M(0x9fe8ff, { glow: 1.1 })); m.add(cg); cg.position.y = .75; const e = solidEnt(m, 0, 0, 0, 1.7, 1.8, 1.7, { i, j, i0: i, j0: j, k: 1, noCam: true, update(dt) { const t = at(this.i, this.j), d = V().subVectors(t, this.pos), l = d.length(); this.moving = l > .01; if (l > 0) this.pos.addScaledVector(d, Math.min(1, dt * 5 / l)); const on = SOKO[this.j][this.i] === '.'; cg.material = on ? M(0xffd24a, { glow: 1.6 }) : M(0x9fe8ff, { glow: 1.1 }); } }); e.pos.copy(at(i, j)); L.cr.push(e); }));
    L.push = (e, di, dj) => { const i = e.i + di, j = e.j + dj; if (wall(i, j) || L.cr.some(c => c.i === i && c.j === j)) return false; e.i = i; e.j = j; sfx('ice'); return true; };
    L.reset = () => { L.cr.forEach(c => { c.i = c.i0; c.j = c.j0; c.pos.copy(at(c.i, c.j)); }); G.p.pos.set(24, 5.05, 38.4); G.p.v.set(0, 0, 0); G.p.ge = null; };
    const lv = lever(21.7, 5, 38.4, 'Почати зі статуями спочатку', () => L.reset()); G.remove(lv); G.add(Object.assign(lv, { dead: false, reach: 60, aim: null })); lv.pos = G.p.pos; lv.mesh.visible = false; L.lv = lv; Object.defineProperty(lv, 'off', { get: () => !(P().z > 40 && P().z < 53.5) || L.ok[1] });
    sign('Постав три статуї на золоті плити.\nШтовхати можна, тягнути ні.', 24, 11.4, 53.1, Math.PI, 6.4, 1.7);
    // --- мелодія ---
    const N = [67, 70, 74, 79], cc = [0xff5c7a, 0xffc93c, 0x3ddc84, 0x4da3ff], K = L.K = []; L.sim = { seq: [], pos: 0, play: false, rounds: [3, 4, 5, 6] , r: 0 }; const S = L.sim, R = Math.random;
    const light = (i, t = .42) => { K[i].on = t; note(N[i], .6); };
    cc.forEach((c, i) => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(.75), M(c, { glow: .25 })), x = [18.5, 22.5, 26.5, 30.5][i]; const e = usable(m, x, 6.6, 73.5, 'Торкнутися кристала', () => { if (S.play || L.ok[2]) return; if (!S.seq.length) { ui.toast('Спершу запусти мелодію на п\'єдесталі'); return; } light(i, .3); if (S.seq[S.pos] !== i) { sfx('bad'); ui.toast('Не та нота. Послухай ще раз'); S.pos = 0; S.seq = []; return; } if (++S.pos === S.seq.length) { S.pos = 0; if (++S.r >= S.rounds.length) { L.ok[2] = 1; L.d3.setOpen(); sfx('good'); } else { ui.toast(`Раунд ${S.r} з ${S.rounds.length} пройдено`); L.playSeq(1.2); } } }, { on: 0, reach: 5.5, update(dt) { this.on = Math.max(0, this.on - dt); m.rotation.y += dt * .8; m.position.y = 6.6 + Math.sin(G.time * 1.6 + i) * .1; m.scale.setScalar(1 + this.on * .6); m.material = M(c, { glow: this.on > 0 ? 2.2 : .25 }); } }); K.push(e); });
    L.playSeq = (del = .3) => { const n = S.rounds[S.r]; let q; do { q = Array.from({ length: n }, () => R() * 4 | 0); } while (new Set(q).size < 3); S.seq = q; S.pos = 0; S.play = true; S.q = q.map((v, k) => [G.time + del + k * .62, v]); S.end = G.time + del + n * .62; };
    const ped = new THREE.Group(); ped.add(blockMesh(B.TILE, 1, 1, 1).translateY(.5), box(.6, .2, .6, M(0xffd24a, { glow: 1 }), 0, 1.1, 0)); usable(ped, 24.5, 5, 66.5, 'Запустити мелодію', () => { if (!S.play && !L.ok[2]) L.playSeq(); }, { solid: true, half: V(.5, .5, .5), noCam: true, aim: V(24.5, 6, 66.5) }).pos = V(24.5, 5.5, 66.5);
    sign('Повтори мелодію кристалів.\nЧотири раунди, кожен довший.', 24.5, 11.4, 76.9, Math.PI, 6, 1.7); star(24.5, 8.2, 90.5, () => finish(3));
  },
  onResume(i) { if (i > 1) { this.ok[0] = 1; this.d1.setOpen(1); this.stage = 1; } if (i > 2) { this.ok[1] = 1; this.d2.setOpen(1); this.stage = 2; } },
  update(dt) {
    const L = this, S = L.sim, p = G.p; if (S.play) { while (S.q.length && G.time >= S.q[0][0]) { const i = S.q.shift()[1]; L.K[i].on = .42; note([67, 70, 74, 79][i], .6); } if (G.time > S.end + .1) S.play = false; }
    const z = P().z; G.cam.want = z > 13 && z < 34 ? 7.5 : z > 40 && z < 53.5 ? 9 : 5;
    const c = p.bump, I = G.input; if (c && L.cr.includes(c) && p.ground && Math.hypot(I.x, I.z) > .4 && !L.cr.some(q => q.moving)) { const dx = c.pos.x - p.pos.x, dz = c.pos.z - p.pos.z, ax = Math.abs(dx) > Math.abs(dz), lat = ax ? Math.abs(dz) : Math.abs(dx); if (lat < .95) { L.pt = (L.pt || 0) + dt; if (L.pt > .16) { L.pt = 0; L.push(c, ax ? Math.sign(dx) : 0, ax ? 0 : Math.sign(dz)); } } } else L.pt = 0;
    if (!L.ok[1] && L.cr.length && L.cr.every(q => SOKO[q.j][q.i] === '.' && !q.moving)) { L.ok[1] = 1; L.d2.setOpen(); sfx('good'); }
  },
  stages: [
    { text: 'Проведи промінь крізь обидва кристали', done: () => L3.ok[0], mark: () => V(24.5, 5, 24), hint: 'Йди за променем від джерела: кожне дзеркало повертає його на 90 градусів. Коли повертаєш кольорове дзеркало, друге такого ж кольору теж рухається. Червоні вже стоять правильно.' },
    { text: 'Розстав статуї на золоті плити', done: () => L3.ok[1], mark: () => V(24.5, 5, 46), hint: 'Не заганяй статую в кут, звідти її не дістати. Відійди камерою вище, щоб бачити всю залу. Якщо застряг, натисни взаємодію, і все почнеться спочатку.' },
    { text: 'Повтори мелодію кристалів', done: () => L3.ok[2], mark: () => V(24.5, 5, 66.5), hint: 'Рахуй кристали зліва направо й запам\'ятовуй цифрами, наприклад 2-4-1. Так легше, ніж кольорами.' },
    { text: 'Забери зірку', mark: () => V(24.5, 7, 90.5), hint: 'Двері відчинено.' }],
};
export function setSoko(rows) { SOKO.splice(0, 8, ...rows); }

// ============ 4. КОПАЛЬНІ ============
const L4 = {
  name: 'Глибинні копальні', sub: 'Рівень 4. Що глибше, то дорожче', size: [60, 56, 60], spawn: [30.5, 46.1, 12.5, Math.PI], canDig: true, dark: true, torch: 16, mood: 'cave', fallDamage: true, tier: 2, items: { wood: 5, plank: 12, lamp: 8 },
  sky: { top: '#060a1c', mid: '#16284a', bot: '#0a0f1e', dir: [.4, .8, .3], sun: '#b8ccff', aurora: .7, stars: 1, amb: 1.35, hemi: '#b6c6ee', ground: '#8f7f78', pow: 1.1, light: '#b8ccff', fog: '#0d1424', near: 18, far: 62, env: .25 },
  build(w) {
    const n = noise(19), n2 = noise(43), R = rng(9), X = 60, Z = 60;
    for (let x = 0; x < X; x++) for (let z = 0; z < Z; z++) { const h = 45 + Math.round((n(x / 12, 0, z / 12) - .5) * 4 * Math.min(1, Math.hypot(x - 30, z - 14) / 14)); for (let y = 0; y <= h; y++) { const edge = y === 0 || x === 0 || z === 0 || x === X - 1 || z === Z - 1; let b = edge ? B.BEDROCK : y === h ? B.SNOW : y > h - 4 ? B.DIRT : B.STONE; if (!edge && y < h - 4) { const a = Math.abs(n(x / 9, y / 7, z / 9) - .5), c = Math.abs(n2(x / 9, y / 7, z / 9) - .5), big = n(x / 13 + 40, y / 9, z / 13); if (a < .075 && c < .11 || big > .77) b = y <= 5 ? B.LAVA : 0; } w.put(x, y, z, b, edge ? 1 : 0); } }
    const vein = (b, num, lo, hi, s) => { for (let k = 0; k < num; k++) { let x = 2 + (R() * 56 | 0), y = lo + (R() * (hi - lo) | 0), z = 2 + (R() * 56 | 0); for (let i = 0; i < s; i++) { if (w.get(x, y, z) === B.STONE) w.put(x, y, z, b); const a = R() * 3 | 0, d = R() < .5 ? -1 : 1; if (a === 0) x += d; else if (a === 1) y += d; else z += d; } } };
    vein(B.COAL, 95, 14, 41, 6); vein(B.IRON, 100, 8, 34, 6); vein(B.GOLD, 70, 5, 22, 5);
    // шахта зі сходами
    for (let k = 0; k < 14; k++) { const z = 16 + k, y = 45 - k; w.fill(29, y + 1, z, 32, y + 4, z, 0, 0); w.fill(29, y, z, 32, y, z, B.PLANK, 0); if (k % 4 === 3) { w.fill(28, y + 1, z, 28, y + 4, z, B.LOG, 0); w.fill(33, y + 1, z, 33, y + 4, z, B.LOG, 0); w.fill(28, y + 5, z, 33, y + 5, z, B.LOG, 0); w.put(28, y + 3, z, B.LAMP); } }
    w.fill(25, 32, 30, 36, 37, 38, 0, 0); w.fill(25, 31, 30, 36, 31, 38, B.STONE, 0); for (const [x, z] of [[25, 30], [36, 30], [25, 38], [36, 38]]) { w.fill(x, 32, z, x, 36, z, B.LOG, 0); w.put(x, 35, z, B.LAMP); } w.put(27, 32, 37, B.IRON); w.put(34, 32, 38, B.COAL); w.put(33, 32, 38, B.COAL); w.put(26, 32, 37, B.IRON); w.put(26, 33, 37, B.IRON);
    // Серце копальні
    w.fill(22, 8, 40, 38, 18, 54, B.RUNE, 0); w.fill(24, 10, 42, 36, 16, 52, 0, 1); w.fill(24, 9, 42, 36, 9, 52, B.TILE); for (const [x, z] of [[24, 42], [36, 42], [24, 52], [36, 52]]) { w.fill(x, 10, z, x, 15, z, B.TILE); w.put(x, 16, z, B.CRYSTAL, 1); } w.fill(29, 10, 47, 31, 10, 49, B.GOLDB);
    w.fill(30, 45, 16, 31, 45, 16, B.PLANK, 0); for (const x of [27, 34]) { w.fill(x, 46, 15, x, 48, 15, B.LOG, 0); w.put(x, 49, 15, B.LAMP); }
  },
  start() {
    const L = this; L.king = null; L.dead = false; L.split = 0; L.warn = 0; elf(33.5, w1(33, 12), 12.5, Math.PI, 'Поговорити з ельфом', () => ui.talk('Ельф Лумі', ['Зірка впала так глибоко, що її затягло в Серце копальні. Його стіни з рунного каменю, звичайна кирка їх не бере.', 'Знайди вугілля й залізо, зроби залізну кирку. Золото лежить найглибше, з нього виходить чудовий меч.', 'Став ліхтарі, щоб не заблукати, і не падай у лаву. Застряг у ямі? Стрибай і будуй під собою.']));
    function w1(x, z) { return G.world.top(x, z) + 1; }
    const R = rng(31); let k = 0; for (let i = 0; i < 600 && k < 12; i++) { const x = 3 + (R() * 54 | 0), y = 8 + (R() * 28 | 0), z = 3 + (R() * 54 | 0); if (!G.world.get(x, y, z) && !G.world.get(x, y + 1, z) && G.world.solid(x, y - 1, z) && !(x > 21 && x < 39 && z > 39 && z < 55 && y < 19) && Math.hypot(x - 30, z - 34) > 9) { slime(x + .5, y, z + .5, { color: y < 20 ? 0xff8a4a : 0x7be08a, hp: y < 20 ? 4 : 3, sight: 9 }); k++; } }
    L.star = starMesh(); L.star.position.set(30.5, 12.4, 48.5); G.add({ mesh: L.star, update(dt) { L.star.rotation.y += dt; if (L.dead) G.remove(this); } });
  },
  onRespawn() { if (this.king && !this.dead && this.king.boss) { this.king.hp = this.king.maxHp; this.king.pos.set(30.5, 11.2, 46); } },
  onDig(t) { if (t.b === B.RUNE && !this.warn) { this.warn = 1; ui.toast('Руни піддаються! Стіна два блоки завтовшки'); } },
  inside() { const p = P(); return p.x > 24 && p.x < 37 && p.z > 42 && p.z < 53 && p.y > 9 && p.y < 17; },
  update() { const L = this; if (!L.king && L.inside()) { sfx('roar'); G.shake = .6; ui.toast('Сторож Серця прокинувся!'); G.setCheckpoint(0, V(P().x, 10.05, P().z), G.cam.yaw); L.king = slime(30.5, 13, 49.5, { size: 2.6, hp: 40, color: 0xb06cff, speed: 5.4, sight: 30, boss: true, onDie: () => { L.dead = true; ui.boss(null); star(30.5, 12.4, 48.5, () => finish(4)); for (let i = 0; i < 2; i++) G.burst(V(30.5, 12, 48), 0xb06cff, 60, 9); } }); } if (L.king && !L.dead && !L.split && L.king.hp < 20) { L.split = 1; sfx('roar'); for (const q of [-3, 3]) slime(30.5 + q, 13, 45, { hp: 3, color: 0xb06cff, sight: 30 }); } if (L.king && !L.dead) ui.boss('Сторож Серця', L.king.hp / L.king.maxHp); },
  stages: [
    { text: 'Знайди 3 вугілля і 6 залізної руди', done: () => (has('coal', 3) && has('iron', 6)) || G.p.tier >= 3, mark: () => P().y > 40 ? V(31, 42, 20) : null, hint: 'Перша руда є в залі внизу сходів. Чорні вкраплення в камені це вугілля, рожево-бежеві це залізо. Копай тунелі, руда ховається в стінах печер.' },
    { text: 'Зроби залізну кирку', done: () => G.p.tier >= 3, hint: 'Відкрий майстерню. Потрібні 1 колода, 6 заліза й 3 вугілля. Колоди можна вирубати з підпор шахти.' },
    { text: 'Прорубайся до Серця копальні', done: () => L4.king, mark: () => V(30.5, 12, 47.5), hint: 'Світловий стовп показує напрямок, а Серце на глибині біля висоти 12. Копай сходами, не прямо вниз. По дорозі шукай золото: 4 золота і 2 заліза дадуть меч.' },
    { text: 'Здолай Сторожа Серця', done: () => L4.dead, hint: 'Відбігай, коли він у повітрі, і бий одразу після приземлення. Золотий меч сильніший утричі.' },
    { text: 'Забери зірку', mark: () => V(30.5, 12, 48.5), hint: 'Вона в центрі зали.' }],
};

// ============ 5. ФАБРИКА ============
const PATH = [[3, 0], [3, 1], [4, 1], [5, 1], [5, 2], [5, 3], [4, 3], [3, 3], [2, 3], [1, 3], [1, 4], [1, 5], [2, 5], [3, 5], [3, 6]];
const L5 = {
  name: 'Фабрика подарунків', sub: 'Рівень 5. Конвеєр не чекає', size: [40, 24, 122], spawn: [20.5, 9.1, 8, Math.PI], cpYaw: Math.PI, resume: true, dark: true, torch: 5, mood: 'factory', killY: 2,
  sky: { top: '#140c10', mid: '#2a1a1c', dir: [.3, 1, .2], sun: '#000000', amb: 1.75, hemi: '#ffe6c8', ground: '#b08a78', pow: 0, fog: '#22161a', near: 24, far: 80, snow: false, env: .35 },
  build(w) {
    const c = tomb(w, B.STEEL), F = (x0, z0, x1, z1) => w.fill(x0, 8, z0, x1, 8, z1, B.FLOOR), lamp = (x, y, z) => w.put(x, y, z, B.LAMP, 1), Y = 9;
    c(12, 3, 28, 15, 7, Y); F(12, 3, 28, 15); c(19, 16, 21, 19, 4, Y); F(19, 16, 21, 19);
    c(13, 20, 27, 62, 11, Y); w.fill(13, 5, 24, 27, 8, 58, 0); w.fill(13, 4, 24, 27, 5, 58, B.CHOC); F(13, 20, 27, 23); w.fill(18, 8, 24, 22, 8, 39, B.BELT); w.fill(18, 7, 24, 22, 7, 39, B.STEEL); w.fill(17, 7, 40, 23, 7, 42, B.STEEL); F(17, 40, 23, 42); F(13, 59, 27, 62); for (const z of [23, 40, 42, 59]) w.fill(z === 23 || z === 59 ? 13 : 17, 8, z, z === 23 || z === 59 ? 27 : 23, 8, z, B.HAZARD);
    c(19, 63, 21, 66, 4, Y); F(19, 63, 21, 66); c(12, 67, 28, 78, 8, Y); F(12, 67, 28, 78); c(19, 79, 21, 82, 4, Y); F(19, 79, 21, 82);
    c(13, 83, 26, 108, 8, Y); F(13, 83, 26, 86); w.fill(13, 5, 87, 26, 8, 100, 0); w.fill(13, 4, 87, 26, 5, 100, B.CHOC); F(13, 101, 26, 108); w.fill(19, 9, 104, 21, 9, 106, B.GOLDB);
    for (const z of [5, 13]) for (const x of [13, 27]) lamp(x, 16, z); lamp(20, 16, 9); for (let z = 22; z <= 60; z += 6) for (const x of [12, 28]) lamp(x, 12, z); for (let z = 25; z < 60; z += 8) lamp(20, 20, z); for (const z of [69, 76]) for (const x of [13, 20, 27]) lamp(x, 17, z); for (let z = 85; z < 108; z += 5) for (const x of [12, 27]) lamp(x, 13, z); for (const z of [18, 65, 81]) lamp(20, 13, z); lamp(20, 17, 104); lamp(20, 17, 94);
    for (const [x, z, b] of [[13, 10, B.CANDY], [14, 11, B.GOLDB], [26, 12, B.CARPET], [27, 11, B.CANDY], [13, 4, B.CARPET], [27, 4, B.GOLDB]]) w.fill(x, 9, z, x, 9 + (x % 2), z, b);
  },
  start() {
    const L = this; L.ok = [0, 0, 0, 0]; L.d1 = door(B.HAZARD, 19, 9, 16, 21, 12, 16); L.d2 = door(B.HAZARD, 19, 9, 79, 21, 12, 79); checkpoint(23.5, 9, 21.5, 1, Math.PI); checkpoint(22.6, 9, 41.5, 2, Math.PI); checkpoint(23.5, 9, 61, 3, Math.PI); checkpoint(23.5, 9, 85, 4, Math.PI);
    const o = { bg: '#f4ead7', color: '#5b1f2a', border: '#c9343f' };
    sign('🎁 + 🎁 + 🎁 = 27', 12.05, 12, 7, Math.PI / 2, 5, 1.6, o); sign('🎁 + 🎄 = 15', 28.95, 12, 7, -Math.PI / 2, 5, 1.6, o); sign('⭐ × 🎄 = 24', 12.05, 12, 12.5, Math.PI / 2, 5, 1.6, o); sign('🎄 − ⭐ = 🔔', 28.95, 12, 12.5, -Math.PI / 2, 5, 1.6, o); sign('КОД\n⭐ 🔔 🎁 🎄', 24.8, 13.2, 15.95, Math.PI, 4, 2, o);
    const pn = new THREE.Group(); pn.add(box(.9, 1.1, .2, M(0x2a3040, { metalness: .5 })), box(.7, .3, .05, M(0x38ff9c, { glow: 1 }), 0, .3, -.12)); usable(pn, 23.2, 10.6, 15.9, 'Ввести код', () => { if (!L.ok[0]) ui.code(4, v => { if (v === '4296') { L.ok[0] = 1; L.d1.setOpen(); sfx('good'); return true; } sfx('bad'); return false; }); });
    // преси
    [26.5, 31, 35.5].forEach((z, i) => { const m = blockMesh(B.HAZARD, 5, 3, 2); solidEnt(m, 20.5, 14, z, 5, 3, 2, { crush: true, noCam: true, update() { const T = [2.9, 2.5, 2.1][i], t = (G.time + i * .9) % T; let k; if (t < T - 1) k = 0; else if (t < T - .82) { const q = (t - T + 1) / .18; k = q * q; } else if (t < T - .5) k = 1; else k = 1 - (t - T + .5) / .5; const was = this.k; this.k = k; if (was < 1 && k === 1 && Math.abs(P().z - z) < 14) { sfx('land'); G.shake = Math.max(G.shake, .12); G.burst(V(20.5, 9.1, z), 0xc8b9a8, 8, 3); } this.pos.y = 14.5 - k * 3.98; } }); });
    const gifts = [0xe23b4e, 0x2f9e5b, 0x2a6df4, 0xffc93c]; for (let i = 0; i < 4; i++) { const m = box(.7, .7, .7, M(gifts[i])); m.add(box(.72, .72, .16, M(0xffffff)), box(.16, .72, .72, M(0xffffff))); m.position.set([18.5, 22.4, 18.6, 22.3][i], 9.35, 0); G.add({ mesh: m, update() { m.position.z = 40 - ((G.time * 3 + i * 4) % 16); } }); }
    [[45, 1.15, 0], [48.8, 1.4, 1.5], [52.6, 1.25, 3], [56.4, 1.6, .7]].forEach(([z, s, f]) => platform(B.STEEL, 20.5, 8.75, z, 2.6, 2.4, t => ({ x: Math.sin(t * s + f) * 4.4 })));
    // лампи
    const S = L.lo = Array(9).fill(1); for (const i of [0, 2, 3, 7, 8]) { const r = i / 3 | 0, c = i % 3; for (const [a, b] of [[r, c], [r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) if (a >= 0 && b >= 0 && a < 3 && b < 3) S[a * 3 + b] ^= 1; } const btn = L.btn = []; const paint = () => btn.forEach((b, i) => { b.mesh.material = S[i] ? M(0xffd24a, { glow: 1.6 }) : M(0x28303f, { roughness: .4 }); }); L.press = i => { if (L.ok[2]) return; const r = i / 3 | 0, c = i % 3; for (const [a, b] of [[r, c], [r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) if (a >= 0 && b >= 0 && a < 3 && b < 3) S[a * 3 + b] ^= 1; sfx('lever'); paint(); if (S.every(v => v)) { L.ok[2] = 1; L.d2.setOpen(); sfx('good'); } };
    for (let i = 0; i < 9; i++) btn.push(usable(box(.25, 1, 1, M(0x28303f)), 12.1, 12.9 - (i / 3 | 0) * 1.35, 74.4 - (i % 3) * 1.35, 'Перемкнути лампу', () => L.press(i), { reach: 7 })); paint(); sign('Запали всі дев\'ять ламп', 12.05, 14.6, 73, Math.PI / 2, 4.4, .9);
    // пам'ять
    L.tiles = []; for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) { const good = PATH.some(q => q[0] === i && q[1] === j), a = M(0x9aa6bd, { roughness: .5 }), m = box(1.9, .5, 1.9, a), x = 14 + i * 2, z = 88 + j * 2; const e = solidEnt(m, x, 8.75, z, 1.9, .5, 1.9, { i, j, good, t: 0, gl: 0, onStep() { if (good) { if (this.gl <= 0) note(67 + PATH.findIndex(q => q[0] === i && q[1] === j), .25); this.gl = Math.max(this.gl, .4); } else if (!this.t) { this.t = .001; sfx('bad'); } }, update(dt) { this.gl -= dt; m.material = this.t ? M(0xff4d63, { glow: .8 }) : this.gl > 0 && this.gl < 50 ? M(0x3ddc84, { glow: 1.3 }) : a; if (this.t) { this.t += dt; if (this.t > .12) { this.solid = false; m.position.y -= dt * 8; } if (this.t > 2) { this.t = 0; this.solid = true; m.position.y = 8.75; } } } }); L.tiles.push(e); }
    const show = new THREE.Group(); show.add(box(.8, 1, .8, M(0x39455c), 0, .5, 0), box(.6, .2, .6, M(0x3ddc84, { glow: 1.2 }), 0, 1.1, 0)); L.show = () => { if (G.time < (L.showT || 0)) return; L.showT = G.time + PATH.length * .17 + 1; PATH.forEach((q, k) => { L.q = L.q || []; L.q.push([G.time + k * .17, q]); }); }; usable(show, 17, 9, 85.4, 'Показати безпечний шлях', L.show); sign('Запам\'ятай шлях.\nХибна плита не втримає.', 20, 14.3, 86.9, Math.PI, 5, 1.5);
    star(20.5, 12, 105.5, () => finish(5));
  },
  onResume(i) { this.ok[0] = 1; this.d1.setOpen(1); this.stage = i >= 3 ? 2 : 1; if (i >= 4) { this.ok[2] = 1; this.d2.setOpen(1); this.stage = 3; } },
  update() { const L = this, p = G.p; if (p.ground && p.pos.z > 24 && p.pos.z < 40 && !p.ge) p.belt = { x: 0, z: -2.7 }; if (L.q?.length) while (L.q.length && G.time >= L.q[0][0]) { const q = L.q.shift()[1], t = L.tiles.find(t => t.i === q[0] && t.j === q[1]); t.gl = .75; sfx('ui'); } },
  stages: [
    { text: 'Розгадай код від цеху', done: () => L5.ok[0], mark: () => V(23.2, 9, 15), hint: 'Почни з подарунка: 27 поділити на 3. Далі знайди ялинку, за нею зірку, і лише тоді дзвіночок.' },
    { text: 'Пройди конвеєр і преси', done: () => P().z > 60, mark: () => V(20.5, 9, 60.5), hint: 'Зупинись перед пресом: коли він піднімається, біжи. Конвеєр тягне назад, тож тримай хід уперед. Платформи над шоколадом рухаються з різною швидкістю, стрибай навздогін.' },
    { text: 'Запали всі дев\'ять ламп', done: () => L5.ok[2], mark: () => V(14, 9, 73), hint: 'Кожна кнопка перемикає себе й сусідів по сторонах. Досить п\'яти натискань, двічі ту саму тиснути немає сенсу. Дві потрібні кнопки: верхня ліва й верхня права.' },
    { text: 'Запам\'ятай шлях і перейди плити', done: () => P().z > 101.2, mark: () => V(17, 9, 85.4), hint: 'П\'єдестал праворуч від входу показує шлях скільки завгодно разів. Шлях іде вперед, праворуч, назад ліворуч і знову до середини.' },
    { text: 'Забери зірку', mark: () => V(20.5, 11, 105.5), hint: 'П\'ята і остання!' }],
};

// ============ 6. ВЕЛЕТЕНЬ ============
const C = 28.5, FY = 10;
const L6 = {
  name: 'Крижаний Велетень', sub: 'Фінал. Цілься в серце', size: [57, 44, 57], spawn: [C + 3, FY + .1, 17, Math.PI], throwMode: true, mood: 'boss', killY: 2, torch: 4,
  sky: { top: '#0a0a2e', mid: '#3d3a86', bot: '#1c2450', dir: [.4, .7, -.6], sun: '#c9b8ff', aurora: 1.5, stars: 1, hemi: '#b9b8ff', ground: '#57608c', amb: 1.25, light: '#c4c8ff', pow: 2, fog: '#312f70', near: 30, far: 100, env: .6 },
  build(w) { const n = noise(11); for (let x = 0; x < 57; x++) for (let z = 0; z < 57; z++) { const r = Math.hypot(x + .5 - C, z + .5 - C); if (r < 20) { w.fill(x, 5, z, x, FY - 2, z, B.STONE); w.put(x, FY - 1, z, (r > 13 && r < 14.5) || r < 3 ? B.TILE : n(x / 5, 0, z / 5) > .66 ? B.ICE : B.SNOW, 1); } else if (r < 22) w.fill(x, 5, z, x, FY + 2 + Math.round(n(x / 3, 1, z / 3) * 3), z, B.ICE); else { const h = Math.round(8 + (r - 22) * 1.1 + n(x / 6, 2, z / 6) * 12); w.fill(x, 4, z, x, Math.min(40, h), z, n(x / 4, 5, z / 4) > .7 ? B.ICE : B.STONE); if (h < 40) w.put(x, h + 1, z, B.SNOW, 1); } } for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283 + .52, x = Math.floor(C + Math.cos(a) * 9), z = Math.floor(C + Math.sin(a) * 9); w.fill(x, FY, z, x + 1, FY + 2, z + 1, B.ICE); } },
  start() {
    const L = this; Object.assign(L, { over: false, phase: 0, waves: [], spikes: [], minions: 0 });
    // постаменти зірок
    L.ped = [0, 1, 2, 3, 4].map(i => { const a = i / 5 * 6.283 - Math.PI / 2, x = C + Math.cos(a) * 15.5, z = C + Math.sin(a) * 15.5, g = new THREE.Group(), s = starMesh(.45); s.position.y = 1.9; g.add(blockMesh(B.TILE, 1, 1.2, 1).translateY(.6), s); const e = usable(g, x, FY, z, 'Запалити зірку', () => { if (!e.lit) return; e.lit = false; sfx('star'); G.burst(V(x, FY + 2, z), 0xffd24a, 26, 5); if (!L.ped.some(p => p.lit)) boss.unshield(); }, { aim: V(x, FY + 1.6, z), update(dt) { s.rotation.y += dt * 2; s.visible = e.lit; e.off = !e.lit; } }); e.lit = false; return e; });
    const g = new THREE.Group(), ic = (w, h, d, x, y, z, b = B.ICE, par = g) => { const m = blockMesh(b, w, h, d); m.position.set(x, y, z); par.add(m); return m; };
    ic(2, 3, 2, -1.4, 1.5, 0); ic(2, 3, 2, 1.4, 1.5, 0); const tr = new THREE.Group(); tr.position.y = 3; g.add(tr); ic(5, 4, 3, 0, 2, 0, B.ICE, tr); ic(6, 1, 3.4, 0, 3.8, 0, B.PACK, tr); const hd = new THREE.Group(); hd.position.y = 4.4; tr.add(hd); ic(2.4, 2, 2.2, 0, 1, 0, B.ICE, hd); ic(2.8, .6, 2.6, 0, 2.2, 0, B.PACK, hd); const eye = M(0xff4d63, { glow: 2.4 }); hd.add(box(.5, .3, .1, eye, .55, 1.15, 1.14), box(.5, .3, .1, eye, -.55, 1.15, 1.14), box(1.5, .3, .1, M(0x16244a), 0, .4, 1.14)); for (const x of [-1, 0, 1]) hd.add(box(.35, .9 - Math.abs(x) * .2, .35, M(0xbfe6ff, { glow: .3, roughness: .1 }), x * .8, 2.9, 0));
    const arm = s => { const p = new THREE.Group(); p.position.set(s * 3.4, 3.4, 0); tr.add(p); ic(1.6, 3, 1.6, 0, -1.3, 0, B.ICE, p); ic(2, 2, 2, 0, -3.6, 0, B.STONE, p); return p; }, aL = arm(1), aR = arm(-1);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(.85), M(0xff9a3d, { glow: 2.2 })); core.position.set(0, 2, 1.7); tr.add(core); const cl = new THREE.PointLight(0xff8a3d, 30, 16); core.add(cl, glow(0xff9a3d, 5, .7)); const sh = new THREE.Mesh(new THREE.IcosahedronGeometry(6, 2), new THREE.MeshBasicMaterial({ color: 0x7fd4ff, transparent: true, opacity: .2, depthWrite: false, blending: THREE.AdditiveBlending, wireframe: false })); sh.position.y = 4.5; g.add(sh); g.traverse(o => { if (o.isMesh && o !== sh) o.castShadow = true; }); sh.castShadow = false;
    g.position.set(C, FY, C + 3); const MAX = [24, 28, 32];
    const boss = L.boss = G.add({ mesh: g, pos: g.position, shootable: true, hr: 1.7, hp: MAX[0], shield: false, st: 'idle', t: 2.5, half: V(2.4, 4.5, 1.8), solid: true, noCam: true, flash: 0,
      aimPos: () => core.getWorldPosition(V()),
      shot() { if (this.shield) { sfx('ice'); if (!L.nt || G.time > L.nt) { L.nt = G.time + 4; ui.toast('Щит! Запали зірки на постаментах'); } return; } this.hp--; this.flash = .12; sfx('hit'); if (this.hp <= 0) { L.phase++; if (L.phase >= 3) return this.fall(); this.hp = MAX[L.phase]; this.up(); } },
      up() { this.shield = true; sfx('roar'); G.shake = .7; const n = L.phase + 2, ids = [0, 1, 2, 3, 4].sort(() => Math.random() - .5).slice(0, n); ids.forEach(i => L.ped[i].lit = true); ui.toast(`Велетень закрився щитом. Запали зірок: ${n}`); this.st = 'idle'; this.t = 1.5; },
      unshield() { this.shield = false; sfx('boom'); G.shake = .5; ui.toast('Щит зник. Бий у серце!'); G.burst(V(g.position.x, FY + 5, g.position.z), 0x9fe0ff, 50, 9); G.p.hp = Math.min(5, G.p.hp + 2); ui.hp(); },
      fall() { L.over = true; this.shootable = false; this.off = true; this.st = 'dead'; this.t = 0; sfx('roar'); ui.boss(null); for (const e of [...G.ents]) if (e.enemy) G.remove(e); L.ped.forEach(p => p.lit = false); },
      update(dt) {
        const p = P(), f = L.phase; sh.visible = this.shield; sh.rotation.y += dt; sh.material.opacity = .16 + Math.sin(G.time * 5) * .06; core.rotation.y += dt * 2; this.flash -= dt; core.scale.setScalar(this.shield ? .5 : 1 + Math.sin(G.time * 6) * .08 + (this.flash > 0 ? .5 : 0)); core.material = this.shield ? M(0x5a6a8a, { glow: .2 }) : this.flash > 0 ? M(0xffffff, { glow: 3 }) : M(0xff9a3d, { glow: 2.2 });
        if (this.st === 'dead') { this.t += dt; G.shake = .3; tr.rotation.x = Math.min(1.1, this.t * .45); g.position.y = FY - this.t * .9; if (Math.random() < .5) G.burst(V(g.position.x + (Math.random() - .5) * 5, FY + Math.random() * 6, g.position.z + (Math.random() - .5) * 4), 0xaee2ff, 8, 6); if (this.t > 3.4 && !L.fin) { L.fin = true; sfx('boom'); G.burst(V(g.position.x, FY + 3, g.position.z), 0xcfefff, 160, 13); G.remove(this); setTimeout(() => G.onFinale(), 900); } return; }
        const want = Math.atan2(p.x - g.position.x, p.z - g.position.z); let d = want - g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); if (this.st !== 'beam') g.rotation.y += d * Math.min(1, dt * 1.8); hd.rotation.y = Math.max(-.6, Math.min(.6, d));
        const dist = Math.hypot(p.x - g.position.x, p.z - g.position.z); if (this.st === 'idle' && dist > 9) { const nx = g.position.x + Math.sin(g.rotation.y) * dt * 1.5, nz = g.position.z + Math.cos(g.rotation.y) * dt * 1.5; if (Math.hypot(nx - C, nz - C) < 5) { g.position.x = nx; g.position.z = nz; } }
        this.t -= dt; const s = this.st; let A = 0; if (s === 'slam') { A = this.t > .15 ? Math.min(1, (.95 + .1 - this.t) * 1.6) * -2.6 : -2.6 + (1 - Math.max(0, this.t) / .15) * 2.4; } else if (s === 'cast') A = -1.6 + Math.sin(G.time * 20) * .1; else A = Math.sin(G.time * 1.6) * .08; aL.rotation.x = A; aR.rotation.x = s === 'beam' ? -1.4 : A; tr.position.y = 3 + Math.sin(G.time * 2) * .06;
        if (s === 'beam') { g.rotation.y += this.dir * dt * 1.05; const a = g.rotation.y, dx = p.x - g.position.x, dz = p.z - g.position.z, al = dx * Math.sin(a) + dz * Math.cos(a), of = dx * Math.cos(a) - dz * Math.sin(a); L.bm.visible = this.t < 5; L.bm.material.opacity = this.t < 5 ? .85 : .2; if (this.t < 5 && al > 1 && Math.abs(of) < .55 && p.y < FY + .75) G.p.damage(1, V(p.x - Math.cos(a) * this.dir, p.y, p.z + Math.sin(a) * this.dir)); }
        if (this.t <= 0) {
          if (s === 'slam') { sfx('boom'); G.shake = .5; L.wave(g.position.x, g.position.z); if (f >= 1) this.again = !this.again; this.st = this.again ? 'slam' : 'idle'; this.t = this.again ? .9 : 1.5 - f * .25; }
          else if (s === 'cast') { this.st = 'idle'; this.t = 1.7 - f * .3; } else if (s === 'beam') { L.bm.visible = false; this.st = 'idle'; this.t = 1.6; }
          else { const o = ['slam', 'spike', 'spike', 'slam']; if (f >= 1 && L.minions < 2) o.push('summon'); if (f >= 2) o.push('beam', 'beam'); let k; do k = o[Math.random() * o.length | 0]; while (k === this.prev && Math.random() < .8); this.prev = k; if (k === 'slam') { this.st = 'slam'; this.t = 1.05; sfx('warn'); } else if (k === 'spike') { this.st = 'cast'; this.t = 1.4; for (let i = 0; i < 5 + f * 2; i++) L.spike(i ? p.x + (Math.random() - .5) * 11 : p.x + G.p.v.x * .95, i ? p.z + (Math.random() - .5) * 11 : p.z + G.p.v.z * .95, .95 + i * .08); if (f) L.spike(p.x, p.z, 1); sfx('ice'); } else if (k === 'summon') { this.st = 'cast'; this.t = 1; for (const q of [-1, 1]) { L.minions++; slime(C + q * 7, FY + 5, C + 7, { hp: 2, sight: 40, onDie: () => L.minions-- }); } sfx('roar'); } else { this.st = 'beam'; this.t = 6; this.dir = Math.random() < .5 ? -1 : 1; g.rotation.y -= this.dir * 1.2; sfx('roar'); ui.toast('Промінь! Перестрибуй'); } }
        }
        ui.boss('Крижаний Велетень', (this.hp + MAX.slice(f + 1).reduce((a, b) => a + b, 0)) / 84, this.shield);
      } });
    L.bm = new THREE.Mesh(new THREE.BoxGeometry(.5, .5, 20), new THREE.MeshBasicMaterial({ color: 0xff5c7a, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false })); L.bm.position.set(0, .45, 11); L.bm.visible = false; g.add(L.bm);
    L.wave = (x, z) => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, .035, 8, 64), new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true })); m.rotation.x = Math.PI / 2; m.position.set(x, FY + .3, z); let r = 1.5; G.add({ mesh: m, update(dt) { r += dt * (9 + L.phase); m.scale.set(r, r, 8 + r * .4); m.material.opacity = Math.min(1, (24 - r) / 8); const d = Math.hypot(P().x - x, P().z - z); if (Math.abs(d - r) < .55 && P().y < FY + .7) G.p.damage(1, V(x, FY, z)); if (r > 24) G.remove(this); } }); };
    L.spike = (x, z, t0) => { const r = Math.hypot(x - C, z - C); if (r > 19) { x = C + (x - C) / r * 18.5; z = C + (z - C) / r * 18.5; } const gr = new THREE.Group(), ring = new THREE.Mesh(new THREE.CircleGeometry(1.25, 28), new THREE.MeshBasicMaterial({ color: 0xff5c5c, transparent: true, opacity: .4, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = .04; const ic = new THREE.Mesh(new THREE.ConeGeometry(.7, 3, 6), M(0xbfe8ff, { glow: .4, roughness: .1 })); ic.rotation.x = Math.PI; ic.castShadow = true; gr.add(ring, ic); gr.position.set(x, FY, z); let t = t0; G.add({ mesh: gr, update(dt) { t -= dt; ring.scale.setScalar(Math.min(1, 1.15 - Math.max(0, t) * .5)); ring.material.opacity = .3 + Math.abs(Math.sin(t * 14)) * .3; ic.position.y = 1.4 + Math.max(0, t) * 22; if (t <= 0 && !this.h) { this.h = true; sfx('ice'); G.burst(V(x, FY + .4, z), 0xcdefff, 12, 5); if (Math.hypot(P().x - x, P().z - z) < 1.45 && P().y < FY + 2) G.p.damage(1, V(x, FY, z)); } if (t < -.5) G.remove(this); } }); };
    G.onBossStart?.();
  },
  onRespawn() { const L = this, b = L.boss; if (!b || L.over) return; for (const e of [...G.ents]) if (e.enemy) G.remove(e); L.minions = 0; b.st = 'idle'; b.t = 2.5; L.bm.visible = false; b.hp = Math.min([24, 28, 32][L.phase], b.hp + 6); },
  stages: [{ text: 'Здолай Крижаного Велетня', done: () => L6.over, hint: 'Кидай сніжки в помаранчеве серце на грудях. Кільце від удару та промінь перестрибуй, від червоних кіл тікай. Коли з\'являється щит, запали зірки на постаментах по краю арени.' }],
};
export const LEVELS = [L1, L2, L3, L4, L5, L6];
