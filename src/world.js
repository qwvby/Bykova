import * as THREE from 'three';

// ---------- блоки ----------
export const B = { AIR: 0, SNOW: 1, DIRT: 2, STONE: 3, BRICK: 4, LOG: 5, PLANK: 6, LEAF: 7, ICE: 8, PACK: 9, COAL: 10, IRON: 11, GOLD: 12, CRYSTAL: 13, LAVA: 14, BEDROCK: 15, LAMP: 16, CANDY: 17, GOLDB: 18, TILE: 19, RUNE: 20, WATER: 21, STEEL: 22, CHOC: 23, FLOOR: 24, BELT: 25, HAZARD: 26, CARPET: 27 };
// hard: секунди голіруч, tier: потрібна кирка, drop: предмет
export const INFO = {
  [B.SNOW]: { hard: .5, drop: 'dirt' }, [B.DIRT]: { hard: .5, drop: 'dirt' }, [B.PACK]: { hard: .5, drop: 'dirt' },
  [B.STONE]: { hard: 1.6, tier: 1, drop: 'stone' }, [B.BRICK]: { hard: 1.8, tier: 1, drop: 'stone' }, [B.LOG]: { hard: 1, drop: 'wood' },
  [B.PLANK]: { hard: .5, drop: 'plank' }, [B.LEAF]: { hard: .2 }, [B.ICE]: { hard: .8 }, [B.COAL]: { hard: 1.8, tier: 1, drop: 'coal' },
  [B.IRON]: { hard: 2.4, tier: 2, drop: 'iron' }, [B.GOLD]: { hard: 2.8, tier: 2, drop: 'gold' }, [B.LAMP]: { hard: .2, drop: 'lamp' }, [B.RUNE]: { hard: 4, tier: 3 },
};
export const liquid = b => b === B.LAVA || b === B.WATER || b === B.CHOC;
export const isSolid = b => b !== 0 && !liquid(b);
const EMIT = new Uint8Array(32); EMIT[B.LAMP] = 15; EMIT[B.LAVA] = 13; EMIT[B.CRYSTAL] = 12; EMIT[B.RUNE] = 6; EMIT[B.CHOC] = 5;
const COOL = new Uint8Array(32); COOL[B.CRYSTAL] = 1; COOL[B.RUNE] = 1;

// ---------- процедурні текстури ----------
const T = { snowTop: 0, snowSide: 1, dirt: 2, stone: 3, brick: 4, logSide: 5, logTop: 6, plank: 7, leaf: 8, ice: 9, coal: 10, iron: 11, gold: 12, crystal: 13, lava: 14, bedrock: 15, lamp: 16, candy: 17, goldb: 18, tile: 19, rune: 20, water: 21, steel: 22, choc: 23, floor: 24, belt: 25, hazard: 26, carpet: 27 };
const FT = []; // [top, bottom, side]
const all = (b, t) => FT[b] = [t, t, t];
FT[B.SNOW] = [T.snowTop, T.dirt, T.snowSide]; all(B.DIRT, T.dirt); all(B.STONE, T.stone); all(B.BRICK, T.brick); FT[B.LOG] = [T.logTop, T.logTop, T.logSide];
all(B.PLANK, T.plank); all(B.LEAF, T.leaf); all(B.ICE, T.ice); all(B.PACK, T.snowTop); all(B.COAL, T.coal); all(B.IRON, T.iron); all(B.GOLD, T.gold); all(B.CRYSTAL, T.crystal);
all(B.LAVA, T.lava); all(B.BEDROCK, T.bedrock); all(B.LAMP, T.lamp); all(B.CANDY, T.candy); all(B.GOLDB, T.goldb); all(B.TILE, T.tile); all(B.RUNE, T.rune); all(B.WATER, T.water);
all(B.STEEL, T.steel); all(B.CHOC, T.choc); all(B.FLOOR, T.floor); FT[B.BELT] = [T.belt, T.steel, T.steel]; all(B.HAZARD, T.hazard); all(B.CARPET, T.carpet);

const ART = 64, PAD = 32, CELL = 128, COLS = 8, ROWS = 4;
const hsh = (x, y, s) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const sm = t => t * t * (3 - 2 * t);
function vn(x, y, f, s) { // тайловий шум, f клітин на плитку
  x = x / ART * f; y = y / ART * f; const xi = Math.floor(x), yi = Math.floor(y), a = sm(x - xi), b = sm(y - yi), m = v => ((v % f) + f) % f;
  const g = (i, j) => hsh(m(i), m(j), s);
  return (g(xi, yi) * (1 - a) + g(xi + 1, yi) * a) * (1 - b) + (g(xi, yi + 1) * (1 - a) + g(xi + 1, yi + 1) * a) * b;
}
const fb = (x, y, f, s) => vn(x, y, f, s) * .5 + vn(x, y, f * 2, s + 1) * .3 + vn(x, y, f * 4, s + 2) * .2;
function vor(x, y, n, s) { let d1 = 9, d2 = 9, id = 0; const X = x / ART * n, Y = y / ART * n, xi = Math.floor(X), yi = Math.floor(Y), m = v => ((v % n) + n) % n; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const a = xi + i, b = yi + j, px = a + hsh(m(a), m(b), s), py = b + hsh(m(a), m(b), s + 9), d = Math.hypot(px - X, py - Y); if (d < d1) { d2 = d1; d1 = d; id = hsh(m(a), m(b), s + 5); } else if (d < d2) d2 = d; } return [d1, d2 - d1, id]; }
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), mul = (a, k) => a.map(v => v * k), cl = v => Math.max(0, Math.min(1, v));
// -> [rgb, height, rough, emissive rgb|0]
function stoneP(x, y, s = 30, c = [112, 116, 126]) { const v = vor(x, y, 4, s), n = fb(x, y, 6, s), e = cl(v[1] * 6); return [mul(c, (.62 + n * .5) * (.72 + .28 * e) * (.9 + v[2] * .2)), n * .5 + e * .5, .92, 0]; }
function oreP(x, y, s, col, rough, em) { const b = stoneP(x, y, s), v = vor(x, y, 5, s + 40), on = v[2] > .52 && v[0] < .42; if (!on) return b; const k = 1.15 - v[0] * 1.3; return [mul(col, k), 1 - v[0], rough, em ? mul(col, em) : 0]; }
const P = [
  (x, y) => { const n = fb(x, y, 4, 1), g = hsh(x, y, 3); return [mix([214, 228, 246], [250, 253, 255], n * 1.2).map(v => v - (g > .97 ? -5 : g * 6)), n, .75, 0]; },
  (x, y) => { const edge = 40 + vn(x, 0, 8, 7) * 12 + vn(x, 0, 16, 8) * 5; if (y > edge) { const n = fb(x, y, 4, 1); return [mix([205, 220, 242], [250, 253, 255], n), .9, .75, 0]; } const d = P[2](x, y); return y > edge - 3 ? [mul(d[0], .65), 0, 1, 0] : d; },
  (x, y) => { const n = fb(x, y, 8, 11), v = vor(x, y, 7, 12), p = v[2] > .8 && v[0] < .3; return [p ? mul([128, 122, 118], .7 + n * .4) : mul([110, 78, 54], .6 + n * .7), p ? .9 : n, 1, 0]; },
  (x, y) => stoneP(x, y),
  (x, y) => { const r = Math.floor(y / 16), X = (x + (r % 2) * 16) % 64, bx = X % 32, by = y % 16, e = bx < 2 || by < 2; const n = fb(x, y, 8, 21), id = hsh(Math.floor(X / 32), r, 22); return e ? [mul([62, 64, 74], .7 + n * .4), 0, 1, 0] : [mul([126, 124, 134], (.62 + n * .5) * (.82 + id * .3)), .7 + n * .3, .85, 0]; },
  (x, y) => { const n = vn(x, y / 8, 16, 31) * .6 + vn(x, y / 2, 32, 32) * .4, c = n < .36; return [mul([112, 78, 50], c ? .42 : .6 + n * .6), c ? 0 : n, 1, 0]; },
  (x, y) => { const d = Math.hypot(x - 31.5, y - 31.5) + vn(x, y, 6, 41) * 3, r = Math.sin(d * 1.15) * .5 + .5; return d > 29 ? [[82, 56, 36], 1, 1, 0] : [mul([190, 148, 98], .72 + r * .3), r * .5, .9, 0]; },
  (x, y) => { const r = Math.floor(y / 16), by = y % 16, o = Math.floor(hsh(r, 0, 51) * 64), e = by < 1.5 || (x + o) % 64 < 1.5, n = vn(x / 6 + r * 13, y, 32, 52) * .5 + vn(x / 2, y, 16, 53 + r) * .5; return [mul([178, 128, 78], e ? .4 : .65 + n * .5 + hsh(r, 1, 54) * .12), e ? 0 : .7 + n * .3, .8, 0]; },
  (x, y) => { const v = vor(x, y, 9, 61), n = fb(x, y, 6, 62), sn = n > .66; return [sn ? [226, 238, 248] : mul(mix([22, 66, 44], [58, 116, 66], v[2]), .55 + v[0] * .9), sn ? 1 : v[0], .95, 0]; },
  (x, y) => { const v = vor(x, y, 3, 71), n = fb(x, y, 5, 72), c = v[1] < .05; return [c ? [226, 244, 255] : mix([92, 158, 214], [166, 216, 244], n), c ? .2 : .8, c ? .5 : .12, 0]; },
  (x, y) => oreP(x, y, 81, [38, 38, 44], .4), (x, y) => oreP(x, y, 91, [224, 158, 118], .35), (x, y) => oreP(x, y, 101, [255, 204, 60], .22, .12),
  (x, y) => { const v = vor(x, y, 3, 111), k = .55 + v[2] * .5 + (v[1] < .06 ? .4 : 0); const c = mul([96, 214, 255], k); return [c, v[1] < .06 ? 0 : v[2], .1, mul(c, .75)]; },
  (x, y) => { const v = vor(x, y, 4, 121), n = fb(x, y, 4, 122), h = cl(1 - v[1] * 2.6) * .8 + n * .5; const c = mix([92, 14, 4], [255, 186, 50], cl(h)); return [c, 1 - h, .8, c]; },
  (x, y) => stoneP(x, y, 131, [58, 60, 74]),
  (x, y) => { const e = x < 6 || y < 6 || x > 57 || y > 57 || Math.abs(x - 31.5) < 2.5; if (e) return [mul([84, 58, 36], .7 + vn(x, y, 16, 141) * .5), 1, .7, 0]; const k = 1 - Math.hypot(x - 31.5, y - 31.5) / 60; const c = mul([255, 206, 118], k * 1.1); return [c, .3, .3, c]; },
  (x, y) => { const s = ((x + y) % 32) < 16, n = vn(x, y, 8, 151) * .1; return [mul(s ? [214, 34, 48] : [250, 246, 244], .92 + n), .5 + n, .25, 0]; },
  (x, y) => { const e = x < 4 || y < 4 || x > 59 || y > 59, n = fb(x, y, 5, 161); return [mul([250, 194, 58], e ? .68 : .8 + n * .3), e ? .2 : .8, .24, 0]; },
  (x, y) => { const e = x < 2 || y < 2, n = fb(x, y, 5, 171), v = vor(x, y, 3, 172), c = v[1] < .03; return [mul([84, 92, 122], e ? .4 : (.62 + n * .5) * (c ? .7 : 1)), e ? 0 : c ? .5 : .9, .5, 0]; },
  (x, y) => { const X = x - 32, Y = y - 32, r = Math.hypot(X, Y), g = (r > 17 && r < 20) || (r < 17 && (Math.abs(X) < 1.6 || Math.abs(X - Y) < 2)) || x < 2 || y < 2; const n = fb(x, y, 5, 181); return g ? [[196, 122, 255], 0, .4, [150, 66, 255]] : [mul([54, 42, 80], .6 + n * .6), .8, .7, 0]; },
  (x, y) => { const n = fb(x, y, 4, 191), c = cl((n - .55) * 6); return [mix([10, 34, 62], [70, 128, 168], c), n, .08, 0]; },
  (x, y) => { const e = x % 32 < 1.5 || y % 32 < 1.5, bx = x % 32 - 5, by = y % 32 - 5, rv = Math.hypot(bx, by) < 2.4, n = vn(x, y * .2, 32, 201); return [mul([134, 142, 158], e ? .45 : rv ? 1.25 : .74 + n * .2), e ? 0 : rv ? 1 : .6, .36, 0]; },
  (x, y) => { const n = fb(x, y, 3, 211), c = mix([58, 26, 12], [150, 78, 36], cl(n * 1.5 - .3)); return [c, n, .15, mul(c, .35)]; },
  (x, y) => { const e = x % 32 < 1 || y % 32 < 1, k = (Math.floor(x / 32) + Math.floor(y / 32)) % 2, n = fb(x, y, 6, 221); return [mul(k ? [150, 58, 62] : [206, 190, 168], e ? .5 : .72 + n * .35), e ? 0 : .7, .42, 0]; },
  (x, y) => { const r = y % 16, e = x < 5 || x > 58, a = Math.abs(((x + 0) % 64) - 32) * .55, ch = Math.abs(((y + a) % 32) - 8) < 3.5; return e ? [[120, 126, 140], 1, .4, 0] : [ch ? [255, 190, 40] : mul([48, 50, 58], r < 1.5 ? .5 : 1), r < 1.5 ? 0 : .6, .7, ch ? [70, 48, 6] : 0]; },
  (x, y) => { const s = ((x + y) % 32) < 16; return [mul(s ? [250, 190, 30] : [34, 34, 40], .85 + vn(x, y, 8, 231) * .2), .5, .5, 0]; },
  (x, y) => { const n = hsh(x, y, 241), v = vn(x, y, 16, 242); return [mul([140, 26, 40], .7 + n * .2 + v * .25), n, 1, 0]; },
];
export let ATLAS = null;
export function makeAtlas(high) {
  const W = CELL * COLS, H = CELL * ROWS, mk = () => new Uint8ClampedArray(W * H * 4), col = mk(), em = mk(), nr = high && mk(), ro = high && mk();
  P.forEach((f, t) => {
    const px = new Array(ART * ART); for (let y = 0; y < ART; y++) for (let x = 0; x < ART; x++) px[y * ART + x] = f(x, y);
    const ox = (t % COLS) * CELL, oy = Math.floor(t / COLS) * CELL, w = v => ((v % ART) + ART) % ART, g = (x, y) => px[w(y) * ART + w(x)];
    for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
      const X = x - PAD, Y = y - PAD, p = g(X, Y), i = ((oy + y) * W + ox + x) * 4;
      col.set([p[0][0], p[0][1], p[0][2], 255], i); if (p[3]) em.set([p[3][0], p[3][1], p[3][2], 255], i); else em[i + 3] = 255;
      if (high) { const dx = (g(X + 1, Y)[1] - g(X - 1, Y)[1]) * 1.1, dy = (g(X, Y + 1)[1] - g(X, Y - 1)[1]) * 1.1, l = Math.hypot(dx, dy, 1); nr.set([(-dx / l * .5 + .5) * 255, (-dy / l * .5 + .5) * 255, (1 / l * .5 + .5) * 255, 255], i); ro.set([0, p[2] * 255, t === T.goldb || t === T.steel ? 200 : 0, 255], i); }
    }
  });
  const tex = (d, srgb) => { const t = new THREE.DataTexture(new Uint8Array(d.buffer), W, H); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = high ? 8 : 2; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  const map = tex(col, true), emissiveMap = tex(em, true);
  const common = { map, emissiveMap, emissive: 0xffffff, vertexColors: true };
  const mat = high ? new THREE.MeshStandardMaterial({ ...common, emissiveIntensity: 1.5, normalMap: tex(nr), roughnessMap: tex(ro), roughness: 1, metalness: .55, metalnessMap: null, envMapIntensity: .55 }) : new THREE.MeshLambertMaterial({ ...common, emissiveIntensity: 1.1 });
  if (high) mat.metalnessMap = mat.roughnessMap;
  // іконки для інтерфейсу
  const icon = t => { const c = document.createElement('canvas'); c.width = c.height = ART; const g = c.getContext('2d'), im = g.createImageData(ART, ART); for (let y = 0; y < ART; y++) for (let x = 0; x < ART; x++) { const p = P[t](x, ART - 1 - y); im.data.set([p[0][0], p[0][1], p[0][2], 255], (y * ART + x) * 4); } g.putImageData(im, 0, 0); return c.toDataURL(); };
  ATLAS = { mat, icon, T };
  return ATLAS;
}
const uvOf = t => { const cx = t % COLS, cy = Math.floor(t / COLS); return [(cx * CELL + PAD) / (CELL * COLS), (cy * CELL + PAD) / (CELL * ROWS), ART / (CELL * COLS), ART / (CELL * ROWS)]; };

const F = [
  { n: [1, 0, 0], s: 2, c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] }, { n: [-1, 0, 0], s: 2, c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { n: [0, 1, 0], s: 0, c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] }, { n: [0, -1, 0], s: 1, c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { n: [0, 0, 1], s: 2, c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] }, { n: [0, 0, -1], s: 2, c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] }];
const UV = [[0, 0], [1, 0], [1, 1], [0, 1]], AOK = [.42, .62, .82, 1];
for (const f of F) { const a = f.n[0] ? 0 : f.n[1] ? 1 : 2; f.t = [0, 1, 2].filter(i => i !== a); }
export function cubeGeo(b, s = 1) { // окремий кубик із тією ж текстурою
  const pos = [], nor = [], uv = [], col = [], idx = [];
  for (const f of F) { const u = uvOf(FT[b][f.s]), k = pos.length / 3; f.c.forEach((c, i) => { pos.push((c[0] - .5) * s, (c[1] - .5) * s, (c[2] - .5) * s); nor.push(...f.n); uv.push(u[0] + UV[i][0] * u[2], u[1] + UV[i][1] * u[3]); col.push(1, 1, 1); }); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  return geo(pos, nor, uv, col, idx);
}
function geo(pos, nor, uv, col, idx) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g; }
// коробка довільного розміру, текстура повторюється поблоково
export function boxGeo(b, w, h, d) {
  const pos = [], nor = [], uv = [], col = [], idx = [], S = [w, h, d];
  for (const f of F) {
    const u = uvOf(FT[b][f.s]), [a, c] = f.t, na = Math.max(1, Math.round(S[a])), nc = Math.max(1, Math.round(S[c]));
    for (let i = 0; i < na; i++) for (let j = 0; j < nc; j++) { const k = pos.length / 3; f.c.forEach((p, q) => { const v = [...p]; v[a] = (p[a] + i) / na; v[c] = (p[c] + j) / nc; pos.push((v[0] - .5) * w, (v[1] - .5) * h, (v[2] - .5) * d); nor.push(...f.n); uv.push(u[0] + UV[q][0] * u[2], u[1] + UV[q][1] * u[3]); col.push(1, 1, 1); }); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  }
  return geo(pos, nor, uv, col, idx);
}

export class World {
  constructor(X, Y, Z, dark = false) { Object.assign(this, { X, Y, Z, dark }); this.v = new Uint8Array(X * Y * Z); this.p = new Uint8Array(X * Y * Z); this.sky = new Uint8Array(X * Y * Z); this.blk = new Uint8Array(X * Y * Z); this.cool = new Uint8Array(X * Y * Z); this.group = new THREE.Group(); this.chunks = new Map(); this.dirty = new Set(); }
  i(x, y, z) { return x + this.X * (z + this.Z * y); }
  in(x, y, z) { return x >= 0 && y >= 0 && z >= 0 && x < this.X && y < this.Y && z < this.Z; }
  get(x, y, z) { return this.in(x, y, z) ? this.v[this.i(x, y, z)] : 0; }
  solid(x, y, z) { if (x < 0 || z < 0 || x >= this.X || z >= this.Z) return this.walls !== false; if (y < 0 || y >= this.Y) return false; const b = this.v[this.i(x, y, z)]; return b !== 0 && !liquid(b); }
  put(x, y, z, b, prot = 0) { if (!this.in(x, y, z)) return; const i = this.i(x, y, z); this.v[i] = b; this.p[i] = prot; }
  fill(x0, y0, z0, x1, y1, z1, b, prot = 1) { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.put(x, y, z, b, prot); }
  prot(x, y, z) { return !this.in(x, y, z) || this.p[this.i(x, y, z)]; }
  top(x, z) { for (let y = this.Y - 1; y >= 0; y--) if (this.solid(x, y, z)) return y; return 0; }
  light() { this.sky.fill(0); this.blk.fill(0); this.cool.fill(0); this._light(0, 0, 0, this.X - 1, this.Y - 1, this.Z - 1); }
  _light(x0, y0, z0, x1, y1, z1) {
    const { X, Y, Z, v, sky, blk, cool } = this, qs = [], qb = [];
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { // стовпці неба
      let s = 15; for (let y = Y - 1; y > y1; y--) if (isSolid(v[this.i(x, y, z)])) { s = 0; break; }
      for (let y = y1; y >= y0; y--) { const i = this.i(x, y, z), b = v[i]; if (isSolid(b)) s = 0; sky[i] = s; blk[i] = EMIT[b]; cool[i] = COOL[b]; if (s) qs.push(i); if (blk[i]) qb.push(i); }
    }
    const shell = (x, y, z) => { if (this.in(x, y, z)) { const i = this.i(x, y, z); if (sky[i] > 1) qs.push(i); if (blk[i] > 1) qb.push(i); } };
    if (x0 > 0 || y0 > 0 || z0 > 0 || x1 < X - 1 || y1 < Y - 1 || z1 < Z - 1) {
      for (let y = y0; y <= y1; y++) { for (let z = z0; z <= z1; z++) { shell(x0 - 1, y, z); shell(x1 + 1, y, z); } for (let x = x0; x <= x1; x++) { shell(x, y, z0 - 1); shell(x, y, z1 + 1); } }
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { shell(x, y0 - 1, z); shell(x, y1 + 1, z); }
    }
    const XZ = X * Z, run = (q, L, c) => { for (let h = 0; h < q.length; h++) { const i = q[h], l = L[i] - 1; if (l < 1) continue; const x = i % X, z = ((i / X) | 0) % Z, y = (i / XZ) | 0; const t = j => { if (!isSolid(v[j]) && L[j] < l) { L[j] = l; if (c) cool[j] = cool[i]; q.push(j); } }; if (x > 0) t(i - 1); if (x < X - 1) t(i + 1); if (z > 0) t(i - X); if (z < Z - 1) t(i + X); if (y > 0) t(i - XZ); if (y < Y - 1) t(i + XZ); } };
    run(qs, sky, 0); run(qb, blk, 1);
  }
  set(x, y, z, b, prot = 0) { // зміна під час гри
    this.put(x, y, z, b, prot); const r = 15; this._light(Math.max(0, x - r), Math.max(0, y - r), Math.max(0, z - r), Math.min(this.X - 1, x + r), Math.min(this.Y - 1, y + r), Math.min(this.Z - 1, z + r));
    const near = (a, c) => { const k = (a >> 4) + ',' + (c >> 4); if (this.chunks.has(k)) this.dirty.add(k); };
    for (const dx of [-1, 0, 1]) for (const dz of [-1, 0, 1]) { const k = ((x + dx) >> 4) + ',' + ((z + dz) >> 4); if (this.chunks.has(k)) this.mesh(k); }
    for (let a = x - r; a <= x + r + 15; a += 16) for (let c = z - r; c <= z + r + 15; c += 16) near(Math.min(a, x + r), Math.min(c, z + r));
  }
  build() { this.light(); for (let a = 0; a << 4 < this.X; a++) for (let c = 0; c << 4 < this.Z; c++) { const k = a + ',' + c; this.chunks.set(k, null); this.mesh(k); } }
  flush() { for (const k of this.dirty) { this.dirty.delete(k); this.mesh(k); break; } } // по одному чанку за кадр
  mesh(key) {
    this.dirty.delete(key);
    const [a, c] = key.split(',').map(Number), pos = [], nor = [], uv = [], col = [], idx = [], { v, X, Z } = this, XZ = X * Z, m = [1, XZ, X];
    const amb = this.dark ? .035 : .1, at = (x, y, z) => this.in(x, y, z) ? this.i(x, y, z) : -1;
    for (let y = 0; y < this.Y; y++) for (let z = c << 4; z < Math.min(Z, (c + 1) << 4); z++) for (let x = a << 4; x < Math.min(X, (a + 1) << 4); x++) {
      const b = v[x + X * (z + Z * y)]; if (!b) continue; const liq = liquid(b);
      for (const f of F) {
        const nx = x + f.n[0], ny = y + f.n[1], nz = z + f.n[2], ni = at(nx, ny, nz);
        if (ni < 0 ? (ny < 0 || nx < 0 || nz < 0 || nx >= X || nz >= Z) && this.walls !== false : false) continue;
        const nb = ni < 0 ? 0 : v[ni]; if (isSolid(nb) || (liq && nb === b)) continue;
        const u = uvOf(FT[b][f.s]), k = pos.length / 3, ao = [];
        for (let q = 0; q < 4; q++) {
          const p = f.c[q], o1 = [0, 0, 0], o2 = [0, 0, 0]; o1[f.t[0]] = p[f.t[0]] * 2 - 1; o2[f.t[1]] = p[f.t[1]] * 2 - 1;
          const i1 = at(nx + o1[0], ny + o1[1], nz + o1[2]), i2 = at(nx + o2[0], ny + o2[1], nz + o2[2]), i3 = at(nx + o1[0] + o2[0], ny + o1[1] + o2[1], nz + o1[2] + o2[2]);
          const s1 = i1 >= 0 && isSolid(v[i1]), s2 = i2 >= 0 && isSolid(v[i2]), s3 = i3 >= 0 && isSolid(v[i3]), A = s1 && s2 ? 0 : 3 - s1 - s2 - s3; ao.push(A);
          let S = 0, L = 0, C = 0, n = 0; for (const [i, s] of [[ni, false], [i1, s1], [i2, s2], [i3, s3 || (s1 && s2)]]) { if (s) continue; n++; if (i < 0) S += 15; else { S += this.sky[i]; L += this.blk[i]; C += this.cool[i]; } }
          S = Math.pow(S / n / 15, 1.6); L = Math.pow(L / n / 15, 1.5) * 1.5; const cool = C / n > .5, k2 = liq ? 1 : AOK[A], sk = Math.max(amb, S);
          pos.push(x + p[0], y + (liq && p[1] && !(ny < this.Y && v[at(x, y + 1, z)] === b) ? .86 : p[1]), z + p[2]); nor.push(...f.n); uv.push(u[0] + UV[q][0] * u[2], u[1] + UV[q][1] * u[3]);
          col.push(Math.max(sk, L * (cool ? .5 : 1)) * k2, Math.max(sk, L * (cool ? .85 : .74)) * k2, Math.max(sk * (S < amb ? 1.3 : 1), L * (cool ? 1.1 : .44)) * k2);
        }
        if (ao[0] + ao[2] >= ao[1] + ao[3]) idx.push(k, k + 1, k + 2, k, k + 2, k + 3); else idx.push(k + 1, k + 2, k + 3, k + 1, k + 3, k);
      }
    }
    const old = this.chunks.get(key); if (old) { this.group.remove(old); old.geometry.dispose(); }
    if (!idx.length) { this.chunks.set(key, null); return; }
    const M = new THREE.Mesh(geo(pos, nor, uv, col, idx), ATLAS.mat); M.castShadow = M.receiveShadow = true; this.group.add(M); this.chunks.set(key, M);
  }
  ray(o, d, max) { // DDA
    let x = Math.floor(o.x), y = Math.floor(o.y), z = Math.floor(o.z); const s = [Math.sign(d.x), Math.sign(d.y), Math.sign(d.z)], inv = [Math.abs(1 / d.x), Math.abs(1 / d.y), Math.abs(1 / d.z)];
    const f = (p, i, sg) => sg > 0 ? (Math.floor(p) + 1 - p) * inv[i] : sg < 0 ? (p - Math.floor(p)) * inv[i] : Infinity; const t = [f(o.x, 0, s[0]), f(o.y, 1, s[1]), f(o.z, 2, s[2])]; let n = [0, 0, 0], dist = 0;
    for (let k = 0; k < 200; k++) { if (this.in(x, y, z) && isSolid(this.v[this.i(x, y, z)])) return { x, y, z, n, t: dist, b: this.get(x, y, z) }; const a = t[0] < t[1] ? (t[0] < t[2] ? 0 : 2) : (t[1] < t[2] ? 1 : 2); dist = t[a]; if (dist > max) return null; t[a] += inv[a]; n = [0, 0, 0]; n[a] = -s[a]; if (a === 0) x += s[0]; else if (a === 1) y += s[1]; else z += s[2]; }
    return null;
  }
  dispose() { for (const m of this.chunks.values()) m?.geometry.dispose(); }
}
// 3D/2D шум для рельєфу
export function noise(seed) {
  const h = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647) ^ Math.imul(seed, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  return (x, y, z) => { const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z), u = sm(x - a), v = sm(y - b), w = sm(z - c), l = (p, q, t) => p + (q - p) * t; return l(l(l(h(a, b, c), h(a + 1, b, c), u), l(h(a, b + 1, c), h(a + 1, b + 1, c), u), v), l(l(h(a, b, c + 1), h(a + 1, b, c + 1), u), l(h(a, b + 1, c + 1), h(a + 1, b + 1, c + 1), u), v), w); };
}
export function rng(s) { return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
