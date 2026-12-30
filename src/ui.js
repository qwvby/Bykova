import { G } from './ents.js';
import { ATLAS } from './world.js';
import { RECIPES, ITEM_NAMES } from './game.js';
import { sfx } from './audio.js';
const $ = id => document.getElementById(id); const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ICON = { wood: 'logSide', plank: 'plank', stone: 'stone', dirt: 'dirt', coal: 'coal', iron: 'iron', gold: 'gold', lamp: 'lamp' }, PLACE = ['plank', 'stone', 'lamp', 'dirt'], cache = {};
const icon = k => cache[k] ||= ATLAS.icon(ATLAS.T[ICON[k]]);
let toastT, talkQ = null, codeCb = null, cur = '', mk = null;
export const ui = {
  $, esc, touch: matchMedia('(pointer:coarse)').matches, locks: new Set(),
  lock(k, on) { on ? this.locks.add(k) : this.locks.delete(k); G.locked = this.locks.size > 0; if (G.locked && document.pointerLockElement) { G.softUnlock = true; document.exitPointerLock(); } else if (!on && !G.locked) G.relock?.(); },
  goal(t, i, n) { $('goal').innerHTML = t ? `<b>${n > 1 ? `Завдання ${i + 1} з ${n}` : 'Завдання'}</b><span>${esc(t)}</span>` : ''; $('goal').classList.remove('new'); void $('goal').offsetWidth; $('goal').classList.add('new'); $('hint').hidden = true; },
  hp() { $('hp').innerHTML = Array.from({ length: 5 }, (_, i) => `<i class="${i < G.p.hp ? 'on' : ''}"></i>`).join(''); },
  hurt() { const f = $('flash'); f.className = ''; void f.offsetWidth; f.className = 'hurt'; },
  death(w) { $('death').textContent = w; $('death').className = 'show'; setTimeout(() => { $('death').className = ''; }, 1200); },
  inv() {
    const L = G.level; if (!L) return; const dig = !!L.canDig; $('hot').hidden = $('bag').hidden = !dig; document.body.classList.toggle('dig', dig); document.body.classList.toggle('throw', !!L.throwMode); if (!dig) return;
    $('hot').innerHTML = PLACE.map((k, i) => `<button data-i="${i}" class="${G.p.slot === i ? 'on' : ''} ${G.p.items[k] ? '' : 'none'}" title="${ITEM_NAMES[k]}"><img src="${icon(k)}" alt=""><em>${G.p.items[k] || 0}</em></button>`).join('');
    $('bag').innerHTML = ['wood', 'coal', 'iron', 'gold'].filter(k => G.p.items[k]).map(k => `<span><img src="${icon(k)}" alt="">${G.p.items[k]}</span>`).join(''); const can = RECIPES.some(r => (r.tier || r.sword) && G.canCraft(r)); $('bCraft').classList.toggle('ready', can); if (!$('craft').hidden) this.craft();
  },
  craft() { $('recipes').innerHTML = RECIPES.map(r => { const own = r.tier && G.p.tier >= r.tier || r.sword && G.p.sword, ok = G.canCraft(r); return `<button data-r="${r.id}" ${ok ? '' : 'disabled'}><b>${r.name}</b><small>${own ? 'Вже є' : r.about || ''}</small><span>${Object.entries(r.cost).map(([k, n]) => `<i class="${(G.p.items[k] || 0) >= n ? 'ok' : ''}"><img src="${icon(k)}" alt="${ITEM_NAMES[k]}">${G.p.items[k] || 0}/${n}</i>`).join('')}</span></button>`; }).join(''); },
  toggleCraft(on = $('craft').hidden) { if (!G.level?.canDig) return; $('craft').hidden = !on; if (on) this.craft(); sfx('ui'); this.lock('craft', on); },
  prompt(t) { if (t === cur) return; cur = t; $('prompt').innerHTML = t ? `<kbd>E</kbd>${esc(t)}` : ''; $('bUse').hidden = !t; $('bUse').textContent = t.length > 26 ? t.slice(0, 24) + '…' : t; },
  toast(t) { const e = $('toast'); e.textContent = t; e.className = 'show'; clearTimeout(toastT); toastT = setTimeout(() => { e.className = ''; }, 2600); },
  float(t) { const e = document.createElement('div'); e.className = 'float'; e.textContent = t; $('floats').append(e); setTimeout(() => e.remove(), 1100); while ($('floats').children.length > 5) $('floats').firstChild.remove(); },
  dig(k) { const e = $('dig'); e.style.opacity = k > 0 ? 1 : 0; e.style.setProperty('--k', Math.min(1, k)); },
  level(L) { $('boss').hidden = true; const e = $('title'); e.innerHTML = `<h2>${esc(L.name)}</h2><p>${esc(L.sub)}</p>`; e.className = ''; void e.offsetWidth; e.className = 'show'; },
  boss(n, k, sh) { const e = $('boss'); if (!n) { e.hidden = true; return; } e.hidden = false; if (e.dataset.n !== n) { e.dataset.n = n; e.querySelector('b').textContent = n; } e.querySelector('i').style.width = Math.max(0, k * 100) + '%'; e.classList.toggle('sh', !!sh); },
  marker(m) { const e = $('mark'); if (!m || G.locked) { e.hidden = true; return; } mk ||= m.clone(); mk.copy(m); mk.y += 1.6; const d = Math.round(m.distanceTo(G.p.pos)); if (d < 5) { e.hidden = true; return; } mk.project(G.camera); let x = mk.x, y = mk.y; if (mk.z > 1) { x = -x; y = -1; } const s = Math.max(Math.abs(x) / .88, Math.abs(y) / .72, 1); x /= s; y /= s; e.hidden = false; e.style.transform = `translate(${(x * .5 + .5) * innerWidth}px,${(-y * .5 + .5) * innerHeight}px)`; $('dist').textContent = d + ' м'; },
  talk(who, lines, cb) { talkQ = { who, lines, i: 0, cb }; $('talk').hidden = false; this.lock('talk', true); this.say(); },
  say() { const q = talkQ; $('who').textContent = q.who; $('line').textContent = q.lines[q.i]; $('next').textContent = q.i < q.lines.length - 1 ? 'Далі' : 'Зрозуміло'; sfx('ui'); },
  nextLine() { const q = talkQ; if (!q) return; if (++q.i < q.lines.length) return this.say(); talkQ = null; $('talk').hidden = true; this.lock('talk', false); q.cb?.(); },
  code(n, cb) { codeCb = cb; let v = '', busy = 0; const show = () => { $('codeV').textContent = v.padEnd(n, '·').split('').join(' '); }; $('code').hidden = false; this.lock('code', true); show(); this.codeKey = k => { if (busy) return; sfx('ui'); if (k === 'x') v = v.slice(0, -1); else if (v.length < n) v += k; show(); if (v.length === n && !busy) busy = setTimeout(() => { busy = 0; if ($('code').hidden) return; if (cb(v)) this.closeCode(); else { $('codeV').classList.add('bad'); busy = setTimeout(() => { busy = 0; $('codeV').classList.remove('bad'); v = ''; show(); }, 400); } }, 180); }; },
  closeCode() { $('code').hidden = true; codeCb = null; this.lock('code', false); }, get codeOpen() { return !!codeCb; }, get talking() { return !!talkQ; },
};
