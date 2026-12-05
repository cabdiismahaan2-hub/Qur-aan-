import { describe, expect, it } from 'vitest';
import { createBookmarkSchema, prayerSettingsSchema, registerSchema } from '../shared/validation.ts';

describe('Shared Input Validation Schemas', () => {
  it('rejects weak passwords and invalid emails on registration', () => {
    expect(registerSchema.safeParse({ email: 'bad', name: 'A', password: '123' }).success).toBe(false);
    expect(
      registerSchema.safeParse({ email: 'user@example.com', name: 'Ali Ahmed', password: 'Password123' }).success,
    ).toBe(true);
  });

  it('validates Quran bookmark ayah boundaries (1..6236)', () => {
    expect(createBookmarkSchema.safeParse({ surahNumber: 1, ayahId: 1 }).success).toBe(true);
    expect(createBookmarkSchema.safeParse({ surahNumber: 115, ayahId: 1 }).success).toBe(false);
    expect(createBookmarkSchema.safeParse({ surahNumber: 1, ayahId: 7000 }).success).toBe(false);
  });

  it('validates prayer coordinate limits', () => {
    expect(
      prayerSettingsSchema.safeParse({
        city: 'London',
        country: 'UK',
        latitude: 51.5,
        longitude: -0.12,
        calculationMethod: 'MoonsightingCommittee',
        madhab: 'Shafi',
      }).success,
    ).toBe(true);
    expect(
      prayerSettingsSchema.safeParse({
        city: 'Invalid',
        country: 'Nowhere',
        latitude: 120,
        longitude: 0,
        calculationMethod: 'UmmAlQura',
        madhab: 'Shafi',
      }).success,
    ).toBe(false);
  });
});
