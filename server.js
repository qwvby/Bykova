// Сервер гри + бот Santa Claus. Без залежностей, Node 20+.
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
const SHOW_TO = E.SHOW_TO || 'вдома'; // кому показати сертифікат; до фіналу гра цього не повідомляє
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
S.saves ??= {}; S.offset ??= 0; S.alerts ??= {}; S.others ??= {}; S.testers ??= {}; S.gift ??= { what: 'нові навушники', amount: 1500 }; delete S.promo; delete S.draft;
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

Пише Santa Claus. ${S.letters?.length ? 'Твій лист я отримав, і подарунок' : 'Подарунок'} для тебе вже був у санях. Але цієї ночі Крижаний Велетень розбив мій Зоряний Компас і розкидав п'ять його зірок по п'яти світах. Без компаса сани не злетять.

Мої ельфи вміють пакувати подарунки, а от стрибати над прірвами, копати шахти й ламати голову над загадками вміють не дуже. Тут потрібен ти.

⭐ Збери п'ять зірок
⚔️ Здолай Велетня
🎁 Забери свій подарунок

Можна грати з телефона або з комп'ютера, прогрес збережеться. Буде непросто, але я в тебе вірю.

<a href="${url}">${url}</a>`,
    { reply_markup: { inline_keyboard: [[{ text: '❄️ Почати пригоду', url }]] } });
}

const adminKb = { reply_markup: { keyboard: [[{ text: '📋 Стан' }, { text: '🎁 Змінити подарунок' }], [{ text: '🧪 Показати повідомлення' }, { text: '🎬 Показати фінал' }], [{ text: '🔗 Посилання для брата' }]], resize_keyboard: true } };
const kyiv = t => new Date(t).toLocaleString('uk-UA', { timeZone: 'Europe/Kyiv', dateStyle: 'long', timeStyle: 'short' });
const inviteLink = () => `https://t.me/${me?.username}?start=${INVITES[0]}`;
function status() {
  const sv = S.saves[S.playKey];
  return `<b>Стан сюрпризу</b>
${S.player ? '✅' : '❌'} ${S.player ? `Брат натиснув Start: ${esc(S.player.name)}` : 'Брат ще не натиснув Start. Покажіть йому листівку з QR-кодом.'}
🎁 Подарунок у сертифікаті: ${S.gift.amount} грн на ${esc(S.gift.what)}
${S.sent ? `✅ Повідомлення надіслано: ${kyiv(S.sent)}` : `⏰ Повідомлення піде: ${kyiv(SEND_AT)} за Києвом`}
${S.finished ? `🏆 Гру пройдено: ${kyiv(S.finished)}` : sv ? `🎮 Гра почалася, зірок: ${Math.min(5, sv.level || 0)} з 5` : '🎮 Гру ще не почато'}${Object.keys(S.testers).length ? `\n🧪 Тестові акаунти, вони не отримають повідомлення опівночі: ${Object.keys(S.testers).map(c => esc(S.others[c] || c)).join(', ')}` : ''}`;
}
const bindKb = chat => Date.now() >= SEND_AT ? {} : { reply_markup: { inline_keyboard: [[{ text: '🧪 Це тест: надіслати зараз і звільнити місце', callback_data: 't:' + chat }], [{ text: 'Просто звільнити місце', callback_data: 'f:' + chat }]] } };
function freePlayer() { // тестовий акаунт більше не може зайняти місце брата
  S.testers[S.player.chat] = 1; S.others[S.player.chat] = S.player.name; S.player = null; S.letters = []; S.askedTest = 0; persist(); log('player place freed');
}
function bindPlayer(chat, name) {
  S.player = { chat, name }; delete S.testers[chat]; S.askedTest = 1; persist(); log('player linked');
  tellAdmin(`✅ Готово! <b>${esc(name)}</b> натиснув Start. ${Date.now() >= SEND_AT ? 'Повідомлення від Santa Claus йде просто зараз.' : `Повідомлення від Santa Claus прийде цій людині ${kyiv(SEND_AT)}.`}`, bindKb(chat));
}
const giftText = () => `🎁 <b>${esc(NAME_VOC)}, ось твій подарунок!</b>

Ти пройшов усі п'ять світів і здолав Крижаного Велетня. За це Santa Claus дарує тобі <b>${S.gift.amount} грн</b> на ${esc(S.gift.what)}.

Збережи сертифікат. Коли назбираєш решту, покажи його ${esc(SHOW_TO)}, і подарунок стане твоїм.`;
const giftKb = { reply_markup: { inline_keyboard: [[{ text: '🎁 Змінити подарунок', callback_data: 'g' }]] } };
async function photo(chat, img, caption) {
  const f = new FormData(); f.set('chat_id', String(chat)); f.set('caption', caption); f.set('parse_mode', 'HTML'); f.set('photo', new Blob([img], { type: 'image/jpeg' }), 'sertyfikat.jpg');
  const j = await (await fetch(`${API}/bot${TOKEN}/sendPhoto`, { method: 'POST', body: f, signal: AbortSignal.timeout(30000) })).json(); if (!j.ok) throw new Error(j.description || 'photo error');
}
let CARD = null; try { CARD = fs.readFileSync(path.join(DIR, 'card.jpg')); } catch (e) { log('no card', e.message); }
let SAMPLE = null; try { // зразок сертифіката зашифрований, бо на ньому ім'я, а репозиторій відкритий
  const b = fs.readFileSync(path.join(DIR, 'sample.bin')), d = crypto.createDecipheriv('aes-256-gcm', crypto.scryptSync(ADMIN_KEY, b.subarray(0, 16), 32), b.subarray(16, 28)); d.setAuthTag(b.subarray(28, 44)); SAMPLE = Buffer.concat([d.update(b.subarray(44)), d.final()]);
} catch (e) { log('no sample', e.message); }
const sendGiftPreview = async chat => { // зразок намальований для 1500 грн на навушники, тож після зміни подарунка показуємо лише текст
  if (SAMPLE && S.gift.amount === 1500 && S.gift.what === 'нові навушники') try { await photo(chat, SAMPLE, giftText()); return true; } catch (e) { log('sample failed', e.message); }
  return trySay(chat, giftText());
};
const sendCard = async chat => { if (!CARD) return false; try { await photo(chat, CARD, ''); return true; } catch (e) { log('card failed', e.message); return false; } }; // листівка-привітання; якщо не пройшла, сертифікат усе одно йде
let giving = false, giftTry = 0;
async function giveGift(img) { // після проходження сертифікат приходить іще й у Telegram: картинкою, а якщо її немає, то текстом
  if (giving || (!img && Date.now() < giftTry) || !(S.finished && S.player && !S.giftSent)) return;
  giving = true; giftTry = Date.now() + 30000;
  try {
    if (!S.cardSent && await sendCard(S.player.chat)) { S.cardSent = Date.now(); persist(); log('card sent'); }
    let ok = false; if (img) try { await photo(S.player.chat, img, giftText()); ok = true; } catch (e) { log('photo failed', e.message); }
    if (!ok) await say(S.player.chat, giftText());
    S.giftSent = Date.now(); persist(); log('gift sent', ok ? 'photo' : 'text');
  } catch (e) { log('gift failed', e.message); }
  giving = false;
}
const showEnd = async (to = [S.admin], who = 'admin') => { for (const x of to) { const c = await sendCard(x), g = await sendGiftPreview(x); log('ending shown to', who, c, g === true); } }; // фінал окремими повідомленнями, точно як у брата
const askGift = () => { S.step = 'what'; persist(); return say(S.admin, `Зараз у сертифікаті: <b>${S.gift.amount} грн на ${esc(S.gift.what)}</b>.\n\nНа що подарунок? Напишіть так, щоб підходило після слова «на». Наприклад: нові навушники.`); };

async function onMessage(m) {
  if (m.chat.type !== 'private') return;
  const chat = m.chat.id, text = (m.text || m.caption || '').trim();
  const name = [m.from.first_name, m.from.last_name].filter(Boolean).join(' ') || m.from.username || 'без імені';
  const start = text.match(/^\/start(?:\s+(\S+))?/);

  if (start && ADMIN_KEY && start[1] === ADMIN_KEY) {
    S.admin = chat; if (S.player?.chat === chat) S.player = null; persist(); log('admin linked');
    await say(chat, `Вітаю! Це пульт сюрпризу для брата, його бачите тільки ви.\n\n${status()}`, adminKb);
    return say(chat, `<b>Що зробити:</b>\n1. Покажіть брату листівку з QR-кодом або надішліть це посилання. Він має натиснути Start:\n${inviteLink()}\n\n2. Якщо подарунок зміниться, натисніть «🎁 Змінити подарунок».`);
  }

  if (chat === S.admin) {
    if (start) return say(chat, isInvite(start[1]) ? 'Код працює. Тепер його має відсканувати брат зі свого телефона.' : status(), adminKb);
    if (text === '📋 Стан' || text === '/status') { S.step = null; return say(chat, status(), adminKb); }
    if (text === '🔗 Посилання для брата') return say(chat, `Надішліть брату:\n\nГлянь, тут можна написати листа Santa Claus 😄 ${inviteLink()}`);
    if (text === '🧪 Показати повідомлення' || text === '/test') { await midnight(chat, S.testKey); await say(chat, 'Таке повідомлення отримає брат. Посилання тут тестове: можете пройти гру, його прогрес це не змінить.\n\nА це прийде йому після перемоги, разом із картинкою сертифіката:'); await sendCard(chat); return sendGiftPreview(chat); }
    if (text === '🎬 Показати фінал') return showEnd();
    if (['🎁 Змінити подарунок', '🎁 Додати код', '/gift'].includes(text)) return askGift();
    if (S.step === 'what' && text) { S.newWhat = text.replace(/\s+/g, ' ').replace(/^на /i, '').slice(0, 60); S.step = 'amount'; persist(); return say(chat, 'Яка сума в гривнях? Напишіть тільки число, наприклад 1500.'); }
    if (S.step === 'amount' && text) {
      const n = parseInt(text.replace(/\s/g, ''), 10);
      if (!(n > 0 && n < 100000)) return say(chat, 'Не зрозуміла суму. Напишіть тільки число, наприклад 1500.');
      S.gift = { what: S.newWhat, amount: n }; S.step = null; delete S.newWhat; const again = S.giftSent; S.giftSent = 0; giftTry = 0; persist(); log('gift changed');
      await say(chat, `Збережено. У сертифікаті буде: <b>${n} грн на ${esc(S.gift.what)}</b>.${again ? '\n\nБрат уже пройшов гру, тож я надсилаю йому оновлений подарунок.' : ''}`, adminKb); return giveGift();
    }
    return say(chat, status(), adminKb);
  }

  // ---- брат та інші ----
  if (start && isInvite(start[1]) && S.testers[chat]) tellAdmin(`🧪 Тестовий акаунт <b>${esc(name)}</b> знову відкрив код. Місце брата він не займає. Якщо це насправді телефон брата, натисніть кнопку.`, { reply_markup: { inline_keyboard: [[{ text: 'Так, це брат', callback_data: 'p:' + chat }]] } });
  else if (start && isInvite(start[1]) && (!S.player || S.player.chat === chat)) bindPlayer(chat, name);
  const isPlayer = S.player?.chat === chat;
  if (!isPlayer && !S.others[chat]) {
    if (Object.keys(S.others).length < 200) { S.others[chat] = name; persist(); }
    tellAdmin(`👀 Боту написав(-ла) <b>${esc(name)}</b>${m.from.username ? ' (@' + esc(m.from.username) + ')' : ''}. Якщо це брат, натисніть кнопку.`,
      { reply_markup: { inline_keyboard: [[{ text: 'Так, це брат', callback_data: 'p:' + chat }]] } });
  }
  if (S.sent && isPlayer) return say(chat, `🎅 Сани чекають на тебе! Гра тут: ${playLink(S.playKey)}`);
  if (isPlayer && Date.now() >= SEND_AT) return tick(); // після півночі одразу надсилаємо гру
  if (start) return say(chat, `🎅 <b>Хо-хо-хо! Вітаю на пошті Santa Claus.</b>\n\nЯк минув твій рік і чого тобі хочеться на свята? Напиши мені листа просто сюди. Його прочитаю я і мої помічники.`);
  if (isPlayer && text) { S.letters = [...(S.letters || []), text.slice(0, 1000)].slice(-20); persist(); tellAdmin(`✉️ Лист до Santa Claus від <b>${esc(name)}</b>:\n\n${esc(text.slice(0, 1500))}

<i>Зараз у сертифікаті ${S.gift.amount} грн на ${esc(S.gift.what)}. Якщо в листі інше бажання, подарунок можна змінити.</i>`, giftKb); }
  return say(chat, `📬 Лист уже летить на Північний полюс. Дякую!\n\nЗазирни сюди в новорічну ніч, рівно опівночі. 🎄`);
}
async function onCallback(q) {
  tg('answerCallbackQuery', { callback_query_id: q.id }).catch(() => {});
  if (q.from.id !== S.admin) return;
  if (q.data === 'g') return askGift();
  const t = /^([tf]):(-?\d+)$/.exec(q.data || '');
  if (t) {
    if (S.player?.chat !== +t[2] || S.sent || Date.now() >= SEND_AT) return say(S.admin, 'Ця кнопка вже не діє.\n\n' + status(), adminKb);
    if (t[1] === 't') { try { await midnight(S.player.chat, S.testKey); log('test message sent to tester'); } catch (e) { return say(S.admin, `⚠️ Не вдалося надіслати: ${esc(e.message)}`); } }
    const n = S.player.name; freePlayer();
    return say(S.admin, `${t[1] === 't' ? `✅ Повідомлення від Santa Claus щойно прийшло акаунту <b>${esc(n)}</b>, з тестовим посиланням.\n\n` : ''}Місце для брата знову вільне. Опівночі <b>${esc(n)}</b> нічого не отримає.`, adminKb);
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
        me = await tg('getMe'); log('bot ready', me.username, 'admin', !!S.admin, 'player', !!S.player, 'gift', S.gift.amount, 'sent', !!S.sent);
        await tg('deleteWebhook').catch(() => {});
        tg('setMyDescription', { description: '🎅 Пошта Santa Claus. Натисни Start і напиши мені листа!' }).catch(() => {});
      }
      if (S.admin && !S.v2) { S.v2 = 1; S.step = null; persist(); await say(S.admin, `Гру оновлено. Код магазину більше не потрібен: у сертифікаті тепер ${S.gift.amount} грн на ${esc(S.gift.what)}. Змінити можна кнопкою «🎁 Змінити подарунок».\n\nОсь що отримає брат після перемоги, разом із картинкою сертифіката:`, adminKb).catch(() => {}); trySay(S.admin, giftText()); }
      if (S.admin && !S.v3 && CARD) { S.v3 = 1; persist(); await say(S.admin, 'Після перемоги брат отримає ще й цю листівку, а одразу за нею сертифікат:').catch(() => {}); if (await sendCard(S.admin)) log('card shown to admin'); }
      if (S.admin && E.SHOW_END && S.shownEnd !== E.SHOW_END) { S.shownEnd = E.SHOW_END; persist();
        const ids = Object.keys(S.testers).map(Number).filter(c => c !== S.admin && c !== S.player?.chat), nm = E.SHOW_END.match(/^name:([^:]+)/);
        log('testers', ids.map(c => S.others[c] || '?').join(' | '));
        if (nm) { const hit = ids.filter(c => new RegExp('^(' + nm[1] + ')', 'i').test(S.others[c] || '')); if (hit.length === 1) await showEnd(hit, S.others[hit[0]]); else log('name matches', hit.length, 'nothing sent'); }
        else if (E.SHOW_END.startsWith('test')) await showEnd(Object.keys(S.testers).map(Number).filter(c => c !== S.admin && c !== S.player?.chat), 'tester'); else await showEnd(); }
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
      tellAdmin('🎉 Повідомлення від Santa Claus доставлено братові. З Новим роком!');
    } catch (e) {
      fails++; nextTry = now + (e.retry ? e.retry * 1000 : e.code === 403 ? 60000 : Math.min(30000, 1000 * fails));
      log('midnight failed', e.message);
      if (fails === 3 || (e.code === 403 && fails === 1)) tellAdmin(`⚠️ Telegram не прийняв повідомлення: ${esc(e.message)}. Я пробую далі. Про всяк випадок надішліть братові посилання самі:\n${playLink(S.playKey)}`);
    }
    busy = false;
  }
  if (S.finished && !S.giftSent && now > S.finished + 25000) giveGift();
  // нагадування
  if (S.admin && now < SEND_AT) for (const h of [10, 5, 2, 0.5]) {
    const at = SEND_AT - h * 3600e3;
    if (now >= at && now < at + 600e3 && !S.alerts[h]) { S.alerts[h] = 1; persist(); if (!S.player) tellAdmin(`⏰ До опівночі залишилося ${h === 0.5 ? '30 хвилин' : h === 2 ? '2 години' : h + ' годин'}.\n\n${status()}`); }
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
    if (u.pathname === '/health') return json(res, 200, { ok: true, bot: !!me, token: !!TOKEN, admin: !!S.admin, player: !!S.player, gift: S.gift.amount, sent: !!S.sent, sendAt: new Date(SEND_AT).toISOString() });
    if (u.pathname === '/api/me') {
      const k = u.searchParams.get('k'), r = role(k);
      if (r === 'player' && Date.now() < SEND_AT) return json(res, 200, { role: r, locked: SEND_AT - Date.now() });
      return json(res, 200, { role: r, name: r === 'guest' ? '' : NAME, gift: r === 'guest' ? null : S.gift, voc: r === 'guest' ? '' : NAME_VOC, save: r === 'guest' ? null : S.saves[k] || null });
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
      if (r !== 'player') return json(res, 200, { role: r, name: r === 'test' ? NAME : '', amount: S.gift.amount, what: S.gift.what, show: r === 'test' ? SHOW_TO : '' });
      if (!done || Date.now() < SEND_AT) return json(res, 403, { error: 'not finished' });
      const first = !S.finished; S.finished ||= Date.now();
      persist();
      if (first) tellAdmin(`🏆 Брат пройшов гру й отримав сертифікат: ${S.gift.amount} грн на ${esc(S.gift.what)}.`);
      return json(res, 200, { role: r, name: NAME, amount: S.gift.amount, what: S.gift.what, show: SHOW_TO });
    }
    if (u.pathname === '/api/cert' && req.method === 'POST') { // картинка сертифіката, намальована в браузері
      const k = u.searchParams.get('k'), r = role(k), parts = []; let n = 0; if (r === 'guest') return json(res, 403, { ok: false });
      for await (const c of req) { n += c.length; if (n > 2e6) return json(res, 413, { ok: false }); parts.push(c); }
      const img = Buffer.concat(parts); if (img[0] !== 0xff || img[1] !== 0xd8) return json(res, 400, { ok: false });
      if (r === 'player') { if (S.finished) await giveGift(img); return json(res, 200, { ok: !!S.giftSent }); }
      if (Date.now() > (S.certTest || 0) + 60000) { // тестове проходження: ті самі листівка й сертифікат ідуть організаторці та тестовим акаунтам, не братові
        S.certTest = Date.now(); persist(); log('test finished');
        for (const c of new Set([S.admin, ...Object.keys(S.testers).map(Number)])) if (c && c !== S.player?.chat) { await sendCard(c); await photo(c, img, (c === S.admin ? '🧪 Тестову гру пройдено. Таку картинку отримає брат, із таким текстом:\n\n' : '') + giftText()).then(() => log('test gift sent'), e => log('test photo', e.message)); }
      }
      return json(res, 200, { ok: true });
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
