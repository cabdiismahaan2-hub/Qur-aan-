import { describe, expect, it } from 'vitest';
import { computePrayerTimes, computeQiblaDirection } from '../backend/services/prayerService.ts';

describe('Prayer Times & Qibla Astronomical Service', () => {
  it('computes all five daily prayers and Hijri date for Mogadishu', () => {
    const result = computePrayerTimes({
      latitude: 2.0469,
      longitude: 45.3182,
      city: 'Mogadishu',
      country: 'Somalia',
      calculationMethod: 'MuslimWorldLeague',
      madhab: 'Shafi',
    });

    expect(result.times.fajr).toMatch(/^\d{2}:\d{2}$/);
    expect(result.times.dhuhr).toMatch(/^\d{2}:\d{2}$/);
    expect(result.times.asr).toMatch(/^\d{2}:\d{2}$/);
    expect(result.times.maghrib).toMatch(/^\d{2}:\d{2}$/);
    expect(result.times.isha).toMatch(/^\d{2}:\d{2}$/);
    expect(result.hijri.formatted.length).toBeGreaterThan(5);
  });

  it('calculates accurate Qibla direction toward Kaaba', () => {
    const london = computeQiblaDirection(51.5072, -0.1276);
    expect(london.qiblaDirectionDegrees).toBeGreaterThan(110);
    expect(london.qiblaDirectionDegrees).toBeLessThan(125);

    const mogadishu = computeQiblaDirection(2.0469, 45.3182);
    expect(mogadishu.qiblaDirectionDegrees).toBeGreaterThan(330);
    expect(mogadishu.qiblaDirectionDegrees).toBeLessThan(355);
  });
});
