// Сервер гри + бот Санти. Без залежностей, Node 20+.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const E = process.env;
const PORT = +E.PORT || 3000;
const TOKEN = (E.BOT_TOKEN || '').trim();
const ADMIN_KEY = E.ADMIN_KEY || '';
const API = E.TELEGRAM_API || 'https://api.telegram.org';
const NAME = E.PLAYER_NAME || 'Мандрівник';
const NAME_VOC = E.PLAYER_NAME_VOC || 'друже';
// 00:00 1 січня 2027 за Києвом
const SEND_AT = Date.parse(E.SEND_AT || '2027-01-01T00:00:00+02:00');
const BASE = (E.PUBLIC_URL || (E.RAILWAY_PUBLIC_DOMAIN ? 'https://' + E.RAILWAY_PUBLIC_DOMAIN : 'http://localhost:' + PORT)).replace(/\/$/, '');
const DATA = E.RAILWAY_VOLUME_MOUNT_PATH || E.DATA_DIR || path.join(DIR, 'data');
fs.mkdirSync(DATA, { recursive: true });
const FILE = path.join(DATA, 'state.json');
const rnd = n => crypto.randomBytes(n).toString('base64url');
const log = (...a) => console.log(new Date().toISOString(), ...a);

let S = {};
try { S = JSON.parse(fs.readFileSync(FILE, 'utf8')); }
catch (e) { if (e.code !== 'ENOENT') { log('state unreadable', e.message); try { S = JSON.parse(fs.readFileSync(FILE + '.bak', 'utf8')); } catch {} } }
S.invite ??= rnd(6); const INVITES = [E.INVITE_CODE || S.invite, S.invite]; // код із листівки та попередній
const isInvite = c => INVITES.includes(c); S.playKey ??= rnd(12); S.testKey ??= rnd(12);
S.saves ??= {}; S.offset ??= 0; S.alerts ??= {}; S.others ??= {}; S.testers ??= {};
function persist() {
  const t = FILE + '.tmp';
  fs.writeFileSync(t, JSON.stringify(S));
  if (fs.existsSync(FILE)) fs.copyFileSync(FILE, FILE + '.bak');
  fs.renameSync(t, FILE);
}
persist();

// ---------- Telegram ----------
let me = null;
async function tg(method, body = {}, timeout = 15000) {
  const r = await fetch(`${API}/bot${TOKEN}/${method}`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body), signal: AbortSignal.timeout(timeout),
  });
  const j = await r.json();
  if (!j.ok) { const e = new Error(j.description || 'telegram error'); e.code = j.error_code; e.retry = j.parameters?.retry_after; throw e; }
  return j.result;
}
const say = (chat_id, text, extra = {}) => tg('sendMessage', { chat_id, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, ...extra });
const trySay = (...a) => say(...a).catch(e => log('send failed', e.message));
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const tellAdmin = (t, x) => S.admin && trySay(S.admin, t, x);

const playLink = k => `${BASE}/?k=${k}`;
function midnight(chat, key) {
  const url = playLink(key);
  return say(chat,
`🎅 <b>Хо-хо-хо, ${esc(NAME_VOC)}! З Новим 2027 роком!</b>

Пише Санта-Клаус. ${S.letters?.length ? 'Твій лист я отримав, і подарунок' : 'Подарунок'} для тебе вже був у санях. Але цієї ночі Крижаний Велетень розбив мій Зоряний Компас і розкидав п'ять його зірок по п'яти світах. Без компаса сани не злетять.

Мої ельфи вміють пакувати подарунки, а от стрибати над прірвами, копати шахти й ламати голову над загадками вміють не дуже. Тут потрібен ти.

⭐ Збери п'ять зірок
⚔️ Здолай Велетня
🎁 Забери свій подарунок

Можна грати з телефона або з комп'ютера, прогрес збережеться. Буде непросто, але я в тебе вірю.

<a href="${url}">${url}</a>`,
    { reply_markup: { inline_keyboard: [[{ text: '❄️ Почати пригоду', url }]] } });
}

const adminKb = { reply_markup: { keyboard: [[{ text: '📋 Стан' }, { text: '🎁 Додати код' }], [{ text: '🧪 Показати повідомлення' }, { text: '🔗 Посилання для брата' }]], resize_keyboard: true } };
const kyiv = t => new Date(t).toLocaleString('uk-UA', { timeZone: 'Europe/Kyiv', dateStyle: 'long', timeStyle: 'short' });
const inviteLink = () => `https://t.me/${me?.username}?start=${INVITES[0]}`;
function status() {
  const sv = S.saves[S.playKey];
  return `<b>Стан сюрпризу</b>
${S.player ? '✅' : '❌'} ${S.player ? `Брат натиснув Start: ${esc(S.player.name)}` : 'Брат ще не натиснув Start. Покажіть йому листівку з QR-кодом.'}
${S.promo?.code ? '✅' : '❌'} ${S.promo?.code ? `Код додано: ${esc(S.promo.amount)} грн, ${esc(S.promo.shop)}` : 'Код подарунка ще не додано'}
${S.sent ? `✅ Повідомлення надіслано: ${kyiv(S.sent)}` : `⏰ Повідомлення піде: ${kyiv(SEND_AT)} за Києвом`}
${S.finished ? `🏆 Гру пройдено: ${kyiv(S.finished)}` : sv ? `🎮 Гра почалася, зірок: ${Math.min(5, sv.level || 0)} з 5` : '🎮 Гру ще не почато'}`;
}
const bindKb = chat => Date.now() >= SEND_AT ? {} : { reply_markup: { inline_keyboard: [[{ text: '🧪 Це тест: надіслати зараз і звільнити місце', callback_data: 't:' + chat }], [{ text: 'Просто звільнити місце', callback_data: 'f:' + chat }]] } };
function freePlayer() { // тестовий акаунт більше не може зайняти місце брата
  S.testers[S.player.chat] = 1; S.others[S.player.chat] = S.player.name; S.player = null; S.letters = []; S.askedTest = 0; persist(); log('player place freed');
}
function bindPlayer(chat, name) {
  S.player = { chat, name }; delete S.testers[chat]; S.askedTest = 1; persist(); log('player linked');
  tellAdmin(`✅ Готово! <b>${esc(name)}</b> натиснув Start. ${Date.now() >= SEND_AT ? 'Повідомлення від Санти йде просто зараз.' : `Повідомлення від Санти прийде цій людині ${kyiv(SEND_AT)}.`}`, bindKb(chat));
}
async function givePromo() { // код додали вже після проходження
  if (S.finished && S.player && S.promo?.code && !S.promoSent) {
    await say(S.player.chat, `🎁 <b>${esc(NAME_VOC)}, твій подарунок!</b>\n\nСертифікат на <b>${esc(S.promo.amount)} грн</b>, ${esc(S.promo.shop)}.\nКод: <code>${esc(S.promo.code)}</code>`);
    S.promoSent = true; persist();
  }
}

async function onMessage(m) {
  if (m.chat.type !== 'private') return;
  const chat = m.chat.id, text = (m.text || m.caption || '').trim();
  const name = [m.from.first_name, m.from.last_name].filter(Boolean).join(' ') || m.from.username || 'без імені';
  const start = text.match(/^\/start(?:\s+(\S+))?/);

  if (start && ADMIN_KEY && start[1] === ADMIN_KEY) {
    S.admin = chat; if (S.player?.chat === chat) S.player = null; persist(); log('admin linked');
    await say(chat, `Вітаю! Це пульт сюрпризу для брата, його бачите тільки ви.\n\n${status()}`, adminKb);
    return say(chat, `<b>Що зробити:</b>\n1. Покажіть брату листівку з QR-кодом або надішліть це посилання. Він має натиснути Start:\n${inviteLink()}\n\n2. Натисніть «🎁 Додати код», коли купите сертифікат.`);
  }

  if (chat === S.admin) {
    if (start) return say(chat, isInvite(start[1]) ? 'Код працює. Тепер його має відсканувати брат зі свого телефона.' : status(), adminKb);
    if (text === '📋 Стан' || text === '/status') { S.step = null; return say(chat, status(), adminKb); }
    if (text === '🔗 Посилання для брата') return say(chat, `Надішліть брату:\n\nГлянь, тут можна написати листа Санті 😄 ${inviteLink()}`);
    if (text === '🧪 Показати повідомлення' || text === '/test') { await midnight(chat, S.testKey); return say(chat, 'Таке повідомлення отримає брат. Посилання тут тестове: можете пройти гру, його прогрес це не змінить, а справжній код у ньому не показується.'); }
    if (text === '🎁 Додати код' || text === '/promo') { S.step = 'code'; persist(); return say(chat, 'Надішліть код сертифіката одним повідомленням. Якщо є ще й PIN або посилання, напишіть усе разом.'); }
    if (S.step === 'code' && text) { S.draft = { code: text.slice(0, 400) }; S.step = 'amount'; persist(); return say(chat, 'Яка сума в гривнях? Напишіть тільки число, наприклад 1500.'); }
    if (S.step === 'amount' && text) {
      const n = parseInt(text.replace(/\s/g, ''), 10);
      if (!(n > 0 && n < 100000)) return say(chat, 'Не зрозуміла суму. Напишіть тільки число, наприклад 1500.');
      S.draft.amount = n; S.step = 'shop'; persist(); return say(chat, 'Який це магазин? Наприклад: Rozetka.');
    }
    if (S.step === 'shop' && text) { S.promo = { ...S.draft, shop: text.slice(0, 60) }; S.step = null; S.draft = null; persist(); log('promo saved'); await say(chat, `Збережено: <b>${S.promo.amount} грн</b>, ${esc(S.promo.shop)}\nКод: <code>${esc(S.promo.code)}</code>\n\nЯкщо щось не так, натисніть «🎁 Додати код» ще раз.`, adminKb); return givePromo(); }
    return say(chat, status(), adminKb);
  }

  // ---- брат та інші ----
  if (start && isInvite(start[1]) && S.testers[chat]) tellAdmin(`🧪 Тестовий акаунт <b>${esc(name)}</b> знову відкрив код. Місце брата він не займає.`);
  else if (start && isInvite(start[1]) && (!S.player || S.player.chat === chat)) bindPlayer(chat, name);
  const isPlayer = S.player?.chat === chat;
  if (!isPlayer && !S.others[chat]) {
    if (Object.keys(S.others).length < 200) { S.others[chat] = name; persist(); }
    tellAdmin(`👀 Боту написав(-ла) <b>${esc(name)}</b>${m.from.username ? ' (@' + esc(m.from.username) + ')' : ''}. Якщо це брат, натисніть кнопку.`,
      { reply_markup: { inline_keyboard: [[{ text: 'Так, це брат', callback_data: 'p:' + chat }]] } });
  }
  if (S.sent && isPlayer) return say(chat, `🎅 Сани чекають на тебе! Гра тут: ${playLink(S.playKey)}`);
  if (isPlayer && Date.now() >= SEND_AT) return tick(); // після півночі одразу надсилаємо гру
  if (start) return say(chat, `🎅 <b>Хо-хо-хо! Вітаю на пошті Санта-Клауса.</b>\n\nЯк минув твій рік і чого тобі хочеться на свята? Напиши мені листа просто сюди. Його прочитаю я і мої помічники.`);
  if (isPlayer && text) { S.letters = [...(S.letters || []), text.slice(0, 1000)].slice(-20); persist(); tellAdmin(`✉️ Лист Санті від <b>${esc(name)}</b>:\n\n${esc(text.slice(0, 1500))}`); }
  return say(chat, `📬 Лист уже летить на Північний полюс. Дякую!\n\nЗазирни сюди в новорічну ніч, рівно опівночі. 🎄`);
}
async function onCallback(q) {
  tg('answerCallbackQuery', { callback_query_id: q.id }).catch(() => {});
  if (q.from.id !== S.admin) return;
  const t = /^([tf]):(-?\d+)$/.exec(q.data || '');
  if (t) {
    if (S.player?.chat !== +t[2] || S.sent || Date.now() >= SEND_AT) return say(S.admin, 'Ця кнопка вже не діє.\n\n' + status(), adminKb);
    if (t[1] === 't') { try { await midnight(S.player.chat, S.testKey); log('test message sent to tester'); } catch (e) { return say(S.admin, `⚠️ Не вдалося надіслати: ${esc(e.message)}`); } }
    const n = S.player.name; freePlayer();
    return say(S.admin, `${t[1] === 't' ? `✅ Повідомлення від Санти щойно прийшло акаунту <b>${esc(n)}</b>, з тестовим посиланням.\n\n` : ''}Місце для брата знову вільне. Опівночі <b>${esc(n)}</b> нічого не отримає.`, adminKb);
  }
  const m = /^p:(-?\d+)$/.exec(q.data || '');
  if (m && S.others[m[1]]) bindPlayer(+m[1], S.others[m[1]]);
}

async function sendTest() { // один раз показуємо організаторці, як виглядатиме повідомлення
  if (!S.admin || S.testSent) return;
  await say(S.admin, '🧪 Ось так виглядатиме повідомлення для брата. Посилання в ньому тестове: пройдіть гру самі, його прогрес це не змінить.');
  await midnight(S.admin, S.testKey); S.testSent = Date.now(); persist(); log('test message sent to admin');
}

async function poll() {
  for (;;) {
    try {
      if (!me) {
        me = await tg('getMe'); log('bot ready', me.username, 'admin', !!S.admin, 'player', !!S.player, 'promo', !!S.promo?.code, 'sent', !!S.sent);
        await tg('deleteWebhook').catch(() => {});
        tg('setMyDescription', { description: '🎅 Пошта Санта-Клауса. Натисни Start і напиши мені листа!' }).catch(() => {});
      }
      await sendTest().catch(e => log('test failed', e.message));
      if (S.admin && S.player && !S.askedTest && Date.now() < SEND_AT) { S.askedTest = 1; persist(); tellAdmin(`Зараз місце брата займає <b>${esc(S.player.name)}</b>. Якщо це тестовий акаунт, натисніть кнопку.`, bindKb(S.player.chat)); }
      const ups = await tg('getUpdates', { offset: S.offset, timeout: 25, allowed_updates: ['message', 'callback_query'] }, 40000);
      for (const u of ups) {
        S.offset = u.update_id + 1;
        try { if (u.message) await onMessage(u.message); if (u.callback_query) await onCallback(u.callback_query); }
        catch (e) { log('update failed', e.message); }
      }
      if (ups.length) persist();
    } catch (e) { log('poll', e.message); await new Promise(r => setTimeout(r, e.code === 401 || e.code === 404 ? 30000 : 3000)); }
  }
}

// ---------- відправка опівночі ----------
let busy = false, nextTry = 0, fails = 0;
async function tick() {
  const now = Date.now();
  if (!busy && !S.sent && now >= SEND_AT && now >= nextTry && S.player) {
    busy = true;
    try {
      await midnight(S.player.chat, S.playKey);
      S.sent = Date.now(); persist(); log('MIDNIGHT SENT');
      tellAdmin('🎉 Повідомлення від Санти доставлено братові. З Новим роком!');
    } catch (e) {
      fails++; nextTry = now + (e.retry ? e.retry * 1000 : e.code === 403 ? 60000 : Math.min(30000, 1000 * fails));
      log('midnight failed', e.message);
      if (fails === 3 || (e.code === 403 && fails === 1)) tellAdmin(`⚠️ Telegram не прийняв повідомлення: ${esc(e.message)}. Я пробую далі. Про всяк випадок надішліть братові посилання самі:\n${playLink(S.playKey)}`);
    }
    busy = false;
  }
  // нагадування сестрі
  if (S.admin && now < SEND_AT) for (const h of [10, 5, 2, 0.5]) {
    const at = SEND_AT - h * 3600e3;
    if (now >= at && now < at + 600e3 && !S.alerts[h]) { S.alerts[h] = 1; persist(); if (!S.player || !S.promo?.code) tellAdmin(`⏰ До опівночі залишилося ${h === 0.5 ? '30 хвилин' : h === 2 ? '2 години' : h + ' годин'}.\n\n${status()}`); }
  }
  if (S.admin && !S.player && now >= SEND_AT && !S.alerts.late) { S.alerts.late = 1; persist(); tellAdmin(`⚠️ Уже опівніч, а брат не натиснув Start. Щойно він натисне, повідомлення прийде одразу. Або надішліть гру самі:\n${playLink(S.playKey)}`); }
}
if (TOKEN) { poll(); setInterval(() => tick().catch(e => log('tick', e.message)), 500); } else log('BOT_TOKEN is not set: game only');

// ---------- HTTP ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
const PUB = path.join(DIR, 'public');
const json = (res, c, o) => { res.writeHead(c, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };
const body = req => new Promise((ok, no) => { let b = ''; req.on('data', d => { b += d; if (b.length > 20000) { no(new Error('big')); req.destroy(); } }); req.on('end', () => { try { ok(JSON.parse(b || '{}')); } catch (e) { no(e); } }); });
const role = k => k && k === S.playKey ? 'player' : k && k === S.testKey ? 'test' : 'guest';
http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://x');
    if (u.pathname === '/health') return json(res, 200, { ok: true, bot: !!me, token: !!TOKEN, admin: !!S.admin, player: !!S.player, promo: !!S.promo?.code, sent: !!S.sent, sendAt: new Date(SEND_AT).toISOString() });
    if (u.pathname === '/api/me') {
      const k = u.searchParams.get('k'), r = role(k);
      if (r === 'player' && Date.now() < SEND_AT) return json(res, 200, { role: r, locked: SEND_AT - Date.now() });
      return json(res, 200, { role: r, name: r === 'guest' ? '' : NAME, voc: r === 'guest' ? '' : NAME_VOC, save: r === 'guest' ? null : S.saves[k] || null });
    }
    if (u.pathname === '/api/save' && req.method === 'POST') {
      const b = await body(req), r = role(b.k); if (r === 'guest') return json(res, 200, { ok: false });
      const old = S.saves[b.k]?.level || 0, level = Math.max(0, Math.min(6, b.level | 0));
      S.saves[b.k] = { level, time: Math.max(0, +b.time || 0), deaths: b.deaths | 0, at: Date.now() }; persist();
      if (r === 'player' && level > old) tellAdmin(level >= 6 ? '⚔️ Брат здолав Велетня!' : `⭐ Брат здобув зірку ${level} з 5.`);
      return json(res, 200, { ok: true });
    }
    if (u.pathname === '/api/finish' && req.method === 'POST') {
      const b = await body(req), r = role(b.k), done = (S.saves[b.k]?.level || 0) >= 6;
      if (r !== 'player') return json(res, 200, { role: r, name: r === 'test' ? NAME : '', amount: 1500, shop: 'Rozetka', code: 'ТЕСТОВИЙ-КОД' });
      if (!done || Date.now() < SEND_AT) return json(res, 403, { error: 'not finished' });
      const first = !S.finished; S.finished ||= Date.now();
      if (S.promo?.code) S.promoSent = true; persist();
      if (first) tellAdmin(S.promo?.code ? '🏆 Брат пройшов гру й отримав сертифікат!' : '🏆 Брат пройшов гру, але коду ще немає. Натисніть «🎁 Додати код», і я одразу надішлю його братові.');
      return json(res, 200, { role: r, name: NAME, amount: S.promo?.amount || null, shop: S.promo?.shop || null, code: S.promo?.code || null });
    }
    let p = path.normalize(decodeURIComponent(u.pathname)); if (p === '/') p = '/index.html';
    const f = path.join(PUB, p);
    if (!f.startsWith(PUB + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end('not found'); }
    const gz = fs.existsSync(f + '.gz') && /gzip/.test(req.headers['accept-encoding'] || '');
    res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache', 'referrer-policy': 'no-referrer', ...(gz ? { 'content-encoding': 'gzip' } : {}) });
    fs.createReadStream(gz ? f + '.gz' : f).pipe(res);
  } catch (e) { if (!res.headersSent) json(res, 400, { error: 'bad request' }); }
}).listen(PORT, () => log('listening', PORT, BASE, 'send at', new Date(SEND_AT).toISOString()));
process.on('unhandledRejection', e => log('unhandled', e?.message));
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { persist(); process.exit(0); });
