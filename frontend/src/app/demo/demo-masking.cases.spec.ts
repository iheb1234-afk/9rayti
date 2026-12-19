import { maskContactInfo } from './demo-masking';

/**
 * Mêmes cas que l'API (backend/src/messages/contact-masking.cases.spec.ts) : la démo en ligne,
 * qui tourne sans serveur, doit masquer exactement les mêmes choses.
 */
describe('Masquage dans la démo : mêmes règles que l’API', () => {
  const hidden: [string, string, string][] = [
    ['numéro tunisien collé', 'mon numéro 22345678 merci', '22345678'],
    ['numéro avec 00216 et espaces', 'appelle le 00 216 22 345 678', '345'],
    ['numéro avec tirets', '22-345-678 après 18h', '345-678'],
    ['chiffres espacés un par un', '2 2 3 4 5 6 7 8 voilà', '5 6 7 8'],
    ['numéro français à points', 'mon ancien numéro 06.12.34.56.78', '56.78'],
    ['quatre paires qui imitent une date', 'note 22.12.20.26', '20.26'],
    ['chiffres arabo-indiens', 'اتصل بي ٩٨٧٦٥٤٣٢', '٩٨٧٦'],
    ['e-mail classique', 'écris-moi à yasmine.b@gmail.com', 'gmail'],
    ['e-mail [at] [dot]', 'yasmine [at] gmail [dot] com', 'gmail'],
    ['lien https', 'regarde https://exemple.tn/profil', 'exemple.tn'],
    ['lien WhatsApp court', 'wa.me/21622345678', '21622345678'],
    ['lien Instagram', 'instagram.com/yasmine.b', 'yasmine.b'],
    ['pseudo', 'mon compte : @sarra.cours', 'sarra.cours'],
  ];
  for (const [label, input, secret] of hidden) {
    it(`masque : ${label}`, () => {
      const r = maskContactInfo(input);
      expect(r.masked).toBeTrue();
      expect(r.text).toContain('•••');
      expect(r.text).not.toContain(secret);
    });
  }

  const apps = [
    'on continue sur WhatsApp ?',
    'wtsp ce soir',
    'suis-moi sur insta',
    'telegram plutôt',
    'كلمني على واتساب',
    'تابعني على انستغرام',
  ];
  for (const input of apps) {
    it(`masque le nom d’une messagerie : « ${input} »`, () => {
      expect(maskContactInfo(input).masked).toBeTrue();
    });
  }

  const readable: [string, string][] = [
    ['une date', 'On se voit le 19/12/2026 à 18h30 ?'],
    ['une date avec tirets', 'Le DS est le 05-01-2027'],
    ['une année universitaire', 'programme de l’année 2025/2026'],
    ['des horaires', 'séance de 14:00 à 15:30'],
    ['un prix', 'le cours est à 20 DT de l’heure'],
    ['des numéros de page', 'page 123, exercice 45'],
    ['des notes sur 20', 'j’ai eu 15,5/20 puis 17/20'],
    ['sept chiffres', 'il y a 1234567 combinaisons'],
  ];
  for (const [label, input] of readable) {
    it(`laisse passer ${label}`, () => {
      expect(maskContactInfo(input)).toEqual({ text: input, masked: false });
    });
  }

  it('garde la date et masque le numéro dans le même message', () => {
    const r = maskContactInfo('le 19/12/2026, appelle le 22 345 678');
    expect(r.text).toContain('19/12/2026');
    expect(r.text).not.toContain('345');
  });
});
