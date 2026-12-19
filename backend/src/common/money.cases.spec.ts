import { BOOKING_FEE_MILLIMES, REPORT_WINDOW_MS, RESPONSE_DELAY_MS, formatDt, lessonPrice } from './money';

describe('Montants en millimes', () => {
  it.each([
    [20_000, 60, 20_000],
    [20_000, 30, 10_000],
    [20_000, 90, 30_000],
    [25_000, 45, 18_750],
    [18_000, 120, 36_000],
    [17_500, 50, 14_583],
  ])('%i millimes de l’heure × %i min = %i millimes', (perHour, minutes, expected) => {
    expect(lessonPrice(perHour, minutes)).toBe(expected);
    expect(Number.isInteger(lessonPrice(perHour, minutes))).toBe(true);
  });

  it.each([
    [0, '0,0 DT'],
    [500, '0,5 DT'],
    [3_000, '3,0 DT'],
    [12_345, '12,3 DT'],
    [20_000, '20,0 DT'],
    [1_793_000, '1793,0 DT'],
  ])('%i millimes s’affichent « %s »', (millimes, expected) => {
    expect(formatDt(millimes)).toBe(expected);
  });

  it('les frais de réservation sont de 3 DT', () => {
    expect(BOOKING_FEE_MILLIMES).toBe(3_000);
  });

  it('le tuteur a 12 h pour répondre, l’étudiant 24 h pour signaler', () => {
    expect(RESPONSE_DELAY_MS).toBe(12 * 3_600_000);
    expect(REPORT_WINDOW_MS).toBe(24 * 3_600_000);
  });
});
