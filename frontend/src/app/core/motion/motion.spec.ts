import { viewTransitionsSupported } from './motion';

describe('viewTransitionsSupported', () => {
  const chrome =
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
  const safari =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_6) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15';
  const iphoneChrome =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1';

  it('active les transitions sous Chromium', () => {
    spyOnProperty(navigator, 'userAgent', 'get').and.returnValue(chrome);
    expect(viewTransitionsSupported()).toBeTrue();
  });

  it('les coupe sous WebKit : Safari et tous les navigateurs d’iPhone', () => {
    const ua = spyOnProperty(navigator, 'userAgent', 'get');
    ua.and.returnValue(safari);
    expect(viewTransitionsSupported()).toBeFalse();
    ua.and.returnValue(iphoneChrome);
    expect(viewTransitionsSupported()).toBeFalse();
  });

  it('les coupe si le navigateur ne connaît pas l’API', () => {
    spyOnProperty(navigator, 'userAgent', 'get').and.returnValue(chrome);
    Object.defineProperty(document, 'startViewTransition', {
      value: undefined,
      configurable: true,
    });
    try {
      expect(viewTransitionsSupported()).toBeFalse();
    } finally {
      Reflect.deleteProperty(document, 'startViewTransition');
    }
  });
});
