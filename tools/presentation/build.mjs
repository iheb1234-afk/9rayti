// Construit la présentation dynamique : un seul fichier HTML autonome (polices, captures et
// données embarquées), lisible hors ligne et publié sur GitHub Pages sous /9rayti/presentation/.
//
//   node tools/presentation/build.mjs        (depuis la racine du dépôt, après npm install dans frontend/)
//
// Les démonstrations de la présentation exécutent le vrai code du serveur, compilé ici :
// la machine à états des demandes, le masquage des coordonnées et les règles du conseiller IA.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const req = createRequire(join(root, 'frontend', 'package.json'));
const ts = req('typescript');
const QRCode = req('qrcode');
const read = (p, enc = 'utf8') => readFileSync(join(root, p), enc);

/** Compile un fichier TypeScript du serveur en JavaScript pour le navigateur, dans un espace de noms. */
function serverModule(path, names) {
  const js = ts
    .transpileModule(read(path), { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext } })
    .outputText.replace(/^export (?=(const|function|class|let) )/gm, '')
    .replace(/^export \{\};?$/gm, '');
  return `(() => {\n${js}\nreturn { ${names.join(', ')} };\n})()`;
}

/** Les 16 tables et leurs clés étrangères, lues dans la migration (la source du schéma). */
function tables() {
  const sql = read('backend/src/database/migrations/1797568476437-SchemaInitial.ts');
  const out = {};
  for (const m of sql.matchAll(/CREATE TABLE "(\w+)" \((.*?)\)`/g)) {
    const cols = [];
    for (const part of m[2].split(/, (?=")/)) {
      const c = part.match(/^"(\w+)" ([a-z ]+?(?:\(\d+\))?)(?: NOT NULL| DEFAULT| CONSTRAINT|$)/i);
      if (c) cols.push({ name: c[1], type: c[2].replace('character varying', 'varchar').replace('TIMESTAMP WITH TIME ZONE', 'timestamptz') });
    }
    out[m[1]] = { cols, fks: [] };
  }
  for (const m of sql.matchAll(/ALTER TABLE "(\w+)" ADD CONSTRAINT "\w+" FOREIGN KEY \("(\w+)"\) REFERENCES "(\w+)"/g)) {
    out[m[1]]?.fks.push({ col: m[2], ref: m[3] });
  }
  return out;
}

/** Quelques textes de l'accueil dans les trois langues, tirés des vrais fichiers de traduction. */
function texts() {
  const keys = ['kick', 'h1a', 'h1b', 'h1c', 'lead', 'cta1', 'cta2', 'pick', 'go'];
  const nav = ['find', 'sessions', 'teach', 'login'];
  return Object.fromEntries(
    ['fr', 'ar', 'en'].map((l) => {
      const d = JSON.parse(read(`frontend/public/i18n/${l}.json`));
      return [l, { ...Object.fromEntries(keys.map((k) => [k, d.home[k]])), nav: nav.map((k) => d.nav[k]) }];
    }),
  );
}

const dataUri = (path, type) => `data:${type};base64,${readFileSync(join(root, path)).toString('base64')}`;

const qr = async (url) =>
  (await QRCode.toString(url, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#0b3c78', light: '#0000' } })).replace(
    '<svg ',
    '<svg role="img" aria-label="QR code" ',
  );

const stats = JSON.parse(readFileSync(join(here, 'chiffres.json'), 'utf8'));
const data = JSON.parse(readFileSync(join(here, 'data.json'), 'utf8'));
let html = readFileSync(join(here, 'deck.html'), 'utf8');
const js = readFileSync(join(here, 'deck.js'), 'utf8');

const script = `
const Etats = ${serverModule('backend/src/requests/request-state.ts', ['canApply', 'nextState', 'REFUND_STATES', 'CLASSROOM_STATES'])};
const Masquage = ${serverModule('backend/src/messages/contact-masking.ts', ['maskContactInfo', 'MASK'])};
const Conseiller = ${serverModule('backend/src/advisor/advisor-rules.ts', ['adviseByRules', 'analyseNeed'])};
const DATA = ${JSON.stringify({ ...data, tables: tables(), texts: texts(), stats })};
${js}`;

html = html
  .replace(/@@FONT:([\w.-]+)@@/g, (_, f) => dataUri(`tools/video/stage/fonts/${f}`, 'font/woff2'))
  .replace(/@@IMG:([\w.-]+)@@/g, (_, f) => dataUri(`docs/captures/objectif4/${f}`, f.endsWith('.gif') ? 'image/gif' : 'image/png'))
  .replace(/@@POSTER@@/g, () => dataUri('docs/video/poster.jpg', 'image/jpeg'))
  .replace(/@@STAT:([\w.]+)@@/g, (_, k) => String(k.split('.').reduce((o, p) => o[p], stats)))
  .replace('/*@@SCRIPT@@*/', () => script);
for (const [key, url] of Object.entries(stats.liens)) html = html.replace(`@@QR:${key}@@`, await qr(url));

const out = join(root, 'docs', 'presentation', 'index.html');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log(`docs/presentation/index.html : ${(html.length / 1024 / 1024).toFixed(2)} Mo`);
