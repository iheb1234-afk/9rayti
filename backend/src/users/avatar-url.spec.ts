import { avatarUrl } from './avatar-url';

describe('Adresse de la photo de profil', () => {
  it('donne l’adresse versionnée quand le compte a une photo', () => {
    expect(avatarUrl({ id: 'u1', avatarVersion: 3 })).toBe('/users/u1/avatar?v=3');
  });

  it.each([
    ['sans photo', { id: 'u1' }],
    ['version 0', { id: 'u1', avatarVersion: 0 }],
    ['compte absent', null],
    ['compte indéfini', undefined],
  ])('renvoie null %s', (_l, user) => {
    expect(avatarUrl(user as never)).toBeNull();
  });
});
