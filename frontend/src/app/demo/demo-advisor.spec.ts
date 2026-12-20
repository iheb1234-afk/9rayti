import {
  AdvisorSubject,
  AdvisorTutor,
  adviseByRules,
  analyseNeed,
  explain,
  fold,
  whenText,
} from './demo-advisor';

/**
 * Équivalent de it.each de Jest : les cas restent mot pour mot ceux de l'API
 * (backend/src/advisor/advisor-rules.spec.ts), pour vérifier que les deux copies des règles concordent.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- même souplesse de types que it.each
type Case = any;
const each =
  (rows: readonly Case[]) =>
  (title: string, fn: (...args: Case[]) => void): void => {
    for (const row of rows) {
      const args: Case[] = Array.isArray(row) ? row : [row];
      let i = 0;
      it(
        title.replace(/%[sijp]/g, () => String(args[i++])),
        () => fn(...args),
      );
    }
  };

const S = (code: string, nameFr: string, nameAr: string, nameEn: string): AdvisorSubject => ({
  code,
  nameFr,
  nameAr,
  nameEn,
});
const SUBJECTS = [
  S('probabilites', 'Probabilités', 'الاحتمالات', 'Probability'),
  S('statistique', 'Statistique', 'الإحصاء', 'Statistics'),
  S('analyse-2', 'Analyse 2', 'التحليل 2', 'Calculus 2'),
  S('algebre', 'Algèbre linéaire', 'الجبر الخطي', 'Linear algebra'),
  S('signal', 'Traitement du signal', 'معالجة الإشارة', 'Signal processing'),
  S('transmissions', 'Transmissions numériques', 'الإرسال الرقمي', 'Digital transmissions'),
  S('reseaux', 'Réseaux informatiques', 'الشبكات المعلوماتية', 'Computer networks'),
  S('electromagnetisme', 'Électromagnétisme', 'الكهرومغناطيسية', 'Electromagnetism'),
  S('programmation-c', 'Programmation C', 'البرمجة بلغة C', 'C programming'),
  S('bases-de-donnees', 'Bases de données', 'قواعد البيانات', 'Databases'),
];
const sub = (code: string, dt: number) => ({
  ...SUBJECTS.find((s) => s.code === code)!,
  pricePerHourMillimes: dt * 1000,
});
const T = (id: string, p: Partial<AdvisorTutor>): AdvisorTutor => ({
  id,
  firstName: id,
  school: 'SUP’COM',
  languages: ['fr'],
  rating: 4.5,
  ratingCount: 10,
  responseRate: 90,
  hoursTaught: 20,
  nextSlot: '2026-12-21T09:00:00.000Z',
  score: 50,
  subjects: [],
  ...p,
});
const TUTORS = [
  T('sarra', {
    languages: ['fr', 'ar'],
    rating: 4.9,
    ratingCount: 12,
    score: 90,
    nextSlot: '2026-12-20T17:00:00.000Z',
    subjects: [sub('analyse-2', 18), sub('probabilites', 20), sub('statistique', 20)],
  }),
  T('youssef', {
    languages: ['fr', 'en'],
    rating: 4.7,
    ratingCount: 31,
    score: 85,
    nextSlot: '2026-12-20T09:00:00.000Z',
    subjects: [sub('probabilites', 25), sub('reseaux', 25), sub('transmissions', 28)],
  }),
  T('amira', {
    languages: ['fr', 'ar'],
    rating: null,
    ratingCount: 2,
    score: 60,
    nextSlot: '2026-12-20T13:00:00.000Z',
    subjects: [sub('probabilites', 15), sub('analyse-2', 15), sub('algebre', 15)],
  }),
  T('mehdi', {
    rating: 4.6,
    ratingCount: 9,
    score: 70,
    nextSlot: null,
    subjects: [sub('signal', 22), sub('transmissions', 22)],
  }),
];
const ids = (need: string, lang: 'fr' | 'ar' | 'en' = 'fr') =>
  adviseByRules(need, TUTORS, SUBJECTS, lang).picks.map((p) => p.tutorId);

describe('Conseiller de la démo (mêmes cas que l’API)', () => {
  describe('fold', () => {
    it('enlève accents, majuscules et apostrophes', () => {
      expect(fold('Probabilités ÉLECTRO l’intégrale')).toBe('probabilites electro l integrale');
    });
  });

  describe('matière reconnue', () => {
    each([
      ['J’ai du mal en probabilités', 'probabilites'],
      ['les probas me tuent', 'probabilites'],
      ['loi normale et espérance', 'probabilites'],
      ['intervalle de confiance, test d’hypothèse', 'statistique'],
      ['je bloque sur les intégrales doubles', 'analyse-2'],
      ['diagonaliser une matrice', 'algebre'],
      ['transformée de Fourier et convolution', 'signal'],
      ['modulation QAM et taux d’erreur', 'transmissions'],
      ['OSPF et les VLAN', 'reseaux'],
      ['équations de Maxwell', 'electromagnetisme'],
      ['les pointeurs et malloc en C', 'programmation-c'],
      ['jointures SQL', 'bases-de-donnees'],
      ['SQL joins and normalization', 'bases-de-donnees'],
      ['help with computer networks', 'reseaux'],
      ['نحب نفهم الاحتمالات', 'probabilites'],
      ['امتحان في الشبكات', 'reseaux'],
      ['ما فهمتش الجبر الخطي', 'algebre'],
      ['قواعد البيانات', 'bases-de-donnees'],
    ])('« %s » → %s', (need, code) => {
      expect(analyseNeed(need, SUBJECTS).subjects[0]).toBe(code);
    });

    it('le nom complet de la matière pèse plus qu’un mot-clé', () => {
      expect(analyseNeed('Statistique, avec un peu de probas', SUBJECTS).subjects).toEqual([
        'statistique',
        'probabilites',
      ]);
    });

    it('rien de reconnu : liste vide', () => {
      expect(analyseNeed('Bonjour, je cherche de l’aide', SUBJECTS).subjects).toEqual([]);
    });
  });

  describe('budget', () => {
    each([
      ['moins de 20 DT', 20_000],
      ['20dt max', 20_000],
      ['max 17,5 DT de l’heure', 17_500],
      ['budget de 30', 30_000],
      ['pas plus de 22 dinars', 22_000],
      ['under 18 TND', 18_000],
      ['بأقل من 25 د.ت', 25_000],
      ['25 دينار', 25_000],
    ])('« %s » → %i millimes', (need, millimes) => {
      expect(analyseNeed(need, SUBJECTS).maxPriceMillimes).toBe(millimes);
    });

    it('sans montant : pas de budget', () => {
      expect(analyseNeed('probabilités, DS 2 jeudi', SUBJECTS).maxPriceMillimes).toBeNull();
    });
  });

  describe('urgence', () => {
    each([
      'DS jeudi',
      'examen demain',
      'exam tomorrow',
      'c’est urgent',
      'امتحان غدوة',
      'rattrapage',
    ])('« %s » est urgent', (need) => {
      expect(analyseNeed(need, SUBJECTS).urgent).toBe(true);
    });

    each(['for example, matrices', 'je révise tranquillement', 'les dsp en signal'])(
      '« %s » ne l’est pas',
      (need) => {
        expect(analyseNeed(need, SUBJECTS).urgent).toBe(false);
      },
    );
  });

  describe('langue du cours', () => {
    each([
      ['en arabe si possible', 'ar'],
      ['bil 3arbi', 'ar'],
      ['بالعربي', 'ar'],
      ['in English please', 'en'],
      ['en français', 'fr'],
      ['probabilités', null],
    ])('« %s » → %s', (need, lang) => {
      expect(analyseNeed(need, SUBJECTS).courseLang).toBe(lang);
    });
  });

  describe('choix des tuteurs', () => {
    it('garde ceux qui donnent la matière, classés par score', () => {
      expect(ids('probabilités')).toEqual(['sarra', 'youssef', 'amira']);
    });

    it('applique le budget', () => {
      expect(ids('probabilités à moins de 20 DT')).toEqual(['sarra', 'amira']);
    });

    it('budget impossible : les moins chers, et le résumé le dit', () => {
      const r = adviseByRules('transmissions moins de 15 DT', TUTORS, SUBJECTS, 'fr');
      expect(r.picks.map((p) => p.tutorId)).toEqual(['mehdi', 'youssef']);
      expect(r.summary).toContain('Personne n’est sous 15 DT');
    });

    it('examen proche : le créneau le plus proche d’abord', () => {
      expect(ids('DS de probas demain')).toEqual(['youssef', 'amira', 'sarra']);
    });

    it('langue du cours demandée : seulement ceux qui la parlent', () => {
      expect(ids('probabilités en arabe')).toEqual(['sarra', 'amira']);
    });

    it('langue que personne ne parle : on garde tout le monde', () => {
      expect(ids('signal in English')).toEqual(['mehdi']);
    });

    it('la matière choisie pour un tuteur est celle du besoin', () => {
      const r = adviseByRules('algèbre', TUTORS, SUBJECTS, 'fr');
      expect(r.picks).toEqual([
        jasmine.objectContaining({ tutorId: 'amira', subjectCode: 'algebre' }),
      ]);
    });

    it('sans matière reconnue : les mieux classés, chacun avec sa matière la moins chère', () => {
      const r = adviseByRules('aide-moi stp', TUTORS, SUBJECTS, 'fr');
      expect(r.picks.map((p) => [p.tutorId, p.subjectCode])).toEqual([
        ['sarra', 'analyse-2'],
        ['youssef', 'probabilites'],
        ['mehdi', 'signal'],
      ]);
      expect(r.summary).toContain('Je n’ai pas reconnu la matière');
    });

    it('trois tuteurs au plus', () => {
      expect(adviseByRules('aide', TUTORS, SUBJECTS, 'fr').picks.length).toBe(3);
    });

    it('matière que personne ne donne : aucun choix et un message honnête', () => {
      const r = adviseByRules('bases de données SQL', TUTORS, SUBJECTS, 'fr');
      expect(r.picks).toEqual([]);
      expect(r.summary).toBe(
        'Aucun tuteur ne donne encore Bases de données sur 9rayti : essaie une autre matière ou reviens bientôt.',
      );
    });

    it('aucun tuteur du tout', () => {
      expect(adviseByRules('aide', [], SUBJECTS, 'en').summary).toBe('No tutor matches yet.');
    });

    it('rend aussi l’analyse du besoin', () => {
      expect(
        adviseByRules('DS probas max 20 DT en arabe', TUTORS, SUBJECTS, 'fr').analysis,
      ).toEqual({
        subjects: ['probabilites'],
        maxPriceMillimes: 20_000,
        urgent: true,
        courseLang: 'ar',
      });
    });
  });

  describe('résumés dans les trois langues', () => {
    it('français', () => {
      expect(adviseByRules('DS de probas, max 20 DT', TUTORS, SUBJECTS, 'fr').summary).toBe(
        'Pour Probabilités, avant ton examen, à 20 DT de l’heure au plus : voici 2 tuteurs qui correspondent.',
      );
    });

    it('arabe, avec le bon nombre', () => {
      expect(adviseByRules('الشبكات', TUTORS, SUBJECTS, 'ar').summary).toBe(
        'في الشبكات المعلوماتية: إليك مدرّس مناسب.',
      );
      expect(adviseByRules('الاحتمالات بالعربي', TUTORS, SUBJECTS, 'ar').summary).toBe(
        'في الاحتمالات: إليك مدرّسان مناسبان.',
      );
    });

    it('anglais', () => {
      expect(adviseByRules('probability exam tomorrow', TUTORS, SUBJECTS, 'en').summary).toBe(
        'For Probability, before your exam: here are 3 tutors who fit.',
      );
    });
  });

  describe('explications', () => {
    const youssef = TUTORS[1];
    const reseaux = youssef.subjects[1];

    it('français : note, taux de réponse, prix et créneau à l’heure de Tunis', () => {
      expect(explain(youssef, reseaux, 'fr')).toBe(
        'Note 4,7 sur 31 avis, répond à 90 % des demandes, 25 DT de l’heure en Réseaux informatiques, libre dim. 20 déc., 10:00.',
      );
    });

    it('anglais', () => {
      expect(explain(youssef, reseaux, 'en')).toMatch(
        /^Rated 4\.7 from 31 reviews, answers 90% of requests, 25 DT\/h for Computer networks, free Sun.*10:00\.$/,
      );
    });

    it('arabe', () => {
      const s = explain(youssef, reseaux, 'ar');
      expect(s).toContain('تقييم');
      expect(s).toContain('25 د.ت للساعة في الشبكات المعلوماتية');
    });

    it('tuteur sans note publique ni créneau', () => {
      const t = { ...TUTORS[3], rating: null, responseRate: null };
      expect(explain(t, t.subjects[0], 'fr')).toBe(
        'Nouveau tuteur, 22 DT de l’heure en Traitement du signal.',
      );
    });
  });

  it('whenText écrit l’heure de Tunis (UTC+1)', () => {
    expect(whenText('2026-12-20T09:00:00.000Z', 'fr')).toBe('dim. 20 déc., 10:00');
    expect(whenText(new Date('2026-12-20T23:30:00.000Z'), 'en')).toContain('00:30');
  });
});
