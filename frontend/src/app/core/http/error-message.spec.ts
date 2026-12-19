import { HttpErrorResponse } from '@angular/common/http';
import { errorMessage } from './error-message';

describe('Message d’erreur lisible', () => {
  it('serveur injoignable', () => {
    expect(errorMessage(new HttpErrorResponse({ status: 0 }))).toContain(
      'Impossible de joindre le serveur',
    );
  });

  it('reprend le message rédigé par l’API', () => {
    expect(
      errorMessage(
        new HttpErrorResponse({
          status: 409,
          error: { message: 'Cette heure vient d’être réservée' },
        }),
      ),
    ).toBe('Cette heure vient d’être réservée');
  });

  it('assemble la liste des erreurs de validation', () => {
    const err = new HttpErrorResponse({
      status: 400,
      error: { message: ['Adresse e-mail invalide', 'Mot de passe trop court'] },
    });
    expect(errorMessage(err)).toBe('Adresse e-mail invalide · Mot de passe trop court');
  });

  it('message par défaut si l’API ne précise rien', () => {
    expect(errorMessage(new HttpErrorResponse({ status: 500, error: {} }))).toBe(
      'Une erreur est survenue. Réessaie.',
    );
  });

  it('message par défaut choisi par l’appelant', () => {
    expect(errorMessage(new Error('x'), 'Réservation impossible')).toBe('Réservation impossible');
  });

  it('ignore une valeur qui n’est pas une erreur HTTP', () => {
    expect(errorMessage('boom')).toBe('Une erreur est survenue. Réessaie.');
  });
});
