import { MASK, maskContactInfo } from './contact-masking';

/**
 * Cas réels de contournement, et faux positifs à éviter : la règle doit bloquer les coordonnées
 * sans gêner une conversation normale entre un étudiant et son tuteur.
 */
describe('Masquage des coordonnées : cas de contournement', () => {
  it.each([
    ['numéro tunisien collé', 'mon numéro 22345678 merci', '22345678'],
    ['numéro avec indicatif +216', 'whatsapp non, appelle +21622345678', '22345678'],
    ['numéro avec 00216 et espaces', 'appelle le 00 216 22 345 678', '345'],
    ['numéro avec tirets', '22-345-678 après 18h', '345-678'],
    ['numéro avec barres obliques', 'note : 22/345/678', '345/678'],
    ['chiffres espacés un par un', '2 2 3 4 5 6 7 8 voilà', '5 6 7 8'],
    ['numéro français à points', 'mon ancien numéro 06.12.34.56.78', '56.78'],
    ['international avec espaces', 'en France : +33 6 12 34 56 78', '56 78'],
    ['quatre paires qui imitent une date', 'note 22.12.20.26', '20.26'],
    ['chiffres arabo-indiens', 'اتصل بي ٩٨٧٦٥٤٣٢', '٩٨٧٦'],
    ['chiffres persans', 'شماره ۲۲۳۴۵۶۷۸', '۲۲۳۴'],
  ])('%s', (_label, input, secret) => {
    const r = maskContactInfo(input);
    expect(r.masked).toBe(true);
    expect(r.text).toContain(MASK);
    expect(r.text).not.toContain(secret);
  });

  it.each([
    ['e-mail classique', 'écris-moi à yasmine.b@gmail.com', 'gmail'],
    ['e-mail avec +', 'sarra+cours@outlook.fr', 'outlook'],
    ['[at] et [dot]', 'yasmine [at] gmail [dot] com', 'gmail'],
    ['(at) et (dot)', 'sarra (at) yahoo (dot) fr', 'yahoo'],
    ['« at » et « dot » en toutes lettres', 'omar at hotmail dot com', 'hotmail'],
  ])('masque une adresse e-mail : %s', (_label, input, secret) => {
    const r = maskContactInfo(input);
    expect(r.masked).toBe(true);
    expect(r.text).not.toContain(secret);
  });

  it.each([
    ['lien https', 'regarde https://exemple.tn/profil', 'exemple.tn'],
    ['lien www', 'va sur www.monsite.com', 'monsite'],
    ['lien WhatsApp court', 'wa.me/21622345678', '21622345678'],
    ['lien Telegram', 'ajoute-moi t.me/sarra_cours', 'sarra_cours'],
    ['lien Instagram', 'instagram.com/yasmine.b', 'yasmine.b'],
    ['lien raccourci', 'bit.ly/3xYz', '3xYz'],
  ])('masque un lien : %s', (_label, input, secret) => {
    const r = maskContactInfo(input);
    expect(r.masked).toBe(true);
    expect(r.text).not.toContain(secret);
  });

  it.each([
    ['WhatsApp', 'on continue sur WhatsApp ?'],
    ['whats app en deux mots', 'ajoute-moi sur whats app'],
    ['watsapp mal écrit', 'parle-moi sur watsapp'],
    ['wtsp', 'wtsp ce soir'],
    ['insta', 'suis-moi sur insta'],
    ['Messenger', 'écris-moi sur messenger'],
    ['Telegram', 'telegram plutôt'],
    ['Snapchat', 'mon snap'],
    ['Discord', 'viens sur discord'],
    ['Viber', 'j’ai viber'],
    ['واتساب', 'كلمني على واتساب'],
    ['فيسبوك', 'أنا على فيسبوك'],
    ['انستغرام', 'تابعني على انستغرام'],
    ['تيليغرام', 'راسلني على تيليغرام'],
  ])('masque le nom d’une messagerie : %s', (_label, input) => {
    expect(maskContactInfo(input).masked).toBe(true);
  });

  it.each([
    ['pseudo en début de message', '@yasmine_b ajoute-moi', 'yasmine_b'],
    ['pseudo au milieu', 'mon compte : @sarra.cours', 'sarra.cours'],
    ['pseudo après une parenthèse', '(@omar_tn)', 'omar_tn'],
  ])('masque un pseudo : %s', (_label, input, secret) => {
    const r = maskContactInfo(input);
    expect(r.masked).toBe(true);
    expect(r.text).not.toContain(secret);
  });

  it('fusionne plusieurs masques collés en un seul', () => {
    const r = maskContactInfo('whatsapp 22345678');
    expect(r.text.split(MASK).length - 1).toBe(1);
  });
});

describe('Masquage des coordonnées : ce qui doit rester lisible', () => {
  it.each([
    ['une date avec barres', 'On se voit le 19/12/2026 à 18h30 ?'],
    ['une date avec tirets', 'Le DS est le 05-01-2027'],
    ['une date avec points', 'rendu le 3.2.27'],
    ['une date à l’année sur deux chiffres', 'examen le 15/01/27'],
    ['une année universitaire', 'programme de l’année 2025/2026'],
    ['une année universitaire avec tiret', 'promo 2026-2027'],
    ['des horaires', 'séance de 14:00 à 15:30'],
    ['un prix', 'le cours est à 20 DT de l’heure'],
    ['des numéros de page et d’exercice', 'page 123, exercice 45'],
    ['une salle', 'Rendez-vous salle B204'],
    ['des notes sur 20', 'j’ai eu 15,5/20 puis 17/20'],
    ['un nombre décimal', 'pi vaut à peu près 3,14159'],
    ['sept chiffres', 'il y a 1234567 combinaisons'],
    ['un @ isolé', 'rendez-vous @ 18h'],
  ])('laisse passer %s', (_label, input) => {
    expect(maskContactInfo(input)).toEqual({ text: input, masked: false });
  });

  it('masque le numéro mais garde la date dans le même message', () => {
    const r = maskContactInfo('le 19/12/2026, appelle le 22 345 678');
    expect(r.text).toContain('19/12/2026');
    expect(r.text).not.toContain('345');
    expect(r.masked).toBe(true);
  });

  it('ne prend pas une date impossible (mois 34) pour une date', () => {
    expect(maskContactInfo('code 22/34/5678').masked).toBe(true);
  });
});
