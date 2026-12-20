import { Change, PLAIN, Row, WATCHES, describeChange, diffRows, render, show } from './db-watch-core';

const demande = WATCHES.find((w) => w.table === 'demande')!;
const creneau = WATCHES.find((w) => w.table === 'creneau')!;
const credits = WATCHES.find((w) => w.table === 'mouvement_credit')!;
const row = (p: Row): Row => ({
  id: 'a30ffaa2-fa38-4cdb-8d84-9d86ba8862c1',
  etat: 'en_attente',
  debut: new Date('2026-12-21T17:00:00.000Z'),
  etudiant: 'Omar B.',
  tuteur: 'Sarra B.',
  matiere: 'probabilites',
  paye: 23_000,
  paiement: 'credits',
  ...p,
});

describe('La base en direct (db:watch)', () => {
  describe('diffRows', () => {
    it('premier passage : rien n’est signalé', () => {
      expect(diffRows('demande', undefined, [row({})])).toEqual([]);
    });

    it('ligne qui n’existait pas : ajout', () => {
      const after = [row({ id: 'nouvelle' }), row({})];
      expect(diffRows('demande', [row({})], after)).toEqual([
        { table: 'demande', id: 'nouvelle', kind: 'ajout', row: after[0], cells: [] },
      ]);
    });

    it('valeur modifiée : ancienne et nouvelle valeur', () => {
      const changes = diffRows('demande', [row({})], [row({ etat: 'acceptee' })]);
      expect(changes).toEqual([
        expect.objectContaining({ kind: 'modif', cells: [{ key: 'etat', from: 'en_attente', to: 'acceptee' }] }),
      ]);
    });

    it('dates égales mais objets différents : pas de changement', () => {
      expect(diffRows('demande', [row({})], [row({ debut: new Date('2026-12-21T17:00:00.000Z') })])).toEqual([]);
    });

    it('une ligne qui sort de l’affichage n’est pas un changement', () => {
      expect(diffRows('demande', [row({}), row({ id: 'ancienne' })], [row({})])).toEqual([]);
    });

    it('comparée à toute la table, une ligne qui entre dans l’affichage parce qu’elle a changé est une modification', () => {
      const all = [
        { id: 1, reserve: false },
        { id: 3, reserve: false },
      ];
      expect(diffRows('creneau', all, [{ id: 3, reserve: true }])).toEqual([
        expect.objectContaining({ id: '3', kind: 'modif', cells: [{ key: 'reserve', from: false, to: true }] }),
      ]);
    });
  });

  describe('show', () => {
    it.each([
      [null, undefined, '—'],
      [23_000, 'dt', '23 DT'],
      [17_500, 'dt', '17,5 DT'],
      [-23_000, 'signed-dt', '−23 DT'],
      [25_000, 'signed-dt', '+25 DT'],
      [true, 'bool', 'oui'],
      [false, 'bool', 'non'],
      ['a30ffaa2-fa38-4cdb-8d84-9d86ba8862c1', 'id', 'a30ffaa2…'],
      ['2026-12-21T17:00:00.000Z', 'date', '21/12 18:00'],
      ['ligne\n  sur   deux', undefined, 'ligne sur deux'],
    ])('%p (%s) → %s', (value, kind, text) => {
      expect(show(value, kind as never)).toBe(text);
    });
  });

  describe('describeChange', () => {
    it('ajout : les premières colonnes, sans l’identifiant', () => {
      const c: Change = { table: 'demande', id: 'x', kind: 'ajout', row: row({}), cells: [] };
      expect(describeChange(demande, c)).toBe(
        '+ nouvelle ligne dans demande : en_attente, 21/12 18:00, Omar B., Sarra B.',
      );
    });

    it('modification : libellé de la colonne, ancienne → nouvelle valeur', () => {
      const c: Change = {
        table: 'creneau',
        id: '3',
        kind: 'modif',
        row: {},
        cells: [{ key: 'reserve', from: false, to: true }],
      };
      expect(describeChange(creneau, c)).toBe('~ creneau 3 : réservée non → oui');
    });

    it('identifiant long raccourci', () => {
      const c: Change = {
        table: 'demande',
        id: row({}).id as string,
        kind: 'modif',
        row: {},
        cells: [{ key: 'etat', from: 'en_attente', to: 'acceptee' }],
      };
      expect(describeChange(demande, c)).toBe('~ demande a30ffaa2… : état en_attente → acceptee');
    });

    it('montants signés dans le journal des crédits', () => {
      const c: Change = {
        table: 'mouvement_credit',
        id: '9',
        kind: 'ajout',
        row: { id: 9, compte: 'Omar B.', motif: 'paiement', montant: -23_000, solde: 2_000 },
        cells: [],
      };
      expect(describeChange(credits, c)).toBe(
        '+ nouvelle ligne dans mouvement_credit : Omar B., paiement, −23 DT, 2 DT',
      );
    });
  });

  describe('render', () => {
    const now = new Date('2026-12-20T01:52:23.000Z');
    const snapshot = new Map([
      ['demande', { rows: [row({ etat: 'acceptee' }), row({ id: 'b', etat: 'faite' })], total: 75 }],
      [
        'creneau',
        { rows: [{ id: 3, tuteur: 'Sarra B.', debut: '2026-12-22T17:00:00.000Z', reserve: true }], total: 124 },
      ],
    ]);

    it('affiche chaque table, son total, et un message tant que rien n’a changé', () => {
      const screen = render(snapshot, new Map(), [], { where: 'postgres://rayti@localhost:5433/rayti', now }, PLAIN);
      expect(screen).toContain('9rayti · la base en direct  postgres://rayti@localhost:5433/rayti · 02:52:23');
      expect(screen).toContain('demande — les 5 demandes les plus récemment créées ou modifiées  (75 lignes au total)');
      expect(screen).toContain(
        'creneau — heures des dernières demandes et prochaines heures libres  (124 lignes au total)',
      );
      expect(screen).toContain('(rien pour l’instant');
      for (const w of WATCHES) expect(screen).toContain(w.title);
    });

    it('marque une valeur modifiée (~ ancienne → nouvelle) et une ligne ajoutée (+)', () => {
      const recent = new Map<string, Change>([
        [
          `demande:${row({}).id as string}`,
          {
            table: 'demande',
            id: '',
            kind: 'modif',
            row: {},
            cells: [{ key: 'etat', from: 'en_attente', to: 'acceptee' }],
          },
        ],
        ['creneau:3', { table: 'creneau', id: '3', kind: 'ajout', row: {}, cells: [] }],
      ]);
      const lines = render(
        snapshot,
        recent,
        ['  02:52:23  ~ demande a30ffaa2… : état en_attente → acceptee'],
        { where: 'x', now },
        PLAIN,
      ).split('\n');
      expect(lines.find((l) => l.includes('Omar B.') && l.includes('acceptee'))).toMatch(
        /^~ a30ffaa2… en_attente → acceptee\s+21\/12 18:00/,
      );
      expect(lines.find((l) => l.includes('faite'))).toMatch(/^ {2}b/);
      expect(lines.find((l) => l.includes('22/12 18:00'))).toMatch(/^\+ 3\s+Sarra B\./);
      expect(lines.at(-2)).toBe('  02:52:23  ~ demande a30ffaa2… : état en_attente → acceptee');
    });

    it('coupe un texte trop long avec « … »', () => {
      const long = new Map([
        ['message', { rows: [{ id: 'm', de: 'Omar', a: 'Sarra', texte: 'x'.repeat(80), masque: false }], total: 1 }],
      ]);
      const line = render(long, new Map(), [], { where: 'x', now }, PLAIN)
        .split('\n')
        .find((l) => l.includes('Omar'))!;
      expect(line).toContain(`${'x'.repeat(45)}…`);
    });

    it('en couleur : vert pour un ajout, jaune pour une modification', () => {
      const recent = new Map<string, Change>([
        [
          'creneau:3',
          { table: 'creneau', id: '3', kind: 'modif', row: {}, cells: [{ key: 'reserve', from: false, to: true }] },
        ],
      ]);
      const screen = render(snapshot, recent, [], { where: 'x', now });
      expect(screen).toContain('\x1b[1;30;43mnon → oui');
      expect(screen).toContain('\x1b[1m9rayti · la base en direct\x1b[0m');
    });
  });
});
