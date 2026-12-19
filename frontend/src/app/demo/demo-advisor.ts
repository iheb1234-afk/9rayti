/**
 * Conseiller de la démo en ligne : mêmes règles que l'API (backend/src/advisor/advisor-rules.ts),
 * qui servent aussi de relais quand Gemini ne répond pas. La démo n'appelle pas Gemini (pas de clé
 * dans une page publique) : elle répond avec ces règles, sur les tuteurs de la démo.
 * Les deux copies sont vérifiées par les mêmes cas de test (demo-advisor.spec.ts).
 */
export type AdvisorLang = 'fr' | 'ar' | 'en';

export interface AdvisorSubject {
  code: string;
  nameFr: string;
  nameAr: string;
  nameEn: string;
}

export interface AdvisorTutor {
  id: string;
  firstName: string;
  school: string;
  languages: string[];
  rating: number | null;
  ratingCount: number;
  responseRate: number | null;
  hoursTaught: number;
  nextSlot: string | Date | null;
  score?: number;
  subjects: (AdvisorSubject & { pricePerHourMillimes: number })[];
}

export interface AdvisorPick {
  tutorId: string;
  subjectCode: string;
  why: string;
}

export interface NeedAnalysis {
  subjects: string[];
  maxPriceMillimes: number | null;
  urgent: boolean;
  courseLang: AdvisorLang | null;
}

/** Minuscules, sans accents, apostrophes remplacées par des espaces. */
export const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’'`]/g, ' ');

/** Mots qui désignent une matière sans la nommer (programme d'une école d'ingénieurs). */
export const KEYWORDS: Record<string, string[]> = {
  probabilites: [
    'proba',
    'loi normale',
    'loi de poisson',
    'loi binomiale',
    'variable aleatoire',
    'esperance',
    'denombrement',
    'احتمال',
    'probabilit',
  ],
  statistique: [
    'stat',
    'regression',
    'echantillon',
    'estimat',
    'intervalle de confiance',
    'test d hypothese',
    'inference',
    'احصاء',
    'إحصاء',
  ],
  'analyse-2': [
    'analyse',
    'integral',
    'serie',
    'derivee',
    'equation differentielle',
    'plusieurs variables',
    'تحليل',
    'تكامل',
    'calculus',
  ],
  algebre: [
    'algebre',
    'matrice',
    'matrix',
    'vecteur',
    'determinant',
    'diagonalis',
    'espace vectoriel',
    'valeur propre',
    'جبر',
  ],
  signal: [
    'signal',
    'fourier',
    'filtre',
    'convolution',
    'echantillonnage',
    'transformee en z',
    'إشارة',
    'اشارة',
  ],
  transmissions: [
    'transmission',
    'modulation',
    'qam',
    'psk',
    'taux d erreur',
    'codage canal',
    'إرسال',
    'ارسال',
  ],
  reseaux: [
    'reseau',
    'tcp',
    'ospf',
    'routage',
    'vlan',
    'sous-reseau',
    'subnet',
    'cisco',
    'network',
    'شبكات',
    'شبكة',
  ],
  electromagnetisme: [
    'electromagnet',
    'maxwell',
    'champ electrique',
    'champ magnetique',
    'كهرومغناطيس',
  ],
  'programmation-c': [
    'programmation c',
    'programmation en c',
    'langage c',
    'pointeur',
    'pointer',
    'malloc',
    'c programming',
    'programming in c',
    'البرمجة',
  ],
  'bases-de-donnees': [
    'base de donnees',
    'bases de donnees',
    'bdd',
    'sql',
    'jointure',
    'joins',
    'normalisation',
    'normaliz',
    'merise',
    'database',
    'قواعد البيانات',
  ],
};

/** Mots entiers qui disent que l'examen est proche. */
const URGENT = [
  'demain',
  'ce soir',
  'aujourd hui',
  'cette semaine',
  'urgent',
  'vite',
  'ds',
  'examen',
  'examens',
  'exam',
  'exams',
  'controle',
  'partiel',
  'rattrapage',
  'lundi',
  'mardi',
  'mercredi',
  'jeudi',
  'vendredi',
  'samedi',
  'dimanche',
  'tomorrow',
  'tonight',
  'asap',
  'غدوة',
  'غدا',
  'امتحان',
  'الامتحان',
  'باكر',
];

const COURSE_LANG: [AdvisorLang, string[]][] = [
  ['ar', ['en arabe', 'bil 3arbi', 'bel 3arbi', 'bil arabi', 'بالعربي', 'بالعربية', 'in arabic']],
  ['en', ['en anglais', 'in english', 'english']],
  ['fr', ['en francais', 'in french', 'بالفرنسية', 'bil fran']],
];

/** Un mot latin compte s'il commence un mot (ou s'il est le mot entier, avec whole) ; un mot arabe compte où qu'il soit. */
function has(text: string, kw: string, whole = false): boolean {
  const k = fold(kw);
  if (/[\u0600-\u06ff]/.test(k)) return text.includes(k);
  const end = whole ? '(?=$|[^a-z0-9])' : '';
  return new RegExp(`(^|[^a-z0-9])${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}${end}`).test(text);
}

export function analyseNeed(need: string, subjects: AdvisorSubject[]): NeedAnalysis {
  const text = ` ${fold(need)} `;
  const scored = subjects
    .map((s) => {
      const names = [s.nameFr, s.nameAr, s.nameEn].filter((n) => has(text, n)).length * 3;
      const words = (KEYWORDS[s.code] ?? []).filter((k) => has(text, k)).length;
      return { code: s.code, score: names + words };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score);

  const explicit = text.match(
    /(?:max(?:imum)?|moins de|pas plus de|budget(?: de)?|jusqu a|under|less than|up to|اقل من|أقل من)\s*(\d{1,3})(?:[.,](\d))?/,
  );
  const bare = text.match(/(\d{1,3})(?:[.,](\d))?\s*(?:dt|dinars?|tnd|د\.?ت|دينار)/);
  const m = explicit ?? bare;
  const maxPriceMillimes = m ? Number(m[1]) * 1000 + Number(m[2] ?? 0) * 100 : null;

  return {
    subjects: scored.map((s) => s.code),
    maxPriceMillimes,
    urgent: URGENT.some((k) => has(text, k, true)),
    courseLang: COURSE_LANG.find(([, kws]) => kws.some((k) => has(text, k, true)))?.[0] ?? null,
  };
}

const LOCALES: Record<AdvisorLang, string> = { fr: 'fr-TN', ar: 'ar-TN', en: 'en-GB' };

const nameIn = (s: AdvisorSubject, lang: AdvisorLang) =>
  lang === 'ar' ? s.nameAr : lang === 'en' ? s.nameEn : s.nameFr;

/** Date et heure de Tunis, écrites dans la langue demandée (« sam. 19 déc., 22:45 »). */
export function whenText(slot: string | Date, lang: AdvisorLang): string {
  return new Intl.DateTimeFormat(LOCALES[lang], {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'Africa/Tunis',
  }).format(new Date(slot));
}

/** Une phrase d'explication par tuteur, faite uniquement de faits vérifiables. */
export function explain(
  t: AdvisorTutor,
  subject: AdvisorTutor['subjects'][number],
  lang: AdvisorLang,
): string {
  const num = (n: number) =>
    new Intl.NumberFormat(LOCALES[lang], { maximumFractionDigits: 1 }).format(n);
  const price = num(subject.pricePerHourMillimes / 1000);
  const name = nameIn(subject, lang);
  if (lang === 'ar') {
    return [
      t.rating !== null ? `تقييم ${num(t.rating)} من ${t.ratingCount} آراء` : 'مدرّس جديد',
      t.responseRate !== null ? `يرد على ${t.responseRate}٪ من الطلبات` : null,
      `${price} د.ت للساعة في ${name}`,
      t.nextSlot ? `متاح ${whenText(t.nextSlot, lang)}` : null,
    ]
      .filter(Boolean)
      .join('، ');
  }
  if (lang === 'en') {
    return `${[
      t.rating !== null ? `Rated ${num(t.rating)} from ${t.ratingCount} reviews` : 'New tutor',
      t.responseRate !== null ? `answers ${t.responseRate}% of requests` : null,
      `${price} DT/h for ${name}`,
      t.nextSlot ? `free ${whenText(t.nextSlot, lang)}` : null,
    ]
      .filter(Boolean)
      .join(', ')}.`;
  }
  return `${[
    t.rating !== null ? `Note ${num(t.rating)} sur ${t.ratingCount} avis` : 'Nouveau tuteur',
    t.responseRate !== null ? `répond à ${t.responseRate} % des demandes` : null,
    `${price} DT de l’heure en ${name}`,
    t.nextSlot ? `libre ${whenText(t.nextSlot, lang)}` : null,
  ]
    .filter(Boolean)
    .join(', ')}.`;
}

function summaryText(
  a: NeedAnalysis,
  subjects: AdvisorSubject[],
  count: number,
  lang: AdvisorLang,
  relaxedBudget: boolean,
): string {
  const names = a.subjects
    .map((c) => subjects.find((s) => s.code === c))
    .filter((s): s is AdvisorSubject => !!s)
    .slice(0, 2)
    .map((s) => nameIn(s, lang));
  const max = a.maxPriceMillimes !== null ? a.maxPriceMillimes / 1000 : null;
  if (count === 0) {
    if (names.length) {
      return {
        fr: `Aucun tuteur ne donne encore ${names[0]} sur 9rayti : essaie une autre matière ou reviens bientôt.`,
        ar: `لا يوجد بعد مدرّس لمادة ${names[0]} على 9rayti: جرّب مادة أخرى أو عد لاحقًا.`,
        en: `No tutor teaches ${names[0]} on 9rayti yet: try another subject or come back soon.`,
      }[lang];
    }
    return {
      fr: 'Aucun tuteur ne correspond pour l’instant.',
      ar: 'لا يوجد مدرّس مناسب حاليًا.',
      en: 'No tutor matches yet.',
    }[lang];
  }
  if (lang === 'ar') {
    if (!names.length)
      return 'لم أتعرّف على المادة: إليك أفضل المدرّسين تقييمًا. اذكر المادة لنتائج أدق.';
    const who =
      count === 1 ? 'مدرّس مناسب' : count === 2 ? 'مدرّسان مناسبان' : `${count} مدرّسين مناسبين`;
    return `في ${names.join(' و')}${a.urgent ? '، قبل امتحانك' : ''}${max !== null && !relaxedBudget ? `، بـ${max} د.ت للساعة كحد أقصى` : ''}: إليك ${who}.${relaxedBudget ? ` لا أحد تحت ${max} د.ت، فهؤلاء الأقرب.` : ''}`;
  }
  if (lang === 'en') {
    if (!names.length)
      return 'I could not tell the subject: here are the best-rated tutors. Name the subject to narrow it down.';
    return `For ${names.join(' and ')}${a.urgent ? ', before your exam' : ''}${max !== null && !relaxedBudget ? `, at ${max} DT/h at most` : ''}: here ${count > 1 ? `are ${count} tutors` : 'is 1 tutor'} who fit.${relaxedBudget ? ` Nobody is under ${max} DT, so these are the closest.` : ''}`;
  }
  if (!names.length)
    return 'Je n’ai pas reconnu la matière : voici les tuteurs les mieux notés. Précise la matière pour affiner.';
  return `Pour ${names.join(' et ')}${a.urgent ? ', avant ton examen' : ''}${max !== null && !relaxedBudget ? `, à ${max} DT de l’heure au plus` : ''} : voici ${count > 1 ? `${count} tuteurs qui correspondent` : 'un tuteur qui correspond'}.${relaxedBudget ? ` Personne n’est sous ${max} DT : voici les plus proches.` : ''}`;
}

export function adviseByRules(
  need: string,
  tutors: AdvisorTutor[],
  subjects: AdvisorSubject[],
  lang: AdvisorLang,
): { summary: string; picks: AdvisorPick[]; analysis: NeedAnalysis } {
  const a = analyseNeed(need, subjects);
  const subjectFor = (t: AdvisorTutor) =>
    a.subjects.map((c) => t.subjects.find((s) => s.code === c)).find((s) => !!s) ??
    (a.subjects.length
      ? undefined
      : [...t.subjects].sort((x, y) => x.pricePerHourMillimes - y.pricePerHourMillimes)[0]);

  let pool = tutors
    .map((t) => ({ t, s: subjectFor(t) }))
    .filter((x): x is { t: AdvisorTutor; s: AdvisorTutor['subjects'][number] } => !!x.s);
  if (a.courseLang) {
    const spoken = pool.filter(({ t }) => t.languages.includes(a.courseLang!));
    if (spoken.length) pool = spoken;
  }
  let relaxedBudget = false;
  if (a.maxPriceMillimes !== null) {
    const cheap = pool.filter(({ s }) => s.pricePerHourMillimes <= a.maxPriceMillimes!);
    if (cheap.length) pool = cheap;
    else relaxedBudget = pool.length > 0;
  }
  const time = (t: AdvisorTutor) => (t.nextSlot ? new Date(t.nextSlot).getTime() : Infinity);
  pool.sort((x, y) =>
    relaxedBudget
      ? x.s.pricePerHourMillimes - y.s.pricePerHourMillimes
      : a.urgent
        ? time(x.t) - time(y.t) || (y.t.score ?? 0) - (x.t.score ?? 0)
        : (y.t.score ?? 0) - (x.t.score ?? 0),
  );
  const picks = pool
    .slice(0, 3)
    .map(({ t, s }) => ({ tutorId: t.id, subjectCode: s.code, why: explain(t, s, lang) }));
  return {
    summary: summaryText(a, subjects, picks.length, lang, relaxedBudget),
    picks,
    analysis: a,
  };
}
