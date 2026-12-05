import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().trim().email().max(160).toLowerCase(),
  name: z.string().trim().min(2).max(80),
  password: z.string().min(8).max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(160).toLowerCase(),
  password: z.string().min(1).max(128),
});

export const passwordResetRequestSchema = z.object({
  email: z.string().trim().email().max(160).toLowerCase(),
});

export const passwordResetConfirmSchema = z.object({
  token: z.string().trim().min(16).max(256),
  newPassword: z.string().min(8).max(128),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(8).max(128),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80),
});

export const updatePreferencesSchema = z.object({
  theme: z.enum(['light', 'dark']).optional(),
  arabicFontSize: z.number().int().min(20).max(52).optional(),
  translationFontSize: z.number().int().min(12).max(26).optional(),
  selectedTranslations: z.array(z.string().trim().min(2).max(40)).min(1).max(4).optional(),
  selectedTafsir: z.string().trim().min(2).max(40).optional(),
  selectedReciter: z.string().trim().min(2).max(50).optional(),
  showTranslation: z.boolean().optional(),
  ramadanMode: z.boolean().optional(),
  dailyReminderEnabled: z.boolean().optional(),
  dailyReminderTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
});

export const createBookmarkSchema = z.object({
  surahNumber: z.number().int().min(1).max(114),
  ayahId: z.number().int().min(1).max(6236),
  note: z.string().trim().max(500).nullable().optional(),
  colorTag: z.enum(['emerald', 'gold', 'sapphire', 'amber']).optional(),
});

export const readingHistorySchema = z.object({
  surahNumber: z.number().int().min(1).max(114),
  ayahNumber: z.number().int().min(1).max(286),
  globalAyahId: z.number().int().min(1).max(6236),
  page: z.number().int().min(1).max(604),
  juz: z.number().int().min(1).max(30),
});

export const updateGoalSchema = z.object({
  dailyAyahTarget: z.number().int().min(1).max(600),
});

export const logReadingGoalSchema = z.object({
  ayahsCompleted: z.number().int().min(1).max(300),
});

export const prayerSettingsSchema = z.object({
  city: z.string().trim().min(1).max(80),
  country: z.string().trim().min(1).max(80),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  calculationMethod: z.enum([
    'MuslimWorldLeague',
    'NorthAmerica',
    'Egyptian',
    'UmmAlQura',
    'Karachi',
    'Dubai',
    'Qatar',
    'Kuwait',
    'MoonsightingCommittee',
    'Singapore',
    'Turkey',
    'Tehran',
  ]),
  madhab: z.enum(['Shafi', 'Hanafi']),
  hijriAdjustment: z.number().int().min(-2).max(2).optional(),
});

export const recentAudioSchema = z.object({
  reciterId: z.string().trim().min(2).max(50),
  surahNumber: z.number().int().min(1).max(114),
  ayahNumber: z.number().int().min(1).max(286),
});

export const adminClaimSchema = z.object({
  email: z.string().trim().email().max(160).toLowerCase(),
  name: z.string().trim().min(2).max(80),
  password: z.string().min(8).max(128),
  passcode: z.string().min(1).max(128),
});

export const adminUpdateUserSchema = z.object({
  role: z.enum(['USER', 'ADMIN']).optional(),
  isActive: z.boolean().optional(),
});

export const adminEditionSchema = z.object({
  id: z.string().trim().min(2).max(40),
  language: z.string().trim().min(2).max(10),
  languageName: z.string().trim().min(2).max(40),
  name: z.string().trim().min(2).max(120),
  author: z.string().trim().min(2).max(120),
  source: z.string().trim().min(2).max(200),
  isActive: z.boolean().optional(),
});

export const adminPatchEditionSchema = z
  .object({
    isActive: z.boolean().optional(),
    name: z.string().trim().min(2).max(120).optional(),
  })
  .refine((v) => v.isActive !== undefined || v.name !== undefined, {
    message: 'At least one field (isActive or name) must be provided.',
  });

export const adminReciterSchema = z.object({
  id: z.string().trim().min(2).max(50),
  name: z.string().trim().min(2).max(120),
  arabicName: z.string().trim().min(2).max(120),
  style: z.string().trim().min(2).max(40),
  bitrate: z.number().int().min(32).max(320),
  audioBaseUrl: z.string().url(),
  surahAudioBaseUrl: z.string().url().nullable().optional(),
  surahAudioSupported: z.boolean(),
  sourceAttribution: z.string().trim().min(2).max(200),
  isActive: z.boolean().optional(),
});

export const adminPatchReciterSchema = z
  .object({
    isActive: z.boolean().optional(),
    bitrate: z.number().int().min(32).max(320).optional(),
  })
  .refine((v) => v.isActive !== undefined || v.bitrate !== undefined, {
    message: 'At least one field (isActive or bitrate) must be provided.',
  });
