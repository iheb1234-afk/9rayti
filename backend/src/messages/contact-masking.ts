/**
 * Règle anti-fuite (Objectif 1) : « la plateforme est la salle de cours ».
 * Avant d'enregistrer un message, on masque tout ce qui permettrait de continuer hors de
 * 9rayti (et donc sans la protection du remboursement) : numéros de téléphone, e-mails,
 * liens, pseudos et noms de messageries. Idée reprise de la modération d'UPchieve.
 *
 * Fonction pure, testée dans contact-masking.spec.ts.
 */
export const MASK = '•••';

/** Chiffres arabo-indiens (٠١٢…) et persans (۰۱۲…) ramenés à 0-9, pour qu'on ne contourne pas la règle. */
function normalizeDigits(text: string): string {
  return text
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

const RULES: RegExp[] = [
  // Adresses e-mail, y compris « nom [at] gmail [dot] com »
  /[\w.+-]+\s*(?:@|\[at\]|\(at\)|\s+at\s+)\s*[\w-]+\s*(?:\.|\[dot\]|\(dot\)|\s+dot\s+)\s*[a-z]{2,}/gi,
  // Liens
  /\b(?:https?:\/\/|www\.)\S+/gi,
  /\b(?:wa\.me|t\.me|m\.me|fb\.me|bit\.ly|linktr\.ee|instagram\.com|facebook\.com|tiktok\.com|snapchat\.com)\/?\S*/gi,
  // Messageries et réseaux, en français, anglais, arabe et en « arabizi »
  /\b(?:whats?\s?app|watsap+|wtsp|insta(?:gram)?|facebook|fb|messenger|telegram|snap(?:chat)?|viber|tiktok|discord)\b/gi,
  /(?:واتس\s?اب|واتساب|انستقرام|انستغرام|فيسبوك|فايسبوك|ماسنجر|تيليغرام|تلغرام|سناب)/g,
  // Pseudos : @nom
  /(^|[^\w])@[a-z0-9_.]{3,}/gi,
  // Numéros : 8 chiffres ou plus, éventuellement séparés (+216 22 345 678, 22.345.678…)
  /(?:\+|00)?\d(?:[\s.\-/]*\d){7,}/g,
];

/**
 * Dates (19/12/2026, 05-01-27) et années universitaires (2025/2026) : ce ne sont pas des numéros
 * de téléphone. On les met de côté avant d'appliquer les règles, puis on les remet. Une suite plus
 * longue (06.12.34.56.78) n'est pas une date : elle reste masquée.
 */
const DATE = /(?<!\d\s?[/.-]?\s?)(\d{1,2})([/.-])(\d{1,2})\2(\d{4}|\d{2})(?!\s?[/.-]?\s?\d)/g;
const SCHOOL_YEAR = /(?<!\d\s?[/.-]?\s?)(20\d\d)\s?[/-]\s?(20\d\d)(?!\s?[/.-]?\s?\d)/g;

function setDatesAside(text: string): { text: string; kept: string[] } {
  const kept: string[] = [];
  const keep = (s: string) => `\uE000${String.fromCharCode(0xe100 + kept.push(s) - 1)}\uE001`;
  text = text.replace(DATE, (m: string, d: string, _sep: string, mo: string) =>
    +d >= 1 && +d <= 31 && +mo >= 1 && +mo <= 12 ? keep(m) : m,
  );
  text = text.replace(SCHOOL_YEAR, (m: string, a: string, b: string) => (+b === +a + 1 ? keep(m) : m));
  return { text, kept };
}

function putDatesBack(text: string, kept: string[]): string {
  return text.replace(/\uE000([\uE100-\uEFFF])\uE001/g, (_: string, c: string) => kept[c.charCodeAt(0) - 0xe100]);
}

export interface MaskResult {
  text: string;
  masked: boolean;
}

export function maskContactInfo(input: string): MaskResult {
  const aside = setDatesAside(normalizeDigits(input));
  let text = aside.text;
  for (const rule of RULES) {
    text = text.replace(rule, (match: string, lead?: string) =>
      typeof lead === 'string' && match.startsWith(lead) && rule.source.startsWith('(^|') ? `${lead}${MASK}` : MASK,
    );
  }
  // Les masques collés (« ••• ••• ») sont fusionnés pour rester lisibles.
  text = putDatesBack(text.replace(new RegExp(`(?:${MASK}\\s*){2,}`, 'g'), `${MASK} `).trim(), aside.kept);
  return { text, masked: text !== normalizeDigits(input).trim() };
}
