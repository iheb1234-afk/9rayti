import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTransloco, TranslocoService } from '@jsverse/transloco';
import { environment } from '../../../environments/environment';
import { AdvisorAnswer, TutorCard } from '../../core/api/models';
import { LangService } from '../../core/i18n/lang.service';
import { AdvisorComponent } from './advisor.component';

const tutor = (id: string, firstName: string): TutorCard => ({
  id,
  firstName,
  lastInitial: 'B',
  avatarUrl: null,
  school: 'SUP’COM',
  year: '2e année',
  bio: '',
  languages: ['fr', 'ar'],
  rating: 4.9,
  ratingCount: 12,
  isNew: false,
  hoursTaught: 43,
  responseRate: 96,
  subjects: [
    {
      code: 'probabilites',
      nameFr: 'Probabilités',
      nameAr: 'الاحتمالات',
      nameEn: 'Probability',
      pricePerHourMillimes: 20_000,
    },
  ],
  pricePerHourMillimes: 20_000,
  nextSlot: null,
  freeSlotCount: 0,
});
const ANSWER: AdvisorAnswer = {
  source: 'ia',
  model: 'gemini-3.1-flash-lite',
  summary: 'Voici deux tuteurs pour ton DS.',
  picks: [
    {
      tutorId: 's',
      subjectCode: 'probabilites',
      why: 'Note 4,9 sur 12 avis.',
      tutor: tutor('s', 'Sarra'),
    },
    {
      tutorId: 'a',
      subjectCode: 'probabilites',
      why: '15 DT de l’heure.',
      tutor: tutor('a', 'Amira'),
    },
  ],
};

describe('AdvisorComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideTransloco({
          config: {
            availableLangs: ['fr', 'ar', 'en'],
            defaultLang: 'fr',
            missingHandler: { logMissingKey: false },
          },
        }),
      ],
    });
    TestBed.inject(TranslocoService).setTranslation(
      {
        advisor: {
          ask: 'Trouver',
          thinking: 'Je cherche…',
          byAi: 'IA · {{ model }}',
          byRules: 'Règles',
          ex: { a: 'DS de probas jeudi, max 20 DT' },
        },
      },
      'fr',
    );
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    TestBed.inject(LangService).use('fr', false);
  });

  function setup() {
    const fixture = TestBed.createComponent(AdvisorComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const area = el.querySelector('textarea')!;
    const submit = el.querySelector<HTMLButtonElement>('button[type=submit]')!;
    const type = (text: string) => {
      area.value = text;
      area.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    return { fixture, el, area, submit, type };
  }

  it('n’envoie rien tant que le besoin fait moins de 5 caractères', () => {
    const { submit, type } = setup();
    expect(submit.disabled).toBeTrue();
    type('abc');
    expect(submit.disabled).toBeTrue();
    type('probabilités');
    expect(submit.disabled).toBeFalse();
  });

  it('envoie le besoin et la langue, puis affiche le résumé, la source et chaque raison', () => {
    const { fixture, el, submit, type } = setup();
    type('  DS de probas jeudi  ');
    submit.click();
    fixture.detectChanges();
    const req = http.expectOne(`${environment.apiUrl}/advisor`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ need: 'DS de probas jeudi', lang: 'fr' });
    expect(el.querySelector('.skeleton')).not.toBeNull();
    expect(submit.disabled).toBeTrue();
    expect(submit.textContent).toContain('Je cherche…');

    req.flush(ANSWER);
    fixture.detectChanges();
    expect(el.querySelector('.adv-sum p')?.textContent).toContain(
      'Voici deux tuteurs pour ton DS.',
    );
    expect(el.querySelector('.adv-sum .badge')?.textContent).toContain(
      'IA · gemini-3.1-flash-lite',
    );
    expect([...el.querySelectorAll('.why')].map((w) => w.textContent?.trim())).toEqual([
      '1Note 4,9 sur 12 avis.',
      '215 DT de l’heure.',
    ]);
    expect(el.querySelectorAll('app-tutor-card').length).toBe(2);
    expect(el.querySelector('app-tutor-card a')?.getAttribute('href')).toBe(
      '/tuteurs/s?matiere=probabilites',
    );
  });

  it('montre quand ce sont les règles locales qui ont répondu', () => {
    const { fixture, el, submit, type } = setup();
    type('probabilités');
    submit.click();
    http
      .expectOne(`${environment.apiUrl}/advisor`)
      .flush({ ...ANSWER, source: 'regles', model: null });
    fixture.detectChanges();
    const badge = el.querySelector('.adv-sum .badge')!;
    expect(badge.textContent?.trim()).toBe('Règles');
    expect(badge.classList).toContain('sun');
  });

  it('demande dans la langue de l’interface', () => {
    TestBed.inject(LangService).use('ar', false);
    const { submit, type } = setup();
    type('امتحان في الشبكات');
    submit.click();
    expect(http.expectOne(`${environment.apiUrl}/advisor`).request.body.lang).toBe('ar');
  });

  it('un exemple remplit la demande et l’envoie', () => {
    const { area, el, fixture } = setup();
    el.querySelector<HTMLButtonElement>('.chip')!.click();
    fixture.detectChanges();
    expect(area.value).toBe('DS de probas jeudi, max 20 DT');
    expect(http.expectOne(`${environment.apiUrl}/advisor`).request.body.need).toBe(
      'DS de probas jeudi, max 20 DT',
    );
  });

  it('Entrée envoie, Maj+Entrée va à la ligne', () => {
    const { area, type } = setup();
    type('probabilités');
    area.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true }));
    http.expectNone(`${environment.apiUrl}/advisor`);
    area.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    http.expectOne(`${environment.apiUrl}/advisor`).flush(ANSWER);
  });

  it('affiche l’erreur de l’API et permet de réessayer', () => {
    const { fixture, el, submit, type } = setup();
    type('probabilités');
    submit.click();
    http
      .expectOne(`${environment.apiUrl}/advisor`)
      .flush(
        { message: 'Trop de tentatives. Réessaie dans une minute.' },
        { status: 429, statusText: 'Too Many Requests' },
      );
    fixture.detectChanges();
    expect(el.querySelector('[role=alert]')?.textContent).toContain('Réessaie dans une minute');
    expect(submit.disabled).toBeFalse();
  });
});
