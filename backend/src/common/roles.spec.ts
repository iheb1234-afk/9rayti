/* eslint-disable @typescript-eslint/unbound-method -- les méthodes servent de clés de métadonnées, elles ne sont jamais appelées */
import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { AuthGuard, Role, Roles } from './roles';

/** La garde qui protège l'API : jeton obligatoire, puis rôle demandé par @Roles(). */
describe('AuthGuard', () => {
  const jwt = new JwtService({ secret: 'secret-de-test' });
  const token = (role: Role) => jwt.sign({ sub: 'u1', role });

  class Ctrl {
    libre() {}
    @Roles('admin') admin() {}
    @Roles('tuteur', 'admin') tuteurOuAdmin() {}
  }
  @Roles('etudiant')
  class CtrlEtudiant {
    route() {}
    @Roles('tuteur') surcharge() {}
  }

  function ctx(header: string | undefined, handler: () => void, cls: object = Ctrl) {
    const req: { headers: { authorization?: string }; user?: unknown } = {
      headers: header === undefined ? {} : { authorization: header },
    };
    const context = {
      switchToHttp: () => ({ getRequest: () => req }),
      getHandler: () => handler,
      getClass: () => cls,
    } as unknown as ExecutionContext;
    return { context, req };
  }
  const guard = new AuthGuard(jwt, new Reflector());

  it.each([
    ['sans en-tête', undefined],
    ['en-tête vide', ''],
    ['sans « Bearer »', 'Token abc'],
    ['schéma en minuscules', 'bearer abc'],
  ])('refuse %s (401)', (_l, header) => {
    expect(() => guard.canActivate(ctx(header, Ctrl.prototype.libre).context)).toThrow(UnauthorizedException);
  });

  it.each([
    ['jeton illisible', 'Bearer pas-un-jeton'],
    [
      'jeton signé avec une autre clé',
      `Bearer ${new JwtService({ secret: 'autre' }).sign({ sub: 'u1', role: 'admin' })}`,
    ],
    ['jeton expiré', `Bearer ${jwt.sign({ sub: 'u1', role: 'admin' }, { expiresIn: -10 })}`],
  ])('refuse un %s avec « Session expirée »', (_l, header) => {
    expect(() => guard.canActivate(ctx(header, Ctrl.prototype.libre).context)).toThrow(
      'Session expirée, reconnecte-toi',
    );
  });

  it('laisse passer tout compte connecté sur une route sans @Roles, et retient l’utilisateur', () => {
    const { context, req } = ctx(`Bearer ${token('etudiant')}`, Ctrl.prototype.libre);
    expect(guard.canActivate(context)).toBe(true);
    expect(req.user).toMatchObject({ sub: 'u1', role: 'etudiant' });
  });

  it.each([
    ['admin', Ctrl.prototype.admin, true],
    ['etudiant', Ctrl.prototype.admin, false],
    ['tuteur', Ctrl.prototype.admin, false],
    ['tuteur', Ctrl.prototype.tuteurOuAdmin, true],
    ['admin', Ctrl.prototype.tuteurOuAdmin, true],
    ['etudiant', Ctrl.prototype.tuteurOuAdmin, false],
  ] as [Role, () => void, boolean][])('rôle « %s » sur une route restreinte : accès = %s', (role, handler, ok) => {
    const run = () => guard.canActivate(ctx(`Bearer ${token(role)}`, handler).context);
    if (ok) expect(run()).toBe(true);
    else expect(run).toThrow(ForbiddenException);
  });

  it('applique le rôle posé sur le contrôleur entier', () => {
    expect(
      guard.canActivate(ctx(`Bearer ${token('etudiant')}`, CtrlEtudiant.prototype.route, CtrlEtudiant).context),
    ).toBe(true);
    expect(() =>
      guard.canActivate(ctx(`Bearer ${token('tuteur')}`, CtrlEtudiant.prototype.route, CtrlEtudiant).context),
    ).toThrow(ForbiddenException);
  });

  it('le rôle posé sur la route l’emporte sur celui du contrôleur', () => {
    expect(
      guard.canActivate(ctx(`Bearer ${token('tuteur')}`, CtrlEtudiant.prototype.surcharge, CtrlEtudiant).context),
    ).toBe(true);
    expect(() =>
      guard.canActivate(ctx(`Bearer ${token('etudiant')}`, CtrlEtudiant.prototype.surcharge, CtrlEtudiant).context),
    ).toThrow(ForbiddenException);
  });
});
