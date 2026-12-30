import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { World, B, INFO, ATLAS, makeAtlas, cubeGeo, isSolid } from './world.js';
import { V, M, box, human, tool, glow, bind } from './ents.js';
import { sfx, setMood } from './audio.js';
import { ui } from './ui.js';

const ITEMS = { wood: B.LOG, plank: B.PLANK, stone: B.STONE, dirt: B.DIRT, coal: B.COAL, iron: B.IRON, gold: B.GOLD, lamp: B.LAMP };
export const ITEM_NAMES = { wood: 'Колода', plank: 'Дошки', stone: 'Камінь', dirt: 'Земля', coal: 'Вугілля', iron: 'Залізна руда', gold: 'Золота руда', lamp: 'Ліхтар' };
const PLACE = ['plank', 'stone', 'lamp', 'dirt'];
export const RECIPES = [
  { id: 'plank', name: 'Дошки ×4', cost: { wood: 1 }, give: { plank: 4 } },
  { id: 'pick1', name: "Дерев'яна кирка", cost: { wood: 2 }, tier: 1, about: 'Довбає камінь і вугілля' },
  { id: 'pick2', name: "Кам'яна кирка", cost: { wood: 1, stone: 6 }, tier: 2, about: 'Довбає залізо й золото' },
  { id: 'pick3', name: 'Залізна кирка', cost: { wood: 1, iron: 6, coal: 3 }, tier: 3, about: 'Довбає рунний камінь' },
  { id: 'sword', name: 'Золотий меч', cost: { gold: 4, iron: 2 }, sword: 1, about: 'Утричі сильніший удар' },
  { id: 'lamp', name: 'Ліхтарі ×3', cost: { coal: 1, plank: 1 }, give: { lamp: 3 } },
];
const G = {
  time: 0, ents: [], hooks: [], shake: 0, deaths: 0, playing: false, paused: true, parts: [], sens: 1, high: true, items: ITEMS,
  cam: { yaw: 0, pitch: -.25, dist: 5, want: 5 }, input: { x: 0, z: 0, jump: false, hit: false, place: false, use: false },
  add(e) { this.ents.push(e); if (e.mesh) this.root.add(e.mesh); return e; },
  remove(e) { e.dead = true; const i = this.ents.indexOf(e); if (i >= 0) this.ents.splice(i, 1); if (e.mesh) this.root.remove(e.mesh); },
};
bind(G); export default G;

G.init = (canvas, quality) => {
  G.high = quality === 'high';
  const r = G.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); G.pr = Math.min(devicePixelRatio || 1, G.high ? 1.75 : 1.5); r.setPixelRatio(G.pr);
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
  G.scene = new THREE.Scene(); G.camera = new THREE.PerspectiveCamera(68, 1, .08, 420); makeAtlas(G.high);
  G.hemi = new THREE.HemisphereLight(0xbfd8ff, 0x40404a, 1); G.sun = new THREE.DirectionalLight(0xffffff, 2); G.sun.castShadow = true; const s = G.sun.shadow; s.mapSize.setScalar(G.high ? 2048 : 1024); const k = G.high ? 30 : 22; Object.assign(s.camera, { left: -k, right: k, top: k, bottom: -k, near: 1, far: 160 }); s.bias = -.0006; s.normalBias = .05;
  G.torch = new THREE.PointLight(0xffc98a, 0, 13, 1.6); G.scene.add(G.hemi, G.sun, G.sun.target, G.torch); G.root = new THREE.Group(); G.scene.add(G.root);
  sky(); snow();
  if (G.high) { const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); G.comp = new EffectComposer(r, rt); G.comp.addPass(new RenderPass(G.scene, G.camera)); G.comp.addPass(new UnrealBloomPass(new THREE.Vector2(4, 4), .42, .55, .92)); G.comp.addPass(new OutputPass()); }
  G.sel = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.01, 1.01, 1.01)), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .7 })); G.scene.add(G.sel); G.sel.visible = false;
  G.ghost = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.02, 1.02), new THREE.MeshBasicMaterial({ color: 0x7dffb0, transparent: true, opacity: .22, depthWrite: false })); G.scene.add(G.ghost); G.ghost.visible = false;
  const pg = new THREE.BoxGeometry(.13, .13, .13); G.pm = new THREE.InstancedMesh(pg, new THREE.MeshBasicMaterial({ color: 0xffffff }), 400); G.pm.frustumCulled = false; G.pm.count = 0; G.pm.setColorAt(0, new THREE.Color(1, 1, 1)); G.scene.add(G.pm);
  G.beam = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, 60, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd86b, transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); G.scene.add(G.beam); G.beam.visible = false;
  G.p = makePlayer(); G.resize(); addEventListener('resize', G.resize); addEventListener('orientationchange', () => { for (const t of [100, 400, 900]) setTimeout(G.resize, t); });
  canvas.addEventListener('webglcontextrestored', () => setTimeout(() => { if (G.level) G.setSky(G.skyNow); G.resize(); }, 0));
};
G.resize = () => { const w = innerWidth, h = innerHeight; G.r.setSize(w, h, false); G.camera.aspect = w / h; G.camera.fov = w < h ? 82 : 68; G.camera.updateProjectionMatrix(); if (G.comp) { G.comp.setPixelRatio(G.pr); G.comp.setSize(w, h); } };

function sky() {
  G.skyU = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, bot: { value: new THREE.Color() }, sun: { value: V(0, 1, 0) }, sunC: { value: new THREE.Color() }, t: { value: 0 }, au: { value: 1 }, st: { value: 1 } };
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: G.skyU, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 d;uniform vec3 top,mid,bot,sun,sunC;uniform float t,au,st;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float f4(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n(p);p*=2.03;a*=.5;}return s;}
void main(){vec3 r=normalize(d);float y=r.y;vec3 c=y>0.?mix(mid,top,pow(clamp(y,0.,1.),.55)):mix(mid,bot,clamp(-y*2.5,0.,1.));
 if(st>0.&&y>0.){vec3 q=abs(r);vec2 g=(q.x>q.z&&q.x>q.y?r.yz/r.x:q.y>q.z?r.xz/r.y:r.xy/r.z)*70.;vec2 id=floor(g);float s=h(id);vec2 o=fract(g)-.5;float b=smoothstep(.12,.0,length(o))*step(.965,s);c+=b*st*(.6+.4*sin(t*2.+s*300.))*smoothstep(0.,.25,y);}
 if(au>0.&&y>.04){vec2 p=r.xz/(y+.22);float w=f4(p*1.1+vec2(t*.02,0.));float b=0.;for(int i=0;i<3;i++){float k=float(i);float l=p.y*.9+sin(p.x*1.3+k*2.+t*.07)*.5+(w-.5)*1.7-k*.85+.5;b+=smoothstep(.34,0.,abs(l))*(.45+.55*n(vec2(p.x*7.+k*9.,t*.35)));}
  vec3 a=mix(vec3(.08,.95,.5),vec3(.5,.2,.95),clamp(y*1.5+w*.5-.4,0.,1.));c+=a*b*au*.5*smoothstep(.04,.3,y)*smoothstep(1.,.6,y);}
 float cl=f4(r.xz/(abs(y)+.15)*1.6+t*.01);c=mix(c,mid*1.25+sunC*.12,smoothstep(.55,.85,cl)*.45*smoothstep(0.,.2,abs(y)));
 float s=max(dot(r,sun),0.);c+=sunC*(pow(s,900.)*3.+pow(s,40.)*.25+pow(s,6.)*.12);gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` });
  G.sky = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 20), m); G.sky.frustumCulled = false; G.sky.renderOrder = -1; G.scene.add(G.sky);
}
function snow() { const n = 1100, a = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) a[i] = Math.random() * 40; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); G.snow = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: V() }, s: { value: 1 } }, vertexShader: 'uniform float t,s;uniform vec3 c;varying float a;void main(){vec3 p=position;p.y-=t*(2.2+fract(p.x*7.)*1.6);p.x+=sin(t*.7+p.z)*.8+t*.6;p=mod(p-c,40.)-20.;float l=length(p);a=smoothstep(20.,12.,l)*smoothstep(.6,2.5,l);vec4 m=viewMatrix*vec4(p+c,1.);gl_Position=projectionMatrix*m;gl_PointSize=s*(2.+fract(position.z*3.)*3.)*14./-m.z;}', fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(.95,.98,1.,a*.85*smoothstep(.5,.15,d));}' })); G.snow.frustumCulled = false; G.scene.add(G.snow); }

// ---------- фізика ----------
const EPS = 1e-4;
G.boxHit = (x, y, z, r, h) => { // чи перетинає тверде
  for (let a = Math.floor(x - r); a <= Math.floor(x + r - EPS); a++) for (let b = Math.floor(y + EPS); b <= Math.floor(y + h - EPS); b++) for (let c = Math.floor(z - r); c <= Math.floor(z + r - EPS); c++) if (G.world.solid(a, b, c)) return true; return false;
};
G.moveBox = (p, v, r, h, dt) => { let g = false; p.x += v.x * dt; if (G.boxHit(p.x, p.y, p.z, r, h)) { p.x -= v.x * dt; v.x = 0; } p.z += v.z * dt; if (G.boxHit(p.x, p.y, p.z, r, h)) { p.z -= v.z * dt; v.z = 0; } p.y += v.y * dt; if (G.boxHit(p.x, p.y, p.z, r, h)) { if (v.y < 0) { g = true; p.y = Math.ceil(p.y - EPS); if (G.boxHit(p.x, p.y, p.z, r, h)) p.y -= v.y * dt; } else p.y -= v.y * dt; v.y = 0; } return g; };

function makePlayer() {
  const H = human({ top: 0x1f8f63, stripe: 0xffd24a, pants: 0x2b2f36, scarf: 0xff9d2e, phones: true, skin: 0xf1c39d, hair: 0x5a3a22 }); G.scene.add(H.g);
  const R = .3, HT = 1.78;
  const p = {
    H, pos: V(), v: V(), hp: 5, inv: 0, ground: false, ge: null, coy: 0, buf: 0, face: 0, ph: 0, swing: 0, tier: 0, sword: 0, items: {}, slot: 0, digT: 0, dig: null, stuck: 0, regen: 0,
    mid() { return V(this.pos.x, this.pos.y + .9, this.pos.z); }, eye() { return V(this.pos.x, this.pos.y + 1.6, this.pos.z); },
    hand() { H.hand.clear(); if (G.level?.throwMode) { const m = box(.24, .24, .24, M(0xffffff, { roughness: 1 })); H.hand.add(m); } else if (this.sword && !G.level?.canDig) H.hand.add(tool('sword', 4)); else if (this.tier) H.hand.add(tool('pick', this.tier)); },
    give(k, n = 1) { this.items[k] = (this.items[k] || 0) + n; ui.inv(); },
    damage(n, from) { if (this.inv > 0 || this.dead) return; this.hp -= n; this.inv = 1.1; this.regen = 0; G.shake = .35; sfx('hurt'); ui.hurt(); ui.hp(); if (from) { const k = V().subVectors(this.pos, from).setY(0).normalize(); this.v.x = k.x * 9; this.v.z = k.z * 9; this.v.y = 6; this.kb = .22; } if (this.hp <= 0) this.die('Тебе здолали'); },
    die(why) { if (this.dead) return; this.dead = 1.1; G.deaths++; sfx('die'); G.burst(this.mid(), 0x7fc4ff, 40, 6); H.g.visible = false; ui.death(why); },
    respawn() { this.dead = 0; this.hp = 5; this.inv = 1.5; this.v.set(0, 0, 0); this.ge = null; this.pos.copy(G.cp.pos); G.cam.yaw = G.cp.yaw; H.g.visible = true; this.fall = this.pos.y; ui.hp(); G.level.onRespawn?.(); },
    solids() { const o = []; for (const e of G.ents) if (e.solid && Math.abs(e.pos.x - this.pos.x) < e.half.x + 3 && Math.abs(e.pos.z - this.pos.z) < e.half.z + 3 && Math.abs(e.pos.y - this.pos.y) < e.half.y + 5) o.push(e); return o; },
    ov(e, x = this.pos.x, y = this.pos.y, z = this.pos.z) { return Math.abs(x - e.pos.x) < e.half.x + R - EPS && Math.abs(z - e.pos.z) < e.half.z + R - EPS && y < e.pos.y + e.half.y - EPS && y + HT > e.pos.y - e.half.y + EPS; },
    step(dt) {
      if (this.dead) { this.dead -= dt; if (this.dead <= 0) this.respawn(); return; }
      const I = G.input, L = G.level, S = this.solids(); this.inv = Math.max(0, this.inv - dt); this.kb = Math.max(0, (this.kb || 0) - dt);
      if (this.ge && !this.ge.dead && this.ge.solid && this.ge.last) { const e = this.ge, dx = e.pos.x - e.last.x, dy = e.pos.y - e.last.y, dz = e.pos.z - e.last.z; this.pos.x += dx; this.pos.z += dz; if (G.boxHit(this.pos.x, this.pos.y + .02, this.pos.z, R, HT - .05)) { this.pos.x -= dx; this.pos.z -= dz; } this.pos.y += dy; }
      for (const e of S) if (this.ov(e)) { // рухомий об'єкт штовхає гравця
        const top = e.pos.y + e.half.y - this.pos.y, px = e.half.x + R - Math.abs(this.pos.x - e.pos.x), pz = e.half.z + R - Math.abs(this.pos.z - e.pos.z);
        if (e.crush && this.pos.y < e.pos.y) { this.die('Притисло пресом'); return; }
        if (top < .55) this.pos.y += top; else if (px < pz) this.pos.x += Math.sign(this.pos.x - e.pos.x || 1) * px; else this.pos.z += Math.sign(this.pos.z - e.pos.z || 1) * pz;
      }
      let ix = I.x, iz = I.z; const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; } if (G.locked) ix = iz = 0;
      const sy = Math.sin(G.cam.yaw), cy = Math.cos(G.cam.yaw), wx = cy * ix + sy * iz, wz = -sy * ix + cy * iz, SP = 6;
      const under = this.ground ? G.world.get(Math.floor(this.pos.x), Math.floor(this.pos.y - .1), Math.floor(this.pos.z)) : 0, ice = under === B.ICE || this.ge?.ice;
      const acc = this.kb ? 0 : this.ground ? (ice ? 11 : 70) : 32, bx = this.belt?.x || 0, bz = this.belt?.z || 0; this.belt = null;
      const tx = wx * SP + bx, tz = wz * SP + bz, ddx = tx - this.v.x, ddz = tz - this.v.z, dl = Math.hypot(ddx, ddz), mv = Math.min(dl, acc * dt); if (dl > 0) { this.v.x += ddx / dl * mv; this.v.z += ddz / dl * mv; }
      this.coy = this.ground ? .11 : this.coy - dt; this.buf = I.jump && !this.jHeld ? .13 : this.buf - dt; this.jHeld = I.jump;
      if (this.buf > 0 && this.coy > 0 && !G.locked) { this.v.y = 8.6; this.coy = this.buf = 0; this.ground = false; this.ge = null; sfx('jump'); }
      this.v.y = Math.max(-38, this.v.y - 24 * dt);
      // осі
      const free = (x, y, z) => { if (G.boxHit(x, y, z, R, HT)) return false; for (const e of S) if (e.solid && this.ov(e, x, y, z)) { this.bump = e; return false; } return true; };
      this.bump = null; let blocked = false; const P = this.pos;
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(this.v.x), Math.abs(this.v.y), Math.abs(this.v.z)) * dt / .4)), h = dt / n, was = this.ground; this.ground = false;
      for (let k = 0; k < n; k++) {
        if (free(P.x + this.v.x * h, P.y, P.z)) P.x += this.v.x * h; else { blocked = blocked || Math.abs(this.v.x) > .5; if (this.bump) this.bumpX = Math.sign(this.v.x); this.v.x = 0; }
        if (free(P.x, P.y, P.z + this.v.z * h)) P.z += this.v.z * h; else { blocked = blocked || Math.abs(this.v.z) > .5; this.v.z = 0; }
        const dy = this.v.y * h, bb = this.bump; if (free(P.x, P.y + dy, P.z)) P.y += dy; else if (this.v.y <= 0) {
          let y = -1e9; for (let a = Math.floor(P.x - R); a <= Math.floor(P.x + R - EPS); a++) for (let c = Math.floor(P.z - R); c <= Math.floor(P.z + R - EPS); c++) { const b = Math.floor(P.y + dy + EPS); if (G.world.solid(a, b, c)) y = Math.max(y, b + 1); }
          let g = null; for (const e of S) if (e.solid && this.ov(e, P.x, P.y + dy, P.z)) { const t = e.pos.y + e.half.y; if (t > y) { y = t; g = e; } } if (y - P.y < .6) P.y = y; this.land(); this.v.y = 0; this.ground = true; this.ge = g; g?.onStep?.();
        } else this.v.y = 0; this.bump = bb;
      }
      if (!this.ground) this.ge = null;
      if (blocked && G.auto && this.ground && il > .4 && !this.bump) { const a = P.x + wx * .55, c = P.z + wz * .55; if (G.world.solid(Math.floor(a), Math.floor(P.y + .1), Math.floor(c)) && !G.world.solid(Math.floor(a), Math.floor(P.y + 1.1), Math.floor(c)) && !G.world.solid(Math.floor(a), Math.floor(P.y + 2.1), Math.floor(c))) this.buf = .1; }
      if (!this.ground && this.v.y < 0) this.fall = Math.max(this.fall ?? P.y, P.y); else if (this.v.y > 0) this.fall = P.y;
      const bl = G.world.get(Math.floor(P.x), Math.floor(P.y + .3), Math.floor(P.z)); if (bl === B.LAVA) this.die('Гаряче!'); else if (bl === B.WATER) this.die('Крижана вода!'); else if (bl === B.CHOC) this.die('Розтопило в шоколаді'); else if (P.y < (L.killY ?? -8)) this.die('Довгий політ униз');
      // анімація
      const sp = Math.hypot(this.v.x - bx, this.v.z - bz); if (il > .1 && !G.locked) this.face = Math.atan2(wx, wz); let df = this.face - H.g.rotation.y; df = Math.atan2(Math.sin(df), Math.cos(df)); H.g.rotation.y += df * Math.min(1, dt * 14); H.g.position.copy(P);
      const pp = this.ph; this.ph += sp * dt * 2.1; H.walk(this.ph, this.ground ? Math.min(.85, sp * .16) : .5); if (!this.ground) { H.aL.rotation.x = -2.4; H.lL.rotation.x = -.5; H.lR.rotation.x = .4; } if (this.ground && sp > 1 && Math.floor(pp / Math.PI) !== Math.floor(this.ph / Math.PI)) sfx('step');
      H.body.position.y = 1 + (this.ground ? Math.abs(Math.cos(this.ph)) * .03 * Math.min(1, sp) : 0) + Math.sin(G.time * 2) * .006; H.g.visible = G.cam.dist > 1.1 && !(this.inv > 0 && Math.floor(G.time * 14) % 2);
      this.swing = Math.max(0, this.swing - dt * 4.5); if (this.swing > 0) H.aR.rotation.x = -1.9 + Math.sin(this.swing * Math.PI) * 1.4;
      this.regen += dt; if (this.hp < 5 && this.regen > 7) { this.hp++; this.regen = 4; ui.hp(); }
      this.act(dt);
    },
    land() { if (this.ground || this.v.y > -4) return; const d = (this.fall ?? this.pos.y) - this.pos.y; sfx('land'); if (this.v.y < -9) G.burst(this.pos, 0xdfeaff, 8, 2.5); if (d > 9 && G.level.fallDamage) { this.inv = 0; this.damage(d > 14 ? 3 : 1); } this.fall = this.pos.y; },
    act(dt) {
      const I = G.input, L = G.level; if (G.locked) { G.sel.visible = G.ghost.visible = false; this.dig = null; ui.dig(0); return; }
      // взаємодія
      const f = G.fwd(); let best = null, bs = 1e9; for (const e of G.ents) if (e.use && !e.off) { const d = V().subVectors(e.aim || e.pos, this.eye()), l = d.length(); if (l > (e.reach || 3.4)) continue; const s = Math.acos(Math.max(-1, Math.min(1, d.dot(f) / l))) * 3 + l * .6; if (s < bs) { bs = s; best = e; } } G.target = best; ui.prompt(best ? (typeof best.prompt === 'function' ? best.prompt() : best.prompt) : '');
      if (I.use && !this.uHeld && best) best.use(); this.uHeld = I.use;
      this.cool = Math.max(0, (this.cool || 0) - dt);
      if (L.throwMode) { if (I.hit && this.cool <= 0) { this.cool = .3; this.swing = 1; this.face = G.cam.yaw + Math.PI; G.throwBall(); } G.sel.visible = G.ghost.visible = false; return; }
      let foe = null, fd = 3.4; for (const e of G.ents) if (e.enemy) { const d = V().subVectors(e.pos, this.pos), l = d.length() - e.r, a = Math.abs(Math.atan2(Math.sin(Math.atan2(d.x, d.z) - G.cam.yaw - Math.PI), Math.cos(Math.atan2(d.x, d.z) - G.cam.yaw - Math.PI))); if (l < fd && (a < 1.1 || l < 1)) { fd = l; foe = e; } }
      if (I.hit && foe && this.cool <= 0) { this.cool = .36; this.swing = 1; this.face = G.cam.yaw + Math.PI; foe.hit(this.sword ? 3 : this.tier > 2 ? 1.5 : 1, this.pos); this.dig = null; }
      if (I.hit && this.swing <= .1) this.swing = 1;
      // копання
      let t = null; if (L.canDig) { const o = V().copy(G.camera.position), d = f; const off = V().subVectors(this.eye(), o).dot(d); o.addScaledVector(d, Math.max(0, off - .4)); t = G.world.ray(o, d, 5.2); if (t && V(t.x + .5, t.y + .5, t.z + .5).distanceTo(this.eye()) > 5.4) t = null; }
      G.sel.visible = !!t; if (t) { G.sel.position.set(t.x + .5, t.y + .5, t.z + .5); const i = INFO[t.b], bad = G.world.prot(t.x, t.y, t.z) || !i || (i.tier || 0) > this.tier; G.sel.material.color.set(bad ? 0xff6b6b : 0xffffff); }
      if (I.hit && t && !foe) {
        const k = t.x + ',' + t.y + ',' + t.z, i = INFO[t.b]; if (G.world.prot(t.x, t.y, t.z) || !i) { if (!this.nag || G.time - this.nag > 3) { this.nag = G.time; ui.toast('Цей блок захищений магією'); } this.dig = null; ui.dig(0); }
        else if ((i.tier || 0) > this.tier) { if (!this.nag || G.time - this.nag > 3) { this.nag = G.time; ui.toast('Потрібна міцніша кирка: ' + ["", "дерев'яна", "кам'яна", 'залізна'][i.tier]); } this.dig = null; ui.dig(0); }
        else { if (this.dig !== k) { this.dig = k; this.digT = 0; this.tk = 0; } this.digT += dt * [1, 1.9, 3.2, 5.5][this.tier]; this.tk -= dt; if (this.tk <= 0) { this.tk = .22; sfx('dig'); G.burst(V(t.x + .5 + t.n[0] * .55, t.y + .5 + t.n[1] * .55, t.z + .5 + t.n[2] * .55), G.tint(t.b), 4, 2); } ui.dig(this.digT / i.hard);
          if (this.digT >= i.hard) { G.world.set(t.x, t.y, t.z, 0); sfx('brk'); G.burst(V(t.x + .5, t.y + .5, t.z + .5), G.tint(t.b), 14, 3); if (i.drop) { this.give(i.drop); sfx('pick'); ui.float('+1 ' + ITEM_NAMES[i.drop]); } this.dig = null; ui.dig(0); G.level.onDig?.(t); } }
      } else { this.dig = null; ui.dig(0); }
      // будівництво
      G.ghost.visible = false; if (L.canDig) { const it = this.placing(); if (it) { const c = this.placeCell(t); if (c) { G.ghost.visible = true; G.ghost.position.set(c[0] + .5, c[1] + .5, c[2] + .5); if (I.place && this.cool <= 0) { this.cool = .2; G.world.set(...c, ITEMS[it]); this.items[it]--; sfx('place'); this.swing = 1; ui.inv(); G.level.onPlace?.(c); } } } else if (I.place && !this.pHeld) ui.toast('Немає блоків для будівництва'); this.pHeld = I.place; }
    },
    placing() { const k = PLACE[this.slot]; if (this.items[k] > 0) return k; const i = PLACE.findIndex(q => this.items[q] > 0); if (i < 0) return null; this.slot = i; ui.inv(); return PLACE[i]; },
    placeCell(t) {
      const w = G.world, P = this.pos, hits = (x, y, z) => x + 1 > P.x - R && x < P.x + R && z + 1 > P.z - R && z < P.z + R && y + 1 > P.y && y < P.y + HT, nb = (x, y, z) => w.solid(x + 1, y, z) || w.solid(x - 1, y, z) || w.solid(x, y + 1, z) || w.solid(x, y - 1, z) || w.solid(x, y, z + 1) || w.solid(x, y, z - 1), ok = (x, y, z) => w.in(x, y, z) && y < w.Y - 1 && !isSolid(w.get(x, y, z)) && !hits(x, y, z) && nb(x, y, z) && !G.noBuild?.(x, y, z);
      if (this.ground) { const fx = -Math.sin(G.cam.yaw), fz = -Math.cos(G.cam.yaw), y = Math.floor(P.y - .5); if (G.cam.pitch < .35) for (const d of [.55, .95, 1.3]) { const x = Math.floor(P.x + fx * d), z = Math.floor(P.z + fz * d); if (!w.solid(x, y, z)) { let deep = !w.solid(x, y - 1, z); if (deep && ok(x, y, z)) return [x, y, z]; break; } } } // міст під ногами
      else if (G.input.place && this.v.y < 3) { const x = Math.floor(P.x), z = Math.floor(P.z), y = Math.floor(P.y - 1.02); if (ok(x, y, z)) return [x, y, z]; } // стовп під собою
      if (t) { const c = [t.x + t.n[0], t.y + t.n[1], t.z + t.n[2]]; if (ok(...c)) return c; } return null;
    },
  }; return p;
}
const TINT = { [B.SNOW]: 0xeaf3ff, [B.DIRT]: 0x7a563a, [B.STONE]: 0x7f848f, [B.LOG]: 0x7a5434, [B.PLANK]: 0xb88652, [B.LEAF]: 0x2f6e48, [B.ICE]: 0x9fd4f5, [B.COAL]: 0x2a2a30, [B.IRON]: 0xd99a72, [B.GOLD]: 0xffcb3c, [B.LAMP]: 0xffcf7a, [B.RUNE]: 0xa45cff, [B.PACK]: 0xeaf3ff }; G.tint = b => TINT[b] || 0x8a8f9c;
G.craft = id => { const r = RECIPES.find(q => q.id === id), p = G.p; if (!G.canCraft(r)) return false; for (const k in r.cost) p.items[k] -= r.cost[k]; for (const k in r.give || {}) p.items[k] = (p.items[k] || 0) + r.give[k]; if (r.tier) p.tier = Math.max(p.tier, r.tier); if (r.sword) p.sword = 1; p.hand(); sfx('craft'); ui.inv(); ui.toast('Готово: ' + r.name); return true; };
G.canCraft = r => !(r.tier && G.p.tier >= r.tier) && !(r.sword && G.p.sword) && Object.entries(r.cost).every(([k, n]) => (G.p.items[k] || 0) >= n);
G.fwd = () => { const { yaw, pitch } = G.cam, c = Math.cos(pitch); return V(-Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c); };
G.toast = t => ui.toast(t);
G.burst = (p, c, n = 12, s = 4) => { const col = new THREE.Color(c); for (let i = 0; i < n && G.parts.length < 400; i++) G.parts.push({ p: V(p.x, p.y, p.z), v: V((Math.random() - .5) * s * 2, Math.random() * s, (Math.random() - .5) * s * 2), l: .5 + Math.random() * .6, c: col, s: .6 + Math.random() }); };
G.setCheckpoint = (idx, pos, yaw) => { G.cp = { idx, pos, yaw }; if (idx && G.level.resume) G.onCheckpoint?.(idx); };
G.throwBall = () => {
  const f = G.fwd(), o = V().copy(G.camera.position), from = G.p.eye().add(V(0, -.1, 0)); let aim = V().copy(o).addScaledVector(f, 40); const h = G.world.ray(o, f, 60); if (h && h.t > 6) aim = V().copy(o).addScaledVector(f, h.t);
  const T = G.ents.filter(e => e.shootable && !e.off); let b = null, ba = G.auto ? .3 : .14; for (const e of T) { const a = V().subVectors(e.aimPos(), o).angleTo(f); if (a < ba) { ba = a; b = e; } } if (b) aim = b.aimPos();
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(.17, 1), M(0xffffff, { glow: .5 })); m.position.copy(from); const v = V().subVectors(aim, from), d = v.length(); v.normalize().multiplyScalar(26); v.y += Math.min(3, d * .16); sfx('throw');
  G.add({ mesh: m, pos: m.position, life: 2.5, update(dt) { v.y -= 9 * dt; this.pos.addScaledVector(v, dt); this.life -= dt; for (const e of G.ents) if ((e.shootable || e.enemy) && !e.off) { const c = e.aimPos ? e.aimPos() : V(e.pos.x, e.pos.y + e.h / 2, e.pos.z); if (c.distanceTo(this.pos) < (e.hr || e.r + .3)) { e.shootable ? e.shot() : e.hit(2, G.p.pos); G.burst(this.pos, 0xffffff, 10, 3); G.remove(this); return; } } if (this.life < 0 || G.world.solid(Math.floor(this.pos.x), Math.floor(this.pos.y), Math.floor(this.pos.z))) { G.burst(this.pos, 0xffffff, 6, 2); G.remove(this); } } });
};

// ---------- рівні ----------
G.load = (L, cpIdx = 0) => {
  for (const e of [...G.ents]) G.remove(e); if (G.world) { G.root.remove(G.world.group); G.world.dispose(); } G.hooks = []; G.parts = []; G.cp = null; G.time = 0; G.level = L; G.locked = false; G.noBuild = null; G.shake = 0;
  const w = G.world = new World(...L.size, L.dark); w.walls = L.walls; L.build(w); const p = G.p; p.items = { ...(L.items || {}) }; p.tier = L.tier || 0; p.sword = L.sword || 0; p.slot = 0; p.dead = 0; p.hp = 5; p.ge = null; p.v.set(0, 0, 0);
  G.setSky(L.sky); w.build(); G.root.add(w.group); L.stage = 0; L.stages.forEach(s => s.t0 = null); L.start(w); const c = cpIdx && G.ents.find(e => e.idx === cpIdx); const s = c ? { idx: cpIdx, pos: V(c.pos.x, c.pos.y + .05, c.pos.z), yaw: L.cpYaw ?? L.spawn[3] } : { idx: 0, pos: V(...L.spawn), yaw: L.spawn[3] }; G.cp = s; p.respawn(); p.inv = 0; G.cam.pitch = -.22; p.face = p.H.g.rotation.y = s.yaw + Math.PI; p.hand(); if (cpIdx) L.onResume?.(cpIdx);
  G.torch.intensity = L.torch || 0; setMood(L.mood || 'calm'); ui.level(L); ui.inv(); ui.hp(); G.nextStage(true);
};
G.setSky = s => { G.skyNow = s; const U = G.skyU; U.top.value.set(s.top); U.mid.value.set(s.mid); U.bot.value.set(s.bot ?? s.mid); U.sun.value.set(...s.dir).normalize(); U.sunC.value.set(s.sun); U.au.value = s.aurora ?? 0; U.st.value = s.stars ?? 0; G.scene.fog = new THREE.Fog(s.fog ?? s.mid, s.near ?? 30, s.far ?? 130); G.hemi.color.set(s.hemi ?? 0xbfd8ff); G.hemi.groundColor.set(s.ground ?? 0x50525e); G.hemi.intensity = s.amb ?? 1; G.sun.color.set(s.light ?? 0xffffff); G.sun.intensity = s.pow ?? 2; G.sun.visible = (s.pow ?? 2) > 0; G.sunDir = V(...s.dir).normalize(); G.snow.visible = s.snow !== false; G.r.toneMappingExposure = s.exp ?? 1.12;
  if (G.high) { const pm = new THREE.PMREMGenerator(G.r), sc = new THREE.Scene(), old = G.scene.environment; G.sky.parent.remove(G.sky); sc.add(G.sky); const rt = pm.fromScene(sc, 0, .1, 200); G.scene.add(G.sky); G.scene.environment = rt.texture; G.scene.environmentIntensity = s.env ?? .5; G.envRT?.dispose(); G.envRT = rt; pm.dispose(); } };
G.nextStage = first => { const L = G.level; if (!first) { L.stage++; sfx('good'); } const s = L.stages[L.stage]; if (s) { s.t0 = G.time; s.enter?.(); ui.goal(s.text, L.stage, L.stages.length); } else ui.goal(''); };
G.stage = () => G.level?.stages[G.level.stage];
G.sim = dt => { // один крок логіки
  G.time += dt; for (const e of G.ents) if (e.solid) (e.last ||= V()).copy(e.pos); for (const e of [...G.ents]) if (!e.dead) e.update?.(dt); G.p.step(dt); G.level.update?.(dt); const s = G.stage(); if (s?.done && !G.p.dead && s.done()) G.nextStage();
};
let fpsT = 0, fpsN = 0, low = 0, was = 0;
G.frame = dt => {
  if (!G.level) return; if (!G.paused) { const d = Math.min(dt, .12), n = Math.ceil(d * 60 - .02), h = d / n; for (let i = 0; i < n && !G.paused; i++) G.sim(h); } G.world.flush(); G.view(dt); if (G.comp && G.high) G.comp.render(); else G.r.render(G.scene, G.camera);
  if (!G.paused && !G.fixedQ) { fpsT += dt; fpsN++; if (fpsT > 2.5) { const f = fpsN / fpsT; fpsT = fpsN = 0; if (f < 36 && ++low >= 2) { low = 0; if (was && f > 26 && f < was * 1.1) G.fixedQ = true; else { was = f; G.degrade(); } } else if (f > 45) low = 0; } }
};
G.degrade = () => { if (G.pr > 1.01) { G.pr = Math.max(1, G.pr - .35); G.r.setPixelRatio(G.pr); G.resize(); } else if (G.comp) { G.comp = null; } else if (G.r.shadowMap.enabled) { G.r.shadowMap.enabled = false; G.sun.castShadow = false; ATLAS.mat.needsUpdate = true; G.scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; }); } else if (G.pr > .65) { G.pr = .65; G.r.setPixelRatio(G.pr); G.resize(); } };
const dm = new THREE.Object3D();
G.view = dt => {
  const c = G.cam, p = G.p; G.skyU.t.value = G.snow.material.uniforms.t.value += dt; const piv = p.eye().add(V(0, .15, 0)); if (G.cine) { G.cine(dt); } else {
    (G.piv ||= V().copy(piv)); if (G.piv.distanceTo(piv) > 6) G.piv.copy(piv); G.piv.x = piv.x; G.piv.z = piv.z; G.piv.y += (piv.y - G.piv.y) * Math.min(1, dt * 16);
    const f = G.fwd(), r = V(Math.cos(c.yaw), 0, -Math.sin(c.yaw)), side = c.want < 1 ? 0 : .55; let s = side; const hs = G.world.ray(G.piv, r, side + .25); if (hs) s = Math.max(0, hs.t - .25); const o = V().copy(G.piv).addScaledVector(r, s), b = V().copy(f).negate(), h = G.world.ray(o, b, c.want + .3); let d = c.want; if (h) d = Math.max(.05, h.t - .3); const up = V().crossVectors(r, f); for (const [a, q] of [[.28, .16], [-.28, .16], [.28, -.16], [-.28, -.16]]) { const h2 = G.world.ray(V().copy(o).addScaledVector(r, a).addScaledVector(up, q), b, d + .1); if (h2 && h2.t > .02) d = Math.min(d, Math.max(.05, h2.t - .12)); }
    for (const e of G.ents) if (e.solid && !e.noCam) { const bx = new THREE.Box3(V().subVectors(e.pos, e.half), V().addVectors(e.pos, e.half)), hit = new THREE.Ray(o, b).intersectBox(bx, V()); if (hit) d = Math.max(.05, Math.min(d, hit.distanceTo(o) - .3)); }
    c.dist = d < c.dist ? d : c.dist + (d - c.dist) * Math.min(1, dt * 7); G.camera.position.copy(o).addScaledVector(b, c.dist); if (G.shake > 0) { G.shake = Math.max(0, G.shake - dt); const k = G.shake * .25; G.camera.position.x += (Math.random() - .5) * k; G.camera.position.y += (Math.random() - .5) * k; } G.camera.lookAt(V().copy(G.camera.position).add(f));
  }
  G.sky.position.copy(G.camera.position); G.snow.material.uniforms.c.value.copy(G.camera.position); G.snow.material.uniforms.s.value = G.r.domElement.height / 700; const g = 2; G.sun.target.position.set(Math.round(p.pos.x / g) * g, Math.round(p.pos.y / g) * g, Math.round(p.pos.z / g) * g); G.sun.position.copy(G.sun.target.position).addScaledVector(G.sunDir, 70); const ti = G.world.in(Math.floor(p.pos.x), Math.floor(p.pos.y + 1), Math.floor(p.pos.z)) ? 1 - G.world.sky[G.world.i(Math.floor(p.pos.x), Math.floor(p.pos.y + 1), Math.floor(p.pos.z))] / 17 : 0; G.torch.intensity += ((G.level.torch || 0) * ti - G.torch.intensity) * Math.min(1, dt * 3); G.torch.position.copy(p.eye()).add(V(0, .5, 0));
  let n = 0; for (let i = G.parts.length - 1; i >= 0; i--) { const q = G.parts[i]; q.l -= dt; if (q.l <= 0) { G.parts.splice(i, 1); continue; } q.v.y -= 12 * dt; q.p.addScaledVector(q.v, dt); if (n < 400) { dm.position.copy(q.p); dm.scale.setScalar(q.s * Math.min(1, q.l * 2.5)); dm.rotation.set(q.l * 5, q.l * 7, 0); dm.updateMatrix(); G.pm.setMatrixAt(n, dm.matrix); G.pm.setColorAt(n++, q.c); } } G.pm.count = n; G.pm.instanceMatrix.needsUpdate = true; if (G.pm.instanceColor) G.pm.instanceColor.needsUpdate = true;
  const s = G.stage(), m = s?.mark?.(); G.beam.visible = !!m && !G.cine; if (m) { G.beam.position.set(m.x, m.y + 30, m.z); G.beam.material.opacity = .11 + Math.sin(G.time * 3) * .04; } ui.marker(G.cine ? null : m);
};
