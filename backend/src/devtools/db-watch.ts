import '../load-env'; // DATABASE_URL de backend/.env, s'il existe
import { DataSource } from 'typeorm';
import { COLORS, Change, PLAIN, Row, WATCHES, clock, describeChange, diffRows, render } from './db-watch-core';

/**
 * npm run db:watch : se connecte à la base (DATABASE_URL, sinon la base locale du README), relit
 * chaque seconde les tables de WATCHES et redessine l'écran. Les changements restent en couleur
 * 10 secondes et s'ajoutent au journal. Options : --once (une seule lecture), --no-color
 * (FORCE_COLOR=1 garde les couleurs hors d'un terminal).
 */
async function main() {
  const url = process.env.DATABASE_URL ?? 'postgres://rayti:rayti@localhost:5433/rayti';
  const where = url.replace(/\/\/([^:/@]+):[^@]*@/, '//$1@'); // sans le mot de passe
  const once = process.argv.includes('--once');
  const tty = process.stdout.isTTY || process.env.FORCE_COLOR === '1';
  const paint = process.argv.includes('--no-color') || !tty ? PLAIN : COLORS;
  const db = new DataSource({ type: 'postgres', url }); // aucune entité : de simples lectures SQL
  try {
    await db.initialize();
  } catch (e) {
    console.error(`Impossible de joindre PostgreSQL (${where}) : ${(e as Error).message}`);
    console.error('Lance d’abord la base (npm run db:local) puis l’API (npm run start:dev).');
    process.exit(1);
  }

  let previous = new Map<string, Row[]>(); // lecture précédente de chaque table (toute la table si baseline)
  const baselines = new Map<string, Row[]>();
  const recent = new Map<string, { change: Change; at: number }>();
  const journal: string[] = [];

  const tick = async () => {
    const snapshot = new Map<string, { rows: Row[]; total: number }>();
    for (const w of WATCHES) {
      const [rows, count, all] = await Promise.all([
        db.query<Row[]>(w.sql),
        db.query<{ n: string }[]>(`SELECT count(*) AS n FROM "${w.table}"`),
        w.baseline ? db.query<Row[]>(w.baseline) : Promise.resolve(null),
      ]);
      snapshot.set(w.table, { rows, total: Number(count[0].n) });
      baselines.set(w.table, all ?? rows);
      for (const c of diffRows(w.table, previous.get(w.table), rows)) {
        recent.set(`${c.table}:${c.id}`, { change: c, at: Date.now() });
        journal.unshift(`  ${clock(new Date())}  ${describeChange(w, c)}`);
      }
    }
    journal.splice(8);
    for (const [k, r] of recent) if (Date.now() - r.at > 10_000) recent.delete(k);
    previous = new Map(baselines);
    const screen = render(
      snapshot,
      new Map([...recent].map(([k, r]) => [k, r.change])),
      journal,
      { where, now: new Date() },
      paint,
    );
    process.stdout.write(once ? screen : `\x1b[H\x1b[2J${screen}`);
  };

  await tick();
  if (once) return db.destroy();
  let busy = false;
  const timer = setInterval(() => {
    if (busy) return;
    busy = true;
    tick()
      .catch((e: Error) => process.stdout.write(`\nLecture impossible : ${e.message}\n`))
      .finally(() => (busy = false));
  }, 1000);
  process.on('SIGINT', () => {
    clearInterval(timer);
    void db.destroy().finally(() => process.exit(0));
  });
}

void main();
