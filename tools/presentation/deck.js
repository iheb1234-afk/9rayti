/* Présentation dynamique de 9rayti : navigation, et les démonstrations qui exécutent le code du
   serveur (Etats, Masquage, Conseiller : compilés depuis backend/src par build.mjs). */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const deck = $('#deck');
const slides = $$('.slide');
let ici = 0;

/* ---------------------------------------------------------------- navigation */
function ajuster() {
  const s = Math.min(innerWidth / 1600, innerHeight / 900);
  deck.style.transform = `scale(${s})`;
}
addEventListener('resize', ajuster);
ajuster();

const quandEntre = {}; // index → fonction lancée à l'arrivée sur la diapositive
const quandSort = {};

function aller(i, { hist = true } = {}) {
  i = Math.max(0, Math.min(slides.length - 1, i));
  if (i === ici && slides[i].classList.contains('on')) return;
  quandSort[ici]?.();
  slides.forEach((s, k) => {
    s.classList.toggle('on', k === i);
    s.classList.toggle('avant', k < i);
    s.setAttribute('aria-hidden', k === i ? 'false' : 'true');
    s.inert = k !== i;
  });
  ici = i;
  $('#num').textContent = `${i + 1} / ${slides.length}`;
  $('#barre i').style.width = `${((i + 1) / slides.length) * 100}%`;
  $('#notes').innerHTML = `<b>${esc(slides[i].dataset.partie)} · ${esc(slides[i].dataset.titre)}</b><br>${$('template.notes', slides[i])?.innerHTML ?? ''}`;
  $$('#vue button').forEach((b, k) => b.classList.toggle('ici', k === i));
  if (hist) history.replaceState(null, '', `#${i + 1}`);
  document.title = `${slides[i].dataset.titre} · 9rayti`;
  quandEntre[i]?.();
}
const suivante = () => aller(ici + 1);
const precedente = () => aller(ici - 1);

const dansChamp = (e) => /^(TEXTAREA|INPUT|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'Escape') {
    $('#vue').classList.remove('ouvert');
    if (dansChamp(e)) e.target.blur();
    return;
  }
  if (dansChamp(e)) return;
  const k = e.key;
  if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(k) && !(k === 'Enter' && e.target.tagName === 'BUTTON')) { e.preventDefault(); suivante(); }
  else if (['ArrowLeft', 'PageUp'].includes(k)) { e.preventDefault(); precedente(); }
  else if (k === 'Home') aller(0);
  else if (k === 'End') aller(slides.length - 1);
  else if (k === 'n' || k === 'N') basculerNotes();
  else if (k === 'o' || k === 'O') basculerVue();
  else if (k === 'f' || k === 'F') pleinEcran();
});
let tx = null;
addEventListener('touchstart', (e) => { if (!dansChamp(e)) tx = e.touches[0].clientX; }, { passive: true });
addEventListener('touchend', (e) => {
  if (tx === null) return;
  const dx = e.changedTouches[0].clientX - tx;
  if (Math.abs(dx) > 60) (dx < 0 ? suivante : precedente)();
  tx = null;
});
function basculerNotes() {
  const o = $('#notes').classList.toggle('ouvert');
  $('#b-notes').setAttribute('aria-pressed', String(o));
}
function basculerVue() { $('#vue').classList.toggle('ouvert'); }
function pleinEcran() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.().catch(() => {});
}
$('#b-prec').onclick = precedente;
$('#b-suiv').onclick = suivante;
$('#b-notes').onclick = basculerNotes;
$('#b-vue').onclick = basculerVue;
$('#b-plein').onclick = pleinEcran;
$('.vignettes').innerHTML = slides
  .map((s, k) => `<button data-k="${k}"><small>${k + 1} · ${esc(s.dataset.partie)}</small>${esc(s.dataset.titre)}</button>`)
  .join('');
$$('#vue button').forEach((b) => (b.onclick = () => { aller(+b.dataset.k); $('#vue').classList.remove('ouvert'); }));
$$('[data-aller]').forEach((b) => (b.onclick = () => aller(slides.indexOf(document.getElementById(b.dataset.aller)))));
const indexDe = (titre) => slides.findIndex((s) => s.dataset.titre === titre);

/* ---------------------------------------------------------------- compteurs animés */
function compter(slide) {
  $$('[data-compte]', slide).forEach((el) => {
    const cible = Number(el.dataset.compte);
    const suffixe = el.querySelector('small')?.outerHTML ?? '';
    const t0 = performance.now();
    const pas = (t) => {
      const p = Math.min(1, (t - t0) / 1300);
      el.innerHTML = `${Math.round(cible * (1 - Math.pow(1 - p, 3))).toLocaleString('fr-FR')}${suffixe}`;
      if (p < 1) requestAnimationFrame(pas);
    };
    requestAnimationFrame(pas);
  });
}
slides.forEach((s, k) => {
  if ($('[data-compte]', s)) {
    const avant = quandEntre[k];
    quandEntre[k] = () => { avant?.(); compter(s); };
  }
});
{
  const k = indexDe('Les outils et la méthode');
  const avant = quandEntre[k];
  quandEntre[k] = async () => {
    avant?.();
    const etapes = $$('#chaine .et');
    etapes.forEach((e) => e.classList.remove('ok'));
    for (const e of etapes) { await wait(420); if (ici !== k) return; e.classList.add('ok'); }
  };
}

/* ---------------------------------------------------------------- démo 1 : machine à états */
{
  const N = {
    en_attente: [12, 16], acceptee: [38, 16], faite: [63, 16], versee: [88, 16],
    annulee_tuteur: [38, 48], signalee: [63, 48], remboursee: [88, 48],
    refusee: [8, 84], expiree: [21, 84], annulee: [34, 84],
  };
  const POS = { refuser: 0.42, expirer: 0.55, annuler: 0.68 }; // où poser l'étiquette le long du trait
  const A = [
    ['accepter', 'Le tuteur accepte', 'en_attente', 'acceptee'], ['refuser', 'Le tuteur refuse', 'en_attente', 'refusee'],
    ['expirer', '12 h sans réponse', 'en_attente', 'expiree'], ['annuler', 'L’étudiant annule', 'en_attente', 'annulee'],
    ['annuler_tuteur', 'Le tuteur annule', 'acceptee', 'annulee_tuteur'], ['terminer', 'Cours terminé', 'acceptee', 'faite'],
    ['signaler', 'L’étudiant signale', 'faite', 'signalee'], ['verser', 'Versement au tuteur', 'faite', 'versee'],
    ['rembourser', 'L’admin rembourse', 'signalee', 'remboursee'],
  ];
  const g = $('#graphe');
  const svg = $('svg', g);
  for (const [nom, [x, y]] of Object.entries(N)) {
    g.insertAdjacentHTML('beforeend', `<div class="noeud" data-e="${nom}" style="left:${x}%;top:${y}%">${nom}</div>`);
  }
  const traits = [...A.map(([a, , de, vers]) => [a, de, vers]), ['verser', 'signalee', 'versee']];
  const dessiner = () => {
    const W = g.offsetWidth, H = g.offsetHeight;
    const boite = Object.fromEntries($$('.noeud', g).map((n) => [n.dataset.e, [n.offsetWidth / 2 + 10, n.offsetHeight / 2 + 8]]));
    const bord = (nom, ux, uy) => { const [hw, hh] = boite[nom]; return Math.min(hw / Math.abs(ux || 1e-9), hh / Math.abs(uy || 1e-9)); };
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = `<defs><marker id="pointe" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#b9b09a"/></marker></defs>` +
      traits.map(([a, de, vers]) => {
        const x1 = (N[de][0] / 100) * W, y1 = (N[de][1] / 100) * H, x2 = (N[vers][0] / 100) * W, y2 = (N[vers][1] / 100) * H;
        const d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d;
        const a1 = bord(de, ux, uy), a2 = bord(vers, ux, uy);
        const sx = x1 + ux * a1, sy = y1 + uy * a1, ex = x2 - ux * a2, ey = y2 - uy * a2;
        const t = POS[a] ?? 0.5, lx = sx + (ex - sx) * t, ly = sy + (ey - sy) * t;
        const horizontal = Math.abs(uy) < 0.2;
        return `<line data-t="${a}:${de}" x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}" stroke="#d6ccb5" stroke-width="2.5" marker-end="url(#pointe)"/>` +
          `<text x="${lx + (horizontal ? 0 : 8)}" y="${ly + (horizontal ? -10 : 4)}" text-anchor="${horizontal ? 'middle' : 'start'}" font-size="13" fill="#8a826f" font-family="Mono, monospace" paint-order="stroke" stroke="#fff" stroke-width="5">${a}</text>`;
      }).join('');
  };
  let etat, vus, montant;
  const ligne = $('#ligne-bd');
  const journal = $('#journal-etats');
  const afficher = (chg) => {
    $$('.noeud', g).forEach((n) => {
      n.classList.toggle('actif', n.dataset.e === etat);
      n.classList.toggle('vu', vus.has(n.dataset.e));
      n.classList.toggle('rembourse', Etats.REFUND_STATES.has(n.dataset.e) && vus.has(n.dataset.e));
    });
    const salle = Etats.CLASSROOM_STATES.has(etat) ? 'ouverte' : 'fermée';
    const rembourse = Etats.REFUND_STATES.has(etat);
    ligne.innerHTML = `<span class="k">demande</span> 9f1c… <span class="k">state</span> = <b>${chg ? `<span class="chg">${chg} → ${etat}</span>` : etat}</b><br>` +
      `<span class="k">amountMillimes</span> = ${montant} <span class="k">feeMillimes</span> = 3000 · <span class="k">salle</span> ${salle}` +
      (rembourse ? `<br><span class="k">mouvement_credit</span> <b>+ remboursement +${(montant + 3000) / 1000} DT</b> pour Omar` : '') +
      (etat === 'versee' ? `<br><span class="k">versement</span> <b>${montant / 1000} DT</b> à Sarra` : '');
    $$('#actions .btn[data-a]').forEach((b) => (b.style.opacity = Etats.canApply(b.dataset.a, etat) ? '1' : '.45'));
  };
  const note = (html, err) => {
    journal.insertAdjacentHTML('afterbegin', `<div class="${err ? 'err' : ''}">${html}</div>`);
  };
  const recommencer = () => {
    etat = 'en_attente'; vus = new Set([etat]); montant = 20000;
    journal.innerHTML = '';
    note('Omar demande un cours de probabilités à Sarra (20 DT + 3 DT de frais) : <b>en_attente</b>, paiement bloqué.');
    afficher();
  };
  $('#actions').innerHTML = A.map(([a, lib]) => `<button class="btn alt" data-a="${a}">${lib}</button>`).join('') + '<button class="btn" data-r>Recommencer</button>';
  $$('#actions .btn').forEach((b) => (b.onclick = () => {
    if (b.dataset.r !== undefined) return recommencer();
    const avant = etat;
    try {
      etat = Etats.nextState(b.dataset.a, etat);
      vus.add(etat);
      note(`✓ <span class="mono">${b.dataset.a}</span> : ${avant} → <b>${etat}</b>`);
      afficher(avant);
    } catch (e) {
      note(`✗ 409 · ${esc(e.message)}`, true);
    }
  }));
  const k = slides.indexOf($('#parcours'));
  quandEntre[k] = () => { dessiner(); recommencer(); };
  addEventListener('resize', dessiner);
}

/* ---------------------------------------------------------------- démo 2 : masquage */
{
  const zone = $('#msg');
  const essais = ['٢٢ ٣٤٥ ٦٧٨', '+216 22 345 678', '22.345.678', 'omar.b [at] gmail [dot] com', 'wa.me/21622345678', 'insta : @omar.b', 'appelle 2 2 3 4 5 6 7 8', 'le DS est le 12/01/2027 à 14h'];
  $('#essais').innerHTML = essais.map((t) => `<button class="chip" dir="auto">${esc(t)}</button>`).join('');
  $$('#essais .chip').forEach((c) => (c.onclick = () => { zone.value = c.textContent; maj(); }));
  function maj() {
    const r = Masquage.maskContactInfo(zone.value);
    const html = esc(r.text).split(Masquage.MASK).join(`<mark>${Masquage.MASK}</mark>`);
    $('#bulle').innerHTML = html || '<span style="opacity:.6">…</span>';
    $('#ligne-msg').innerHTML = `<span class="k">INSERT INTO</span> message (body, masked)<br><span class="k">VALUES</span> ('${html}', <b>${r.masked}</b>)`;
    $('#verdict').innerHTML = r.masked
      ? '<span class="etat ok">masked = true</span> coordonnées remplacées avant l’écriture en base'
      : '<span class="etat">masked = false</span> rien à masquer : enregistré tel quel';
  }
  zone.addEventListener('input', maj);
  maj();
}

/* ---------------------------------------------------------------- démo 3 : conseiller */
{
  const zone = $('#besoin');
  const sujets = DATA.subjects;
  const heure = (h) => { const d = new Date(Date.now() + h * 3600e3); d.setMinutes(0, 0, 0); return d.toISOString(); };
  const tuteurs = DATA.tutors.map((t) => ({ ...t, nextSlot: t.nextSlotInHours === null ? null : heure(t.nextSlotInHours) }));
  const exemples = ['Examen de réseaux demain, OSPF', 'Intégrales doubles, max 16 DT', 'SQL et jointures', 'عندي امتحان في الإحصاء غدوة', 'Linear algebra, in English'];
  $('#exemples').innerHTML = exemples.map((t) => `<button class="chip" dir="auto">${esc(t)}</button>`).join('');
  $$('#exemples .chip').forEach((c) => (c.onclick = () => { zone.value = c.textContent; maj(); }));
  const nom = (code, l) => { const s = sujets.find((x) => x.code === code); return s ? (l === 'ar' ? s.nameAr : l === 'en' ? s.nameEn : s.nameFr) : code; };
  function maj() {
    const besoin = zone.value.trim();
    if (besoin.length < 5) { $('#resume').textContent = 'Écris au moins 5 caractères.'; $('#choix').innerHTML = ''; $('#analyse').innerHTML = ''; return; }
    const lang = /[\u0600-\u06ff]/.test(besoin) ? 'ar' : 'fr';
    const r = Conseiller.adviseByRules(besoin, tuteurs, sujets, lang);
    const a = r.analysis;
    $('#analyse').innerHTML = [
      a.subjects.length ? `<span class="puce">matière : ${esc(a.subjects.map((c) => nom(c, 'fr')).join(', '))}</span>` : '<span class="puce" style="background:#f3efe6;color:#5f5a4c">matière non reconnue</span>',
      a.maxPriceMillimes !== null ? `<span class="puce">budget ≤ ${a.maxPriceMillimes / 1000} DT</span>` : '',
      a.urgent ? '<span class="puce" style="background:#fbefd2;color:#6b4a06">examen proche</span>' : '',
      a.courseLang ? `<span class="puce">cours en ${({ fr: 'français', ar: 'arabe', en: 'anglais' })[a.courseLang]}</span>` : '',
    ].join('');
    $('#resume').innerHTML = `<span dir="auto">${esc(r.summary)}</span>`;
    $('#choix').innerHTML = r.picks.map((p, i) => {
      const t = tuteurs.find((x) => x.id === p.tutorId);
      const s = t.subjects.find((x) => x.code === p.subjectCode);
      return `<div class="tuteur" style="animation-delay:${i * 90}ms"><span class="av">${esc(t.firstName[0] + t.lastInitial.replace('.', ''))}</span><div><b>${esc(t.firstName)} ${esc(t.lastInitial.replace('.', ''))}.</b> <span class="puce">${esc(nom(p.subjectCode, 'fr'))}</span><div class="pourquoi" dir="auto">${esc(p.why)}</div></div><div class="prix">${s.pricePerHourMillimes / 1000} DT<small>de l’heure</small></div></div>`;
    }).join('');
  }
  let minuterie;
  zone.addEventListener('input', () => { clearTimeout(minuterie); minuterie = setTimeout(maj, 220); });
  maj();
}

/* ---------------------------------------------------------------- démo 4 : langues et thèmes */
{
  const mini = $('#mini');
  let langue = 'fr';
  const dessiner = () => {
    const t = DATA.texts[langue];
    const page = $('.page', mini);
    page.setAttribute('dir', langue === 'ar' ? 'rtl' : 'ltr');
    page.setAttribute('lang', langue);
    page.innerHTML = `<div class="tete"><b>9rayti</b>${t.nav.map((n) => `<span>${esc(n)}</span>`).join('')}</div>
      <div class="heros"><div><span class="kick">${esc(t.kick)}</span><h3>${esc(t.h1a)} <em>${esc(t.h1b)}</em> ${esc(t.h1c)}</h3><p>${esc(t.lead)}</p>
      <div class="ctas"><span>${esc(t.cta1)}</span><span>${esc(t.cta2)}</span></div></div><div class="arc"></div></div>`;
  };
  $$('#seg-langue button').forEach((b) => (b.onclick = () => {
    langue = b.dataset.l;
    $$('#seg-langue button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    dessiner();
  }));
  $$('#seg-theme button').forEach((b) => (b.onclick = () => {
    mini.dataset.theme = b.dataset.t;
    $$('#seg-theme button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  }));
  dessiner();
}

/* ---------------------------------------------------------------- vidéo et chapitres */
{
  const v = $('#video');
  const chap = [
    [0, 'Introduction', 'Angular 20 ↔ NestJS 11 ↔ PostgreSQL 16'], [9, 'Accueil : Angular interroge l’API', 'requêtes GET, chiffres calculés en base'],
    [33, 'Recherche d’un tuteur', 'jointures SQL, moyenne bayésienne des avis'], [61, 'Profil et connexion', 'bcrypt, jeton JWT'],
    [90, 'Réservation : une transaction', 'créneau verrouillé (FOR UPDATE)'], [120, 'Messagerie : coordonnées masquées', 'masquage avant l’écriture en base'],
    [145, 'Côté tuteur, en temps réel', 'Server-Sent Events'], [183, 'Revenus du tuteur', 'agrégation par semaine'],
    [199, 'Administration', 'COUNT … GROUP BY, remboursement'], [230, 'API documentée, 16 tables', 'Swagger, migrations TypeORM'],
  ];
  const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  $('#chapitres').innerHTML = chap.map(([t, a, b]) => `<li><button data-t="${t}"><span class="t">${mmss(t)}</span><span>${esc(a)}<br><span class="petit" style="font-size:13px">${esc(b)}</span></span></button></li>`).join('');
  $$('#chapitres button').forEach((b) => (b.onclick = () => { v.currentTime = +b.dataset.t; v.play().catch(() => {}); }));
  v.addEventListener('timeupdate', () => {
    const t = v.currentTime;
    $$('#chapitres button').forEach((b, i) => b.classList.toggle('ici', t >= chap[i][0] && (i === chap.length - 1 || t < chap[i + 1][0])));
  });
  const hors = () => ($('#video-hors').style.display = 'grid');
  v.addEventListener('error', hors, true);
  $('source', v).addEventListener('error', hors);
  if (location.protocol === 'file:') hors();
  quandSort[indexDe('La vidéo de démonstration')] = () => v.pause();
}

/* ---------------------------------------------------------------- démo 5 : architecture */
{
  const sch = $('#schema');
  const svg = $('svg', sch);
  const bloc = (n) => $(`.bloc[data-n="${n}"]`, sch);
  const centre = (n) => { const b = bloc(n); return [b.offsetLeft, b.offsetTop]; };
  const liens = [['front', 'api', ''], ['api', 'bd', ''], ['api', 'redis', '6 6'], ['api', 'gemini', ''], ['front', 'jitsi', ''], ['api', 'tuteur', '6 6']];
  const dessiner = () => {
    svg.setAttribute('viewBox', `0 0 ${sch.offsetWidth} ${sch.offsetHeight}`);
    svg.innerHTML = liens.map(([a, b, d]) => { const [x1, y1] = centre(a), [x2, y2] = centre(b); return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#d6ccb5" stroke-width="3" ${d ? `stroke-dasharray="${d}"` : ''}/>`; }).join('');
  };
  const trace = $('#trace');
  const ecrire = (cls, txt) => { trace.insertAdjacentHTML('beforeend', `<div class="${cls}">${esc(txt)}</div>`); trace.scrollTop = trace.scrollHeight; };
  let jeton = 0;
  async function paquet(de, vers, txt, retour, j) {
    const p = document.createElement('div');
    p.className = `paquet${retour ? ' retour' : ''}`;
    p.textContent = txt;
    const [x1, y1] = centre(de), [x2, y2] = centre(vers);
    p.style.transform = `translate(${x1}px, ${y1}px) translate(-50%, -50%)`;
    sch.appendChild(p);
    bloc(de).classList.add('chaud');
    await wait(30);
    p.style.transition = 'transform .85s cubic-bezier(.65,0,.35,1)';
    p.style.transform = `translate(${x2}px, ${y2}px) translate(-50%, -50%)`;
    await wait(880);
    bloc(de).classList.remove('chaud');
    bloc(vers).classList.add('chaud');
    p.remove();
    await wait(200);
    bloc(vers).classList.remove('chaud');
    return j === jeton;
  }
  const S = {
    'Réserver un cours': [
      ['front', 'api', 'POST /api/requests', 0, 'h', '→ POST /api/requests  { tutorId, slotId: 42, payWith: "credits" }'],
      ['api', 'bd', 'BEGIN · FOR UPDATE', 0, 's', 'BEGIN; SELECT … FROM creneau WHERE id = 42 FOR UPDATE'],
      ['bd', 'api', 'verrou obtenu', 1, 's', '← 1 ligne, booked = false : verrou posé'],
      ['api', 'bd', 'INSERT · UPDATE · COMMIT', 0, 's', 'INSERT INTO demande (…); UPDATE creneau SET booked = true;\nINSERT INTO mouvement_credit (amountMillimes = -23000); COMMIT'],
      ['api', 'redis', 'PUBLISH 9rayti:direct', 0, 'c', '(avec REDIS_URL) PUBLISH 9rayti:direct → toutes les instances'],
      ['api', 'tuteur', 'SSE demande_recue', 1, 'r', '⇢ SSE event: notification  { type: "demande_recue" } chez Sarra'],
      ['api', 'front', '201 Created', 1, 'r', '← 201 Created  { id: "9f1c…", state: "en_attente" }'],
    ],
    'Écrire un message': [
      ['front', 'api', 'POST /api/messages/:id', 0, 'h', '→ POST /api/messages/7562…  { body: "mon numéro : 22 345 678" }'],
      ['api', 'api', 'maskContactInfo()', 0, 'c', 'maskContactInfo() : "mon numéro : •••", masked = true'],
      ['api', 'bd', 'INSERT message', 0, 's', 'INSERT INTO message (body, masked) VALUES (\'mon numéro : •••\', true)'],
      ['api', 'tuteur', 'SSE message', 1, 'r', '⇢ SSE event: message chez Sarra, sans recharger la page'],
      ['api', 'front', '201 Created', 1, 'r', '← 201 Created'],
    ],
    'Demander au conseiller': [
      ['front', 'api', 'POST /api/advisor', 0, 'h', '→ POST /api/advisor  { need: "DS de probas jeudi, max 25 DT", lang: "fr" }'],
      ['api', 'bd', 'SELECT tuteurs validés', 0, 's', 'SELECT … FROM profil_tuteur JOIN tarif JOIN creneau … (catalogue)'],
      ['api', 'gemini', 'generateContent', 0, 'h', '→ Gemini : besoin + tuteurs, réponse JSON imposée par un schéma'],
      ['gemini', 'api', '3 choix', 1, 'c', '← { summary, picks: [3 × { tutorId, subjectCode, why }] }'],
      ['api', 'api', 'vérification', 0, 'c', 'tuteurs et matières existants ? 3 au plus ? écriture étrangère ? → sinon règles locales'],
      ['api', 'front', '200 · 3 tuteurs', 1, 'r', '← 200 OK  { source: "ia", model: "gemini-3.1-flash-lite", picks: [...] }'],
    ],
    'Se connecter': [
      ['front', 'api', 'POST /api/auth/login', 0, 'h', '→ POST /api/auth/login  { email, password }'],
      ['api', 'redis', 'INCR limite (Lua)', 0, 'c', '(avec REDIS_URL) script Lua : 10 essais par minute et par adresse'],
      ['api', 'bd', 'SELECT compte', 0, 's', 'SELECT … FROM compte WHERE email = $1'],
      ['api', 'api', 'bcrypt.compare', 0, 'c', 'bcrypt.compare(mot de passe, passwordHash)'],
      ['api', 'front', '200 · JWT', 1, 'r', '← 200 OK  { token: "eyJhbGciOi…" } (signé, 7 jours)'],
    ],
  };
  $('#scenarios').innerHTML = Object.keys(S).map((s, i) => `<button class="btn ${i ? 'alt' : ''} petitbtn" data-s="${esc(s)}">${esc(s)}</button>`).join('');
  async function jouer(nomS) {
    const j = ++jeton;
    trace.innerHTML = '';
    $$('.paquet', sch).forEach((p) => p.remove());
    $$('#scenarios .btn').forEach((b) => b.classList.toggle('alt', b.dataset.s !== nomS));
    ecrire('c', `# ${nomS}`);
    for (const [de, vers, txt, retour, cls, ligne] of S[nomS]) {
      if (j !== jeton) return;
      ecrire(cls, ligne);
      if (de === vers) { bloc(de).classList.add('chaud'); await wait(900); bloc(de).classList.remove('chaud'); continue; }
      if (!(await paquet(de, vers, txt, retour, j))) return;
    }
  }
  $$('#scenarios .btn').forEach((b) => (b.onclick = () => jouer(b.dataset.s)));
  const k = slides.indexOf($('#architecture'));
  quandEntre[k] = () => { dessiner(); jouer('Réserver un cours'); };
  quandSort[k] = () => { jeton++; };
  addEventListener('resize', dessiner);
}

/* ---------------------------------------------------------------- démo 6 : base de données */
{
  const T = DATA.tables;
  const role = {
    compte: 'étudiants, tuteurs, admin', profil_tuteur: 'école, vérification, réputation', photo_profil: 'photo de profil', favori: 'tuteurs favoris',
    matiere: 'matières en 3 langues', tarif: 'prix par tuteur et matière', creneau: 'heures libres ou réservées', message_contact: 'page Contact',
    demande: 'le cœur : état, montant, délais', document: 'PDF et replay du cours', avis: 'note après un cours', message: 'messagerie masquée',
    notification: 'notifications en direct', mouvement_credit: 'crédits : solde = somme', session_examen: 'sessions en groupe', place: 'places d’une session',
  };
  const noms = Object.keys(role).filter((n) => T[n]).concat(Object.keys(T).filter((n) => !role[n]));
  $('#tables').innerHTML = noms.map((n) => `<button data-t="${n}"><b>${n}</b><span>${esc(role[n] ?? '')}</span></button>`).join('');
  const choisir = (n) => {
    const liees = new Set([...T[n].fks.map((f) => f.ref), ...Object.entries(T).filter(([, v]) => v.fks.some((f) => f.ref === n)).map(([k]) => k)]);
    $$('#tables button').forEach((b) => { b.classList.toggle('choisie', b.dataset.t === n); b.classList.toggle('liee', liees.has(b.dataset.t) && b.dataset.t !== n); });
    const fk = Object.fromEntries(T[n].fks.map((f) => [f.col, f.ref]));
    const ref = Object.entries(T).flatMap(([k, v]) => v.fks.filter((f) => f.ref === n).map((f) => `${k}.${f.col}`));
    $('#colonnes').innerHTML = `<div class="nom">CREATE TABLE "${n}"</div>` +
      T[n].cols.map((c) => `<div>&nbsp; ${esc(c.name)} <span class="ty">${esc(c.type)}</span>${fk[c.name] ? ` <span class="fk">→ ${fk[c.name]}</span>` : ''}</div>`).join('') +
      (ref.length ? `<div style="margin-top:10px" class="ty">référencée par : <span class="fk">${ref.map(esc).join(', ')}</span></div>` : '');
  };
  $$('#tables button').forEach((b) => (b.onclick = () => choisir(b.dataset.t)));
  choisir('demande');
}

/* ---------------------------------------------------------------- démo 7 : course à la réservation */
{
  const btn = $('#lancer');
  const heure = $('#heure');
  const sql = { a: $('#sql-a'), b: $('#sql-b') };
  const res = { a: $('#res-a'), b: $('#res-b') };
  const nomDe = { a: 'Omar', b: 'Yasmine' };
  const dire = (q, txt, cls = '') => sql[q].insertAdjacentHTML('beforeend', `<div class="${cls}">${esc(txt)}</div>`);
  let course = 0;
  async function lancer() {
    const c = ++course;
    btn.disabled = true;
    const [g, p] = Math.random() < 0.5 ? ['a', 'b'] : ['b', 'a'];
    for (const q of ['a', 'b']) { sql[q].innerHTML = ''; res[q].textContent = '…'; res[q].className = 'etat'; }
    heure.className = 'heure';
    heure.textContent = 'Sarra · jeudi 18:00';
    const pas = async (ms) => { await wait(ms); return c === course; };
    dire('a', 'BEGIN'); dire('b', 'BEGIN');
    if (!(await pas(500))) return;
    dire(g, 'SELECT … FROM creneau WHERE id = 42 FOR UPDATE');
    dire(p, 'SELECT … FROM creneau WHERE id = 42 FOR UPDATE');
    if (!(await pas(400))) return;
    dire(g, '✓ verrou obtenu : booked = false', 'gagne');
    dire(p, '⏳ la ligne est verrouillée : attente…', 'attend');
    heure.classList.add('verrou');
    heure.textContent = `Sarra · jeudi 18:00 · verrouillée par ${nomDe[g]}`;
    if (!(await pas(800))) return;
    dire(g, 'UPDATE creneau SET booked = true WHERE id = 42');
    dire(g, 'INSERT INTO demande (state = \'en_attente\', …)');
    if (!(await pas(700))) return;
    dire(g, 'COMMIT', 'gagne');
    res[g].textContent = '201 Created'; res[g].className = 'etat ok';
    heure.className = 'heure prise';
    heure.textContent = `Sarra · jeudi 18:00 · réservée par ${nomDe[g]}`;
    if (!(await pas(500))) return;
    dire(p, 'verrou libéré : la ligne relue dit booked = true');
    dire(p, 'ROLLBACK', 'perd');
    res[p].textContent = '409 Conflict'; res[p].className = 'etat ko';
    dire(p, '« Cette heure vient d’être prise : choisis-en une autre »', 'perd');
    btn.disabled = false;
    btn.textContent = 'Relancer';
  }
  btn.onclick = lancer;
  const k = indexDe('Deux réservations au même instant');
  quandEntre[k] = () => { setTimeout(() => ici === k && course === c0 && lancer(), 1100); btn.disabled = false; btn.textContent = 'Lancer les deux réservations'; const c0 = ++course; for (const q of ['a', 'b']) { sql[q].innerHTML = '<div style="opacity:.6">Appuie sur le bouton : les deux demandes partent au même instant.</div>'; res[q].textContent = '—'; res[q].className = 'etat'; } heure.className = 'heure'; heure.textContent = 'Sarra · jeudi 18:00'; };
}

/* ---------------------------------------------------------------- outils qui s'effacent pendant la lecture */
{
  let t;
  const reveil = () => { document.body.classList.remove('calme'); clearTimeout(t); t = setTimeout(() => document.body.classList.add('calme'), 2600); };
  addEventListener('mousemove', reveil);
  addEventListener('touchstart', reveil, { passive: true });
  reveil();
}

/* ---------------------------------------------------------------- démarrage */
const depart = Number(location.hash.slice(1));
slides.forEach((s) => s.classList.add('avant'));
aller(Number.isInteger(depart) && depart >= 1 ? depart - 1 : 0, { hist: false });
addEventListener('hashchange', () => { const n = Number(location.hash.slice(1)); if (n >= 1) aller(n - 1, { hist: false }); });
