// Vidéo de démo, version « produit » : fenêtre flottante, zooms sur l'action, cartes de chapitre et panneau
// HTTP → SQL → base qui s'ouvre quand une requête compte. Piloté par Playwright, capturé par le screencast de Chrome.
// Usage : node record.mjs [dossier de sortie]   (DRY=1 : répétition sans capture). Voir README.md.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const req = createRequire(new URL('../../frontend/package.json', import.meta.url));
const { chromium } = req('@playwright/test');
const { Client } = createRequire(new URL('../../backend/package.json', import.meta.url))('pg');

const OUT = process.argv[2] ?? fileURLToPath(new URL('./sortie/prise', import.meta.url));
const DRY = process.env.DRY === '1';
const API = 'http://localhost:3000';
const LOG = fileURLToPath(new URL('./sortie/api.log', import.meta.url));
const TOTAL = 9;
// Voix off : le commentaire (voix/script.json), la durée de chaque phrase et l'instant de chaque mot (sortie/voix).
const VOIX = process.env.VOIX_DIR ?? fileURLToPath(new URL('./sortie/voix', import.meta.url));
const VOICE = Object.fromEntries(JSON.parse(readFileSync(new URL('./voix/script.json', import.meta.url), 'utf8')).map((e) => [e.k, e]));
const DUR = JSON.parse(readFileSync(`${VOIX}/durees.json`, 'utf8'));
const WORDS = JSON.parse(readFileSync(`${VOIX}/mots.json`, 'utf8'));
// Balise de synchronisation : chaque événement (phrase, clic, transition…) reçoit un numéro, affiché en binaire
// dans une bande de 16 px sous l'image (recadrée au montage). Le montage y lit l'instant exact de chaque événement.
const beats = [];
let beatN = 0;
const beat = (kind) => { beatN += 1; beats.push({ n: beatN, kind, t: Date.now() / 1000 }); return beatN; };
const voiceLog = [];
let speechEnd = 0;

rmSync(OUT, { recursive: true, force: true });
mkdirSync(`${OUT}/frames`, { recursive: true });
const db = new Client({ connectionString: process.env.DATABASE_URL ?? 'postgres://rayti:rayti@localhost:5433/rayti' });
await db.connect();
const q = async (sql, params = []) => (await db.query(sql, params)).rows;

// ---------- Journal SQL de l'API (lignes « horodatage \t texte ») ----------
let logOffset = statSync(LOG).size;
const sqlLines = [];
function pullLog() {
  const buf = readFileSync(LOG);
  const chunk = buf.subarray(logOffset).toString('utf8');
  const end = chunk.lastIndexOf('\n');
  if (end < 0) return;
  logOffset += Buffer.byteLength(chunk.slice(0, end + 1));
  for (const line of chunk.slice(0, end).split('\n')) {
    const tab = line.indexOf('\t');
    const t = Number(line.slice(0, tab));
    const s = line.slice(tab + 1);
    if (s.startsWith('query: ')) sqlLines.push({ t, sql: s.slice(7) });
    else if (s.startsWith('query failed: ')) sqlLines.push({ t, sql: s.slice(14) });
    else if (sqlLines.length && !/^\[Nest\]|^API |^Error|^\s*at /.test(s) && t - sqlLines.at(-1).t < 3) sqlLines.at(-1).sql += ` ${s.trim()}`;
  }
}
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;
const ISO = /(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(:\d{2}(\.\d+)?)?Z/g;
const local = (iso) => new Date(iso).toLocaleString('fr-FR', { timeZone: 'Africa/Tunis', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(' ', ' ');
const NOISE = /^(SELECT 1|SELECT version\(\)|SELECT \* FROM current_schema\(\)|SHOW )/;
function shortSql(raw) {
  let s = raw.replace(/\s+/g, ' ').trim();
  let params = '';
  const pi = s.indexOf(' -- PARAMETERS: ');
  if (pi >= 0) {
    params = s.slice(pi + 16);
    s = s.slice(0, pi);
  }
  s = s.replace(/ AS "[^"]+"/g, '');
  s = s.replace(/^SELECT (DISTINCT )?(.+?) FROM /, (m, d, cols) => (cols.length > 48 ? `SELECT ${d ?? ''}… FROM ` : m));
  s = s.replace(/\(SELECT (.+?) FROM /g, (m, cols) => (cols.length > 30 ? '(SELECT … FROM ' : m));
  s = s.replace(/^INSERT INTO ("[^"]+")\(([^)]*)\) VALUES \((.*)\)( RETURNING .*)?$/, (m, t, cols, vals) => {
    const c = cols.split(', ');
    const v = vals.split(', ');
    const n = 3;
    return `INSERT INTO ${t}(${c.slice(0, n).join(', ')}${c.length > n ? ', …' : ''}) VALUES (${v.slice(0, n).join(', ')}${v.length > n ? ', …' : ''})`;
  });
  if (params && /^(INSERT|UPDATE|DELETE)/.test(s)) {
    let shown;
    try {
      const arr = JSON.parse(params);
      const cut = (v) => {
        let x = typeof v === 'string' ? v.replace(UUID, (u) => `${u.slice(0, 4)}…`).replace(ISO, (iso) => local(iso)) : v;
        if (typeof x === 'string' && x.length > 26) {
          const k = x.indexOf('•••');
          x = k > 12 ? `…${x.slice(k - 12, k + 14)}…` : `${x.slice(0, 25)}…`;
        }
        if (x && typeof x === 'object') x = '{…}';
        return JSON.stringify(x);
      };
      shown = `[${arr.slice(0, 3).map(cut).join(',')}${arr.length > 3 ? ',…' : ''}]`;
    } catch {
      shown = params.length > 60 ? `${params.slice(0, 58)}…]` : params;
    }
    s += ` -- ${shown}`;
  }
  return s.length > 260 ? `${s.slice(0, 258)}…` : s;
}
// Pour une requête mise en avant : la transaction en entier (écritures, verrous), sans les relectures de TypeORM.
function condense(list) {
  if (!list.some((x) => x.startsWith('START TRANSACTION'))) return list.slice(0, 6);
  const out = [];
  let inTx = false;
  let skipped = 0;
  for (const x of list) {
    if (x.startsWith('START TRANSACTION')) { inTx = true; out.push(x); continue; }
    if (/^(COMMIT|ROLLBACK)/.test(x)) {
      if (skipped) out.push(`-- + ${skipped} lecture${skipped > 1 ? 's' : ''} (SELECT) dans la transaction`);
      out.push(x);
      inTx = false;
      skipped = 0;
      continue;
    }
    if (/^SELECT/.test(x) && !/FOR (NO KEY )?UPDATE/.test(x)) { if (inTx) skipped++; continue; }
    const prev = out.at(-1);
    const key = (y) => y.replace(/ -- .*$/, '').slice(0, 60);
    if (prev && !prev.startsWith('-- ') && key(prev) === key(x)) { out[out.length - 1] = prev.replace(/( ×(\d+))?$/, (m, a, n) => ` ×${(Number(n) || 1) + 1}`); continue; }
    out.push(x);
  }
  return out.slice(0, 9);
}
function sqlBetween(t0, t1) {
  pullLog();
  return sqlLines.filter((l) => l.t >= t0 - 3 && l.t <= t1 + 3 && !NOISE.test(l.sql)).map((l) => shortSql(l.sql));
}

// ---------- Navigateur ----------
const browser = await chromium.launch({ args: ['--hide-scrollbars'] });
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1096 }, deviceScaleFactor: 1, locale: 'fr-FR', timezoneId: 'Africa/Tunis' });
const page = await ctx.newPage();
await page.goto('http://localhost:8092/__stage/index.html');
await page.evaluate(() => {
  localStorage.clear();
  localStorage.setItem('9rayti.lang', 'fr');
  localStorage.setItem('9rayti.theme', 'light');
});
await page.evaluate(() => document.fonts.ready);
const app = page.frameLocator('#app');
const S = (fn, arg) => page.evaluate(fn, arg).catch(() => {});
const wait = (ms) => page.waitForTimeout(ms);

// Requêtes HTTP de l'appli vers l'API, affichées en direct dans le panneau.
const events = [];
const byReq = new Map();
let nextId = 1;
let pinnedUntil = 0;
const pretty = (path) => path.replace(/([?&])token=[^&]+/, '$1token=…').replace(UUID, (u) => `${u.slice(0, 8)}…`);
page.on('request', (r) => {
  const u = r.url();
  if (!u.startsWith(`${API}/api/`) || r.method() === 'OPTIONS') return;
  const path = decodeURIComponent(u.slice(API.length));
  if (/\/users\/[^/]+\/avatar|\/api\/docs/.test(path)) return;
  const sse = path.includes('/notifications/stream');
  const e = { id: nextId++, method: sse ? 'SSE' : r.method(), path: pretty(sse ? path.replace(/\?.*$/, '') : path), raw: path, t0: Date.now(), status: sse ? 'SSE' : null, ms: null, req: r };
  byReq.set(r, e);
  events.push(e);
  void S((x) => stage.http(x), { id: e.id, method: e.method, path: e.path, status: e.status, ms: null });
});
page.on('requestfinished', async (r) => {
  const e = byReq.get(r);
  if (!e || e.method === 'SSE') return;
  const res = await r.response().catch(() => null);
  e.status = res?.status() ?? 0;
  // Horloge du navigateur : exacte même quand les événements arrivent en retard (capture vidéo en cours).
  const tm = r.timing();
  if (tm && tm.startTime > 0 && tm.responseEnd >= 0) {
    e.t0 = tm.startTime;
    e.ms = Math.round(tm.responseEnd);
    e.t1 = e.t0 + tm.responseEnd;
  } else {
    e.t1 = Date.now();
    e.ms = e.t1 - e.t0;
  }
  try { e.resBody = (await res?.text()) ?? ''; } catch { e.resBody = ''; }
  void S((x) => stage.http(x), { id: e.id, method: e.method, path: e.path, status: e.status, ms: e.ms });
  setTimeout(() => {
    e.sql = sqlBetween(e.t0, e.t1 + 40);
    if (Date.now() > pinnedUntil && e.sql.length) void S((x) => stage.sql(x), e.sql.slice(-6));
  }, 120);
});

// Montre le SQL (et le corps) d'une requête précise, et le garde affiché un moment.
async function focus(method, pathRe, { body, hold = 7000 } = {}) {
  let e;
  for (let i = 0; i < 40 && !(e = [...events].reverse().find((x) => x.method === method && pathRe.test(x.raw) && x.t1)); i++) await wait(100);
  if (!e) return null;
  await wait(200);
  e.sql = sqlBetween(e.t0, e.t1 + 8);
  pinnedUntil = Date.now() + hold;
  await S((x) => stage.sql(x), condense(e.sql));
  if (body) await S((x) => stage.body(x), body(e));
  return e;
}

// Curseur visible, déplacé jusqu'à l'élément avant chaque clic.
async function point(loc, ms = 650) {
  await loc.waitFor({ state: 'visible', timeout: 15000 });
  let box = await loc.boundingBox();
  if (!box || box.y < 170 || box.y + box.height > 896) {
    await loc.evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    await wait(900);
    box = await loc.boundingBox();
  }
  const x = box.x + Math.min(box.width / 2, 120);
  const y = box.y + box.height / 2;
  await S(([a, b, c]) => stage.cursor(a, b, c), [x, y, ms]);
  await wait(ms + 100);
}
async function click(loc, ms) {
  await point(loc, ms);
  await S((bn) => { stage.beacon(bn); stage.click(); }, beat('click'));
  await wait(140);
  await loc.click();
}
async function type(loc, text, delay = 50) {
  await click(loc);
  await sfx('type+');
  await loc.pressSequentially(text, { delay });
  await sfx('type-');
}
const scene = (n, title) => S(([a, b, c]) => stage.scene(a, b, c), [n, TOTAL, title]);
const cap = (html) => S((h) => stage.caption(h), html);
const table = (t) => S(([x, bn]) => { stage.beacon(bn); stage.table(x); }, [t, beat('pop')]);
const fmt = (d) => new Date(d).toLocaleString('fr-FR', { timeZone: 'Africa/Tunis', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(' ', ' ');
const dt = (m) => `${(m / 1000).toLocaleString('fr-FR')} DT`;
const json = (o) => JSON.stringify(o);

async function login(email) {
  await type(app.getByLabel('Adresse e-mail'), email, 45);
  await type(app.getByLabel('Mot de passe'), 'demo1234', 60);
  await click(app.getByRole('button', { name: 'Se connecter' }).last());
}
async function logout() {
  await click(app.locator('.avatar-btn'));
  await wait(500);
  await click(app.getByRole('button', { name: 'Déconnexion' }));
  await wait(900);
}

// ---------- Capture image par image ----------
const frames = [];
let cdp;
async function startCapture() {
  if (DRY) return;
  cdp = await ctx.newCDPSession(page);
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    const file = `${OUT}/frames/f${String(frames.length).padStart(6, '0')}.jpg`;
    frames.push({ file, t: metadata.timestamp });
    writeFileSync(file, Buffer.from(data, 'base64'));
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: 1920, maxHeight: 1096, everyNthFrame: 1 });
}
async function stopCapture() {
  if (DRY) return;
  const end = Date.now() / 1000;
  await cdp.send('Page.stopScreencast');
  await wait(300);
  // Liste ffconcat : chaque image dure jusqu'à la suivante.
  const lines = ['ffconcat version 1.0'];
  frames.forEach((f, i) => {
    const next = frames[i + 1]?.t ?? end;
    lines.push(`file '${f.file}'`, `duration ${Math.max(0.001, next - f.t).toFixed(4)}`);
  });
  lines.push(`file '${frames.at(-1).file}'`);
  writeFileSync(`${OUT}/frames.ffconcat`, `${lines.join('\n')}\n`);
}

const marks = [];
const mark = (label) => {
  marks.push({ label, t: Date.now() / 1000 });
  if (DRY) setTimeout(() => page.screenshot({ path: `${OUT}/${String(marks.length).padStart(2, '0')}-${label}.jpg`, type: 'jpeg', quality: 70 }).catch(() => {}), 9000);
};

// ---------- Préparation hors champ ----------
const sarra = (await q(`SELECT p.id FROM profil_tuteur p JOIN compte c ON c.id = p."userId" WHERE c.email = 'sarra@9rayti.tn'`))[0].id;
const yasLogin = await (await fetch(`${API}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: json({ email: 'yasmine@9rayti.tn', password: 'demo1234' }) })).json();
pullLog();


// ---------- Voix off ----------
// say() attend la fin de la phrase précédente, affiche le sous-titre et note l'instant où la phrase commence.
async function hush(extra = 0) {
  const d = speechEnd - Date.now();
  if (d > 0) await wait(d);
  if (extra) await wait(extra);
}
async function say(k) {
  await hush();
  const e = VOICE[k];
  const n = beat(`say:${k}`);
  if (e.cap) await S(([b, w]) => { stage.beacon(b); stage.caption('', w); }, [n, WORDS[k]]);
  else await S((b) => stage.beacon(b), n);
  voiceLog.push({ k, n, t: Date.now() / 1000 });
  speechEnd = Date.now() + DUR[k] * 1000 + 300;
}
const sfx = (kind) => S((b) => stage.beacon(b), beat(kind));
// Instant (s) d'un mot dans une phrase, d'après les sous-titres mot par mot.
const wordAt = (k, re) => (WORDS[k] ?? []).find((w) => re.test(w.h))?.t ?? 0;

// ---------- Caméra, chapitres, panneau ----------
const split = (on) => S((v) => stage.split(v), on);
const zoomOut = async () => { await S(() => stage.zoom(0, 0, 1)); await wait(950); };
async function zoomOn(loc, s = 1.35, dy = 0) {
  await loc.waitFor({ state: 'visible', timeout: 15000 });
  let box = await loc.boundingBox();
  if (!box || box.y < 170 || box.y + box.height > 896) {
    await loc.evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    await wait(900);
    box = await loc.boundingBox();
  }
  await S(([a, b, c]) => stage.zoom(a, b, c), [box.x + box.width / 2, box.y + box.height / 2 + dy, s]);
  await wait(1000);
}
// Carte de chapitre plein écran ; « prep » s'exécute derrière, hors champ.
async function chapter(n, title, sub, prep) {
  await hush();
  await S(([a, b, c, d, bn]) => { stage.beacon(bn); stage.chapter(a, b, c, d); }, [n, TOTAL, title, sub, beat('whoosh')]);
  await wait(450);
  await S(() => { stage.zoom(0, 0, 1); stage.split(false); stage.caption(''); });
  await scene(n, title);
  await say(`ch${n}`);
  const t = Date.now();
  if (prep) await prep();
  await wait(Math.max(0, 1500 - (Date.now() - t)));
  await hush(250);
  await S((bn) => { stage.beacon(bn); stage.chapterHide(); }, beat('swish'));
  await wait(650);
}
// Connexion rapide, faite derrière une carte de chapitre.
async function fastLogin(email, path) {
  // Derrière la carte de chapitre : même session que l'écran de connexion (jeton de POST /api/auth/login),
  // posée dans le stockage local de l'appli (même origine que la page de mise en scène), puis rechargement.
  const session = await (await fetch(`${API}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: json({ email, password: 'demo1234' }) })).json();
  await S((x) => localStorage.setItem('9rayti.session', JSON.stringify(x)), session);
  await S((x) => stage.load(x), path);
  await wait(2200);
}

// =====================================================================
await startCapture();
mark('intro');
await S((bn) => { stage.beacon(bn); stage.intro(true); stage.cursorShow(false); stage.cursor(960, 560, 10); stage.load('/'); stage.watchUrl(); }, beat('intro'));
await wait(400);
await say('intro');
await hush(700);
await S(() => stage.intro(false));
await wait(700);

// 1. Accueil
mark('accueil');
await chapter(1, 'Accueil', 'Au chargement, Angular demande ses données à l\'API.');
await say('a1');
await wait(3000);
await split(true);
await wait(700);
await focus('GET', /^\/api\/stats/, { hold: 9000 });
await wait(600);
const subjects = await q(`SELECT code, "nameFr" FROM matiere ORDER BY "nameFr" LIMIT 5`);
await table({ title: 'table matiere', query: 'SELECT code, "nameFr" FROM matiere ORDER BY "nameFr";', cols: ['code', 'nom affiché'], widths: ['45%', '55%'], rows: subjects.map((s) => [s.code, s.nameFr]), note: 'Les matières de la recherche viennent de cette table.' });
await say('a2');
await hush(900);

// 2. Recherche
mark('recherche');
await chapter(2, 'Recherche d\'un tuteur', 'Filtrer par matière, classer par la qualité des avis.');
await S(() => stage.cursorShow(true));
await say('r1');
const chip = app.locator('.popular').getByRole('link', { name: 'Probabilités' });
await zoomOn(chip, 1.45);
await click(chip);
await wait(500);
await zoomOut();
await wait(900);
await split(true);
await focus('GET', /^\/api\/tutors\?/, { hold: 9000 });
await say('r2');
const rank = await q(`SELECT c."firstName" || ' ' || left(c."lastName", 1) || '.' AS tuteur, p."ratingCount" AS avis,
  round(p."ratingSum"::numeric / nullif(p."ratingCount", 0), 2) AS brute,
  round((4.2 * 5 + p."ratingSum") / (5.0 + p."ratingCount"), 2) AS bayes,
  (4.2 * 5 + p."ratingSum") / (5.0 + p."ratingCount")
    + 1.5 * coalesce(p."requestsAnswered" * 1.0 / nullif(p."requestsReceived", 0), 1)
    + 0.5 * least(log(1 + p."minutesTaught" / 60.0) / 2, 1) AS score
  FROM profil_tuteur p JOIN compte c ON c.id = p."userId" JOIN tarif t ON t."tutorId" = p.id JOIN matiere m ON m.id = t."subjectId"
  WHERE m.code = 'probabilites' AND p.status = 'valide' ORDER BY score DESC LIMIT 3`);
await table({ title: 'tuteurs en probabilités', query: 'moyenne bayésienne = (4,2 × 5 + somme des notes) / (5 + nombre d\'avis)', cols: ['tuteur', 'avis', 'brute', 'bayésienne'], widths: ['34%', '16%', '22%', '28%'], rows: rank.map((r) => [r.tuteur, r.avis, r.brute ?? '—', r.bayes]), hi: 0, note: 'Un 5/5 sur 2 avis ne passe pas devant un 4,9 sur 12 avis.' });
await say('r3');
await hush(800);

// 3. Profil et connexion
mark('connexion');
await chapter(3, 'Profil et connexion', 'Réserver demande un compte : l\'API renvoie un jeton JWT.');
await click(app.locator('app-tutor-card a.stretch').first());
await say('c1');
await wait(2600);
await click(app.getByRole('link', { name: 'Se connecter pour réserver' }));
await wait(1000);
await zoomOn(app.getByLabel('Adresse e-mail'), 1.3, 40);
await login('yasmine@9rayti.tn');
await zoomOut();
await split(true);
await focus('POST', /^\/api\/auth\/login$/, {
  hold: 11000,
  body: (e) => {
    let token = '…';
    try { const r = JSON.parse(e.resBody); token = `${r.token.slice(0, 22)}…`; } catch {}
    return [['→', json({ email: 'yasmine@9rayti.tn', password: '••••••••' })], ['←', json({ token, user: { firstName: 'Yasmine', role: 'etudiant' } })]];
  },
});
await say('c2');
const yas = await q(`SELECT email, role, left("passwordHash", 22) || '…' AS hash FROM compte WHERE email = 'yasmine@9rayti.tn'`);
await table({ title: 'table compte', query: 'SELECT email, role, "passwordHash" FROM compte WHERE email = $1;', cols: ['email', 'rôle', 'passwordHash'], widths: ['42%', '18%', '40%'], rows: yas.map((r) => [r.email, r.role, r.hash]), hi: 0, note: 'Le mot de passe n\'est jamais stocké en clair.' });
await hush(900);

// 4. Réservation
mark('reservation');
await chapter(4, 'Réservation : une transaction', 'Deux étudiants ne peuvent pas prendre la même heure.');
await say('b1');
await click(app.getByRole('radio').first());
await wait(500);
const pay = app.getByRole('radio', { name: /Carte bancaire/ });
await pay.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'smooth' }));
await wait(900);
await zoomOn(pay, 1.3, 50);
await click(pay);
await wait(400);
await click(app.getByRole('button', { name: 'Envoyer la demande' }));
await app.getByRole('status').filter({ hasText: 'Demande envoyée' }).waitFor({ timeout: 10000 }).catch(() => {});
await sfx('chime');
await wait(900);
await zoomOut();
await split(true);
const booking = await focus('POST', /^\/api\/requests$/, {
  hold: 14000,
  body: (e) => {
    let sent = {};
    try { sent = JSON.parse(e.req.postData() ?? '{}'); } catch {}
    let back = {};
    try { const r = JSON.parse(e.resBody); back = { id: `${String(r.id).slice(0, 8)}…`, state: r.state ?? 'en_attente' }; } catch {}
    const show = Object.fromEntries(Object.entries(sent).map(([k, v]) => [k, typeof v === 'string' && UUID.test(v) ? `${v.slice(0, 8)}…` : v]));
    return [['→', json(show)], ['←', json(back)]];
  },
});
await say('b2');
const dem = await q(`SELECT d.id, s."firstName" AS etudiant, tc."firstName" AS tuteur, d.state, d."startsAt", d."expiresAt" FROM demande d
  JOIN compte s ON s.id = d."studentId" JOIN profil_tuteur p ON p.id = d."tutorId" JOIN compte tc ON tc.id = p."userId" ORDER BY d."createdAt" DESC LIMIT 3`);
const newReq = dem[0];
await table({ title: 'table demande', query: 'SELECT … FROM demande ORDER BY "createdAt" DESC LIMIT 3;', cols: ['étudiant', 'tuteur', 'état', 'début', 'expire'], widths: ['18%', '16%', '22%', '22%', '22%'], rows: dem.map((r) => [r.etudiant, r.tuteur, r.state, fmt(r.startsAt), fmt(r.expiresAt)]), hi: 0, note: 'Sans réponse sous 12 h, la demande expire et Yasmine est remboursée.' });
await say('b3');
await hush(900);

// 5. Messagerie
mark('messagerie');
await chapter(5, 'Messagerie : coordonnées masquées', 'Le serveur masque numéros, e-mails et liens avant d\'écrire.');
await click(app.getByRole('link', { name: 'Écrire à Sarra' }).first());
await say('m1');
await wait(1600);
const box = app.getByRole('textbox', { name: 'Écris ton message…' });
await zoomOn(box, 1.3, 0);
await type(box, 'Bonjour Sarra ! Mon numéro c\'est 22 345 678, écris-moi sur WhatsApp', 36);
await wait(300);
await box.press('Enter');
await wait(2200);
await zoomOut();
await split(true);
await focus('POST', /^\/api\/messages\//, {
  hold: 12000,
  body: (e) => {
    let back = {};
    try { const r = JSON.parse(e.resBody); back = { body: r.body, masked: r.masked }; } catch {}
    return [['→', json({ body: 'Bonjour Sarra ! Mon numéro c\'est 22 345 678, écris-moi sur WhatsApp' })], ['←', json(back)]];
  },
});
await say('m2');
const msgs = await q(`SELECT "fromRole", body, masked FROM message WHERE "studentId" = (SELECT id FROM compte WHERE email = 'yasmine@9rayti.tn') ORDER BY "createdAt" DESC LIMIT 2`);
await table({ title: 'table message', query: 'SELECT "fromRole", body, masked FROM message ORDER BY "createdAt" DESC LIMIT 2;', cols: ['de', 'body', 'masked'], widths: ['17%', '63%', '20%'], rows: msgs.map((m) => [m.fromRole, m.body, String(m.masked)]), hi: 0 });
await hush(900);

// 6. Côté tuteur, temps réel
mark('tuteur');
await chapter(6, 'Côté tuteur, en temps réel', 'Le serveur pousse les notifications (Server-Sent Events).', () => fastLogin('sarra@9rayti.tn', '/espace-tuteur'));
await say('t1');
await wait(2600);
const bell = app.locator('app-notification-bell button').first();
await zoomOn(bell, 1.5, 60);
// Yasmine écrit depuis son téléphone (requête envoyée hors du navigateur filmé), pendant la phrase qui l'explique.
await say('t2');
await wait(Math.max(300, wordAt('t2', /^ding/) * 1000 - 350));
const t0 = Date.now();
const sent = await fetch(`${API}/api/messages/${sarra}`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${yasLogin.token}` }, body: json({ body: 'Merci ! Je serai là à l\'heure 🙂' }) });
const t1 = Date.now();
await sfx('bell');
await wait(3000);
await zoomOut();
await split(true);
await S((x) => stage.http(x), { id: 'ext', method: 'POST', path: '/api/messages/… (téléphone de Yasmine)', status: sent.status, ms: t1 - t0 });
await wait(300);
pinnedUntil = Date.now() + 7000;
await S((x) => stage.sql(x), condense(sqlBetween(t0, t1 + 8)));
await S((x) => stage.body(x), [['→', json({ body: 'Merci ! Je serai là à l\'heure 🙂' })], ['SSE', 'event: message → poussé à Sarra, sans rechargement']]);
await wait(5200);
await split(false);
await S(() => stage.caption(''));
await wait(900);
const card = app.locator('article.lrow').filter({ hasText: 'Yasmine' }).first();
const accept = card.getByRole('button', { name: 'Accepter' });
await zoomOn(accept, 1.35);
await click(accept);
await wait(300);
await sfx('chime');
await wait(400);
await zoomOut();
await split(true);
await focus('POST', /^\/api\/requests\/[0-9a-f-]{36}\/accept$/, { hold: 12000, body: () => [['→', 'POST /api/requests/:id/accept'], ['←', json({ state: 'acceptee' })]] });
await say('t3');
const acc = await q(`SELECT state, "answeredAt", "jitsiRoom" FROM demande WHERE id = $1`, [newReq.id]);
await table({ title: 'table demande', query: 'SELECT state, "answeredAt", "jitsiRoom" FROM demande WHERE id = $1;', cols: ['état', 'répondu le', 'salle'], widths: ['38%', '27%', '35%'], rows: acc.map((r) => [{ from: 'en_attente', to: r.state }, fmt(r.answeredAt), r.jitsiRoom]), hi: 0 });
await hush(900);

// 7. Revenus
mark('revenus');
await chapter(7, 'Revenus du tuteur', 'Une agrégation SQL sur 12 semaines.');
await click(app.getByRole('tab', { name: 'Revenus' }));
await say('v1');
await wait(2200);
await split(true);
await focus('GET', /^\/api\/tutor\/revenue/, { hold: 8000 });
const rev = await q(`SELECT to_char(date_trunc('week', d."doneAt"), 'DD/MM') AS semaine, count(*)::int AS cours, sum(d."amountMillimes")::int AS total
  FROM demande d WHERE d."tutorId" = $1 AND d.state IN ('faite', 'versee') GROUP BY date_trunc('week', d."doneAt") ORDER BY date_trunc('week', d."doneAt") DESC LIMIT 4`, [sarra]);
await table({ title: 'vérification en SQL', query: 'SELECT date_trunc(\'week\', "doneAt"), count(*), sum("amountMillimes") … GROUP BY 1', cols: ['semaine du', 'cours', 'total'], widths: ['36%', '24%', '40%'], rows: rev.map((r) => [r.semaine, r.cours, dt(r.total)]), hi: 0, note: 'Les mêmes chiffres, recalculés directement dans PostgreSQL.' });
await hush(900);

// 8. Administration
mark('admin');
await chapter(8, 'Administration', 'Trancher un signalement et rembourser en crédits.', () => fastLogin('admin@9rayti.tn', '/admin'));
await say('d1');
await wait(2400);
await split(true);
await focus('GET', /^\/api\/admin\/overview/, { hold: 7000 });
const states = await q(`SELECT state, count(*)::int AS n FROM demande GROUP BY state ORDER BY n DESC LIMIT 5`);
await table({ title: 'table demande', query: 'SELECT state, count(*) FROM demande GROUP BY state ORDER BY 2 DESC;', cols: ['état', 'nombre'], widths: ['60%', '40%'], rows: states.map((r) => [r.state, r.n]) });
await wait(4200);
await split(false);
await say('d2');
await wait(900);
await click(app.getByRole('tab', { name: /Signalements/ }));
await wait(1100);
await click(app.getByRole('button', { name: 'Trancher' }).first());
await wait(700);
const note = app.getByLabel('Note de décision');
await zoomOn(note, 1.3, 40);
await type(note, 'Le tuteur est arrivé avec 25 minutes de retard.', 30);
await click(app.getByRole('button', { name: 'Confirmer la décision' }));
await wait(800);
await zoomOut();
await split(true);
await focus('POST', /^\/api\/admin\/reports\/[0-9a-f-]{36}\/resolve$/, { hold: 12000, body: () => [['→', json({ decision: 'rembourser', note: 'Le tuteur est arrivé avec 25 minutes de retard.' })], ['←', json({ state: 'remboursee' })]] });
await say('d3');
const mv = await q(`SELECT c."firstName" AS compte, m."amountMillimes" AS montant, m.reason, m.label FROM mouvement_credit m JOIN compte c ON c.id = m."userId" ORDER BY m."createdAt" DESC, m.id DESC LIMIT 3`);
await table({ title: 'table mouvement_credit', query: 'SELECT … FROM mouvement_credit ORDER BY "createdAt" DESC LIMIT 3;', cols: ['compte', 'montant', 'motif', 'libellé'], widths: ['16%', '20%', '24%', '40%'], rows: mv.map((r) => [r.compte, `${r.montant > 0 ? '+' : ''}${dt(r.montant)}`, r.reason, r.label]), hi: 0 });
await hush(900);

// 9. Swagger et schéma
mark('swagger');
await chapter(9, 'API documentée, base en 16 tables', 'Swagger (OpenAPI) et migrations TypeORM.', async () => {
  await S(() => { stage.load('/api/docs'); stage.url('localhost:3000', '/api/docs'); stage.cursorShow(false); });
  await wait(1200);
});
await say('s1');
await wait(2000);
await split(true);
const counts = await q(`SELECT relname AS t, n_live_tup::int AS n FROM pg_stat_user_tables WHERE relname <> 'migrations' ORDER BY relname`);
const trios = [];
for (let i = 0; i < counts.length; i += 3) trios.push([0, 1, 2].flatMap((k) => [counts[i + k]?.t ?? '', counts[i + k]?.n ?? '']));
await S((x) => stage.http(x), { id: 'docs', method: 'GET', path: '/api/docs (documentation Swagger)', status: 200, ms: null });
await S((x) => stage.sql(x), ['-- schéma créé au démarrage par la migration SchemaInitial', 'SELECT * FROM "migrations"']);
await table({ title: '16 tables', query: 'SELECT relname, n_live_tup FROM pg_stat_user_tables;', cols: ['table', 'lignes', 'table', 'lignes', 'table', 'lignes'], widths: ['23%', '10%', '23%', '10%', '24%', '10%'], rows: trios, compact: true });
await wait(1500);
const docs = page.frames().find((f) => f.url().includes('/api/docs'));
if (docs) await docs.evaluate(() => window.scrollTo({ top: 700, behavior: 'smooth' })).catch(() => {});
await hush(1500);

// Fin
mark('outro');
await S((bn) => { stage.beacon(bn); stage.outro(true); }, beat('outro'));
await wait(500);
await say('outro');
await hush(800);
mark('end');
await stopCapture();
writeFileSync(`${OUT}/marks.json`, JSON.stringify({ start: frames[0]?.t ?? null, marks, voice: voiceLog, beats }, null, 1));
console.log(`images : ${frames.length}, durée : ${frames.length ? (marks.at(-1).t - frames[0].t).toFixed(1) : '?'} s`);
await browser.close();
await db.end();
