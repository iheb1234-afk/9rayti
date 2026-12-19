import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

describe('Intercepteur d’authentification', () => {
  let http: HttpClient;
  let ctrl: HttpTestingController;
  let auth: AuthService;
  let router: Router;
  const api = environment.apiUrl;

  beforeEach(() => {
    localStorage.setItem(
      '9rayti.session',
      JSON.stringify({ token: 'jeton-123', user: { id: 'u1', role: 'etudiant' } }),
    );
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    http = TestBed.inject(HttpClient);
    ctrl = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
  });
  afterEach(() => {
    ctrl.verify();
    localStorage.removeItem('9rayti.session');
  });

  it('ajoute le jeton aux appels de l’API', () => {
    http.get(`${api}/requests/mine`).subscribe();
    expect(ctrl.expectOne(`${api}/requests/mine`).request.headers.get('Authorization')).toBe(
      'Bearer jeton-123',
    );
  });

  it('n’envoie pas le jeton à un autre site', () => {
    http.get('https://exemple.tn/data.json').subscribe();
    expect(
      ctrl.expectOne('https://exemple.tn/data.json').request.headers.has('Authorization'),
    ).toBeFalse();
  });

  it('session expirée (401) : déconnecte et renvoie vers la connexion', () => {
    const nav = spyOn(router, 'navigate').and.resolveTo(true);
    http.get(`${api}/requests/mine`).subscribe({ error: () => undefined });
    ctrl
      .expectOne(`${api}/requests/mine`)
      .flush({ message: 'Session expirée' }, { status: 401, statusText: 'Unauthorized' });
    expect(auth.loggedIn()).toBeFalse();
    expect(nav).toHaveBeenCalledWith(
      ['/connexion'],
      jasmine.objectContaining({ queryParams: jasmine.objectContaining({ expired: 1 }) }),
    );
  });

  it('un mauvais mot de passe (401 sur /auth/login) ne déconnecte pas', () => {
    http.post(`${api}/auth/login`, {}).subscribe({ error: () => undefined });
    ctrl
      .expectOne(`${api}/auth/login`)
      .flush({ message: 'Identifiants incorrects' }, { status: 401, statusText: 'Unauthorized' });
    expect(auth.loggedIn()).toBeTrue();
  });

  it('une autre erreur (500) est transmise sans déconnexion', () => {
    let status = 0;
    http.get(`${api}/stats`).subscribe({ error: (e) => (status = e.status) });
    ctrl.expectOne(`${api}/stats`).flush({}, { status: 500, statusText: 'Server Error' });
    expect(status).toBe(500);
    expect(auth.loggedIn()).toBeTrue();
  });
});
