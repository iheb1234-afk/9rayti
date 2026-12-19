import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { User } from '../api/models';
import { AuthService } from './auth.service';

describe('Session de l’utilisateur', () => {
  const KEY = '9rayti.session';
  const setup = () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    return TestBed.inject(AuthService);
  };
  afterEach(() => localStorage.removeItem(KEY));

  it('reprend la session gardée dans le navigateur', () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({ token: 't', user: { id: 'u1', role: 'tuteur', firstName: 'Sarra' } }),
    );
    const auth = setup();
    expect(auth.loggedIn()).toBeTrue();
    expect(auth.role()).toBe('tuteur');
    expect(auth.token()).toBe('t');
  });

  it('ignore une session illisible', () => {
    localStorage.setItem(KEY, '{pas du json');
    expect(setup().loggedIn()).toBeFalse();
  });

  for (const [role, page] of [
    ['etudiant', '/mon-espace'],
    ['tuteur', '/espace-tuteur'],
    ['admin', '/admin'],
    [null, '/mon-espace'],
  ] as const) {
    it(`page d’accueil du rôle ${role ?? 'inconnu'} : ${page}`, () => {
      expect(setup().homeFor(role)).toBe(page);
    });
  }

  it('met à jour le profil sans toucher au jeton', () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({ token: 't', user: { id: 'u1', role: 'etudiant', creditsMillimes: 0 } }),
    );
    const auth = setup();
    auth.patch({ id: 'u1', role: 'etudiant', creditsMillimes: 20_000 } as unknown as User);
    expect((auth.user() as unknown as { creditsMillimes: number }).creditsMillimes).toBe(20_000);
    expect(auth.token()).toBe('t');
    expect(JSON.parse(localStorage.getItem(KEY)!).user.creditsMillimes).toBe(20_000);
  });

  it('déconnexion : efface la session et revient à l’accueil', () => {
    localStorage.setItem(KEY, JSON.stringify({ token: 't', user: { id: 'u1', role: 'etudiant' } }));
    const auth = setup();
    const nav = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    auth.logout();
    expect(auth.loggedIn()).toBeFalse();
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(nav).toHaveBeenCalledWith('/');
  });

  it('déconnexion sans redirection (session expirée)', () => {
    localStorage.setItem(KEY, JSON.stringify({ token: 't', user: { id: 'u1', role: 'etudiant' } }));
    const auth = setup();
    const nav = spyOn(TestBed.inject(Router), 'navigateByUrl');
    auth.logout(false);
    expect(nav).not.toHaveBeenCalled();
  });
});
