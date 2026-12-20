/**
 * « La base en direct » (npm run db:watch) : affiche dans un terminal les tables qui bougent quand
 * on utilise le site, et met en évidence chaque ligne ajoutée et chaque valeur modifiée, avec
 * l'ancienne et la nouvelle valeur. Ce fichier ne contient que des fonctions pures (testées dans
 * db-watch-core.spec.ts) ; la connexion et la boucle sont dans db-watch.ts.
 */
export type Row = Record<string, unknown>;

export interface Column {
  key: string;
  label: string;
  width: number;
  kind?: 'date' | 'dt' | 'signed-dt' | 'bool' | 'id';
}

export interface Watch {
  table: string;
  title: string;
  columns: Column[];
  /** Les lignes affichées. */
  sql: string;
  /**
   * Toute la table, mêmes colonnes : sert de point de comparaison, pour qu'une ligne qui entre dans
   * l'affichage parce qu'elle vient de changer (heure réservée, demande acceptée) apparaisse comme
   * modifiée, avec l'ancienne valeur, et non comme ajoutée.
   */
  baseline?: string;
}

export interface Change {
  table: string;
  id: string;
  kind: 'ajout' | 'modif';
  row: Row;
  cells: { key: string; from: unknown; to: unknown }[];
}

const who = (alias: string) => `${alias}."firstName" || ' ' || left(${alias}."lastName", 1) || '.'`;

const DEMANDE = `SELECT d.id, d.state AS etat, d."startsAt" AS debut, ${who('s')} AS etudiant, ${who('u')} AS tuteur,
    m.code AS matiere, d."amountMillimes" + d."feeMillimes" AS paye, d."payWith" AS paiement
  FROM demande d
  JOIN compte s ON s.id = d."studentId"
  JOIN profil_tuteur p ON p.id = d."tutorId" JOIN compte u ON u.id = p."userId"
  JOIN matiere m ON m.id = d."subjectId"`;
const CRENEAU = `SELECT c.id, ${who('u')} AS tuteur, c."startsAt" AS debut, c.booked AS reserve
  FROM creneau c JOIN profil_tuteur p ON p.id = c."tutorId" JOIN compte u ON u.id = p."userId"`;

/** Les tables regardées : celles que change une réservation, un message ou une réponse du tuteur. */
export const WATCHES: Watch[] = [
  {
    table: 'demande',
    title: 'demande — les 5 demandes les plus récemment créées ou modifiées',
    columns: [
      { key: 'id', label: 'id', width: 9, kind: 'id' },
      { key: 'etat', label: 'état', width: 26 },
      { key: 'debut', label: 'début', width: 12, kind: 'date' },
      { key: 'etudiant', label: 'étudiant', width: 12 },
      { key: 'tuteur', label: 'tuteur', width: 12 },
      { key: 'matiere', label: 'matière', width: 14 },
      { key: 'paye', label: 'payé', width: 7, kind: 'dt' },
      { key: 'paiement', label: 'par', width: 8 },
    ],
    // dernière activité déjà passée (les données de démonstration ont des dates à venir, et un versement est planifié 24 h après le cours)
    sql: `${DEMANDE} ORDER BY GREATEST(${['createdAt', 'answeredAt', 'doneAt', 'payoutAt'].map((c) => `CASE WHEN d."${c}" <= now() THEN d."${c}" END`).join(', ')}) DESC NULLS LAST, d.id LIMIT 5`,
    baseline: DEMANDE,
  },
  {
    table: 'creneau',
    title: 'creneau — heures des dernières demandes et prochaines heures libres',
    columns: [
      { key: 'id', label: 'id', width: 6 },
      { key: 'tuteur', label: 'tuteur', width: 12 },
      { key: 'debut', label: 'début', width: 12, kind: 'date' },
      { key: 'reserve', label: 'réservée', width: 12, kind: 'bool' },
    ],
    sql: `${CRENEAU}
          WHERE c.id IN (SELECT "slotId" FROM demande WHERE "slotId" IS NOT NULL ORDER BY "createdAt" DESC LIMIT 3)
             OR c.id IN (SELECT id FROM creneau WHERE NOT booked AND "startsAt" > now() ORDER BY "startsAt" LIMIT 3)
          ORDER BY c."startsAt"`,
    baseline: CRENEAU,
  },
  {
    table: 'mouvement_credit',
    title: 'mouvement_credit — les 5 derniers mouvements (solde = somme des mouvements)',
    columns: [
      { key: 'id', label: 'id', width: 5 },
      { key: 'compte', label: 'compte', width: 12 },
      { key: 'motif', label: 'motif', width: 14 },
      { key: 'montant', label: 'montant', width: 9, kind: 'signed-dt' },
      { key: 'solde', label: 'solde après', width: 11, kind: 'dt' },
      { key: 'le', label: 'le', width: 12, kind: 'date' },
    ],
    sql: `SELECT id, compte, motif, montant, solde, le FROM (
            SELECT mc.id, ${who('c')} AS compte, mc.reason AS motif, mc."amountMillimes" AS montant,
              SUM(mc."amountMillimes") OVER (PARTITION BY mc."userId" ORDER BY mc.id) AS solde, mc."createdAt" AS le
            FROM mouvement_credit mc JOIN compte c ON c.id = mc."userId") t
          ORDER BY id DESC LIMIT 5`,
  },
  {
    table: 'message',
    title: 'message — les 4 derniers messages, tels qu’enregistrés',
    columns: [
      { key: 'id', label: 'id', width: 9, kind: 'id' },
      { key: 'de', label: 'de', width: 9 },
      { key: 'a', label: 'à', width: 9 },
      { key: 'texte', label: 'texte enregistré', width: 46 },
      { key: 'masque', label: 'masqué', width: 12, kind: 'bool' },
    ],
    sql: `SELECT m.id,
            CASE m."fromRole" WHEN 'etudiant' THEN s."firstName" ELSE u."firstName" END AS de,
            CASE m."fromRole" WHEN 'etudiant' THEN u."firstName" ELSE s."firstName" END AS a,
            m.body AS texte, m.masked AS masque
          FROM message m
          JOIN compte s ON s.id = m."studentId"
          JOIN profil_tuteur p ON p.id = m."tutorId" JOIN compte u ON u.id = p."userId"
          ORDER BY m."createdAt" DESC LIMIT 4`,
  },
  {
    table: 'notification',
    title: 'notification — les 4 dernières (envoyées en direct par SSE)',
    columns: [
      { key: 'id', label: 'id', width: 9, kind: 'id' },
      { key: 'pour', label: 'pour', width: 10 },
      { key: 'type', label: 'type', width: 22 },
      { key: 'le', label: 'le', width: 12, kind: 'date' },
      { key: 'lue', label: 'lue', width: 12, kind: 'bool' },
    ],
    sql: `SELECT n.id, c."firstName" AS pour, n.type, n."createdAt" AS le, n."readAt" IS NOT NULL AS lue
          FROM notification n JOIN compte c ON c.id = n."userId"
          ORDER BY n."createdAt" DESC LIMIT 4`,
  },
];

const same = (a: unknown, b: unknown) =>
  a instanceof Date && b instanceof Date ? a.getTime() === b.getTime() : JSON.stringify(a) === JSON.stringify(b);

/** Lignes ajoutées et valeurs modifiées entre deux lectures (au premier passage, rien n'est « nouveau »). */
export function diffRows(table: string, before: Row[] | undefined, after: Row[]): Change[] {
  if (!before) return [];
  const old = new Map(before.map((r) => [String(r.id), r]));
  const changes: Change[] = [];
  for (const row of after) {
    const id = String(row.id);
    const prev = old.get(id);
    if (!prev) {
      changes.push({ table, id, kind: 'ajout', row, cells: [] });
      continue;
    }
    const cells = Object.keys(row)
      .filter((k) => !same(prev[k], row[k]))
      .map((k) => ({ key: k, from: prev[k], to: row[k] }));
    if (cells.length) changes.push({ table, id, kind: 'modif', row, cells });
  }
  return changes;
}

const DATE = new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'Africa/Tunis',
});
const TIME = new Intl.DateTimeFormat('fr-FR', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
  timeZone: 'Africa/Tunis',
});
export const clock = (d: Date) => TIME.format(d);

const dt = (millimes: number) =>
  `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 }).format(millimes / 1000)} DT`;

/** Une valeur telle qu'on veut la lire : date de Tunis, montant en DT, oui / non, identifiant court. */
export function show(value: unknown, kind?: Column['kind']): string {
  if (value === null || value === undefined) return '—';
  if (kind === 'date') return DATE.format(new Date(value as string));
  if (kind === 'dt') return dt(Number(value));
  if (kind === 'signed-dt')
    return `${Number(value) > 0 ? '+' : Number(value) < 0 ? '−' : ''}${dt(Math.abs(Number(value)))}`;
  if (kind === 'bool') return value ? 'oui' : 'non';
  const text =
    typeof value === 'string' ? value : typeof value === 'object' ? JSON.stringify(value) : `${value as number}`;
  if (kind === 'id') return `${text.slice(0, 8)}…`;
  return text.replace(/\s+/g, ' ');
}

const fit = (s: string, w: number) => (s.length > w ? `${s.slice(0, w - 1)}…` : s.padEnd(w));

export interface Paint {
  bold: (s: string) => string;
  dim: (s: string) => string;
  added: (s: string) => string;
  changed: (s: string) => string;
}
const ansi = (code: string) => (s: string) => `\x1b[${code}m${s}\x1b[0m`;
export const COLORS: Paint = { bold: ansi('1'), dim: ansi('2'), added: ansi('1;32'), changed: ansi('1;30;43') };
export const PLAIN: Paint = { bold: (s) => s, dim: (s) => s, added: (s) => s, changed: (s) => s };

/** Une phrase par changement, pour le journal en bas de l'écran. */
export function describeChange(w: Watch, c: Change): string {
  const label = (k: string) => w.columns.find((col) => col.key === k)?.label ?? k;
  const kind = (k: string) => w.columns.find((col) => col.key === k)?.kind;
  const id = kind('id') === 'id' ? show(c.id, 'id') : c.id;
  if (c.kind === 'ajout') {
    const facts = w.columns
      .filter((col) => col.key !== 'id')
      .slice(0, 4)
      .map((col) => show(c.row[col.key], col.kind))
      .join(', ');
    return `+ nouvelle ligne dans ${w.table} : ${facts}`;
  }
  return `~ ${w.table} ${id} : ${c.cells.map((x) => `${label(x.key)} ${show(x.from, kind(x.key))} → ${show(x.to, kind(x.key))}`).join(', ')}`;
}

/** L'écran entier : chaque table, ses lignes, les changements récents en couleur, puis le journal. */
export function render(
  snapshot: Map<string, { rows: Row[]; total: number }>,
  recent: Map<string, Change>,
  journal: string[],
  meta: { where: string; now: Date },
  paint: Paint = COLORS,
): string {
  const out: string[] = [
    `${paint.bold('9rayti · la base en direct')}  ${paint.dim(`${meta.where} · ${clock(meta.now)} · actualisé chaque seconde · Ctrl+C pour quitter`)}`,
    paint.dim(
      'Utilise le site à côté : chaque ligne ajoutée apparaît en vert (+), chaque valeur modifiée en jaune (ancienne → nouvelle).',
    ),
  ];
  for (const w of WATCHES) {
    const snap = snapshot.get(w.table);
    out.push(
      '',
      `${paint.bold(w.title)}${snap ? paint.dim(`  (${snap.total} ligne${snap.total > 1 ? 's' : ''} au total)`) : ''}`,
    );
    out.push(paint.dim(`  ${w.columns.map((c) => fit(c.label, c.width)).join(' ')}`));
    for (const row of snap?.rows ?? []) {
      const change = recent.get(`${w.table}:${String(row.id)}`);
      const cells = w.columns.map((col) => {
        const moved = change?.kind === 'modif' ? change.cells.find((x) => x.key === col.key) : undefined;
        if (moved) return paint.changed(fit(`${show(moved.from, col.kind)} → ${show(moved.to, col.kind)}`, col.width));
        const text = fit(show(row[col.key], col.kind), col.width);
        return change?.kind === 'ajout' ? paint.added(text) : text;
      });
      out.push(`${change?.kind === 'ajout' ? paint.added('+') : change ? paint.changed('~') : ' '} ${cells.join(' ')}`);
    }
  }
  out.push('', paint.bold('Journal des changements'));
  out.push(
    ...(journal.length
      ? journal
      : [paint.dim('  (rien pour l’instant : réserve un cours, accepte-le, envoie un message…)')]),
  );
  return `${out.join('\n')}\n`;
}
